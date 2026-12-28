// Residency Log — sync API v2 (Cloudflare Worker) · © Ph. Hanan Abdulameer. All rights reserved.
//
// Bindings: DB (D1, schema in worker/schema.sql), RELAY (KV), secrets SETUP_CODE and VAPID_PRIVATE_JWK, var VAPID_PUBLIC.
// Optional var ALLOWED_ORIGINS (comma separated).
//
// • Accounts: sign-up → pending until the owner approves (the first account is the owner and needs SETUP_CODE).
//   Pending accounts get a limited session: they can only check their status and receive notifications.
// • Remembered phones: every sign-in gives the phone a secret. A phone holding the secret for an account may reset that
//   account's password straight away ("forgot password"); the owner is notified.
// • Shared activities: one row per activity. Its members are its creator plus everyone tagged in it. Any member can edit
//   (latest edit wins) and the change reaches every member. Deleting removes the activity only from that member's log and
//   removes their tag; tagging them again brings it back. Being tagged adds the activity to your log and notifies you.
// • Attachments: metadata + small thumbnails here. Images get a compressed, high-resolution cloud copy, and files too big
//   for the phone-to-phone relay (over 23 MB: big PDFs, slides…) go to the same cloud storage in chunks, unchanged (up to 2 GB in all,
//   spread over the image databases IMG1…IMG5) so teammates can open them while the uploader's phone is off. When the cloud is
//   full, new images stay on the phone and are relayed on request as before; the owner is warned to back up and free space.
//   Other files (and images while the cloud is full) stay on the device they were added from and are relayed on request.
// • Push: standard Web Push (VAPID). Pushes carry no payload; the app's service worker fetches the notification text.

const DAY = 864e5, SESSION_DAYS = 90, RELAY_TTL = 3600, MAX_ORIGINAL = 24 * 1024 * 1024, MAX_THUMB = 400 * 1024;
const enc = new TextEncoder();
const CLOUD_QUOTA = 2 * 1024 ** 3, SHARD_CAP = 450 * 1000 ** 2, PART = 1900000, MAX_CLOUD = 24 * 1024 * 1024;
const CHUNK = 4 * PART, MAX_BIG = 400 * 1000 ** 2;   // big files (PDFs, slides…) arrive in 7.6 MB chunks; one file fits in one image database

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin') || '';
    const cors = corsHeaders(origin, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const bg = []; const c = { waitUntil: p => (ctx?.waitUntil ? ctx.waitUntil(p) : bg.push(p)) };
    try {
      const res = await route(req, env, new URL(req.url), c);
      for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      if (bg.length) await Promise.allSettled(bg);
      return res;
    } catch (e) {
      const status = e.status || 500; if (status === 500) console.error(e.stack || e);
      return json({ error: e.code || 'server_error', message: status === 500 ? 'Server error' : e.message }, status, cors);
    }
  }
};

function corsHeaders(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || 'https://mhub96.github.io,http://localhost:8099').split(',').map(s => s.trim());
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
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
const b64u = buf => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const parse = s => { try { return JSON.parse(s); } catch { return null; } };

async function hashPass(pass, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(saltHex.match(/../g).map(h => parseInt(h, 16)));
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}
function same(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function body(req) { try { return await req.json(); } catch { fail(400, 'bad_json'); } }
async function nextRev(env) { return (await env.DB.prepare("UPDATE counter SET v = v + 1 WHERE k = 'rev' RETURNING v").first()).v; }
const publicUser = u => ({ id: u.id, username: u.username, email: u.email || null, name: u.name, role: u.role, status: u.status, created: u.created });
// usernames: 3–24 letters (any language), digits, dot, dash or underscore; unique regardless of case
const cleanUser = v => String(v || '').trim().replace(/^@/, '').toLowerCase();
const validUser = u => { if (!/^[\p{L}\p{N}._-]{3,24}$/u.test(u)) fail(400, 'bad_username', 'Usernames are 3–24 letters or numbers (dot, dash and underscore allowed)'); };
const validPass = p => { if (String(p || '').length < 8) fail(400, 'weak_password', 'Use at least 8 characters for the password'); };

async function auth(req, env, { allowPending = false } = {}) {
  const h = req.headers.get('Authorization') || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!tok) fail(401, 'no_session', 'Please sign in');
  const s = await env.DB.prepare('SELECT s.user_id, s.device_id, s.expires, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').bind(await sha256(tok)).first();
  if (!s || s.expires < now()) fail(401, 'no_session', 'Session expired — please sign in again');
  if (s.status === 'rejected') fail(401, 'no_session', 'This account was not approved');
  if (s.status !== 'approved' && !allowPending) fail(403, 'not_approved', 'Your account is waiting for the owner’s approval');
  return { user: s, device: req.headers.get('X-Device') || s.device_id };
}

/* ------------------------------------------------------------------ notifications & Web Push */
async function notify(env, ctx, userIds, kind, title, bodyText, data = {}) {
  const ids = [...new Set(userIds.filter(Boolean))]; if (!ids.length) return;
  await env.DB.batch(ids.map(u => env.DB.prepare('INSERT INTO notifications (id,user_id,kind,title,body,data,created) VALUES (?,?,?,?,?,?,?)').bind(uid(12), u, kind, title, bodyText || '', JSON.stringify(data), now())));
  ctx.waitUntil(Promise.allSettled(ids.map(u => pushTo(env, u))));
}
async function owners(env) { return (await env.DB.prepare("SELECT id FROM users WHERE role='owner' AND status='approved'").all()).results.map(r => r.id); }
let vapidKey = null;
async function vapidJWT(env, aud) {
  if (!vapidKey) vapidKey = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(now() / 1000) + 12 * 3600, sub: 'mailto:mhub96@users.noreply.github.com' })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, vapidKey, enc.encode(head + '.' + claims));
  return head + '.' + claims + '.' + b64u(sig);
}
async function pushTo(env, userId) {
  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC) return;
  const { results } = await env.DB.prepare('SELECT endpoint FROM push_subs WHERE user_id = ?').bind(userId).all();
  await Promise.allSettled(results.map(async ({ endpoint }) => {
    const u = new URL(endpoint);
    const r = await fetch(endpoint, { method: 'POST', headers: { TTL: '86400', Urgency: 'high', Authorization: `vapid t=${await vapidJWT(env, u.origin)}, k=${env.VAPID_PUBLIC}`, 'Content-Length': '0' } });
    if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(endpoint).run();
  }));
}

