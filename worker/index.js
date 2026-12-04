// Residency Log — sync API (Cloudflare Worker)
// © Ph. Hanan Abdulameer. All rights reserved.
//
// Bindings: DB (D1 residency-log-db), RELAY (KV residency-log-relay), SETUP_CODE (secret: needed for the very first, owner, sign-up)
// Optional var: ALLOWED_ORIGINS (comma separated). Default allows the GitHub Pages site and localhost.
//
// Data model
// • Each user's log (acts, file metadata, profile/targets state) is synced with last-writer-wins on the client "updated" time.
//   Every write takes a new server revision number; clients pull "everything with rev > my last rev".
// • Thumbnails (small JPEGs) live in D1. Original photos never live here: when someone asks for one, a request is queued for
//   the phone that holds it; that phone uploads it to a short-lived KV relay (1 h), the requester downloads it once, and it is deleted.
// • Accounts: register → pending until the owner approves. The first account is the owner and must present SETUP_CODE.
//   The owner can see every approved user's log (read-only); users see only their own.

const DAY = 864e5, SESSION_DAYS = 60, RELAY_TTL = 3600, MAX_ORIGINAL = 24 * 1024 * 1024, MAX_THUMB = 400 * 1024;
const enc = new TextEncoder();

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = corsHeaders(origin, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      const res = await route(req, env, new URL(req.url));
      for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      return res;
    } catch (e) {
      const status = e.status || 500;
      return json({ error: e.code || 'server_error', message: status === 500 ? 'Server error' : e.message }, status, cors);
    }
  }
};

function corsHeaders(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || 'https://mhub96.github.io,http://localhost:8099,http://localhost:8080').split(',').map(s => s.trim());
  const ok = allowed.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : allowed[0],
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type,X-Device,X-File-Name,X-File-Type',
    'Access-Control-Expose-Headers': 'X-File-Name,X-File-Type',
    'Access-Control-Max-Age': '86400', 'Vary': 'Origin'
  };
}

const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...h } });
const fail = (status, code, message) => { const e = new Error(message || code); e.status = status; e.code = code; throw e; };
const now = () => Date.now();
const uid = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

async function hashPass(pass, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(saltHex.match(/../g).map(h => parseInt(h, 16)));
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}
function same(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function body(req) { try { return await req.json(); } catch { fail(400, 'bad_json'); } }
async function nextRev(env) { const r = await env.DB.prepare("UPDATE counter SET v = v + 1 WHERE k = 'rev' RETURNING v").first(); return r.v; }
const publicUser = u => ({ id: u.id, email: u.email, name: u.name, role: u.role, status: u.status, created: u.created });

async function auth(req, env, { allowPending = false } = {}) {
  const h = req.headers.get('Authorization') || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!tok) fail(401, 'no_session', 'Please sign in');
  const s = await env.DB.prepare('SELECT s.user_id, s.device_id, s.expires, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').bind(await sha256(tok)).first();
  if (!s || s.expires < now()) fail(401, 'no_session', 'Session expired — please sign in again');
  if (s.status !== 'approved' && !allowPending) fail(403, 'not_approved', 'Your account is waiting for approval');
  const dev = req.headers.get('X-Device') || s.device_id;
  return { user: s, device: dev };
}
// which user's data a request may read: own data, or (owner only) any user's
function targetUser(ctx, url) { const want = url.searchParams.get('user'); if (!want || want === ctx.user.id) return ctx.user.id; if (ctx.user.role !== 'owner') fail(403, 'forbidden'); return want; }

