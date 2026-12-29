// Residency Log — accounts & cloud sync (Cloudflare Worker + D1). © Ph. Hanan Abdulameer.
//
// • Signing in is required to use the app. The phone keeps a full offline copy; every local write is queued and pushed,
//   and changes from other devices and teammates are pulled. Conflicts: the latest edit wins.
// • Remembered phones: each sign-in stores a private key for that account on this phone (kept after signing out), which lets
//   "Forgot password" reset the password right here. The owner is notified.
// • Shared activities: tagging people adds the activity to their logs. Any member can edit it; deleting it removes it from
//   your log only (and your tag). Every attachment gets a cloud copy (2 GB shared; images compressed, high resolution) so teammates can open
//   them while the uploader's phone is off; teammates' phones download and keep their own copy. When the cloud is full,
//   images stay on the phone they were added from (relayed on request, as for other files) and upload — oldest first —
//   as soon as space frees up.
// • Push notifications: tags, sign-ups, approvals, password resets and attachment requests.
import * as db from './db.js';
import { Jobs } from './jobs.js';

const DEFAULT_API = 'https://residency-log-api.mrjps5-001.workers.dev';
export const API = (() => { try { return localStorage.getItem('rl.api') || DEFAULT_API; } catch { return DEFAULT_API; } })();   // rl.api: local testing only
const LS = 'rl.sync', TRUST = 'rl.trust', SYNC_KV = ['profile', 'targets', 'yearStart', 'supervisor', 'resSig'];
const OUT = 'syncOutbox', REV = 'syncRev', PEOPLE = 'people', NSEEN = 'notifSeen';
let H = {};
let sess = null;               // {token, device, user}
let outbox = { acts: {}, files: {}, kv: {}, thumbs: {} };
let applying = false, timer = null, running = null, lastOk = 0, lastErr = '';
let people = [];               // [{id, name}] approved members, for names and tagging
const fetched = new Map();     // teammates' attachments already asked for this session: id → 'relay' | 'cloud'
const waiting = new Map();     // requestId → {fileId, name, resolve, reject, keep}
const listeners = new Set();

const now = () => Date.now();
const emit = () => listeners.forEach(f => { try { f(status()); } catch {} });
export const onStatus = f => { listeners.add(f); return () => listeners.delete(f); };
export const status = () => ({ signedIn: !!sess, approved: sess?.user?.status === 'approved', user: sess?.user || null, device: sess?.device || null, lastOk, lastErr, busy: !!running, pending: pendingCount(), online: navigator.onLine });
const pendingCount = () => Object.keys(outbox.acts).length + Object.keys(outbox.files).length + Object.keys(outbox.kv).length + Object.keys(outbox.thumbs).length;
const queued = () => Object.keys(outbox.acts).length + Object.keys(outbox.files).length + Object.keys(outbox.kv).length;
export const user = () => sess?.user || null;
export const me = () => sess?.user?.id || null;
export const isApproved = () => sess?.user?.status === 'approved';
export const device = () => sess?.device || localDevice();
export const peopleList = () => people;
export const nameOf = id => id === me() ? (sess?.user?.name || '') : (people.find(p => p.id === id)?.name || '');
function localDevice() { let d = localStorage.getItem('rl.device'); if (!d) { d = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('rl.device', d); } return d; }
function deviceName() { const ua = navigator.userAgent; const m = ua.match(/\(([^)]+)\)/); return (/(Android|iPhone|iPad|Windows|Mac OS X|Linux)/.exec(m?.[1] || '')?.[1] || 'Device') + ' · ' + (/(Edg|Chrome|Firefox|Safari)\//.exec(ua)?.[1] || 'Browser'); }
const trustMap = () => { try { return JSON.parse(localStorage.getItem(TRUST) || '{}'); } catch { return {}; } };

/* ---------------- HTTP ---------------- */
export class ApiError extends Error { constructor(status, code, msg) { super(msg || code); this.status = status; this.code = code; } }
async function call(path, { method = 'GET', body, raw, headers = {} } = {}) {
  const h = { ...headers }; if (sess?.token) h.Authorization = 'Bearer ' + sess.token; h['X-Device'] = device();
  let b = body; if (body !== undefined && !raw) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  let r; try { r = await fetch(API + path, { method, headers: h, body: b }); } catch { throw new ApiError(0, 'offline', H.t?.('syncOffline') || 'Offline'); }
  if (raw === 'response') { if (!r.ok) { const j = await r.json().catch(() => ({})); throw new ApiError(r.status, j.error, j.message); } return r; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && sess && path !== '/api/password') { signOutLocal(); H.onSignedOut?.(); }
    throw new ApiError(r.status, j.error, j.message);
  }
  return j;
}

