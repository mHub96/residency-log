// Residency Log — Design 2 · © Ph. Hanan Abdulameer. All rights reserved.
import { icon } from './icons.js';
import { t, setLang, getLang, locale, STR } from './i18n.js';
import * as db from './db.js';
import { buildPDF } from './pdf.js';
import { Jobs, fmtBytes } from './jobs.js';
import { Cats } from './cats.js';
import * as Sync from './sync.js';
const APP_VERSION = '2.12.3';   // keep in step with VERSION in sw.js

/* ================= helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtD = (s, o = { day: '2-digit', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat(locale(), o).format(parseD(s));
const monthTitle = d => new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(d);
const monShort = d => new Intl.DateTimeFormat(locale(), { month: 'short' }).format(d);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const isImg = (type, name) => /^image\//.test(type || '') || /\.(png|jpe?g|gif|webp|heic|heif|bmp)$/i.test(name || '');
const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const ext = n => (n.split('.').pop() || 'FILE').slice(0, 5).toUpperCase();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const CAT_MAX = 12;   // custom cat count upper bound
const ls = { get: k => { try { return localStorage.getItem('rl.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('rl.' + k, v); } catch {} } };

const KINDS = {
  attendance:     { desc: false, slots: [{ key: 'file', l: 's_file', accept: 'image/*', req: true }] },
  lecture:        { desc: true,  slots: [{ key: 'doc', l: 's_doc', accept: '.pdf,.ppt,.pptx,.doc,.docx,image/*', req: true }, { key: 'pic', l: 's_pic', accept: 'image/*', req: true }] },
  poster:         { desc: true,  slots: [{ key: 'pic', l: 's_poster', accept: 'image/*', req: true }] },
  clinical_note:  { desc: false, slots: [{ key: 'p1', l: 's_p1', accept: 'image/*', req: true }, { key: 'p2', l: 's_p2', accept: 'image/*', req: true }] },
  attended_event: { desc: true,  slots: [{ key: 'pic', l: 's_pic', accept: 'image/*', req: true }] },
  other:          { desc: true,  slots: [{ key: 'extra', l: 's_extra', accept: '*/*', req: false }] }
};
const KEYS = Object.keys(KINDS);
const kL = k => t('k_' + k), kS = k => STR[getLang()]['k_' + k + '_s'] ? t('k_' + k + '_s') : t('k_' + k), kH = k => t('k_' + k + '_h');
const kc = k => `--kc:var(--c-${k})`;
const CENTERS = ['Baghdad', 'Basra', 'Najaf', 'Other'];
const VIEWS = ['log', 'calendar', 'progress', 'more'];

/* ================= state ================= */
const S = { profile: null, acts: [], files: new Map(), filter: 'all', query: '', targets: {}, yearStart: null,
  cats: ls.get('cats') === '1', catSound: ls.get('catSound') !== '0', catCount: Math.max(1, Math.min(CAT_MAX, Math.round(+ls.get('catCount') || 2))), catFootball: ls.get('catFootball') !== '0',
  skin: ls.get('skin') || 'ledger', mode: ls.get('mode') || 'auto', view: 'log', cal: new Date(), calSel: today(), prevNums: {} };
const session = new Map(), urlCache = new Map();
const thumbURL = r => { if (!r?.thumb) return ''; if (!urlCache.has(r.id)) urlCache.set(r.id, URL.createObjectURL(r.thumb)); return urlCache.get(r.id); };

/* ================= motion: ripple + icon gestures ================= */
const RIPPLE = '.btn,.ib,.tile,.chip,.rowbtn,.add,.seg button,.entry,.rcard,.tab,.stepper button,.skincard,.day,.sigslot,.gallery button';
export function playIcon(svg) {
  if (!svg || reduced()) return;
  svg.classList.remove('play'); void svg.getBoundingClientRect(); svg.classList.add('play');
  svg.addEventListener('animationend', () => svg.classList.remove('play'), { once: true });
}
document.addEventListener('pointerdown', e => {
  const el = e.target.closest(RIPPLE); if (!el || el.disabled) return;
  if (!reduced() && !el.matches('.tab')) {
    const r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, sp = document.createElement('span');
    sp.className = 'ripple'; sp.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    el.append(sp); setTimeout(() => sp.remove(), 600);
  }
  playIcon(el.querySelector('.ic'));
}, { passive: true });
function countUp(el, to) {
  const key = el.id || el.dataset.k, from = S.prevNums[key] ?? 0; S.prevNums[key] = to;
  if (reduced() || from === to) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 700;
  const step = now => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function ring(size, sw, pct, cls = '') {
  const r = (size - sw) / 2, c = 2 * Math.PI * r;
  return `<svg class="ring ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle class="bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}"/><circle class="fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-o="${c * (1 - Math.min(1, pct))}"/></svg>`;
}
function fillRings(root) { requestAnimationFrame(() => requestAnimationFrame(() => $$('.ring .fg', root).forEach(f => f.style.strokeDashoffset = f.dataset.o))); }
function stagger(root) { [...root.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 14))); root.classList.remove('stagger'); void root.offsetWidth; root.classList.add('stagger'); }
function burst(x, y) {
  if (reduced()) return; const b = document.createElement('div'); b.className = 'burst'; b.style.left = x + 'px'; b.style.top = y + 'px';
  b.innerHTML = icon('check', 'draw-in'); document.body.append(b); setTimeout(() => b.remove(), 950);
}

/* ================= toast / dialog / sheets ================= */
let toastT;
function toast(msg, ic = 'check') {
  const el = $('#toast'); el.innerHTML = icon(ic, ic === 'check' ? 'draw-in' : '') + `<span>${esc(msg)}</span><i class="bar"></i>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2700);
}
function ask(title, msg, ok = 'OK', danger = false) {
  return new Promise(res => {
    const w = document.createElement('div'); w.className = 'dlg';
    w.innerHTML = `<div class="dlg-box" role="alertdialog" aria-modal="true"><h3>${esc(title)}</h3><p>${esc(msg)}</p><div class="row"><button class="btn" data-v="0">${esc(t('cancel'))}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-v="1">${danger ? icon('trash') : ''}${esc(ok)}</button></div></div>`;
    const done = v => { w.classList.remove('on'); setTimeout(() => w.remove(), 260); res(v); };
    w.onclick = e => { const b = e.target.closest('[data-v]'); if (b) setTimeout(() => done(b.dataset.v === '1'), danger && b.dataset.v === '1' ? 380 : 120); else if (e.target === w) done(false); };
    document.body.append(w); requestAnimationFrame(() => w.classList.add('on')); w.querySelector('[data-v="1"]').focus();
  });
}
const sheets = [];
function openSheet({ title, html, head = '', onClose }) {
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  const sh = document.createElement('section'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = `<div class="sh"><div style="flex:1">${head}<h2>${esc(title)}</h2></div><button class="ib" data-close aria-label="${esc(t('cancel'))}">${icon('x')}</button></div><div class="sb">${html}</div>`;
  const z = 50 + sheets.length * 3; scrim.style.zIndex = z; sh.style.zIndex = z + 1;
  document.body.append(scrim, sh);
  const S_ = { el: sh, body: sh.querySelector('.sb'), onClose, close: force => closeSheet(S_, force) };
  sheets.push(S_);
  requestAnimationFrame(() => { scrim.classList.add('on'); sh.classList.add('on'); });
  scrim.onclick = () => S_.close(); sh.querySelector('[data-close]').onclick = () => S_.close();
  // drag to dismiss
  const hd = sh.querySelector('.sh'); let y0 = null, dy = 0;
  hd.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; sh.classList.add('drag'); hd.setPointerCapture(e.pointerId); });
  hd.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; });
  const end = () => { if (y0 == null) return; y0 = null; sh.classList.remove('drag'); sh.style.transform = ''; if (dy > 110) S_.close(); };
  hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
  S_.scrim = scrim;
  return S_;
}
function closeSheet(s, force) {
  if (!force && s.onClose && s.onClose() === false) return;
  const i = sheets.indexOf(s); if (i >= 0) sheets.splice(i, 1);
  s.el.classList.remove('on'); s.scrim.classList.remove('on');
  setTimeout(() => { s.el.remove(); s.scrim.remove(); }, 480);
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#viewer').classList.contains('hide')) return closeViewer();
  if (document.querySelector('.dlg')) return;
  sheets.at(-1)?.close();
});

/* ================= files: link originals, keep thumbnails ================= */
const canHandles = (() => { try { return 'showOpenFilePicker' in window && window.self === window.top; } catch { return false; } })();
function acceptTypes(accept) {
  if (!accept || accept === '*/*') return undefined;
  const mime = {};
  for (const p of accept.split(',')) {
    if (p === 'image/*') mime['image/*'] = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.heic', '.heif'];
    else if (p.startsWith('.')) { const m = { '.pdf': 'application/pdf', '.ppt': 'application/vnd.ms-powerpoint', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.json': 'application/json' }[p] || 'application/octet-stream'; (mime[m] ||= []).push(p); }
  }
  return [{ description: 'Files', accept: mime }];
}
let jbCancel = null;
async function pick(accept, multiple) {
  // On phones the browser copies the chosen file (from Downloads, Drive…) before the page hears anything — a big PDF can
  // take many seconds. A card says so the whole time, with a Cancel button, so the app never looks frozen.
  const jb = Jobs.start(t('jbPick'), { text: t('jbPickD'), show: true, after: 600, back: false, cancel: () => jbCancel?.() });
  let finished = false; const end = v => { if (finished) return v; finished = true; jb.done(); return v; };
  if (canHandles) {
    try { const hs = await window.showOpenFilePicker({ multiple, types: acceptTypes(accept), excludeAcceptAllOption: false }); jb.set(t('jbReading')); return end(await Promise.all(hs.map(async h => ({ file: await h.getFile(), handle: h })))); }
    catch (e) { if (e.name === 'AbortError') return end([]); }
  }
  return new Promise(res => {
    const i = $('#fileInput'); i.value = ''; i.accept = accept === '*/*' ? '' : accept; i.multiple = !!multiple;
    const back = () => { if (!finished) jb.set(t('jbPickCopy')); };   // the picker closed: the phone is handing the file over now
    addEventListener('focus', back, { once: true }); const vis = () => { if (!document.hidden) back(); }; document.addEventListener('visibilitychange', vis, { once: true });
    jbCancel = () => { i.onchange = i.oncancel = null; res(end([])); };
    i.onchange = () => { jbCancel = null; removeEventListener('focus', back); res(end([...i.files].map(f => ({ file: f, handle: null })))); };
    i.oncancel = () => { jbCancel = null; removeEventListener('focus', back); res(end([])); };
    i.click();
  });
}
async function makeThumb(file, max = 640) {
  if (!isImg(file.type, file.name)) return null;
  try {
    const bmp = await createImageBitmap(file), s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s), c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .82)); const out = { blob, w: bmp.width, h: bmp.height }; bmp.close?.(); return out;
  } catch { return null; }
}
async function fileRecord({ file, handle }) {
  const th = await makeThumb(file);
  const r = { id: uid(), name: file.name, type: file.type, size: file.size, lastModified: file.lastModified, image: isImg(file.type, file.name), thumb: th?.blob || null, w: th?.w || 0, h: th?.h || 0, handle: handle || null, origin: Sync.device(), added: Date.now() };
  if (!handle) r.blob = file;   // no lasting link possible (phones): keep the original itself, at full resolution, on this phone
  session.set(r.id, file); return r;
}
async function original(r, interactive = true) {
  if (session.has(r.id)) return session.get(r.id);
  if (!r.blob) {   // the copy on screen can be older than the phone's storage (a teammate's file downloaded in the background): look again
    const fresh = await db.get('files', r.id).catch(() => null);
    if (fresh) { r = fresh; const cur = S.files.get(r.id); if (cur && fresh.blob) S.files.set(r.id, { ...cur, blob: fresh.blob, cloud: fresh.cloud }); }
  }
  if (r.blob) return r.blob instanceof File ? r.blob : new File([r.blob], r.name || 'file', { type: r.type || r.blob.type });
  const got = Sync.relayedFile(r.id); if (got) return got;
  if (Sync.isRemote(r) && r.cloud !== 'freed') { try { return await Sync.fromCloud(r); } catch {} }   // a teammate's file: its cloud copy, when the server has one (asked quietly)
  if (r.handle) {
    try {
      let p = await r.handle.queryPermission?.({ mode: 'read' });
      if (p !== 'granted' && interactive) p = await r.handle.requestPermission?.({ mode: 'read' });
      if (p === 'granted' || p === undefined) { const f = await r.handle.getFile(); session.set(r.id, f); return f; }
    } catch {}
  }
  return null;
}
// Cloud copy of an image: high resolution (longest side up to 4000 px), JPEG quality 0.9. The original on the phone is untouched.
async function compressImage(file) {
  if (!isImg(file.type, file.name)) return null;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }), MAX = 4000;
    const s = Math.min(1, MAX / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h); bmp.close?.();
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); c.width = c.height = 0;
    if (!out) return null;
    // already small and in a web format at this size: keep the original bytes
    if (s === 1 && /^image\/(jpeg|webp)$/.test(file.type) && file.size <= out.size) return file;
    return out;
  } catch { return file.size <= 20 * 1024 * 1024 ? file : null; }
}
async function relocate(r) {
  const got = await pick(r.image ? 'image/*' : '*/*', false); if (!got.length) return null;
  const f = got[0].file;
  if ((f.name !== r.name || f.size !== r.size) && !await ask(t('diffT'), t('diffB', { a: f.name, b: kb(f.size), c: r.name, d: kb(r.size) }), t('linkAnyway'))) return null;
  r.handle = got[0].handle || r.handle; r.name = f.name; r.size = f.size; r.lastModified = f.lastModified;
  if (!got[0].handle) r.blob = f;
  if (!r.thumb && r.image) { const th = await makeThumb(f); if (th) { r.thumb = th.blob; r.w = th.w; r.h = th.h; } }
  await db.put('files', r); session.set(r.id, f); S.files.set(r.id, r); return f;
}

/* ================= appearance: skin / mode / language / fonts ================= */
const FONTS = {
  ledger: 'family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Source+Sans+3:wght@400;600;700',
  glass: 'family=Sora:wght@500;600&family=Inter:wght@400;500;600;700',
  swiss: 'family=Inter+Tight:wght@600;700&family=Inter:wght@400;500;600;700'
};
function loadFonts() {
  let q = FONTS[S.skin]; if (getLang() === 'ar') q += '&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700' + (S.skin === 'ledger' ? '&family=Noto+Naskh+Arabic:wght@500;600' : '');
  let l = $('#fontlink'); if (!l) { l = document.createElement('link'); l.id = 'fontlink'; l.rel = 'stylesheet'; document.head.append(l); }
  const href = `https://fonts.googleapis.com/css2?${q}&display=swap`; if (l.href !== href) l.href = href;
  // preload all skins' fonts for the preview cards once idle
  setTimeout(() => { if (!$('#fontall')) { const a = document.createElement('link'); a.id = 'fontall'; a.rel = 'stylesheet'; a.href = `https://fonts.googleapis.com/css2?${Object.values(FONTS).join('&')}&display=swap`; document.head.append(a); } }, 2500);
}
const sysDark = matchMedia('(prefers-color-scheme: dark)');
function applyLook() {
  const h = document.documentElement;
  h.dataset.skin = S.skin; h.dataset.mode = S.mode; h.dataset.sysdark = sysDark.matches ? '1' : '0';
  h.lang = getLang(); h.dir = getLang() === 'ar' ? 'rtl' : 'ltr';
  const dark = S.skin === 'glass' || S.mode === 'dark' || (S.mode === 'auto' && sysDark.matches);
  $('meta[name=theme-color]').content = S.skin === 'glass' ? '#061513' : S.skin === 'swiss' ? (dark ? '#0c0f0e' : '#f4f5f4') : (dark ? '#12161f' : '#f3efe6');
  loadFonts();
}
sysDark.addEventListener?.('change', () => { applyLook(); });
function withReveal(e, fn) {
  if (!document.startViewTransition || reduced()) { fn(); return; }
  const x = e?.clientX ?? innerWidth / 2, y = e?.clientY ?? innerHeight / 2;
  document.documentElement.style.setProperty('--vx', x + 'px'); document.documentElement.style.setProperty('--vy', y + 'px');
  document.startViewTransition(fn);
}
async function setSkin(skin, e) { withReveal(e, () => { S.skin = skin; ls.set('skin', skin); applyLook(); renderMore(); placeTabInd(); }); db.kvSet('skin', skin); }
async function setMode(mode, e) { withReveal(e, () => { S.mode = mode; ls.set('mode', mode); applyLook(); renderMore(); }); db.kvSet('mode', mode); }
async function setLanguage(l) {
  setLang(l); ls.set('lang', l); db.kvSet('lang', l); applyLook(); paintStatic(); renderAll();
  const app = $('#app'); app.classList.remove('lang-swap'); void app.offsetWidth; app.classList.add('lang-swap');
}

/* ================= data ================= */
async function load() {
  const [profile, acts, files, targets, yearStart] = await Promise.all([db.kvGet('profile'), db.all('acts'), db.all('files'), db.kvGet('targets'), db.kvGet('yearStart')]);
  S.profile = profile || null; S.targets = targets || {}; S.yearStart = yearStart || null;
  S.acts = acts.sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  S.files = new Map(files.map(f => [f.id, f]));
}
function resYear() { // current residency-year window containing today
  const now = new Date(), base = S.yearStart ? parseD(S.yearStart) : new Date(now.getFullYear(), 0, 1);
  let s = new Date(now.getFullYear(), base.getMonth(), base.getDate()); if (s > now) s.setFullYear(s.getFullYear() - 1);
  const e = new Date(s); e.setFullYear(e.getFullYear() + 1); e.setDate(e.getDate() - 1);
  return [ymd(s), ymd(e)];
}
function progress() {
  const [a, b] = resYear(), inYear = S.acts.filter(x => x.date >= a && x.date <= b);
  const per = Object.fromEntries(KEYS.map(k => { const n = inYear.filter(x => x.kind === k).length, tg = +S.targets[k] || 0; return [k, { n, tg, p: tg ? Math.min(1, n / tg) : 0 }]; }));
  const withT = KEYS.filter(k => per[k].tg > 0);
  return { per, overall: withT.length ? withT.reduce((s, k) => s + per[k].p, 0) / withT.length : null, range: [a, b] };
}

