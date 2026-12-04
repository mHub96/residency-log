// Residency Log — cloud sync (Cloudflare Worker + D1). © Ph. Hanan Abdulameer.
//
// • The phone stays the main copy and works offline. Every local write is queued (outbox) and pushed; changes made on other
//   devices are pulled. Conflicts: the most recent edit wins.
// • Photos: only small thumbnails go to the cloud. Originals stay on the phone they were added on. Anyone allowed to see the entry
//   can *ask* for an original; the phone that holds it sends it through a one-hour relay the next time it is online with the app
//   open, and the photo is then shown to the person who asked (kept in memory only, never stored on their device).
import * as db from './db.js';

export const API = (() => { try { return localStorage.getItem('rl.api') || 'https://residency-log-api.mrjps5-001.workers.dev'; } catch { return 'https://residency-log-api.mrjps5-001.workers.dev'; } })();   // rl.api: local testing only
const LS = 'rl.sync', SYNC_KV = ['profile', 'targets', 'yearStart', 'supervisor', 'resSig'];
const OUT = 'syncOutbox', REV = 'syncRev';
let H = {};                    // hooks from app: t, toast, onRemote(), myName
let sess = null;               // {token, device, user}
let outbox = { acts: {}, files: {}, kv: {}, thumbs: {} };
let applying = false, timer = null, running = null, lastOk = 0, lastErr = '';
const relayed = new Map();     // fileId → File (originals received this session)
const waiting = new Map();     // requestId → {fileId, user, resolve}
const listeners = new Set();

const now = () => Date.now();
const emit = () => listeners.forEach(f => { try { f(status()); } catch {} });
export const onStatus = f => { listeners.add(f); return () => listeners.delete(f); };
export const status = () => ({ signedIn: !!sess, user: sess?.user || null, device: sess?.device || null, lastOk, lastErr, busy: !!running, pending: pendingCount(), online: navigator.onLine });
const pendingCount = () => Object.keys(outbox.acts).length + Object.keys(outbox.files).length + Object.keys(outbox.kv).length + Object.keys(outbox.thumbs).length;
export const user = () => sess?.user || null;
export const device = () => sess?.device || localDevice();
function localDevice() { let d = localStorage.getItem('rl.device'); if (!d) { d = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('rl.device', d); } return d; }
function deviceName() { const ua = navigator.userAgent; const m = ua.match(/\(([^)]+)\)/); return (/(Android|iPhone|iPad|Windows|Mac OS X|Linux)/.exec(m?.[1] || '')?.[1] || 'Device') + ' · ' + (/(Edg|Chrome|Firefox|Safari)\//.exec(ua)?.[1] || 'Browser'); }

/* ---------------- HTTP ---------------- */
class ApiError extends Error { constructor(status, code, msg) { super(msg || code); this.status = status; this.code = code; } }
async function call(path, { method = 'GET', body, raw, headers = {} } = {}) {
  const h = { ...headers }; if (sess?.token) h.Authorization = 'Bearer ' + sess.token; h['X-Device'] = device();
  let b = body; if (body !== undefined && !raw) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  let r; try { r = await fetch(API + path, { method, headers: h, body: b }); } catch { throw new ApiError(0, 'offline', H.t?.('syncOffline') || 'Offline'); }
  if (raw === 'response') { if (!r.ok) { const j = await r.json().catch(() => ({})); throw new ApiError(r.status, j.error, j.message); } return r; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && sess) { signOutLocal(); H.toast?.(H.t?.('syncSignedOut') || 'Signed out', 'info'); }
    throw new ApiError(r.status, j.error, j.message);
  }
  return j;
}