// uploads with progress (fetch cannot report upload progress, XMLHttpRequest can) and downloads read chunk by chunk,
// so every transfer shows its percentage, size and speed in the progress icon
function upload(path, body, headers = {}, onProgress) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open('PUT', API + path);
    if (sess?.token) x.setRequestHeader('Authorization', 'Bearer ' + sess.token); x.setRequestHeader('X-Device', device());
    for (const k in headers) x.setRequestHeader(k, headers[k]);
    if (onProgress) x.upload.onprogress = e => onProgress(e.loaded, e.lengthComputable ? e.total : body.size || 0);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} if (x.status >= 200 && x.status < 300) res(j); else { if (x.status === 401 && sess) { signOutLocal(); H.onSignedOut?.(); } rej(new ApiError(x.status, j.error, j.message)); } };
    x.onerror = () => rej(new ApiError(0, 'offline', H.t?.('syncOffline') || 'Offline'));
    x.send(body);
  });
}
async function download(res, onProgress, hint = 0) {
  const total = +res.headers.get('Content-Length') || hint || 0;
  if (!res.body?.getReader) { const b = await res.blob(); onProgress?.(b.size, total || b.size); return b; }
  const rd = res.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress?.(got, total); }
  return new Blob(parts, { type: res.headers.get('Content-Type') || '' });
}

/* ---------------- outbox ---------------- */
async function saveOutbox() { await db.rawKvSet(OUT, outbox); emit(); }
function mark(kind, key) { if (applying || !isApproved()) return; outbox[kind][key] = now(); saveOutbox(); schedule(1500); }
db.onChange((st, k) => {
  if (applying || !isApproved()) return;
  if (st === 'acts') mark('acts', k);
  else if (st === 'files') { mark('files', k); outbox.thumbs[k] = now(); }
  else if (st === 'kv' && SYNC_KV.includes(k)) mark('kv', k);
});
async function markEverything() { // data from before this phone ever signed in becomes this account's
  const [acts, files] = await Promise.all([db.all('acts'), db.all('files')]);
  const t0 = now(), mine = me();
  applying = true;
  try { for (const a of acts) if (!a.creator) { a.creator = mine; a.tags = a.tags || []; await db.rawPut('acts', a); } } finally { applying = false; }
  acts.forEach(a => outbox.acts[a.id] = a.updated || a.created || t0);
  files.forEach(f => { outbox.files[f.id] = t0; if (f.thumb) outbox.thumbs[f.id] = t0; });
  for (const k of SYNC_KV) if (await db.kvGet(k) != null) outbox.kv[k] = t0;
  await saveOutbox();
}
async function wipeLocal() { // a different account signs in on this phone: the previous account's copy goes (it lives in the cloud)
  for (const st of ['acts', 'files']) await db.clear(st);
  for (const k of [...SYNC_KV, OUT, REV, PEOPLE, NSEEN]) await db.rawKvSet(k, undefined);
  outbox = { acts: {}, files: {}, kv: {}, thumbs: {} };
}