/* ================= static chrome ================= */
function paintStatic() {
  $('#tabs').innerHTML = `
    <i class="tind"></i>
    <button class="tab" data-v="log">${icon('log')}<span>${t('tabLog')}</span></button>
    <button class="tab" data-v="calendar">${icon('calendar')}<span>${t('tabCal')}</span></button>
    <button class="tab add" id="addTab" aria-expanded="false" aria-label="${esc(t('tabAdd'))}"><span class="fab">${icon('plus')}</span></button>
    <button class="tab" data-v="progress">${icon('target')}<span>${t('tabProg')}</span></button>
    <button class="tab" data-v="more">${icon('more')}<span>${t('tabMore')}</span></button>`;
  $$('#tabs [data-v]').forEach(b => b.onclick = () => go(b.dataset.v));
  $('#addTab').onclick = kindPicker;
  markTabs();
}
function markTabs() { $$('#tabs [data-v]').forEach(b => b.dataset.v === S.view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); placeTabInd(); }
function placeTabInd() {
  const on = $(`#tabs [data-v="${S.view}"]`), ind = $('#tabs .tind'); if (!on || !ind) return;
  const w = Math.min(64, on.offsetWidth - 8); ind.style.setProperty('--tw', w + 'px'); ind.style.left = '0'; ind.style.transform = `translateX(${on.offsetLeft + (on.offsetWidth - w) / 2}px)`;
}
addEventListener('resize', () => { placeTabInd(); placeChipInd(false); });
addEventListener('rl-jobs-hidden', () => toast(t('jbHidden'), 'info'));
{ // iPhone Safari (iOS 26) sometimes loses track of bottom-pinned bars (tab bar, progress icon, sheets) after the keyboard or one
  // of its own panels closes: it draws them lifted, and they then scroll with the page. A 0-height probe pinned to the bottom
  // shows when that happens (twice in a row, so Safari's own toolbar animation never counts); the pinned layers are then
  // re-pinned — taken out of fixed positioning for one layout and put back — which makes Safari place them afresh. Nothing is moved by hand.
  const probe = document.createElement('div'); probe.id = 'iosProbe'; probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:0;pointer-events:none;visibility:hidden';
  document.documentElement.append(probe);   // outside <body>, so no page rule can hide it
  const typing = () => { const a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };
  const off = () => { const vv = window.visualViewport, bottom = vv ? vv.offsetTop + vv.height : innerHeight; return Math.abs(bottom - probe.getBoundingClientRect().top) > 40; };
  let bad = 0, tm;
  const repin = () => {
    const els = [probe, ...document.querySelectorAll('.tabbar,#jobsBtn,#jobsPop,.sheet,.toast,.updbar,.scrim')];
    els.forEach(e => { e.style.position = 'absolute'; }); void document.body.offsetHeight;
    els.forEach(e => { e.style.position = ''; }); probe.style.position = 'fixed'; void document.body.offsetHeight;
  };
  const check = () => {
    if (document.hidden || typing() || !off()) { bad = 0; return; }
    if (++bad < 2) return;
    bad = 0; repin();
    if (off()) { const y = scrollY; scrollTo(scrollX, y + 1); scrollTo(scrollX, y); }
  };
  const soon = () => { clearTimeout(tm); tm = setTimeout(check, 300); };
  ['focusout', 'pageshow', 'focus', 'scroll', 'scrollend', 'touchend', 'orientationchange'].forEach(e => addEventListener(e, soon, { passive: true }));
  document.addEventListener('visibilitychange', soon);
  window.visualViewport?.addEventListener('resize', soon);
  setInterval(check, 1000);
}

/* ================= routing ================= */
function go(v, push = true) {
  if (!VIEWS.includes(v)) v = 'log';
  const from = VIEWS.indexOf(S.view), to = VIEWS.indexOf(v), changed = v !== S.view;
  S.view = v;
  $$('.view').forEach(el => { el.hidden = el.dataset.view !== v; el.classList.remove('enter-r', 'enter-l'); });
  const cur = $(`.view[data-view="${v}"]`);
  if (changed && !reduced()) { const rtl = document.dir === 'rtl'; cur.classList.add((to > from) !== rtl ? 'enter-r' : 'enter-l'); }
  markTabs(); playIcon($(`#tabs [data-v="${v}"] .ic`));
  if (push && location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
  renderTop(); scrollTo({ top: 0, behavior: changed ? 'instant' : 'smooth' });
  if (v === 'progress') fillRings($('#progBody'));
  if (v === 'calendar') { const h = $('#heat'); h?.classList.remove('in'); void h?.offsetWidth; h?.classList.add('in'); }
}
addEventListener('hashchange', () => go(location.hash.slice(1), false));
function renderTop() {
  const titles = { log: t('app'), calendar: t('calTitle'), progress: t('progTitle'), more: t('moreTitle') };
  $('#topTitle').textContent = titles[S.view];
  const n = Sync.unreadCount();
  $('#topAct').innerHTML = (S.view === 'log' ? `<button class="ib" id="topPdf" aria-label="${esc(t('pdfReport'))}">${icon('report')}</button>` : '')
    + `<button class="ib bell" id="topBell" aria-label="${esc(t('notifs') + (n ? ' — ' + t('nUnread', { n }) : ''))}">${icon('bell')}<span class="bdg${n ? ' on' : ''}" id="bellN">${n > 99 ? '99+' : n || ''}</span></button>`;
  $('#topPdf')?.addEventListener('click', exportSheet);
  $('#topBell').addEventListener('click', notifSheet);
}
addEventListener('scroll', () => $('#top').classList.toggle('scrolled', scrollY > 8), { passive: true });

/* ================= LOG view ================= */
function greet() { const h = new Date().getHours(); return t(h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'); }
function renderLog() {
  const p = S.profile || {}, pr = progress(), m = today().slice(0, 7);
  const name = p.full_name || t('app');
  const pct = pr.overall == null ? null : Math.round(pr.overall * 100);
  $('#vLog').innerHTML = `
    <section class="hero in"><div class="hero-card">
      <div class="hello">${esc(greet())}</div>
      <h2 id="heroName" role="button" tabindex="0">${esc(name)}</h2>
      <div class="sub">${esc([p.training_center && (t('c_' + p.training_center) !== 'c_' + p.training_center ? t('c_' + p.training_center) : p.training_center), p.hospital, p.current_ward, p.residency_year].filter(Boolean).join(' · ') || t('completeProfile'))}</div>
      <div class="hero-row">
        <div class="ringbox">${ring(86, 8, (pct ?? 0) / 100)}<b>${pct == null ? icon('target') : `<span><span data-k="heroPct">0</span>%</span>`}</b></div>
        <div class="ringcap">${pct == null ? `<button id="heroTargets">${esc(t('setTargets'))}</button>` : esc(t('yearTargets'))}<br><span>${esc(t('progSub', { a: fmtD(pr.range[0], { day: 'numeric', month: 'short' }), b: fmtD(pr.range[1], { day: 'numeric', month: 'short', year: 'numeric' }) }))}</span></div>
      </div>
      <div class="stats">
        <div class="stat"><b data-k="sTotal">0</b><span>${t('statTotal')}</span></div>
        <div class="stat"><b data-k="sMonth">0</b><span>${t('statMonth')}</span></div>
        <div class="stat"><b data-k="sSigned">0</b><span>${t('statSigned')}</span></div>
      </div></div>
    </section>
    <section class="sec"><div class="sec-h"><h2>${t('register')}</h2></div>
      <div class="tiles" id="tiles">${KEYS.map(k => { const n = S.acts.filter(a => a.kind === k).length; return `<button class="tile" data-k="${k}" style="${kc(k)}"><i>${icon(k)}</i><b>${esc(kL(k))}</b><span>${esc(kH(k))}</span>${n ? `<em class="cnt">${n}</em>` : ''}</button>`; }).join('')}</div>
    </section>
    <section class="sec"><div class="sec-h"><h2>${t('myLog')}</h2><button class="btn soft" id="logPdf">${icon('report')}${t('pdfReport')}</button></div>
      <label class="search">${icon('search')}<input id="q" type="search" placeholder="${esc(t('search'))}" value="${esc(S.query)}" aria-label="${esc(t('search'))}"></label>
      <div class="chips slide" id="chips" role="toolbar"></div>
      <div id="list"></div>
    </section>`;
  stagger($('#tiles'));
  countUp($('[data-k=sTotal]'), S.acts.length); countUp($('[data-k=sMonth]'), S.acts.filter(a => a.date.startsWith(m)).length); countUp($('[data-k=sSigned]'), S.acts.filter(a => a.signoff?.img).length);
  if (pct != null) countUp($('[data-k=heroPct]'), pct);
  fillRings($('#vLog .hero'));
  $('#heroName').onclick = () => profileSheet(false);
  $('#heroTargets')?.addEventListener('click', () => go('progress'));
  $('#tiles').onclick = e => { const b = e.target.closest('[data-k]'); if (b) setTimeout(() => editForm(b.dataset.k), 120); };
  $('#logPdf').onclick = exportSheet;
  $('#q').oninput = e => { S.query = e.target.value; renderList(); };
  renderChips(); renderList(false);
}
function renderChips() {
  const items = [['all', t('all'), S.acts.length], ...KEYS.map(k => [k, kS(k), S.acts.filter(a => a.kind === k).length])];
  $('#chips').innerHTML = `<i class="ind"></i>` + items.map(([k, l, n]) => `<button class="chip" data-f="${k}" aria-pressed="${S.filter === k}" ${k !== 'all' ? `style="${kc(k)}"` : ''}>${k !== 'all' ? '<i class="dot"></i>' : ''}${esc(l)} <span style="opacity:.7">${n}</span></button>`).join('');
  $('#chips').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; S.filter = b.dataset.f; $$('#chips .chip').forEach(c => c.setAttribute('aria-pressed', c === b)); placeChipInd(true); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); renderList(); };
  requestAnimationFrame(() => placeChipInd(false));
}
function placeChipInd(anim) {
  const ind = $('#chips .ind'), on = $('#chips .chip[aria-pressed=true]'); if (!ind || !on) return;
  if (!anim) ind.style.transition = 'none';
  ind.style.left = '0'; ind.style.width = on.offsetWidth + 'px'; ind.style.transform = `translateX(${on.offsetLeft}px)`;
  if (!anim) requestAnimationFrame(() => ind.style.transition = '');
}
function entryHTML(a) {
  const d = parseD(a.date);
  const th = a.files.slice(0, 5).map(id => { const r = S.files.get(id); if (!r) return ''; return `<span class="th" data-fid="${esc(r.id)}">${r.thumb ? `<img src="${thumbURL(r)}" alt="" loading="lazy">` : `<span class="doc">${esc(ext(r.name))}</span>`}</span>`; }).join('');
  return `<button class="entry" data-id="${esc(a.id)}" style="${kc(a.kind)}"><div class="date"><b>${pad(d.getDate())}</b><span>${esc(monShort(d))}</span></div><div class="eb">
    <div class="k"><i class="kdot"></i>${esc(kL(a.kind))}${a.signoff?.img ? `<span class="vbadge">${icon('shield')}${esc(t('verified'))}</span>` : ''}</div>
    ${a.title ? `<h3>${esc(a.title)}</h3>` : ''}${a.description ? `<p>${esc(a.description)}</p>` : (a.reflection ? `<p>${esc(a.reflection)}</p>` : '')}${th ? `<div class="thumbs">${th}</div>` : ''}</div></button>`;
}
function renderList(anim = true) {
  const q = S.query.toLowerCase();
  const list = S.acts.filter(a => (S.filter === 'all' || a.kind === S.filter) && (!q || `${a.title || ''} ${a.description || ''} ${a.reflection || ''} ${kL(a.kind)}`.toLowerCase().includes(q)));
  const el = $('#list');
  if (!S.acts.length) { el.innerHTML = `<div class="empty">${icon('log')}<b>${t('emptyT')}</b>${t('emptyB')}</div>`; return; }
  if (!list.length) { el.innerHTML = `<div class="empty">${icon('search')}<b>${t('noMatchT')}</b>${t('noMatchB')}</div>`; return; }
  const counts = {}; list.forEach(a => counts[a.date.slice(0, 7)] = (counts[a.date.slice(0, 7)] || 0) + 1);
  let html = '', cur = '';
  for (const a of list) {
    const mk = a.date.slice(0, 7);
    if (mk !== cur) { cur = mk; html += `<div class="month"><b>${esc(monthTitle(parseD(a.date)))}</b><span>${counts[mk]} ${counts[mk] === 1 ? t('entry') : t('entries')}</span></div>`; }
    html += entryHTML(a);
  }
  el.innerHTML = html; if (anim !== false) stagger(el); else stagger(el);
  el.onclick = e => { const b = e.target.closest('[data-id]'); if (b) showDetail(b.dataset.id, b); };
}

/* ================= kind picker (+) ================= */
function kindPicker() {
  const btn = $('#addTab'); btn.setAttribute('aria-expanded', 'true');
  const sh = openSheet({ title: t('register'), html: `<div class="group stagger">${KEYS.map((k, i) => `<button class="rowbtn" data-k="${k}" style="${kc(k)};--i:${i}"><span class="ii" style="background:color-mix(in srgb,var(--kc) 14%,transparent);color:var(--kc)">${icon(k)}</span><span class="tt"><b>${esc(kL(k))}</b><span>${esc(kH(k))}</span></span>${icon(document.dir === 'rtl' ? 'chevL' : 'chevR')}</button>`).join('')}</div>`,
    onClose: () => { btn.setAttribute('aria-expanded', 'false'); } });
  sh.body.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; sh.close(true); btn.setAttribute('aria-expanded', 'false'); setTimeout(() => editForm(b.dataset.k), 200); };
}

