// Residency Log — playful cats (optional; More → Fun).
// • Drawn cats with two poses (side-view standing/walking, 3/4 sitting), jointed legs, chained tail.
// • Real recorded cat sounds (CC0, see sounds/CREDITS.md); every cat gets its own pitch.
// • Cats join one by one over time. Tap a cat → it startles and runs off screen. Stroke it → it purrs.
// • Any UI element — buttons, chips, rows, whole cards — can be batted, scratched or pushed off screen.
//   The cat that pushed it sits in its place looking sorry; tap or pet it and a magical smoke billows,
//   the element is put back underneath, and only then the smoke clears.

const VARIANTS = [
  { body: '#f2a547', dark: '#d07a26', light: '#ffe7c4', iris: '#86c440', pat: 'tabby' },
  { body: '#a7b0ba', dark: '#737d88', light: '#eff1f3', iris: '#f2c14e', pat: 'tabby' },
  { body: '#33313b', dark: '#1d1c23', light: '#4c4a56', iris: '#ffd23f', pat: '' },
  { body: '#f8f5f0', dark: '#ddd4c7', light: '#ffffff', iris: '#5aa9ea', pat: '' },
  { body: '#fbf2e3', dark: '#e3d4be', light: '#ffffff', iris: '#8cc152', pat: 'calico' },
  { body: '#efe1c8', dark: '#5e4636', light: '#faf3e6', iris: '#4aa3e0', pat: 'points' },
  { body: '#c9b8a6', dark: '#8f7a66', light: '#f3ebe2', iris: '#c9a227', pat: 'tabby' }
];
// Every visible UI element can be played with; larger blocks (whole cards) are fair game too.
const TARGETS = '.card,.hero,.group,.tile,.entry,.chip,.btn,.ib,.stat,.rcard,.day,.rowbtn,.search,.skincard,.month,.sec-h h2,.legend,.cal-nav h2,.signbox,.refl,.foot';
const W = 84, H = 66, FEET = 63, REACH = { x: 32, y: -15 };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- drawing ---------------- */
function eyeAlmond(x, y, r, iris) {
  return `<g class="eye-n" style="--eo:${x}px ${y}px"><path d="M${x - r} ${y}Q${x} ${y - r * 1.25} ${x + r} ${y}Q${x} ${y + r * 1.25} ${x - r} ${y}Z" fill="${iris}" stroke="#1d1d24" stroke-width=".9"/><ellipse cx="${x + .5}" cy="${y}" rx="${r * .36}" ry="${r * .82}" fill="#111"/><circle cx="${x - r * .3}" cy="${y - r * .38}" r="${r * .27}" fill="#fff"/><path d="M${x - r - .4} ${y - .5}Q${x} ${y - r * 1.4} ${x + r + .4} ${y - .5}" stroke="#1d1d24" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>`;
}
function catSVG(v) {
  const B = v.body, D = v.dark, L = v.light, P = '#f6a8b8', ear = v.pat === 'points' ? D : B, leg = v.pat === 'points' ? D : B, tail = v.pat === 'points' ? D : B;
  const tabbyS = v.pat === 'tabby' ? `<g stroke="${D}" stroke-width="3.2" stroke-linecap="round" fill="none" opacity=".85"><path d="M56 43q3 7 1 13"/><path d="M66 42q3 8 1 14"/><path d="M76 42.5q3 7 1 13"/><path d="M46 47q4 6 3 11"/></g>` : '';
  const calicoS = v.pat === 'calico' ? `<path d="M44 52c4-10 16-12 22-6-2 8-14 12-22 6z" fill="#e8913a"/><path d="M74 44c6-4 14-2 16 4-6 4-12 4-16-4z" fill="#38343e"/>` : '';
  const tabbyT = v.pat === 'tabby' ? `<g stroke="${D}" stroke-width="2.4" stroke-linecap="round" opacity=".85"><path d="M48 70q6 2 8 8M46 79q6 1 9 6M58 62q5 0 8 4"/></g>` : '';
  const calicoT = v.pat === 'calico' ? `<path d="M42 72c4-8 14-8 18-2-4 6-12 8-18 2z" fill="#e8913a"/><path d="M60 58c5-3 11-1 12 4-5 3-9 2-12-4z" fill="#38343e"/>` : '';
  const headStripe = v.pat === 'tabby' ? `<g stroke="${D}" stroke-width="2.2" stroke-linecap="round" opacity=".85"><path d="M110 24v4.5M114.5 23v5.5M119 24v4.5"/></g>` : v.pat === 'calico' ? `<path d="M98 34c2-9 9-12 15-11-5 4-7 9-7 15z" fill="#e8913a"/>` : '';
  const headStripeS = v.pat === 'tabby' ? `<g stroke="${D}" stroke-width="2.2" stroke-linecap="round" opacity=".85"><path d="M79 22v4.5M83.5 21v5.5M88 22v4.5"/></g>` : v.pat === 'calico' ? `<path d="M65 34c2-9 9-13 16-12-5 4-7 10-7 16z" fill="#e8913a"/>` : '';
  const muz = v.pat === 'points' ? '#8b6d58' : L;
  const whisk = (x, y, d) => `<g stroke="rgba(60,40,35,.5)" stroke-width=".85" stroke-linecap="round"><path d="M${x} ${y}l${13 * d}-3M${x} ${y + 2}l${13 * d} .6"/></g>`;
  return `<svg viewBox="0 0 140 110" aria-hidden="true">
  <g class="sp stand">
    <ellipse class="shadow" cx="70" cy="104.5" rx="38" ry="3.4"/>
    <g class="t1"><path d="M36 54Q27 49 22 39" stroke="${tail}" stroke-width="7.6" stroke-linecap="round" fill="none"/>
      <g class="t2"><path d="M22 39Q18 31 22 24" stroke="${tail}" stroke-width="6.8" stroke-linecap="round" fill="none"/>
        <g class="t3"><path d="M22 24Q24 16 30 13" stroke="${tail}" stroke-width="6" stroke-linecap="round" fill="none"/></g></g></g>
    <g class="fh"><path d="M41 58C40 69 44 78 50 80l3-2c2-8 2-16-1-20z" fill="${D}"/><g class="low"><rect x="46.5" y="77" width="7" height="24" rx="3.5" fill="${D}"/><ellipse cx="51.5" cy="101" rx="5.6" ry="2.9" fill="${D}"/></g></g>
    <g class="ff"><rect x="86.5" y="60" width="7.6" height="23" rx="3.8" fill="${D}"/><g class="low"><rect x="86.6" y="79" width="7.2" height="22" rx="3.6" fill="${D}"/><ellipse cx="91.8" cy="101" rx="5.6" ry="2.9" fill="${D}"/></g></g>
    <g class="torso"><path class="ol" d="M36 56C34 44 50 39 66 41.5c14 1.5 26-2 34 4.5 8 6 6 20-2 24.5-10 5-28 4.5-42 4.5-12 0-18-8-20-19z" fill="${B}"/>
      <path d="M52 70c12 6 32 6 44-1-6 6-26 8-42 5z" fill="${L}"/>${tabbyS}${calicoS}</g>
    <g class="nh"><path class="ol" d="M33 57C31 69 37 80 46 82l4-3c2-9 0-19-4-24z" fill="${leg}"/><g class="low"><rect class="ol" x="42" y="78" width="8" height="23" rx="4" fill="${leg}"/><ellipse cx="47" cy="101.2" rx="6.2" ry="3.1" fill="${L}"/></g></g>
    <g class="nf"><rect class="ol" x="91" y="60" width="8.6" height="23" rx="4.3" fill="${leg}"/><g class="low"><rect class="ol" x="91.2" y="79" width="8" height="22" rx="4" fill="${leg}"/><ellipse cx="96.7" cy="101.2" rx="6.2" ry="3.1" fill="${L}"/></g></g>
    <g class="head">
      <g class="ear"><path class="ol" d="M100 33Q100 20 104 13q6 6 9 12z" fill="${ear}"/><path d="M102.6 29q.4-8 2.4-12.5 3.5 4 5 8z" fill="${P}"/></g>
      <g class="ear"><path class="ol" d="M116 23q5-7 11-11 2 9 1 19z" fill="${ear}"/><path d="M118.6 23.5q3.4-5 7-7.7 1.3 6.2.9 12.2z" fill="${P}"/></g>
      <path class="ol" d="M97 41c-1-12 7-19 16-19 10 0 18 7 18 17 0 9-6 15-16 16-10 1-17-5-18-14z" fill="${B}"/>${headStripe}
      <ellipse cx="121" cy="45.2" rx="8.4" ry="5.6" fill="${muz}"/>
      <ellipse cx="106" cy="45.5" rx="3.6" ry="2.2" fill="${P}" opacity=".5"/>
      ${eyeAlmond(109, 37, 3.9, v.iris)}${eyeAlmond(122, 36, 3.6, v.iris)}
      <path d="M124.8 41.4h3.5l-1.75 2.2z" fill="#ee7d95"/>
      <path class="mouth-n" d="M126.5 43.6q-1.4 2.6-4 1.8M126.5 43.6q1.2 2.4 3.4 1.6" stroke="#4a3330" stroke-width="1.1" fill="none" stroke-linecap="round"/>
      ${whisk(128, 45, 1)}
    </g>
  </g>
  <g class="sp sit">
    <ellipse class="shadow" cx="74" cy="104.5" rx="34" ry="3.4"/>
    <path d="M50 94C32 98 36 107 56 105c16-1 30-2 40-4" stroke="${tail}" stroke-width="7.4" stroke-linecap="round" fill="none"/>
    <g class="stip"><path d="M95 101.2c4-.6 8-1.4 12-3.4" stroke="${tail}" stroke-width="6.6" stroke-linecap="round" fill="none"/></g>
    <g class="chest">
      <ellipse class="ol" cx="60" cy="84" rx="22" ry="20" fill="${B}"/>${tabbyT}${calicoT}
      <rect x="74" y="66" width="8" height="36" rx="4" fill="${D}"/><ellipse cx="78.5" cy="101.6" rx="5.6" ry="3" fill="${D}"/>
      <path class="ol" d="M46 98c-6-18 4-40 26-46 18-4 28 12 26 30-1 10-4 16-10 18z" fill="${B}"/>
      <path d="M80 58c10 2 14 16 10 34-6 3-12-4-12-17 0-8 0-14 2-17z" fill="${L}"/>
    </g>
    <g class="snf"><rect class="ol" x="85" y="64" width="8.6" height="38" rx="4.3" fill="${leg}"/><ellipse cx="89.8" cy="101.6" rx="6.2" ry="3.2" fill="${L}"/></g>
    <g class="head">
      <g class="ear l"><path class="ol" d="M68 30Q67 17 71 10q7 6 11 12z" fill="${ear}"/><path d="M70.5 27q-.5-8 2-12.5 4 4 6.5 8z" fill="${P}"/></g>
      <g class="ear r"><path class="ol" d="M90 22q5-7 12-11 1 9-1 19z" fill="${ear}"/><path d="M92.5 22.5q4-5 7.5-7.7.6 6.2-.4 12.2z" fill="${P}"/></g>
      <path class="ol" d="M64 39c-1-12 8-19 19-19 12 0 21 7 21 19 0 10-8 17-20 17-12 0-19-6-20-17z" fill="${B}"/>${headStripeS}
      <ellipse cx="85" cy="45.6" rx="9" ry="6" fill="${muz}"/>
      <ellipse cx="72.5" cy="45.5" rx="3.8" ry="2.3" fill="${P}" opacity=".5"/><ellipse cx="97.5" cy="45.5" rx="3.6" ry="2.2" fill="${P}" opacity=".5"/>
      ${eyeAlmond(77, 37, 4.4, v.iris)}${eyeAlmond(92, 37, 4.4, v.iris)}
      <g class="eye-s"><circle cx="77" cy="38" r="6.4" fill="#1b1b24"/><circle cx="74.6" cy="35.6" r="2.4" fill="#fff"/><circle cx="79.3" cy="40.4" r="1.1" fill="#fff"/><path d="M72.2 41.8q4.8 3.2 9.6 0" stroke="#9fd3ff" stroke-width="1.3" fill="none"/>
        <circle cx="92" cy="38" r="6.4" fill="#1b1b24"/><circle cx="89.6" cy="35.6" r="2.4" fill="#fff"/><circle cx="94.3" cy="40.4" r="1.1" fill="#fff"/><path d="M87.2 41.8q4.8 3.2 9.6 0" stroke="#9fd3ff" stroke-width="1.3" fill="none"/></g>
      <path class="brows" d="M70.5 29.6 80 27.2M89 27.2l9.5 2.4" stroke="#3a2a22" stroke-width="1.8" stroke-linecap="round"/>
      <g class="eye-h" stroke="#2a2026" stroke-width="2" fill="none" stroke-linecap="round"><path d="M73 38q4-5 8 0"/><path d="M88 38q4-5 8 0"/></g>
      <path d="M83.2 41.8h3.6l-1.8 2.2z" fill="#ee7d95"/>
      <path class="mouth-n" d="M85 44q-1.6 2.8-4.2 1.8M85 44q1.6 2.8 4.2 1.8" stroke="#4a3330" stroke-width="1.1" fill="none" stroke-linecap="round"/>
      <path class="mouth-s" d="M80.6 49q2.2-2 4.4 0t4.4 0" stroke="#4a3330" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      <path class="mouth-h" d="M81 46q4 5 8 0z" fill="#e9707f" stroke="#4a3330" stroke-width="1"/>
      <ellipse class="tongue" cx="85.5" cy="48.4" rx="2.4" ry="3" fill="#f07a92"/>
      ${whisk(93, 46, 1)}${whisk(77, 46, -1)}
    </g>
  </g></svg>`;
}

