// Residency Log — playful cats. Optional (off by default), enabled in More → Fun.
// Cartoon cats wander, play with and scratch UI elements, meow (synthesised, no audio files),
// and now and then push an element off the screen. The guilty cat then sits in its place with
// apologetic eyes; pet or tap it and it vanishes in a puff of mist, and the element comes back.

const VARIANTS = [
  { body: '#f3a542', dark: '#d47b22', belly: '#ffe6c2', iris: '#7bc043', pat: 'tabby' },
  { body: '#a3acb6', dark: '#727c87', belly: '#eef0f2', iris: '#f2c14e', pat: 'tabby' },
  { body: '#2f2e37', dark: '#1a1920', belly: '#4a4853', iris: '#ffd23f', pat: '' },
  { body: '#f8f5f0', dark: '#ddd4c7', belly: '#ffffff', iris: '#5aa9ea', pat: '' },
  { body: '#fbf2e3', dark: '#e3d4be', belly: '#ffffff', iris: '#8cc152', pat: 'calico' },
  { body: '#efe1c8', dark: '#5e4636', belly: '#faf3e6', iris: '#4aa3e0', pat: 'points' }
];
const PLAY_SEL = '.tile,.entry,.stat,.rcard,.skincard,.day,.btn.soft,.rowbtn,.sec-h h2,.month';
const PUSH_SEL = '.tile,.entry,.stat,.rcard,.day,.sec-h h2,.month,.skincard';
const W = 96, H = 77, FEET = 74;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const sleep = ms => new Promise(r => setTimeout(r, ms));