/* ================= register / edit ================= */
function editForm(kind, existing) {
  const K = KINDS[kind];
  const st = { slots: Object.fromEntries(K.slots.map(s => [s.key, (existing?.slotFiles?.[s.key] || []).map(id => S.files.get(id)).filter(Boolean)])) };
  const added = []; let dirty = false, saved = false;
  const sh = openSheet({ title: existing ? t('edit') : kL(kind), head: `<span class="kpill" style="${kc(kind)}">${icon(kind)}${esc(kS(kind))}</span>`,
    html: `
    <div class="f"><div class="lab" id="fTagsL">${icon('users')}${t('tagsL')} <span class="opt">(${t('optional')})</span></div><div class="tagbox" id="fTags" role="group" aria-labelledby="fTagsL"></div><p class="hint" style="margin-top:6px">${esc(t('tagsHint'))}</p></div>
    <div class="f"><label for="fDate">${icon('calendar')}${t('date')}</label><input class="inp" id="fDate" type="date" value="${esc(existing?.date || today())}" max="${today()}"></div>
    ${K.desc ? `<div class="f"><label for="fTitle">${t('title')}</label><input class="inp" id="fTitle" value="${esc(existing?.title || '')}" placeholder="${esc(t('titlePh'))}" autocomplete="off"></div>` : ''}
    ${K.slots.map(s => `<div class="f"><div class="lab">${icon(s.accept === 'image/*' ? 'image' : 'file')}${esc(t(s.l))} ${s.req ? '' : `<span class="opt">(${t('optional')})</span>`}</div><div class="slot" data-slot="${s.key}"></div></div>`).join('')}
    <p class="hint" style="margin:-8px 0 18px">${canHandles ? t('linkNote') : t('linkNoteFallback')}</p>
    ${K.desc ? `<div class="f"><label for="fDesc">${t('details')} <span class="opt">(${t('optional')})</span></label><textarea class="inp" id="fDesc" placeholder="${esc(t('detailsPh'))}">${esc(existing?.description || '')}</textarea></div>` : ''}
    <div class="f"><label for="fRefl">${icon('bulb')}${t('reflection')} <span class="opt">(${t('optional')})</span></label><textarea class="inp" id="fRefl" rows="3" placeholder="${esc(t('reflectionPh'))}">${esc(existing?.reflection || '')}</textarea></div>
    <button class="btn primary block" id="fSave">${icon('check')}${existing ? t('saveChanges') : t('registerBtn')}</button>`,
    onClose: () => { if (dirty && !saved) { ask(t('discardT'), t('discardB'), t('discard'), true).then(ok => { if (ok) { added.forEach(r => session.delete(r.id)); sh.close(true); } }); return false; } } });
  const body = sh.body;
  const tagField = tagInput(body.querySelector('#fTags'), existing?.tags || [], () => { dirty = true; }, existing?.creator);
  const drawSlot = key => {
    const s = K.slots.find(x => x.key === key), el = body.querySelector(`[data-slot="${key}"]`);
    el.classList.remove('need');
    el.innerHTML = st.slots[key].map((r, i) => `<div class="att">${r.thumb ? `<img src="${thumbURL(r)}" alt="">` : `<div class="doc">${esc(ext(r.name))}<br>${esc(r.name.slice(0, 22))}</div>`}<button class="x" data-rm="${i}" aria-label="${esc(t('remove'))} ${esc(r.name)}">${icon('x')}</button></div>`).join('')
      + `<button class="add" data-add>${icon('plus')}${s.accept === 'image/*' ? t('addPhoto') : t('addFile')}</button>`;
  };
  K.slots.forEach(s => drawSlot(s.key));
  body.oninput = () => dirty = true;
  body.onclick = async e => {
    const slotEl = e.target.closest('[data-slot]'); if (!slotEl) return;
    const key = slotEl.dataset.slot, s = K.slots.find(x => x.key === key), rm = e.target.closest('[data-rm]');
    if (rm) { const att = rm.closest('.att'); att.style.transition = 'transform .2s, opacity .2s'; att.style.transform = 'scale(.5)'; att.style.opacity = '0'; await sleep(180); st.slots[key].splice(+rm.dataset.rm, 1); dirty = true; drawSlot(key); return; }
    if (e.target.closest('[data-add]')) {
      const got = await pick(s.accept, true);
      if (got.length) await Jobs.wrap(t('jbAttach'), async j => {
        const total = got.reduce((a, g) => a + (g.file.size || 0), 0); let done = 0;
        for (const [i, g] of got.entries()) {
          j.set(t('jbAttachD', { i: i + 1, n: got.length, x: g.file.name, s: fmtBytes(g.file.size || 0) }), total ? done / total : (i / got.length));
          const r = await fileRecord(g); added.push(r); st.slots[key].push(r); done += g.file.size || 0;
          drawSlot(key);
        }
      });
      if (got.length) { dirty = true; drawSlot(key); }
    }
  };
  body.querySelector('#fSave').onclick = async ev => {
    const dateEl = body.querySelector('#fDate'), date = dateEl.value;
    if (!date) { dateEl.classList.add('shake'); setTimeout(() => dateEl.classList.remove('shake'), 420); return toast(t('pleaseDate'), 'info'); }
    const miss = K.slots.find(s => s.req && !st.slots[s.key].length);
    if (miss) { const el = body.querySelector(`[data-slot="${miss.key}"]`); el.classList.add('need'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); return toast(t('pleaseAdd', { x: t(miss.l) }), 'info'); }
    const btn = ev.currentTarget; btn.disabled = true;
    const jb = Jobs.start(t('jbSave'), { show: true, after: 350, back: false, text: t('jbSaveD') });
    try {
      const slotFiles = Object.fromEntries(Object.entries(st.slots).map(([k, v]) => [k, v.map(r => r.id)]));
      const ids = Object.values(slotFiles).flat();
      const recs = Object.values(st.slots).flat(), total = recs.reduce((a, r) => a + (r.blob?.size || r.size || 0), 0) || 1; let done = 0;
      for (const [i, r] of recs.entries()) {   // big originals take a moment to store on the phone
        jb.set(t('jbSaveFile', { i: i + 1, n: recs.length, x: r.name, s: fmtBytes(r.size || 0) }), done / total);
        await db.put('files', r); S.files.set(r.id, r); done += r.blob?.size || r.size || 0;
      }
      jb.set(t('jbSaveD'), 1);
      if (existing) for (const id of existing.files) if (!ids.includes(id)) { await db.del('files', id); S.files.delete(id); }
      const tags = tagField.value();
      if (existing && existing.creator !== Sync.me() && (existing.tags || []).includes(Sync.me()) && !tags.includes(Sync.me())
        && (jb.done(), !await ask(t('untagSelfT'), t('untagSelfB'), t('untagSelf'), true))) { btn.disabled = false; return; }
      const a = { ...(existing || {}), id: existing?.id || uid(), creator: existing?.creator || Sync.me(), tags, kind, date,
        title: K.desc ? body.querySelector('#fTitle').value.trim() : '', description: K.desc ? body.querySelector('#fDesc').value.trim() : '',
        reflection: body.querySelector('#fRefl').value.trim(), slotFiles, files: ids, created: existing?.created || Date.now(), updated: Date.now() };
      await db.put('acts', a); saved = true;
      const r = btn.getBoundingClientRect(); burst(r.left + r.width / 2, r.top - 30);
      sh.close(true); await load(); renderAll();
      if (S.view !== 'log') go('log');
      requestAnimationFrame(() => { const el = $(`#list [data-id="${CSS.escape(a.id)}"]`); if (el) { el.classList.add('fresh'); el.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); } });
      jb.done(); toast(existing ? t('saved') : t('registered'));
    } catch (err) { jb.done(); btn.disabled = false; toast(t('couldNotSave', { x: err.message || err }), 'info'); }
  };
}

/* ================= tags: only real, approved members can be added ================= */
const personName = id => id === Sync.me() ? `${Sync.user()?.name || ''} (${t('you')})`.trim() : (Sync.nameOf(id) || t('unknownMember'));
function tagInput(box, initial, onChange, creator) {
  let tags = [...new Set(initial)], list = Sync.peopleList(), hi = 0;
  Sync.directory().then(p => { list = p; draw(); }).catch(() => {});
  box.innerHTML = `<span class="tchips"></span><input class="tagin" id="fTagIn" autocomplete="off" spellcheck="false" placeholder="${esc(t('tagsPh'))}" aria-autocomplete="list" aria-controls="fTagSug"><div class="tagsug" id="fTagSug" role="listbox" hidden></div>`;
  const chips = box.querySelector('.tchips'), inp = box.querySelector('input'), sug = box.querySelector('.tagsug');
  const name = id => id === Sync.me() ? (Sync.user()?.name || t('you')) + ' (' + t('you') + ')' : (list.find(p => p.id === id)?.name || Sync.nameOf(id) || t('unknownMember'));
  const draw = () => { chips.innerHTML = tags.map(id => `<span class="tchip" data-u="${esc(id)}">${esc(name(id))}<button type="button" aria-label="${esc(t('remove'))} ${esc(name(id))}">${icon('x')}</button></span>`).join(''); };
  const matches = () => { const q = inp.value.trim().toLowerCase(); if (!q) return []; return list.filter(p => p.id !== Sync.me() && !tags.includes(p.id) && (p.name.toLowerCase().includes(q) || (p.username || '').startsWith(q.replace(/^@/, '')))).slice(0, 6); };
  const showSug = () => { const m = matches(); hi = Math.min(hi, Math.max(0, m.length - 1)); sug.hidden = !m.length && !inp.value.trim();
    sug.innerHTML = m.length ? m.map((p, i) => `<button type="button" role="option" data-id="${esc(p.id)}" aria-selected="${i === hi}">${icon('user')}<span><b>${esc(p.name)}</b>${p.username ? `<small dir="ltr">@${esc(p.username)}</small>` : ''}</span></button>`).join('') : `<div class="none">${esc(t('noSuchMember'))}</div>`; };
  const add = id => { if (!id || tags.includes(id)) return; tags.push(id); inp.value = ''; draw(); showSug(); onChange(); inp.focus(); };
  inp.addEventListener('input', () => { hi = 0; showSug(); });
  inp.addEventListener('keydown', e => {
    const m = matches();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : -1) + m.length) % Math.max(1, m.length); showSug(); }
    else if (e.key === 'Enter' || e.key === ',' || e.key === 'Tab') { if (inp.value.trim()) { e.preventDefault(); if (m[hi]) add(m[hi].id); else { box.classList.add('shake'); setTimeout(() => box.classList.remove('shake'), 420); } } }
    else if (e.key === 'Backspace' && !inp.value && tags.length) { tags.pop(); draw(); onChange(); }
    else if (e.key === 'Escape') { inp.value = ''; sug.hidden = true; }
  });
  // anything typed that is not a member is rejected
  inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement?.closest?.('.tagsug')) return; if (inp.value.trim()) { inp.value = ''; box.classList.add('shake'); setTimeout(() => box.classList.remove('shake'), 420); } sug.hidden = true; }, 160));
  sug.addEventListener('mousedown', e => e.preventDefault());
  sug.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) add(b.dataset.id); });
  chips.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const id = b.closest('[data-u]').dataset.u; tags = tags.filter(x => x !== id); draw(); onChange(); });
  box.addEventListener('click', e => { if (e.target === box || e.target === chips) inp.focus(); });
  draw();
  return { value: () => [...tags] };
}

/* ================= detail ================= */
const slotLabelOf = (a, fid, lang) => { const s = KINDS[a.kind].slots.find(s => (a.slotFiles?.[s.key] || []).includes(fid)); return s ? (lang ? STR[lang][s.l] : t(s.l)) : (lang ? STR[lang].s_extra : t('s_extra')); };
function showDetail(id) {
  const a = S.acts.find(x => x.id === id); if (!a) return;
  const recs = a.files.map(f => S.files.get(f)).filter(Boolean);
  const sigHTML = () => a.signoff?.img
    ? `<div class="signbox"><h4>${icon('shield')}${t('signoff')}</h4><img src="${a.signoff.img}" alt=""><div class="who">${esc(t('verifiedBy', { x: a.signoff.name }))} · ${esc(fmtD(a.signoff.at.slice(0, 10)))}</div><span class="stamp">${esc(t('verified'))}</span>
       <button class="btn danger" id="dUnsign" style="margin-top:10px;min-height:38px;font-size:13px">${icon('eraser')}${t('removeSig')}</button></div>`
    : `<button class="btn block" id="dSign" style="margin-bottom:18px">${icon('sign')}${t('requestSign')}</button>`;
  const others = (a.tags || []).filter(u => u !== Sync.me());
  const sh = openSheet({ title: a.title || kL(a.kind), head: `<span class="kpill" style="${kc(a.kind)}">${icon(a.kind)}${esc(kS(a.kind))}</span>`, html: `
    ${(a.tags || []).length ? `<div class="tagline">${icon('users')}<span>${(a.tags || []).map(u => `<span class="tchip">${esc(personName(u))}</span>`).join('')}</span></div>` : ''}
    <dl class="kv"><dt>${t('date')}</dt><dd>${esc(fmtD(a.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</dd><dt>${t('category')}</dt><dd>${esc(kL(a.kind))}</dd><dt>${t('evidence')}</dt><dd>${recs.length === 1 ? t('item') : t('items', { n: recs.length })}</dd></dl>
    ${a.description ? `<p class="prose">${esc(a.description)}</p>` : ''}
    ${a.reflection ? `<div class="refl"><h4>${icon('bulb')}${t('reflection')}</h4><p>${esc(a.reflection)}</p></div>` : ''}
    ${recs.length ? `<div class="gallery stagger">${recs.map((r, i) => `<button data-i="${i}" data-fid="${esc(r.id)}" style="--i:${i}" aria-label="${esc(r.name)}">${r.thumb ? `<img src="${thumbURL(r)}" alt="">` : `<div class="doc">${icon('file')}${esc(r.name)}</div>`}<small>${esc(slotLabelOf(a, r.id))}</small></button>`).join('')}</div>` : ''}
    <div id="dSig">${sigHTML()}</div>
    <div class="row"><button class="btn soft" id="dEdit">${icon('edit')}${t('edit')}</button><button class="btn danger" id="dDel">${icon('trash')}${t('del')}</button></div>
    <p class="creator">${icon('user')}${esc(a.creator ? t('createdBy', { x: personName(a.creator) }) : t('createdByYou'))}${others.length || (a.creator && a.creator !== Sync.me()) ? ' · ' + esc(t('sharedWith', { n: new Set([...(a.tags || []), a.creator].filter(Boolean)).size })) : ''}</p>` });
  const body = sh.body;
  body.querySelector('.gallery')?.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return; const r = recs[+b.dataset.i];
    if (r.image) { const imgs = recs.filter(x => x.image); openViewer(imgs, imgs.indexOf(r), b.querySelector('img')); } else openDoc(r);
  });
  const bindSig = () => {
    body.querySelector('#dSign')?.addEventListener('click', async () => {
      const res = await signaturePad({ title: t('signoff'), askName: true, name: (await db.kvGet('supervisor')) || '' });
      if (!res) return;
      a.signoff = { name: res.name, img: res.img, at: new Date().toISOString() }; await db.put('acts', a); db.kvSet('supervisor', res.name);
      body.querySelector('#dSig').innerHTML = sigHTML(); body.querySelector('.stamp')?.classList.add('in'); bindSig();
      toast(t('signedOk'), 'check'); await load(); renderAll();
    });
    body.querySelector('#dUnsign')?.addEventListener('click', async () => {
      if (!await ask(t('removeSigT'), t('removeSigB'), t('removeSig'), true)) return;
      delete a.signoff; await db.put('acts', a); body.querySelector('#dSig').innerHTML = sigHTML(); bindSig(); await load(); renderAll();
    });
  };
  bindSig();
  body.querySelector('#dEdit').onclick = () => { sh.close(true); setTimeout(() => editForm(a.kind, a), 260); };
  body.querySelector('#dDel').onclick = async () => {
    const shared = new Set([...(a.tags || []), a.creator].filter(u => u && u !== Sync.me())).size > 0;
    if (!await ask(t('delT'), shared ? t('delSharedB') : t('delB'), t('del'), true)) return;
    sh.close(true);
    for (const f of a.files) { await db.del('files', f); S.files.delete(f); }
    await db.del('acts', a.id);
    const el = $(`#list [data-id="${CSS.escape(a.id)}"]`);
    if (el && !reduced()) { el.style.height = el.offsetHeight + 'px'; el.classList.add('collapse'); void el.offsetWidth; el.classList.add('removing'); el.style.height = '0px'; el.style.marginBottom = '0'; el.style.paddingTop = el.style.paddingBottom = '0'; await sleep(340); }
    await load(); renderAll(); toast(t('deleted'), 'trash');
  };
}
async function openDoc(r) {
  let f = await original(r);
  if (!f && Sync.isRemote(r) && !Sync.isAsking(r.id)) {   // its owner may have put it in the cloud since the last sync: check before asking
    await Promise.race([Sync.syncNow().catch(() => {}), sleep(4000)]); f = await original(r);
  }
  if (!f && Sync.isRemote(r)) {
    if (Sync.isAsking(r.id)) { askPhone(r); return; }   // already on its way: no question, it opens when it arrives
    if (await ask(t('askPhoneT'), t('askPhoneB', { x: r.name }), t('askPhone'))) askPhone(r); return;
  }
  if (!f && await ask(t('locateT'), t('locateB', { x: r.name }), t('locate'))) f = await relocate(r);
  if (!f) return;
  openBlob(f, r.name);
}
// Opens a file in a new tab. If it arrived after a wait (cloud, another phone), Safari no longer counts the tap and blocks the
// tab — then one short "Open" tap does it, instead of a download sheet that can leave iPhone's bottom bar out of place.
async function openBlob(f, name) {
  const u = URL.createObjectURL(f); setTimeout(() => URL.revokeObjectURL(u), 120000);
  if (window.open(u, '_blank')) return;
  if (await ask(t('fileReadyT'), name || f.name || '', t('fileOpen')) && window.open(u, '_blank')) return;
  const a = document.createElement('a'); a.href = u; a.download = name || f.name || 'file'; a.click();
}

/* ================= signature pad ================= */
function signaturePad({ title, askName, name = '' }) {
  return new Promise(resolve => {
    let result = null;
    const sh = openSheet({ title, html: `
      ${askName ? `<div class="f"><label for="sgName">${icon('user')}${t('supName')}</label><input class="inp" id="sgName" value="${esc(name)}" placeholder="${esc(t('supNamePh'))}" autocomplete="name"></div>` : ''}
      <div class="pad" id="pad"><canvas></canvas><div class="base"></div><div class="ph">${icon('sign')} ${t('signHere')}</div></div>
      <div class="row" style="margin:12px 0 16px"><button class="btn" id="sgUndo">${icon('undo')}${t('undo')}</button><button class="btn" id="sgClear">${icon('eraser')}${t('clear')}</button></div>
      <button class="btn primary block" id="sgOk">${icon('check')}${t('confirmSign')}</button>`, onClose: () => { setTimeout(() => resolve(result), 0); } });
    const padEl = sh.body.querySelector('#pad'), cv = padEl.querySelector('canvas'), cx = cv.getContext('2d');
    const INK = '#14204a'; let strokes = [], cur = null;
    const seg = (g, p0, p1, from) => { const m = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }; g.lineWidth = p1.w; g.beginPath(); g.moveTo(from.x, from.y); g.quadraticCurveTo(p0.x, p0.y, m.x, m.y); g.stroke(); return m; };
    const dot = (g, p) => { g.beginPath(); g.arc(p.x, p.y, 1.5, 0, 7); g.fill(); };
    const paint = g => { g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round'; strokes.forEach(s => { if (s.length === 1) return dot(g, s[0]); let from = s[0]; for (let i = 1; i < s.length; i++) from = seg(g, s[i - 1], s[i], from); }); };
    const redraw = () => { cx.clearRect(0, 0, cv.width, cv.height); paint(cx); padEl.classList.toggle('inked', strokes.length > 0); };
    const size = () => { const r = padEl.getBoundingClientRect(), d = devicePixelRatio || 1; cv.width = r.width * d; cv.height = r.height * d; cx.setTransform(d, 0, 0, d, 0, 0); redraw(); };
    const pt = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now(), w: 2.6 }; };
    let mid = null;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); const p = pt(e); cur = [p]; strokes.push(cur); mid = p; padEl.classList.add('inked'); cx.strokeStyle = INK; cx.fillStyle = INK; cx.lineCap = 'round'; dot(cx, p); });
    cv.addEventListener('pointermove', e => {
      if (!cur) return; const p = pt(e), q = cur[cur.length - 1], dist = Math.hypot(p.x - q.x, p.y - q.y); if (dist < 1.2) return;
      const v = dist / Math.max(1, p.t - q.t); p.w = Math.max(1.3, Math.min(3.4, 3.6 - v * 1.4)) * .6 + q.w * .4; cur.push(p);
      mid = seg(cx, q, p, mid);
    });
    const up = () => { cur = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    requestAnimationFrame(size); addEventListener('resize', size);
    sh.body.querySelector('#sgUndo').onclick = () => { strokes.pop(); redraw(); };
    sh.body.querySelector('#sgClear').onclick = () => { strokes = []; redraw(); };
    sh.body.querySelector('#sgOk').onclick = () => {
      const nm = askName ? sh.body.querySelector('#sgName').value.trim() : name;
      if (askName && !nm) { const i = sh.body.querySelector('#sgName'); i.classList.add('shake'); setTimeout(() => i.classList.remove('shake'), 420); return toast(t('needName'), 'info'); }
      const pts = strokes.flat(); if (pts.length < 4) { padEl.classList.add('shake'); padEl.style.animation = 'shake .4s'; setTimeout(() => padEl.style.animation = '', 420); return toast(t('needSig'), 'info'); }
      const minX = Math.min(...pts.map(p => p.x)) - 6, minY = Math.min(...pts.map(p => p.y)) - 6, maxX = Math.max(...pts.map(p => p.x)) + 6, maxY = Math.max(...pts.map(p => p.y)) + 6;
      const w = maxX - minX, h = maxY - minY, sc = Math.min(2, 600 / w), out = document.createElement('canvas'); out.width = Math.round(w * sc); out.height = Math.round(h * sc);
      const o = out.getContext('2d'); o.setTransform(sc, 0, 0, sc, -minX * sc, -minY * sc);
      paint(o); removeEventListener('resize', size);
      result = { name: nm, img: out.toDataURL('image/png') }; sh.close(true); resolve(result);
    };
  });
}