/* ---------------- outbox ---------------- */
async function saveOutbox() { await db.rawKvSet(OUT, outbox); emit(); }
function mark(kind, key) { if (applying || !sess) return; outbox[kind][key] = now(); saveOutbox(); schedule(1500); }
db.onChange((st, k) => {
  if (applying || !sess) return;
  if (st === 'acts') mark('acts', k);
  else if (st === 'files') { mark('files', k); outbox.thumbs[k] = now(); }
  else if (st === 'kv' && SYNC_KV.includes(k)) mark('kv', k);
});
async function markEverything() { // first sign-in on a device that already has data: upload it all
  const [acts, files] = await Promise.all([db.all('acts'), db.all('files')]);
  const t0 = now();
  acts.forEach(a => outbox.acts[a.id] = a.updated || a.created || t0);
  files.filter(f => !f.origin || f.origin === device()).forEach(f => { outbox.files[f.id] = t0; if (f.thumb) outbox.thumbs[f.id] = t0; });
  for (const k of SYNC_KV) if (await db.kvGet(k) != null) outbox.kv[k] = t0;
  await saveOutbox();
}

/* ---------------- sync ---------------- */
export function schedule(ms = 0) { clearTimeout(timer); if (sess) timer = setTimeout(() => syncNow().catch(() => {}), ms); }
export async function syncNow() {
  if (!sess) return; if (running) return running;
  running = (async () => {
    emit();
    try {
      for (let round = 0; round < 6; round++) {
        const snap = JSON.parse(JSON.stringify({ acts: outbox.acts, files: outbox.files, kv: outbox.kv }));
        const changes = { acts: [], files: [], state: [] };
        for (const [id, ts] of Object.entries(snap.acts).slice(0, 400)) { const a = await db.get('acts', id); changes.acts.push(a ? { id, data: a, updated: Math.max(ts, a.updated || 0) } : { id, deleted: true, updated: ts }); }
        for (const [id, ts] of Object.entries(snap.files).slice(0, 400)) { const f = await db.get('files', id); changes.files.push(f ? { id, meta: metaOf(f), updated: ts, device: f.origin || device() } : { id, deleted: true, updated: ts }); }
        for (const [k, ts] of Object.entries(snap.kv)) changes.state.push({ k, v: (await db.kvGet(k)) ?? null, updated: ts });
        const since = (await db.kvGet(REV)) || 0;
        const res = await call('/api/sync', { method: 'POST', body: { since, changes, deviceName: deviceName() } });
        // clear what was sent (unless it changed again meanwhile)
        for (const c of changes.acts) if (outbox.acts[c.id] === snap.acts[c.id]) delete outbox.acts[c.id];
        for (const c of changes.files) if (outbox.files[c.id] === snap.files[c.id]) delete outbox.files[c.id];
        for (const c of changes.state) if (outbox.kv[c.k] === snap.kv[c.k]) delete outbox.kv[c.k];
        await saveOutbox();
        const changed = await apply(res);
        await db.rawKvSet(REV, res.rev);
        if (changed) H.onRemote?.();
        if (!res.more && !Object.keys(outbox.acts).length && !Object.keys(outbox.files).length && !Object.keys(outbox.kv).length) break;
      }
      await pushThumbs();
      await serveInbox(false);
      await pollWaiting();
      lastOk = now(); lastErr = '';
    } catch (e) { lastErr = e.message || String(e); if (e.code !== 'offline') console.warn('sync', e); throw e; }
    finally { running = null; emit(); }
  })();
  return running;
}
const metaOf = f => ({ name: f.name, type: f.type, size: f.size, lastModified: f.lastModified, image: !!f.image, w: f.w || 0, h: f.h || 0 });

