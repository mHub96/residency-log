// Residency Log — playful cats (optional; More → Fun).
// • Drawn cats with two poses (side-view standing/walking, 3/4 sitting), jointed legs, chained tail.
// • Real recorded cat sounds (CC0, see sounds/CREDITS.md); every cat gets its own pitch.
// • Cats join one by one over time. Tap a cat → it startles and runs off screen. Stroke it → it purrs.
// • Any UI element — buttons, chips, rows, whole cards — can be batted, scratched or pushed off screen.
//   The cat that pushed it sits in its place looking sorry; tap or pet it and a magical smoke billows,
//   the element is put back underneath, and only then the smoke clears.

const ALIEN_SVG = `<svg viewBox="0 0 120 110" overflow="visible">
        <g class="al-body"><path d="M60 6C48 18 34 30 30 46c-3 12-2 24 2 34l-6 8 9-2-2 12 8-9 2 11 6-10 5 12 4-12 5 12 4-11 6 10 2-12 8 9-2-12 9 2-6-8c4-10 5-22 2-34C86 30 72 18 60 6z" fill="#0b0609"/>
          <path d="M34 34l-10-8 6 12-12-2 13 8M86 34l10-8-6 12 12-2-13 8M48 14l-6-10 2 12M72 14l6-10-2 12" stroke="#0b0609" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
          <path d="M57 22l3-10 3 10-1 20h-4z" fill="#ff2e6e"/><path d="M59 33l1-3 1 3-1 3z" fill="#0b0609"/>
          <path d="M32 50l5-6h46l5 6-7 14H39z" fill="#ff2e6e" stroke="#7a0f33" stroke-width="2"/><path d="M38 50h44" stroke="#ffd0de" stroke-width="1.6" opacity=".55"/>
          <path class="al-iris" d="M43 70l5 7-5 7-3-7z" fill="#ff2e6e"/><path class="al-iris" d="M77 70l3 7-3 7-5-7z" fill="#ff2e6e"/>
          <circle cx="44" cy="74" r="1.2" fill="#fff"/><circle cx="76" cy="74" r="1.2" fill="#fff"/>
          <path d="M22 18l6 6-8-2zM98 14l-5 7 8-3z" fill="#0b0609"/></g>
        <g class="al-arm2"><path d="M4 58l8-8 10 2 4 10-2 14-6 6-2-6-4 4-1-7-6 3 3-8-5-2 5-4z" fill="#0b0609"/><ellipse cx="14" cy="62" rx="3" ry="5" fill="#ff2e6e"/></g>
        <g class="al-arm"><path d="M116 58l-8-8-10 2-4 10 2 14 6 6 2-6 4 4 1-7 6 3-3-8 5-2-5-4z" fill="#0b0609"/><ellipse cx="106" cy="62" rx="3" ry="5" fill="#ff2e6e"/></g></svg>`;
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
  gun() { // a short cartoon "rat-a-tat": bright crack + low punch
    const c = this.ensure(); if (!c) return; const t = c.currentTime;
    const s = this.noise(.09), hp = c.createBiquadFilter(), g = c.createGain(); hp.type = 'bandpass'; hp.frequency.value = rand(1400, 2200); hp.Q.value = .7;
    g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + .08); s.connect(hp).connect(g).connect(this.master); s.start(t);
    const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(45, t + .09);
    og.gain.setValueAtTime(.2, t); og.gain.exponentialRampToValueAtTime(.001, t + .1); o.connect(og).connect(this.master); o.start(t); o.stop(t + .11);
  },
  growl(scared) { // a low, wobbly alien rumble (or a squeak when it gets caught)
    const c = this.ensure(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), lf = c.createOscillator(), lg = c.createGain(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(scared ? 380 : 120, t); o.frequency.exponentialRampToValueAtTime(scared ? 900 : 55, t + (scared ? .3 : .7));
    lf.frequency.value = scared ? 30 : 9; lg.gain.value = scared ? 40 : 18; lf.connect(lg).connect(o.frequency);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = scared ? 2400 : 700;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .05); g.gain.exponentialRampToValueAtTime(.001, t + (scared ? .35 : .8));
    o.connect(f).connect(g).connect(this.master); o.start(t); lf.start(t); o.stop(t + .85); lf.stop(t + .85);
  },
  whack() { this.thud(); const c = this.ensure(); if (!c) return; const t = c.currentTime, s = this.noise(.06), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 2600; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .06); s.connect(f).connect(g).connect(this.master); s.start(t); },
  boom() { const c = this.ensure(); if (!c) return; const t = c.currentTime, s = this.noise(1.2), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + 1); g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.1); s.connect(f).connect(g).connect(this.master); s.start(t);
    const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + .5); og.gain.setValueAtTime(.35, t); og.gain.exponentialRampToValueAtTime(.001, t + .6); o.connect(og).connect(this.master); o.start(t); o.stop(t + .62); },
  cannon() { this.boom(); },
  laser() { const c = this.ensure(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(240, t + .14); g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + .15); o.connect(g).connect(this.master); o.start(t); o.stop(t + .16); },
  squirt() { const c = this.ensure(); if (!c) return; const t = c.currentTime, s = this.noise(.08), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'highpass'; f.frequency.value = 3000; g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .08); s.connect(f).connect(g).connect(this.master); s.start(t); },
  shotgun() { this.gun(); this.gun(); this.thud(); },
  sniper() { this.gun(); const c = this.ensure(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(200, t + .4); g.gain.setValueAtTime(.05, t + .05); g.gain.exponentialRampToValueAtTime(.001, t + .45); o.connect(g).connect(this.master); o.start(t); o.stop(t + .46); },
  thoomp() { this.thud(); },
  rocket() { const c = this.ensure(); if (!c) return; const t = c.currentTime, s = this.noise(.7), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(2400, t + .6); g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); s.connect(f).connect(g).connect(this.master); s.start(t); },
  engine() { const c = this.ensure(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 48; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05, t + .3); g.gain.exponentialRampToValueAtTime(.001, t + 2.2); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + 2.3); },
  glass() { // tinkle of cracking glass
    const c = this.ensure(); if (!c) return; const t = c.currentTime;
    const s = this.noise(.35), hp = c.createBiquadFilter(), g = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 3500; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); s.connect(hp).connect(g).connect(this.master); s.start(t);
    for (let i = 0; i < 5; i++) { const o = c.createOscillator(), og = c.createGain(), tt = t + .03 + i * rand(.02, .06); o.type = 'sine'; o.frequency.value = rand(3000, 6500); og.gain.setValueAtTime(.0001, tt); og.gain.exponentialRampToValueAtTime(.03, tt + .005); og.gain.exponentialRampToValueAtTime(.0001, tt + .25); o.connect(og).connect(this.master); o.start(tt); o.stop(tt + .26); }
  },
  thud() { const c = this.ensure(); if (!c) return; const t = c.currentTime + .05, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(50, t + .25); g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(this.master); o.start(t); o.stop(t + .32); }
};