/* ================= zoomable viewer (opens out of its thumbnail) ================= */
const V = { list: [], i: 0, s: 1, x: 0, y: 0, iw: 0, ih: 0, ox: 0, oy: 0, url: null, ptrs: new Map(), start: null, lastTap: 0, swipe: null, from: null };
const vImg = () => $('#vImg'), stage = () => $('#stage');
const applyT = () => {
  const im = vImg(); im.style.willChange = 'transform'; im.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`;
  clearTimeout(V.sharp); V.sharp = setTimeout(() => { im.style.willChange = 'auto'; }, 260);
};
// zoom far enough to see every pixel of the original (at least 8×, up to 2× the photo's own pixels)
const maxZoom = () => Math.max(8, (vImg().naturalWidth || 1) / (V.iw || 1) * 2);
function fit(w, h) {   // w, h: the size of a picture about to be shown (decoded already), so its box is right on the first frame
  const st = stage(), W = st.clientWidth, H = st.clientHeight, im = vImg(), nw = w || im.naturalWidth || 1, nh = h || im.naturalHeight || 1, f = Math.min(W / nw, H / nh, nw < 400 && nh < 400 ? 2.5 : 1);
  V.iw = nw * f; V.ih = nh * f; V.ox = (W - V.iw) / 2; V.oy = (H - V.ih) / 2;
  Object.assign(im.style, { width: V.iw + 'px', height: V.ih + 'px', left: V.ox + 'px', top: V.oy + 'px' }); V.s = 1; V.x = 0; V.y = 0; applyT();
}
function clampT() {
  const W = stage().clientWidth, H = stage().clientHeight, w = V.iw * V.s, h = V.ih * V.s;
  V.x = w <= W ? -V.ox + (W - w) / 2 : Math.min(-V.ox, Math.max(W - w - V.ox, V.x));
  V.y = h <= H ? -V.oy + (H - h) / 2 : Math.min(-V.oy, Math.max(H - h - V.oy, V.y));
}
function zoomAt(ns, cx, cy, anim) {
  ns = Math.min(maxZoom(), Math.max(1, ns)); const px = (cx - V.ox - V.x) / V.s, py = (cy - V.oy - V.y) / V.s;
  V.s = ns; V.x = cx - V.ox - px * ns; V.y = cy - V.oy - py * ns; clampT();
  const im = vImg(); if (anim && !reduced()) { im.classList.add('anim'); setTimeout(() => im.classList.remove('anim'), 360); } applyT();
}
function flyFrom(rect) { // FLIP: start at thumbnail rect, animate to fitted
  if (!rect || reduced()) return; const st = stage().getBoundingClientRect(), im = vImg();
  const s = rect.width / V.iw; V.s = s; V.x = rect.left - st.left - V.ox; V.y = rect.top - st.top - V.oy + (rect.height - V.ih * s) / 2; applyT();
  void im.offsetWidth; im.classList.add('anim'); V.s = 1; V.x = 0; V.y = 0; applyT(); setTimeout(() => im.classList.remove('anim'), 360);
}
async function showImage(rect) {
  const r = V.list[V.i]; if (!r) return;
  $('#vName').textContent = `${r.name}  ·  ${V.i + 1}/${V.list.length}`;
  $('#vPrev').classList.toggle('hide', V.list.length < 2); $('#vNext').classList.toggle('hide', V.list.length < 2);
  if (V.url) { URL.revokeObjectURL(V.url); V.url = null; }
  // the picture stays invisible until it is placed: no frame of the previous one, or of an unplaced one, ever shows
  const im = vImg(); im.style.visibility = 'hidden'; im.onerror = null;
  im.onload = () => { im.onload = null; fit(); flyFrom(rect); im.style.visibility = ''; }; im.src = thumbURL(r);
  const foot = $('#vFoot'); foot.textContent = t('loadingOrig');
  const f = await original(r, true); if (V.list[V.i] !== r) return;
  V.file = f || null; $('#vShare').classList.toggle('hide', !f);
  if (f) {
    V.url = URL.createObjectURL(f); const url = V.url;
    // the full picture is decoded off screen first, then swapped in with its own size in one frame — no flash of a
    // stretched or half-loaded picture over the preview
    const pre = new Image(); pre.src = url;
    const ready = pre.decode().then(() => true, () => false), wait = new Promise(res => setTimeout(res, rect ? 360 : 0));
    Promise.all([ready, wait]).then(([ok]) => {
      if (V.list[V.i] !== r || V.url !== url) return;
      if (!ok) { foot.textContent = t('cantShow'); return; }
      const keep = V.s, z = V.s !== 1 || V.x || V.y;
      im.onload = null; im.src = url; im.style.visibility = '';
      if (!z) fit(pre.naturalWidth, pre.naturalHeight); else { fit(pre.naturalWidth, pre.naturalHeight); if (keep > 1) zoomAt(keep, stage().clientWidth / 2, stage().clientHeight / 2); }
    });
    foot.textContent = Sync.relayedFile(r.id) === f ? t(r.cloud === true ? 'origCloud' : 'origRelayed', { x: kb(f.size) }) : t(r.cloud === true && Sync.isRemote({ ...r, blob: null }) ? 'origCloud' : 'origInfo', { x: kb(f.size || r.size) });
  } else if (Sync.isRemote(r)) {
    foot.innerHTML = `${esc(t('previewOnly'))} <button id="vAsk">${esc(t('askPhone'))}</button>`;
    $('#vAsk').onclick = () => { askPhone(r, () => { if (V.list[V.i] === r) showImage(); }); foot.textContent = t('askPhoneWait'); };
  } else {
    foot.innerHTML = `${esc(t('previewOnly'))} <button id="vLocate">${esc(t('locateFull'))}</button>`;
    $('#vLocate').onclick = async () => { if (await relocate(r)) showImage(); };
  }
}
// ask the phone that holds an original to send it (arrives when that phone is online with the app open)
function askPhone(r, then) {
  toast(t('askPhoneSent'), 'cloud');
  Sync.requestOriginal(r).then(f => { if (then) then(f); else if (!isImg(f.type, f.name)) openBlob(f, r.name); })
    .catch(e => toast(e.code === 'uploading' ? t('origUploading') : e.code === 'too_big' ? t('origTooBig') : e.code === 'not_found' ? t('origMissing') : t('origFailed'), 'info'));
}
// share or save the original file exactly as it is — full resolution, nothing re-encoded
async function shareOriginal() {
  const r = V.list[V.i]; let f = V.file || await original(r, true); if (!f) return toast(t('previewOnly'), 'info');
  if (!(f instanceof File)) f = new File([f], r.name || 'image', { type: r.type || f.type });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await saveBlob(f, f.name); toast(t('savedOrig', { x: kb(f.size) }), 'download');
}
function openViewer(list, i, thumbEl) {
  V.list = list; V.i = Math.max(0, i); V.from = thumbEl || null;
  const vw = $('#viewer'); vw.classList.remove('hide'); requestAnimationFrame(() => vw.classList.add('on'));
  showImage(thumbEl?.getBoundingClientRect());
}
function closeViewer() {
  const vw = $('#viewer'); vw.classList.remove('on');
  const done = () => { vw.classList.add('hide'); if (V.url) URL.revokeObjectURL(V.url); V.url = null; vImg().removeAttribute('src'); };
  const el = V.from; if (el && el.isConnected && V.i === V.list.indexOf(V.list[V.i]) && !reduced()) {
    const rect = el.getBoundingClientRect(), st = stage().getBoundingClientRect(), im = vImg();
    im.classList.add('anim'); V.s = rect.width / V.iw; V.x = rect.left - st.left - V.ox; V.y = rect.top - st.top - V.oy + (rect.height - V.ih * V.s) / 2; applyT();
    setTimeout(() => { im.classList.remove('anim'); done(); }, 330);
  } else setTimeout(done, 250);
}
function stepImg(d) { if (V.list.length < 2) return; V.i = (V.i + d + V.list.length) % V.list.length; V.from = null; showImage(); }
function bindViewer() {
  const st = stage(), rel = e => { const b = st.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  $('#vClose').onclick = closeViewer; $('#vPrev').onclick = () => stepImg(-1); $('#vNext').onclick = () => stepImg(1);
  $('#vZoom').onclick = () => zoomAt(1, 0, 0, true);
  $('#vShare').onclick = e => { playIcon(e.currentTarget.querySelector('.ic')); shareOriginal(); };
  document.addEventListener('keydown', e => { if ($('#viewer').classList.contains('hide')) return; if (e.key === 'ArrowLeft') stepImg(-1); if (e.key === 'ArrowRight') stepImg(1); });
  addEventListener('resize', () => { if (!$('#viewer').classList.contains('hide')) fit(); });
  st.addEventListener('wheel', e => { e.preventDefault(); const p = rel(e); zoomAt(V.s * Math.exp(-e.deltaY * .0018), p.x, p.y); }, { passive: false });
  st.addEventListener('pointerdown', e => {
    st.setPointerCapture(e.pointerId); V.ptrs.set(e.pointerId, rel(e));
    if (V.ptrs.size === 2) { const [a, b] = [...V.ptrs.values()]; V.start = { d: Math.hypot(a.x - b.x, a.y - b.y), s: V.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, x: V.x, y: V.y }; V.swipe = null; }
    else if (V.ptrs.size === 1) { const p = rel(e), now = Date.now(); if (now - V.lastTap < 300) { zoomAt(V.s > 1.05 ? 1 : 2.6, p.x, p.y, true); V.lastTap = 0; V.swipe = null; return; } V.lastTap = now; V.swipe = { x: p.x, y: p.y, vx: V.x, vy: V.y }; }
  });
  st.addEventListener('pointermove', e => {
    if (!V.ptrs.has(e.pointerId)) return; V.ptrs.set(e.pointerId, rel(e));
    if (V.ptrs.size === 2 && V.start) {
      const [a, b] = [...V.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ns = Math.min(maxZoom(), Math.max(1, V.start.s * d / V.start.d));
      const px = (V.start.mx - V.ox - V.start.x) / V.start.s, py = (V.start.my - V.oy - V.start.y) / V.start.s;
      V.s = ns; V.x = mx - V.ox - px * ns; V.y = my - V.oy - py * ns; clampT(); applyT();
    } else if (V.ptrs.size === 1 && V.swipe) {
      const p = rel(e);
      if (V.s > 1.01) { V.x = V.swipe.vx + (p.x - V.swipe.x); V.y = V.swipe.vy + (p.y - V.swipe.y); clampT(); applyT(); }
      else { const dy = p.y - V.swipe.y; if (dy > 0 && Math.abs(dy) > Math.abs(p.x - V.swipe.x)) { V.y = dy; applyT(); $('#viewer').style.backgroundColor = `rgba(0,0,0,${Math.max(.35, .96 - dy / 400)})`; } }
    }
  });
  const up = e => {
    const p = V.ptrs.get(e.pointerId); V.ptrs.delete(e.pointerId); if (V.ptrs.size < 2) V.start = null;
    if (p && V.swipe && V.s <= 1.01 && V.ptrs.size === 0) {
      const dx = p.x - V.swipe.x, dy = p.y - V.swipe.y; $('#viewer').style.backgroundColor = '';
      if (dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.3) closeViewer();
      else { if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) stepImg((dx < 0) !== (document.dir === 'rtl') ? 1 : -1); else { V.y = 0; vImg().classList.add('anim'); applyT(); setTimeout(() => vImg().classList.remove('anim'), 340); } }
    }
    if (V.ptrs.size === 0) V.swipe = null;
    if (V.ptrs.size === 1) { const q = [...V.ptrs.values()][0]; V.swipe = { x: q.x, y: q.y, vx: V.x, vy: V.y }; }
  };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
}

/* ================= CALENDAR view ================= */
function weekStart() { return getLang() === 'ar' ? 6 : 1; }
function renderCal(dir) {
  const y = S.cal.getFullYear(), m = S.cal.getMonth(), first = new Date(y, m, 1), ws = weekStart();
  const lead = (first.getDay() - ws + 7) % 7, start = new Date(y, m, 1 - lead);
  const byDay = {}; S.acts.forEach(a => (byDay[a.date] ||= []).push(a));
  const wd = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale(), { weekday: 'narrow' }).format(new Date(2024, 0, 1 + ((ws - 1 + i + 7) % 7))));
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const key = ymd(d), list = byDay[key] || [], n = list.length;
    const h = [0, 28, 50, 70, 88][Math.min(4, n)], kinds = [...new Set(list.map(a => a.kind))].slice(0, 3);
    cells += `<button class="day ${d.getMonth() !== m ? 'out' : ''} ${n >= 3 ? 'hot' : ''} ${key === today() ? 'today' : ''}" data-d="${key}" style="--h:${h};--i:${i}" aria-pressed="${key === S.calSel}" aria-label="${esc(fmtD(key))}: ${n}">${d.getDate()}<span class="dots">${kinds.map(k => `<i style="${kc(k)}"></i>`).join('')}</span></button>`;
  }
  const sel = byDay[S.calSel] || [];
  $('#vCal').innerHTML = `
    <section class="sec" style="margin-top:8px"><div class="card">
      <div class="cal-nav"><button class="ib" id="cPrev" aria-label="prev">${icon(document.dir === 'rtl' ? 'chevR' : 'chevL')}</button><h2>${esc(monthTitle(first))}</h2><button class="ib" id="cNext" aria-label="next">${icon(document.dir === 'rtl' ? 'chevL' : 'chevR')}</button></div>
      <div class="cal-week">${wd.map(w => `<span>${esc(w)}</span>`).join('')}</div>
      <div class="cal-viewport"><div class="cal-grid ${dir ? 'in-' + dir : ''}" id="calGrid">${cells}</div></div>
      <div class="legend">${t('less')} ${[0, 28, 50, 70, 88].map(h => `<i style="--h:${h}"></i>`).join('')} ${t('moreW')} <button class="btn" id="cToday" style="min-height:34px;padding:0 12px;margin-inline-start:12px;font-size:13px">${t('today')}</button></div>
    </div></section>
    <section class="sec daylist"><h3>${esc(fmtD(S.calSel, { weekday: 'long', day: 'numeric', month: 'long' }))}</h3><div id="dayList">${sel.length ? sel.map(entryHTML).join('') : `<div class="empty" style="padding:26px">${t('nothingDay')}</div>`}</div></section>
    <section class="sec"><div class="sec-h"><h2>${t('yearGlance')}</h2></div><div class="card">${heatStrip()}</div></section>`;
  stagger($('#dayList'));
  $('#cPrev').onclick = () => { S.cal = new Date(y, m - 1, 1); renderCal(document.dir === 'rtl' ? 'r' : 'l'); };
  $('#cNext').onclick = () => { S.cal = new Date(y, m + 1, 1); renderCal(document.dir === 'rtl' ? 'l' : 'r'); };
  $('#cToday').onclick = () => { S.cal = new Date(); S.calSel = today(); renderCal(); };
  $('#calGrid').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; S.calSel = b.dataset.d; const d = parseD(S.calSel); if (d.getMonth() !== m) { S.cal = new Date(d.getFullYear(), d.getMonth(), 1); renderCal(d < first ? 'l' : 'r'); } else renderCal(); };
  $('#dayList').onclick = e => { const b = e.target.closest('[data-id]'); if (b) showDetail(b.dataset.id); };
  // swipe months
  let sx = null; const g = $('#calGrid');
  g.addEventListener('pointerdown', e => { sx = e.clientX; }); g.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 60) ((dx < 0) !== (document.dir === 'rtl') ? $('#cNext') : $('#cPrev')).click(); });
  const hw = $('#heatWrap'); if (hw) hw.scrollLeft = hw.scrollWidth;
}
function heatStrip() {
  const end = new Date(); const counts = {}; S.acts.forEach(a => counts[a.date] = (counts[a.date] || 0) + 1);
  const start = new Date(end); start.setDate(end.getDate() - 7 * 52 - ((end.getDay() - 1 + 7) % 7));
  let cells = '', months = '', c = 0, lastM = -1, col = 0;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const n = counts[ymd(d)] || 0; cells += `<i style="--h:${[0, 30, 52, 72, 90][Math.min(4, n)]};--c:${col}" title="${esc(fmtD(ymd(d)))}: ${n}"></i>`; c++;
    if (c % 7 === 1) { if (d.getMonth() !== lastM) { months += `<span style="width:${14}px;overflow:visible;white-space:nowrap">${esc(monShort(d))}</span>`; lastM = d.getMonth(); } else months += `<span style="width:14px"></span>`; col++; }
  }
  return `<div class="heatwrap" id="heatWrap" dir="ltr"><div class="hmonths">${months}</div><div class="heat in" id="heat">${cells}</div></div><div class="legend">${t('less')} ${[0, 30, 52, 72, 90].map(h => `<i style="--h:${h}"></i>`).join('')} ${t('moreW')}</div>`;
}

/* ================= PROGRESS view ================= */
function renderProg() {
  const pr = progress(), pct = pr.overall == null ? 0 : Math.round(pr.overall * 100);
  $('#vProg').innerHTML = `<div id="progBody">
    <section class="sec" style="margin-top:8px"><div class="card overall">
      <div class="ringbox">${ring(120, 11, pr.overall ?? 0)}<b><span><span data-k="progPct">0</span>%</span></b></div>
      <div><h2 style="font-size:22px">${t('overall')}</h2><p style="margin:4px 0 12px;color:var(--mute);font-size:14px">${esc(t('progSub', { a: fmtD(pr.range[0]), b: fmtD(pr.range[1]) }))}</p>
      <button class="btn soft" id="pEdit">${icon('target')}${t('editTargets')}</button></div>
    </div></section>
    <section class="sec"><div class="rings stagger" id="rings">${KEYS.map((k, i) => { const x = pr.per[k]; return `<button class="rcard ${x.tg && x.n >= x.tg ? 'complete' : ''}" data-k="${k}" style="${kc(k)};--rc:var(--c-${k});--i:${i}"><div class="ringbox">${ring(62, 6, x.p)}${icon(k)}</div><div><b>${esc(kS(k))}</b><span class="num">${x.n}<small> / ${x.tg || '—'}</small></span></div></button>`; }).join('')}</div>
    <p class="hint" style="margin-top:14px">${esc(t('targetsHint'))}</p></section></div>`;
  countUp($('[data-k=progPct]'), pct);
  fillRings($('#progBody'));
  $('#pEdit').onclick = targetsSheet;
  $('#rings').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { S.filter = b.dataset.k; go('log'); } };
}
function targetsSheet() {
  const tg = { ...S.targets };
  const sh = openSheet({ title: t('editTargets'), html: `
    <p class="note">${icon('info')}<span>${esc(t('targetsHint'))}</span></p>
    <div class="f"><label for="ys">${icon('calendar')}${t('yearStart')}</label><input class="inp" id="ys" type="date" value="${esc(S.yearStart || resYear()[0])}"></div>
    <div>${KEYS.map(k => `<div class="trow" style="${kc(k)}"><i>${icon(k)}</i><b>${esc(kS(k))}</b><div class="stepper" data-k="${k}"><button data-d="-1" aria-label="−">−</button><output>${tg[k] || 0}</output><button data-d="1" aria-label="+">+</button></div></div>`).join('')}</div>
    <button class="btn primary block" id="tSave" style="margin-top:20px">${icon('check')}${t('save')}</button>` });
  sh.body.onclick = e => {
    const b = e.target.closest('[data-d]'); if (!b) return; const st = b.closest('.stepper'), k = st.dataset.k;
    tg[k] = Math.max(0, Math.min(99, (+tg[k] || 0) + +b.dataset.d)); const o = st.querySelector('output'); o.textContent = tg[k];
    if (!reduced()) o.animate([{ transform: `translateY(${b.dataset.d > 0 ? 8 : -8}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,.7,.4,1.4)' });
  };
  sh.body.querySelector('#tSave').onclick = async () => {
    S.targets = tg; S.yearStart = sh.body.querySelector('#ys').value || null;
    await db.kvSet('targets', tg); await db.kvSet('yearStart', S.yearStart);
    sh.close(true); renderProg(); renderLog(); toast(t('targetsSaved'));
  };
}

