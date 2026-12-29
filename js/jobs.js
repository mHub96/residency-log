// Residency Log — everything that takes time shows on screen. © Ph. Hanan Abdulameer.
// Two views of the same list of jobs (adapted from the NeuroCore app):
//  • the work card — what you have just asked for (picking a file, saving, making the PDF…), in plain sight with a
//    progress ring and bar, until it ends or you tap "Continue in background";
//  • the round mini icon — every job still running (uploads, downloads, syncing, sending originals…), with the overall
//    percentage and a count; tap it for each job's bar, percentage, size and speed.
// The ring and the indeterminate bar animate on the compositor, so the screen never looks frozen.
import { t } from './i18n.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtBytes = n => n >= 1e9 ? (n / 1024 ** 3).toFixed(2) + ' GB' : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : Math.max(0, Math.round(n)) + ' B';
const fmtTime = s => s < 1 ? '' : s < 60 ? t('jbSecs', { n: Math.ceil(s) }) : t('jbMins', { n: Math.ceil(s / 60) });

const list = new Map(); let n = 0, btn, pop, card, front = null, bye = 0, raf = 0;
// the round icon can be put away (its list's "Hide") and brought back from More → Appearance; work still shows on the files themselves
const LSK = 'rl-jobs-btn';
let btnOn = (() => { try { return localStorage.getItem(LSK) !== 'off'; } catch { return true; } })();
export const buttonOn = () => btnOn;
export function setButton(on) { btnOn = !!on; try { localStorage.setItem(LSK, on ? 'on' : 'off'); } catch {} if (!on) pop?.classList.remove('open'); soon(); }
const all = () => [...list.values()].filter(j => j.visible);
const overall = () => { const a = all().filter(j => j.f > 0 || j.known); if (!a.length) return 0; return a.reduce((s, j) => s + (j.f || 0), 0) / a.length; };