/* ---------------- engine ---------------- */
// every element currently knocked down, each with the one cat that did it (that cat — and only it — apologises for it)
const mine = cat => fallen.find(k => k.cat === cat && !k.wild) || null;
const wildOf = cat => fallen.filter(k => k.cat === cat && k.wild);
// a lone cat (the count is set to 1): cries for friends away from Settings, and goes a bit wild if left alone
const lone = { since: 0, cries: 0, lastPlea: 0, scrolled: false, mad: false, calm: false, pets: [], lastPlay: 0 };
const isLonely = () => enabled && maxCats === 1 && cats.length === 1;
const onSettings = () => { const v = document.querySelector('#vMore'); return !!v && !v.hidden; };
const drop = k => { fallen = fallen.filter(x => x !== k); };
const isFallen = el => fallen.some(k => k.el === el || k.el.contains(el) || el.contains(k.el));
let nextImp = Date.now() + rand(45000, 110000), kidnap = false;   // the impostor strikes now and then, one at a time
let lastRampage = 0, rampGap = 10000, partying = false, lastParty = Date.now() - 45000;
let brawling = false, lastBrawl = Date.now() - 25000;   // fights: one at a time, at least 40 s apart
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
    this.hush();   // a speech bubble never stays behind when she walks off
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
  say(text, kind = 'any', action, long) {
    const b = document.createElement('div'); b.className = 'meow' + (action ? ' plea' : '') + (long ? ' long' : ''); b.textContent = text;
    if (action) { const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = action.label; btn.onclick = e => { e.stopPropagation(); b.remove(); action.run(); }; b.append(btn); }
    b.style.visibility = 'hidden'; layer.append(b); (this.bubbles ||= new Set()).add(b);
    // measure, then sit fully above the cat's head (or below her when there's no room above), tail pointing at her
    const w = b.offsetWidth, h = b.offsetHeight, head = this.y - FEET, topLimit = scrollY + 64;
    const left = Math.max(scrollX + 6, Math.min(scrollX + innerWidth - w - 6, this.x - Math.min(28, w / 2)));
    const below = head - h - 10 < topLimit;
    b.style.left = left + 'px'; b.style.top = (below ? this.y + 8 : head - h - 10) + 'px';
    b.style.setProperty('--ax', Math.max(10, Math.min(w - 22, this.x - left - 6)) + 'px'); if (below) b.classList.add('below');
    b.style.visibility = '';
    const life = action ? 6500 : long || 1750;
    setTimeout(() => b.classList.add('bye'), life - 320); setTimeout(() => { b.remove(); this.bubbles?.delete(b); }, life);
    try { if (Sound.on) Sound.meow(this.pitch, kind === 'meow1' || kind === 'meow2' ? 'any' : kind, this.voice); } catch {}
  }
  /* ---- the impostor: a cat that was never a cat. It sheds its disguise, grabs a friend and makes off with her.
     Tap it before it leaves the screen and it drops her and flees alone. ---- */
  prey() {
    if (kidnap || brawling || partying || busy() || isLonely() || this.mode || this.sorry || mine(this) || fiddler === this) return null;
    const b = bounds(), ok = c => c !== this && c.alive && !c.mode && !c.hold && !c.sorry && !mine(c) && fiddler !== c && c.x > b.x0 - 4 && c.x < b.x1 + 4 && c.y > b.y0 - 20 && c.y < b.y1 + 20;
    const o = cats.filter(ok); return o.length ? o.sort((a, c) => Math.abs(a.x - this.x) - Math.abs(c.x - this.x))[0] : null;
  }
  async impostor() {
    const v = this.prey(); if (!v) return;
    kidnap = true; nextImp = Infinity; this.mode = 'imp'; v.mode = 'taken'; v.interrupt(); v.hush();
    const b = bounds(); let al = null, rescued = false;
    try {
      // stroll up beside her like any cat would
      const side = this.x < v.x ? -1 : 1;
      await this.moveTo(Math.max(b.x0, Math.min(b.x1, v.x + side * 58)), v.y, { jumpOK: false, force: true });
      this.left = side > 0; this.setPose('sit'); v.left = side < 0; v.setPose('sit'); await sleep(700);
      // the disguise glitches… and comes off
      this.el.classList.add('glitch'); if (Sound.on) Sound.growl(); await sleep(750);
      al = document.createElement('div'); al.className = 'alien' + (this.left ? ' left' : '');
      al.innerHTML = ALIEN_SVG;
      al.style.left = this.x + 'px'; al.style.top = this.y + 'px'; layer.append(al);
      this.el.style.visibility = 'hidden'; this.hush();
      al.animate([{ transform: 'translate(-50%,-100%) scale(.5,.2)', opacity: 0 }, { transform: 'translate(-50%,-100%) scale(1.15,1.1)', opacity: 1, offset: .6 }, { transform: 'translate(-50%,-100%) scale(1)' }], { duration: 420, easing: 'ease-out' });
      await sleep(420);
      // grab!
      if (Sound.on) Sound.meow(v.pitch, 'yelp');
      v.setPose('startle'); v.setFace('sorry'); v.say(pick(hooks.t('catHelp').split('|')), 'yelp', null, 1600);
      al.classList.add('run');
      al.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); rescued = true; });
      const A = { x: this.x, y: this.y }, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const carry = (now, vx) => { v.x = A.x - Math.sign(vx || 1) * 30; v.y = A.y - 30 - Math.abs(Math.sin(now / 90)) * 4; v.left = vx > 0; v.draw(); };
      const drop = async () => {   // she drops, lands on her feet, and is very relieved
        v.hush(); const y0 = A.y, sy = v.y; for (let i = 1; i <= 8; i++) { v.y = sy + (y0 - sy) * (i / 8) ** 2; v.draw(); await sleep(22); }
        v.setPose('sit'); v.setFace('happy'); v.hearts(3); await sleep(500); v.say(pick(hooks.t('catSaved').split('|')), 'any'); await sleep(1600); v.setFace(''); v.mode = null;
      };
      // runs on its own little feet; returns when it reaches the point, leaves the screen, gets tapped, or a chaser catches it
      const edgeX = () => A.x < innerWidth / 2 ? -90 : innerWidth + 90;
      const gone = () => A.x < -80 || A.x > innerWidth + 80;
      // everyone else gives chase
      const chasers = cats.filter(c => c !== this && c !== v && c.alive && !c.sorry && fiddler !== c && c.mode !== 'away' && c.mode !== 'party' && c.mode !== 'fight');
      chasers.forEach(c => { c.interrupt(); c.hush(); c.mode = 'chase'; c.setFace('mad'); c.setPose('run'); c.spd = window.__chaseSpd || rand(.17, .235); });
      if (chasers.length) setTimeout(() => chasers[0].alive && chasers[0].say(pick(hooks.t('catChase').split('|')), 'yelp'), 300);
      let outcome = await new Promise(res => {
        let last = performance.now(), helpAt = last + 1800, tgt = null, retarget = 0, fleeing = !chasers.length;
        const chaseEnd = last + rand(6500, 10000), b0 = bounds();
        const pickTgt = () => {   // the spot farthest from the cats chasing it
          let best = null, bd = -1;
          for (let i = 0; i < 8; i++) { const p = { x: rand(b0.x0 + 10, b0.x1 - 10), y: rand(b0.y0 + 60, b0.y1) }; const d = Math.min(...chasers.map(c => Math.hypot(c.x - p.x, c.y - p.y))); if (d > bd) { bd = d; best = p; } }
          return best;
        };
        const step = now => {
          if (!al.isConnected || !this.alive) return res('gone');
          const dt = busy() ? 0 : Math.min(50, now - last); last = now;
          if (rescued) return res('tapped');
          if (!fleeing && now > chaseEnd) fleeing = true;
          let gx, gy, sp;
          if (fleeing) { gx = edgeX(); gy = A.y; sp = .24; }
          else { if (!tgt || now > retarget || Math.hypot(tgt.x - A.x, tgt.y - A.y) < 12) { tgt = pickTgt(); retarget = now + rand(800, 1300); } gx = tgt.x; gy = tgt.y; sp = .21; }
          const dx = gx - A.x, dy = gy - A.y, dd = Math.hypot(dx, dy) || 1, vx = dx / dd;
          A.x += vx * sp * dt; A.y += dy / dd * sp * dt;
          al.style.left = A.x + 'px'; al.style.top = A.y + 'px'; al.classList.toggle('left', vx < 0);
          carry(now, vx);
          if (now > helpAt) { helpAt = now + 2300; v.say(pick(hooks.t('catHelp').split('|')), 'yelp', null, 1400); }
          for (const c of chasers) {
            if (!c.alive) continue;
            const cx = A.x - c.x, cy = A.y - c.y, cd = Math.hypot(cx, cy) || 1;
            if (cd < 32) return res('caught');
            c.x += cx / cd * c.spd * dt; c.y += cy / cd * c.spd * dt; c.left = cx < 0; c.draw();
          }
          if (fleeing && gone()) return res('gone');
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      const calm = () => chasers.forEach(c => { if (c.face === 'mad') c.setFace(''); c.setPose('sit'); });
      const runOff = async (speed, withHer) => {   // straight for the nearest edge
        al.classList.remove('scared'); al.classList.add('run'); const tx = edgeX(); al.classList.toggle('left', tx < A.x);
        let last = performance.now();
        await new Promise(res => { const step = now => { if (!al.isConnected) return res(); const dt = busy() ? 0 : Math.min(50, now - last); last = now; A.x += Math.sign(tx - A.x) * speed * dt; al.style.left = A.x + 'px'; if (withHer) carry(now, tx - A.x); if (gone()) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); });
      };
      if (outcome === 'tapped') { al.classList.add('scared'); if (Sound.on) Sound.growl(true); drop(); calm(); await runOff(.5, false); }
      else if (outcome === 'caught') {
        // the fight: real cats on one side, the impostor on the other
        const team = chasers.filter(c => c.alive), win = team.length + 1 > 4 && Math.random() < .7;   // more than 4 cats (counting the one it grabbed) usually beat it — not always
        [al, v.el, ...team.map(c => c.el)].forEach(e => { e.style.visibility = 'hidden'; }); v.hush(); team.forEach(c => c.hush());
        await dustUp(A.x, A.y - 30, [...team.map(c => c.v), { body: '#5b2d83', dark: '#2a1240', light: '#7d4bab' }], [v, ...team]);
        team.forEach((c, i) => { const ang = i / Math.max(1, team.length) * Math.PI * 2; c.x = A.x + Math.cos(ang) * 70; c.y = Math.max(bounds().y0 + 40, Math.min(bounds().y1, A.y + Math.sin(ang) * 30)); c.left = c.x > A.x; c.draw(); c.el.style.visibility = ''; });
        calm();
        if (win) {   // they win: the impostor is sent flying, she is free
          rescued = true; v.x = A.x; v.y = A.y; v.draw(); v.el.style.visibility = ''; al.style.visibility = ''; al.classList.add('scared');
          if (Sound.on) Sound.growl(true);
          const fx_ = (A.x < innerWidth / 2 ? -1 : 1) * innerWidth * .8;
          al.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `${fx_ * .5}px -${innerHeight * .5}px`, rotate: '540deg', offset: .6 }, { translate: `${fx_}px -${innerHeight}px`, rotate: '900deg' }], { duration: reduced ? 600 : 1100, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
          v.setPose('sit'); v.setFace('happy'); v.hearts(4);
          team.forEach((c, i) => setTimeout(() => { if (!c.alive) return; c.setFace('happy'); c.say(pick(hooks.t('catCheer').split('|')), 'any', null, 1600); if (!reduced) c.el.animate([{ translate: '0 0' }, { translate: '0 -10px' }, { translate: '0 0' }], { duration: 420 }); }, 200 + i * 180));
          await sleep(900); v.say(pick(hooks.t('catSaved').split('|')), 'any'); await sleep(1800);
          team.forEach(c => c.face === 'happy' && c.setFace('')); v.setFace(''); v.mode = null;
        } else {   // it wins: off it goes with her, and the others are heartbroken
          v.el.style.visibility = ''; al.style.visibility = ''; team.forEach(c => dizzy(c));
          v.say(pick(hooks.t('catHelp').split('|')), 'yelp', null, 1400);
          await runOff(.3, true);
          for (const [i, c] of team.entries()) { if (!c.alive) continue; c.setPose('sit'); c.setFace('sorry'); cry(c); setTimeout(() => c.alive && c.say(pick(hooks.t('catCry').split('|')), 'mew', null, 2600), 300 + i * 700); }
          await sleep(4200 + team.length * 400); team.forEach(c => { if (c.face === 'sorry') c.setFace(''); });
        }
      }
      else { calm(); if (chasers.length) for (const [i, c] of chasers.entries()) { if (!c.alive) continue; c.setFace('sorry'); cry(c); setTimeout(() => c.alive && c.say(pick(hooks.t('catCry').split('|')), 'mew', null, 2600), 300 + i * 700); } if (chasers.length) { await sleep(4200 + chasers.length * 400); chasers.forEach(c => c.face === 'sorry' && c.setFace('')); } }
      chasers.forEach(c => { if (c.mode === 'chase') c.mode = null; c.el.style.visibility = ''; });
    } finally {
      al?.remove(); this.el.classList.remove('glitch');
      kidnap = false; nextImp = Date.now() + rand(60000, 150000);
      // the impostor is gone for good; so is the cat it carried off, unless she was rescued. New cats come to fill the gaps.
      const gone = [this]; if (!rescued && v.mode === 'taken') gone.push(v);
      for (const c of gone) { const i = cats.indexOf(c); if (i >= 0) cats.splice(i, 1); c.remove(); }
      scheduleJoin();
    }
  }
  /* ---- tea party (4 or more cats): they gather round a little table, sip tea and tell jokes ---- */
  guests() {
    if (partying || brawling || kidnap || Date.now() - lastParty < 75000 || busy() || this.mode || this.sorry || mine(this) || fiddler === this) return null;
    const b = bounds(), ok = c => c !== this && c.alive && !c.mode && !c.hold && !c.sorry && !mine(c) && fiddler !== c && c.x > b.x0 - 4 && c.x < b.x1 + 4;
    const g = cats.filter(ok).slice(0, 5); return g.length >= 3 ? g : null;
  }
  async teaParty() {
    const guests = this.guests(); if (!guests) return;
    const all = [this, ...guests], seats = all.length, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    partying = true; lastParty = Date.now();
    all.forEach(c => { c.mode = 'party'; if (c !== this) { c.interrupt(); c.hush(); } });
    const b = bounds(), tx = Math.max(b.x0 + 60, Math.min(b.x1 - 60, (b.x0 + b.x1) / 2 + rand(-30, 30))), ty = Math.max(b.y0 + 90, b.y1 - rand(60, 160));
    const tb = document.createElement('div'); tb.className = 'teatable'; tb.style.left = tx + 'px'; tb.style.top = ty + 'px';
    tb.innerHTML = `<svg viewBox="0 0 120 72"><ellipse cx="60" cy="69" rx="40" ry="3" fill="rgba(0,0,0,.18)"/><rect x="56" y="34" width="8" height="34" rx="3" fill="#8a5a2b"/><rect x="42" y="64" width="36" height="5" rx="2.5" fill="#6b4422"/><ellipse cx="60" cy="34" rx="52" ry="9" fill="#fff" stroke="#d6cbbb" stroke-width="1.2"/><path d="M8 34q4 12 12 9t12 4 12-4 12 5 12-5 12 4 12-4 12 5q6-4 6-14" fill="#fff" stroke="#d6cbbb" stroke-width="1.2"/><path d="M16 38q6 5 12 3M46 42q6 4 12 1M76 41q6 4 12 1" stroke="#f1b8c4" stroke-width="2" fill="none"/>
      <g transform="translate(44 6)"><path d="M4 24q-2-14 12-16 14 2 12 16z" fill="#7cc4c4" stroke="#3f7e7e" stroke-width="1.2"/><path d="M28 14q8 0 8 8" stroke="#3f7e7e" stroke-width="2.4" fill="none"/><path d="M4 16q-8-2-9 4" stroke="#3f7e7e" stroke-width="2.4" fill="none"/><circle cx="16" cy="6" r="2.6" fill="#3f7e7e"/><path d="M8 18h16" stroke="#fff" stroke-width="1.6" opacity=".7"/></g>
      <g transform="translate(14 21)"><ellipse cx="10" cy="11" rx="11" ry="3" fill="#eee"/><circle cx="5" cy="8" r="3.4" fill="#c98a4b"/><circle cx="11" cy="7" r="3.4" fill="#d9a066"/><circle cx="16" cy="8.5" r="3.4" fill="#c98a4b"/></g></svg><i class="steam"></i><i class="steam s2"></i>`;
    layer.append(tb); tb.animate([{ opacity: 0, transform: 'translate(-50%,-100%) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-100%) scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    const cups = [];
    try {
      // seats: alternate left and right of the table, nearest first
      const spots = all.map((_, i) => { const side = i % 2 ? 1 : -1, k = Math.floor(i / 2); return { x: tx + side * (82 + k * 62), y: ty + (k % 2 ? 10 : 0), faceLeft: side > 0 }; })
        .map(p => ({ ...p, x: Math.max(b.x0, Math.min(b.x1, p.x)) }));
      const order = [...all].sort((a, c) => a.x - c.x), sorted = [...spots].sort((a, c) => a.x - c.x);
      await Promise.all(order.map((c, i) => c.moveTo(sorted[i].x, sorted[i].y, { jumpOK: false, force: true }).then(() => { c.seat = sorted[i]; })));
      all.forEach(c => { c.left = c.seat?.faceLeft ?? c.x > tx; c.setPose('sit'); c.setFace('');
        const cup = document.createElement('div'); cup.className = 'teacup'; cup.innerHTML = '<svg viewBox="0 0 22 16"><ellipse cx="10" cy="14.5" rx="9" ry="1.6" fill="#e7dccd"/><path d="M3 4h14q0 9-7 9T3 4z" fill="#fff" stroke="#c9a7b0" stroke-width="1"/><path d="M17 6q4 0 3 3t-4 2" stroke="#c9a7b0" stroke-width="1.4" fill="none"/><ellipse cx="10" cy="4.4" rx="7" ry="1.4" fill="#b3743a"/></svg>';
        cup.style.left = (c.x + (c.left ? -22 : 22)) + 'px'; cup.style.top = (c.y - 26) + 'px'; if (c.left) cup.style.scale = '-1 1'; layer.append(cup); cups.push([c, cup]); });
      if (Sound.on) Sound.meow(this.pitch, 'any', this.voice);
      this.say(hooks.t('catTeaTime'), 'any'); await sleep(1600);
      const rounds = Math.round(rand(4, 7)), jokes = Array.from({ length: rounds }, nextJoke);
      for (let j = 0; j < rounds; j++) {
        if (!all.every(c => c.alive)) break;
        while (busy()) await sleep(400);
        const teller = all[j % all.length];
        teller.say(jokes[j], 'any', null, 4200); await sleep(3300);
        all.filter(c => c !== teller).forEach((c, i) => setTimeout(() => {
          if (!c.alive) return; c.setFace('happy'); c.say(pick(hooks.t('catLaughs').split('|')), 'any', null, 1500);
          if (!reduced) c.el.animate([{ translate: '0 0' }, { translate: '0 -6px' }, { translate: '0 0' }, { translate: '0 -4px' }, { translate: '0 0' }], { duration: 600 });
          setTimeout(() => c.face === 'happy' && c.setFace(''), 1400);
        }, 150 + i * 260));
        if (Sound.on) setTimeout(() => Sound.meow(pick(all).pitch, 'any'), 500);
        await sleep(1900);
        // a sip of tea between jokes
        for (const [c, cup] of cups) if (Math.random() < .6 && c.alive) cup.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `${c.left ? 8 : -8}px -10px`, rotate: `${c.left ? 22 : -22}deg`, offset: .4 }, { translate: `${c.left ? 8 : -8}px -10px`, rotate: `${c.left ? 22 : -22}deg`, offset: .7 }, { translate: '0 0', rotate: '0deg' }], { duration: 1300, easing: 'ease-in-out' });
        await sleep(1400);
      }
      this.say(pick(hooks.t('catTeaBye').split('|')), 'any'); await sleep(1500);
    } finally {
      cups.forEach(([, cup]) => cup.remove());
      tb.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-100%) scale(.7)' }], { duration: 300 }).finished.then(() => tb.remove()).catch(() => tb.remove());
      all.forEach(c => { c.seat = null; if (c.mode === 'party') c.mode = null; if (c.face === 'happy') c.setFace(''); });
      partying = false; lastParty = Date.now();
    }
  }
  /* ---- cartoon brawl: two cats vanish into a rolling dust cloud, paws, legs, tails and tools flying out ---- */
  rival() {
    if (brawling || partying || kidnap || Date.now() - lastBrawl < 40000 || busy() || isLonely() || this.sorry || mine(this) || fiddler === this) return null;
    const b = bounds(), ok = c => c !== this && c.alive && !c.mode && !c.hold && !c.sorry && !mine(c) && fiddler !== c && c.x > b.x0 && c.x < b.x1 && c.y > b.y0 - 20 && c.y < b.y1 + 20;
    const others = cats.filter(ok); if (!others.length) return null;
    return others.sort((a, c) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(c.x - this.x, c.y - this.y))[0];
  }
  async brawl() {
    const foe = this.rival(); if (!foe) return;
    brawling = true; lastBrawl = Date.now(); this.mode = foe.mode = 'fight'; foe.interrupt(); foe.hush();
    try {
      const b = bounds(), mx = Math.max(b.x0 + 40, Math.min(b.x1 - 40, (this.x + foe.x) / 2)), my = Math.max(b.y0 + 60, Math.min(b.y1, (this.y + foe.y) / 2));
      const meL = this.x <= foe.x, [l, r] = meL ? [this, foe] : [foe, this];
      await sleep(150);
      await Promise.all([l.moveTo(mx - 34, my, { run: true, jumpOK: false, force: true }), r.moveTo(mx + 34, my, { run: true, jumpOK: false, force: true })]);
      if (!this.alive || !foe.alive) return;
      l.left = false; r.left = true; l.setPose('crouch'); r.setPose('crouch'); l.setFace('mad'); r.setFace('mad');
      this.say(pick(hooks.t('catHiss').split('|')), 'yelp'); await sleep(650); this.hush();
      foe.say(pick(hooks.t('catHiss').split('|')), 'yelp'); await sleep(550); foe.hush();
      l.el.style.visibility = r.el.style.visibility = 'hidden';
      await dustUp(mx, my - 26, [l.v, r.v], [l, r]);
      [l.x, r.x] = [mx - 42, mx + 42]; l.y = r.y = my; l.draw(); r.draw();
      l.el.style.visibility = r.el.style.visibility = '';
      l.setFace(''); r.setFace(''); l.setPose('sit'); r.setPose('sit');
      const [win, lose] = Math.random() < .5 ? [l, r] : [r, l];
      lose.setFace('sorry'); dizzy(lose); win.setFace('happy');
      await sleep(900); win.say(pick(hooks.t('catWon').split('|')), 'any');
      lose.mode = null; lose.flee();
      await sleep(1100); win.setFace(''); win.setPose('groom'); await sleep(rand(1600, 2600));
    } finally {
      brawling = false; lastBrawl = Date.now();
      for (const c of [this, foe]) { c.el.style.visibility = ''; if (c.mode === 'fight') c.mode = null; if (c.face === 'mad') c.setFace(''); }
    }
  }
  /* ---- taming the furious lonely cat: pet her a few times and she melts, goes shy, rebuilds what she broke, then wants to play ---- */
  petWild() {
    const now = Date.now(); lone.pets = lone.pets.filter(t => now - t < 9000); lone.pets.push(now);
    this.hearts(1 + lone.pets.length); this.hush();
    if (lone.pets.length < 4) { this.say(hooks.t('catPetWild').split('|')[lone.pets.length - 1] || '…♡', 'mew'); if (Sound.on) { const st = Sound.purr(); setTimeout(() => st?.(), 1200); } return; }
    lone.pets = []; this.tame();
  }
  async tame() {
    this.interrupt(); this.holster(); this.hush(); this.mode = 'tame'; lone.calm = true; lone.mad = false; lone.lastPlay = Date.now();
    try {
      this.setPose('sit'); this.setFace('happy'); this.el.classList.add('blush'); this.hearts(5);
      this.say(pick(hooks.t('catShy').split('|')), 'mew', null, 2200); await sleep(2000);
      // she rebuilds everything she knocked down herself, brick by brick
      while (this.alive && lone.calm) {
        const todo = fixList().filter(el => !rebuilding.has(el)); if (!todo.length) break;
        const [el, r] = todo.map(e => [e, docRect(e)]).sort((a, b) => Math.hypot(a[1].cx - this.x, a[1].bottom - this.y) - Math.hypot(b[1].cx - this.x, b[1].bottom - this.y))[0], b = bounds(), side = r.cx > this.x ? -1 : 1;
        rebuilding.add(el);
        try {
          await this.moveTo(Math.max(b.x0, Math.min(b.x1, r.cx + side * Math.min(60, r.width / 2 + 20))), Math.max(b.y0, Math.min(b.y1, r.bottom + 34)), { run: true, jumpOK: false, force: true });
          this.left = r.cx < this.x; await rebuild(el, this);
        } finally { rebuilding.delete(el); }
      }
      this.el.classList.remove('blush'); this.setFace('happy'); this.setPose('sit');
      spawnYarn(this.x + (this.left ? -50 : 50), this.y - 10); lone.lastPlay = Date.now();
      this.say(pick(hooks.t('catPlayAsk').split('|')), 'any', null, 2200); await sleep(1200); this.setFace('');
    } finally { this.el.classList.remove('blush'); if (this.mode === 'tame') this.mode = null; }
  }
  // fetch: throw the ball (drag and let go) and she runs after it, brings it back to where you threw it from, and waits
  async fetchGame() {
    if (!yarn) spawnYarn(this.x + 50, this.y - 10);
    const y = yarn;
    if (y.dragging || y.speed() > .05 && !y.fetch) { this.setPose('sit'); this.left = y.x < this.x; this.paint(); await sleep(200); return; }
    if (y.fetch) {
      // run to the ball (it may still be rolling)
      this.setPose('run'); const tk = this.tok;
      const got = await new Promise(res => { let last = performance.now(); const step = now => { if (tk !== this.tok || !yarn || y.dragging) return res(false); const dt = Math.min(40, now - last); last = now; const dx = y.x - this.x, dy = (y.y + 14) - this.y, d = Math.hypot(dx, dy); if (d < 16) return res(true); const sp = .34; this.x += dx / d * Math.min(d, sp * dt); this.y += dy / d * Math.min(d, sp * dt); this.left = dx < 0; this.draw(); requestAnimationFrame(step); }; requestAnimationFrame(step); });
      if (!got) return;
      y.carried = this; y.fetch = false; if (Sound.on && Math.random() < .5) Sound.meow(this.pitch, 'any', this.voice);
      const back = y.from || { x: scrollX + innerWidth / 2, y: scrollY + innerHeight * .6 }, b = bounds();
      await this.moveTo(Math.max(b.x0, Math.min(b.x1, back.x)), Math.max(b.y0, Math.min(b.y1, back.y + 20)), { run: true, jumpOK: false, force: true });
      if (yarn === y && y.carried === this) { y.carried = null; y.vx = (this.left ? -1 : 1) * .05; y.vy = 0; }
      this.setPose('sit'); this.setFace('happy'); this.hearts(2); this.say(pick(hooks.t('catAgain').split('|')), 'any');
      await sleep(1400); this.setFace('');
      return;
    }
    // waiting for a throw: sometimes she pats the ball about by herself
    const d = Math.hypot(y.x - this.x, y.y + 14 - this.y), b = bounds();
    if (d > 70 || Math.random() < .25) {
      await this.moveTo(Math.max(b.x0, Math.min(b.x1, y.x + (y.x > this.x ? -26 : 26))), Math.max(b.y0, Math.min(b.y1, y.y + 14)), { jumpOK: false });
      if (yarn === y && !y.dragging && !y.carried) { this.left = y.x < this.x; this.setPose('bat'); y.vx = (this.left ? -1 : 1) * rand(.12, .3); y.vy = rand(-.08, .08); await sleep(500); }
    } else { this.left = y.x < this.x; this.setPose(pick(['sit', 'sit', 'crouch'])); await sleep(rand(900, 1600)); }
  }
  async sulk() {   // nobody played with her for too long: ball away, and she's furious again
    lone.calm = false; this.setFace('mad'); this.say(pick(hooks.t('catSulk').split('|')), 'yelp', null, 2000);
    if (yarn) { yarn.vx = (yarn.x < scrollX + innerWidth / 2 ? -1 : 1) * .9; yarn.vy = -.1; yarn.leaving = true; setTimeout(removeYarn, 1500); }
    await sleep(1800); this.setFace('');
    lone.since = Date.now() - 60000; lone.cries = 3; lone.lastPlea = Date.now(); lastRampage = 0;
  }
  /* ---- the lonely cat, left alone far too long: a cartoon machine gun ---- */
  async rampage() {
    const tk = this.tok; this.mode = 'rampage'; lastRampage = Date.now(); rampGap = rand(8000, 16000);
    const w = nextWeapon(), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      this.setPose('sit'); this.setFace('mad'); this.say(pick(hooks.t('catGun').split('|')) + ' ' + w.icon, 'yelp'); await sleep(800); this.hush();
      if (w.kind === 'tank') { await this.tankRun(tk); return; }
      this.draw_gun(w); await sleep(450);
      const live = () => tk === this.tok && this.alive && !busy();
      if (w.kind === 'melee') {   // walk up to things and whack them
        const n = Math.round(rand(4, 7));
        for (let i = 0; i < n && live(); i++) {
          const c = candidates(false); let el = c.length ? pick(c) : null, r, hit;
          if (el) { r = docRect(el); hit = { x: Math.max(r.left + 8, Math.min(r.right - 8, this.x + (r.left + r.width / 2 > this.x ? 30 : -30))), y: r.top + r.height * rand(.3, .7) }; }
          else hit = { x: scrollX + innerWidth * rand(.25, .75), y: scrollY + innerHeight * rand(.3, .65) };
          const b = bounds(); this.holster(); await this.moveTo(Math.max(b.x0, Math.min(b.x1, hit.x + (hit.x > this.x ? -40 : 40))), Math.max(b.y0, Math.min(b.y1, hit.y + 30)), { run: true, jumpOK: false }); if (!live()) break;
          this.left = hit.x < this.x; this.paint(); this.draw_gun(w);
          for (let k = 0; k < (w.hits || 3) && live(); k++) {
            this.swing(hit);
            if (el?.isConnected && el.style.visibility !== 'hidden') damage(el, { x: hit.x + rand(-14, 14), y: hit.y + rand(-8, 8) }, this, w.power, 'dent');
            else { crack(hit.x - scrollX, hit.y - scrollY, k === 0); if (!reduced) shake(); }
            await sleep(w.rate);
          }
          if (Math.random() < .4) this.say(pick(hooks.t('catGunLaugh').split('|')), 'any'); await sleep(rand(300, 600)); this.hush();
        }
        return;
      }
      const bursts = Math.round(rand(...(w.bursts || [4, 7])));
      for (let i = 0; i < bursts && live(); i++) {
        const atYou = Math.random() < .35 || !candidates(false).length;
        let el = null, tgt;
        if (atYou) tgt = { x: scrollX + innerWidth * rand(.22, .78), y: scrollY + innerHeight * rand(.25, .7) };
        else { el = pick(candidates(false)); const r = docRect(el); tgt = { x: r.left + r.width * rand(.2, .8), y: r.top + r.height * rand(.25, .75) }; }
        this.left = tgt.x < this.x; this.paint();
        if (w.aim) { this.aimDot(tgt, w.aim); await sleep(w.aim); if (!live()) break; }
        const shots = Math.round(rand(...w.shots));
        for (let k = 0; k < shots && live(); k++) {
          const spread = w.spread || 26;
          for (let pel = 0; pel < (w.pellets || 1); pel++) {
            const hit = { x: tgt.x + rand(-spread, spread), y: tgt.y + rand(-spread * .55, spread * .55) };
            if (w.kind === 'arc' || w.kind === 'rocket') { this.fire(hit, w, true); this.launch(hit, w, atYou ? null : el); }
            else {
              this.fire(hit, w, pel > 0);
              if (atYou) { if (k === 0 || Math.random() < w.crack) crack(hit.x - scrollX, hit.y - scrollY, k === 0 && pel === 0); if (!reduced && k % 3 === 0) shake(); }
              else if (el?.isConnected && el.style.visibility !== 'hidden') damage(el, hit, this, w.power, w.decal || 'bullet');
            }
          }
          await sleep(w.rate);
        }
        if (!live()) break;
        if (Math.random() < .5) this.say(pick(hooks.t('catGunLaugh').split('|')), 'any');
        await sleep(rand(500, 1000)); this.hush();
      }
    } finally {
      if (tk === this.tok) { this.holster(); this.setFace(''); await sleep(500); this.mode = null; }
    }
  }
  draw_gun(w = WEAPONS.smg) {
    this.holster(); this.weapon = w;
    const g = document.createElement('div'); g.className = 'gun w-' + w.id; g.innerHTML = w.svg;
    Object.assign(g.style, { width: w.w + 'px', height: w.h + 'px', marginLeft: -w.px + 'px', marginTop: -w.py + 'px', transformOrigin: `${w.px}px ${w.py}px` });
    layer.append(g); this.gun = g; this.aimGun(this.left ? -1 : 1, 0);
    g.animate([{ opacity: 0, transform: g.style.transform + ' scale(.4)' }, { opacity: 1, transform: g.style.transform }], { duration: 260, easing: 'cubic-bezier(.3,1.4,.5,1)' });
  }
  gunPivot() { return { x: this.x + (this.left ? -16 : 16), y: this.y - 24 }; }
  aimGun(dx, dy) {
    const g = this.gun; if (!g) return 0; const p = this.gunPivot(), a = Math.atan2(dy, dx);
    g.style.left = p.x + 'px'; g.style.top = p.y + 'px';
    g.style.transform = `rotate(${a}rad)${dx < 0 ? ' scaleY(-1)' : ''}`;
    return a;
  }
  aimDot(t, ms) { const d = document.createElement('i'); d.className = 'aimdot'; d.style.left = t.x + 'px'; d.style.top = t.y + 'px'; layer.append(d); setTimeout(() => d.remove(), ms + 80); }
  swing(hit, words = ['BONK!', 'WHAM!', 'POW!', 'CLANG!', 'THWACK!'], cls = '') {   // melee: a big wind-up and a whack
    const w = this.weapon, g = this.gun; if (!g) return; const p = this.gunPivot(), a = this.aimGun(hit.x - p.x, hit.y - p.y), base = g.style.transform;
    g.animate([{ transform: base + ' rotate(-70deg)' }, { transform: base + ' rotate(20deg)', offset: .55 }, { transform: base }], { duration: Math.min(320, w.rate - 20), easing: 'cubic-bezier(.5,0,.2,1)' });
    setTimeout(() => { const s = document.createElement('div'); s.className = 'whack ' + cls; s.textContent = pick(words); s.style.left = hit.x + 'px'; s.style.top = hit.y + 'px'; layer.append(s); setTimeout(() => s.remove(), 520); if (Sound.on) Sound.whack(); }, Math.min(170, w.rate * .5));
    void a;
  }
  fire(hit, w = this.weapon || WEAPONS.smg, quiet = false) {
    if (!this.gun) this.draw_gun(w);
    const p = this.gunPivot(), a = this.aimGun(hit.x - p.x, hit.y - p.y), L = w.len;
    const tip = { x: p.x + Math.cos(a) * L, y: p.y + Math.sin(a) * L };
    if (!quiet) this.gun.animate([{ translate: '0 0' }, { translate: `${-Math.cos(a) * w.kick}px ${-Math.sin(a) * w.kick}px` }, { translate: '0 0' }], { duration: Math.max(70, w.kick * 18) });
    const fl = document.createElement('div'); fl.className = 'mflash ' + (w.flash || ''); fl.style.left = tip.x + 'px'; fl.style.top = tip.y + 'px'; fl.style.rotate = a + 'rad'; layer.append(fl); setTimeout(() => fl.remove(), 80);
    if (w.kind === 'gun') {
      const tr = document.createElement('div'); tr.className = 'tracer ' + (w.tracer || ''); const len = Math.hypot(hit.x - tip.x, hit.y - tip.y);
      Object.assign(tr.style, { left: tip.x + 'px', top: tip.y + 'px', width: len + 'px', rotate: Math.atan2(hit.y - tip.y, hit.x - tip.x) + 'rad' }); layer.append(tr); setTimeout(() => tr.remove(), w.tracer === 'beam' ? 120 : 60);
      if (w.shell && !quiet) {
        const sh = document.createElement('div'); sh.className = 'shell' + (w.shell === 'red' ? ' red' : ''); sh.style.left = (p.x + Math.cos(a) * 30) + 'px'; sh.style.top = (p.y + Math.sin(a) * 30) + 'px'; layer.append(sh);
        const side = Math.cos(a) < 0 ? 1 : -1;
        sh.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${side * rand(14, 26)}px,-${rand(16, 30)}px) rotate(${rand(200, 400)}deg)`, offset: .35 }, { transform: `translate(${side * rand(30, 48)}px,${rand(30, 50)}px) rotate(${rand(500, 900)}deg)`, opacity: 0 }], { duration: 600, easing: 'ease-out' }).finished.then(() => sh.remove()).catch(() => sh.remove());
      }
    }
    if (Sound.on && !quiet) (Sound[w.sound] || Sound.gun).call(Sound);
    return tip;
  }
  launch(hit, w, el) {   // grenades arc, rockets fly straight trailing smoke; both go BOOM
    const p = this.gunPivot(), a = Math.atan2(hit.y - p.y, hit.x - p.x), from = { x: p.x + Math.cos(a) * w.len, y: p.y + Math.sin(a) * w.len };
    const pr = document.createElement('div'); pr.className = 'proj ' + w.id; pr.innerHTML = w.proj; layer.append(pr);
    const dist = Math.hypot(hit.x - from.x, hit.y - from.y), dur = Math.max(260, dist / (w.kind === 'rocket' ? .9 : .55)), t0 = performance.now(), arc = w.kind === 'arc' ? Math.min(160, dist * .45) : 0;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), x = from.x + (hit.x - from.x) * k, y = from.y + (hit.y - from.y) * k - arc * 4 * k * (1 - k);
      const ang = w.kind === 'arc' ? (now - t0) / 60 : a;
      pr.style.transform = `translate(${x}px,${y}px) rotate(${ang}rad)`;
      if (w.kind === 'rocket' && Math.random() < .7) { const sm = document.createElement('i'); sm.className = 'rsmoke'; sm.style.left = x + 'px'; sm.style.top = y + 'px'; layer.append(sm); setTimeout(() => sm.remove(), 900); }
      if (k < 1) requestAnimationFrame(step); else { pr.remove(); boom(hit.x, hit.y, w.radius, w.power, this); }
    };
    requestAnimationFrame(step);
    void el;
  }
  // she rolls in on a cartoon tank, pops out of the hatch, shells the screen, then rolls away and hops out
  async tankRun(tk) {
    const b = bounds(), fromLeft = this.x > innerWidth / 2, y = Math.min(b.y1, Math.max(b.y0 + 40, this.y));
    const t = document.createElement('div'); t.className = 'tank'; t.innerHTML = tankSVG(this.v); layer.append(t);
    const tur = t.querySelector('.turret'); let x = fromLeft ? scrollX - 90 : scrollX + innerWidth + 90; const face = fromLeft ? 1 : -1;
    const place = () => { t.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) scaleX(${face})`; };
    this.el.style.visibility = 'hidden'; place(); if (Sound.on) Sound.engine?.();
    const drive = async to => { const sx = x, d = to - sx, dur = Math.abs(d) / .16, t0 = performance.now(); t.classList.add('rolling'); await new Promise(res => { const st = now => { if (tk !== this.tok) return res(); const k = Math.min(1, (now - t0) / dur); x = sx + d * k; place(); if (k < 1) requestAnimationFrame(st); else res(); }; requestAnimationFrame(st); }); t.classList.remove('rolling'); };
    try {
      await drive(scrollX + (fromLeft ? innerWidth * rand(.22, .4) : innerWidth * rand(.6, .78)));
      const shots = Math.round(rand(3, 6));
      for (let i = 0; i < shots && tk === this.tok && !busy(); i++) {
        const c = candidates(false), atYou = Math.random() < .3 || !c.length;
        let tgt; if (atYou) tgt = { x: scrollX + innerWidth * rand(.2, .8), y: scrollY + innerHeight * rand(.2, .6) }; else { const r = docRect(pick(c)); tgt = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
        // turret pivot (in page coords) and aim; the tank is mirrored when facing left
        const px = x + face * 6, py = y - 44, ang = Math.atan2(tgt.y - py, (tgt.x - px) * face);
        tur.style.transform = `rotate(${Math.max(-1.2, Math.min(.35, ang))}rad)`; await sleep(380); if (tk !== this.tok) break;
        const muzzle = { x: px + Math.cos(ang) * 52 * face, y: py + Math.sin(Math.max(-1.2, Math.min(.35, ang))) * 52 };
        t.animate([{ translate: '0 0' }, { translate: `${-face * 6}px 0` }, { translate: '0 0' }], { duration: 220 });
        const fl = document.createElement('div'); fl.className = 'mflash big'; fl.style.left = muzzle.x + 'px'; fl.style.top = muzzle.y + 'px'; fl.style.rotate = Math.atan2(tgt.y - muzzle.y, tgt.x - muzzle.x) + 'rad'; layer.append(fl); setTimeout(() => fl.remove(), 120);
        if (Sound.on) Sound.cannon?.();
        const shell = document.createElement('div'); shell.className = 'proj shell-tank'; layer.append(shell);
        const dist = Math.hypot(tgt.x - muzzle.x, tgt.y - muzzle.y), dur = Math.max(200, dist / 1.1), t0 = performance.now();
        await new Promise(res => { const st = now => { const k = Math.min(1, (now - t0) / dur); shell.style.transform = `translate(${muzzle.x + (tgt.x - muzzle.x) * k}px,${muzzle.y + (tgt.y - muzzle.y) * k}px)`; if (k < 1) requestAnimationFrame(st); else res(); }; requestAnimationFrame(st); });
        shell.remove(); boom(tgt.x, tgt.y, 150, 6, this, atYou);
        if (Math.random() < .5) this.say(pick(hooks.t('catGunLaugh').split('|')), 'any');
        await sleep(rand(700, 1200));
      }
      tur.style.transform = 'rotate(0)';
      await drive(fromLeft ? x + innerWidth * .18 : x - innerWidth * .18);
    } finally {
      // she hops out; the tank rolls off by itself
      this.x = Math.max(b.x0, Math.min(b.x1, x)); this.y = y; this.draw(); this.el.style.visibility = '';
      const go = fromLeft ? scrollX + innerWidth + 120 : scrollX - 120; t.classList.add('rolling');
      t.animate([{ transform: t.style.transform }, { transform: `translate(${go}px,${y}px) translate(-50%,-100%) scaleX(${face})` }], { duration: 1800, easing: 'ease-in' }).finished.then(() => t.remove()).catch(() => t.remove());
    }
  }
  holster() { const g = this.gun; this.gun = null; if (g) g.animate([{ opacity: 1 }, { opacity: 0, transform: g.style.transform + ' scale(.4)' }], { duration: 220 }).finished.then(() => g.remove()).catch(() => g.remove()); }
  hush() { this.bubbles?.forEach(b => b.remove()); this.bubbles?.clear(); }
  /* ---- the lone cat ---- */
  async plead() {
    lone.lastPlea = Date.now(); lone.cries++;
    this.setPose('sit'); this.setFace('sorry');
    this.say(hooks.t('catLonely'), 'mew', { label: hooks.t('catTakeMe'), run: () => hooks.goSettings?.() });
    await sleep(1600); if (Sound.on && this.alive) Sound.meow(this.pitch, 'mew');
    await sleep(1800); if (this.face === 'sorry' && !this.sorry) this.setFace('');
  }
  // tapping the wild cat puts back everything she knocked down
  // tapped while she has wrecked things: she says sorry and rebuilds it all herself, brick by brick (no smoke), like the builder
  async restoreAll() {
    const ks = wildOf(this); if ((!ks.length && !wrecked()) || this.mode === 'restore') return;
    this.mode = 'restore'; this.interrupt(); this.holster(); this.hush(); this.setPose('sit'); this.setFace('sorry');
    this.say(hooks.t('catSorry'), 'mew'); await sleep(900);
    try {
      while (this.alive) {
        const set = new Set(fixList()); ks.forEach(k => { if (fallen.includes(k) && k.el.isConnected) set.add(k.el); });
        const todo = [...set].filter(el => !rebuilding.has(el)); if (!todo.length) break;
        const [el, r] = todo.map(e => [e, docRect(e)]).sort((a, c) => Math.hypot(a[1].cx - this.x, a[1].bottom - this.y) - Math.hypot(c[1].cx - this.x, c[1].bottom - this.y))[0], bb = bounds(), side = r.cx > this.x ? -1 : 1;
        rebuilding.add(el);
        try {
          await this.moveTo(Math.max(bb.x0, Math.min(bb.x1, r.cx + side * Math.min(60, r.width / 2 + 20))), Math.max(bb.y0, Math.min(bb.y1, r.bottom + 34)), { run: true, jumpOK: false, force: true });
          this.left = r.cx < this.x; this.setFace('sorry'); await rebuild(el, this);
        } finally { rebuilding.delete(el); }
      }
      // the odd bullet hole left on things still standing, and the cracked glass: tidied away quietly
      for (const [el, d] of hurt) { d.holes.forEach(h => h.remove()); d.dangle?.cancel(); d.sway?.cancel(); el.style.transformOrigin = ''; if (!patches.has(el)) el.style.position = d.pos; }
      hurt.clear();
      const cs = cracks; cracks = []; cs.forEach((c, i) => setTimeout(() => { c.classList.add('heal'); setTimeout(() => c.remove(), 700); }, 150 + i * 90));
      this.setPose('sit'); this.setFace(''); this.hearts(2);
    } finally { lone.cries = 0; lone.since = Date.now(); await sleep(800); if (this.mode === 'restore') this.mode = null; }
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
    const up = () => { if (!down) return; down = null; if (this.sorry) return this.forgive();
      if (isLonely() && this === cats[0] && !lone.calm && (lone.mad || this.mode === 'rampage')) { endPet(); return this.petWild(); }   // pet her enough and she calms down
      if (wildOf(this).length || (this === cats[0] && wrecked())) { endPet(); return this.restoreAll(); } if (this.mode) return; if (moved <= 22) { endPet(); this.flee(); } else endPet(); };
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
    fallEl(el, dir);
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
        } else { lone.since = 0; lone.cries = 0; lone.scrolled = false; if (lone.calm) { lone.calm = false; removeYarn(); } }
        if (isLonely() && lone.calm) {   // tamed: fetch with the user; ignored for too long, she turns furious again
          if (Date.now() - lone.lastPlay > 25000 && !yarn?.dragging) await this.sulk(); else await this.fetchGame();
          continue;
        }
        const wild = isLonely() && !onSettings() && (lone.cries >= 3 || Date.now() - lone.since > 45000);
        lone.mad = wild;
        if (isLonely() && !builder && fallen.some(k => k.wild) && !candidates(false).length) spawnBuilder();
        if (cracks.length >= 2 && !cleaner && Math.random() < .5) spawnCleaner();
        if (nx && typeof this[nx] === 'function') await this[nx]();
        else if (isLonely() && !onSettings() && Date.now() - lone.lastPlea > (wild ? 22000 : 14000)) await this.plead();
        else if (wild && Date.now() - lone.since > 20000 && Date.now() - lastRampage > rampGap && Math.random() < .8 && !busy()) await this.rampage();
        else if (wild && Math.random() < .6 && !busy()) await this.push(true);
        else if (wantsToFiddle() && (catControl()?.kind === 'three' || Math.random() < .6)) await this.fiddle();
        else if (footballOn && maxCats === 12 && cats.length >= 4 && !matchOn && nextMatch && Date.now() > nextMatch && !busy() && !kidnap && !brawling && !partying && cats.every(c => c === this || !c.mode) && Math.random() < .5) { football(); await sleep(800); }
        else if (cats.length > 1 && Date.now() > nextImp && Math.random() < .5 && this.prey()) await this.impostor();
        else if (cats.length > 3 && Math.random() < .12 && this.guests()) await this.teaParty();
        else if (cats.length > 1 && Math.random() < .16 && this.rival()) await this.brawl();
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
  remove() { this.hush(); this.holster(); this.alive = false; clearInterval(this._sorryNag); this._resume?.(); this.el.remove(); }
}