function catSVG(v) {
  const out = 'stroke="rgba(40,25,20,.38)" stroke-width="1.3"';
  const ear = v.pat === 'points' ? v.dark : v.body, leg = v.pat === 'points' ? v.dark : v.body, tail = v.pat === 'points' ? v.dark : v.body;
  const tabby = v.pat === 'tabby' ? `<g stroke="${v.dark}" stroke-width="3" stroke-linecap="round" fill="none"><path d="M44 45q3 8 0 14"/><path d="M54 43q3 8 0 15"/><path d="M64 44q3 8 0 14"/></g>` : '';
  const calico = v.pat === 'calico' ? `<ellipse cx="42" cy="55" rx="11" ry="8" fill="#e8913a"/><ellipse cx="65" cy="51" rx="9" ry="6.5" fill="#34303a"/>` : '';
  const headPat = v.pat === 'tabby' ? `<g stroke="${v.dark}" stroke-width="2.4" stroke-linecap="round"><path d="M86 27v5M90.5 26v6M95 27v5"/></g>` : v.pat === 'calico' ? `<path d="M74 34q4-12 14-9q-6 6-6 14z" fill="#e8913a"/>` : '';
  const eye = (cx) => `<ellipse cx="${cx}" cy="41" rx="3.9" ry="4.9" fill="${v.iris}" stroke="#1d1d24" stroke-width="1"/><ellipse cx="${cx + .5}" cy="41.4" rx="1.7" ry="3.6" fill="#111"/><circle cx="${cx - 1.1}" cy="39.3" r="1.2" fill="#fff"/>`;
  const sorryEye = (cx) => `<circle cx="${cx}" cy="42" r="6.3" fill="#1b1b24"/><circle cx="${cx - 2.2}" cy="39.8" r="2.3" fill="#fff"/><circle cx="${cx + 2.1}" cy="44.2" r="1.1" fill="#fff"/><path d="M${cx - 4.6} 45.8q4.6 3 9.2 0" stroke="#9fd3ff" stroke-width="1.2" fill="none" opacity=".9"/>`;
  return `<svg viewBox="0 0 120 96" aria-hidden="true">
  <ellipse class="shadow" cx="58" cy="92.5" rx="33" ry="3.6"/>
  <g class="tail"><path d="M30 60C13 58 6 40 14 28c3-5 9-3 7 3-5 9-3 19 9 23" fill="none" stroke="${tail}" stroke-width="7.5" stroke-linecap="round"/></g>
  <g class="leg b back"><rect x="35" y="64" width="9" height="26" rx="4.5" fill="${v.dark}"/></g>
  <g class="leg a front ff"><rect x="77" y="64" width="9" height="26" rx="4.5" fill="${v.dark}"/></g>
  <g class="bod"><ellipse cx="55" cy="61" rx="32" ry="19" fill="${v.body}" ${out}/><ellipse cx="58" cy="68" rx="21" ry="10" fill="${v.belly}"/>${calico}${tabby}</g>
  <g class="leg a back"><rect x="28" y="66" width="9.5" height="25" rx="4.7" fill="${leg}" ${out}/><ellipse cx="32.7" cy="89.5" rx="5.6" ry="2.6" fill="${v.belly}"/></g>
  <g class="leg b front nf"><rect x="70" y="66" width="9.5" height="25" rx="4.7" fill="${leg}" ${out}/><ellipse cx="74.7" cy="89.5" rx="5.6" ry="2.6" fill="${v.belly}"/></g>
  <g class="head">
    <g class="ear"><path d="M71 35 76 13 89 28z" fill="${ear}" ${out}/><path d="M75 31 77.5 19 85 28z" fill="#f7a9b8"/></g>
    <g class="ear r"><path d="M92 27 105 12 107 34z" fill="${ear}" ${out}/><path d="M95.5 27 103.5 18 104.5 31z" fill="#f7a9b8"/></g>
    <circle cx="89" cy="44" r="20" fill="${v.body}" ${out}/>${headPat}
    <ellipse cx="96" cy="51.5" rx="10" ry="6.5" fill="${v.pat === 'points' ? '#8a6c57' : v.belly}"/>
    <ellipse cx="80" cy="50" rx="4" ry="2.4" fill="#ff8fa8" opacity=".45"/><ellipse cx="104" cy="50" rx="3.4" ry="2.2" fill="#ff8fa8" opacity=".45"/>
    <g class="eyes e-normal">${eye(83.5)}${eye(96.5)}</g>
    <g class="e-sorry">${sorryEye(83)}${sorryEye(97)}<path d="M77.5 33.5 86.5 30.5M93.5 30.5 102.5 33.5" stroke="#3a2a22" stroke-width="1.8" stroke-linecap="round"/></g>
    <g class="e-happy" stroke="#2a2026" stroke-width="2" fill="none" stroke-linecap="round"><path d="M79.5 42.5q4-5 8 0"/><path d="M92.5 42.5q4-5 8 0"/></g>
    <path d="M94.6 47.6h3.8l-1.9 2.4z" fill="#f07a92"/>
    <path class="e-normal" d="M96.5 50.2q-2.4 3.2-5 1.6M96.5 50.2q2.4 3.2 5 1.6" stroke="#4a3330" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    <path class="e-happy" d="M92 51q4.5 5 9 0" stroke="#4a3330" stroke-width="1.3" fill="#e9707f" stroke-linecap="round"/>
    <path class="e-sorry" d="M91.5 54.5q2-2 4 0t4 0" stroke="#4a3330" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    <g stroke="rgba(60,40,35,.55)" stroke-width=".9" stroke-linecap="round"><path d="M103 50.5l13-3M103 52.5l13 .5M88 51l-12-2M88 53l-12 1"/></g>
  </g></svg>`;
}