/* ---------------- real recorded sounds ---------------- */
const Sound = {
  on: true, ctx: null, master: null, bufs: {}, loading: null,
  ensure() {
    if (!this.on) return null;
    try {
      if (!this.ctx) { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ctx.createGain(); this.master.gain.value = .8; this.master.connect(this.ctx.destination); }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.load(); return this.ctx;
    } catch { return null; }
  },
  load() {
    if (this.loading || !this.ctx) return this.loading;
    const files = { meow1: 'sounds/meow1.wav', meow2: 'sounds/meow2.wav', meow3: 'sounds/meow3.wav', yelp: 'sounds/yelp.wav', mew: 'sounds/mew.wav', purr: 'sounds/purr.wav' };
    this.loading = Promise.all(Object.entries(files).map(async ([k, u]) => { try { const ab = await (await fetch(u)).arrayBuffer(); this.bufs[k] = await new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)); } catch (e) { console.warn('cat sound', k, e); } }));
    return this.loading;
  },
  play(name, rate = 1, vol = .9) {
    const c = this.ensure(), b = this.bufs[name]; if (!c || !b) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g).connect(this.master); s.start();
  },
  // Pitch is changed by playback speed, so it is kept within ±10 % — enough to tell cats apart
  // without squeezing a meow short. kind: 'any' (the cat's own voice), 'mew' (soft, apologetic), 'yelp' (startled).
  meow(pitch, kind = 'any', voice = 'meow1') {
    const r = Math.max(.88, Math.min(1.1, pitch * rand(.98, 1.02)));
    if (kind === 'mew') return this.play('mew', Math.max(.88, r * .95), .7);
    if (kind === 'yelp') return this.play('yelp', r, .85);
    this.play(kind === 'any' ? (Math.random() < .7 ? voice : pick(['meow1', 'meow2', 'meow3'])) : kind, r);
  },
  purr() {
    const c = this.ensure(), b = this.bufs.purr; if (!c || !b) return () => {};
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = rand(.94, 1.04);
    g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.95, c.currentTime + .25);
    s.connect(g).connect(this.master); s.start();
    return () => { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .35); s.stop(t + .4); };
  },
  noise(dur) { const c = this.ctx, b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; },
  scratch() { // claws on fabric (an effect, not a voice)
    const c = this.ensure(); if (!c) return;
    for (let i = 0; i < 7; i++) { const t = c.currentTime + i * .12, s = this.noise(.07), bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = rand(2600, 4400); bp.Q.value = 1.1; g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + .07); s.connect(bp).connect(g).connect(this.master); s.start(t); }
  },
  poof() { // soft whoosh with a sparkle for the magical smoke
    const c = this.ensure(); if (!c) return; const t = c.currentTime, s = this.noise(.9), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(3800, t + .7); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .12); g.gain.exponentialRampToValueAtTime(.001, t + .9);
    s.connect(bp).connect(g).connect(this.master); s.start(t);
    [1318, 1760, 2093, 2637].forEach((f, i) => { const o = c.createOscillator(), og = c.createGain(), tt = t + .55 + i * .07; o.type = 'sine'; o.frequency.value = f; og.gain.setValueAtTime(.0001, tt); og.gain.exponentialRampToValueAtTime(.035, tt + .02); og.gain.exponentialRampToValueAtTime(.0001, tt + .5); o.connect(og).connect(this.master); o.start(tt); o.stop(tt + .52); });
  },
  thud() { const c = this.ensure(); if (!c) return; const t = c.currentTime + .05, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(50, t + .25); g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(this.master); o.start(t); o.stop(t + .32); }
};