// an element tumbles off the bottom of the screen (a stand-in clone falls; the real one is hidden until put back)
function fallEl(el, dir) {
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
}

/* ---- the lonely cat's armoury: cartoon weapons, a different one each time (shuffled deck, no repeats in a row) ---- */
const WEAPONS = {
  club:   { id: 'club', icon: '🏏', kind: 'melee', w: 58, h: 16, px: 6, py: 8, len: 54, power: 2, rate: 360, hits: 3,
            svg: '<svg viewBox="0 0 58 16"><path d="M2 6.5h14l40-4q2 5.5 0 11l-40-4H2z" fill="#c98a4b" stroke="#6b4422" stroke-width="1.3"/><path d="M2 5h10v6H2z" fill="#3a2718"/></svg>' },
  pan:    { id: 'pan', icon: '🍳', kind: 'melee', w: 56, h: 30, px: 6, py: 15, len: 44, power: 2, rate: 340, hits: 3,
            svg: '<svg viewBox="0 0 56 30"><rect x="2" y="12.5" width="24" height="5" rx="2.5" fill="#6b4422"/><ellipse cx="40" cy="15" rx="15" ry="13" fill="#3b3f46" stroke="#16181c" stroke-width="1.4"/><ellipse cx="40" cy="14" rx="10.5" ry="9" fill="#5a606a"/><path d="M33 9q5-3 10 0" stroke="#8a919c" stroke-width="1.6" fill="none"/></svg>' },
  mallet: { id: 'mallet', icon: '🔨', kind: 'melee', w: 66, h: 34, px: 6, py: 17, len: 58, power: 4, rate: 520, hits: 2,
            svg: '<svg viewBox="0 0 66 34"><rect x="2" y="14.5" width="44" height="5" rx="2.5" fill="#a0703c" stroke="#5c3d1c" stroke-width="1"/><rect x="42" y="3" width="22" height="28" rx="5" fill="#d64545" stroke="#7a1f1f" stroke-width="1.5"/><rect x="42" y="10" width="22" height="4" fill="#ffd23f"/><rect x="42" y="20" width="22" height="4" fill="#ffd23f"/></svg>' },
  sword:  { id: 'sword', icon: '🗡️', kind: 'melee', w: 64, h: 18, px: 6, py: 9, len: 60, power: 2, rate: 260, hits: 4,
            svg: '<svg viewBox="0 0 64 18"><rect x="1" y="6.5" width="11" height="5" rx="2" fill="#6b4422"/><rect x="11" y="1.5" width="4" height="15" rx="1.5" fill="#d4a017" stroke="#7a5c0a" stroke-width=".8"/><path d="M15 6h42l6 3-6 3H15z" fill="#dfe6ee" stroke="#7b8794" stroke-width="1"/><path d="M17 9h40" stroke="#fff" stroke-width="1" opacity=".8"/></svg>' },
  pistol: { id: 'pistol', icon: '🔫', kind: 'gun', w: 36, h: 24, px: 8, py: 14, len: 30, power: 1, rate: 240, shots: [3, 5], bursts: [4, 7], kick: 5, shell: 'brass', crack: .4, sound: 'gun',
            svg: '<svg viewBox="0 0 36 24"><path d="M3 12l5-1 3 11h-7z" fill="#3a2718"/><rect x="5" y="5" width="28" height="8" rx="2" fill="#4b5059" stroke="#16181c" stroke-width="1.2"/><rect x="26" y="7" width="8" height="4" fill="#2a2d33"/><path d="M14 13q2 4 6 3" stroke="#16181c" stroke-width="1.3" fill="none"/></svg>' },
  revolver:{ id: 'revolver', icon: '🤠', kind: 'gun', w: 44, h: 26, px: 8, py: 15, len: 40, power: 2, rate: 380, shots: [6, 6], bursts: [3, 5], kick: 8, crack: .5, sound: 'gun',
            svg: '<svg viewBox="0 0 44 26"><path d="M3 13l6-2 4 13H4z" fill="#8a5a2b" stroke="#3a2718" stroke-width="1"/><rect x="8" y="6" width="12" height="10" rx="3" fill="#9aa3ad" stroke="#4b5057" stroke-width="1.2"/><circle cx="14" cy="11" r="3" fill="#6b737d"/><rect x="19" y="8" width="24" height="5" rx="1.5" fill="#b6bfc8" stroke="#4b5057" stroke-width="1"/></svg>' },
  water:  { id: 'water', icon: '💦', kind: 'gun', w: 50, h: 30, px: 10, py: 18, len: 46, power: .5, rate: 70, shots: [16, 26], bursts: [3, 5], kick: 2, tracer: 'water', flash: 'water', decal: 'splash', crack: .05, sound: 'squirt',
            svg: '<svg viewBox="0 0 50 30"><path d="M6 16l7-2 3 14H7z" fill="#ff8a00" stroke="#a35400" stroke-width="1"/><rect x="6" y="8" width="34" height="10" rx="5" fill="#2fb3ff" stroke="#0b6aa0" stroke-width="1.2"/><rect x="38" y="11" width="11" height="4" rx="2" fill="#ffd23f"/><circle cx="20" cy="6" r="5" fill="#9be15d" stroke="#4d8a1e" stroke-width="1"/></svg>' },
  laser:  { id: 'laser', icon: '✨', kind: 'gun', w: 50, h: 26, px: 9, py: 16, len: 46, power: 1.5, rate: 160, shots: [5, 9], bursts: [3, 5], kick: 3, tracer: 'beam', flash: 'laser', decal: 'scorch', crack: .3, sound: 'laser',
            svg: '<svg viewBox="0 0 50 26"><path d="M5 14l7-2 3 12H6z" fill="#5b2d83"/><path d="M6 6h26l10 4v6l-10 2H6z" fill="#e9ecf2" stroke="#5b6270" stroke-width="1.2"/><circle cx="44" cy="13" r="4" fill="#ff2e6e"/><rect x="12" y="9" width="14" height="3" rx="1.5" fill="#2fd3ff"/></svg>' },
  smg:    { id: 'smg', icon: '💥', kind: 'gun', w: 72, h: 30, px: 14, py: 15, len: 64, power: 1, rate: 78, shots: [6, 12], bursts: [4, 7], kick: 4, shell: 'brass', crack: .25, sound: 'gun',
            svg: '<svg viewBox="0 0 72 30"><rect x="2" y="12" width="20" height="8" rx="3" fill="#8a5a2b" stroke="#3a2718" stroke-width="1.2"/><rect x="18" y="8" width="30" height="11" rx="3" fill="#3b3f46" stroke="#16181c" stroke-width="1.2"/><rect x="46" y="10.5" width="24" height="5" rx="2" fill="#2a2d33" stroke="#16181c" stroke-width="1"/><g fill="#585e68"><rect x="50" y="9" width="2" height="8"/><rect x="56" y="9" width="2" height="8"/><rect x="62" y="9" width="2" height="8"/></g><circle cx="33" cy="23" r="7" fill="#454a52" stroke="#16181c" stroke-width="1.2"/><circle cx="33" cy="23" r="2.4" fill="#2a2d33"/><rect x="22" y="17" width="5" height="9" rx="2" fill="#8a5a2b" stroke="#3a2718" stroke-width="1"/></svg>' },
  minigun:{ id: 'minigun', icon: '🌀', kind: 'gun', w: 84, h: 34, px: 16, py: 18, len: 80, power: 1, rate: 38, shots: [24, 36], bursts: [3, 5], kick: 2, shell: 'brass', crack: .2, sound: 'gun',
            svg: '<svg viewBox="0 0 84 34"><rect x="2" y="12" width="22" height="14" rx="5" fill="#545a63" stroke="#16181c" stroke-width="1.2"/><rect x="20" y="9" width="12" height="20" rx="3" fill="#3b3f46"/><g class="barrels" fill="#2a2d33" stroke="#16181c" stroke-width=".8"><rect x="30" y="10" width="52" height="4" rx="2"/><rect x="30" y="15" width="52" height="4" rx="2"/><rect x="30" y="20" width="52" height="4" rx="2"/><rect x="30" y="25" width="52" height="3" rx="1.5"/></g><rect x="74" y="9" width="5" height="20" rx="2" fill="#6b737d"/><rect x="40" y="9" width="5" height="20" rx="2" fill="#6b737d"/></svg>' },
  shotgun:{ id: 'shotgun', icon: '🎯', kind: 'gun', w: 76, h: 22, px: 16, py: 12, len: 72, power: 1, rate: 720, shots: [2, 3], bursts: [3, 5], pellets: 6, spread: 46, kick: 10, shell: 'red', crack: .5, sound: 'shotgun',
            svg: '<svg viewBox="0 0 76 22"><path d="M2 10l18-3v9l-14 4z" fill="#8a5a2b" stroke="#3a2718" stroke-width="1.2"/><rect x="18" y="6" width="56" height="5" rx="2" fill="#3b3f46" stroke="#16181c" stroke-width="1"/><rect x="18" y="11" width="50" height="4" rx="2" fill="#4b5059" stroke="#16181c" stroke-width="1"/><rect x="34" y="11" width="16" height="6" rx="2" fill="#a0703c"/></svg>' },
  sniper: { id: 'sniper', icon: '🔭', kind: 'gun', w: 92, h: 24, px: 18, py: 14, len: 88, power: 6, rate: 200, shots: [1, 1], bursts: [3, 5], aim: 900, kick: 12, shell: 'brass', tracer: 'thick', crack: 1, sound: 'sniper',
            svg: '<svg viewBox="0 0 92 24"><path d="M2 12l20-4v10l-16 4z" fill="#556b2f" stroke="#2d3a17" stroke-width="1.2"/><rect x="20" y="9" width="70" height="5" rx="2" fill="#3b3f46" stroke="#16181c" stroke-width="1"/><rect x="34" y="2" width="22" height="6" rx="3" fill="#16181c"/><circle cx="56" cy="5" r="3" fill="#4fd1ff"/><path d="M60 14l-4 8M66 14l4 8" stroke="#16181c" stroke-width="1.6"/></svg>' },
  grenade:{ id: 'grenade', icon: '💣', kind: 'arc', w: 70, h: 30, px: 14, py: 16, len: 64, power: 4, rate: 650, shots: [1, 2], bursts: [3, 5], radius: 100, kick: 8, sound: 'thoomp',
            proj: '<svg viewBox="0 0 14 14" width="14" height="14"><circle cx="7" cy="7.5" r="6" fill="#4d5a2a" stroke="#222" stroke-width="1"/><rect x="5" y="0" width="4" height="3" fill="#888"/></svg>',
            svg: '<svg viewBox="0 0 70 30"><path d="M2 14l16-3v9l-12 5z" fill="#556b2f" stroke="#2d3a17" stroke-width="1.2"/><rect x="16" y="7" width="18" height="16" rx="4" fill="#6b7a3a" stroke="#2d3a17" stroke-width="1.2"/><circle cx="25" cy="15" r="5" fill="#4d5a2a"/><rect x="32" y="9" width="36" height="12" rx="4" fill="#3b3f46" stroke="#16181c" stroke-width="1.2"/></svg>' },
  rpg:    { id: 'rpg', icon: '🚀', kind: 'rocket', w: 96, h: 30, px: 40, py: 16, len: 58, power: 8, rate: 900, shots: [1, 1], bursts: [3, 4], radius: 160, kick: 14, sound: 'rocket',
            proj: '<svg viewBox="0 0 34 14" width="34" height="14"><path d="M0 4h20l10 3-10 3H0z" fill="#6b7a3a" stroke="#2d3a17" stroke-width="1"/><path d="M26 4l8 3-8 3z" fill="#c0392b"/><path d="M0 1l6 4M0 13l6-4" stroke="#2d3a17" stroke-width="2"/></svg>',
            svg: '<svg viewBox="0 0 96 30"><rect x="2" y="9" width="90" height="12" rx="6" fill="#6b7a3a" stroke="#2d3a17" stroke-width="1.3"/><path d="M84 7h10l-2 16h-8z" fill="#4d5a2a"/><rect x="30" y="20" width="6" height="9" rx="2" fill="#3a2718"/><rect x="48" y="20" width="5" height="8" rx="2" fill="#3a2718"/><rect x="40" y="4" width="10" height="5" rx="2" fill="#16181c"/><path d="M88 15l8-3v6z" fill="#c0392b"/></svg>' },
  tank:   { id: 'tank', icon: '🛡️', kind: 'tank' }
};
let deck = [], lastW = null;
function nextWeapon() {
  if (!deck.length) { deck = Object.keys(WEAPONS).sort(() => Math.random() - .5); if (deck[0] === lastW) deck.push(deck.shift()); }
  lastW = window.__weapon || deck.shift(); return WEAPONS[lastW];   // __weapon: testing only
}
const tankSVG = v => `<svg viewBox="0 0 130 70" width="130" height="70" overflow="visible">
  <g class="turret" style="transform-origin:66px 26px"><rect x="60" y="21" width="60" height="9" rx="3" fill="#4d5a2a" stroke="#2d3a17" stroke-width="1.4"/><rect x="114" y="19" width="8" height="13" rx="2" fill="#3b4720"/></g>
  <path d="M40 30q4-16 26-16t26 16z" fill="#6b7a3a" stroke="#2d3a17" stroke-width="1.6"/>
  <g class="driver"><path d="M52 16q-1-12 10-14 11 2 10 14z" fill="${v.body}" stroke="#3a2b26" stroke-width="1.2"/><path d="M53 6l-1-6 6 4M71 6l1-6-6 4" fill="${v.body}" stroke="#3a2b26" stroke-width="1.2"/><circle cx="58" cy="9" r="1.8" fill="#222"/><circle cx="66" cy="9" r="1.8" fill="#222"/><path d="M60 12.5q2 1.5 4 0" stroke="#222" stroke-width="1" fill="none"/><path d="M50 4l24 0-2 3H52z" fill="#556b2f"/></g>
  <rect x="14" y="30" width="104" height="18" rx="6" fill="#7d8c44" stroke="#2d3a17" stroke-width="1.6"/><rect x="22" y="34" width="10" height="4" rx="2" fill="#ffd23f"/><path d="M40 40h50" stroke="#2d3a17" stroke-width="1.2" opacity=".5"/>
  <rect x="8" y="46" width="116" height="20" rx="10" fill="#2a2d33" stroke="#16181c" stroke-width="1.6"/>
  <g class="wheels" fill="#6b737d" stroke="#16181c" stroke-width="1.2"><circle cx="20" cy="56" r="7"/><circle cx="40" cy="58" r="6"/><circle cx="58" cy="58" r="6"/><circle cx="76" cy="58" r="6"/><circle cx="94" cy="58" r="6"/><circle cx="112" cy="56" r="7"/></g>
  <path class="tread" d="M10 50h112" stroke="#555" stroke-width="2" stroke-dasharray="4 4"/></svg>`;