/* ---------------- sync ---------------- */
export function schedule(ms = 0) { clearTimeout(timer); if (isApproved()) timer = setTimeout(() => syncNow().catch(() => {}), ms); }
export async function syncNow() {
  if (!isApproved()) return; if (running) return running;
  running = (async () => {
    emit();
    const jb = Jobs.start(H.t('jbSync'), { delay: 1500, text: H.t('jbSyncD') });   // routine syncs are quick; a slow one shows in the icon
    try {
      for (let round = 0; round < 8; round++) {
        const snap = JSON.parse(JSON.stringify({ acts: outbox.acts, files: outbox.files, kv: outbox.kv }));
        const aIds = Object.keys(snap.acts).slice(0, 250), fIds = Object.keys(snap.files).slice(0, 250), kIds = Object.keys(snap.kv);
        const changes = { acts: [], files: [], state: [] };
        for (const id of aIds) { const a = await db.get('acts', id), ts = snap.acts[id]; changes.acts.push(a ? { id, data: a, updated: Math.max(ts, a.updated || 0) } : { id, deleted: true, updated: ts }); }
        for (const id of fIds) { const f = await db.get('files', id), ts = snap.files[id]; if (f && f.owner && f.owner !== me()) continue; changes.files.push(f ? { id, meta: metaOf(f), updated: ts, device: f.origin || device() } : { id, deleted: true, updated: ts }); }
        for (const k of kIds) changes.state.push({ k, v: (await db.kvGet(k)) ?? null, updated: snap.kv[k] });
        const since = (await db.kvGet(REV)) || 0;
        const res = await call('/api/sync', { method: 'POST', body: { since, changes, deviceName: deviceName() } });
        for (const id of aIds) if (outbox.acts[id] === snap.acts[id]) delete outbox.acts[id];
        for (const id of fIds) if (outbox.files[id] === snap.files[id]) delete outbox.files[id];
        for (const k of kIds) if (outbox.kv[k] === snap.kv[k]) delete outbox.kv[k];
        await saveOutbox();
        const changed = await apply(res);
        // an edit was refused (a later edit exists, or I was untagged meanwhile): pull everything again to get the server's copy
        await db.rawKvSet(REV, res.conflicts?.length ? 0 : res.rev);
        if (changed) H.onRemote?.();
        if (!res.more && !res.conflicts?.length && !queued()) break;
      }
      jb.set(H.t('jbSyncThumbs'));
      await pushThumbs();
      pumpUploads();
      jb.set(H.t('jbSyncFiles'));
      await serveInbox(false).catch(() => {});
      await fetchShared().catch(() => {});
      await pollWaiting().catch(() => {});
      await checkNotifications().catch(() => {});
      lastOk = now(); lastErr = '';
    } catch (e) { lastErr = e.message || String(e); if (e.code !== 'offline') console.warn('sync', e); throw e; }
    finally { jb.done(); running = null; emit(); }
  })();
  return running;
}
const metaOf = f => ({ name: f.name, type: f.type, size: f.size, lastModified: f.lastModified, image: !!f.image, w: f.w || 0, h: f.h || 0 });

async function apply(res) {
  applying = true; let changed = false;
  try {
    if (res.people) { if (JSON.stringify(res.people) !== JSON.stringify(people)) changed = true; people = res.people; await db.rawKvSet(PEOPLE, people); }
    const gone = [];
    for (const a of res.acts) {
      if (outbox.acts[a.id]) continue;
      if (a.deleted) { const cur = await db.get('acts', a.id); if (cur) { await db.rawDel('acts', a.id); gone.push(...(cur.files || [])); changed = true; } continue; }
      const cur = await db.get('acts', a.id);
      if (!cur || JSON.stringify(cur) !== JSON.stringify(a.data)) { await db.rawPut('acts', a.data); changed = true; }
    }
    for (const f of res.files) {
      if (outbox.files[f.id]) continue;
      const cur = await db.get('files', f.id);
      if (cur && (!cur.origin || cur.origin === device()) && (!f.owner || f.owner === me())) {   // our own attachment on this phone
        if ((cur.cloud || false) !== f.cloud && !(cur.cloud === 'skip' && !f.cloud)) await db.rawPut('files', { ...cur, cloud: f.cloud });
        continue;
      }
      const rec = { ...(cur || {}), id: f.id, ...f.meta, origin: f.device || 'unknown', owner: f.owner, handle: null, thumb: cur?.thumb || null, cloud: f.cloud === true };
      if (!rec.thumb && f.thumb) rec.thumb = await fetchThumb(f.id).catch(() => null);
      if (!cur || JSON.stringify(metaOf(cur)) !== JSON.stringify(metaOf(rec)) || (!cur.thumb && rec.thumb) || !!cur.cloud !== rec.cloud) { await db.rawPut('files', rec); changed = true; }
    }
    if (gone.length) { // attachments of activities that left my log, unless another of my activities still uses them
      const still = new Set((await db.all('acts')).flatMap(a => a.files || []));
      for (const id of gone) if (!still.has(id)) await db.rawDel('files', id);
    }
    for (const s of res.state) {
      if (outbox.kv[s.k]) continue;
      const cur = await db.kvGet(s.k);
      if (JSON.stringify(cur ?? null) !== JSON.stringify(s.v)) { await db.rawKvSet(s.k, s.v); changed = true; }
    }
  } finally { applying = false; }
  return changed;
}
async function fetchThumb(id) { const r = await call(`/api/thumb/${encodeURIComponent(id)}`, { raw: 'response' }); return await r.blob(); }
async function pushThumbs() {
  for (const id of Object.keys(outbox.thumbs)) {
    if (outbox.files[id]) continue;   // its metadata goes first
    const ts = outbox.thumbs[id], f = await db.get('files', id);
    if (f?.thumb && (!f.owner || f.owner === me()) && (!f.origin || f.origin === device())) {
      try { await call(`/api/thumb/${encodeURIComponent(id)}`, { method: 'PUT', body: f.thumb, raw: true, headers: { 'Content-Type': f.thumb.type || 'image/jpeg' } }); }
      catch (e) { if (e.status !== 403 && e.status !== 413) throw e; }
    }
    if (outbox.thumbs[id] === ts) delete outbox.thumbs[id];
  }
  await saveOutbox();
}
// Teammates' attachments: fetch each from the phone that holds it, and keep a copy on this phone
async function fetchShared() {
  for (const f of await db.all('files')) {
    if (f.blob || !f.owner || f.owner === me()) continue;
    const how = fetched.get(f.id);
    if (how === 'cloud' || (how === 'relay' && !f.cloud)) continue;
    if (f.cloud === true) {   // in the cloud now (even if we were already waiting for the owner's phone): download it straight away
      fetched.set(f.id, 'cloud');
      fromCloud(f, true).then(file => { for (const [id, w] of [...waiting]) if (w.fileId === f.id) { waiting.delete(id); w.resolve(file); } }).catch(() => fetched.delete(f.id));
      continue;
    }
    fetched.set(f.id, 'relay');
    if (!f.image && (f.size || 0) > RELAY_MAX) { fetched.delete(f.id); continue; }   // too big for the relay: wait for its cloud copy
    requestOriginal(f, { keep: true }).catch(() => fetched.delete(f.id));
  }
}