/* ---------- synthesised sounds ---------- */
const Sound = {
  ctx: null, on: true, master: null,
  ensure() {
    if (!this.on) return null;
    try {
      if (!this.ctx) { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ctx.createGain(); this.master.gain.value = .55; this.master.connect(this.ctx.destination); }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  },
  meow(pitch = 520, kind = 'meow') {
    const c = this.ensure(); if (!c) return;
    const t0 = c.currentTime + .01;
    const prof = { meow: [rand(.45, .85), .9, 1.25, .72, .26], mew: [rand(.22, .34), 1.45, 1.7, 1.3, .2], mrrp: [rand(.25, .38), .8, 1.1, 1.05, .22], oops: [.42, 1.0, 1.0, 1.55, .26], sorry: [rand(.8, 1.0), 1.05, 1.1, .58, .17], happy: [.32, 1.2, 1.45, 1.1, .2] }[kind] || [.6, .9, 1.25, .72, .25];
    const [dur, a, b, z, vol] = prof, p = pitch * rand(.92, 1.08);
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(p * a, t0); o.frequency.linearRampToValueAtTime(p * b, t0 + dur * .35); o.frequency.exponentialRampToValueAtTime(p * z, t0 + dur);
    const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = rand(5, 7); vg.gain.value = p * .02; vib.connect(vg).connect(o.frequency);
    const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 7;
    f1.frequency.setValueAtTime(750, t0); f1.frequency.linearRampToValueAtTime(1300, t0 + dur * .4); f1.frequency.linearRampToValueAtTime(600, t0 + dur);
    f2.frequency.setValueAtTime(1900, t0); f2.frequency.linearRampToValueAtTime(2500, t0 + dur * .4); f2.frequency.linearRampToValueAtTime(1100, t0 + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .04); g.gain.linearRampToValueAtTime(vol * .7, t0 + dur * .7); g.gain.linearRampToValueAtTime(0, t0 + dur);
    if (kind === 'mrrp') { const am = c.createOscillator(), ag = c.createGain(); am.type = 'square'; am.frequency.value = 26; ag.gain.value = vol * .5; am.connect(ag).connect(g.gain); am.start(t0); am.stop(t0 + dur); }
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(this.master);
    o.start(t0); vib.start(t0); o.stop(t0 + dur + .02); vib.stop(t0 + dur + .02);
  },
  noise(dur) { const c = this.ctx, b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; },
  purr() {
    const c = this.ensure(); if (!c) return () => {};
    const s = this.noise(4); s.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
    const g = c.createGain(); g.gain.value = 0; const am = c.createOscillator(), ag = c.createGain(); am.frequency.value = 24; ag.gain.value = .09; am.connect(ag).connect(g.gain);
    const env = c.createGain(); env.gain.setValueAtTime(0, c.currentTime); env.gain.linearRampToValueAtTime(1, c.currentTime + .2);
    s.connect(lp).connect(g).connect(env).connect(this.master); s.start(); am.start();
    return () => { const t = c.currentTime; env.gain.cancelScheduledValues(t); env.gain.setValueAtTime(env.gain.value, t); env.gain.linearRampToValueAtTime(0, t + .25); s.stop(t + .3); am.stop(t + .3); };
  },
  scratch() {
    const c = this.ensure(); if (!c) return;
    for (let i = 0; i < 6; i++) { const t = c.currentTime + i * .13, s = this.noise(.06), bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = rand(2500, 4200); bp.Q.value = 1.2; g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.001, t + .06); s.connect(bp).connect(g).connect(this.master); s.start(t); }
  },
  poof() {
    const c = this.ensure(); if (!c) return; const t = c.currentTime, s = this.noise(.5), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(5000, t + .45); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .05); g.gain.exponentialRampToValueAtTime(.001, t + .5);
    s.connect(bp).connect(g).connect(this.master); s.start(t);
    const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(900, t + .1); o.frequency.exponentialRampToValueAtTime(2400, t + .5); og.gain.setValueAtTime(.0001, t + .1); og.gain.exponentialRampToValueAtTime(.06, t + .2); og.gain.exponentialRampToValueAtTime(.001, t + .6); o.connect(og).connect(this.master); o.start(t + .1); o.stop(t + .62);
  }
};