/* ================= MORE view ================= */
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (S.view === 'more') renderMore(); });
function skinCard(k) {
  return `<button class="skincard" data-skin="${k}" data-pick="${k}" aria-pressed="${S.skin === k}"><div class="mini"><div class="mh">${icon('log')}${esc(t('app'))}</div>${['attendance', 'poster', 'clinical_note'].map(c => `<div class="ml" style="${kc(c)}"><i></i><s></s></div>`).join('')}</div><div class="cap"><b>${esc(t('sk_' + k))}</b><span>${esc(t('sk_' + k + '_d'))}</span></div><span class="tick">${icon('check')}</span></button>`;
}
function renderMore() {
  const p = S.profile || {}, chev = icon(document.dir === 'rtl' ? 'chevL' : 'chevR');
  $('#vMore').innerHTML = `
    <section class="sec" style="margin-top:8px"><div class="group"><button class="rowbtn" id="mProfile"><span class="ii" style="width:48px;height:48px;border-radius:15px;font:var(--display-wt) 18px var(--f-display)">${esc((p.full_name || 'R').trim().split(/\s+/).filter(w => !/^(dr|د)\.?$/i.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'R')}</span><span class="tt"><b>${esc(p.full_name || t('profile'))}</b><span>${esc([p.training_center, p.hospital, p.residency_year].filter(Boolean).join(' · ') || t('completeProfile'))}</span></span>${chev}</button></div></section>
    <section class="sec"><div class="sec-h"><h2>${t('appearance')}</h2></div>
      <div class="f"><div class="lab">${icon('palette')}${t('skin')}</div><div class="skins" id="skins">${['ledger', 'glass', 'swiss'].map(skinCard).join('')}</div></div>
      ${S.skin !== 'glass' ? `<div class="f"><div class="lab">${icon('sun')}${t('mode')}</div><div class="seg three" id="modes">${[['auto', 'auto'], ['light', 'sun'], ['dark', 'moon']].map(([m, ic]) => `<button data-m="${m}" aria-pressed="${S.mode === m}">${icon(ic)}${t('m_' + m)}</button>`).join('')}</div></div>` : ''}
      <div class="f"><div class="lab">${icon('globe')}${t('language')}</div><div class="seg" id="langs"><button data-l="en" aria-pressed="${getLang() === 'en'}">English</button><button data-l="ar" aria-pressed="${getLang() === 'ar'}">العربية</button></div></div>
    <div class="group" style="margin-top:6px"><div class="rowbtn" style="cursor:default"><span class="ii">${icon('cloud')}</span><span class="tt"><b>${t('jbBtnRow')}</b><span>${esc(t('jbBtnRowD'))}</span></span><button class="switch" id="swJobs" role="switch" aria-checked="${Jobs.buttonOn()}" aria-label="${esc(t('jbBtnRow'))}"></button></div></div>
    </section>
    <section class="sec"><div class="sec-h"><h2>${t('funT')}</h2></div><div class="group">
      <div class="rowbtn" style="cursor:default"><span class="ii">${icon('sparkCat')}</span><span class="tt"><b>${t('cats')}</b><span>${esc(t('catsD'))}</span></span><button class="switch" id="swCats" role="switch" aria-checked="${S.cats}" aria-label="${esc(t('cats'))}"></button></div>
      ${S.cats ? `<div class="rowbtn" style="cursor:default"><span class="ii">${icon('sound')}</span><span class="tt"><b>${t('catSound')}</b></span><button class="switch" id="swSound" role="switch" aria-checked="${S.catSound}" aria-label="${esc(t('catSound'))}"></button></div>
      <div class="rowbtn catn" style="cursor:default;flex-wrap:wrap;row-gap:10px"><span class="ii">${icon('paw')}</span><span class="tt"><b>${t('catCount')}</b><span>${esc(t('catCountD', { n: CAT_MAX }))}</span></span><div class="seg" id="catN" style="grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,1.7fr);gap:6px;flex:1 0 100%">${[1, 2, 3].map(n => `<button data-n="${n}" aria-pressed="${S.catCount === n && !S.catCustom}" style="min-height:42px">${n}</button>`).join('')}<button data-n="c" aria-pressed="${S.catCount > 3 || !!S.catCustom}" style="min-height:42px">${t('catCustom')}</button></div>
        ${S.catCount > 3 || S.catCustom ? `<div class="stepper" id="catStep" style="flex:1 0 100%;justify-content:space-between"><span style="font-size:13.5px;color:var(--ink-2,inherit)">${esc(t('catHow'))}</span><span style="display:flex;align-items:center;gap:6px"><button data-d="-1" aria-label="−">−</button><output aria-live="polite">${S.catCount}</output><button data-d="1" aria-label="+">+</button></span></div>` : ''}
        <div class="rowbtn" id="catFb" style="cursor:default;flex:1 0 100%;padding-inline:0"${S.catCount === CAT_MAX ? '' : ' hidden'}><span class="ii">⚽</span><span class="tt"><b>${t('catFootball')}</b><span>${esc(t('catFootballD'))}</span></span><button class="btn" id="fbNow" style="min-height:36px;padding:0 12px;margin-inline-end:8px">⚽ ${esc(t('catPlayNow'))}</button><button class="switch" id="swFb" role="switch" aria-checked="${S.catFootball}" aria-label="${esc(t('catFootball'))}"></button></div></div>` : ''}
    </div></section>
    <section class="sec"><div class="sec-h"><h2>${t('cloudT')}</h2></div><div class="group" id="cloudGrp">${cloudRows()}</div></section>
    <section class="sec"><div class="sec-h"><h2>${t('dataT')}</h2></div><div class="group">
      <button class="rowbtn" id="mReport"><span class="ii">${icon('report')}</span><span class="tt"><b>${t('pdfReport')}</b></span>${chev}</button>
      <button class="rowbtn" id="mOut"><span class="ii">${icon('download')}</span><span class="tt"><b>${t('exportB')}</b><span>${esc(t('backupHint'))}</span></span>${chev}</button>
      <button class="rowbtn" id="mIn"><span class="ii">${icon('upload')}</span><span class="tt"><b>${t('importB')}</b></span>${chev}</button>
      ${installEvt ? `<button class="rowbtn" id="mInstall"><span class="ii">${icon('install')}</span><span class="tt"><b>${t('install')}</b><span>${t('installB')}</span></span>${chev}</button>` : ''}
      <div class="rowbtn" style="cursor:default"><span class="ii">${icon('backup')}</span><span class="tt"><b>${t('storage')}</b><span id="stInfo">…</span></span></div>
    </div></section>
    <section class="sec"><div class="sec-h"><h2>${t('aboutT')}</h2></div><div class="group">
      <div class="rowbtn" style="cursor:default"><span class="ii">${icon('shield')}</span><span class="tt"><span style="font-size:13.5px;color:var(--ink)">${esc(t('privacy'))}</span></span></div>
      <button class="rowbtn" id="mUpd"><span class="ii"${UPD.waiting ? ' style="background:var(--accent);color:var(--accent-ink)"' : ''}>${icon('install')}</span><span class="tt"><b>${UPD.waiting ? t('updNow') : t('updCheck')}</b><span>${esc(t('appVersion', { v: APP_VERSION }))}${UPD.waiting ? ' · ' + esc(t('updAvail')) : ''}</span></span>${chev}</button>
      <a class="rowbtn" href="v1/" style="color:inherit;text-decoration:none"><span class="ii">${icon('log')}</span><span class="tt"><b>${t('design1')}</b></span>${chev}</a>
      <button class="rowbtn danger" id="mWipe"><span class="ii">${icon('trash')}</span><span class="tt"><b>${t('erase')}</b></span></button>
    </div></section>
    <p class="foot">${esc(t('rights', { y: new Date().getFullYear() }))}</p>`;
  stagger($('#skins'));
  $('#mProfile').onclick = () => profileSheet(false);
  $('#skins').onclick = e => { const b = e.target.closest('[data-pick]'); if (b && b.dataset.pick !== S.skin) setSkin(b.dataset.pick, e); };
  $('#modes')?.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b && b.dataset.m !== S.mode) setMode(b.dataset.m, e); });
  $('#langs').onclick = e => { const b = e.target.closest('[data-l]'); if (b && b.dataset.l !== getLang()) setLanguage(b.dataset.l); };
  const applyCats = () => { ls.set('cats', S.cats ? '1' : '0'); ls.set('catSound', S.catSound ? '1' : '0'); ls.set('catCount', S.catCount); ls.set('catFootball', S.catFootball ? '1' : '0'); Cats.set({ on: S.cats, sound: S.catSound, count: S.catCount, football: S.catFootball }); const fb = $('#catFb'); if (fb) fb.hidden = S.catCount !== CAT_MAX; };
  $('#fbNow')?.addEventListener('click', () => { const r = Cats.playNow(); if (r === 'few') toast(t('catPlayFew'), 'info'); });
  $('#swJobs')?.addEventListener('click', () => { const on = !Jobs.buttonOn(); Jobs.setButton(on); $('#swJobs').setAttribute('aria-checked', on); });
  $('#swFb')?.addEventListener('click', () => { S.catFootball = !S.catFootball; $('#swFb').setAttribute('aria-checked', S.catFootball); applyCats(); });
  $('#swCats').onclick = () => { S.cats = !S.cats; applyCats(); renderMore(); if (S.cats && S.catSound) Cats.sample(); };
  $('#swSound')?.addEventListener('click', () => { S.catSound = !S.catSound; applyCats(); $('#swSound').setAttribute('aria-checked', S.catSound); if (S.catSound) Cats.sample(); });
  $('#catN')?.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (!b) return;
    if (b.dataset.n === 'c') { S.catCustom = true; if (S.catCount <= 3) S.catCount = 4; }
    else { S.catCustom = false; S.catCount = +b.dataset.n; }
    applyCats(); renderMore();
  });
  $('#catStep')?.addEventListener('click', e => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    const n = Math.max(1, Math.min(CAT_MAX, S.catCount + +b.dataset.d)); if (n === S.catCount) return;
    S.catCount = n; $('#catStep output').textContent = n; applyCats();
    $$('#catN button').forEach(x => x.setAttribute('aria-pressed', x.dataset.n === 'c'));
  });
  bindCloud();
  $('#mUpd').onclick = e => checkForUpdates(e.currentTarget);
  $('#mReport').onclick = exportSheet; $('#mOut').onclick = exportBackup; $('#mIn').onclick = importBackup; $('#mWipe').onclick = wipe;
  $('#mInstall')?.addEventListener('click', async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; renderMore(); });
  (async () => { try { const e = await navigator.storage?.estimate?.(), ps = await navigator.storage?.persisted?.(); $('#stInfo').textContent = t('storageInfo', { a: S.acts.length, b: S.files.size, c: e ? kb(e.usage || 0) : '?' }) + (ps ? t('persisted') : ''); } catch { $('#stInfo').textContent = t('storageInfo', { a: S.acts.length, b: S.files.size, c: '?' }); } })();
}

/* ================= profile ================= */
function profileSheet(required) {
  const p = { full_name: Sync.user()?.name || '', hospital: '', residency_year: '', training_center: '', current_ward: '', email: Sync.user()?.email || '', ...(S.profile || {}) };
  let other = !!p.training_center && !CENTERS.includes(p.training_center), center = other ? '' : p.training_center;
  const sh = openSheet({ title: required ? t('welcome') : t('profile'), html: `
    ${required ? `<p class="note">${icon('shield')}<span>${esc(t('welcomeB'))}</span></p>` : ''}
    <div class="f"><div class="lab">${t('center')}</div><div class="seg" id="pC">${CENTERS.map(c => `<button data-c="${c}" aria-pressed="${c === 'Other' ? other : (!other && p.training_center === c)}">${c === 'Other' ? t('centerOther') : t('c_' + c)}</button>`).join('')}</div>
      <input class="inp ${other ? '' : 'hide'}" id="pCo" style="margin-top:8px" placeholder="${esc(t('centerPh'))}" value="${esc(other ? p.training_center : '')}"></div>
    <div class="f"><label for="pN">${t('fullName')}</label><input class="inp" id="pN" value="${esc(p.full_name)}" autocomplete="name"></div>
    <div class="f"><label for="pH">${t('hospital')}</label><input class="inp" id="pH" value="${esc(p.hospital)}"></div>
    <div class="f"><label for="pW">${t('ward')}</label><input class="inp" id="pW" value="${esc(p.current_ward)}" placeholder="${esc(t('wardPh'))}"></div>
    <div class="row"><div class="f"><label for="pY">${t('resYear')}</label><input class="inp" id="pY" value="${esc(p.residency_year)}" placeholder="${esc(t('resYearPh'))}"></div>
    <div class="f"><label for="pE">${t('email')} <span class="opt">(${t('optional')})</span></label><input class="inp" id="pE" type="email" value="${esc(p.email)}" autocomplete="email"></div></div>
    <button class="btn primary block" id="pSave">${icon('check')}${t('saveProfile')}</button>`, onClose: required ? () => !!S.profile?.training_center : null });
  const b = sh.body;
  b.querySelector('#pC').onclick = e => {
    const x = e.target.closest('[data-c]'); if (!x) return; other = x.dataset.c === 'Other'; center = other ? '' : x.dataset.c;
    $$('#pC button', b).forEach(y => y.setAttribute('aria-pressed', y === x)); b.querySelector('#pCo').classList.toggle('hide', !other); if (other) b.querySelector('#pCo').focus();
  };
  b.querySelector('#pSave').onclick = async () => {
    const tc = other ? b.querySelector('#pCo').value.trim() : center;
    if (!tc) { const s = b.querySelector('#pC'); s.style.animation = 'shake .4s'; setTimeout(() => s.style.animation = '', 420); return toast(t('chooseCenter'), 'info'); }
    S.profile = { training_center: tc, full_name: b.querySelector('#pN').value.trim(), hospital: b.querySelector('#pH').value.trim(), current_ward: b.querySelector('#pW').value.trim(), residency_year: b.querySelector('#pY').value.trim(), email: b.querySelector('#pE').value.trim() };
    await db.kvSet('profile', S.profile); sh.close(true); renderAll(); toast(t('profileSaved'));
  };
}

/* ================= saving files ================= */
async function saveBlob(blob, name) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); return true;
}
async function shareBlob(blob, name) {
  const f = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return true; } }
  return false;
}
const blobToDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });

/* ================= PDF report sheet ================= */
function ranges() {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), ry = resYear();
  return {
    month: [ymd(new Date(y, m, 1)), ymd(new Date(y, m + 1, 0)), monthTitle(new Date(y, m, 1))],
    last: [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0)), monthTitle(new Date(y, m - 1, 1))],
    quarter: [ymd(new Date(y, m - 2, 1)), ymd(new Date(y, m + 1, 0)), t('p_quarter')],
    year: [ry[0], ry[1], t('p_year')],
    all: [S.acts.length ? S.acts[S.acts.length - 1].date : today(), S.acts.length ? S.acts[0].date : today(), t('p_all')]
  };
}
const EN_LABEL = { month: null, last: null, quarter: 'Last 3 months', year: 'Residency year', all: 'Entire record' };
async function exportSheet() {
  const R = ranges(); let pr = 'month'; const sig = { res: null, sup: null };
  const sh = openSheet({ title: t('reportT'), html: `
    <div class="f"><div class="lab">${icon('calendar')}${t('period')}</div><div class="chips" id="xP" style="flex-wrap:wrap;padding-top:0">${Object.keys(R).map(k => `<button class="chip" data-p="${k}" aria-pressed="${k === pr}">${esc(t('p_' + k))}</button>`).join('')}<button class="chip" data-p="custom" aria-pressed="false">${t('p_custom')}</button></div>
      <div class="row"><div><label class="hint" for="xF">${t('from')}</label><input class="inp" type="date" id="xF" value="${R.month[0]}"></div><div><label class="hint" for="xT">${t('to')}</label><input class="inp" type="date" id="xT" value="${R.month[1]}"></div></div></div>
    <div class="f"><div class="lab">${t('categories')}</div><div class="chips" id="xK" style="flex-wrap:wrap;padding-top:0">${KEYS.map(k => `<button class="chip" data-k="${k}" aria-pressed="true" style="${kc(k)}"><i class="dot"></i>${esc(kS(k))}</button>`).join('')}</div></div>
    <div class="f"><label for="xS">${icon('user')}${t('supForReport')} <span class="opt">(${t('supForReportH')})</span></label><input class="inp" id="xS" placeholder="${esc(t('supNamePh'))}"></div>
    <div class="f">${[['xR', 'incRefl'], ['xE', 'incAnnex'], ['xD', 'incDecl']].map(([id, k]) => `<label class="check" style="display:flex;gap:10px;align-items:center;min-height:44px;font-size:15px"><input type="checkbox" id="${id}" checked style="width:20px;height:20px;accent-color:var(--accent)">${t(k)}</label>`).join('')}</div>
    <div class="f" id="xSigs"><div class="lab">${icon('sign')}${t('signReport')} <span class="opt">(${t('optional')})</span></div><div class="sigs"><button class="sigslot" data-s="res">${icon('sign')}<span>${t('resSign')}</span><small>${t('tapToSign')}</small></button><button class="sigslot" data-s="sup">${icon('sign')}<span>${t('supSign')}</span><small>${t('tapToSign')}</small></button></div></div>
    <p class="hint" id="xCount" style="margin:-4px 0 14px"></p>
    <div class="row"><button class="btn primary" id="xGo">${icon('download')}${t('download')}</button>${navigator.share ? `<button class="btn" id="xShare">${icon('share')}${t('share')}</button>` : ''}</div>` });
  const b = sh.body, F = b.querySelector('#xF'), T = b.querySelector('#xT');
  db.kvGet('supervisor').then(v => { if (v) b.querySelector('#xS').value = v; });
  db.kvGet('resSig').then(v => { if (v) { sig.res = v; paintSig('res'); } });
  const ks = () => $$('#xK [data-k][aria-pressed=true]', b).map(c => c.dataset.k);
  const sel = () => S.acts.filter(a => a.date >= F.value && a.date <= T.value && ks().includes(a.kind)).sort((a, c) => a.date.localeCompare(c.date) || a.created - c.created);
  const count = () => { const n = sel().length; const el = b.querySelector('#xCount'); el.textContent = n === 1 ? t('willInclude1') : t('willInclude', { n }); };
  const paintSig = k => { const el = b.querySelector(`[data-s="${k}"]`); el.classList.toggle('done', !!sig[k]); el.innerHTML = sig[k] ? `<img src="${sig[k]}" alt=""><span>${icon('check', 'draw-in')}</span>` : `${icon('sign')}<span>${t(k === 'res' ? 'resSign' : 'supSign')}</span><small>${t('tapToSign')}</small>`; };
  b.querySelector('#xP').onclick = e => { const x = e.target.closest('[data-p]'); if (!x) return; pr = x.dataset.p; $$('#xP .chip', b).forEach(c => c.setAttribute('aria-pressed', c === x)); if (R[pr]) { F.value = R[pr][0]; T.value = R[pr][1]; } else F.focus(); count(); };
  b.querySelector('#xK').onclick = e => { const x = e.target.closest('[data-k]'); if (!x) return; x.setAttribute('aria-pressed', x.getAttribute('aria-pressed') !== 'true'); count(); };
  b.onchange = e => { if (e.target === F || e.target === T) { pr = 'custom'; $$('#xP .chip', b).forEach(c => c.setAttribute('aria-pressed', c.dataset.p === 'custom')); } count(); };
  b.querySelector('#xD').addEventListener('change', e => b.querySelector('#xSigs').classList.toggle('hide', !e.target.checked));
  b.querySelector('.sigs').onclick = async e => {
    const x = e.target.closest('[data-s]'); if (!x) return; const k = x.dataset.s;
    const res = await signaturePad({ title: t(k === 'res' ? 'resSign' : 'supSign'), askName: false, name: k === 'res' ? (S.profile?.full_name || '') : b.querySelector('#xS').value });
    if (res) { sig[k] = res.img; if (k === 'res') db.kvSet('resSig', res.img); paintSig(k); }
  };
  count();
  const run = async share => {
    const items = sel(); if (!items.length) return toast(t('noneInPeriod'), 'info');
    if (F.value > T.value) return toast(t('fromBeforeTo'), 'info');
    const btns = $$('#xGo,#xShare', b); btns.forEach(x => x.disabled = true);
    const sup = b.querySelector('#xS').value.trim(); db.kvSet('supervisor', sup);
    const jb = Jobs.start(t('jbPdf'), { show: true, back: false, steps: [t('jbPdfS1'), t('jbPdfS2'), t('jbPdfS3')], step: 0, text: t('jbPdfD1') });
    try {
      const enLabel = pr === 'month' || pr === 'last' ? new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(parseD(F.value)) : EN_LABEL[pr];
      const blob = await buildPDF({ items, from: F.value, to: T.value, label: enLabel, supervisor: sup, annex: b.querySelector('#xE').checked, declaration: b.querySelector('#xD').checked, reflections: b.querySelector('#xR').checked, sigResident: b.querySelector('#xD').checked ? sig.res : null, sigSupervisor: b.querySelector('#xD').checked ? sig.sup : null },
        { profile: S.profile, fileMeta: S.files, kinds: KINDS, targets: S.targets, slotLabel: (a, id) => slotLabelOf(a, id, 'en'),
          progress: (stage, f, i, n) => { if (stage === 'build') { if (jb.stage !== 1) { jb.stage = 1; jb.step(1); } jb.set(n ? t('jbPdfEv', { i, n }) : t('jbPdfD2'), f); } } });
      jb.step(2, t('jbPdfD3')); jb.set(t('jbPdfD3'), 1);
      const nm = `Residency-Activity-Report_${(S.profile?.full_name || 'resident').replace(/[^\p{L}\p{N}]+/gu, '-')}_${F.value}_to_${T.value}.pdf`;
      if (share ? await shareBlob(blob, nm) : await saveBlob(blob, nm)) toast(share ? t('readyShare') : t('downloaded'), share ? 'share' : 'download'); else await saveBlob(blob, nm);
    } catch (e) { console.error(e); toast(e.message === 'engine' ? t('pdfEngine') : t('pdfFail'), 'info'); }
    jb.done(); btns.forEach(x => x.disabled = false);
  };
  b.querySelector('#xGo').onclick = () => run(false);
  b.querySelector('#xShare')?.addEventListener('click', () => run(true));
}

/* ================= backup ================= */
async function exportBackup() {
  await Jobs.wrap(t('jbBackup'), async j => {
    const recs = [...S.files.values()], files = [];
    for (const [i, r] of recs.entries()) { if (i % 10 === 0) { j.set(t('jbBackupD', { i: i + 1, n: recs.length }), i / Math.max(1, recs.length)); await sleep(0); } files.push({ ...r, handle: undefined, blob: undefined, thumb: r.thumb ? await blobToDataURL(r.thumb) : null }); }
    j.set(t('jbBackupW'), 1);
    const data = { app: 'residency-log', version: 2, exported: new Date().toISOString(), profile: S.profile, acts: S.acts, files, targets: S.targets, yearStart: S.yearStart, supervisor: await db.kvGet('supervisor') };
    await saveBlob(new Blob([JSON.stringify(data)], { type: 'application/json' }), `residency-log-backup-${today()}.json`);
  });
  toast(t('exported'), 'download');
}
async function importBackup() {
  const got = await pick('.json,application/json', false); if (!got.length) return;
  try {
    const d = await Jobs.wrap(t('jbReadBackup'), async j => { j.set(fmtBytes(got[0].file.size)); return JSON.parse(await got[0].file.text()); }); if (d.app !== 'residency-log') throw new Error('Not a Residency Log backup');
    if (!await ask(t('importT'), t('importB2', { n: d.acts.length }), t('importBtn'))) return;
    await Jobs.wrap(t('jbImport'), async j => {
      const n = d.files.length + d.acts.length; let k = 0;
      for (const f of d.files) { if (k++ % 10 === 0) j.set(t('jbImportD', { i: k, n }), k / n); if (f.thumb) f.thumb = await (await fetch(f.thumb)).blob(); f.handle = null; delete f.blob; await db.put('files', f); }
      for (const a of d.acts) { if (k++ % 10 === 0) j.set(t('jbImportD', { i: k, n }), k / n); await db.put('acts', a); }
    });
    if (d.profile && !S.profile) await db.kvSet('profile', d.profile);
    if (d.targets && !Object.keys(S.targets).length) await db.kvSet('targets', d.targets);
    if (d.yearStart && !S.yearStart) await db.kvSet('yearStart', d.yearStart);
    if (d.supervisor) await db.kvSet('supervisor', d.supervisor);
    urlCache.clear(); await load(); renderAll(); toast(t('imported', { n: d.acts.length }), 'upload');
  } catch (e) { toast(t('importFail', { x: e.message }), 'info'); }
}
async function wipe() {
  if (!await ask(t('eraseT'), t('eraseB'), t('eraseBtn'), true)) return;
  for (const st of ['acts', 'files', 'kv']) await db.clear(st);
  urlCache.clear(); session.clear(); await load(); renderAll(); go('log'); profileSheet(true);
}