/* ------------------------------------------------------------------ helpers: access */
async function memberOf(env, userId, actId) { return !!(await env.DB.prepare('SELECT 1 FROM act_members WHERE act_id=? AND user_id=? AND removed=0').bind(actId, userId).first()); }
async function canSeeFile(env, ctx_, fileId, as) {
  if (ctx_.user.role === 'owner') return true;
  const f = await env.DB.prepare('SELECT user_id FROM files WHERE id=?').bind(fileId).first(); if (!f) return false;
  if (f.user_id === ctx_.user.id) return true;
  return !!(await env.DB.prepare('SELECT 1 FROM act_files af JOIN act_members m ON m.act_id=af.act_id AND m.removed=0 WHERE af.file_id=? AND m.user_id=?').bind(fileId, as || ctx_.user.id).first());
}
async function approvedIds(env, ids) {
  ids = [...new Set((ids || []).map(String))].slice(0, 200); if (!ids.length) return [];
  const { results } = await env.DB.prepare(`SELECT id FROM users WHERE status='approved' AND id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
  const ok = new Set(results.map(r => r.id)); return ids.filter(i => ok.has(i));
}

/* ------------------------------------------------------------------ routes */
async function route(req, env, url, ctx) {
  const p = url.pathname.replace(/\/+$/, ''), m = req.method;
  if (p === '' || p === '/api' || p === '/api/health') return json({ ok: true, service: 'residency-log-api', v: 2, time: now() });

  /* ---------- accounts ---------- */
  if (p === '/api/register' && m === 'POST') {
    const b = await body(req), username = cleanUser(b.username), name = String(b.name || '').trim().slice(0, 80), pass = String(b.password || '');
    validUser(username);
    if (!name) fail(400, 'bad_name', 'Enter your name');
    validPass(pass);
    const count = (await env.DB.prepare('SELECT COUNT(*) n FROM users').first()).n;
    let role = 'user', status = 'pending';
    if (count === 0) {
      if (!env.SETUP_CODE || String(b.setupCode || '').trim().toUpperCase() !== env.SETUP_CODE) fail(403, 'setup_code', 'The first account is the owner account and needs the setup code');
      role = 'owner'; status = 'approved';
    }
    if (await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first()) fail(409, 'exists', 'That username is taken — try another');
    const salt = uid(16), id = uid(12);
    await env.DB.prepare('INSERT INTO users (id,username,name,pass_hash,salt,role,status,created) VALUES (?,?,?,?,?,?,?,?)').bind(id, username, name, await hashPass(pass, salt), salt, role, status, now()).run();
    if (status === 'pending') await notify(env, ctx, await owners(env), 'signup', 'New sign-up waiting', `${name} (@${username}) asked to join`, { user: id });
    return json({ ok: true, status, ...(await newSession(env, id, b.device, b.deviceName)) });
  }
  if (p === '/api/login' && m === 'POST') {
    const b = await body(req), username = cleanUser(b.username);
    const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
    if (!u || !same(await hashPass(String(b.password || ''), u.salt), u.pass_hash)) fail(401, 'bad_login', 'Wrong username or password');
    if (u.status === 'rejected') fail(403, 'rejected', 'This account was not approved');
    return json({ ok: true, status: u.status, ...(await newSession(env, u.id, b.device, b.deviceName)) });
  }
  if (p === '/api/forgot' && m === 'POST') { // reset on a remembered phone
    const b = await body(req), username = cleanUser(b.username);
    const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
    const t = u && b.device && b.secret ? await env.DB.prepare('SELECT secret_hash FROM device_trust WHERE device_id=? AND user_id=?').bind(String(b.device), u.id).first() : null;
    if (!t || !same(await sha256(String(b.secret)), t.secret_hash)) fail(403, 'untrusted', 'This phone hasn’t been used with this account. Ask the owner to reset your password.');
    if (b.password === undefined) return json({ ok: true, trusted: true, name: u.name });
    validPass(b.password);
    const salt = uid(16);
    await env.DB.batch([env.DB.prepare('UPDATE users SET pass_hash=?, salt=? WHERE id=?').bind(await hashPass(String(b.password), salt), salt, u.id), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id)]);
    const dev = await env.DB.prepare('SELECT name FROM devices WHERE id=?').bind(String(b.device)).first();
    await notify(env, ctx, (await owners(env)).filter(o => o !== u.id), 'reset', 'Password reset', `${u.name} (@${u.username}) reset their password on a remembered phone${dev?.name ? ' (' + dev.name + ')' : ''}`, { user: u.id });
    if (u.role === 'owner') await notify(env, ctx, [u.id], 'reset', 'Your password was changed', `Changed on a remembered phone${dev?.name ? ' (' + dev.name + ')' : ''}. If this wasn’t you, change it again now.`, {});
    return json({ ok: true, status: u.status, ...(await newSession(env, u.id, b.device, b.deviceName)) });
  }
  if (p === '/api/logout' && m === 'POST') {
    const tok = (req.headers.get('Authorization') || '').slice(7), b = await req.json().catch(() => ({}));
    if (b.endpoint) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint=?').bind(String(b.endpoint)).run();
    if (tok) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(tok)).run();
    return json({ ok: true });
  }
  if (p === '/api/me' && m === 'GET') { const c = await auth(req, env, { allowPending: true }); return json({ user: publicUser(c.user), device: c.device }); }
  if (p === '/api/password' && m === 'POST') {
    const c = await auth(req, env), b = await body(req);
    if (!same(await hashPass(String(b.old || ''), c.user.salt), c.user.pass_hash)) fail(401, 'bad_login', 'Current password is wrong');
    validPass(b.password);
    const salt = uid(16); await env.DB.prepare('UPDATE users SET pass_hash = ?, salt = ? WHERE id = ?').bind(await hashPass(String(b.password), salt), salt, c.user.id).run();
    return json({ ok: true });
  }
  if (p === '/api/email' && m === 'POST') { // link, change or remove the optional recovery email
    const c = await auth(req, env), b = await body(req), email = String(b.email || '').trim().toLowerCase();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400, 'bad_email', 'Enter a valid email address');
    if (!same(await hashPass(String(b.password || ''), c.user.salt), c.user.pass_hash)) fail(401, 'bad_login', 'Password is wrong');
    await env.DB.prepare('UPDATE users SET email=? WHERE id=?').bind(email || null, c.user.id).run();
    return json({ ok: true, user: publicUser({ ...c.user, email: email || null }) });
  }
  if (p === '/api/directory' && m === 'GET') { // people you can tag
    await auth(req, env);
    const { results } = await env.DB.prepare("SELECT id, name, username FROM users WHERE status='approved' ORDER BY name COLLATE NOCASE").all();
    return json({ people: results });
  }

  /* ---------- owner ---------- */
  if (p === '/api/users' && m === 'GET') {
    const c = await auth(req, env); if (c.user.role !== 'owner') fail(403, 'forbidden');
    const { results } = await env.DB.prepare("SELECT u.id,u.username,u.email,u.name,u.role,u.status,u.created,(SELECT COUNT(*) FROM act_members a WHERE a.user_id=u.id AND a.removed=0) entries FROM users u ORDER BY CASE u.status WHEN 'pending' THEN 0 ELSE 1 END, u.created DESC").all();
    return json({ users: results });
  }
  const um = p.match(/^\/api\/users\/([a-f0-9]+)\/(approve|reject|remove|resetpass)$/);
  if (um && m === 'POST') {
    const c = await auth(req, env); if (c.user.role !== 'owner') fail(403, 'forbidden');
    const [, id, act] = um; if (id === c.user.id) fail(400, 'self', 'You cannot change your own account here');
    const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first(); if (!u) fail(404, 'not_found');
    if (act === 'approve') { await env.DB.prepare("UPDATE users SET status='approved', approved_by=?, approved_at=? WHERE id=?").bind(c.user.id, now(), id).run(); await notify(env, ctx, [id], 'approved', 'You’re in!', `${c.user.name} approved your account. Open Residency Log to start.`, {}); }
    if (act === 'reject') await env.DB.batch([env.DB.prepare("UPDATE users SET status='rejected' WHERE id=?").bind(id), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id), env.DB.prepare('DELETE FROM push_subs WHERE user_id=?').bind(id)]);
    if (act === 'remove') await env.DB.batch(['users WHERE id', 'sessions WHERE user_id', 'state WHERE user_id', 'devices WHERE user_id', 'device_trust WHERE user_id', 'push_subs WHERE user_id', 'notifications WHERE user_id'].map(t => env.DB.prepare(`DELETE FROM ${t} = ?`).bind(id)).concat([env.DB.prepare('UPDATE act_members SET removed=1 WHERE user_id=?').bind(id)]));
    if (act === 'resetpass') {
      const temp = [...crypto.getRandomValues(new Uint8Array(10))].map(b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
      const salt = uid(16); await env.DB.batch([env.DB.prepare('UPDATE users SET pass_hash=?, salt=? WHERE id=?').bind(await hashPass(temp, salt), salt, id), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id)]);
      return json({ ok: true, temp });
    }
    return json({ ok: true });
  }

  /* ---------- notifications & push ---------- */
  if (p === '/api/push/key' && m === 'GET') return json({ key: env.VAPID_PUBLIC || null });
  if (p === '/api/push/subscribe' && m === 'POST') {
    const c = await auth(req, env, { allowPending: true }), b = await body(req);
    if (!/^https:\/\//.test(String(b.endpoint || ''))) fail(400, 'bad_endpoint');
    await env.DB.prepare('INSERT INTO push_subs (endpoint,user_id,device_id,created) VALUES (?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id, device_id=excluded.device_id').bind(String(b.endpoint), c.user.id, c.device, now()).run();
    return json({ ok: true });
  }
  if (p === '/api/push/unsubscribe' && m === 'POST') { const b = await body(req); await env.DB.prepare('DELETE FROM push_subs WHERE endpoint=?').bind(String(b.endpoint || '')).run(); return json({ ok: true }); }
  if (p === '/api/notifications' && m === 'GET') { // ?since=<ms>: each device keeps its own "last shown" time
    const c = await auth(req, env, { allowPending: true }), since = +url.searchParams.get('since') || 0;
    const { results } = await env.DB.prepare('SELECT id, kind, title, body, data, created, read FROM notifications WHERE user_id=? AND created > ? ORDER BY created DESC LIMIT 50').bind(c.user.id, since).all();
    return json({ notifications: results.map(r => ({ ...r, data: parse(r.data) || {} })), time: now() });
  }
  if (p === '/api/notifications/count' && m === 'GET') { const c = await auth(req, env, { allowPending: true }); return json({ unread: (await env.DB.prepare('SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read=0').bind(c.user.id).first()).n }); }
  if (p === '/api/notifications/read' && m === 'POST') { // body {ids:[…]} marks those; no ids marks all
    const c = await auth(req, env, { allowPending: true }), b = await req.json().catch(() => ({})), ids = Array.isArray(b.ids) ? b.ids.slice(0, 100).map(String) : null;
    if (ids?.length) await env.DB.prepare(`UPDATE notifications SET read=1 WHERE user_id=? AND id IN (${ids.map(() => '?').join(',')})`).bind(c.user.id, ...ids).run();
    else await env.DB.prepare('UPDATE notifications SET read=1 WHERE user_id=?').bind(c.user.id).run();
    return json({ ok: true });
  }

  /* ---------- sync ---------- */
  if (p === '/api/sync' && m === 'POST') {
    const c = await auth(req, env), b = await body(req), me = c.user.id, since = +b.since || 0;
    const ch = b.changes || {};
    const acts = (ch.acts || []).slice(0, 300), files = (ch.files || []).slice(0, 300), state = (ch.state || []).slice(0, 50);
    const conflicts = [];
    if (acts.length + files.length + state.length) {
      const rev = await nextRev(env);
      for (const a of acts) await saveAct(env, ctx, c, a, rev, conflicts);
      for (const f of files) await saveFile(env, c, f, rev);
      const st = state.map(s => env.DB.prepare('INSERT INTO state (user_id,k,v,updated,rev) VALUES (?,?,?,?,?) ON CONFLICT(user_id,k) DO UPDATE SET v=excluded.v, updated=excluded.updated, rev=excluded.rev WHERE excluded.updated >= state.updated').bind(me, String(s.k), JSON.stringify(s.v), +s.updated || now(), rev));
      if (st.length) await env.DB.batch(st);
    }
    if (c.device) await env.DB.prepare('INSERT INTO devices (id,user_id,name,last_seen) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id, last_seen=excluded.last_seen, name=COALESCE(excluded.name, devices.name)').bind(c.device, me, b.deviceName || null, now()).run();
    return json({ ...(await pull(env, me, since)), conflicts });
  }
  if (p === '/api/log' && m === 'GET') { // owner: read a member's log
    const c = await auth(req, env), who = url.searchParams.get('user') || c.user.id;
    if (who !== c.user.id && c.user.role !== 'owner') fail(403, 'forbidden');
    return json(await pull(env, who, 0));
  }

  /* ---------- thumbnails ---------- */
  const tm = p.match(/^\/api\/thumb\/([\w.-]+)$/);
  if (tm && m === 'PUT') {
    const c = await auth(req, env), buf = await req.arrayBuffer();
    if (buf.byteLength > MAX_THUMB) fail(413, 'too_big', 'Thumbnail too large');
    const f = await env.DB.prepare('SELECT user_id FROM files WHERE id=?').bind(tm[1]).first();
    if (!f || f.user_id !== c.user.id) fail(403, 'forbidden');
    await env.DB.batch([
      env.DB.prepare('INSERT INTO thumbs (id,type,data) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET type=excluded.type, data=excluded.data').bind(tm[1], req.headers.get('Content-Type') || 'image/jpeg', buf),
      env.DB.prepare('UPDATE files SET has_thumb=1, rev=? WHERE id=?').bind(await nextRev(env), tm[1])
    ]);
    return json({ ok: true });
  }
  if (tm && m === 'GET') {
    const c = await auth(req, env);
    if (!await canSeeFile(env, c, tm[1])) fail(404, 'not_found');
    const r = await env.DB.prepare('SELECT type, data FROM thumbs WHERE id=?').bind(tm[1]).first(); if (!r) fail(404, 'not_found');
    return new Response(new Uint8Array(r.data), { headers: { 'Content-Type': r.type || 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });
  }

  /* ---------- cloud copies of images ---------- */
  if (p === '/api/storage' && m === 'GET') { const c = await auth(req, env); return json(await storage(env, c)); }
  // large files: begin → chunk 0…n-1 → finish (the worker never holds a whole big file in memory)
  const cb = p.match(/^\/api\/cloud\/([\w.-]+)\/(begin|finish|chunk\/(\d+))$/);
  if (cb) {
    const c = await auth(req, env), id = cb[1], what = cb[2];
    const f = await env.DB.prepare('SELECT user_id FROM files WHERE id=?').bind(id).first();
    if (!f || f.user_id !== c.user.id) fail(403, 'forbidden');
    await ensureCloud(env); await env.DB.prepare('CREATE TABLE IF NOT EXISTS cloud_up (file_id TEXT PRIMARY KEY, shard INTEGER NOT NULL, size INTEGER NOT NULL, type TEXT, created INTEGER NOT NULL)').run();
    if (what === 'begin' && m === 'POST') {
      const had = await env.DB.prepare('SELECT shard FROM cloud WHERE file_id=?').bind(id).first();
      if (had) return json({ ok: true, already: true, freed: had.shard < 0, ...(await storage(env, c)) });
      const b = await body(req), size = +b.size || 0;
      if (!size || size > MAX_BIG) fail(413, 'too_big', 'File larger than 400 MB');
      const up = await env.DB.prepare('SELECT * FROM cloud_up WHERE file_id=?').bind(id).first();
      if (up && up.size === size) return json({ ok: true, chunk: CHUNK, resume: true });
      const sh = await pickShard(env, size);
      if (sh < 0) {
        await env.DB.prepare("INSERT INTO counter (k,v) VALUES ('full_need',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(size).run();
        await warnFull(env, ctx, c.user); const st = await storage(env, c); return json({ error: 'storage_full', message: 'Cloud storage is full', ...st }, 507);
      }
      await env.DB.prepare('INSERT OR REPLACE INTO cloud_up (file_id,shard,size,type,created) VALUES (?,?,?,?,?)').bind(id, sh, size, String(b.type || 'application/octet-stream').slice(0, 120), now()).run();
      await ensureShard(shards(env)[sh]); await shards(env)[sh].prepare('DELETE FROM blobs WHERE id=?').bind(id).run();
      return json({ ok: true, chunk: CHUNK });
    }
    const up = await env.DB.prepare('SELECT * FROM cloud_up WHERE file_id=?').bind(id).first(); if (!up) fail(409, 'no_upload', 'Upload not started');
    const S = shards(env)[up.shard]; await ensureShard(S);
    if (what.startsWith('chunk') && m === 'PUT') {
      const n = +cb[3], buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > CHUNK || n * CHUNK >= up.size) fail(400, 'bad_chunk');
      const rows = Math.ceil(buf.byteLength / PART);
      await S.batch(Array.from({ length: rows }, (_, i) => S.prepare('INSERT OR REPLACE INTO blobs (id,part,data) VALUES (?,?,?)').bind(id, n * 4 + i, buf.slice(i * PART, (i + 1) * PART))));
      return json({ ok: true });
    }
    if (what === 'finish' && m === 'POST') {
      const parts = Math.ceil(up.size / PART), got = (await S.prepare('SELECT COUNT(*) n, SUM(LENGTH(data)) b FROM blobs WHERE id=?').bind(id).first());
      if (got.n !== parts || got.b !== up.size) fail(409, 'incomplete', 'Some chunks are missing');
      await env.DB.batch([
        env.DB.prepare('INSERT OR REPLACE INTO cloud (file_id,shard,size,parts,type,created) VALUES (?,?,?,?,?,?)').bind(id, up.shard, up.size, parts, up.type, now()),
        env.DB.prepare('DELETE FROM cloud_up WHERE file_id=?').bind(id),
        env.DB.prepare('UPDATE files SET rev=? WHERE id=?').bind(await nextRev(env), id)
      ]);
      return json({ ok: true, ...(await storage(env, c)) });
    }
    fail(405, 'method');
  }
  const cm = p.match(/^\/api\/cloud\/([\w.-]+)$/);
  if (cm && m === 'PUT') {
    const c = await auth(req, env), id = cm[1];
    const f = await env.DB.prepare('SELECT user_id FROM files WHERE id=?').bind(id).first();
    if (!f || f.user_id !== c.user.id) fail(403, 'forbidden');
    await ensureCloud(env);
    const had = await env.DB.prepare('SELECT shard FROM cloud WHERE file_id=?').bind(id).first();   // shard -1: freed by the owner after a backup — not uploaded again
    if (had) return json({ ok: true, already: true, freed: had.shard < 0, ...(await storage(env, c)) });
    const len = +req.headers.get('Content-Length') || 0; if (len > MAX_CLOUD) fail(413, 'too_big', 'Image larger than 24 MB');
    const buf = await req.arrayBuffer(); if (!buf.byteLength || buf.byteLength > MAX_CLOUD) fail(413, 'too_big', 'Image larger than 24 MB');
    const sh = await pickShard(env, buf.byteLength);
    if (sh < 0) {   // full: the image stays on the phone; warn the owner (once per full period) and the uploader
      await env.DB.prepare("INSERT INTO counter (k,v) VALUES ('full_need',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(buf.byteLength).run();
      await warnFull(env, ctx, c.user); const st = await storage(env, c); return json({ error: 'storage_full', message: 'Cloud image storage is full', ...st }, 507);
    }
    const S = shards(env)[sh]; await ensureShard(S);
    const parts = Math.ceil(buf.byteLength / PART);
    await S.batch([S.prepare('DELETE FROM blobs WHERE id=?').bind(id), ...Array.from({ length: parts }, (_, i) => S.prepare('INSERT INTO blobs (id,part,data) VALUES (?,?,?)').bind(id, i, buf.slice(i * PART, (i + 1) * PART)))]);
    await env.DB.batch([
      env.DB.prepare('INSERT OR REPLACE INTO cloud (file_id,shard,size,parts,type,created) VALUES (?,?,?,?,?,?)').bind(id, sh, buf.byteLength, parts, req.headers.get('Content-Type') || 'image/jpeg', now()),
      env.DB.prepare('UPDATE files SET rev=? WHERE id=?').bind(await nextRev(env), id)
    ]);
    return json({ ok: true, ...(await storage(env, c)) });
  }
  if (cm && m === 'GET') {
    const c = await auth(req, env), id = cm[1];
    if (!await canSeeFile(env, c, id)) fail(404, 'not_found');
    await ensureCloud(env);
    const r = await env.DB.prepare('SELECT * FROM cloud WHERE file_id=? AND shard>=0').bind(id).first(); if (!r) fail(404, 'not_in_cloud', 'Not in the cloud');
    const S = shards(env)[r.shard]; if (!S) fail(404, 'not_in_cloud');
    // streamed a few parts at a time, so even a 400 MB file never sits whole in the worker's memory
    let next = 0;
    const stream = new ReadableStream({
      async pull(ctl) {
        if (next >= r.parts) return ctl.close();
        const { results } = await S.prepare('SELECT part, data FROM blobs WHERE id=? AND part>=? AND part<? ORDER BY part').bind(id, next, next + 4).all();
        if (!results.length) return ctl.error(new Error('incomplete'));
        for (const x of results) ctl.enqueue(new Uint8Array(x.data)); next += 4;
      }
    });
    return new Response(stream, { headers: { 'Content-Type': r.type || 'image/jpeg', 'Content-Length': String(r.size), 'Cache-Control': 'private, max-age=604800' } });
  }
  if (p === '/api/cloud' && m === 'GET') {   // owner: everything in the cloud, for backups
    const c = await auth(req, env); if (c.user.role !== 'owner') fail(403, 'forbidden'); await ensureCloud(env);
    const { results } = await env.DB.prepare('SELECT c.file_id id, c.size, c.type, c.created, f.meta, f.user_id, u.name owner FROM cloud c LEFT JOIN files f ON f.id=c.file_id LEFT JOIN users u ON u.id=f.user_id WHERE c.shard>=0 ORDER BY c.created').all();
    return json({ items: results.map(r => ({ id: r.id, size: r.size, type: r.type, created: r.created, name: (parse(r.meta) || {}).name || r.id, owner: r.owner || '' })), ...(await storage(env, c)) });
  }
  if (p === '/api/cloud/free' && m === 'POST') {   // owner: remove cloud copies (after backing them up); phones keep theirs
    const c = await auth(req, env); if (c.user.role !== 'owner') fail(403, 'forbidden');
    const b = await body(req), ids = [...new Set((b.ids || []).map(String))].slice(0, 2000); let n = 0;
    for (const id of ids) n += await dropCloud(env, id);
    return json({ ok: true, freed: n, ...(await storage(env, c)) });
  }

  /* ---------- originals: relayed from the device that holds them ---------- */
  if (p === '/api/originals' && m === 'POST') {
    const c = await auth(req, env), b = await body(req), fileId = String(b.file || '');
    const f = await env.DB.prepare('SELECT user_id, device_id, meta FROM files WHERE id=?').bind(fileId).first();
    if (!f || !await canSeeFile(env, c, fileId)) fail(404, 'not_found', 'This attachment is not in your log');
    if (f.user_id === c.user.id && f.device_id === c.device) fail(409, 'local', 'This attachment is on this phone');
    const open = await env.DB.prepare("SELECT id, status FROM img_requests WHERE file_id=? AND requester_id=? AND status IN ('pending','ready') AND created > ?").bind(fileId, c.user.id, now() - DAY).first();
    if (open) return json({ id: open.id, status: open.status });
    const id = uid(12), meta = parse(f.meta) || {};
    await env.DB.prepare('INSERT INTO img_requests (id,owner_id,file_id,device_id,requester_id,status,created,updated,name,type) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id, f.user_id, fileId, f.device_id, c.user.id, 'pending', now(), now(), meta.name || null, meta.type || null).run();
    if (f.user_id !== c.user.id) { // let the holder know (at most every 10 minutes per person asking)
      const recent = await env.DB.prepare("SELECT 1 FROM notifications WHERE user_id=? AND kind='orig_req' AND created > ? AND data LIKE ?").bind(f.user_id, now() - 600000, `%"from":"${c.user.id}"%`).first();
      if (!recent) await notify(env, ctx, [f.user_id], 'orig_req', 'Attachments requested', `${c.user.name} needs attachments that are on your phone. Open Residency Log to send them.`, { from: c.user.id });
    }
    return json({ id, status: 'pending' });
  }
  if (p === '/api/originals/inbox' && m === 'GET') {
    const c = await auth(req, env);
    const { results } = await env.DB.prepare("SELECT r.id, r.file_id, r.requester_id, r.created, u.name requester FROM img_requests r JOIN users u ON u.id = r.requester_id WHERE r.owner_id=? AND r.status='pending' AND (r.device_id IS NULL OR r.device_id=?) AND r.created > ? ORDER BY r.created").bind(c.user.id, c.device || '', now() - 3 * DAY).all();
    return json({ requests: results });
  }
  const om = p.match(/^\/api\/originals\/([a-f0-9]+)(\/data|\/fail)?$/);
  if (om) {
    const c = await auth(req, env), id = om[1];
    const r = await env.DB.prepare('SELECT * FROM img_requests WHERE id=?').bind(id).first(); if (!r) fail(404, 'not_found');
    if (om[2] === '/data' && m === 'PUT') {
      if (r.owner_id !== c.user.id) fail(403, 'forbidden');
      if ((+req.headers.get('Content-Length') || 0) > MAX_ORIGINAL) fail(413, 'too_big', 'File is larger than 24 MB');
      const buf = await req.arrayBuffer(); if (buf.byteLength > MAX_ORIGINAL) fail(413, 'too_big', 'File is larger than 24 MB');
      await env.RELAY.put('orig:' + id, buf, { expirationTtl: RELAY_TTL, metadata: { type: req.headers.get('X-File-Type') || 'application/octet-stream', name: decodeURIComponent(req.headers.get('X-File-Name') || '') } });
      await env.DB.prepare("UPDATE img_requests SET status='ready', updated=?, size=? WHERE id=?").bind(now(), buf.byteLength, id).run();
      return json({ ok: true });
    }
    if (om[2] === '/fail' && m === 'POST') {
      if (r.owner_id !== c.user.id) fail(403, 'forbidden'); const b = await body(req);
      await env.DB.prepare("UPDATE img_requests SET status='failed', error=?, updated=? WHERE id=?").bind(String(b.error || 'unavailable').slice(0, 200), now(), id).run();
      return json({ ok: true });
    }
    if (r.requester_id !== c.user.id && r.owner_id !== c.user.id) fail(403, 'forbidden');
    if (om[2] === '/data' && m === 'GET') {
      const v = await env.RELAY.getWithMetadata('orig:' + id, { type: 'arrayBuffer' });
      if (!v.value) fail(410, 'gone', 'This file is no longer available — ask again');
      await env.RELAY.delete('orig:' + id);
      await env.DB.prepare("UPDATE img_requests SET status='done', updated=? WHERE id=?").bind(now(), id).run();
      return new Response(v.value, { headers: { 'Content-Type': v.metadata?.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(v.metadata?.name || ''), 'X-File-Type': v.metadata?.type || '', 'Cache-Control': 'no-store' } });
    }
    if (m === 'GET') return json({ id, status: r.status === 'pending' && r.created < now() - 3 * DAY ? 'expired' : r.status, error: r.error, size: r.size });
  }
  fail(404, 'not_found', 'Unknown endpoint');
}

/* ------------------------------------------------------------------ shared activities */
async function saveAct(env, ctx, c, a, rev, conflicts) {
  const me = c.user.id, id = String(a.id || '').slice(0, 64); if (!id) return;
  const cur = await env.DB.prepare('SELECT * FROM acts WHERE id=?').bind(id).first();
  const rows = cur ? (await env.DB.prepare('SELECT user_id, removed FROM act_members WHERE act_id=?').bind(id).all()).results : [];
  const was = new Map(rows.map(r => [r.user_id, !r.removed]));

  if (a.deleted) { // "delete" = leave: gone from my log, my tag removed; everyone else keeps it
    if (!cur || !was.get(me)) return;
    const data = parse(cur.data) || {}; data.tags = (data.tags || []).filter(t => t !== me);
    await env.DB.batch([
      env.DB.prepare('UPDATE acts SET data=?, rev=? WHERE id=?').bind(JSON.stringify(data), rev, id),
      env.DB.prepare('UPDATE act_members SET removed=1, rev=? WHERE act_id=? AND user_id=?').bind(rev, id, me),
      env.DB.prepare('UPDATE act_members SET rev=? WHERE act_id=? AND removed=0').bind(rev, id)
    ]);
    return;
  }
  if (!a.data || typeof a.data !== 'object') return;
  const updated = +a.updated || now();
  if (cur) {
    if (!was.get(me)) { conflicts.push({ id, reason: 'not_member' }); return; }   // removed from it meanwhile
    if (updated < cur.updated) { conflicts.push({ id, reason: 'older' }); return; } // someone edited it later
  }
  const creator = cur ? cur.creator : me;
  const data = { ...a.data, id, creator };
  const tags = await approvedIds(env, (data.tags || []).filter(t => t !== creator || (cur && !was.get(creator))));   // the creator is only 'tagged' to bring it back after they deleted it
  data.tags = tags;
  // members = everyone tagged + the creator (unless the creator deleted it and nobody tagged them back)
  const want = new Set(tags); if (!cur || was.get(creator)) want.add(creator);
  const st = [
    cur ? env.DB.prepare('UPDATE acts SET data=?, updated=?, rev=? WHERE id=?').bind(JSON.stringify(data), updated, rev, id)
        : env.DB.prepare('INSERT INTO acts (id,creator,data,updated,rev) VALUES (?,?,?,?,?)').bind(id, creator, JSON.stringify(data), updated, rev),
    env.DB.prepare('DELETE FROM act_files WHERE act_id=?').bind(id),
    ...[...new Set((data.files || []).map(String))].slice(0, 100).map(f => env.DB.prepare('INSERT OR IGNORE INTO act_files (act_id,file_id) VALUES (?,?)').bind(id, f))
  ];
  const added = [];
  for (const u of want) {
    if (!was.get(u)) added.push(u);
    st.push(env.DB.prepare('INSERT INTO act_members (act_id,user_id,removed,rev) VALUES (?,?,0,?) ON CONFLICT(act_id,user_id) DO UPDATE SET removed=0, rev=excluded.rev').bind(id, u, rev));
  }
  for (const [u, active] of was) if (active && !want.has(u)) st.push(env.DB.prepare('UPDATE act_members SET removed=1, rev=? WHERE act_id=? AND user_id=?').bind(rev, id, u));
  await env.DB.batch(st);
  const tagged = added.filter(u => u !== me);
  if (tagged.length) await notify(env, ctx, tagged, 'tag', `${c.user.name} tagged you`, `“${String(data.title || 'An activity').slice(0, 80)}” was added to your log`, { act: id });
}
async function saveFile(env, c, f, rev) {
  const id = String(f.id || '').slice(0, 64); if (!id) return;
  const cur = await env.DB.prepare('SELECT user_id FROM files WHERE id=?').bind(id).first();
  if (f.deleted) {
    if (!cur || cur.user_id !== c.user.id) return;
    const used = await env.DB.prepare('SELECT 1 FROM act_files af JOIN act_members m ON m.act_id=af.act_id AND m.removed=0 WHERE af.file_id=?').bind(id).first();
    if (used) return;   // still in someone's log
    await dropCloud(env, id, true);
    await env.DB.batch([env.DB.prepare('DELETE FROM files WHERE id=?').bind(id), env.DB.prepare('DELETE FROM thumbs WHERE id=?').bind(id)]);
    return;
  }
  if (!f.meta) return;
  if (!cur) await env.DB.prepare('INSERT INTO files (id,user_id,meta,device_id,updated,rev) VALUES (?,?,?,?,?,?)').bind(id, c.user.id, JSON.stringify(f.meta), f.device || c.device || null, +f.updated || now(), rev).run();
  else if (cur.user_id === c.user.id) await env.DB.prepare('UPDATE files SET meta=?, device_id=COALESCE(?, device_id), updated=?, rev=? WHERE id=?').bind(JSON.stringify(f.meta), f.device || null, +f.updated || now(), rev, id).run();
}

async function newSession(env, userId, device, deviceName) {
  const tok = uid(32), dev = device ? String(device).slice(0, 64) : uid(8), secret = uid(32);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sessions (token_hash,user_id,device_id,created,expires) VALUES (?,?,?,?,?)').bind(await sha256(tok), userId, dev, now(), now() + SESSION_DAYS * DAY),
    env.DB.prepare('INSERT INTO devices (id,user_id,name,last_seen) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id, last_seen=excluded.last_seen, name=COALESCE(excluded.name, devices.name)').bind(dev, userId, deviceName ? String(deviceName).slice(0, 80) : null, now()),
    env.DB.prepare('INSERT INTO device_trust (device_id,user_id,secret_hash,created) VALUES (?,?,?,?) ON CONFLICT(device_id,user_id) DO UPDATE SET secret_hash=excluded.secret_hash, created=excluded.created').bind(dev, userId, await sha256(secret), now())
  ]);
  const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(userId).first();
  return { token: tok, device: dev, deviceSecret: secret, user: publicUser(u) };
}

async function pull(env, who, since) {
  const LIM = 1000;
  const [a, s, top, ppl] = await env.DB.batch([
    env.DB.prepare('SELECT a.id, a.data, a.updated, a.creator, m.removed, m.rev FROM act_members m JOIN acts a ON a.id = m.act_id WHERE m.user_id=? AND m.rev>? ORDER BY m.rev LIMIT ' + LIM).bind(who, since),
    env.DB.prepare('SELECT k, v, updated, rev FROM state WHERE user_id=? AND rev>?').bind(who, since),
    env.DB.prepare("SELECT v FROM counter WHERE k='rev'"),
    env.DB.prepare("SELECT id, name FROM users WHERE status='approved'")
  ]);
  const capped = a.results.length === LIM;
  const acts = a.results.map(r => r.removed ? { id: r.id, deleted: true, rev: r.rev } : { id: r.id, data: parse(r.data), updated: r.updated, rev: r.rev });
  // attachments of my activities that changed, or of activities that just (re)appeared in my log
  await ensureCloud(env);
  const f = await env.DB.prepare('SELECT DISTINCT f.id, f.user_id, f.meta, f.device_id, f.has_thumb, f.updated, f.rev, (SELECT CASE WHEN c.shard>=0 THEN 1 ELSE 2 END FROM cloud c WHERE c.file_id = f.id) cloud FROM files f JOIN act_files af ON af.file_id = f.id JOIN act_members m ON m.act_id = af.act_id AND m.user_id = ? AND m.removed = 0 WHERE f.rev > ? OR m.rev > ?').bind(who, since, since).all();
  const files = f.results.map(r => ({ id: r.id, owner: r.user_id, meta: parse(r.meta), device: r.device_id, thumb: !!r.has_thumb, cloud: r.cloud === 1 ? true : r.cloud === 2 ? 'freed' : false, updated: r.updated }));
  const state = s.results.map(r => ({ k: r.k, v: parse(r.v), updated: r.updated }));
  const rev = capped ? a.results.at(-1).rev - 1 : top.results[0].v;
  return { rev, more: capped, acts, files, state, people: ppl.results };
}

/* ------------------------------------------------------------------ cloud image storage */
const shards = env => [env.IMG1, env.IMG2, env.IMG3, env.IMG4, env.IMG5].filter(Boolean);
let cloudReady = false; const shardReady = new WeakSet();
async function ensureCloud(env) {
  if (cloudReady) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS cloud (file_id TEXT PRIMARY KEY, shard INTEGER NOT NULL, size INTEGER NOT NULL, parts INTEGER NOT NULL, type TEXT, created INTEGER NOT NULL)'),
    env.DB.prepare("INSERT OR IGNORE INTO counter VALUES ('full_since', 0)")
  ]);
  cloudReady = true;
}
async function ensureShard(S) { if (shardReady.has(S)) return; await S.prepare('CREATE TABLE IF NOT EXISTS blobs (id TEXT NOT NULL, part INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (id, part))').run(); shardReady.add(S); }
const quotaOf = env => Math.min(+env.CLOUD_QUOTA_BYTES || CLOUD_QUOTA, shards(env).length * SHARD_CAP);   // CLOUD_QUOTA_BYTES: testing only
async function usage(env) {
  await ensureCloud(env);
  const { results } = await env.DB.prepare('SELECT shard, SUM(size) n FROM cloud WHERE shard>=0 GROUP BY shard').all();
  const per = shards(env).map((_, i) => results.find(r => r.shard === i)?.n || 0);
  return { per, used: per.reduce((a, b) => a + b, 0) };
}
async function pickShard(env, size) {
  const { per, used } = await usage(env);
  if (!per.length || used + size > quotaOf(env)) return -1;
  let best = -1; per.forEach((n, i) => { if (n + size <= SHARD_CAP && (best < 0 || n < per[best])) best = i; });
  return best;
}
async function storage(env, c) {
  const { used } = await usage(env), quota = quotaOf(env);
  const fs_ = (await env.DB.prepare("SELECT v FROM counter WHERE k='full_since'").first())?.v || 0;
  const need = (await env.DB.prepare("SELECT v FROM counter WHERE k='full_need'").first())?.v || 0;
  const full = fs_ > 0 && quota - used < need;   // stays "full" until the image that didn't fit would fit
  if (fs_ && !full) await env.DB.prepare("UPDATE counter SET v=0 WHERE k='full_since'").run();
  return { used, quota, full, fullSince: full ? fs_ : 0 };
}
async function warnFull(env, ctx, user) {
  let since = (await env.DB.prepare("SELECT v FROM counter WHERE k='full_since'").first())?.v || 0;
  if (!since) { since = now(); await env.DB.prepare("UPDATE counter SET v=? WHERE k='full_since'").bind(since).run(); }
  const own = await owners(env), told = async u => !!(await env.DB.prepare("SELECT 1 FROM notifications WHERE user_id=? AND kind='storage_full' AND created>=?").bind(u, since).first());
  const o = []; for (const u of own) if (!await told(u)) o.push(u);
  if (o.length) await notify(env, ctx, o, 'storage_full', 'Cloud image storage is full', 'Back up the cloud images and free some space. Until then new images stay on the phones they were added from.', { open: 'storage' });
  if (!own.includes(user.id) && !await told(user.id)) await notify(env, ctx, [user.id], 'storage_full', 'Cloud storage is full', 'New images stay on this phone for now — keep them backed up. They upload automatically once space frees up.', { open: 'storage' });
}
async function dropCloud(env, id, quiet) {
  await ensureCloud(env);
  try { const up = await env.DB.prepare('SELECT shard FROM cloud_up WHERE file_id=?').bind(id).first(); if (up) { const S0 = shards(env)[up.shard]; if (S0) await S0.prepare('DELETE FROM blobs WHERE id=?').bind(id).run(); await env.DB.prepare('DELETE FROM cloud_up WHERE file_id=?').bind(id).run(); } } catch {}
  const r = await env.DB.prepare('SELECT shard FROM cloud WHERE file_id=?').bind(id).first(); if (!r) return 0;
  if (r.shard < 0 && !quiet) return 0;
  const S = shards(env)[r.shard]; if (S) { await ensureShard(S); await S.prepare('DELETE FROM blobs WHERE id=?').bind(id).run(); }
  if (quiet) await env.DB.prepare('DELETE FROM cloud WHERE file_id=?').bind(id).run();   // the file itself is gone
  else await env.DB.prepare('UPDATE cloud SET shard=-1, size=0, parts=0 WHERE file_id=?').bind(id).run();   // keep a marker so it isn't uploaded again
  if (!quiet) await env.DB.prepare('UPDATE files SET rev=? WHERE id=?').bind(await nextRev(env), id).run();
  return 1;
}