/* ---------- engine ---------- */
let layer = null, cats = [], enabled = false, hooks = { t: k => k, playIcon: () => {} }, knocked = null, marks = [];
const busy = () => document.hidden || !!document.querySelector('.sheet.on, .dlg') || !document.querySelector('#viewer')?.classList.contains('hide');
const bounds = () => { const tab = document.querySelector('.tabbar'), tb = tab ? tab.getBoundingClientRect().top : innerHeight; return { x0: 52, x1: innerWidth - 52, y0: scrollY + 130, y1: scrollY + Math.min(innerHeight, tb) - 8 }; };
const docRect = el => { const r = el.getBoundingClientRect(); return { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY, width: r.width, height: r.height, vtop: r.top, vbottom: r.bottom }; };
function visibleTargets(sel) {
  const tb = document.querySelector('.tabbar')?.getBoundingClientRect().top ?? innerHeight;
  return [...document.querySelectorAll(sel)].filter(el => {
    if (el.closest('.sheet,.tabbar,.top,.cat,.fall-clone,.viewer') || el.style.visibility === 'hidden' || el === knocked?.el) return false;
    const r = el.getBoundingClientRect(); return r.width > 30 && r.height > 18 && r.top > 70 && r.bottom < tb - 4 && r.left >= 0 && r.right <= innerWidth;
  });
}