/* ================= app updates ================= */
const UPD = { reg: null, waiting: null, reloading: false };
/* ================= sign-in gate: nothing opens until you're signed in and approved ================= */
function gate(mode = 'in', email = '') {
  return new Promise(resolve => {
    document.body.classList.add('gated');
    let g = $('#gate'); if (!g) { g = document.createElement('div'); g.id = 'gate'; g.className = 'gate'; document.body.append(g); }
    const done = () => { g.classList.add('out'); setTimeout(() => { g.remove(); document.body.classList.remove('gated'); }, 420); resolve(Sync.user()); };
    const after = u => { gate._jb?.done(); gate._jb = null; if (u.status === 'approved') done(); else show('pending'); };
    const langBtn = `<button class="ib glang" id="gLang" aria-label="${esc(getLang() === 'ar' ? 'English' : 'العربية')}">${icon('globe')}<b>${getLang() === 'ar' ? 'EN' : 'ع'}</b></button>`;
    const brand = `<div class="gbrand"><span class="mark"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="M12 7v6M9 10h6"/></svg></span><div><h1>Residency Log</h1><p>${esc(t('gateTag'))}</p></div></div>`;
    const field = (id, ic, label, type, extra = '') => `<div class="f"><label for="${id}">${icon(ic)}${label}</label><input class="inp" id="${id}" type="${type}" dir="${id === 'gN' || id === 'gE' ? 'auto' : 'ltr'}" ${extra}></div>`;
    const err = `<p class="err" id="gErr" role="alert"></p>`;
    function show(m, opts = {}) {
      gate._jb?.done(); gate._jb = null;
      mode = m;
      const u = Sync.user();
      const views = {
        in: `<h2>${t('signIn')}</h2><p class="hint">${esc(t('gateInD'))}</p><form id="gF" novalidate>
            ${field('gE', 'user', t('username'), 'text', `required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(email)}"`)}
            ${field('gP', 'lock', t('password'), 'password', 'required autocomplete="current-password"')}
            ${err}<button class="btn primary block" type="submit">${icon('cloud')}${t('signIn')}</button></form>
            <div class="glinks"><button class="linkbtn" data-go="forgot">${t('forgot')}</button><button class="linkbtn" data-go="up">${t('noAccount')}</button></div>`,
        up: `<h2>${t('createAcc')}</h2><p class="hint">${esc(t('createAccD'))}</p><form id="gF" novalidate>
            ${field('gN', 'user', t('fullName'), 'text', 'required autocomplete="name"')}
            ${field('gE', 'user', t('username'), 'text', `required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(email)}"`)}<small class="hint">${esc(t('usernameRule'))}</small>
            ${field('gP', 'lock', t('password'), 'password', 'required minlength="8" autocomplete="new-password"')}<small class="hint">${esc(t('passRule'))}</small>
            <details class="f gowner"><summary class="hint">${esc(t('ownerQ'))}</summary><input class="inp" id="gC" autocomplete="off" dir="ltr" placeholder="${esc(t('setupCode'))}" style="margin-top:8px;text-transform:uppercase"><small class="hint">${esc(t('setupCodeD'))}</small></details>
            ${err}<button class="btn primary block" type="submit">${icon('check')}${t('createAcc')}</button></form>
            <div class="glinks"><button class="linkbtn" data-go="in">${t('haveAccount')}</button></div>`,
        forgot: `<h2>${t('forgotT')}</h2><p class="hint">${esc(t('forgotD'))}</p><form id="gF" novalidate>
            ${field('gE', 'user', t('username'), 'text', `required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(email)}"`)}
            ${opts.trusted ? field('gP', 'lock', t('newPass'), 'password', 'required minlength="8" autocomplete="new-password"') + `<small class="hint">${esc(t('passRule'))}</small>` + field('gP2', 'lock', t('confirmPass'), 'password', 'required minlength="8" autocomplete="new-password"') : ''}
            ${err}<button class="btn primary block" type="submit">${icon(opts.trusted ? 'check' : 'lock')}${opts.trusted ? t('setNewPass') : t('continue')}</button></form>
            <div class="glinks"><button class="linkbtn" data-go="in">${t('backToSignIn')}</button></div>`,
        pending: `<div class="gwait">${icon('shield')}</div><h2>${t('pendingT')}</h2><p class="hint">${esc(t('pendingGate', { x: u?.name || '' }))}</p>
            ${err}<button class="btn primary block" id="gCheck">${icon('check')}${t('checkAgain')}</button>
            ${Sync.pushSupported() ? `<button class="btn block" id="gPush" style="margin-top:10px">${icon('bell')}${t('notifyMe')}</button>` : ''}
            <div class="glinks"><button class="linkbtn" id="gOut">${t('signOut')}</button></div>`
      };
      g.innerHTML = `<div class="gcard" role="dialog" aria-modal="true" aria-labelledby="gH">${langBtn}${brand}<div class="gbody">${views[m]}</div><p class="foot">${esc(t('rights', { y: new Date().getFullYear() }))}</p></div>`;
      g.querySelector('.gbody h2').id = 'gH';
      g.querySelector('#gLang').onclick = () => { const l = getLang() === 'ar' ? 'en' : 'ar'; setLang(l); ls.set('lang', l); db.kvSet('lang', l); applyLook(); show(mode, opts); };
      g.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { email = g.querySelector('#gE')?.value.trim() || email; show(b.dataset.go); });
      const F = g.querySelector('#gF'), E = g.querySelector('#gErr');
      const busy = (on, b) => { if (b) b.disabled = on; gate._jb?.done(); gate._jb = on ? Jobs.start(t(mode === 'up' ? 'jbSignUp' : 'jbSignIn'), { show: true, after: 350, back: false, text: t('jbSignD') }) : null; };
      if (F) F.onsubmit = async e => {
        e.preventDefault(); E.textContent = ''; const b = F.querySelector('[type=submit]'); busy(true, b);
        email = g.querySelector('#gE').value.trim(); const pw = g.querySelector('#gP')?.value || '';
        try {
          email = email.replace(/^@/, '');
          if (!/^[\p{L}\p{N}._-]{3,24}$/u.test(email)) throw new Error(t('badUsername'));
          if (mode === 'in') after(await Sync.signIn({ username: email, password: pw }));
          else if (mode === 'up') { const n = g.querySelector('#gN').value.trim(); if (!n) throw new Error(t('needName')); after(await Sync.register({ username: email, password: pw, name: n, setupCode: g.querySelector('#gC')?.value.trim().toUpperCase() })); }
          else if (!opts.trusted) { await Sync.forgotCheck(email); show('forgot', { trusted: true }); }
          else { if (pw !== g.querySelector('#gP2').value) throw new Error(t('passMismatch')); after(await Sync.forgotReset(email, pw)); toast(t('passReset'), 'lock'); }
        } catch (er) { E.textContent = er.code === 'offline' ? t('gateOffline') : (er.message || t('syncErr')); g.querySelector('.gcard').classList.remove('shake'); void g.offsetWidth; g.querySelector('.gcard').classList.add('shake'); busy(false, b); }
      };
      if (m === 'pending') {
        const check = async quiet => { try { const u2 = await Sync.refreshMe(); if (u2.status === 'approved') done(); else if (!quiet) { E.textContent = t('stillPending'); } } catch (er) { if (!quiet) E.textContent = er.code === 'offline' ? t('gateOffline') : er.message; } };
        g.querySelector('#gCheck').onclick = () => check(false);
        g.querySelector('#gPush')?.addEventListener('click', async ev => { try { await Sync.enablePush(); ev.currentTarget.innerHTML = icon('check') + esc(t('notifyOn')); ev.currentTarget.disabled = true; } catch (er) { E.textContent = er.message; } });
        g.querySelector('#gOut').onclick = async () => { await Sync.signOut(); show('in'); };
        clearInterval(gate._poll); gate._poll = setInterval(() => { if (mode === 'pending' && !document.hidden) check(true); else if (mode !== 'pending') clearInterval(gate._poll); }, 20000);
      }
      setTimeout(() => g.querySelector('input:not([value]), input[value=""]')?.focus({ preventScroll: true }), 120);
    }
    show(Sync.user() ? 'pending' : mode);
  });
}

/* ================= cloud image storage (2 GB) ================= */
const gb = n => n >= 1e9 ? (n / 1024 ** 3).toFixed(2) + ' GB' : Math.round(n / 1024 ** 2) + ' MB';
function storeLine() {
  const st = Sync.storageInfo(); if (!st.checked) return t('cloudImgsD');
  return st.full ? t('storeFullShort', { u: gb(st.used), q: gb(st.quota) }) : t('storeUsed', { u: gb(st.used), q: gb(st.quota) });
}
let warnedFull = false;
function onStorage(st) {
  const el = $('#cStoreLine'); if (el) el.textContent = storeLine();
  if ($('#stMeter')) paintStore();
  if (st.full && !warnedFull) { warnedFull = true; Sync.waitingUploads().then(n => { if (n) toast(t(Sync.user()?.role === 'owner' ? 'storeFullOwner' : 'storeFullUser'), 'cloud'); }); }
  if (!st.full) warnedFull = false;
}
async function paintStore() {
  const sh = { querySelector: q => $(q) }; if (!$('#stMeter')) return;
  const st = Sync.storageInfo(), pct = st.quota ? Math.min(100, st.used / st.quota * 100) : 0, n = await Sync.waitingUploads();
  sh.querySelector('#stMeter').innerHTML = `<div class="stbar${st.full ? ' full' : ''}"><i style="width:${pct.toFixed(1)}%"></i></div>
    <p class="stnum"><b>${esc(gb(st.used))}</b> / ${esc(gb(st.quota || 2 * 1024 ** 3))}${st.full ? ` · <span class="stfull">${esc(t('storeFull'))}</span>` : ''}</p>
    <p class="hint">${esc(n ? t(st.full ? 'storeWaitFull' : 'storeWait', { n }) : t('storeAllUp'))}</p>`;
}
async function storageSheet() {
  const owner = Sync.user()?.role === 'owner';
  const sh = openSheet({ title: t('cloudImgs'), html: `<div id="stMeter"><p class="hint">${esc(t('loading'))}</p></div>
    <p class="hint" style="margin:12px 0">${esc(t('storeAbout'))}</p>
    ${owner ? `<div class="group"><button class="rowbtn" id="stBak"><span class="ii">${icon('download')}</span><span class="tt"><b>${esc(t('storeBackup'))}</b><span id="stBakD">${esc(t('storeBackupD'))}</span></span></button>
    <button class="rowbtn" id="stFree"><span class="ii">${icon('trash')}</span><span class="tt"><b>${esc(t('storeFree'))}</b><span>${esc(t('storeFreeD'))}</span></span></button></div>` : ''}` });
  try { await Sync.storage(); } catch (e) { sh.body.querySelector('#stMeter').innerHTML = `<p class="hint">${esc(e.message)}</p>`; return; }
  paintStore();
  if (!owner) return;
  const D = sh.body.querySelector('#stBakD');
  sh.body.querySelector('#stBak').onclick = async ev => {
    const b = ev.currentTarget; b.disabled = true;
    const jb = Jobs.start(t('storeBackup'), { show: true, steps: [t('jbZipS1'), t('jbZipS2'), t('jbZipS3')], text: t('jbWait') });
    try {
      const { items } = await Sync.cloudList(); if (!items.length) { toast(t('storeEmpty'), 'info'); return; }
      const PARTMAX = 300 * 1024 ** 2, parts = []; let cur = [], size = 0;
      for (const it of items) { if (cur.length && size + it.size > PARTMAX) { parts.push(cur); cur = []; size = 0; } cur.push(it); size += it.size; }
      if (cur.length) parts.push(cur);
      const stamp = new Date().toISOString().slice(0, 10), done = [];
      for (let p = 0; p < parts.length; p++) {
        const entries = [], used = new Set();
        for (let i = 0; i < parts[p].length; i++) {
          const it = parts[p][i]; D.textContent = t('storeBackingUp', { i: done.length + i + 1, n: items.length });
          let nm = `${(it.owner || 'member').replace(/[\\/:*?"<>|]/g, '_')}/${it.name.replace(/[\\/:*?"<>|]/g, '_')}`;
          if (/^image\//.test(it.type || '')) { nm = nm.replace(/\.(heic|heif|png|gif|bmp|tiff?)$/i, '.jpg'); if (!/\.(jpe?g|webp)$/i.test(nm)) nm += '.jpg'; }   // big files (PDFs…) keep their own names
          while (used.has(nm)) nm = nm.replace(/(\.[^.]+)$/, '-' + it.id.slice(0, 4) + '$1'); used.add(nm);
          jb.step(0); jb.title(t('storeBackup') + (parts.length > 1 ? ` (${p + 1}/${parts.length})` : ''));
          entries.push({ name: nm, blob: await Sync.cloudFile(it.id, (a, bb) => jb.bytes(a, bb || it.size, t('storeBackingUp', { i: done.length + i + 1, n: items.length }))), time: it.created });
        }
        jb.step(1, t('jbZipD'));
        const zip = await makeZip(entries, (a, bb) => jb.bytes(a, bb, t('jbZipD'))); jb.step(2, t('jbZipS3')); const nm = `Residency Log cloud images ${stamp}${parts.length > 1 ? ` (part ${p + 1} of ${parts.length})` : ''}.zip`;
        await saveBlob(zip, nm); done.push(...parts[p].map(x => x.id));
      }
      ls.set('cloudBackedUp', JSON.stringify({ at: Date.now(), ids: done }));
      D.textContent = t('storeBackedUp', { n: done.length }); toast(t('storeBackedUp', { n: done.length }), 'download');
    } catch (e) { D.textContent = e.message; toast(e.message, 'info'); } finally { jb.done(); b.disabled = false; }
  };
  sh.body.querySelector('#stFree').onclick = async () => {
    let bk; try { bk = JSON.parse(ls.get('cloudBackedUp') || 'null'); } catch {}
    if (!bk?.ids?.length) return toast(t('storeBackupFirst'), 'info');
    if (!await ask(t('storeFreeT'), t('storeFreeB', { n: bk.ids.length, d: new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(bk.at) }), t('storeFree'))) return;
    try { const r = await Sync.cloudFree(bk.ids); ls.set('cloudBackedUp', ''); toast(t('storeFreed', { n: r.freed, x: gb(r.quota - r.used) }), 'check'); paintStore(); } catch (e) { toast(e.message, 'info'); }
  };
}
// minimal ZIP (stored, no compression — JPEGs don't shrink further)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
async function makeZip(entries, onProgress) {
  const out = [], central = []; let off = 0; const te = new TextEncoder();
  const total = entries.reduce((a, e) => a + e.blob.size, 0) || 1; let doneB = 0;
  for (const e of entries) {
    const data = new Uint8Array(await e.blob.arrayBuffer()), name = te.encode(e.name);
    // checksum in 1 MB slices, giving the page a breath between them — no freeze on hundreds of MB
    let c = 0xFFFFFFFF;
    for (let s0 = 0; s0 < data.length; s0 += 1048576) { const e1 = Math.min(data.length, s0 + 1048576); for (let i = s0; i < e1; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8); doneB += e1 - s0; onProgress?.(doneB, total); await new Promise(r => setTimeout(r, 0)); }
    c = (c ^ 0xFFFFFFFF) >>> 0;
    const d = new Date(e.time || Date.now()), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
    h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    out.push(h.buffer, name, e.blob);
    const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x800, true); ch.setUint16(12, dt, true); ch.setUint16(14, dd, true);
    ch.setUint32(16, c, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
    central.push(ch.buffer, name); off += 30 + name.length + data.length;
  }
  const csize = central.reduce((n, x) => n + (x.byteLength ?? x.length), 0);
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  return new Blob([...out, ...central, end.buffer], { type: 'application/zip' });
}

/* ================= cloud sync: account, members, photo requests ================= */
const CL = { pending: 0 };
function ago(ts) { if (!ts) return t('never'); const s = Math.round((Date.now() - ts) / 1000); return s < 60 ? t('justNow') : s < 3600 ? t('minAgo', { n: Math.round(s / 60) }) : new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }).format(ts); }
function cloudRows() {
  const st = Sync.status(), chev = icon('chevR', 'chev');
  if (!st.signedIn) return '';
  const u = st.user, line = st.busy ? t('syncing') : st.lastErr ? (navigator.onLine ? t('syncErr') : t('syncOffline')) : t('syncedAgo', { x: ago(st.lastOk) }) + (st.pending ? ' · ' + t('syncPending', { n: st.pending }) : '');
  return `<div class="rowbtn" style="cursor:default"><span class="ii"${st.lastErr && !st.busy ? '' : ' style="background:var(--accent-soft);color:var(--accent)"'}>${icon('cloud')}</span><span class="tt"><b>${esc(u.name)}${u.role === 'owner' ? ` <small class="pill">${esc(t('owner'))}</small>` : ''}</b><span><bdi>@${esc(u.username || '')}</bdi> · <span id="cLine">${esc(line)}</span></span></span><button class="btn" id="cNow" style="min-height:38px;padding:0 14px">${icon('cloud')}${esc(t('syncNow'))}</button></div>
    ${u.role === 'owner' ? `<button class="rowbtn" id="cMembers"><span class="ii">${icon('users')}</span><span class="tt"><b>${t('members')}</b><span>${esc(t('membersD'))}</span></span>${CL.pending ? `<span class="badge">${CL.pending}</span>` : ''}${chev}</button>` : ''}
    <button class="rowbtn" id="cStore"><span class="ii">${icon('image')}</span><span class="tt"><b>${t('cloudImgs')}</b><span id="cStoreLine">${esc(storeLine())}</span></span>${chev}</button>
    <button class="rowbtn" id="cMail"><span class="ii">${icon('cloud')}</span><span class="tt"><b>${t('recEmail')}</b><span>${u.email ? `<bdi>${esc(u.email)}</bdi>` : esc(t('recEmailNone'))}</span></span>${chev}</button>
    <button class="rowbtn" id="cPass"><span class="ii">${icon('lock')}</span><span class="tt"><b>${t('changePass')}</b></span>${chev}</button>
    <button class="rowbtn" id="cOut"><span class="ii">${icon('logout')}</span><span class="tt"><b>${t('signOut')}</b><span>${esc(t('signOutD'))}</span></span></button>`;
}
function bindCloud() {
  $('#cNow')?.addEventListener('click', async e => { const b = e.currentTarget; b.disabled = true; try { await Sync.syncNow(); toast(t('syncDone'), 'cloud'); } catch (er) { toast(er.message || t('syncErr'), 'info'); } finally { b.disabled = false; } });
  $('#cMembers')?.addEventListener('click', membersSheet);
  $('#cPass')?.addEventListener('click', passwordSheet);
  $('#cMail')?.addEventListener('click', recoverySheet);
  $('#cStore')?.addEventListener('click', storageSheet);
  if (Date.now() - (Sync.storageInfo().checked || 0) > 60000) Sync.storage().catch(() => {});
  $('#cOut')?.addEventListener('click', async () => { if (await ask(t('signOut'), t('signOutB'), t('signOut'))) { await Sync.signOut(); location.reload(); } });
  if (Sync.user()?.role === 'owner') Sync.users().then(us => { const n = us.filter(u => u.status === 'pending').length; if (n !== CL.pending) { CL.pending = n; if (S.view === 'more') renderMore(); } }).catch(() => {});
}
Sync.onStatus(st => { const el = $('#cLine'); if (!el) return; el.textContent = st.busy ? t('syncing') : st.lastErr ? (st.online ? t('syncErr') : t('syncOffline')) : t('syncedAgo', { x: ago(st.lastOk) }) + (st.pending ? ' · ' + t('syncPending', { n: st.pending }) : ''); });

function passwordSheet() {
  const sh = openSheet({ title: t('changePass'), html: `<form id="pwF">
    <div class="f"><label for="pwO">${icon('lock')}${t('curPass')}</label><input class="inp" id="pwO" type="password" required autocomplete="current-password" dir="ltr"></div>
    <div class="f"><label for="pwN">${icon('lock')}${t('newPass')}</label><input class="inp" id="pwN" type="password" required minlength="8" autocomplete="new-password" dir="ltr"><small class="hint">${esc(t('passRule'))}</small></div>
    <p class="err" id="pwErr" role="alert" style="color:var(--danger,#c0392b);min-height:1.2em;margin:8px 0 0"></p>
    <button class="btn primary block" type="submit">${icon('check')}${t('save')}</button></form>` });
  sh.body.querySelector('#pwF').onsubmit = async e => { e.preventDefault(); try { await Sync.changePassword(sh.body.querySelector('#pwO').value, sh.body.querySelector('#pwN').value); sh.close(true); toast(t('passChanged'), 'lock'); } catch (er) { sh.body.querySelector('#pwErr').textContent = er.message; } };
}
async function membersSheet() {
  const sh = openSheet({ title: t('members'), html: `<p class="hint" style="margin:0 0 12px">${esc(t('membersHint'))}</p><div id="mbList" class="group"><div class="rowbtn" style="cursor:default">${esc(t('loading'))}</div></div>` });
  const paint = async () => {
    let us; try { us = await Sync.users(); } catch (e) { sh.body.querySelector('#mbList').innerHTML = `<div class="rowbtn" style="cursor:default">${esc(e.message)}</div>`; return; }
    CL.pending = us.filter(u => u.status === 'pending').length;
    sh.body.querySelector('#mbList').innerHTML = us.map(u => `<div class="rowbtn" style="cursor:default;flex-wrap:wrap;row-gap:8px" data-u="${u.id}">
      <span class="ii">${icon(u.role === 'owner' ? 'shield' : 'user')}</span><span class="tt"><b>${esc(u.name)}${u.role === 'owner' ? ` <small class="pill">${esc(t('owner'))}</small>` : ''}</b><span><bdi>@${esc(u.username)}</bdi>${u.email ? ` · <bdi>${esc(u.email)}</bdi>` : ''} · ${esc(u.status === 'pending' ? t('stPending') : u.status === 'rejected' ? t('stRejected') : `${u.entries} ${u.entries === 1 ? t('entry') : t('entries')}`)}</span></span>
      ${u.role === 'owner' ? '' : u.status === 'pending' ? `<span style="display:flex;gap:6px;flex:none"><button class="btn primary" data-a="approve" style="min-height:38px;padding:0 12px">${icon('check')}${t('approve')}</button><button class="btn" data-a="reject" style="min-height:38px;padding:0 12px">${t('reject')}</button></span>`
        : u.status === 'approved' ? `<span style="display:flex;gap:6px;flex:none"><button class="btn" data-a="view" style="min-height:38px;padding:0 12px">${icon('log')}${t('viewLog')}</button><button class="ib" data-a="resetpass" aria-label="${esc(t('resetPassFor'))}" title="${esc(t('resetPassFor'))}">${icon('lock')}</button><button class="ib" data-a="remove" aria-label="${esc(t('removeUser'))}">${icon('trash')}</button></span>`
        : `<span style="display:flex;gap:6px;flex:none"><button class="btn" data-a="approve" style="min-height:38px;padding:0 12px">${t('approve')}</button><button class="ib" data-a="remove" aria-label="${esc(t('removeUser'))}">${icon('trash')}</button></span>`}</div>`).join('');
    stagger(sh.body.querySelector('#mbList'));
  };
  sh.body.querySelector('#mbList').onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const row = b.closest('[data-u]'), id = row.dataset.u, name = row.querySelector('b').textContent.trim();
    if (b.dataset.a === 'view') return memberLog(id, name);
    if (b.dataset.a === 'remove' && !await ask(t('removeUser'), t('removeUserB', { x: name }), t('removeUser'), true)) return;
    if (b.dataset.a === 'reject' && !await ask(t('reject'), t('rejectB', { x: name }), t('reject'), true)) return;
    if (b.dataset.a === 'resetpass') {
      if (!await ask(t('resetPassFor'), t('resetPassB', { x: name }), t('resetPassGo'), true)) return;
      try { const r = await Sync.setUser(id, 'resetpass'); await ask(t('tempPassT'), t('tempPassB', { x: name, p: r.temp }), 'OK'); } catch (er) { toast(er.message, 'info'); }
      return;
    }
    b.disabled = true; try { await Sync.setUser(id, b.dataset.a); toast(t(b.dataset.a === 'approve' ? 'approvedT' : b.dataset.a === 'reject' ? 'rejectedT' : 'removedT', { x: name }), 'check'); } catch (er) { toast(er.message, 'info'); }
    await paint(); if (S.view === 'more') renderMore();
  };
  paint();
}
async function memberLog(id, name) {
  const sh = openSheet({ title: name, head: `<small class="hint">${esc(t('readOnly'))}</small>`, html: `<div id="mlBody"><div class="empty">${esc(t('loading'))}</div></div>` });
  let L; try { L = await Sync.logOf(id); } catch (e) { sh.body.querySelector('#mlBody').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const acts = L.acts.sort((a, b) => b.date.localeCompare(a.date));
  const urls = [];
  sh.body.querySelector('#mlBody').innerHTML = acts.length ? acts.map(a => `<article class="entry" style="cursor:default;display:block;margin-bottom:10px">
      <div style="display:flex;gap:10px;align-items:center"><span class="ii" style="${kc(a.kind)}">${icon(a.kind)}</span><div style="flex:1;min-width:0"><b>${esc(a.title || kS(a.kind))}</b><div class="hint">${esc(fmtD(a.date))} · ${esc(kS(a.kind))}${a.signoff?.img ? ' · ' + esc(t('signed')) : ''}</div></div></div>
      ${a.description ? `<p style="margin:8px 0 0;white-space:pre-wrap">${esc(a.description)}</p>` : ''}${a.reflection ? `<p class="hint" style="margin:6px 0 0;white-space:pre-wrap">${esc(a.reflection)}</p>` : ''}
      ${(a.files || []).length ? `<div class="gallery" style="margin-top:10px">${a.files.map(fid => { const r = L.files.get(fid); return r ? `<button data-f="${fid}" data-fid="${esc(fid)}" aria-label="${esc(r.name)}">${r.image ? `<img data-th="${fid}" alt="">` : `<div class="doc">${icon('file')}${esc(r.name)}</div>`}</button>` : ''; }).join('')}</div>` : ''}</article>`).join('') : `<div class="empty">${icon('log')}<b>${esc(t('noEntriesYet'))}</b></div>`;
  for (const img of sh.body.querySelectorAll('img[data-th]')) {
    const r = L.files.get(img.dataset.th); if (!r?.hasThumb) continue;
    Sync.thumbOf(id, r.id).then(b => { r.thumb = b; const u = URL.createObjectURL(b); urls.push(u); urlCache.set(r.id, u); img.src = u; }).catch(() => {});
  }
  sh.body.onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; const a = acts.find(x => (x.files || []).includes(b.dataset.f)); const list = a.files.map(f => L.files.get(f)).filter(r => r?.image); const r = L.files.get(b.dataset.f); if (r.image) openViewer(list, list.indexOf(r), b.querySelector('img')); else openDoc(r); };
  sh.onClose = () => { urls.forEach(u => URL.revokeObjectURL(u)); };
}
function recoverySheet() {
  const cur = Sync.user()?.email || '';
  const sh = openSheet({ title: t('recEmail'), html: `<p class="hint" style="margin:0 0 14px">${esc(t('recEmailD'))}</p><form id="reF">
    <div class="f"><label for="reE">${icon('cloud')}${t('email')} <span class="opt">(${t('optional')})</span></label><input class="inp" id="reE" type="email" inputmode="email" autocomplete="email" dir="ltr" value="${esc(cur)}"></div>
    <div class="f"><label for="reP">${icon('lock')}${t('confirmWithPass')}</label><input class="inp" id="reP" type="password" required autocomplete="current-password" dir="ltr"></div>
    <p class="err" id="reErr" role="alert" style="color:var(--danger,#c0392b);min-height:1.2em;margin:8px 0 0"></p>
    <button class="btn primary block" type="submit">${icon('check')}${t('save')}</button>
    ${cur ? `<button class="btn block" type="button" id="reRm" style="margin-top:10px">${icon('trash')}${t('recEmailRemove')}</button>` : ''}</form>` });
  const go = async email => { const E = sh.body.querySelector('#reErr'); E.textContent = ''; const pw = sh.body.querySelector('#reP').value; if (!pw) { E.textContent = t('needPass'); return; }
    try { await Sync.setRecoveryEmail(email, pw); sh.close(true); toast(email ? t('recEmailSaved') : t('recEmailRemoved'), 'check'); renderMore(); } catch (er) { E.textContent = er.message; } };
  sh.body.querySelector('#reF').onsubmit = e => { e.preventDefault(); const v = sh.body.querySelector('#reE').value.trim(); if (v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { sh.body.querySelector('#reErr').textContent = t('badEmail'); return; } go(v); };
  sh.body.querySelector('#reRm')?.addEventListener('click', () => go(''));
}
async function notifSheet() {
  if (sheets.find(x => x.el.dataset.k === 'notif')) return;
  const st = await Sync.pushState();
  const sh = openSheet({ title: t('notifs'), html: `
    <div class="group" style="margin-bottom:14px"><div class="rowbtn" style="cursor:default"><span class="ii">${icon('bell')}</span><span class="tt"><b>${t('pushOnPhone')}</b><span id="nSt">${esc(t('push_' + st))}</span></span>${st === 'unsupported' || st === 'denied' ? '' : `<button class="switch" id="nSw" role="switch" aria-checked="${st === 'on'}" aria-label="${esc(t('pushOnPhone'))}"></button>`}</div></div>
    <div class="sec-h" style="margin:4px 0 8px"><h2 style="font-size:16px">${t('recent')}</h2><button class="linkbtn" id="nAll" hidden>${t('markAllRead')}</button></div>
    <div id="nList" class="group nlist"><div class="rowbtn" style="cursor:default">${esc(t('loading'))}</div></div>` });
  sh.el.dataset.k = 'notif';
  sh.body.querySelector('#nSw')?.addEventListener('click', async e => { const sw = e.currentTarget; const on = sw.getAttribute('aria-checked') !== 'true'; try { const r = on ? await Sync.enablePush() : await Sync.disablePush(); sw.setAttribute('aria-checked', r === 'on'); sh.body.querySelector('#nSt').textContent = t('push_' + r); } catch (er) { toast(er.message, 'info'); } });
  let ns = [];
  const paint = () => {
    sh.body.querySelector('#nAll').hidden = !ns.some(n => !n.read);
    sh.body.querySelector('#nList').innerHTML = ns.length ? ns.map((n, i) => `<button class="rowbtn${n.read ? '' : ' unread'}" data-i="${i}"><span class="ii">${icon(NICON[n.kind] || 'bell')}</span><span class="tt"><b>${esc(n.title)}</b><span>${esc(n.body)}</span><small class="when">${esc(ago(n.created))}</small></span>${icon(document.dir === 'rtl' ? 'chevL' : 'chevR', 'chev')}</button>`).join('')
      : `<div class="empty" style="padding:22px 10px">${icon('bell')}<b>${esc(t('noNotifs'))}</b></div>`;
    stagger(sh.body.querySelector('#nList'));
  };
  sh.body.querySelector('#nList').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const n = ns[+b.dataset.i]; sh.close(true); openNotification(n); };
  sh.body.querySelector('#nAll').onclick = async () => { await Sync.markRead(); ns.forEach(n => n.read = 1); paint(); };
  try { ns = await Sync.notifications(); paint(); } catch (e) { sh.body.querySelector('#nList').innerHTML = `<div class="rowbtn" style="cursor:default">${esc(e.message)}</div>`; }
}
// take the person to what a notification is about
async function openNotification(n) {
  if (!n) return;
  if (n.id && !n.read) Sync.markRead([n.id]).catch(() => {});
  const d = n.data || {}, owner = Sync.user()?.role === 'owner';
  switch (n.kind) {
    case 'tag': {
      go('log');
      let a = S.acts.find(x => x.id === d.act);
      if (!a) { try { await Sync.syncNow(); } catch {} await load(); renderAll(); a = S.acts.find(x => x.id === d.act); }
      if (a) setTimeout(() => showDetail(a.id), 220); else toast(t('notInLog'), 'info');
      break;
    }
    case 'signup': case 'reset': go('more'); if (owner) setTimeout(membersSheet, 220); break;
    case 'storage_full': go('more'); setTimeout(storageSheet, 220); break;
    case 'orig_req': go('log'); toast(t('sendingAtt'), 'upload'); Sync.serveInbox(true).catch(e => toast(e.message, 'info')); break;
    default: go('log');
  }
}
const NICON = { storage_full: 'cloud', tag: 'users', signup: 'user', approved: 'check', reset: 'lock', orig_req: 'upload' };
function onNotify(ns) {
  const n = ns[0]; if (!n) return;
  toast(n.title + (n.body ? ' — ' + n.body : ''), NICON[n.kind] || 'bell');
  const el = $('#toast'); el.classList.add('tappable'); el.onclick = () => { el.classList.remove('on', 'tappable'); el.onclick = null; openNotification(n); };
  if (n.kind === 'signup' && S.view === 'more') renderMore();
}
// someone asked this phone for originals, but the browser needs a tap to re-open the files
function inboxBar(items) {
  let bar = $('#reqBar');
  if (!items.length) { if (bar && !bar.dataset.done) { bar.classList.remove('on'); setTimeout(() => bar?.remove(), 500); } return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'reqBar'; bar.className = 'updbar'; bar.style.bottom = 'calc(var(--safe-b) + var(--tabh) + 84px)'; bar.setAttribute('role', 'status'); document.body.append(bar); requestAnimationFrame(() => bar.classList.add('on')); }
  if (bar.dataset.busy) return;
  const who = [...new Set(items.map(i => i.requester).filter(Boolean))].join(', ');
  bar.innerHTML = `<span id="reqTxt">${esc(t('reqWaiting', { n: items.length, x: who }))}</span><button class="btn" id="reqGo">${icon('upload')}${esc(t('send'))}</button><button class="ib" id="reqX" aria-label="${esc(t('later'))}">${icon('x')}</button>`;
  bar.querySelector('#reqGo').onclick = () => sendRequested(bar);
  bar.querySelector('#reqX').onclick = () => { bar.classList.remove('on'); setTimeout(() => bar.remove(), 500); };
}
// "Send": upload each requested original. If this phone has no copy yet (added before originals were kept), pick it once.
async function sendRequested(bar) {
  const go = bar.querySelector('#reqGo'), txt = bar.querySelector('#reqTxt');
  bar.dataset.busy = '1'; Sync.setSending(true); go.disabled = true;
  const done = ok => {
    delete bar.dataset.busy; Sync.setSending(false); go.disabled = false;
    if (!Sync.inboxItems().length) { bar.dataset.done = '1'; txt.textContent = t('reqAllSent'); go.remove(); setTimeout(() => { bar.classList.remove('on'); setTimeout(() => bar.remove(), 500); }, ok ? 1400 : 2400); }
    else inboxBar(Sync.inboxItems());
  };
  try {
    let sent = 0;
    for (const q of [...Sync.inboxItems()]) {
      const rec = S.files.get(q.file_id) || await db.get('files', q.file_id);
      if (!rec) { await Sync.declineOriginal(q, 'not_on_this_device'); continue; }
      txt.textContent = t('reqSending', { x: rec.name }); go.innerHTML = `<span class="spin"></span>${esc(t('sending'))}`;
      let f = await original(rec, true);
      if (!f) {
        // the original isn't stored here yet — the person picks it (one per tap, since browsers need a tap to open the picker)
        const left = Sync.inboxItems().length;
        if (sent > 0) { txt.textContent = t('reqPickNext', { x: rec.name, n: left }); go.innerHTML = `${icon('image')}${esc(t('choose'))}`; delete bar.dataset.busy; Sync.setSending(false); go.disabled = false; go.onclick = () => sendRequested(bar); return; }
        txt.textContent = t('reqPick', { x: rec.name });
        f = await relocate(rec);
        if (!f) { txt.textContent = t('reqPickNext', { x: rec.name, n: left }); go.innerHTML = `${icon('image')}${esc(t('choose'))}`; delete bar.dataset.busy; Sync.setSending(false); go.disabled = false; return; }
      }
      await Sync.sendOriginal(q, f); sent++;
      txt.textContent = t('reqSentOne', { x: rec.name });
    }
    toast(t('reqSentAll'), 'check'); done(true);
  } catch (e) { toast(e.code === 'too_big' ? t('origTooBig') : e.code === 'offline' ? t('syncOffline') : (e.message || t('origFailed')), 'info'); done(false); }
}

function offerUpdate(w) {
  UPD.waiting = w; if (S.view === 'more') renderMore();
  if ($('#updBar')) return;
  const bar = document.createElement('div'); bar.id = 'updBar'; bar.className = 'updbar'; bar.setAttribute('role', 'status');
  bar.innerHTML = `${icon('install', 'draw-in')}<span>${esc(t('updReady'))}</span><button class="btn primary" id="updGo">${esc(t('updRefresh'))}</button><button class="ib" id="updX" aria-label="${esc(t('updLater'))}">${icon('x')}</button>`;
  document.body.append(bar); requestAnimationFrame(() => bar.classList.add('on'));
  $('#updGo').onclick = applyUpdate;
  $('#updX').onclick = () => { bar.classList.remove('on'); setTimeout(() => bar.remove(), 400); };
}
function applyUpdate() {
  const b = $('#updGo'); if (b) b.disabled = true;
  if (UPD.waiting) UPD.waiting.postMessage('SKIP_WAITING'); else location.reload();
  setTimeout(() => location.reload(), 4000);   // fallback if the new worker takes too long
}
function watchWorker(w) {
  if (!w) return;
  const ready = () => { if (w.state === 'installed') { if (navigator.serviceWorker.controller) offerUpdate(w); else w.postMessage('SKIP_WAITING'); } };
  ready(); w.addEventListener('statechange', ready);
}
async function setupUpdates() {
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost')) return;
  try {
    UPD.reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (UPD.reg.waiting) watchWorker(UPD.reg.waiting);
    UPD.reg.addEventListener('updatefound', () => watchWorker(UPD.reg.installing));
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (UPD.reloading) return; UPD.reloading = true; location.reload(); });
    const check = () => UPD.reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 20 * 60 * 1000);
  } catch {}
}
async function checkForUpdates(btn) {
  if (UPD.waiting) return applyUpdate();
  if (!UPD.reg) { location.reload(); return; }
  btn?.setAttribute('disabled', ''); toast(t('updChecking'), 'install');
  try {
    await UPD.reg.update();
    const w = UPD.reg.installing || UPD.reg.waiting;
    if (w) { await new Promise(res => { const f = () => (w.state === 'installed' || w.state === 'redundant' || w.state === 'activated') && res(); f(); w.addEventListener('statechange', f); setTimeout(res, 15000); }); if (UPD.reg.waiting) { offerUpdate(UPD.reg.waiting); toast(t('updAvail'), 'install'); } else toast(t('updLatest')); }
    else toast(t('updLatest'));
  } catch { toast(t('updOffline'), 'info'); }
  btn?.removeAttribute('disabled');
}

/* ================= render all + boot ================= */
function renderAll() { renderTop(); renderLog(); renderCal(); renderProg(); renderMore(); markTabs(); }
(async () => {
  setLang(ls.get('lang') || 'en'); applyLook(); paintStatic(); bindViewer();
  try {
    const [skin, mode, lang] = await Promise.all([db.kvGet('skin'), db.kvGet('mode'), db.kvGet('lang')]);
    if (skin && skin !== S.skin) { S.skin = skin; ls.set('skin', skin); } if (mode && mode !== S.mode) { S.mode = mode; ls.set('mode', mode); }
    if (lang && lang !== getLang()) { setLang(lang); ls.set('lang', lang); }
    applyLook(); paintStatic();
    await load();
  } catch (e) { $('#vLog').innerHTML = `<div class="sec"><div class="empty">${icon('info')}<b>Storage</b>${esc(t('storageBlocked'))}</div></div>`; return; }
  setupUpdates();
  const u = await Sync.init({ t, toast, original, compress: compressImage, onStorage, onRemote: async () => { await load(); if (!document.body.classList.contains('gated')) renderAll(); }, onInbox: inboxBar, onOriginal: () => {}, onNotify, onSignedOut: () => location.reload(), onUnread: paintBell, onOpen: openNotification });
  if (!u || u.status !== 'approved') { await gate(); await load(); }
  else Sync.refreshMe().catch(() => {});
  renderAll(); go(VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'log', false);
  Cats.init({ t, playIcon, goSettings: () => { go('more'); setTimeout(() => $('#catN')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }), 380); } }); if (S.cats) setTimeout(() => Cats.set({ on: true, sound: S.catSound, count: S.catCount, football: S.catFootball }), 1200);
  if (!S.profile?.training_center) setTimeout(() => profileSheet(true), 350);
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) navigator.storage.persist(); } catch {}
  if (Sync.pushSupported() && Notification.permission === 'default' && !ls.get('pushAsked')) setTimeout(() => pushOffer(), 4000);
  const q = new URLSearchParams(location.search);
  if (q.get('open')) { const n = { id: q.get('nid'), kind: q.get('open'), data: { act: q.get('act'), user: q.get('user') } }; history.replaceState(null, '', location.pathname + location.hash); setTimeout(() => openNotification(n), 500); }
})();
function paintBell(n) {
  const b = $('#bellN'); if (!b) return;
  const was = +b.textContent || 0; b.textContent = n > 99 ? '99+' : n || ''; b.classList.toggle('on', n > 0);
  $('#topBell')?.setAttribute('aria-label', t('notifs') + (n ? ' — ' + t('nUnread', { n }) : ''));
  if (n > was) { const ic = $('#topBell .ic'); if (ic) playIcon(ic); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
}
// one gentle offer to turn on notifications (the browser only allows asking after a tap)
function pushOffer() {
  if (document.querySelector('.sheet.on, .dlg') || $('#pushBar')) return;
  ls.set('pushAsked', '1');
  const bar = document.createElement('div'); bar.id = 'pushBar'; bar.className = 'updbar'; bar.setAttribute('role', 'status');
  bar.innerHTML = `<span>${esc(t('pushOffer'))}</span><button class="btn" id="pbGo">${icon('bell')}${esc(t('turnOn'))}</button><button class="ib" id="pbX" aria-label="${esc(t('later'))}">${icon('x')}</button>`;
  document.body.append(bar); requestAnimationFrame(() => bar.classList.add('on'));
  const close = () => { bar.classList.remove('on'); setTimeout(() => bar.remove(), 500); };
  bar.querySelector('#pbGo').onclick = async () => { try { await Sync.enablePush(); toast(t('notifyOn'), 'bell'); } catch (e) { toast(e.message, 'info'); } close(); };
  bar.querySelector('#pbX').onclick = close;
}