/* ---------------- cloud copies of my images — and of files too big for the phone-to-phone relay ---------------- */
export const RELAY_MAX = 23 * 1024 * 1024;   // the relay takes up to 24 MB; anything bigger (PDFs, slides…) goes to cloud storage instead
const needsCloud = () => true;   // every attachment (photos, PDFs, slides…) goes to the cloud, so tagged teammates get it even when the owner's phone is off
// Oldest first, so images that waited while the cloud was full go up before new ones.
let store = { used: 0, quota: 0, full: false, checked: 0 }, pumping = false;
export const storageInfo = () => store;
export async function storage() { const r = await call('/api/storage'); store = { ...r, checked: now() }; H.onStorage?.(store); return store; }
async function myUploads() {
  const list = (await db.all('files')).filter(f => needsCloud(f) && !f.cloud && (!f.owner || f.owner === me()) && (!f.origin || f.origin === device()));
  return list.sort((a, b) => (a.added || a.lastModified || 0) - (b.added || b.lastModified || 0));
}
export const waitingUploads = async () => (await myUploads()).length;
async function pumpUploads() {
  if (pumping || !isApproved()) return; pumping = true;
  try {
    let list = await myUploads(); if (!list.length) return;
    if (store.full && now() - store.checked < 5 * 60000) return;   // full: look again every few minutes
    if (store.full || !store.checked) { await storage(); if (store.full) return; }
    for (const f of list) {
      if (outbox.files[f.id]) continue;            // its metadata goes first
      const src = f.blob || await H.original?.(f, false); if (!src) continue;   // not reachable without asking (re-pick) — skip
      const jb = Jobs.start(H.t('jbCloudUp', { x: f.name || 'photo' }), { text: f.image ? H.t('jbCompress') : H.t('jbWait'), file: f.id, dir: 'up' });
      try {
      const up = f.image ? (await H.compress?.(src) || src) : src;
      try {
        const r = up.size > RELAY_MAX ? await bigUpload(f, up, jb)
          : await upload(`/api/cloud/${encodeURIComponent(f.id)}`, up, { 'Content-Type': up.type || f.type || (f.image ? 'image/jpeg' : 'application/octet-stream') }, (a, b) => jb.bytes(a, b || up.size));
        store = { used: r.used, quota: r.quota, full: r.full, checked: now() };
        const cur = await db.get('files', f.id); if (cur) { applying = true; try { await db.rawPut('files', { ...cur, cloud: r.freed ? 'freed' : true }); } finally { applying = false; } }
      } catch (e) {
        if (e.code === 'storage_full') { store = { ...store, full: true, checked: now() }; H.onStorage?.(store); return; }
        if (e.status === 403 || e.status === 413) { const cur = await db.get('files', f.id); if (cur) { applying = true; try { await db.rawPut('files', { ...cur, cloud: e.status === 413 ? 'skip' : cur.cloud }); } finally { applying = false; } } continue; }
        return;   // offline etc.: next sync
      }
      } finally { jb.done(); }
    }
    H.onStorage?.(store);
  } catch {} finally { pumping = false; }
}
// a big file goes up in 7.6 MB chunks: each is retried on its own, and an interrupted upload resumes where it stopped
async function bigUpload(f, file, jb) {
  const id = encodeURIComponent(f.id);
  const b = await call(`/api/cloud/${id}/begin`, { method: 'POST', body: { size: file.size, type: file.type || f.type || 'application/octet-stream' } });
  if (b.already) return b;
  const CH = b.chunk, n = Math.ceil(file.size / CH);
  for (let i = 0; i < n; i++) {
    const part = file.slice(i * CH, Math.min(file.size, (i + 1) * CH));
    for (let tries = 0; ; tries++) {
      try { await upload(`/api/cloud/${id}/chunk/${i}`, part, { 'Content-Type': 'application/octet-stream' }, a => jb.bytes(i * CH + a, file.size)); break; }
      catch (e) { if (tries >= 2 || e.status === 403 || e.status === 409) throw e; await new Promise(r => setTimeout(r, 1500 * (tries + 1))); }
    }
  }
  jb.set(H.t('jbFinishing'), 1);
  return call(`/api/cloud/${id}/finish`, { method: 'POST', body: {} });
}
// owner
export const cloudList = () => call('/api/cloud');
export const cloudFile = async (id, onProgress) => download(await call(`/api/cloud/${encodeURIComponent(id)}`, { raw: 'response' }), onProgress);
export async function cloudFree(ids) { const r = await call('/api/cloud/free', { method: 'POST', body: { ids } }); store = { ...r, checked: now() }; H.onStorage?.(store); schedule(500); return r; }