class Cat {
  constructor(v, i) {
    this.v = v; this.pitch = rand(420, 700); this.x = -60; this.y = 0; this.left = false; this.base = 'sit'; this.over = null; this.hold = false; this.alive = true;
    this.el = document.createElement('div'); this.el.className = 'cat sit'; this.el.innerHTML = catSVG(v); layer.append(this.el);
    const b = bounds(); this.x = i % 2 ? b.x1 + 70 : b.x0 - 70; this.y = rand(b.y0 + 60, b.y1); this.left = !!(i % 2); this.draw(); this.bindPet();
    this.loop();
  }
  draw() { this.el.style.transform = `translate(${this.x - W / 2}px,${this.y - FEET}px)`; this.el.classList.toggle('left', this.left); }
  pose(p) { this.base = p; this.apply(); }
  apply() { const p = this.over || this.base; this.el.className = `cat ${p}${this.left ? ' left' : ''}`; }
  async waitFree() { while (this.alive && (this.hold || busy())) await sleep(250); }
  async moveTo(tx, ty) {
    if (!this.alive) return;
    const dx = tx - this.x, dy = ty - this.y, dist = Math.hypot(dx, dy); if (dist < 3) return;
    this.left = dx < 0; const jump = Math.abs(dy) > 46;
    this.pose(jump ? 'crouch' : 'walk'); if (jump) await sleep(260); if (jump) this.pose('jump');
    const sx = this.x, sy = this.y, dur = jump ? Math.min(900, Math.max(450, dist * 1.4)) : dist / .09, arc = jump ? 50 + Math.abs(dy) * .25 : 0;
    let t = 0, last = performance.now();
    await new Promise(res => {
      const step = now => {
        if (!this.alive) return res();
        const dt = now - last; last = now; if (!(this.hold || busy())) t += dt;
        const p = Math.min(1, t / dur);
        this.x = sx + dx * p; this.y = sy + dy * p - (jump ? arc * 4 * p * (1 - p) : 0); this.draw();
        if (p < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    this.pose('sit');
  }
  say(text, kind = 'meow') {
    if (Sound.on) Sound.meow(this.pitch, kind);
    const b = document.createElement('div'); b.className = 'meow'; b.textContent = text;
    b.style.left = (this.x - 16) + 'px'; b.style.top = (this.y - FEET - 30) + 'px'; layer.append(b); setTimeout(() => b.remove(), 1750);
  }
  hearts(n = 3) {
    for (let i = 0; i < n; i++) setTimeout(() => {
      const h = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); h.setAttribute('viewBox', '0 0 24 24'); h.setAttribute('class', 'heart');
      h.innerHTML = '<path d="M12 21s-7.5-4.6-9.6-9.4C.9 8 3.2 4 7 4c2.1 0 3.6 1.1 5 3 1.4-1.9 2.9-3 5-3 3.8 0 6.1 4 4.6 7.6C19.5 16.4 12 21 12 21z" fill="#ff6b8b"/>';
      h.style.left = (this.x + rand(-18, 14)) + 'px'; h.style.top = (this.y - FEET + rand(0, 16)) + 'px'; h.style.setProperty('--dx', rand(-16, 16) + 'px'); layer.append(h); setTimeout(() => h.remove(), 1150);
    }, i * 140);
  }
  bindPet() {
    let down = null, moved = 0, stopPurr = null, lastX = 0, lastY = 0, hoverMoved = 0;
    const startPet = () => { if (this.over === 'happy') return; this.hold = true; this.over = 'happy'; this.apply(); this.hearts(2); if (Sound.on) stopPurr = Sound.purr(); };
    const endPet = () => { if (stopPurr) { stopPurr(); stopPurr = null; } setTimeout(() => { if (this.over === 'happy') { this.over = null; this.apply(); } this.hold = false; }, 500); };
    this.el.addEventListener('pointerdown', e => { e.stopPropagation(); Sound.ensure(); down = { x: e.clientX, y: e.clientY }; moved = 0; lastX = e.clientX; lastY = e.clientY; this.el.setPointerCapture(e.pointerId); });
    this.el.addEventListener('pointermove', e => {
      const d = Math.hypot(e.clientX - lastX, e.clientY - lastY); lastX = e.clientX; lastY = e.clientY;
      if (down) { moved += d; if (moved > 24) { if (this.sorry) return this.forgive(); startPet(); if (Math.random() < .08) this.hearts(1); } }
      else if (e.pointerType === 'mouse') { hoverMoved += d; if (hoverMoved > 160) { hoverMoved = 0; if (this.sorry) return this.forgive(); startPet(); clearTimeout(this._hv); this._hv = setTimeout(endPet, 700); } }
    });
    const up = () => {
      if (!down) return; const tap = moved < 24; down = null;
      if (this.sorry) return this.forgive();
      if (tap) { this.say(pick(hooks.t('catMeows').split('|')), pick(['meow', 'mew', 'mrrp', 'happy'])); this.hearts(2); this.hop(); }
      endPet();
    };
    this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', up);
  }
  async hop() { if (this.hold || !['sit', 'groom'].includes(this.base)) return; const y0 = this.y; this.hold = true; this.pose('jump'); for (let i = 0; i <= 10; i++) { this.y = y0 - 22 * Math.sin(Math.PI * i / 10); this.draw(); await sleep(22); } this.y = y0; this.draw(); this.pose('sit'); this.hold = false; }
  async forgive() {
    if (!this.sorry || this.forgiving) return; this.forgiving = true;
    const k = knocked; mist(this.x, this.y - 34); if (Sound.on) Sound.poof();
    this.el.animate([{ opacity: 1, transform: this.el.style.transform + ' scale(1)' }, { opacity: 0, transform: this.el.style.transform + ' scale(.3)' }], { duration: 320, fill: 'forwards' });
    await sleep(850);
    if (k?.el) { k.el.style.visibility = ''; if (k.el.isConnected) { k.el.classList.remove('cat-restored'); void k.el.offsetWidth; k.el.classList.add('cat-restored'); setTimeout(() => k.el.classList.remove('cat-restored'), 600); } }
    if (knocked === k) knocked = null;
    this.sorry = false; this.forgiving = false; this.over = null;
    this.el.getAnimations().forEach(a => a.cancel());
    this.el.style.opacity = '0'; await sleep(rand(3500, 7000)); if (!this.alive) return;
    const b = bounds(); this.left = Math.random() < .5; this.x = this.left ? b.x1 + 70 : b.x0 - 70; this.y = rand(b.y0 + 60, b.y1); this.draw(); this.el.style.opacity = '';
    this._resume?.();
  }
  async loop() {
    await sleep(rand(300, 1500));
    while (this.alive) {
      await this.waitFree(); if (!this.alive) break;
      const b = bounds();
      // came off-screen through scrolling: walk back in from the side
      if (this.y < b.y0 - 40 || this.y > b.y1 + 40) { this.x = this.x < innerWidth / 2 ? b.x0 - 70 : b.x1 + 70; this.y = rand(b.y0 + 40, b.y1); this.draw(); }
      if (this.x < b.x0 - 10 || this.x > b.x1 + 10) await this.moveTo(Math.min(b.x1, Math.max(b.x0, this.x)) + (this.x < b.x0 ? rand(20, 120) : -rand(20, 120)), this.y);
      const r = Math.random(), canPush = !knocked && cats.indexOf(this) >= 0;
      try {
        if (r < .26) await this.wander();
        else if (r < .44) await this.play();
        else if (r < .56) await this.scratch();
        else if (r < .66) { this.pose(pick(['sit', 'groom'])); await sleep(rand(1800, 3800)); }
        else if (r < .74) { this.say(pick(hooks.t('catMeows').split('|')), pick(['meow', 'mew', 'mrrp'])); await sleep(rand(900, 1800)); }
        else if (r < .84 && canPush) await this.push();
        else { this.pose('sit'); await sleep(rand(2200, 5000)); }
      } catch (e) { console.warn('cat', e); await sleep(1000); }
      await sleep(rand(400, 1400));
    }
  }
  async wander() { const b = bounds(); await this.moveTo(rand(b.x0, b.x1), rand(b.y0 + 30, b.y1)); this.pose(Math.random() < .5 ? 'sit' : 'groom'); await sleep(rand(1200, 2600)); }
  async goBeside(el) {
    const r = docRect(el), b = bounds(), side = this.x < r.left + r.width / 2 ? -1 : 1;
    const tx = Math.min(b.x1, Math.max(b.x0, side < 0 ? r.left - 26 : r.right + 26)), ty = Math.min(b.y1, Math.max(b.y0, r.bottom));
    await this.moveTo(tx, ty); this.left = side > 0; this.draw(); this.apply(); return r;
  }
  async play() {
    const el = pick(visibleTargets(PLAY_SEL)); if (!el) return this.wander();
    await this.goBeside(el); await this.waitFree(); if (!el.isConnected) return;
    this.pose('crouch'); await sleep(rand(400, 900)); this.pose('bat');
    for (let i = 0; i < 3; i++) { el.classList.remove('cat-bumped'); void el.offsetWidth; el.classList.add('cat-bumped'); const ic = el.querySelector('.ic'); if (ic) hooks.playIcon(ic); await sleep(420); }
    el.classList.remove('cat-bumped'); if (Math.random() < .5) this.say(pick(hooks.t('catMeows').split('|')), 'mrrp');
    this.pose('sit'); await sleep(rand(600, 1400));
  }
  async scratch() {
    const b = bounds(), el = Math.random() < .6 ? pick(visibleTargets(PLAY_SEL)) : null;
    if (el) await this.goBeside(el); else await this.moveTo(rand(b.x0, b.x1), rand(b.y0 + 30, b.y1));
    await this.waitFree(); this.pose('scratch'); if (Sound.on) Sound.scratch();
    await sleep(900); scratchMark(this.x + (this.left ? -34 : 34), this.y - 56, this.left); await sleep(500); this.pose('sit'); await sleep(rand(500, 1200));
  }
  async push() {
    const el = pick(visibleTargets(PUSH_SEL)); if (!el || knocked) return this.play();
    knocked = { el, cat: this };
    const r = await this.goBeside(el); await this.waitFree();
    if (!el.isConnected || el.getBoundingClientRect().bottom > innerHeight) { knocked = null; return; }
    this.pose('push');
    await el.animate([{ transform: 'none' }, { transform: `rotate(${this.left ? -3 : 3}deg) translateX(${this.left ? -4 : 4}px)` }, { transform: 'none' }, { transform: `rotate(${this.left ? -5 : 5}deg) translateX(${this.left ? -8 : 8}px)` }], { duration: 700, easing: 'ease-in-out' }).finished.catch(() => {});
    // fall: a fixed-position clone tumbles off-screen while the original keeps its space, invisible
    const vr = el.getBoundingClientRect(), clone = el.cloneNode(true), cs = getComputedStyle(el);
    clone.classList.add('fall-clone'); Object.assign(clone.style, { left: vr.left + 'px', top: vr.top + 'px', width: vr.width + 'px', height: vr.height + 'px', color: cs.color, background: cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? '' : cs.backgroundColor, borderRadius: cs.borderRadius, fontSize: cs.fontSize, fontFamily: cs.fontFamily, fontWeight: cs.fontWeight });
    document.body.append(clone); el.style.visibility = 'hidden';
    if (Sound.on) Sound.meow(this.pitch, 'oops');
    const dir = this.left ? -1 : 1;
    clone.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${dir * 30}px,-18px) rotate(${dir * 8}deg)`, offset: .18 }, { transform: `translate(${dir * 90}px,${innerHeight - vr.top + 160}px) rotate(${dir * 48}deg)` }], { duration: 1150, easing: 'cubic-bezier(.45,0,.85,.55)', fill: 'forwards' }).finished.then(() => clone.remove()).catch(() => clone.remove());
    await sleep(380);
    // jump into the empty spot and look sorry
    const rr = docRect(el);
    await this.moveTo(rr.left + rr.width / 2, Math.min(rr.bottom, rr.top + rr.height / 2 + H / 2));
    this.left = !this.left; this.draw(); this.sorry = true; this.over = 'sorry'; this.apply();
    await sleep(500); this.say(hooks.t('catSorry'), 'sorry');
    await new Promise(res => { this._resume = res; });
  }
  remove() { this.alive = false; this._resume?.(); this.el.remove(); }
}
function mist(x, y) {
  const m = document.createElement('div'); m.className = 'mist'; m.style.left = x + 'px'; m.style.top = y + 'px';
  let html = '';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, d = rand(26, 52); html += `<i style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 10}px;--s:${rand(22, 40)}px;--d:${rand(0, .12)}s"></i>`; }
  for (let i = 0; i < 7; i++) { const a = rand(0, Math.PI * 2), d = rand(30, 64); html += `<b style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 16}px;--d:${rand(.05, .3)}s"></b>`; }
  m.innerHTML = html; layer.append(m); setTimeout(() => m.remove(), 1400);
}
function scratchMark(x, y, flip) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 46 40'); s.setAttribute('class', 'scratchmark');
  s.innerHTML = '<path d="M8 4q10 14 6 32"/><path d="M19 2q10 15 6 34"/><path d="M30 4q10 14 6 32"/>';
  s.style.left = (x - 23) + 'px'; s.style.top = (y - 20) + 'px'; if (flip) s.style.transform = 'scaleX(-1)';
  s.style.rotate = rand(-14, 14) + 'deg'; layer.append(s); marks.push(s);
  setTimeout(() => { s.style.opacity = '0'; setTimeout(() => { s.remove(); marks = marks.filter(m => m !== s); }, 1500); }, rand(5000, 8000));
}

export const Cats = {
  init(h) { hooks = { ...hooks, ...h }; },
  set({ on, sound, count }) {
    Sound.on = !!sound; if (on) Sound.ensure();
    const want = on ? Math.max(1, Math.min(3, count || 1)) : 0;
    if (want && !layer) { layer = document.createElement('div'); layer.className = 'cats'; document.body.append(layer); }
    if (!want) {
      if (knocked?.el) knocked.el.style.visibility = ''; knocked = null;
      cats.forEach(c => c.remove()); cats = []; marks.forEach(m => m.remove()); marks = []; document.querySelectorAll('.fall-clone').forEach(c => c.remove());
      layer?.remove(); layer = null; enabled = false; return;
    }
    enabled = true;
    while (cats.length > want) { const c = cats.pop(); if (knocked?.cat === c) { knocked.el.style.visibility = ''; knocked = null; } c.remove(); }
    const used = new Set(cats.map(c => c.v));
    while (cats.length < want) { const v = pick(VARIANTS.filter(x => !used.has(x))); used.add(v); cats.push(new Cat(v, cats.length)); }
  },
  act(name, i = 0) { const c = cats[i]; if (c && typeof c[name] === 'function') return c[name](); }, // for testing
  sample() { Sound.ensure(); Sound.meow(560, 'meow'); },
  get enabled() { return enabled; }
};