async function route(req, env, url) {
  const p = url.pathname.replace(/\/+$/, ''), m = req.method;
  if (p === '' || p === '/api' || p === '/api/health') return json({ ok: true, service: 'residency-log-api', time: now() });

  /* ---------- accounts ---------- */
  if (p === '/api/register' && m === 'POST') {
    const b = await body(req), email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim().slice(0, 80), pass = String(b.password || '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400, 'bad_email', 'Enter a valid email address');
    if (!name) fail(400, 'bad_name', 'Enter your name');
    if (pass.length < 8) fail(400, 'weak_password', 'Use at least 8 characters for the password');
    const count = (await env.DB.prepare('SELECT COUNT(*) n FROM users').first()).n;
    let role = 'user', status = 'pending';
    if (count === 0) { // first account = owner, guarded by the setup code
      if (!env.SETUP_CODE || String(b.setupCode || '').trim() !== env.SETUP_CODE) fail(403, 'setup_code', 'The first account is the owner account and needs the setup code');
      role = 'owner'; status = 'approved';
    }
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) fail(409, 'exists', 'An account with this email already exists');
    const salt = uid(16), id = uid(12);
    await env.DB.prepare('INSERT INTO users (id,email,name,pass_hash,salt,role,status,created) VALUES (?,?,?,?,?,?,?,?)').bind(id, email, name, await hashPass(pass, salt), salt, role, status, now()).run();
    if (status === 'approved') return json({ ok: true, status, ...(await newSession(env, id, b.device, b.deviceName)) });
    return json({ ok: true, status });
  }
  if (p === '/api/login' && m === 'POST') {
    const b = await body(req), email = String(b.email || '').trim().toLowerCase();
    const u = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    if (!u || !same(await hashPass(String(b.password || ''), u.salt), u.pass_hash)) fail(401, 'bad_login', 'Wrong email or password');
    if (u.status === 'pending') fail(403, 'not_approved', 'Your account is waiting for the owner’s approval');
    if (u.status !== 'approved') fail(403, 'rejected', 'This account was not approved');
    return json({ ok: true, ...(await newSession(env, u.id, b.device, b.deviceName)) });
  }
  if (p === '/api/logout' && m === 'POST') {
    const tok = (req.headers.get('Authorization') || '').slice(7);
    if (tok) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(tok)).run();
    return json({ ok: true });
  }
  if (p === '/api/me' && m === 'GET') {
    const ctx = await auth(req, env);
    return json({ user: publicUser(ctx.user), device: ctx.device });
  }
  if (p === '/api/password' && m === 'POST') {
    const ctx = await auth(req, env), b = await body(req);
    if (!same(await hashPass(String(b.old || ''), ctx.user.salt), ctx.user.pass_hash)) fail(401, 'bad_login', 'Current password is wrong');
    if (String(b.password || '').length < 8) fail(400, 'weak_password', 'Use at least 8 characters for the password');
    const salt = uid(16); await env.DB.prepare('UPDATE users SET pass_hash = ?, salt = ? WHERE id = ?').bind(await hashPass(String(b.password), salt), salt, ctx.user.id).run();
    return json({ ok: true });
  }

  /* ---------- owner: approvals & users ---------- */
  if (p === '/api/users' && m === 'GET') {
    const ctx = await auth(req, env); if (ctx.user.role !== 'owner') fail(403, 'forbidden');
    const { results } = await env.DB.prepare("SELECT u.id,u.email,u.name,u.role,u.status,u.created,(SELECT COUNT(*) FROM acts a WHERE a.user_id=u.id AND a.deleted=0) entries FROM users u ORDER BY CASE u.status WHEN 'pending' THEN 0 ELSE 1 END, u.created DESC").all();
    return json({ users: results });
  }
  const um = p.match(/^\/api\/users\/([a-f0-9]+)\/(approve|reject|remove)$/);
  if (um && m === 'POST') {
    const ctx = await auth(req, env); if (ctx.user.role !== 'owner') fail(403, 'forbidden');
    const [, id, act] = um; if (id === ctx.user.id) fail(400, 'self', 'You cannot change your own account here');
    if (act === 'approve') await env.DB.prepare("UPDATE users SET status='approved', approved_by=?, approved_at=? WHERE id=?").bind(ctx.user.id, now(), id).run();
    if (act === 'reject') { await env.DB.prepare("UPDATE users SET status='rejected' WHERE id=?").bind(id).run(); await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id).run(); }
    if (act === 'remove') await env.DB.batch(['users WHERE id', 'sessions WHERE user_id', 'acts WHERE user_id', 'files WHERE user_id', 'thumbs WHERE user_id', 'state WHERE user_id', 'devices WHERE user_id'].map(t => env.DB.prepare(`DELETE FROM ${t} = ?`).bind(id)));
    return json({ ok: true });
  }

  /* ---------- sync ---------- */
  if (p === '/api/sync' && m === 'POST') {
    const ctx = await auth(req, env), b = await body(req), me = ctx.user.id, since = +b.since || 0;
    const ch = b.changes || {}, stmts = [];
    const acts = (ch.acts || []).slice(0, 500), files = (ch.files || []).slice(0, 500), state = (ch.state || []).slice(0, 50);
    if (acts.length + files.length + state.length) {
      const rev = await nextRev(env);
      for (const a of acts) stmts.push(env.DB.prepare('INSERT INTO acts (user_id,id,data,updated,deleted,rev) VALUES (?,?,?,?,?,?) ON CONFLICT(user_id,id) DO UPDATE SET data=excluded.data, updated=excluded.updated, deleted=excluded.deleted, rev=excluded.rev WHERE excluded.updated >= acts.updated')
        .bind(me, String(a.id), a.deleted ? null : JSON.stringify(a.data), +a.updated || now(), a.deleted ? 1 : 0, rev));
      for (const f of files) stmts.push(env.DB.prepare('INSERT INTO files (user_id,id,meta,device_id,updated,deleted,rev) VALUES (?,?,?,?,?,?,?) ON CONFLICT(user_id,id) DO UPDATE SET meta=excluded.meta, device_id=COALESCE(excluded.device_id, files.device_id), updated=excluded.updated, deleted=excluded.deleted, rev=excluded.rev WHERE excluded.updated >= files.updated')
        .bind(me, String(f.id), f.deleted ? null : JSON.stringify(f.meta), f.device || ctx.device || null, +f.updated || now(), f.deleted ? 1 : 0, rev));
      for (const s of state) stmts.push(env.DB.prepare('INSERT INTO state (user_id,k,v,updated,rev) VALUES (?,?,?,?,?) ON CONFLICT(user_id,k) DO UPDATE SET v=excluded.v, updated=excluded.updated, rev=excluded.rev WHERE excluded.updated >= state.updated')
        .bind(me, String(s.k), JSON.stringify(s.v), +s.updated || now(), rev));
      for (const f of files) if (f.deleted) stmts.push(env.DB.prepare('DELETE FROM thumbs WHERE user_id=? AND id=?').bind(me, String(f.id)));
      await env.DB.batch(stmts);
    }
    if (ctx.device) await env.DB.prepare('INSERT INTO devices (id,user_id,name,last_seen) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET last_seen=excluded.last_seen, name=COALESCE(excluded.name, devices.name)').bind(ctx.device, me, b.deviceName || null, now()).run();
    return json(await pull(env, me, since));
  }
  if (p === '/api/log' && m === 'GET') { // owner: read another user's log
    const ctx = await auth(req, env), who = targetUser(ctx, url);
    return json(await pull(env, who, 0));
  }

  /* ---------- thumbnails ---------- */
  const tm = p.match(/^\/api\/thumb\/([\w.-]+)$/);
  if (tm && m === 'PUT') {
    const ctx = await auth(req, env), buf = await req.arrayBuffer();
    if (buf.byteLength > MAX_THUMB) fail(413, 'too_big', 'Thumbnail too large');
    await env.DB.batch([
      env.DB.prepare('INSERT INTO thumbs (user_id,id,type,data) VALUES (?,?,?,?) ON CONFLICT(user_id,id) DO UPDATE SET type=excluded.type, data=excluded.data').bind(ctx.user.id, tm[1], req.headers.get('Content-Type') || 'image/jpeg', buf),
      env.DB.prepare('UPDATE files SET has_thumb=1 WHERE user_id=? AND id=?').bind(ctx.user.id, tm[1])
    ]);
    return json({ ok: true });
  }
  if (tm && m === 'GET') {
    const ctx = await auth(req, env), who = targetUser(ctx, url);
    const r = await env.DB.prepare('SELECT type, data FROM thumbs WHERE user_id=? AND id=?').bind(who, tm[1]).first();
    if (!r) fail(404, 'not_found');
    return new Response(new Uint8Array(r.data), { headers: { 'Content-Type': r.type || 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });
  }

  /* ---------- original photos: on-demand relay from the phone that holds them ---------- */
  if (p === '/api/originals' && m === 'POST') { // ask for an original
    const ctx = await auth(req, env), b = await body(req), owner = b.user && ctx.user.role === 'owner' ? String(b.user) : ctx.user.id;
    const f = await env.DB.prepare('SELECT device_id, meta FROM files WHERE user_id=? AND id=? AND deleted=0').bind(owner, String(b.file)).first();
    if (!f) fail(404, 'not_found', 'This photo is not in the log');
    const open = await env.DB.prepare("SELECT id, status FROM img_requests WHERE owner_id=? AND file_id=? AND requester_id=? AND status IN ('pending','ready') AND created > ?").bind(owner, String(b.file), ctx.user.id, now() - RELAY_TTL * 1000).first();
    if (open) return json({ id: open.id, status: open.status });
    const id = uid(12), meta = JSON.parse(f.meta || '{}');
    await env.DB.prepare('INSERT INTO img_requests (id,owner_id,file_id,device_id,requester_id,status,created,updated,name,type) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id, owner, String(b.file), f.device_id, ctx.user.id, 'pending', now(), now(), meta.name || null, meta.type || null).run();
    return json({ id, status: 'pending' });
  }
  if (p === '/api/originals/inbox' && m === 'GET') { // the phone asks: does anyone want my photos?
    const ctx = await auth(req, env);
    const { results } = await env.DB.prepare("SELECT r.id, r.file_id, r.requester_id, r.created, u.name requester FROM img_requests r JOIN users u ON u.id = r.requester_id WHERE r.owner_id=? AND r.status='pending' AND (r.device_id IS NULL OR r.device_id=?) AND r.created > ? ORDER BY r.created").bind(ctx.user.id, ctx.device || '', now() - DAY).all();
    return json({ requests: results });
  }
  const om = p.match(/^\/api\/originals\/([a-f0-9]+)(\/data|\/fail)?$/);
  if (om) {
    const ctx = await auth(req, env), id = om[1];
    const r = await env.DB.prepare('SELECT * FROM img_requests WHERE id=?').bind(id).first();
    if (!r) fail(404, 'not_found');
    if (om[2] === '/data' && m === 'PUT') { // phone uploads the original
      if (r.owner_id !== ctx.user.id) fail(403, 'forbidden');
      const len = +req.headers.get('Content-Length') || 0; if (len > MAX_ORIGINAL) fail(413, 'too_big', 'Photo is larger than 24 MB');
      const buf = await req.arrayBuffer(); if (buf.byteLength > MAX_ORIGINAL) fail(413, 'too_big', 'Photo is larger than 24 MB');
      await env.RELAY.put('orig:' + id, buf, { expirationTtl: RELAY_TTL, metadata: { type: req.headers.get('X-File-Type') || 'application/octet-stream', name: decodeURIComponent(req.headers.get('X-File-Name') || '') } });
      await env.DB.prepare("UPDATE img_requests SET status='ready', updated=?, size=? WHERE id=?").bind(now(), buf.byteLength, id).run();
      return json({ ok: true });
    }
    if (om[2] === '/fail' && m === 'POST') {
      if (r.owner_id !== ctx.user.id) fail(403, 'forbidden'); const b = await body(req);
      await env.DB.prepare("UPDATE img_requests SET status='failed', error=?, updated=? WHERE id=?").bind(String(b.error || 'unavailable').slice(0, 200), now(), id).run();
      return json({ ok: true });
    }
    if (r.requester_id !== ctx.user.id && r.owner_id !== ctx.user.id) fail(403, 'forbidden');
    if (om[2] === '/data' && m === 'GET') { // requester downloads once; then it is gone
      const v = await env.RELAY.getWithMetadata('orig:' + id, { type: 'arrayBuffer' });
      if (!v.value) fail(410, 'gone', 'This photo is no longer available — ask again');
      await env.RELAY.delete('orig:' + id);
      await env.DB.prepare("UPDATE img_requests SET status='done', updated=? WHERE id=?").bind(now(), id).run();
      return new Response(v.value, { headers: { 'Content-Type': v.metadata?.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(v.metadata?.name || ''), 'X-File-Type': v.metadata?.type || '', 'Cache-Control': 'no-store' } });
    }
    if (m === 'GET') {
      const stale = r.status === 'pending' && r.created < now() - DAY;
      return json({ id, status: stale ? 'expired' : r.status, error: r.error, size: r.size });
    }
  }
  fail(404, 'not_found', 'Unknown endpoint');
}

async function newSession(env, userId, device, deviceName) {
  const tok = uid(32), dev = device ? String(device).slice(0, 64) : uid(8);
  await env.DB.prepare('INSERT INTO sessions (token_hash,user_id,device_id,created,expires) VALUES (?,?,?,?,?)').bind(await sha256(tok), userId, dev, now(), now() + SESSION_DAYS * DAY).run();
  await env.DB.prepare('INSERT INTO devices (id,user_id,name,last_seen) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id, last_seen=excluded.last_seen').bind(dev, userId, deviceName ? String(deviceName).slice(0, 80) : null, now()).run();
  const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(userId).first();
  return { token: tok, device: dev, user: publicUser(u) };
}

async function pull(env, who, since) {
  const [a, f, s, top] = await env.DB.batch([
    env.DB.prepare('SELECT id, data, updated, deleted, rev FROM acts WHERE user_id=? AND rev>? ORDER BY rev LIMIT 2000').bind(who, since),
    env.DB.prepare('SELECT id, meta, device_id, has_thumb, updated, deleted, rev FROM files WHERE user_id=? AND rev>? ORDER BY rev LIMIT 4000').bind(who, since),
    env.DB.prepare('SELECT k, v, updated, rev FROM state WHERE user_id=? AND rev>?').bind(who, since),
    env.DB.prepare("SELECT v FROM counter WHERE k='rev'")
  ]);
  const acts = a.results.map(r => ({ id: r.id, data: r.data ? JSON.parse(r.data) : null, updated: r.updated, deleted: !!r.deleted, rev: r.rev }));
  const files = f.results.map(r => ({ id: r.id, meta: r.meta ? JSON.parse(r.meta) : null, device: r.device_id, thumb: !!r.has_thumb, updated: r.updated, deleted: !!r.deleted, rev: r.rev }));
  const state = s.results.map(r => ({ k: r.k, v: JSON.parse(r.v), updated: r.updated, rev: r.rev }));
  const capped = a.results.length === 2000 || f.results.length === 4000;
  // when a page was cut short, resume just below the last revision we may have only partly sent (re-sending is harmless)
  const cut = [a.results.length === 2000 && acts.at(-1).rev, f.results.length === 4000 && files.at(-1).rev].filter(Boolean);
  const rev = capped ? Math.min(...cut) - 1 : top.results[0].v;
  return { rev, more: capped, acts, files, state };
}