function boom(x, y, radius, power, cat, atYou) {   // explosion: fireball, smoke, sparks; wrecks everything nearby
  const b = document.createElement('div'); b.className = 'boom'; b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.setProperty('--r', radius + 'px');
  b.innerHTML = '<i class="ball"></i><i class="ring"></i>' + Array.from({ length: 10 }, (_, i) => `<i class="spark" style="--a:${i * 36 + rand(-12, 12)}deg;--d:${rand(.6, 1) * radius}px"></i>`).join('');
  layer.append(b); setTimeout(() => b.remove(), 900); smoke({ left: x - radius * .5, top: y - radius * .45, width: radius, height: radius * .8 });
  if (Sound.on) Sound.boom(); shake(); setTimeout(shake, 120);
  if (atYou || Math.random() < .25) crack(x - scrollX, y - scrollY, true);
  for (const el of candidates(false)) { const r = docRect(el), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < radius) damage(el, { x: Math.max(r.left + 6, Math.min(r.right - 6, x)), y: Math.max(r.top + 6, Math.min(r.bottom - 6, y)) }, cat, power * (1 - d / radius) + 1, 'scorch'); }
}

/* ---- the builder: when the lonely cat has knocked down everything, a cat in a hard hat runs in and rebuilds it all,
   brick by brick, as fast as she can — while the lonely one carries on wrecking ---- */