/* ---------------- engine ---------------- */
// every element currently knocked down, each with the one cat that did it (that cat — and only it — apologises for it)
const mine = cat => fallen.find(k => k.cat === cat && !k.wild) || null;
const wildOf = cat => fallen.filter(k => k.cat === cat && k.wild);
// a lone cat (the count is set to 1): cries for friends away from Settings, and goes a bit wild if left alone
const lone = { since: 0, cries: 0, lastPlea: 0, scrolled: false };
const isLonely = () => enabled && maxCats === 1 && cats.length === 1;
const onSettings = () => { const v = document.querySelector('#vMore'); return !!v && !v.hidden; };
const drop = k => { fallen = fallen.filter(x => x !== k); };
const isFallen = el => fallen.some(k => k.el === el || k.el.contains(el) || el.contains(k.el));
let fiddler = null, lastFiddle = 0, minusLessons = 0;   // settings mischief: who is pressing, when, and how often '−' cost a friend
let fx = null, layer = null, cats = [], hooks = { t: k => k, playIcon: () => {} }, fallen = [], marks = [], maxCats = 0, joinTimer = null, enabled = false;
const busy = () => document.hidden || !!document.querySelector('.sheet.on, .dlg') || !document.querySelector('#viewer')?.classList.contains('hide');
const tabTop = () => document.querySelector('.tabbar')?.getBoundingClientRect().top ?? innerHeight;
const bounds = () => ({ x0: W / 2 + 4, x1: innerWidth - W / 2 - 4, y0: scrollY + 120, y1: scrollY + Math.min(innerHeight, tabTop()) - 6 });
const docRect = el => { const r = el.getBoundingClientRect(); return { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY, width: r.width, height: r.height, cx: r.left + scrollX + r.width / 2, cy: r.top + scrollY + r.height / 2 }; };
function candidates(forPush) {
  return [...document.querySelectorAll(TARGETS)].filter(el => {
    if (el.closest('.sheet,.cat,.fall-clone,.viewer,.dlg,.cats,.cat-fx,.top,.tabbar') || el.style.visibility === 'hidden' || isFallen(el)) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 16 || r.bottom <= 60 || r.top >= innerHeight || r.right < 0 || r.left > innerWidth) return false;
    if (forPush && r.top < 0) return false;
    return true;
  });
}