/* ---------------- account ---------------- */
async function start(r) {
  const prev = localStorage.getItem('rl.syncUser');
  sess = { token: r.token, device: r.device, user: r.user };
  localStorage.setItem(LS, JSON.stringify(sess));
  if (r.deviceSecret) { const t = trustMap(); t[r.user.username] = { device: r.device, secret: r.deviceSecret, user: r.user.id }; localStorage.setItem(TRUST, JSON.stringify(t)); }
  await db.rawKvSet('syncSession', { token: r.token, api: API, device: r.device });   // read by the service worker for push
  if (prev !== r.user.id) {
    if (prev) await wipeLocal();
    await db.rawKvSet(REV, 0); localStorage.setItem('rl.syncUser', r.user.id);
    if (isApproved()) { await markEverything(); localStorage.setItem('rl.adopted.' + r.user.id, '1'); }
  }
  emit(); watch();
  if (isApproved()) schedule(0);
  return r.user;
}
const uname = v => String(v || '').trim().replace(/^@/, '').toLowerCase();
export async function register({ username, password, name, setupCode }) {
  return start(await call('/api/register', { method: 'POST', body: { username: uname(username), password, name, setupCode, device: localDevice(), deviceName: deviceName() } }));
}
export async function signIn({ username, password }) {
  return start(await call('/api/login', { method: 'POST', body: { username: uname(username), password, device: localDevice(), deviceName: deviceName() } }));
}
// Forgot password: possible only on a phone that has signed in to that account before
export const canResetHere = username => !!trustMap()[uname(username)];
export async function forgotCheck(username) {
  const u = uname(username), t = trustMap()[u];
  if (!t) throw new ApiError(403, 'untrusted', H.t?.('notRemembered'));
  return call('/api/forgot', { method: 'POST', body: { username: u, device: t.device, secret: t.secret } });
}
export async function forgotReset(username, password) {
  const u = uname(username), t = trustMap()[u];
  if (!t) throw new ApiError(403, 'untrusted', H.t?.('notRemembered'));
  return start(await call('/api/forgot', { method: 'POST', body: { username: u, device: t.device, secret: t.secret, password, deviceName: deviceName() } }));
}
// optional recovery email (empty string removes it)
export async function setRecoveryEmail(email, password) {
  const r = await call('/api/email', { method: 'POST', body: { email, password } });
  if (sess) { sess.user = { ...sess.user, email: r.user.email }; localStorage.setItem(LS, JSON.stringify(sess)); emit(); }
  return r.user.email;
}
export async function refreshMe() {
  const r = await call('/api/me'); if (!sess) return null;
  const was = sess.user.status; sess.user = r.user; localStorage.setItem(LS, JSON.stringify(sess));
  if (was !== 'approved' && r.user.status === 'approved') {
    if (!localStorage.getItem('rl.adopted.' + r.user.id)) { await markEverything(); localStorage.setItem('rl.adopted.' + r.user.id, '1'); }
    schedule(0);
  }
  emit(); return r.user;
}
function signOutLocal() { sess = null; localStorage.removeItem(LS); db.rawKvSet('syncSession', undefined); clearTimeout(timer); emit(); }
export async function signOut() {
  let endpoint; try { endpoint = (await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription())?.endpoint; } catch {}
  try { await call('/api/logout', { method: 'POST', body: { endpoint } }); } catch {}
  signOutLocal();
}
export const changePassword = (old, password) => call('/api/password', { method: 'POST', body: { old, password } });
export const directory = async () => { const r = await call('/api/directory'); people = r.people.map(p => ({ id: p.id, name: p.name, username: p.username })); await db.rawKvSet(PEOPLE, people); return r.people; };