async function apply(res) {
  applying = true; let changed = false;
  try {
    for (const a of res.acts) {
      if (outbox.acts[a.id]) continue;               // a newer local edit is waiting to go up
      if (a.deleted) { if (await db.get('acts', a.id)) { await db.rawDel('acts', a.id); changed = true; } continue; }
      const cur = await db.get('acts', a.id);
      if (!cur || JSON.stringify(cur) !== JSON.stringify(a.data)) { await db.rawPut('acts', a.data); changed = true; }
    }
    for (const f of res.files) {
      if (outbox.files[f.id]) continue;
      if (f.deleted) { if (await db.get('files', f.id)) { await db.rawDel('files', f.id); changed = true; } continue; }
      const cur = await db.get('files', f.id);
      if (cur && (!cur.origin || cur.origin === device())) { // ours: keep the handle & thumbnail, only adopt metadata
        const merged = { ...cur, ...f.meta, origin: cur.origin || device() };
        if (JSON.stringify(metaOf(cur)) !== JSON.stringify(metaOf(merged))) { await db.rawPut('files', merged); changed = true; }
        continue;
      }
      const rec = { id: f.id, ...f.meta, origin: f.device || 'unknown', handle: null, thumb: cur?.thumb || null };
      if (!rec.thumb && f.thumb) rec.thumb = await fetchThumb(f.id).catch(() => null);
      await db.rawPut('files', rec); changed = true;
    }
    for (const s of res.state) {
      if (outbox.kv[s.k]) continue;
      const cur = await db.kvGet(s.k);
      if (JSON.stringify(cur ?? null) !== JSON.stringify(s.v)) { await db.rawKvSet(s.k, s.v); changed = true; }
    }
  } finally { applying = false; }
  return changed;
}
async function fetchThumb(id, user) {
  const r = await call(`/api/thumb/${encodeURIComponent(id)}${user ? '?user=' + user : ''}`, { raw: 'response' });
  return await r.blob();
}
async function pushThumbs() {
  for (const id of Object.keys(outbox.thumbs)) {
    const ts = outbox.thumbs[id], f = await db.get('files', id);
    if (f?.thumb && (!f.origin || f.origin === device())) {
      if (Object.keys(outbox.files).includes(id)) continue; // metadata must exist first
      await call(`/api/thumb/${encodeURIComponent(id)}`, { method: 'PUT', body: f.thumb, raw: true, headers: { 'Content-Type': f.thumb.type || 'image/jpeg' } });
    }
    if (outbox.thumbs[id] === ts) delete outbox.thumbs[id];
  }
  await saveOutbox();
}

/* ---------------- account ---------------- */
async function start(s, { fresh }) {
  sess = s; localStorage.setItem(LS, JSON.stringify(s)); emit();
  if (fresh) {
    // a different account than last time on this device? start its pull from scratch
    const last = localStorage.getItem('rl.syncUser');
    if (last !== s.user.id) { await db.rawKvSet(REV, 0); localStorage.setItem('rl.syncUser', s.user.id); }
    await markEverything();
  }
  schedule(0);
}
export async function register({ email, password, name, setupCode }) {
  const r = await call('/api/register', { method: 'POST', body: { email, password, name, setupCode, device: localDevice(), deviceName: deviceName() } });
  if (r.token) await start({ token: r.token, device: r.device, user: r.user }, { fresh: true });
  return r.status;
}
export async function signIn({ email, password }) {
  const r = await call('/api/login', { method: 'POST', body: { email, password, device: localDevice(), deviceName: deviceName() } });
  await start({ token: r.token, device: r.device, user: r.user }, { fresh: true });
  return r.user;
}
function signOutLocal() { sess = null; localStorage.removeItem(LS); clearTimeout(timer); emit(); }
export async function signOut() { try { await call('/api/logout', { method: 'POST' }); } catch {} signOutLocal(); }
export const changePassword = (old, password) => call('/api/password', { method: 'POST', body: { old, password } });

/* ---------------- owner ---------------- */
export const users = async () => (await call('/api/users')).users;
export const setUser = (id, act) => call(`/api/users/${id}/${act}`, { method: 'POST' });
export async function logOf(userId) {
  const r = await call('/api/log?user=' + encodeURIComponent(userId));
  return { acts: r.acts.filter(a => !a.deleted).map(a => a.data), files: new Map(r.files.filter(f => !f.deleted).map(f => [f.id, { id: f.id, ...f.meta, origin: f.device, thumb: null, hasThumb: f.thumb, owner: userId }])), state: Object.fromEntries(r.state.map(s => [s.k, s.v])) };
}
export const thumbOf = (userId, fileId) => fetchThumb(fileId, userId);