function ensure() {
  if (btn) return;
  btn = document.createElement('button'); btn.id = 'jobsBtn'; btn.className = 'jobsBtn'; btn.type = 'button';
  btn.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="tr" cx="18" cy="18" r="15.5"/><circle class="pg" cx="18" cy="18" r="15.5" pathLength="100"/></svg><b></b><i></i>';
  btn.onclick = e => { e.stopPropagation(); pop.classList.toggle('open'); paint(); };
  pop = document.createElement('div'); pop.id = 'jobsPop'; pop.className = 'jobsPop'; pop.setAttribute('role', 'status');
  document.body.append(btn, pop);
  // tapping a file that is moving or waiting opens the progress list — and brings the round icon back if it was hidden
  document.addEventListener('click', e => {
    const el = e.target.closest?.('.fmoving'); if (!el) return;
    e.preventDefault(); e.stopPropagation();
    if (!btnOn) setButton(true);
    pop.classList.add('open'); pop.dataset.sig = ''; paint();
  }, true);
  document.addEventListener('pointerdown', e => { if (pop.classList.contains('open') && !pop.contains(e.target) && !btn.contains(e.target)) pop.classList.remove('open'); }, true);
}
function paint() {
  ensure(); const a = all(), bg = a.filter(j => j !== front);
  btn.classList.toggle('on', btnOn && bg.length > 0); if (!a.length) pop.classList.remove('open');
  const f = overall(), known = a.some(j => j.f > 0);
  btn.classList.toggle('idle', !known);
  btn.querySelector('.pg').style.strokeDasharray = `${known ? Math.max(3, Math.round(f * 100)) : 25} 100`;
  btn.querySelector('b').textContent = known ? Math.round(f * 100) + '%' : '';
  btn.querySelector('i').textContent = a.length > 1 ? a.length : '';
  btn.setAttribute('aria-label', t('jbTitle') + (a.length ? ` (${a.length})` : ''));
  if (!pop.classList.contains('open')) return;
  const sig = a.map(j => j.id).join();
  if (a.length && pop.dataset.sig === sig) {   // same jobs: only numbers change — nothing is rebuilt under the finger
    const rows = pop.querySelectorAll('.job');
    a.forEach((j, i) => { const r = rows[i]; if (!r) return; const s = r.querySelector('small'), tx = j.text || '…'; if (s.textContent !== tx) s.textContent = tx; r.classList.toggle('known', j.f > 0); r.querySelector('.bar i').style.width = Math.max(2, Math.min(100, (j.f || 0) * 100)) + '%'; });
    return;
  }
  pop.dataset.sig = sig;
  pop.innerHTML = `<div class="jh"><h4>${esc(t('jbTitle'))}</h4><button class="chip sm" data-jhide>${esc(t('jbHideBtn'))}</button></div>` + (a.map(j => `<div class="job${j.f > 0 ? ' known' : ''}"><div class="jt"><b>${esc(j.title)}</b>${j.cancel ? `<button class="chip sm" data-jx="${j.id}">${esc(t('cancel'))}</button>` : ''}</div><small>${esc(j.text || '…')}</small><div class="bar"><i style="width:${Math.max(2, Math.min(100, (j.f || 0) * 100))}%"></i></div></div>`).join('') || `<p class="hint">${esc(t('jbNone'))}</p>`);
  pop.querySelector('[data-jhide]').onclick = () => { setButton(false); window.dispatchEvent(new CustomEvent('rl-jobs-hidden')); };
  pop.querySelectorAll('[data-jx]').forEach(b => (b.onclick = () => { const j = list.get(b.dataset.jx); if (j?.cancel) j.cancel(); }));
}
function drop(now) {
  clearTimeout(bye); front = null;
  bye = setTimeout(() => { bye = 0; if (front || !card) return; const c = card; card = null; c.classList.remove('open'); setTimeout(() => c.remove(), 220); }, now ? 0 : 400);   // a next step of the same work takes the card over without a blink
}
function hide(j) { j.hidden = true; if (front === j) drop(true); soon(); }
function show(j) {
  clearTimeout(bye); bye = 0; front = j; j.hidden = false;
  if (!card) {
    card = document.createElement('div'); card.className = 'workWrap';
    card.innerHTML = '<div class="workCard" role="status" aria-live="polite"><div class="wkRing"><i></i><b></b></div><h3></h3><p></p><div class="wkBar"><i></i></div><div class="wkSteps"></div><div class="wkBtns"></div></div>';
    document.body.append(card); const c = card; requestAnimationFrame(() => c.classList.add('open'));
  }
  const b = card.querySelector('.wkBtns');
  b.innerHTML = `${j.back !== false ? `<button class="btn" data-wk="hide">${esc(t('jbHide'))}</button>` : ''}${j.cancel ? `<button class="btn ghost" data-wk="stop">${esc(t('cancel'))}</button>` : ''}`;
  b.querySelectorAll('button').forEach(x => (x.onclick = () => { if (x.dataset.wk === 'hide') hide(j); else j.cancel?.(); }));
  paintCard();
}
function paintCard() {
  if (!card || !front) return;
  const j = front, known = j.f > 0, pc = Math.min(100, Math.round((j.f || 0) * 100)), set = (q, v) => { const e = card.querySelector(q); if (e.textContent !== v) e.textContent = v; };
  set('h3', j.title); set('p', j.text || t('jbWait')); set('.wkRing b', known ? pc + '%' : '');
  card.classList.toggle('known', known); card.querySelector('.wkBar i').style.transform = known ? `scaleX(${Math.max(.02, pc / 100)})` : '';
  const st = card.querySelector('.wkSteps'), sig = j.steps ? j.steps.join('|') + j.step : '';
  if (st.dataset.sig !== sig) { st.dataset.sig = sig; st.innerHTML = j.steps ? j.steps.map((s, i) => `<span class="${i < j.step ? 'past' : i === j.step ? 'on' : ''}"><i></i>${esc(s)}</span>`).join('') : ''; }
}
const soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); paintCard(); paintFiles(); }); };

/* progress on the files themselves (as in NeuroCore): every tile or thumbnail with data-fid="<file id>" gets a ring with the
   percentage and an arrow (↑ uploading, ↓ downloading) while that file moves, or a slow ring while it waits for its owner's phone */