/* The "how many cats" control (More tab). Cats only touch it while it is on screen, so the person sees it happen. */
function onScreen(el) { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.top > 70 && r.bottom < tabTop() - 4 && r.left >= 0 && r.right <= innerWidth; }
function catControl() {
  const row = document.querySelector('#catN'); if (!onScreen(row)) return null;
  const sel = row.querySelector('[aria-pressed="true"]')?.dataset.n;
  if (sel === '1') return { sel: '#catN [data-n="3"]', kind: 'three' };          // a lone cat calls two friends
  const step = document.querySelector('#catStep');
  if (step && onScreen(step)) {
    // mostly '+'; every time '−' made a friend leave, they get warier of it
    const pPlus = Math.min(.95, .68 + minusLessons * .09);
    return Math.random() < pPlus ? { sel: '#catStep [data-d="1"]', kind: 'plus' } : { sel: '#catStep [data-d="-1"]', kind: 'minus' };
  }
  return { sel: '#catN [data-n="c"]', kind: 'custom' };                             // 2 or 3 cats: discover "Custom"
}
const wantsToFiddle = () => !fiddler && Date.now() - lastFiddle > 2600 && !busy() && !!catControl();

class Cat {
  constructor(v) {
    this.v = v; this.tok = 0; this.mode = null; this.pitch = rand(.92, 1.08); this.voice = pick(['meow1', 'meow2', 'meow3']); this.left = false; this.pose = 'sit'; this.face = ''; this.hold = false; this.alive = true; this.away = false; this.born = Date.now();
    this.el = document.createElement('div'); this.el.innerHTML = catSVG(v); layer.append(this.el);
    this.enterFromEdge(); this.setPose('walk'); this.bind(); this.loop();
  }
  enterFromEdge() { const b = bounds(); this.left = Math.random() < .5; this.x = this.left ? innerWidth + W : -W; this.y = rand(b.y0 + 40, b.y1); this.draw(); }
  draw() { this.el.style.transform = `translate(${this.x - W / 2}px,${this.y - FEET}px)`; }
  setPose(p) { this.pose = p; this.paint(); }
  setFace(f) { this.face = f; this.paint(); }
  paint() {
    const sit = ['sit', 'groom', 'bat', 'sorry'].includes(this.pose) || this.face === 'happy';
    this.el.className = `cat ${sit ? 'is-sit' : 'is-stand'} ${this.pose}${this.face ? ' f-' + this.face : ''}${this.pose === 'groom' ? ' f-lick' : ''}${this.left ? ' left' : ''}`;
  }
  async waitFree() { while (this.alive && (this.hold || this.mode || busy())) await sleep(200); }
  interrupt() { this.tok++; }
  async walkIn() {           // always comes back fully into view, from a screen edge
    const b = bounds(); this.enterFromEdge(); this.el.style.opacity = '';
    await this.moveTo(this.left ? b.x1 - rand(10, 120) : b.x0 + rand(10, 120), this.y, { jumpOK: false, force: true });
  }
  async moveTo(tx, ty, { run = false, jumpOK = true, force = false } = {}) {
    if (!this.alive) return; const tk = this.tok;
    const dx = tx - this.x, dy = ty - this.y, dist = Math.hypot(dx, dy); if (dist < 2) return;
    if (Math.abs(dx) > 2) this.left = dx < 0;
    const jump = jumpOK && Math.abs(dy) > 40;
    if (jump) { this.setPose('crouch'); await sleep(run ? 120 : 380); this.setPose('jump'); } else this.setPose(run ? 'run' : 'walk');
    const sx = this.x, sy = this.y, speed = run ? .42 : .095, dur = jump ? Math.min(800, Math.max(380, dist * 1.25)) : dist / speed, arc = jump ? 30 + Math.abs(dy) * .3 : 0;
    let t = 0, last = performance.now();
    await new Promise(res => {
      const step = now => {
        if (!this.alive || tk !== this.tok) return res();
        const dt = Math.min(50, now - last); last = now; if (force || !(this.hold || busy())) t += dt;
        const p = Math.min(1, t / dur);
        this.x = sx + dx * p; this.y = sy + dy * p - (jump ? arc * 4 * p * (1 - p) : 0); this.draw();
        if (p < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    if (tk !== this.tok) return;
    if (jump) { this.setPose('crouch'); await sleep(120); }
    this.setPose('sit');
  }
  say(text, kind = 'any', action) {
    const b = document.createElement('div'); b.className = 'meow' + (action ? ' plea' : ''); b.textContent = text;
    if (action) { const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = action.label; btn.onclick = e => { e.stopPropagation(); b.remove(); action.run(); }; b.append(btn); }
    b.style.visibility = 'hidden'; layer.append(b);
    // measure, then sit fully above the cat's head (or below her when there's no room above), tail pointing at her
    const w = b.offsetWidth, h = b.offsetHeight, head = this.y - FEET, topLimit = scrollY + 64;
    const left = Math.max(scrollX + 6, Math.min(scrollX + innerWidth - w - 6, this.x - Math.min(28, w / 2)));
    const below = head - h - 10 < topLimit;
    b.style.left = left + 'px'; b.style.top = (below ? this.y + 8 : head - h - 10) + 'px';
    b.style.setProperty('--ax', Math.max(10, Math.min(w - 22, this.x - left - 6)) + 'px'); if (below) b.classList.add('below');
    b.style.visibility = '';
    const life = action ? 6500 : 1750;
    setTimeout(() => b.classList.add('bye'), life - 320); setTimeout(() => b.remove(), life);
    try { if (Sound.on) Sound.meow(this.pitch, kind === 'meow1' || kind === 'meow2' ? 'any' : kind, this.voice); } catch {}
  }
  /* ---- the lone cat ---- */
  async plead() {
    lone.lastPlea = Date.now(); lone.cries++;
    this.setPose('sit'); this.setFace('sorry');
    this.say(hooks.t('catLonely'), 'mew', { label: hooks.t('catTakeMe'), run: () => hooks.goSettings?.() });
    await sleep(1600); if (Sound.on && this.alive) Sound.meow(this.pitch, 'mew');
    await sleep(1800); if (this.face === 'sorry' && !this.sorry) this.setFace('');
  }
  // tapping the wild cat puts back everything she knocked down
  async restoreAll() {
    const ks = wildOf(this); if (!ks.length || this.mode === 'restore') return;
    this.mode = 'restore'; this.interrupt(); this.setPose('sit'); this.setFace('sorry');
    if (Sound.on) Sound.poof();
    ks.forEach((k, i) => setTimeout(() => { if (k.el.isConnected) smoke(docRect(k.el)); setTimeout(() => { k.el.getAnimations().forEach(a => a.cancel()); k.el.style.visibility = ''; drop(k); }, 560); }, i * 160));
    await sleep(560 + ks.length * 160 + 900);
    this.say(hooks.t('catSorry'), 'mew'); this.setFace(''); lone.cries = 0; lone.since = Date.now();
    await sleep(1200); this.mode = null;
  }
  hearts(n = 3) {
    for (let i = 0; i < n; i++) setTimeout(() => {
      const h = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); h.setAttribute('viewBox', '0 0 24 24'); h.setAttribute('class', 'heart');
      h.innerHTML = '<path d="M12 21s-7.5-4.6-9.6-9.4C.9 8 3.2 4 7 4c2.1 0 3.6 1.1 5 3 1.4-1.9 2.9-3 5-3 3.8 0 6.1 4 4.6 7.6C19.5 16.4 12 21 12 21z" fill="#ff6b8b"/>';
      h.style.left = (this.x + rand(-16, 16)) + 'px'; h.style.top = (this.y - FEET + rand(4, 18)) + 'px'; h.style.setProperty('--dx', rand(-16, 16) + 'px'); layer.append(h); setTimeout(() => h.remove(), 1150);
    }, i * 150);
  }
  /* ---- interaction: tap = runs off, stroke = purr; sorry cat: tap or stroke = magical smoke ---- */
  bind() {
    let down = null, moved = 0, lx = 0, ly = 0, hover = 0, stop = null, hv;
    const startPet = () => { if (this.face === 'happy' || this.mode) return; this.hold = true; this.setFace('happy'); this.hearts(2); if (Sound.on) stop = Sound.purr(); };
    const endPet = () => { if (stop) { stop(); stop = null; } setTimeout(() => { if (this.face === 'happy') this.setFace(''); this.hold = false; }, 450); };
    this.el.addEventListener('pointerdown', e => { e.stopPropagation(); Sound.ensure(); down = true; moved = 0; lx = e.clientX; ly = e.clientY; this.el.setPointerCapture(e.pointerId); });
    this.el.addEventListener('pointermove', e => {
      const d = Math.hypot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY;
      if (down) { moved += d; if (moved > 22) { if (this.sorry) return this.forgive(); startPet(); if (Math.random() < .06) this.hearts(1); } }
      else if (e.pointerType === 'mouse') { hover += d; if (hover > 150) { hover = 0; if (this.sorry) return this.forgive(); startPet(); clearTimeout(hv); hv = setTimeout(endPet, 650); } }
    });
    const up = () => { if (!down) return; down = null; if (this.sorry) return this.forgive(); if (wildOf(this).length) { endPet(); return this.restoreAll(); } if (this.mode) return; if (moved <= 22) { endPet(); this.flee(); } else endPet(); };
    this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', up);
  }
  async flee() {
    if (this.mode || this.sorry) return;
    this.interrupt(); this.mode = 'away'; this.hold = false;
    { const k = mine(this); if (k && !this.sorry) { k.el.getAnimations().forEach(x => x.cancel()); k.el.style.visibility = ''; drop(k); } }
    if (Sound.on) Sound.meow(this.pitch, 'yelp');
    this.setFace(''); this.setPose('startle');
    const y0 = this.y; for (let i = 0; i <= 8; i++) { this.y = y0 - 14 * Math.sin(Math.PI * i / 8); this.draw(); await sleep(22); } this.y = y0; this.draw();
    const goLeft = this.x < innerWidth / 2; this.left = goLeft;
    await this.moveTo(goLeft ? -W : innerWidth + W, this.y, { run: true, jumpOK: false, force: true });
    this.el.style.opacity = '0';
    await sleep(rand(8000, 16000)); if (!this.alive) return;   // hides for a little while…
    while (busy() && this.alive) await sleep(400);
    await this.walkIn(); this.say(pick(hooks.t('catMeows').split('|')), 'meow1');   // …then strolls back in
    this.mode = null;
  }
  /* ---- precise contact: the forepaw lands on the element's edge ---- */
  placeFor(el) {
    const r = docRect(el), b = bounds();
    const tryX = side => side === 'L' ? r.left + 5 - REACH.x : r.right - 5 + REACH.x;
    let side = this.x < r.cx ? 'L' : 'R', x = tryX(side);
    if (x < b.x0 || x > b.x1) { side = side === 'L' ? 'R' : 'L'; x = tryX(side); }
    if (x < b.x0 || x > b.x1) { side = 'L'; x = Math.max(b.x0, Math.min(b.x1, r.left + W / 2 + 8)); } // wide element: stand on it, paw on it
    const y = Math.min(b.y1, Math.max(b.y0, r.bottom));
    return { x, y, faceLeft: side === 'R', r, contact: { x: x + (side === 'R' ? -REACH.x : REACH.x), y: y + REACH.y } };
  }
  pawTap(c) { const p = document.createElement('div'); p.className = 'pawtap'; p.style.left = c.x + 'px'; p.style.top = c.y + 'px'; layer.append(p); setTimeout(() => p.remove(), 480); }
  async play() {
    const tk = this.tok;
    const el = pick(candidates(false)); if (!el) return this.wander();
    const pl = this.placeFor(el); await this.moveTo(pl.x, pl.y); if ((tk !== this.tok)) return;
    this.left = pl.faceLeft; this.setPose('crouch'); await sleep(rand(450, 900)); await this.waitFree(); if (!el.isConnected || (tk !== this.tok)) return;
    this.setPose('bat'); const dir = pl.faceLeft ? -1 : 1;
    for (let i = 0; i < 3; i++) {
      await sleep(190); if (tk !== this.tok) return; this.pawTap(this.placeFor(el).contact);
      el.animate([{ transform: 'none' }, { transform: `translateX(${dir * 6}px) rotate(${dir * 1.6}deg)` }, { transform: `translateX(${dir * -2}px) rotate(${dir * -.6}deg)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.7,.4,1.4)' });
      const ic = el.querySelector('.ic'); if (ic) hooks.playIcon(ic); await sleep(370);
    }
    if (Math.random() < .45) this.say(pick(hooks.t('catMeows').split('|')), 'meow2');
    this.setPose('sit'); await sleep(rand(700, 1600));
  }
  async scratch() {
    const tk = this.tok;
    const el = Math.random() < .75 ? pick(candidates(false)) : null; let mark;
    if (el) { const pl = this.placeFor(el); await this.moveTo(pl.x, pl.y); this.left = pl.faceLeft; mark = { x: pl.contact.x, y: pl.contact.y - 24 }; }
    else { const b = bounds(); await this.moveTo(rand(b.x0, b.x1), rand(b.y0 + 40, b.y1)); mark = { x: this.x + (this.left ? -30 : 30), y: this.y - 48 }; }
    if ((tk !== this.tok)) return; await this.waitFree(); if (tk !== this.tok) return; this.setPose('scratch'); if (Sound.on) Sound.scratch();
    await sleep(850); scratchMark(mark.x, mark.y, this.left); await sleep(450); this.setPose('sit'); await sleep(rand(500, 1200));
  }
  async wander() {const tk = this.tok;  const b = bounds(); await this.moveTo(rand(b.x0, b.x1), rand(b.y0 + 30, b.y1)); if ((tk !== this.tok)) return; this.setPose(pick(['sit', 'sit', 'groom'])); await sleep(rand(1400, 3200)); }
  /* ---- push it off the screen, then own up to it ---- */
  async push(wild = false) {
    const tk = this.tok;
    const el = pick(candidates(true)); if (!el || (!wild && mine(this)) || (wild && wildOf(this).length >= 6)) return this.play();
    const k = { el, cat: this, wild }; fallen.push(k);
    const pl = this.placeFor(el); await this.moveTo(pl.x, pl.y); await this.waitFree();
    if ((tk !== this.tok) || !el.isConnected) { drop(k); return; }
    this.left = pl.faceLeft; this.setPose('push'); const dir = pl.faceLeft ? -1 : 1;
    this.pawTap(pl.contact);
    await el.animate([{ transform: 'none' }, { transform: `translateX(${dir * 5}px)` }, { transform: `translateX(${dir * 3}px)` }, { transform: `translateX(${dir * 11}px) rotate(${dir}deg)` }, { transform: `translateX(${dir * 9}px) rotate(${dir}deg)` }, { transform: `translateX(${dir * 18}px) rotate(${dir * 2.5}deg)` }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {});
    if ((tk !== this.tok)) { el.getAnimations().forEach(a => a.cancel()); drop(k); return; }
    const vr = el.getBoundingClientRect(), cs = getComputedStyle(el), clone = el.cloneNode(true);
    el.getAnimations().forEach(a => a.cancel());
    clone.classList.add('fall-clone');
    Object.assign(clone.style, { left: vr.left + 'px', top: vr.top + 'px', width: vr.width + 'px', height: vr.height + 'px', color: cs.color, backgroundColor: cs.backgroundColor, backgroundImage: cs.backgroundImage, borderRadius: cs.borderRadius, boxShadow: cs.boxShadow, border: cs.border, font: cs.font, padding: cs.padding, display: cs.display === 'inline' ? 'inline-block' : cs.display, transformOrigin: dir > 0 ? '100% 100%' : '0 100%' });
    fx.append(clone); el.style.visibility = 'hidden';
    const fall = innerHeight - vr.top + 220;
    clone.animate([
      { transform: 'translate(0,0) rotate(0)' },
      { transform: `translate(${dir * 10}px,2px) rotate(${dir * 16}deg)`, offset: .22 },
      { transform: `translate(${dir * 40}px,${fall * .3}px) rotate(${dir * 50}deg)`, offset: .55 },
      { transform: `translate(${dir * 80}px,${fall}px) rotate(${dir * 95}deg)` }
    ], { duration: 1300, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' }).finished.then(() => clone.remove()).catch(() => clone.remove());
    setTimeout(() => Sound.on && Sound.thud(), 1150);
    if (wild) { await sleep(500); this.setPose('sit'); this.say(pick(hooks.t('catWild').split('|')), 'yelp'); await sleep(rand(500, 1100)); return; }   // no apology — she's bored and alone
    await sleep(420); if (Sound.on) Sound.meow(this.pitch, 'yelp');
    const r = docRect(el), b = bounds();
    const ty = r.height > 70 ? r.cy + 38 : r.bottom;
    await this.moveTo(Math.max(b.x0, Math.min(b.x1, r.cx)), Math.max(b.y0, Math.min(document.documentElement.scrollHeight - 8, ty)));
    if (tk !== this.tok) return;   // shooed away mid-jump: the element was already put back
    this.sorry = true; this.setPose('sorry'); this.setFace('sorry');
    await sleep(450); this.say(hooks.t('catSorry'), 'mew');
    this._sorryNag = setInterval(() => { if (this.sorry && !busy() && Math.random() < .5) this.say(hooks.t('catSorry'), 'mew'); }, 14000);
    await new Promise(res => { this._resume = res; });
  }
  async forgive() {
    if (!this.sorry || this.mode === 'forgive') return; this.mode = 'forgive'; clearInterval(this._sorryNag);
    const k = mine(this), el = k ? k.el : null;
    const r = el && el.isConnected ? docRect(el) : { left: this.x - 40, top: this.y - 64, width: 80, height: 64 };
    if (Sound.on) Sound.poof();
    smoke(r);
    await sleep(560);                       // smoke now fully covers the spot
    this.el.style.opacity = '0';            // the cat vanishes under it
    if (el) el.style.visibility = '';       // the element is back, still hidden by the smoke
    if (k) drop(k);
    await sleep(1500);                      // the smoke clears and unveils the element
    this.sorry = false; this.setFace(''); this.setPose('sit');
    await sleep(rand(4000, 8000)); if (!this.alive) return;
    while (busy() && this.alive) await sleep(400);
    await this.walkIn(); this.say(pick(hooks.t('catMeows').split('|')), 'meow1');   // the same cat comes back
    this.mode = null; this._resume?.();
  }
  /* ---- settings mischief: press the cat-count buttons for real ---- */
  async fiddle() {
    const tk = this.tok, plan = catControl(); if (!plan || fiddler) return;
    fiddler = this;
    try {
      let el = document.querySelector(plan.sel); if (!el) return;
      const pl = this.placeFor(el); await this.moveTo(pl.x, pl.y); if (tk !== this.tok) return;
      this.left = pl.faceLeft; this.setPose('crouch'); await sleep(rand(500, 950)); await this.waitFree(); if (tk !== this.tok) return;
      el = document.querySelector(plan.sel); if (!onScreen(el)) return;                 // the row may have re-rendered meanwhile
      const before = document.querySelector('#catStep output')?.textContent;
      this.setPose('bat'); await sleep(180); this.pawTap(this.placeFor(el).contact);
      el.animate([{ transform: 'none' }, { transform: 'scale(.9)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      lastFiddle = Date.now(); el.click();
      await sleep(420); if (!this.alive) return;
      if (plan.kind === 'minus' && before !== document.querySelector('#catStep output')?.textContent) {
        minusLessons++; this.setPose('startle'); this.say(hooks.t('catMinus'), 'yelp'); await sleep(900);
      } else if (plan.kind === 'plus' && before === document.querySelector('#catStep output')?.textContent) {
        lastFiddle = Date.now() + 20000; this.say(hooks.t('catMeows').split('|')[1]); await sleep(700);   // '+' did nothing (already the most): puzzled, then bored of it
      } else if (plan.kind === 'plus' || plan.kind === 'three') { this.setFace('happy'); this.say(hooks.t('catPlus'), 'any'); await sleep(900); this.setFace(''); }
      else { this.say(pick(hooks.t('catMeows').split('|'))); await sleep(600); }
      this.setPose('sit'); await sleep(rand(600, 1300));
    } finally { if (fiddler === this) fiddler = null; }
  }
  // asked to go home (the cat count went down): trot off the screen, then disappear
  async leave() {
    this.interrupt(); this.mode = 'away'; this.hold = false; this.setFace('');
    const goLeft = this.x < innerWidth / 2; this.left = goLeft; this.setPose('walk');
    await this.moveTo(goLeft ? -W : innerWidth + W, this.y, { jumpOK: false, force: true });
    this.remove();
  }
  async loop() {
    this.mode = 'enter'; await this.walkIn(); this.mode = null; this.say(pick(hooks.t('catMeows').split('|')));
    while (this.alive) {
      await this.waitFree(); if (!this.alive) break;
      const b = bounds();
      if (this.y < b.y0 - 60 || this.y > b.y1 + 60 || this.x < b.x0 - 8 || this.x > b.x1 + 8) { this.mode = 'enter'; await this.walkIn(); this.mode = null; }
      const r = Math.random(), veteran = Date.now() - this.born > 20000, nx = this._next; this._next = null;
      try {
        if (isLonely()) {
          if (!lone.since) lone.since = Date.now();
          if (onSettings()) {
            const row = document.querySelector('#catN');
            if (row && !onScreen(row) && !lone.scrolled) { lone.scrolled = true; this.say(hooks.t('catHere'), 'any'); row.scrollIntoView({ behavior: 'smooth', block: 'center' }); await sleep(900); }
          } else lone.scrolled = false;
        } else { lone.since = 0; lone.cries = 0; lone.scrolled = false; }
        const wild = isLonely() && !onSettings() && (lone.cries >= 3 || Date.now() - lone.since > 45000);
        if (nx && typeof this[nx] === 'function') await this[nx]();
        else if (isLonely() && !onSettings() && Date.now() - lone.lastPlea > (wild ? 22000 : 14000)) await this.plead();
        else if (wild && Math.random() < .6 && !busy()) await this.push(true);
        else if (wantsToFiddle() && (catControl()?.kind === 'three' || Math.random() < .6)) await this.fiddle();
        else if (r < .24) await this.wander();
        else if (r < .5) await this.play();
        else if (r < .62) await this.scratch();
        else if (r < .74) { this.setPose(pick(['sit', 'groom'])); await sleep(rand(1800, 4000)); }
        else if (r < .82) { this.setPose('sit'); this.say(pick(hooks.t('catMeows').split('|'))); await sleep(rand(1000, 2000)); }
        else if (r < .93 && veteran && !mine(this) && !isLonely()) await this.push();   // others may already have knocked something down — that's fine (a lone cat only goes wild, below)
        else { this.setPose('sit'); await sleep(rand(2500, 5000)); }
      } catch (e) { console.warn('cat', e); await sleep(1000); }
      await sleep(rand(300, 1200));
    }
  }
  remove() { this.alive = false; clearInterval(this._sorryNag); this._resume?.(); this.el.remove(); }
}

function smoke(r) {
  const s = document.createElement('div'); s.className = 'smoke';
  const pad = 26; Object.assign(s.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
  const w = r.width + pad * 2, h = r.height + pad * 2, size = Math.max(56, Math.min(150, Math.sqrt(w * h) / 2.1));
  const cols = Math.max(2, Math.ceil(w / (size * .55))), rows = Math.max(2, Math.ceil(h / (size * .55)));
  let html = '';
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = (i + .5) / cols * w + rand(-8, 8), y = (j + .5) / rows * h + rand(-8, 8);
    html += `<i style="--x:${x}px;--y:${y}px;--s:${size * rand(.85, 1.25)}px;--d:${rand(0, .18)}s;--r:${rand(-40, 40)}deg;--dx:${(x - w / 2) * .5}px;--dy:${(y - h / 2) * .4 - rand(20, 50)}px"></i>`;
  }
  for (let k = 0; k < Math.min(26, 8 + cols * rows / 2); k++) html += `<b style="--x:${rand(0, w)}px;--y:${rand(0, h)}px;--d:${rand(.2, 1.3)}s"></b>`;
  s.innerHTML = html; layer.append(s); setTimeout(() => s.remove(), 2800);
}
function scratchMark(x, y, flip) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 46 40'); s.setAttribute('class', 'scratchmark');
  s.innerHTML = '<path d="M8 4q10 14 6 32"/><path d="M19 2q10 15 6 34"/><path d="M30 4q10 14 6 32"/>';
  s.style.left = (x - 23) + 'px'; s.style.top = (y - 20) + 'px'; if (flip) s.style.transform = 'scaleX(-1)';
  s.style.rotate = rand(-14, 14) + 'deg'; layer.append(s); marks.push(s);
  setTimeout(() => { s.style.opacity = '0'; setTimeout(() => { s.remove(); marks = marks.filter(m => m !== s); }, 1500); }, rand(5000, 8000));
}
function addCat() {
  if (!enabled || cats.length >= maxCats) return;
  // every coat once, then repeats (custom counts can exceed the 7 coats)
  const used = new Set(cats.map(c => c.v)), free = VARIANTS.filter(v => !used.has(v));
  cats.push(new Cat(pick(free.length ? free : VARIANTS))); joinTimer = null; scheduleJoin();
}
// cats walk in one after another, a few seconds apart; a pending arrival is never postponed by later settings changes
function scheduleJoin() {
  if (!enabled || cats.length >= maxCats) { clearTimeout(joinTimer); joinTimer = null; return; }
  if (!joinTimer) joinTimer = setTimeout(addCat, rand(3500, 8000));
}

export const Cats = {
  init(h) { hooks = { ...hooks, ...h }; },
  set({ on, sound, count }) {
    Sound.on = !!sound; if (on && sound) Sound.ensure();
    maxCats = on ? Math.max(1, Math.min(12, Math.round(count) || 1)) : 0;
    if (!on) {
      enabled = false; clearTimeout(joinTimer); joinTimer = null;
      fallen.forEach(k => { k.el.getAnimations().forEach(a => a.cancel()); k.el.style.visibility = ''; }); fallen = [];
      cats.forEach(c => c.remove()); cats = []; marks.forEach(m => m.remove()); marks = [];
      document.querySelectorAll('.fall-clone').forEach(c => c.remove()); layer?.remove(); layer = null; fx?.remove(); fx = null; return;
    }
    if (!layer) { layer = document.createElement('div'); layer.className = 'cats'; document.body.append(layer); }
    if (!fx) { fx = document.createElement('div'); fx.className = 'cat-fx'; document.body.append(fx); }
    enabled = true;
    while (cats.length > maxCats) {
      let i = cats.length - 1; if (cats[i] === fiddler && i > 0) i--;   // the cat that pressed '−' stays to see what it did
      const [c] = cats.splice(i, 1); for (const k of fallen.filter(k => k.cat === c)) { k.el.getAnimations().forEach(a => a.cancel()); k.el.style.visibility = ''; drop(k); }
      if (fiddler === c) fiddler = null; c.leave();
    }
    if (!cats.length) addCat(); else scheduleJoin();   // the first cat arrives now, the rest join over time
  },
  sample() { Sound.ensure(); Sound.load()?.then(() => Sound.meow(1, 'meow1')); },
  act(name, i = 0) { const c = cats[i]; if (c) c._next = name; },   // testing hook: queued as the cat's next action
  add() { const m = maxCats; maxCats = Math.max(maxCats, cats.length + 1); addCat(); maxCats = m; },    // testing hook
  get count() { return cats.length; }
};
export { catSVG, VARIANTS };