const patches = new Map();   // element → { nodes, pos }
let builder = null;
const fixList = () => { const s = new Set(); fallen.filter(k => k.wild).forEach(k => s.add(k.el)); hurt.forEach((d, el) => { if (d.dangle || d.hits >= 3) s.add(el); }); return [...s].filter(el => el.isConnected); };
// rebuild an element brick by brick: it reappears one block at a time (a growing mask), bottom row first, then keeps a brick-wall look
async function rebuild(el, cat) {
  const k = fallen.find(x => x.el === el);
  el.getAnimations().forEach(a => a.cancel());
  const d = hurt.get(el); if (d) { d.holes.forEach(h => h.remove()); d.dangle?.cancel(); d.sway?.cancel(); el.style.transformOrigin = ''; hurt.delete(el); }
  const setMask = v => { el.style.webkitMask = v; el.style.mask = v; };
  setMask('linear-gradient(#000 0 0) 0 0 / 0 0 no-repeat'); el.style.visibility = ''; if (k) drop(k);
  const r = el.getBoundingClientRect(), BH = 12, BW = 28, bricks = [];
  for (let row = 0, y = r.height; y > -BH; row++, y -= BH) for (let x = row % 2 ? -BW / 2 : 0; x < r.width; x += BW) bricks.push([Math.max(0, x), Math.max(0, y - BH), Math.min(BW, r.width - Math.max(0, x)) + .6, Math.min(BH, y) + .6]);
  const layers = [], per = Math.max(1, Math.ceil(bricks.length / 36));
  for (let i = 0; i < bricks.length && cat.alive; i += per) {
    for (const [x, y, w, h] of bricks.slice(i, i + per)) layers.push(`linear-gradient(#000 0 0) ${x.toFixed(1)}px ${y.toFixed(1)}px / ${w.toFixed(1)}px ${h.toFixed(1)}px no-repeat`);
    setMask(layers.join(','));
    if ((i / per) % 3 === 0) {   // a brick flies from her paws to the wall
      const [x, y] = bricks[i], tx = r.left + scrollX + x + 14, ty = r.top + scrollY + y + 6, bk = document.createElement('div'); bk.className = 'brickfly'; layer.append(bk);
      bk.animate([{ transform: `translate(${cat.x}px,${cat.y - 30}px) rotate(0)` }, { transform: `translate(${tx}px,${ty}px) rotate(${rand(-30, 30)}deg)` }], { duration: 150, easing: 'ease-out' }).finished.then(() => bk.remove()).catch(() => bk.remove());
      cat.setPose(cat.pose === 'bat' ? 'sit' : 'bat'); if (Sound.on && (i / per) % 6 === 0) Sound.whack();
    }
    await sleep(34);
  }
  setMask('');
  let pt = patches.get(el); if (!pt) { pt = { nodes: [], pos: d ? d.pos : el.style.position }; patches.set(el, pt); }
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  if (!pt.nodes.length) { const w = document.createElement('span'); w.className = 'bricks'; el.append(w); pt.nodes.push(w); }   // now it's a brick wall
}
/* ---- the play ball: yarn or a fur ball. Drag it, fling it; it rolls, bounces off the screen edges, trails its thread ---- */
let yarn = null;
const rebuilding = new Set();
function removeYarn() { if (!yarn) return; cancelAnimationFrame(yarn.raf); yarn.el.remove(); yarn.trail.remove(); yarn = null; }
function spawnYarn(x, y0) {
  removeYarn();
  const fur = Math.random() < .4, el = document.createElement('div'); el.className = 'yarn' + (fur ? ' fur' : '');
  el.innerHTML = fur
    ? '<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="12" fill="#b9aea0"/><g stroke="#8f8476" stroke-width="1.4" stroke-linecap="round" fill="none"><path d="M5 9l-3-2M8 4l-1-3M15 3v-3M22 4l2-3M26 10l3-2M28 17h2M26 23l3 2M20 27l1 3M12 27l-1 3M5 23l-3 2M3 16h-3"/></g><circle cx="11" cy="11" r="4" fill="#d4cbbf" opacity=".7"/></svg>'
    : '<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="12" fill="#ff6fa3" stroke="#c23a70" stroke-width="1.2"/><g stroke="#ffd1e2" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M5 12q10-6 20 2"/><path d="M4 17q11-5 22 1"/><path d="M7 22q8-4 16 0"/><path d="M10 5q3 10 1 21"/><path d="M17 4q4 11 1 22"/></g></svg>';
  layer.append(el);
  const trail = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); trail.setAttribute('class', 'yarntrail'); trail.innerHTML = `<path stroke="${fur ? '#a89c8d' : '#ff6fa3'}"/>`; layer.append(trail);
  const Y = yarn = { el, trail, x, y: y0, vx: 0, vy: 0, rot: 0, dragging: false, carried: null, fetch: false, from: null, hist: [], pts: [], speed() { return Math.hypot(this.vx, this.vy); } };
  let samples = [];
  // the ball is placed straight from each pointer event (not on the next animation frame), so it stays exactly under the finger;
  // the layer's own offset on the page is measured each time instead of assumed
  const render = () => { el.style.transform = `translate(${Y.x}px,${Y.y}px) rotate(${Y.rot}deg)`; };
  const toLayer = e => { const r = layer.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  el.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); Sound.ensure(); el.setPointerCapture(e.pointerId); Y.dragging = true; Y.carried = null; Y.fetch = false; samples = []; lone.lastPlay = Date.now(); el.classList.add('held'); const q = toLayer(e); Y.x = q.x; Y.y = q.y; render(); });
  el.addEventListener('pointermove', e => {
    if (!Y.dragging) return; e.preventDefault();
    const evs = e.getCoalescedEvents?.() || []; const last = evs.length ? evs[evs.length - 1] : e;
    const q = toLayer(last); Y.x = q.x; Y.y = q.y; render();
    samples.push([performance.now(), Y.x, Y.y]); if (samples.length > 6) samples.shift(); lone.lastPlay = Date.now();
  });
  const release = () => {
    if (!Y.dragging) return; Y.dragging = false; el.classList.remove('held'); lone.lastPlay = Date.now();
    const a = samples[0], b = samples[samples.length - 1];
    if (a && b && b[0] - a[0] > 8) { Y.vx = (b[1] - a[1]) / (b[0] - a[0]); Y.vy = (b[2] - a[2]) / (b[0] - a[0]); const sp = Math.hypot(Y.vx, Y.vy); if (sp > 2.2) { Y.vx *= 2.2 / sp; Y.vy *= 2.2 / sp; } }
    if (Y.speed() > .25) { Y.fetch = true; Y.from = { x: a ? a[1] : Y.x, y: a ? a[2] : Y.y }; }   // a throw: fetch!
  };
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release);
  let last = performance.now();
  const step = now => {
    if (yarn !== Y) return; const dt = Math.min(40, now - last); last = now;
    if (Y.carried) { const c = Y.carried; Y.x = c.x + (c.left ? -24 : 24); Y.y = c.y - 20; Y.vx = Y.vy = 0; }
    else if (!Y.dragging) {
      Y.x += Y.vx * dt; Y.y += Y.vy * dt; const f = Math.pow(.9965, dt); Y.vx *= f; Y.vy *= f; if (Y.speed() < .01) Y.vx = Y.vy = 0;
      if (!Y.leaving) { const L = scrollX + 14, R = scrollX + innerWidth - 14, T = scrollY + 70, B = scrollY + innerHeight - 96;
        if (Y.x < L) { Y.x = L; Y.vx = Math.abs(Y.vx) * .7; } if (Y.x > R) { Y.x = R; Y.vx = -Math.abs(Y.vx) * .7; }
        if (Y.y < T) { Y.y = T; Y.vy = Math.abs(Y.vy) * .7; } if (Y.y > B) { Y.y = B; Y.vy = -Math.abs(Y.vy) * .7; } }
      Y.rot += (Y.vx + Y.vy * .3) * dt * 2.2;
    }
    if (!Y.dragging) render();
    Y.pts.push([Y.x, Y.y]); if (Y.pts.length > 14) Y.pts.shift();
    trail.firstChild.setAttribute('d', 'M' + Y.pts.map(p => p[0].toFixed(1) + ' ' + (p[1] + 6).toFixed(1)).join('L'));
    Y.raf = requestAnimationFrame(step);
  };
  Y.raf = requestAnimationFrame(step);
}
/* ---- the window cleaner: a cat with a squeegee wipes the cracks off the screen, one by one, then polishes the glass ---- */
let cleaner = null;
function spawnCleaner() { if (cleaner || !enabled || !layer) return; const used = new Set(cats.map(c => c.v).concat(builder ? [builder.v] : [])); cleaner = new Cleaner(pick(VARIANTS.filter(v => !used.has(v))) || VARIANTS[1]); }
const SQUEEGEE = { id: 'squeegee', kind: 'melee', w: 52, h: 34, px: 6, py: 17, len: 46, rate: 260,
  svg: '<svg viewBox="0 0 52 34"><rect x="2" y="15" width="34" height="5" rx="2.5" fill="#2f7bff" stroke="#1b4aa8" stroke-width="1"/><rect x="34" y="2" width="8" height="30" rx="3" fill="#545a63"/><rect x="41" y="1" width="5" height="32" rx="2" fill="#111"/></svg>' };