/* ---------------- owner ---------------- */
export const users = async () => (await call('/api/users')).users;
export const setUser = (id, act) => call(`/api/users/${id}/${act}`, { method: 'POST' });
export async function logOf(userId) {
  const r = await call('/api/log?user=' + encodeURIComponent(userId));
  return { acts: r.acts.filter(a => !a.deleted).map(a => a.data), files: new Map(r.files.map(f => [f.id, { id: f.id, ...f.meta, origin: f.device, owner: f.owner, thumb: null, hasThumb: f.thumb }])) };
}
export const thumbOf = (_userId, fileId) => fetchThumb(fileId);

/* ---------------- originals ---------------- */
const relayed = new Map();
export const relayedFile = id => relayed.get(id) || null;
export const isRemote = r => !!sess && !!r && !r.blob && ((r.origin && r.origin !== device()) || (r.owner && r.owner !== me()));
export async function fromCloud(r, keep = true, jb0 = null) {
  const res = await call(`/api/cloud/${encodeURIComponent(r.id)}`, { raw: 'response' });   // not in the cloud → throws (404), quietly
  const jb = jb0 || Jobs.start(H.t('jbDown', { x: r.name || 'photo' }), { text: H.t('jbWait'), file: r.id, dir: 'down' });
  if (jb0) jb.title(H.t('jbDown', { x: r.name || 'file' })).dir('down');
  let blob;
  try { blob = await download(res, (a, b) => jb.bytes(a, b)); } finally { if (!jb0) jb.done(); }
  const type = blob.type || res.headers.get('Content-Type') || 'image/jpeg';
  const name = /jpe?g$/i.test(type) && !/\.jpe?g$/i.test(r.name || '') ? (r.name || 'image').replace(/\.[^.]+$/, '') + '.jpg' : (r.name || 'image.jpg');
  const file = new File([blob], name, { type }); relayed.set(r.id, file);
  const rec = await db.get('files', r.id);
  if (rec && keep) { applying = true; try { await db.rawPut('files', { ...rec, blob: file, cloud: true }); } finally { applying = false; } H.onRemote?.(); }
  H.onOriginal?.(r.id);
  return file;
}
const asking = new Map();   // file id → the one request already on its way (never two for the same file)
export const isAsking = id => asking.has(id) || [...waiting.values()].some(w => w.fileId === id);
export function requestOriginal(r, opts = {}) {
  if (relayed.has(r.id)) return Promise.resolve(relayed.get(r.id));
  if (asking.has(r.id)) return asking.get(r.id);
  const p = (async () => {
    const rec = await db.get('files', r.id).catch(() => null);   // already on this phone: nothing to wait for
    if (rec?.blob) { const f = rec.blob instanceof File ? rec.blob : new File([rec.blob], rec.name || r.name || 'file', { type: rec.type || rec.blob.type }); relayed.set(r.id, f); return f; }
    return requestOriginal1({ ...r, cloud: rec?.cloud ?? r.cloud }, opts);
  })();
  asking.set(r.id, p); p.then(() => asking.delete(r.id), () => asking.delete(r.id));
  return p;
}
// the server first, always: if the file is in the cloud it comes from there and its owner is never asked
async function requestOriginal1(r, { keep = false } = {}) {
  try { return await fromCloud(r, true); } catch (e) { if (e.code === 'offline') throw e; }
  if (!r.image && (r.size || 0) > RELAY_MAX) throw new ApiError(425, 'uploading', H.t?.('origUploading'));
  return relayRequest(r, { keep });
}
function relayRequest(r, { keep = false } = {}) {
  return new Promise(async (resolve, reject) => {
    try {
      const res = await call('/api/originals', { method: 'POST', body: { file: r.id } });
      const jb = Jobs.start(H.t('jbAsk', { x: r.name || 'file' }), { text: H.t('jbAskD'), delay: keep ? 1500 : 0, file: r.id, dir: 'wait' });
      const fin = f => v => { jb.done(); f(v); };
      waiting.set(res.id, { fileId: r.id, name: r.name, size: r.size, resolve: fin(resolve), reject: fin(reject), keep, jb });
      pollSoon(res.status === 'ready' ? 0 : 2500);
    } catch (e) { reject(e); }
  });
}
let pollT = null;
function pollSoon(ms) { clearTimeout(pollT); pollT = setTimeout(async () => { await pollWaiting().catch(() => {}); if (waiting.size) pollSoon(document.hidden ? 20000 : 5000); }, ms); }
async function pollWaiting() {
  for (const [id, w] of [...waiting]) {
    const have = relayed.get(w.fileId) || (await db.get('files', w.fileId).catch(() => null))?.blob;   // it reached this phone another way (cloud, an earlier copy)
    if (have) { waiting.delete(id); w.resolve(have instanceof File ? have : new File([have], w.name || 'file', { type: have.type })); continue; }
    if (now() - (w.probed || 0) > 15000) {   // its owner may have put it in the cloud meanwhile: take it from there and stop waiting
      w.probed = now();
      try { const file = await fromCloud({ id: w.fileId, name: w.name }, true, w.jb); waiting.delete(id); w.resolve(file); continue; } catch {}
    }
    const s = await call('/api/originals/' + id);
    if (s.status === 'ready') {
      const r = await call(`/api/originals/${id}/data`, { raw: 'response' });
      w.jb?.title(H.t('jbDown', { x: w.name || 'file' })).dir('down');
      const blob = await download(r, (a, b) => w.jb?.bytes(a, b || w.size), w.size), type = r.headers.get('X-File-Type') || blob.type, name = decodeURIComponent(r.headers.get('X-File-Name') || '') || w.name;
      const file = new File([blob], name, { type }); relayed.set(w.fileId, file); waiting.delete(id);
      const rec = await db.get('files', w.fileId);
      if (rec && (w.keep || (rec.owner && rec.owner !== me()))) { applying = true; try { await db.rawPut('files', { ...rec, blob: file }); } finally { applying = false; } H.onRemote?.(); }
      w.resolve(file);
      if (!w.keep) H.toast?.(H.t?.('origArrived', { x: name }) || 'Received', 'check');
      H.onOriginal?.(w.fileId);
    } else if (['failed', 'expired', 'done'].includes(s.status)) { waiting.delete(id); w.reject(new ApiError(410, s.error === 'uploading' ? 'uploading' : s.error === 'too_big' ? 'too_big' : s.status, s.error || s.status)); }
  }
}
let inbox = [];
export const inboxItems = () => inbox;
// send one requested original (the person tapped "Send" and, if needed, picked the file)
export async function sendOriginal(q, file) {
  try {
    const jb = Jobs.start(H.t('jbSend', { x: file.name || q.name || 'file' }), { text: H.t('jbWait'), file: q.file_id, dir: 'up' });
    try { await upload(`/api/originals/${q.id}/data`, file, { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name || q.name || 'file'), 'X-File-Type': file.type || '' }, (a, b) => jb.bytes(a, b || file.size)); } finally { jb.done(); }
  } catch (e) { if (e.code === 'too_big') { await call(`/api/originals/${q.id}/fail`, { method: 'POST', body: { error: 'too_big' } }).catch(() => {}); dropInbox(q.id); } throw e; }
  dropInbox(q.id);
}
export async function declineOriginal(q, why = 'unavailable') { await call(`/api/originals/${q.id}/fail`, { method: 'POST', body: { error: why } }).catch(() => {}); dropInbox(q.id); }
function dropInbox(id) { inbox = inbox.filter(x => x.id !== id); H.onInbox?.(inbox); }
export async function serveInbox(interactive) {
  if (!isApproved()) return;
  const { requests } = await call('/api/originals/inbox');
  const left = [];
  for (const q of requests) {
    const f = await db.get('files', q.file_id);
    if (!f) { await call(`/api/originals/${q.id}/fail`, { method: 'POST', body: { error: 'not_on_this_device' } }).catch(() => {}); continue; }
    if ((f.size || 0) > RELAY_MAX) { await call(`/api/originals/${q.id}/fail`, { method: 'POST', body: { error: 'uploading' } }).catch(() => {}); continue; }   // it goes via the cloud
    const file = f.blob || await H.original?.(f, interactive);
    if (!file) { left.push({ ...q, name: f.name }); continue; }
    const jb = Jobs.start(H.t('jbSend', { x: file.name || f.name || 'file' }), { text: H.t('jbWait'), file: f.id, dir: 'up' });
    try {
      await upload(`/api/originals/${q.id}/data`, file, { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name || f.name), 'X-File-Type': file.type || f.type || '' }, (a, b) => jb.bytes(a, b || file.size));
    } catch (e) { if (e.code === 'too_big') await call(`/api/originals/${q.id}/fail`, { method: 'POST', body: { error: 'too_big' } }).catch(() => {}); else left.push({ ...q, name: f.name }); } finally { jb.done(); }
  }
  inbox = left; if (!sending) H.onInbox?.(inbox);
}
let sending = false;
export const setSending = v => { sending = v; };