const RING = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="tr" cx="18" cy="18" r="15"/><circle class="pg" cx="18" cy="18" r="15" pathLength="100"/></svg>';
function fileStates() {
  const m = new Map();
  for (const j of list.values()) if (j.file) { const o = m.get(j.file); if (!o || j.f > o.f) m.set(j.file, { f: j.f, dir: j.dir || 'down' }); }
  return m;
}
let mo = null;
function paintFiles() {
  const st = fileStates();
  if (st.size && !mo) { mo = new MutationObserver(() => soon()); mo.observe(document.body, { childList: true, subtree: true }); }
  if (!st.size && mo) { mo.disconnect(); mo = null; }
  for (const o of document.querySelectorAll('.fprog')) { const id = o.parentElement?.dataset.fid; if (!st.has(id)) { o.parentElement.classList.remove('fmoving'); o.remove(); } }
  for (const [id, s] of st) for (const el of document.querySelectorAll(`[data-fid="${CSS.escape(id)}"]`)) {
    let o = el.querySelector(':scope > .fprog');
    if (!o) { o = document.createElement('span'); o.className = 'fprog'; o.setAttribute('aria-hidden', 'true'); o.innerHTML = RING + '<b></b><i></i>'; el.append(o); el.classList.add('fmoving'); }
    const pc = Math.round((s.f || 0) * 100), known = s.f > 0, wait = s.dir === 'wait';
    o.classList.toggle('known', known); o.classList.toggle('small', el.offsetWidth < 70);
    o.querySelector('.pg').style.strokeDasharray = `${known ? Math.max(3, pc) : 25} 100`;
    const b = known ? pc + '%' : '', i = wait ? '⋯' : s.dir === 'up' ? '↑' : '↓';
    if (o.querySelector('b').textContent !== b) o.querySelector('b').textContent = b;
    if (o.querySelector('i').textContent !== i) o.querySelector('i').textContent = i;
  }
}

// start(title, { text, show, after, cancel, back, steps, step, delay })
//   show: open the work card (after `after` ms, so quick things never flash); otherwise it lives in the mini icon only.
//   delay: a background job only joins the icon if it is still running after this many ms (e.g. routine syncs).
export function start(title, o = {}) {
  const id = 'j' + ++n, j = { id, file: o.file || null, dir: o.dir || null, title, text: o.text || '', f: 0, cancel: o.cancel || null, back: o.back, steps: o.steps || null, step: o.step || 0, hidden: !o.show, visible: !o.delay, t0: performance.now(), samples: [] };
  list.set(id, j); soon();
  let wait = 0, vis = 0;
  if (o.delay) vis = setTimeout(() => { j.visible = true; soon(); }, o.delay);
  if (o.show) { if (o.after) wait = setTimeout(() => { if (list.has(id) && !j.hidden) show(j); }, o.after); else show(j); }
  const api = {
    id,
    set(text, f) { j.text = text; if (f != null) j.f = Math.max(0, Math.min(1, f)); soon(); return api; },
    title(s) { j.title = s; soon(); return api; },
    dir(d) { j.dir = d; soon(); return api; },
    step(i, text) { j.step = i; if (text != null) j.text = text; j.f = 0; j.samples = []; soon(); return api; },
    // bytes moved so far: shows "45% · 3.4 of 7.5 MB · 1.2 MB/s · 4 s left"
    bytes(done, total, verb) {
      if (total && done > total) total = done;   // a size guessed short never shows more than 100 %
      const now = performance.now(); j.samples.push([now, done]); while (j.samples.length > 2 && now - j.samples[0][0] > 2500) j.samples.shift();
      const [t0, d0] = j.samples[0], sp = now - t0 > 250 ? (done - d0) / ((now - t0) / 1000) : 0;
      const pc = total ? done / total : 0, left = sp > 0 && total ? (total - done) / sp : 0;
      const parts = [total ? Math.round(pc * 100) + '%' : null, total ? t('jbOf', { a: fmtBytes(done), b: fmtBytes(total) }) : fmtBytes(done), sp > 0 ? fmtBytes(sp) + '/s' : null, left >= 1 ? t('jbLeft', { x: fmtTime(left) }) : null].filter(Boolean);
      j.text = (verb ? verb + ' · ' : '') + parts.join(' · '); if (total) j.f = pc; soon(); return api;
    },
    show() { if (!j.visible) { clearTimeout(vis); j.visible = true; } clearTimeout(wait); show(j); return api; },
    hidden: () => j.hidden,
    done() { clearTimeout(wait); clearTimeout(vis); list.delete(id); if (front === j) drop(); soon(); }
  };
  return api;
}
// something that is usually quick: the work card only appears when it is not (after 350 ms)
export async function wrap(title, fn, o = {}) {
  const j = start(title, { show: true, after: 350, back: false, ...o });
  try { return await fn(j); } finally { j.done(); }
}
export const count = () => all().length;
export const Jobs = { start, wrap, count, fmtBytes, setButton, buttonOn };