class Cleaner extends Cat {
  async loop() {
    this.mode = 'clean';
    this.el.querySelectorAll('svg .head').forEach((h, i) => h.insertAdjacentHTML('beforeend', i === 0
      ? '<g><path d="M97 31q2-12 16-12 15 0 17 11z" fill="#2f7bff" stroke="#1b4aa8" stroke-width="1.2"/><path d="M112 29.5l22 2.5-2 2.6-20-2z" fill="#1b4aa8"/><circle cx="113" cy="19" r="2" fill="#fff"/></g>'
      : '<g><path d="M64 30q2-12 20-12 18 0 20 12z" fill="#2f7bff" stroke="#1b4aa8" stroke-width="1.2"/><path d="M74 29h20l2 3H72z" fill="#1b4aa8"/><circle cx="84" cy="18" r="2" fill="#fff"/></g>'));
    await this.walkIn(); if (!this.alive) return;
    this.say(pick(hooks.t('catClean').split('|')), 'any', null, 1600); await sleep(400);
    while (this.alive && enabled && cracks.length) {
      const pos = c => { const L = parseFloat(c.style.left), T = parseFloat(c.style.top), Wd = parseFloat(c.style.width); return { x: L + Wd / 2 + scrollX, y: T + Wd / 2 + scrollY }; };
      const c = cracks.slice().sort((a, b) => { const p = pos(a), q = pos(b); return Math.hypot(p.x - this.x, p.y - this.y) - Math.hypot(q.x - this.x, q.y - this.y); })[0], at = pos(c), b = bounds();
      this.holster();
      await this.moveTo(Math.max(b.x0, Math.min(b.x1, at.x + (at.x > this.x ? -46 : 46))), Math.max(b.y0, Math.min(b.y1, at.y + 34)), { run: true, jumpOK: false, force: true });
      if (!this.alive) return;
      this.left = at.x < this.x; this.paint(); this.draw_gun(SQUEEGEE);
      for (let i = 0; i < 3 && this.alive; i++) {
        this.swing({ x: at.x + rand(-20, 20), y: at.y + rand(-14, 14) }, ['SWISH!', 'SQUEAK!', 'SHINE!', 'WIPE!'], 'clean');
        c.style.opacity = String(1 - (i + 1) / 3.2); await sleep(SQUEEGEE.rate);
      }
      const sp = document.createElement('div'); sp.className = 'sparkle'; sp.style.left = at.x + 'px'; sp.style.top = at.y + 'px'; sp.innerHTML = '<i></i><i></i><i></i><i></i>'; layer.append(sp); setTimeout(() => sp.remove(), 800);
      cracks = cracks.filter(x => x !== c); c.remove();
    }
    this.holster();
    if (!this.alive) return;
    // a final polish of the whole screen
    const sh = document.createElement('div'); sh.className = 'shine'; document.body.append(sh); setTimeout(() => sh.remove(), 1300);
    this.setPose('sit'); this.say(pick(hooks.t('catCleaned').split('|')), 'any', null, 1600); await sleep(1300);
    await this.moveTo(this.x < innerWidth / 2 ? -W : innerWidth + W, this.y, { run: true, jumpOK: false, force: true });
    this.remove(); if (cleaner === this) cleaner = null;
  }
}
function spawnBuilder() { if (builder || !enabled || !layer) return; const used = new Set(cats.map(c => c.v)); builder = new Builder(pick(VARIANTS.filter(v => !used.has(v))) || VARIANTS[0]); }
class Builder extends Cat {
  async loop() {
    this.mode = 'build';
    this.el.querySelectorAll('svg .head').forEach((h, i) => h.insertAdjacentHTML('beforeend', i === 0
      ? '<g class="hardhat"><path d="M96 32q1-14 17-14 16 0 18 13z" fill="#ffc400" stroke="#a37c00" stroke-width="1.2"/><path d="M93 32h41" stroke="#e0a800" stroke-width="3" stroke-linecap="round"/><path d="M112 18v12" stroke="#e0a800" stroke-width="2"/></g>'
      : '<g class="hardhat"><path d="M62 31q2-14 22-14 20 0 22 14z" fill="#ffc400" stroke="#a37c00" stroke-width="1.2"/><path d="M59 31h50" stroke="#e0a800" stroke-width="3" stroke-linecap="round"/><path d="M84 17v13" stroke="#e0a800" stroke-width="2"/></g>'));
    this.el.classList.add('builder'); this.paint = (orig => () => { orig.call(this); this.el.classList.add('builder'); })(this.paint);
    await this.walkIn(); if (!this.alive) return;
    this.say(pick(hooks.t('catBuild').split('|')), 'any', null, 1600); await sleep(500);
    while (this.alive && enabled) {
      const todo = fixList().filter(e => !rebuilding.has(e)); if (!todo.length) break;
      const el = todo.map(e => [e, docRect(e)]).sort((a, b) => Math.hypot(a[1].cx - this.x, a[1].bottom - this.y) - Math.hypot(b[1].cx - this.x, b[1].bottom - this.y))[0];
      const r = el[1], b = bounds(), side = r.cx > this.x ? -1 : 1;
      await this.moveTo(Math.max(b.x0, Math.min(b.x1, r.cx + side * Math.min(60, r.width / 2 + 20))), Math.max(b.y0, Math.min(b.y1, r.bottom + 34)), { run: true, jumpOK: false, force: true });
      if (!this.alive) return;
      this.left = r.cx < this.x; this.setPose('bat');
      if (rebuilding.has(el[0])) continue; rebuilding.add(el[0]); try { await rebuild(el[0], this); } finally { rebuilding.delete(el[0]); }
      if (Math.random() < .35) { const bg = document.createElement('div'); bg.className = 'whack build'; bg.textContent = pick(['DONE!', 'SOLID!', 'NEXT!']); bg.style.left = r.cx + 'px'; bg.style.top = r.cy + 'px'; layer.append(bg); setTimeout(() => bg.remove(), 480); }
    }
    if (!this.alive) return;
    this.setPose('sit'); this.say(pick(hooks.t('catBuilt').split('|')), 'any', null, 1600); await sleep(1300);
    // off she goes, to the nearest edge
    await this.moveTo(this.x < innerWidth / 2 ? -W : innerWidth + W, this.y, { run: true, jumpOK: false, force: true });
    this.remove(); if (builder === this) builder = null;
  }
}
/* gunfire damage: bullet holes in elements (they shake, then dangle from one corner, then fall), cracks in the screen glass */
const hurt = new Map();   // element → { hits, holes: [], pos, dangle }
let cracks = [], crackLayer = null;
const wrecked = () => hurt.size > 0 || cracks.length > 0;
function damage(el, hit, cat, power = 1, kind = 'bullet') {
  let d = hurt.get(el);
  if (!d) { d = { hits: 0, holes: [], pos: el.style.position, ov: el.style.overflow }; hurt.set(el, d); if (getComputedStyle(el).position === 'static') el.style.position = 'relative'; }
  d.hits += power;
  const r = el.getBoundingClientRect(), hx = hit.x - scrollX - r.left, hy = hit.y - scrollY - r.top;
  if (hx > 2 && hy > 2 && hx < r.width - 2 && hy < r.height - 2 && d.holes.length < 18 && kind !== 'none') {
    const h = document.createElement('span'); h.className = kind === 'bullet' ? 'bhole' : 'bhole ' + kind; h.style.left = hx + 'px'; h.style.top = hy + 'px'; h.style.rotate = rand(0, 360) + 'deg'; el.append(h); d.holes.push(h);
  }
  for (let i = 0; i < 3; i++) {   // chips
    const c = document.createElement('i'); c.className = 'chip-bit'; c.style.left = hit.x + 'px'; c.style.top = hit.y + 'px'; layer.append(c);
    c.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${rand(-30, 30)}px,${rand(-34, 10)}px)`, opacity: 0 }], { duration: 380, easing: 'ease-out' }).finished.then(() => c.remove()).catch(() => c.remove());
  }
  if (!d.dangle) el.animate([{ translate: '0 0' }, { translate: `${rand(-3, 3)}px ${rand(-2, 2)}px` }, { translate: '0 0' }], { duration: 90 });
  if (d.hits >= 5 && !d.dangle) {   // one corner gives way: it swings from the other
    const leftPin = Math.random() < .5; el.style.transformOrigin = leftPin ? '8px 8px' : 'calc(100% - 8px) 8px';
    const amp = (leftPin ? 1 : -1) * Math.min(28, 12 + 900 / Math.max(60, r.width));
    d.dangle = el.animate([{ rotate: '0deg' }, { rotate: amp * 1.25 + 'deg', offset: .3 }, { rotate: amp * .8 + 'deg', offset: .55 }, { rotate: amp * 1.08 + 'deg', offset: .75 }, { rotate: amp + 'deg' }], { duration: 1400, easing: 'ease-out', fill: 'forwards' });
    d.dangle.finished.then(() => { if (hurt.get(el) === d && el.isConnected) d.sway = el.animate([{ rotate: amp + 'deg' }, { rotate: amp * .9 + 'deg' }], { duration: 1100, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', composite: 'replace' }); }).catch(() => {});
    if (Sound.on) Sound.thud();
  }
  if (d.hits >= 11 && el.style.visibility !== 'hidden' && !isFallen(el)) {   // too much: it falls
    d.dangle?.cancel(); d.sway?.cancel(); d.dangle = null; el.style.transformOrigin = '';
    fallen.push({ el, cat, wild: true }); fallEl(el, Math.random() < .5 ? -1 : 1); setTimeout(() => Sound.on && Sound.thud(), 1150);
  }
}
function crack(vx, vy, big) {
  if (!crackLayer) { crackLayer = document.createElement('div'); crackLayer.className = 'cracks'; document.body.append(crackLayer); }
  if (cracks.length >= 7) return;
  const R = big ? rand(90, 140) : rand(30, 55), n = big ? 9 : 5, svgNS = 'http://www.w3.org/2000/svg';
  let d = '';
  const ang = Array.from({ length: n }, (_, i) => i / n * Math.PI * 2 + rand(-.25, .25));
  for (const a of ang) { let x = 0, y = 0, aa = a; d += `M0 0`; const seg = Math.round(rand(3, 5)); for (let k = 0; k < seg; k++) { aa += rand(-.3, .3); const st = R / seg * rand(.7, 1.3); x += Math.cos(aa) * st; y += Math.sin(aa) * st; d += `L${x.toFixed(1)} ${y.toFixed(1)}`; } }
  if (big) for (const ring of [.3, .58]) { d += ''; ang.forEach((a, i) => { const b = ang[(i + 1) % n], r1 = R * ring * rand(.85, 1.15), r2 = R * ring * rand(.85, 1.15); d += `M${(Math.cos(a) * r1).toFixed(1)} ${(Math.sin(a) * r1).toFixed(1)}L${(Math.cos(b) * r2).toFixed(1)} ${(Math.sin(b) * r2).toFixed(1)}`; }); }
  const sv = document.createElementNS(svgNS, 'svg'); sv.setAttribute('class', 'crack'); sv.setAttribute('viewBox', `${-R - 4} ${-R - 4} ${2 * R + 8} ${2 * R + 8}`);
  Object.assign(sv.style, { left: (vx - R - 4) + 'px', top: (vy - R - 4) + 'px', width: (2 * R + 8) + 'px', height: (2 * R + 8) + 'px' });
  sv.innerHTML = `<path d="${d}" class="cs"/><path d="${d}" class="cl"/><circle r="${big ? 6 : 3}" class="ci"/>`;
  crackLayer.append(sv); cracks.push(sv);
  if (Sound.on && big) Sound.glass?.();
}
function shake() { const a = document.querySelector('#app') || document.body; a.animate([{ translate: '0 0' }, { translate: `${rand(-5, 5)}px ${rand(-4, 4)}px` }, { translate: '0 0' }], { duration: 110 }); }
function repairAll() {
  for (const [el, d] of hurt) {
    if (el.isConnected) smoke(docRect(el));
    setTimeout(() => { d.holes.forEach(h => h.remove()); d.dangle?.cancel(); d.sway?.cancel(); el.style.transformOrigin = ''; el.style.position = d.pos; }, 560);
  }
  hurt.clear();
  for (const [el, pt] of patches) setTimeout(() => { pt.nodes.forEach(n => n.remove()); if (!hurt.has(el)) el.style.position = pt.pos; }, 560);
  patches.clear();
  const cs = cracks; cracks = [];
  cs.forEach((c, i) => setTimeout(() => { c.classList.add('heal'); setTimeout(() => c.remove(), 700); }, 200 + i * 90));
}
function smoke(r, parent) {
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
  s.innerHTML = html; (parent || layer).append(s); setTimeout(() => s.remove(), 2800);
}
// the dust cloud of a cartoon fight (~2.8 s): limbs poke out and snap back, tools and stars fly off, "#@!" pops up
const BITS = {
  paw: c => `<svg viewBox="0 0 30 30"><ellipse cx="15" cy="19" rx="9" ry="7.5" fill="${c.body}" stroke="#3a2b26" stroke-width="1.2"/><g fill="#f6a8b8"><ellipse cx="15" cy="20.5" rx="4.2" ry="3.2"/><circle cx="8.5" cy="13" r="2.2"/><circle cx="13" cy="10.5" r="2.2"/><circle cx="17.5" cy="10.5" r="2.2"/><circle cx="22" cy="13" r="2.2"/></g></svg>`,
  leg: c => `<svg viewBox="0 0 22 46"><rect x="6" y="2" width="10" height="34" rx="5" fill="${c.body}" stroke="#3a2b26" stroke-width="1.2"/><ellipse cx="11" cy="38" rx="8" ry="5.5" fill="${c.light}" stroke="#3a2b26" stroke-width="1.2"/></svg>`,
  tail: c => `<svg viewBox="0 0 40 40"><path d="M6 34Q2 16 18 12q14-4 16-10" stroke="${c.body}" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M6 34Q2 16 18 12q14-4 16-10" stroke="${c.dark}" stroke-width="7" stroke-linecap="round" stroke-dasharray="3 7" fill="none" opacity=".7"/></svg>`,
  star: () => `<svg viewBox="0 0 24 24"><path d="M12 1.5l3 7 7.5.6-5.7 5 1.8 7.4L12 17.6 5.4 21.5l1.8-7.4-5.7-5 7.5-.6z" fill="#ffd23f" stroke="#c98a00" stroke-width="1"/></svg>`,
  pan: () => `<svg viewBox="0 0 48 24"><ellipse cx="16" cy="12" rx="14" ry="10" fill="#3b3f46" stroke="#1d1f24" stroke-width="1.4"/><ellipse cx="16" cy="11" rx="10" ry="6.5" fill="#5a606a"/><rect x="28" y="9.5" width="19" height="5" rx="2.5" fill="#8a5a2b"/></svg>`,
  hammer: () => `<svg viewBox="0 0 40 40"><rect x="18" y="12" width="5" height="26" rx="2.5" fill="#a0703c" transform="rotate(-30 20 25)"/><rect x="6" y="4" width="24" height="10" rx="2" fill="#8b9097" stroke="#4b5057" stroke-width="1.2" transform="rotate(-30 20 25)"/></svg>`,
  wrench: () => `<svg viewBox="0 0 40 40"><path d="M27 5a8 8 0 0 0-7 11L6 30a3.5 3.5 0 0 0 5 5l14-14a8 8 0 0 0 11-7l-5 3-4-1-1-4z" fill="#9aa3ad" stroke="#4b5057" stroke-width="1.2"/></svg>`,
  rolling: () => `<svg viewBox="0 0 52 16"><rect x="10" y="2" width="32" height="12" rx="6" fill="#e2b77a" stroke="#9a6b32" stroke-width="1.2"/><rect x="1" y="5.5" width="10" height="5" rx="2.5" fill="#b07c3e"/><rect x="41" y="5.5" width="10" height="5" rx="2.5" fill="#b07c3e"/></svg>`,
  fish: () => `<svg viewBox="0 0 46 22"><path d="M4 11h30M10 5v12M16 4v14M22 5v12M28 6v10" stroke="#9aa3ad" stroke-width="3.4" stroke-linecap="round"/><path d="M4 11h30M10 5v12M16 4v14M22 5v12M28 6v10" stroke="#e9edf2" stroke-width="2" stroke-linecap="round"/><path d="M34 11l9-7v14z" fill="#e9edf2" stroke="#9aa3ad"/><circle cx="6" cy="11" r="4" fill="#e9edf2" stroke="#9aa3ad"/></svg>`,
  boot: () => `<svg viewBox="0 0 36 36"><path d="M8 3h11v18l12 5v7H5V22z" fill="#6b4a2f" stroke="#3a2718" stroke-width="1.2"/></svg>`
};
async function dustUp(x, y, coats, pair, parent) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, dur = reduced ? 1700 : 2900;
  const cl = document.createElement('div'); cl.className = 'brawl' + (reduced ? ' still' : ''); cl.style.left = x + 'px'; cl.style.top = y + 'px';
  const puffs = [];
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + rand(-.15, .15); puffs.push([Math.cos(a) * rand(46, 56), Math.sin(a) * rand(28, 36), rand(40, 54)]); }
  puffs.push([0, 0, 96]);
  const lay = cls => puffs.map(([px, py, sz]) => `<i class="${cls}" style="--x:${px.toFixed(1)}px;--y:${py.toFixed(1)}px;--s:${sz.toFixed(1)}px;--d:${rand(0, .4).toFixed(2)}s"></i>`).join('');
  cl.innerHTML = `<div class="roll">${lay('o')}${lay('f')}<svg class="lines" viewBox="-110 -80 220 160"><path d="M-96-34q-12 14-6 30M96-30q12 14 6 30M-84 40q-10 10-4 20M88 38q10 10 4 22M-30-74q-14-2-24 6M34-72q14-2 24 6"/></svg></div>`;
  (parent || layer).append(cl);
  if (Sound.on) Sound.scratch();
  const t0 = performance.now(), tools = ['pan', 'hammer', 'wrench', 'rolling', 'fish', 'boot'], body = ['paw', 'paw', 'leg', 'leg', 'tail'];
  let n = 0;
  while (performance.now() - t0 < dur) {
    const coat = pick(coats), kind = Math.random() < .55 ? pick(body) : Math.random() < .5 ? 'star' : Math.random() < .25 ? 'curse' : pick(tools);
    const el = document.createElement('div'); el.className = 'bit ' + kind;
    el.innerHTML = kind === 'curse' ? pick(['#@!', '$%&!', '@!#?', '★#!']) : BITS[kind](coat);
    cl.append(el);
    const a = rand(0, Math.PI * 2), limb = body.includes(kind), out = limb ? rand(72, 92) : rand(110, 170);
    const ex = Math.cos(a) * out, ey = Math.sin(a) * out * .75, rot = (a * 180 / Math.PI) + 90;
    const anim = limb
      ? el.animate([{ transform: `translate(-50%,-50%) translate(${ex * .3}px,${ey * .3}px) rotate(${rot}deg) scale(.6)`, opacity: 0 }, { transform: `translate(-50%,-50%) translate(${ex}px,${ey}px) rotate(${rot + rand(-25, 25)}deg) scale(1)`, opacity: 1, offset: .35 }, { transform: `translate(-50%,-50%) translate(${ex * .9}px,${ey * .9}px) rotate(${rot + rand(-40, 40)}deg) scale(1)`, opacity: 1, offset: .7 }, { transform: `translate(-50%,-50%) translate(${ex * .2}px,${ey * .2}px) rotate(${rot}deg) scale(.6)`, opacity: 0 }], { duration: reduced ? 520 : rand(380, 560), easing: 'ease-in-out' })
      : el.animate([{ transform: `translate(-50%,-50%) translate(0,0) rotate(0) scale(.5)`, opacity: 0 }, { transform: `translate(-50%,-50%) translate(${ex * .4}px,${ey * .4 - 20}px) rotate(${rand(-200, 200)}deg) scale(1)`, opacity: 1, offset: .25 }, { transform: `translate(-50%,-50%) translate(${ex}px,${ey + 60}px) rotate(${rand(-540, 540)}deg) scale(.9)`, opacity: 0 }], { duration: reduced ? 700 : rand(800, 1100), easing: 'cubic-bezier(.2,.6,.4,1)' });
    anim.finished.then(() => el.remove()).catch(() => el.remove());
    if (Sound.on && n % 3 === 0) { const c = pick(pair); Math.random() < .6 ? Sound.meow(c.pitch * rand(.95, 1.08), 'yelp') : Sound.thud(); }
    if (Sound.on && n % 5 === 2) Sound.scratch();
    n++; await sleep(reduced ? 170 : rand(70, 130));
  }
  smoke({ left: x - 70, top: y - 55, width: 140, height: 110 }, parent); if (Sound.on) Sound.poof();
  await sleep(380); cl.classList.add('gone'); setTimeout(() => cl.remove(), 500);
}
// jokes come from a shuffled deck remembered on this phone: none repeats until every one has been told
function nextJoke() {
  const list = hooks.t('catJokes').split('|'), key = 'rl.jokes.' + list.length + '.' + list[0].length;
  let d; try { d = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
  if (!d || !Array.isArray(d.order) || d.order.length !== list.length || d.pos >= list.length) {
    const order = list.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    d = { order, pos: 0 };
  }
  const j = list[d.order[d.pos++]]; try { localStorage.setItem(key, JSON.stringify(d)); } catch {} return j;
}
function cry(cat) {   // two little streams of tears for a lost friend
  for (let i = 0; i < 10; i++) setTimeout(() => {
    if (!cat.alive) return; const t = document.createElement('i'); t.className = 'tear';
    t.style.left = (cat.x + (cat.left ? -12 : 12) + rand(-5, 5)) + 'px'; t.style.top = (cat.y - FEET + 22) + 'px'; layer.append(t); setTimeout(() => t.remove(), 900);
  }, i * 380);
}
function dizzy(cat) {
  const d = document.createElement('div'); d.className = 'dizzy'; d.innerHTML = '<span>★</span><span>★</span><span>★</span>';
  d.style.left = cat.x + 'px'; d.style.top = (cat.y - FEET + 2) + 'px'; layer.append(d); setTimeout(() => d.remove(), 1300);
}
function scratchMark(x, y, flip) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 46 40'); s.setAttribute('class', 'scratchmark');
  s.innerHTML = '<path d="M8 4q10 14 6 32"/><path d="M19 2q10 15 6 34"/><path d="M30 4q10 14 6 32"/>';
  s.style.left = (x - 23) + 'px'; s.style.top = (y - 20) + 'px'; if (flip) s.style.transform = 'scaleX(-1)';
  s.style.rotate = rand(-14, 14) + 'deg'; layer.append(s); marks.push(s);
  setTimeout(() => { s.style.opacity = '0'; setTimeout(() => { s.remove(); marks = marks.filter(m => m !== s); }, 1500); }, rand(5000, 8000));
}
// twelve cats: a football match on a pitch they paint themselves (see football.js)
let matchOn = false, nextMatch = 0, footballOn = true;   // football: optional, only when the maximum is 12; the first match a minute after
async function football() {
  if (matchOn) return; matchOn = true;
  const list = [...cats], taken = new Set();
  list.forEach(c => { c.interrupt(); c.hush(); c.holster?.(); c.mode = 'match'; });
  if (layer) layer.style.visibility = 'hidden';
  try { const { playMatch } = await import('./football.js'); await playMatch(list, { onImpostorTake: c => taken.add(c) }); }
  catch (e) { console.warn('football', e); }
  finally {
    if (layer) layer.style.visibility = '';
    for (const c of list) { if (taken.has(c)) { const i = cats.indexOf(c); if (i >= 0) cats.splice(i, 1); c.remove(); } else if (c.mode === 'match') c.mode = null; }
    matchOn = false; nextMatch = Date.now() + rand(240000, 360000); scheduleJoin();
  }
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
  set({ on, sound, count, football = true }) {
    Sound.on = !!sound; if (on && sound) Sound.ensure();
    const was = maxCats === 12 && footballOn;
    maxCats = on ? Math.max(1, Math.min(12, Math.round(count) || 1)) : 0; footballOn = !!football;
    if (maxCats === 12 && footballOn) { if (!was) nextMatch = Date.now() + 60000; } else nextMatch = 0;
    if (!on) {
      enabled = false; clearTimeout(joinTimer); joinTimer = null;
      fallen.forEach(k => { k.el.getAnimations().forEach(a => a.cancel()); k.el.style.visibility = ''; }); fallen = [];
      repairAll(); crackLayer?.remove(); crackLayer = null; builder?.remove(); builder = null; cleaner?.remove(); cleaner = null; removeYarn(); lone.calm = false; document.querySelector('.stadium .fclose')?.click();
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
  football() { football(); },
  playNow() {   // everyone turns up at once for the match
    if (matchOn) return 'on'; if (!enabled) return 'few';
    while (cats.length < Math.max(2, maxCats)) { const used = new Set(cats.map(c => c.v)), free = VARIANTS.filter(v => !used.has(v)); cats.push(new Cat(pick(free.length ? free : VARIANTS))); }
    clearTimeout(joinTimer); joinTimer = null; football(); return 'ok';
  },                                                                       // testing hook
  impostor(i = 0) { nextImp = 0; this.act('impostor', i); },                                      // testing hook
  builder() { spawnBuilder(); },
  cleaner() { spawnCleaner(); },
  madTest() { lone.since = Date.now() - 60000; lone.cries = 3; lone.mad = true; },                       // testing only
  wreckTest(n = 3, c = 3) {   // testing only: knock n things down and crack the glass c times
    const cat = cats[0]; candidates(false).slice(0, n).forEach(el => { fallen.push({ el, cat, wild: true }); fallEl(el, 1); });
    for (let i = 0; i < c; i++) crack(innerWidth * rand(.2, .8), innerHeight * rand(.25, .7), true);
  },                                                                    // testing hook
  rampage(i = 0) { lastRampage = 0; this.act('rampage', i); },                                       // testing hook
  party(i = 0) { lastParty = 0; this.act('teaParty', i); },                                         // testing hook
  fight(i = 0) { lastBrawl = 0; this.act('brawl', i); },                                              // testing hook
  add() { const m = maxCats; maxCats = Math.max(maxCats, cats.length + 1); addCat(); maxCats = m; },    // testing hook
  get count() { return cats.length; }
};
export { catSVG, VARIANTS, ALIEN_SVG, Sound, dustUp };