/* ---------------- notifications ---------------- */
export async function notifications() { return (await call('/api/notifications?since=0')).notifications; }
let unread = 0;
export const unreadCount = () => unread;
export async function refreshUnread() { try { const r = await call('/api/notifications/count'); if (r.unread !== unread) { unread = r.unread; H.onUnread?.(unread); } } catch {} return unread; }
export async function markRead(ids) { await call('/api/notifications/read', { method: 'POST', body: ids ? { ids } : {} }); unread = ids ? Math.max(0, unread - ids.length) : 0; H.onUnread?.(unread); refreshUnread(); }
async function checkNotifications() { // show what arrived while the app was open (the service worker shows the rest)
  const seen = (await db.kvGet(NSEEN)) || 0;
  const r = await call('/api/notifications?since=' + seen);
  if (!seen) { await db.rawKvSet(NSEEN, r.time); return; }
  if (r.notifications.length) { await db.rawKvSet(NSEEN, Math.max(...r.notifications.map(n => n.created))); H.onNotify?.(r.notifications); }
  await refreshUnread();
}
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export async function pushState() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try { const reg = await navigator.serviceWorker.getRegistration(); return (await reg?.pushManager.getSubscription()) ? 'on' : 'off'; } catch { return 'off'; }
}
export async function enablePush() {
  if (!pushSupported()) throw new ApiError(0, 'unsupported', H.t?.('pushUnsupported'));
  const perm = await Notification.requestPermission(); if (perm !== 'granted') throw new ApiError(0, 'denied', H.t?.('pushDenied'));
  const reg = await navigator.serviceWorker.ready;
  const { key } = await call('/api/push/key'); if (!key) throw new ApiError(0, 'nokey', 'Push is not configured');
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((key.length + 3) % 4)), c => c.charCodeAt(0));
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  await call('/api/push/subscribe', { method: 'POST', body: { endpoint: sub.endpoint } });
  if (!(await db.kvGet(NSEEN))) await db.rawKvSet(NSEEN, now());
  return 'on';
}
export async function disablePush() {
  const reg = await navigator.serviceWorker?.getRegistration(), sub = await reg?.pushManager.getSubscription();
  if (sub) { await call('/api/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {}); await sub.unsubscribe(); }
  return 'off';
}

/* ---------------- boot ---------------- */
let watching = false;
function watch() {
  if (watching) return; watching = true;
  setInterval(() => { if (isApproved() && !document.hidden) schedule(0); }, 45000);
  document.addEventListener('visibilitychange', () => { if (isApproved() && !document.hidden) schedule(300); });
  addEventListener('online', () => { if (isApproved()) schedule(300); }); addEventListener('offline', emit);
  navigator.serviceWorker?.addEventListener('message', e => {
    if (e.data?.type === 'notified') { if (isApproved()) schedule(200); refreshUnread(); }
    if (e.data?.type === 'open' && e.data.n) H.onOpen?.(e.data.n);   // a tapped push notification, app already open
  });
}
export async function init(hooks) {
  H = hooks;
  try { outbox = { acts: {}, files: {}, kv: {}, thumbs: {}, ...((await db.kvGet(OUT)) || {}) }; } catch {}
  try { people = (await db.kvGet(PEOPLE)) || []; } catch {}
  try { sess = JSON.parse(localStorage.getItem(LS) || 'null'); } catch { sess = null; }
  if (sess) { db.rawKvSet('syncSession', { token: sess.token, api: API, device: sess.device }); watch(); if (isApproved()) schedule(800); refreshUnread(); }
  emit();
  return sess?.user || null;
}