/* ---------------- originals on demand ---------------- */
export const relayedFile = id => relayed.get(id) || null;
// Is this record's original on another device? (only then is "ask the phone" meaningful)
export const isRemote = r => !!sess && !!r && ((r.origin && r.origin !== device()) || !!r.owner);
export function requestOriginal(r) {
  if (relayed.has(r.id)) return Promise.resolve(relayed.get(r.id));
  return new Promise(async (resolve, reject) => {
    try {
      const res = await call('/api/originals', { method: 'POST', body: { file: r.id, user: r.owner || undefined } });
      waiting.set(res.id, { fileId: r.id, name: r.name, resolve, reject, t0: now() });
      pollSoon(res.status === 'ready' ? 0 : 2500);
    } catch (e) { reject(e); }
  });
}
let pollT = null;
function pollSoon(ms) { clearTimeout(pollT); pollT = setTimeout(async () => { await pollWaiting().catch(() => {}); if (waiting.size) pollSoon(document.hidden ? 15000 : 4000); }, ms); }
async function pollWaiting() {
  for (const [id, w] of [...waiting]) {
    const s = await call('/api/originals/' + id);
    if (s.status === 'ready') {
      const r = await call(`/api/originals/${id}/data`, { raw: 'response' });
      const blob = await r.blob(), type = r.headers.get('X-File-Type') || blob.type, name = decodeURIComponent(r.headers.get('X-File-Name') || '') || w.name;
      const file = new File([blob], name, { type }); relayed.set(w.fileId, file); waiting.delete(id); w.resolve(file);
      H.toast?.(H.t?.('origArrived', { x: name }) || 'Photo received', 'check'); H.onOriginal?.(w.fileId);
    } else if (s.status === 'failed' || s.status === 'expired' || s.status === 'done') { waiting.delete(id); w.reject(new ApiError(410, s.status, s.error || s.status)); }
  }
}
export const waitingCount = () => waiting.size;

// This phone: answer requests for photos it holds
let inbox = [];
export const inboxItems = () => inbox;
export async function serveInbox(interactive) {
  if (!sess) return;
  const { requests } = await call('/api/originals/inbox');
  const left = [];
  for (const q of requests) {
    const f = await db.get('files', q.file_id);
    if (!f) { await call(`/api/originals/${q.id}/fail`, { method: 'POST', body: { error: 'not_on_this_device' } }).catch(() => {}); continue; }
    const file = await H.original?.(f, interactive);
    if (!file) { left.push({ ...q, name: f.name }); continue; }
    try {
      await call(`/api/originals/${q.id}/data`, { method: 'PUT', body: file, raw: true, headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name), 'X-File-Type': file.type || f.type || '' } });
      H.toast?.(H.t?.('origSent', { x: q.requester || '' }) || 'Photo sent', 'check');
    } catch (e) { if (e.code === 'too_big') await call(`/api/originals/${q.id}/fail`, { method: 'POST', body: { error: 'too_big' } }).catch(() => {}); else left.push({ ...q, name: f.name }); }
  }
  inbox = left; H.onInbox?.(inbox);
}

/* ---------------- boot ---------------- */
let watching = false;
function watch() {
  if (watching) return; watching = true;
  setInterval(() => { if (sess && !document.hidden) schedule(0); }, 45000);
  document.addEventListener('visibilitychange', () => { if (sess && !document.hidden) schedule(300); });
  addEventListener('online', () => { if (sess) schedule(300); }); addEventListener('offline', emit);
}
export async function init(hooks) {
  H = hooks;
  try { outbox = { acts: {}, files: {}, kv: {}, thumbs: {}, ...((await db.kvGet(OUT)) || {}) }; } catch {}
  try { sess = JSON.parse(localStorage.getItem(LS) || 'null'); } catch { sess = null; }
  emit(); watch();
  if (!sess) return;
  schedule(800);
  // refresh our own account (role / approval may have changed)
  call('/api/me').then(r => { if (sess) { sess.user = r.user; localStorage.setItem(LS, JSON.stringify(sess)); emit(); } }).catch(() => {});
}
