// Residency Log — the cats' football match (12 cats). © Ph. Hanan Abdulameer.
// Two teams of six paint the pitch from the top and bottom of the screen until they meet in the middle, then play about a
// minute of comic football: passing, dribbling, tackles, fouls and cards from a striped referee cat, penalties with diving
// keepers, throw-ins, goal kicks, goals and celebrations. The impostor may still crash the match. A close button ends it.
import { catSVG, ALIEN_SVG, Sound, dustUp } from './cats.js';
import { getLang } from './i18n.js';

const S = {
  en: {
    teams: ['Whisker FC', 'Paw United'], close: 'Close', goal: 'GOAL!', foul: 'FOUL!', pen: 'PENALTY!', saved: 'SAVED!', miss: 'MISSED!', half: 'HALF TIME', full: 'FULL TIME',
    draw: 'Draw!', wins: '{x} win!', paint: 'Painting the pitch…', kick: 'Kick-off!', susp: 'Match suspended!', resume: 'Play on!', throwin: 'Throw-in', goalkick: 'Goal kick', freekick: 'Free kick',
    yellow: 'Yellow card!', red: 'RED CARD!', off: 'Unfair!! I barely touched him!',
    talk: ['What a pass!', 'He\'s using his tail — is that allowed?', 'VAR is checking… VAR is asleep.', 'Lovely footwork. Pawwork.', 'The keeper is grooming. In the middle of the match.', 'Somebody threw a fish on the pitch!', 'That shot was purr-fect… ly wide.', 'The crowd goes wild! Both of them.', 'He stopped to chase his own tail!', 'Nutmeg! Or catnip-meg?', 'Is that a dive? It\'s definitely a dive.', 'The referee is not impressed.', 'Tiki-taka? More like tiki-meow.', 'Crossbar! Oh, there isn\'t one. Never mind.', 'Lie down, take a nap, get up, score. Classic.'],
    goalTalk: ['What a strike!', 'Into the top corner!', 'The keeper never saw it coming!', 'Pure class!', 'Off the backside — it counts!'],
    superOn: 'Only one left… SUPER CAT MODE!', superBan: 'SUPER CAT!', superShot: ['A rocket!!', 'Super strike!', 'Unstoppable!'], superSave: 'SUPER SAVE!',
    cheer: ['Go team!!', 'You got this!', 'Pass it!', 'Shoot!!', 'Wooo!', 'Defence!!'], sneak: ['Hold on… isn\'t that the cat who got sent off?', 'Somebody has sneaked back onto the pitch…', 'Thirteen players? Count again…'],
    caughtCheat: ['The referee spotted the sneaky one!', 'Caught you!', 'Back to the bench with you!'], refMiss: ['Hmm?', 'All good here…', '*looks the other way*'], outRef: ['OUT!', 'And stay there!', 'Bench. Now.'], cheatSorry: ['Worth a try…', 'I\'ll be back!', 'Mrrp… fine.'],
    heist: ['The referee has taken the ball!!', 'Wait — the ref is running off with it!', 'Is that… allowed?!'], refMine: ['Mine now!', 'Catch me!', 'Hehe!'], refCaught: ['They got him! Ball back!', 'The referee has been tackled. By everyone.', 'Justice is served.'],
    fight: ['FIGHT! FIGHT!', 'Oh no, they\'re brawling!', 'Fur is flying!', 'Somebody call security!'], imp: 'THE REFEREE WAS THE IMPOSTOR!!', refSus: 'Wait… what is the referee doing?', newRef: 'A new referee runs on. Hopefully a real one.', impWin: 'The cats sent it packing!', impLose: 'It got away with a player…'
  },
  ar: {
    teams: ['نادي الشوارب', 'اتحاد المخالب'], close: 'إغلاق', goal: 'هدف!', foul: 'خطأ!', pen: 'ضربة جزاء!', saved: 'تصدّي!', miss: 'ضاعت!', half: 'نهاية الشوط الأول', full: 'نهاية المباراة',
    draw: 'تعادل!', wins: 'فوز {x}!', paint: 'نرسم الملعب…', kick: 'ضربة البداية!', susp: 'المباراة متوقفة!', resume: 'استئناف اللعب!', throwin: 'رمية تماس', goalkick: 'ضربة مرمى', freekick: 'ضربة حرة',
    yellow: 'بطاقة صفراء!', red: 'بطاقة حمراء!', off: 'ظلم!! بالكاد لمسته!',
    talk: ['يا لها من تمريرة!', 'يلعب بذيله… هل هذا مسموح؟', 'الفار يراجع… الفار نايم.', 'مهارة رائعة بالمخالب!', 'الحارس يلحس فروه بنص المباراة!', 'أحدهم رمى سمكة بالملعب!', 'تسديدة مثالية… خارج المرمى بمتر.', 'الجمهور يشتعل! الاثنين.', 'توقف ليلحق ذيله!', 'كوبري! من بين الأرجل!', 'هذا تمثيل؟ أكيد تمثيل.', 'الحكم مو مقتنع أبداً.', 'تيكي تاكا؟ تيكي مياو!', 'نام شوية، قام، وسجّل. كلاسيكي.'],
    goalTalk: ['يا لها من قذيفة!', 'في الزاوية العليا!', 'الحارس ما شافها!', 'هدف عالمي!', 'بالظهر… ومحسوب!'],
    superOn: 'بقى لاعب واحد… وضع القط الخارق!', superBan: 'القط الخارق!', superShot: ['صاروخ!!', 'تسديدة خارقة!', 'لا يمكن إيقافه!'], superSave: 'تصدٍّ خارق!',
    cheer: ['يلا يا فريق!!', 'تقدرون!', 'مرّر!', 'شوت!!', 'هيييه!', 'دفاع!!'], sneak: ['لحظة… مو هذا اللي طردوه؟', 'أحد تسلّل للملعب…', 'ثلاث عشر لاعب؟ عدّوا مرة ثانية…'],
    caughtCheat: ['الحكم كشف المتسلّل!', 'مسكتك!', 'ارجع للدكة!'], refMiss: ['هممم؟', 'كلشي تمام…', '*يباوع للجهة الثانية*'], outRef: ['برّا!', 'وابقَ هناك!', 'للدكة. هسه.'], cheatSorry: ['تستاهل المحاولة…', 'راجع!', 'مرررب… ماشي.'],
    heist: ['الحكم أخذ الكرة!!', 'لحظة — الحكم هارب بيها!', 'هذا مسموح؟!'], refMine: ['صارت لي!', 'امسكوني!', 'هيهي!'], refCaught: ['مسكوه! رجعت الكرة!', 'الحكم انضرب… من الكل.', 'العدالة تحققت.'],
    fight: ['عركة! عركة!', 'لا لا، تعاركوا!', 'الفرو يطير بالهوا!', 'نادوا الأمن!'], imp: 'الحكم كان هو الدخيل!!', refSus: 'لحظة… شنو يسوي الحكم؟', newRef: 'حكم جديد يدخل الملعب… إن شاء الله حقيقي.', impWin: 'القطط طردوه!', impLose: 'هرب ومعه لاعب…'
  }
};
const L = () => S[getLang?.() === 'ar' ? 'ar' : 'en'];
const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TEAM = [{ c: '#e63946', d: '#9d1c27' }, { c: '#2f7bff', d: '#1b4aa8' }];
const REF_V = { body: '#e9e4da', dark: '#8f877a', light: '#ffffff', iris: '#7bbf3a', pat: '' };

// Sounds made on the spot (no extra files)
const FX = {
  whistle(n = 1, long = false) {
    const c = Sound.ensure?.(); if (!c || !Sound.on) return;
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + i * (long ? .5 : .28), d = long ? .42 : .2, o = c.createOscillator(), lf = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = 2650; lf.frequency.value = 38; lg.gain.value = 140; lf.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + .02); g.gain.setValueAtTime(.09, t + d - .04); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(Sound.master); o.start(t); lf.start(t); o.stop(t + d + .02); lf.stop(t + d + .02);
    }
  },
  kick(power = 1) {
    const c = Sound.ensure?.(); if (!c || !Sound.on) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(70, t + .08); g.gain.setValueAtTime(.12 * power, t); g.gain.exponentialRampToValueAtTime(.001, t + .1);
    o.connect(g).connect(Sound.master); o.start(t); o.stop(t + .11);
  },
  crowd(big = false) {
    const c = Sound.ensure?.(); if (!c || !Sound.on) return; const t = c.currentTime, s = Sound.noise(big ? 2.4 : 1.2), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .6; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(big ? .16 : .06, t + .35); g.gain.exponentialRampToValueAtTime(.0001, t + (big ? 2.3 : 1.1));
    s.connect(f).connect(g).connect(Sound.master); s.start(t);
  }
};

export async function playMatch(players12, { onImpostorTake } = {}) {
  const T = L(), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ---------- stage ----------
  const st = document.createElement('div'); st.className = 'stadium'; st.setAttribute('role', 'dialog'); st.setAttribute('aria-label', T.teams.join(' vs '));
  const vw = innerWidth, vh = innerHeight, top = 78, bot = 28, W = Math.round(Math.min(vw - 36, (vh - top - bot) / 1.5)), H = Math.round(Math.min(vh - top - bot, W * 1.62));
  const ox = Math.round((vw - W) / 2), oy = top + Math.round((vh - top - bot - H) / 2);
  const u = H / 600, s = Math.max(.3, Math.min(.46, W / 84 / 8.5));   // speed unit; cat scale
  const GW = W * .34, PB = { w: W * .62, d: H * .16 }, GA = { w: W * .36, d: H * .06 }, SPOT = H * .115;
  st.innerHTML = `
    <div class="sb"><div class="sbt" style="--c:${TEAM[0].c}">${T.teams[0]}</div><div class="sbs"><b id="fsA">0</b><span>–</span><b id="fsB">0</b><small id="fClock">0'</small></div><div class="sbt" style="--c:${TEAM[1].c}">${T.teams[1]}</div></div>
    <div class="fcom" id="fCom">${T.paint}</div>
    <button class="fclose" aria-label="${T.close}">✕</button>
    <div class="pitchwrap" style="left:${ox}px;top:${oy}px;width:${W}px;height:${H}px">
      <div class="half ht"><div class="grass" style="height:${H}px"></div></div>
      <div class="half hb"><div class="grass" style="height:${H}px;top:auto;bottom:0"></div></div>
      <div class="field" id="fField"></div>
      <div class="fbanner" id="fBan"></div>
    </div>`;
  document.body.append(st);
  // the app behind the stadium stops rendering entirely while the match is on (saves battery and keeps the game smooth)
  const keepY = scrollY; document.body.classList.add('fb-on');
  const field = st.querySelector('#fField'), com = st.querySelector('#fCom'), ban = st.querySelector('#fBan');
  const lines = `<svg class="flines" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}"/><line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}"/><circle cx="${W / 2}" cy="${H / 2}" r="${W * .14}"/><circle cx="${W / 2}" cy="${H / 2}" r="2.5" class="dot"/>
    <rect x="${(W - PB.w) / 2}" y="1.5" width="${PB.w}" height="${PB.d}"/><rect x="${(W - GA.w) / 2}" y="1.5" width="${GA.w}" height="${GA.d}"/><circle cx="${W / 2}" cy="${SPOT}" r="2.2" class="dot"/><path d="M${W / 2 - W * .1} ${PB.d}A${W * .14} ${W * .14} 0 0 0 ${W / 2 + W * .1} ${PB.d}"/>
    <rect x="${(W - PB.w) / 2}" y="${H - 1.5 - PB.d}" width="${PB.w}" height="${PB.d}"/><rect x="${(W - GA.w) / 2}" y="${H - 1.5 - GA.d}" width="${GA.w}" height="${GA.d}"/><circle cx="${W / 2}" cy="${H - SPOT}" r="2.2" class="dot"/><path d="M${W / 2 - W * .1} ${H - PB.d}A${W * .14} ${W * .14} 0 0 1 ${W / 2 + W * .1} ${H - PB.d}"/>
    <path d="M1.5 9A8 8 0 0 0 9 1.5M${W - 9} 1.5A8 8 0 0 0 ${W - 1.5} 9M1.5 ${H - 9}A8 8 0 0 1 9 ${H - 1.5}M${W - 9} ${H - 1.5}A8 8 0 0 1 ${W - 1.5} ${H - 9}"/></svg>`;
  st.querySelectorAll('.grass').forEach(g => { g.innerHTML = lines; });
  const goalEl = (bottom) => { const g = document.createElement('div'); g.className = 'fgoal' + (bottom ? ' b' : ''); Object.assign(g.style, { left: (W - GW) / 2 + 'px', width: GW + 'px' }); field.append(g); return g; };

  let closed = false, finish; const done = new Promise(r => { finish = r; });
  st.querySelector('.fclose').onclick = () => { closed = true; finish(); };
  const say = (txt, ms = 2200) => { com.textContent = txt; com.classList.remove('pop'); void com.offsetWidth; com.classList.add('pop'); clearTimeout(say.t); say.t = setTimeout(() => { if (com.textContent === txt) com.classList.remove('pop'); }, ms); };
  const banner = async (txt, cls = '', ms = 1600) => { ban.className = 'fbanner on ' + cls; ban.textContent = txt; await sleep(ms); ban.className = 'fbanner'; };

  // ---------- sprites ----------
  const sprite = (v, cls) => { const w = document.createElement('div'); w.className = 'fp ' + (cls || ''); w.innerHTML = `<i class="ring"></i><div class="cat is-sit sit">${catSVG(v)}</div><b class="num"></b>`; field.append(w); return w; };
  const P = players12.slice(0, 12).map((c, i) => ({ i, src: c, team: i % 2, v: c.v, x: 0, y: 0, vx: 0, vy: 0, pose: 'sit', left: false, el: null, off: false, nap: 0, gone: false, sp: rand(.095, .115) * u, cool: 0 }));
  const teams = [P.filter(p => p.team === 0), P.filter(p => p.team === 1)];
  teams.forEach(tm => tm.forEach((p, k) => { p.role = k === 0 ? 'gk' : 'fp'; p.k = k; }));
  // formation (team 0 attacks downwards; team 1 mirrored)
  const FORM = [[.5, .035], [.28, .2], [.72, .2], [.5, .3], [.32, .42], [.68, .42]];
  const homeOf = p => { const f = FORM[p.k] || [.5, .3]; return { x: f[0] * W, y: (p.team ? 1 - f[1] : f[1]) * H }; };
  for (const p of P) {
    p.el = sprite(p.v); p.el.style.setProperty('--tc', TEAM[p.team].c); p.el.querySelector('.num').textContent = p.k + 1; if (p.role === 'gk') p.el.classList.add('gk');
  }
  const ref = { x: W * .85, y: H / 2, el: sprite(REF_V, 'ref'), pose: 'sit', left: true };
  const dressRef = el => {   // black-and-white striped kit, black cap, whistle, REF badge, yellow ring
    const sv = el.querySelector('.cat svg');
    sv.insertAdjacentHTML('afterbegin', '<defs><pattern id="refStr" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#fff"/><rect width="4" height="8" fill="#111"/></pattern></defs>');
    const heads = sv.querySelectorAll('.head');
    const caps = ['<g class="refcap"><path d="M97 33q2-12 16-12 15 0 18 11z" fill="#111"/><path d="M112 31.5l24 2.5-2 2.6-22-2z" fill="#111"/><path d="M100 30q12-5 28-1" stroke="#ffd23f" stroke-width="1.6" fill="none"/></g>',
                  '<g class="refcap"><path d="M64 31q2-12 20-12 18 0 20 12z" fill="#111"/><path d="M70 29q14-5 28 0" stroke="#ffd23f" stroke-width="1.6" fill="none"/><path d="M76 30h18l2 3H74z" fill="#222"/></g>'];
    heads.forEach((h, i) => h.insertAdjacentHTML('beforeend', caps[i] || caps[0]));
    el.querySelector('.num').textContent = 'REF';
    el.insertAdjacentHTML('beforeend', '<i class="whistle"></i>');
  };
  dressRef(ref.el);
  const ball = { x: W / 2, y: H / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: null, spin: 0, el: document.createElement('div') };
  ball.el.className = 'fball'; ball.el.innerHTML = '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9.2" fill="#fff" stroke="#222" stroke-width="1"/><path d="M10 6.2l3.6 2.6-1.4 4.2H7.8L6.4 8.8z" fill="#222"/><path d="M10 .8v5.4M13.6 8.8l5-1.8M12.2 13l3.2 4.4M7.8 13l-3.2 4.4M6.4 8.8l-5-1.8" stroke="#222" stroke-width="1"/></svg>';
  field.append(ball.el);
  const S0 = s * (W < 330 ? .92 : 1);
  const draw = (o, scaleMul = 1) => { if (!o.el) return; if (o.super) scaleMul = 1.25; o.el.style.transform = `translate(${o.x}px,${o.y}px)`; const c = o.el.querySelector('.cat'); const cls = `cat ${['sit', 'groom', 'sorry'].includes(o.pose) ? 'is-sit' : 'is-stand'} ${o.pose}${o.face ? ' f-' + o.face : ''}${o.left ? ' left' : ''}`; if (c.className !== cls) c.className = cls; c.style.transform = `translate(${-42 * S0 * scaleMul}px,${-63 * S0 * scaleMul}px) scale(${S0 * scaleMul})`; o.el.style.zIndex = Math.round(o.y + 10); };
  // steady gaits: a cat only changes walk/run/sit or turns around when the change lasts, so poses never flicker frame to frame
const stride = (o, moved, want, dx, now, rest = 'sit') => {
  if (moved) { o.lastMove = now; if (Math.abs(dx) > 3) { if ((dx < 0) !== o.left) { o.turnT ??= now; if (now - o.turnT > 120) { o.left = dx < 0; o.turnT = null; } } else o.turnT = null; } }
  const moving = now - (o.lastMove || 0) < 260, g = moving ? want : rest;
  if (g !== o.gait) { o.gaitT ??= now; if (now - o.gaitT > (o.gait ? 180 : 0)) { o.gait = g; o.gaitT = null; } } else o.gaitT = null;
  o.pose = o.gait;
};
  const drawBall = () => { const b = ball; b.el.style.transform = `translate(${b.x}px,${b.y}px)`; const sv = b.el.querySelector('svg'); sv.style.transform = `translate(-50%,calc(-50% - ${b.z}px)) rotate(${b.spin}deg)`; b.el.style.zIndex = Math.round(b.y + 11); };

  // ---------- 1) painting the pitch: each team works from its end towards the middle ----------
  P.forEach(p => { p.el.style.opacity = '0'; });
  const ht = st.querySelector('.ht'), hb = st.querySelector('.hb');
  const paintMs = reduced ? 1200 : 3600;
  // painters line up across the edge of their half
  teams.forEach((tm, ti) => tm.forEach((p, k) => { p.x = W * (k + .5) / tm.length; p.y = ti ? H : 0; p.pose = 'walk'; p.left = k % 2 === 0; p.el.style.opacity = '1'; draw(p); }));
  ref.el.style.opacity = '0'; ball.el.style.opacity = '0';
  await sleep(250);
  FX.whistle(1);
  const t0 = performance.now();
  await new Promise(res => {
    const step = now => {
      if (closed) return res(); const k = Math.min(1, (now - t0) / paintMs), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      ht.style.height = (e * 50) + '%'; hb.style.height = (e * 50) + '%';
      teams[0].forEach(p => { p.y = e * H / 2 - 4; draw(p); }); teams[1].forEach(p => { p.y = H - e * H / 2 + 14; draw(p); });
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
  if (closed) return cleanup();
  const goals = [goalEl(false), goalEl(true)];
  goals.forEach(g => g.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.3,1.5,.5,1)' }));
  st.classList.add('lit'); FX.crowd(true);
  ref.el.style.opacity = '1'; ball.el.style.opacity = '1';

  // ---------- 2) the match ----------
  const MATCH = window.__fbMatch || 300000, score = [0, 0]; let clock = 0, phase = 'setup', phaseUntil = 0, kickTeam = Math.random() < .5 ? 0 : 1, half2 = false, talkAt = 6000;
  const setScore = () => { st.querySelector('#fsA').textContent = score[0]; st.querySelector('#fsB').textContent = score[1]; };
  const goalY = team => team === 0 ? H : 0;           // where `team` attacks
  const inBox = (x, y, defTeam) => Math.abs(x - W / 2) < PB.w / 2 && (defTeam === 0 ? y < PB.d : y > H - PB.d);
  const active = p => !p.off && !p.gone && p.el;
  const kick = (p, tx, ty, power, lift = 0) => {
    const dx = tx - ball.x, dy = ty - ball.y, d = Math.hypot(dx, dy) || 1;
    ball.owner = null; ball.last = p; ball.rolled = false; ball.vx = dx / d * power * u; ball.vy = dy / d * power * u; ball.vz = lift; ball.z = Math.max(ball.z, 1);
    p.cool = 380; FX.kick(Math.min(1.4, power * 2));
  };
  const place = (p, x, y) => { p.x = x; p.y = y; p.vx = p.vy = 0; draw(p); };
  const kickoff = async (team) => {
    phase = 'setup'; ball.owner = null; ball.vx = ball.vy = ball.vz = ball.z = 0; ball.x = W / 2; ball.y = H / 2; drawBall();
    for (const p of P) if (active(p)) { const h = homeOf(p); p.tx = h.x; p.ty = p.team ? Math.max(H / 2 + 14, h.y) : Math.min(H / 2 - 14, h.y); }
    const taker = teams[team].filter(active).sort((a, b) => Math.hypot(a.x - W / 2, a.y - H / 2) - Math.hypot(b.x - W / 2, b.y - H / 2)).find(p => p.role !== 'gk');
    if (taker) { taker.tx = W / 2 + (taker.x < W / 2 ? -6 : 6); taker.ty = H / 2 + (team ? 10 : -10); }
    phase = 'walk'; phaseUntil = clock + 1600; await sleep(1500); if (closed) return;
    FX.whistle(1); phase = 'play';
    if (taker) { ball.owner = taker; taker.hold = 300; }
  };
  const nearestTo = (list, x, y) => list.filter(active).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];

  // set pieces & events are async scripts that pause normal play
  let busyScript = false;
  const script = fn => { if (busyScript) return; busyScript = true; phase = 'script'; P.forEach(p => { p.tx = p.x; p.ty = p.y; }); fn().catch(e => console.warn('football', e)).finally(() => { busyScript = false; if (phase === 'script' || phase === 'walk') phase = 'play'; }); };

  const celebrate = async (team, scorer) => {
    score[team]++; setScore(); FX.whistle(1); FX.crowd(true); say(pick(T.goalTalk), 3000);
    if (Sound.on) setTimeout(() => Sound.meow(scorer?.src?.pitch || 1, 'any', scorer?.src?.voice), 300);
    confetti(TEAM[team].c);
    banner(T.goal, 'goal t' + team, 2200);
    const mates = teams[team].filter(p => active(p) && p.role !== 'gk');
    if (scorer) { scorer.face = 'happy'; scorer.tx = scorer.x + (scorer.x < W / 2 ? 40 : -40); scorer.ty = scorer.y + (team ? 40 : -40); mates.forEach(m => { m.face = 'happy'; m.tx = (scorer.tx) + rand(-24, 24); m.ty = scorer.ty + rand(-18, 18); }); }
    teams[1 - team].filter(active).forEach(m => { m.face = 'sorry'; });
    P.filter(p => p.bench && p.el).forEach(p => { if (p.team === team) { bubble(p, pick(T.cheer), 1600); p.pose = 'jump'; p.jumpT = clock + 1500; } });
    phase = 'celebrate'; await sleep(2600);
    P.forEach(p => { p.face = ''; });
    await kickoff(1 - team);
  };
  const foul = (victim, offender) => script(async () => {
    FX.whistle(1); say(T.foul, 1800);
    const fx = ball.x, fy = ball.y; ball.owner = null; ball.vx = ball.vy = 0;
    ref.tx = fx + 26; ref.ty = fy;
    victim.pose = 'sorry'; victim.face = 'sorry'; victim.rolling = 900;    // a dramatic roll on the grass
    await sleep(900);
    const r = Math.random(), card = r < .12 ? 'red' : r < .55 ? 'yellow' : '';
    if (card || offender.yel) {
      const c = card === 'red' || (card && offender.yel) ? 'red' : 'yellow';
      ref.card = c; ref.left = offender.x < ref.x; say(c === 'red' ? T.red : T.yellow, 2000); FX.whistle(1);
      showCard(c); await sleep(1300); ref.card = '';
      if (c === 'yellow') offender.yel = true;
      else {   // sent off: protests, then sulks off the pitch
        offender.face = 'sorry'; bubble(offender, T.off, 1800); await sleep(900);
        sendOff(offender);
      }
    }
    victim.face = ''; victim.pose = 'sit';
    if (!offender.off && Math.random() < .2) { fightAt = Infinity; await fightBody(victim, offender); return; }   // tempers flare
    const defTeam = 1 - victim.team;
    if (inBox(fx, fy, defTeam)) await penalty(victim.team);
    else {
      say(T.freekick, 1400); ball.x = fx; ball.y = fy; ball.z = 0; drawBall(); place(victim, fx + (victim.left ? 8 : -8), fy + (victim.team ? 10 : -10));
      await sleep(800); FX.whistle(1);
      const dg = Math.abs(goalY(victim.team) - fy);
      if (dg < H * .38) kick(victim, W / 2 + rand(-GW * .45, GW * .45), goalY(victim.team), .62, 4);
      else { const to = bestPass(victim); if (to) kick(victim, to.x, to.y, .45, 2); else kick(victim, W / 2, goalY(victim.team), .4, 2); }
    }
  });
  const penalty = async (team) => {
    phase = 'script'; FX.whistle(2); FX.crowd(); await banner(T.pen, 'pen', 1300); if (closed) return;
    const defT = 1 - team, gy = goalY(team), sy = team === 0 ? H - SPOT : SPOT;
    const taker = teams[team].filter(active).filter(p => p.role !== 'gk').sort(() => Math.random() - .5)[0], keeper = teams[defT].find(p => p.role === 'gk' && active(p));
    // everyone else waits outside the box
    for (const p of P) if (active(p) && p !== taker && p !== keeper) { p.tx = W / 2 + rand(-W * .4, W * .4); p.ty = team === 0 ? H - PB.d - rand(12, 40) : PB.d + rand(12, 40); }
    ball.owner = null; ball.vx = ball.vy = 0; ball.x = W / 2; ball.y = sy; ball.z = 0; drawBall();
    if (taker) { taker.tx = W / 2; taker.ty = sy + (team === 0 ? -16 : 16); }
    if (keeper) { keeper.tx = W / 2; keeper.ty = gy + (team === 0 ? -6 : 6); }
    phase = 'walk'; await sleep(1700); if (closed || !taker) return;
    say('…', 1200); await sleep(900); FX.whistle(1);
    const side = pick([-1, 0, 1]), aim = W / 2 + side * GW * rand(.25, .42), dive = pick([-1, 0, 1]);
    kick(taker, aim, gy + (team === 0 ? 20 : -20), .72, 3);
    if (keeper) { keeper.dive = { dir: dive, t: 520 }; }
    phase = 'play';
    // the save is decided by the dive matching the shot (the physics below handles the rest)
    penaltyCheck = { keeper, side, dive, t: clock };
  };
  let penaltyCheck = null;
  const bestPass = p => {
    const mates = teams[p.team].filter(m => active(m) && m !== p && m.role !== 'gk' && !m.nap);
    const fwd = m => p.team === 0 ? m.y - p.y : p.y - m.y;
    const opp = teams[1 - p.team].filter(active);
    const free = m => Math.min(...opp.map(o => Math.hypot(o.x - m.x, o.y - m.y))) > 26 * u;
    const cands = mates.filter(free).sort((a, b) => fwd(b) - fwd(a));
    return cands[0] || mates[0] || null;
  };
  const bubble = (p, txt, ms = 1600) => { const b = document.createElement('div'); b.className = 'fbub'; b.textContent = txt; b.style.left = p.x + 'px'; b.style.top = (p.y - 70 * S0) + 'px'; field.append(b); setTimeout(() => b.remove(), ms); };
  const showCard = c => { const k = document.createElement('div'); k.className = 'fcard ' + c; k.style.left = ref.x + 'px'; k.style.top = (ref.y - 64 * S0) + 'px'; field.append(k); setTimeout(() => k.remove(), 1300); };
  const confetti = color => { for (let i = 0; i < 40; i++) { const c = document.createElement('i'); c.className = 'fconf'; c.style.left = rand(0, W) + 'px'; c.style.top = '-10px'; c.style.background = i % 3 ? color : '#ffd23f'; field.append(c); c.animate([{ transform: `translate(0,0) rotate(0)` }, { transform: `translate(${rand(-40, 40)}px,${H * rand(.5, 1)}px) rotate(${rand(200, 720)}deg)`, opacity: 0 }], { duration: rand(1400, 2400), easing: 'ease-in' }).finished.then(() => c.remove()).catch(() => c.remove()); } };

  // the last cat standing: SUPER CAT — plays and keeps goal far better, the more opponents there are
  const makeSuper = p => {
    p.super = true; p.el?.classList.add('super'); p.face = 'happy'; setTimeout(() => { if (p.face === 'happy') p.face = ''; }, 1500);
    say(T.superOn, 3200); banner(T.superBan, 'super', 1800); FX.crowd(true); bubble(p, '💪', 1500);
  };
  const superTick = (p, tm, dt, now) => {
    const opp = teams[1 - tm].filter(active).length, boost = 1 + .15 * opp, sp = p.sp * boost;
    const myGoalY = tm === 0 ? 0 : H, gy = goalY(tm), owner = ball.owner;
    const shotAtMe = !owner && (tm === 0 ? ball.vy < -.18 * u : ball.vy > .18 * u) && Math.abs(ball.y - myGoalY) < H * .5;
    const threat = owner && owner.team !== tm && Math.abs(owner.y - myGoalY) < H * .28;
    let tx, ty, s2 = sp;
    if (owner === p) {   // unstoppable run at goal
      tx = W / 2 + (p.x - W / 2) * .5 + Math.sin(now / 300) * 14; ty = p.y + Math.sign(gy - p.y) * 60; s2 = sp * .95;
      p.decide = (p.decide || 0) - dt;
      if (!p.hold && !p.cool && p.decide <= 0) { p.decide = rand(250, 500); if (Math.abs(gy - p.y) < H * .5 && Math.random() < .7) { kick(p, W / 2 + rand(-GW * .35, GW * .35), gy, Math.min(1.05, .8 + .03 * opp), rand(2, 5)); say(pick(T.superShot), 1400); } }
    } else if (shotAtMe || threat) {   // back in goal in a flash
      tx = Math.max(W / 2 - GW / 2 + 6, Math.min(W / 2 + GW / 2 - 6, ball.x)); ty = myGoalY + (tm === 0 ? 1 : -1) * Math.min(GA.d, 18 * u); s2 = sp * 1.7;
      if (shotAtMe) p.pose = 'jump';
    } else { tx = owner ? owner.x : ball.x + ball.vx * 100; ty = owner ? owner.y : ball.y + ball.vy * 100; }
    tx = Math.max(4, Math.min(W - 4, tx)); ty = Math.max(4, Math.min(H - 4, ty));
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d > 2) { const m = Math.min(d, s2 * dt); p.x += dx / d * m; p.y += dy / d * m; }
    stride(p, d > 2, shotAtMe && !owner ? 'jump' : 'run', dx, now);
    // saves and loose balls
    if (!ball.owner && !p.cool && ball.z < 22 && Math.hypot(ball.x - p.x, ball.y - p.y) < 16 * u + 6) {
      const fast = Math.hypot(ball.vx, ball.vy) > .35 * u;
      let take = !fast;
      if (fast && !ball.rolled) { ball.rolled = true; take = ball.last?.team === tm || Math.random() < Math.min(.95, .45 + .08 * opp); }
      if (take) { if (fast && ball.last?.team !== tm) { say(T.superSave, 1600); bubble(p, '🧤', 900); FX.crowd(); } ball.owner = p; ball.last = p; ball.vx = ball.vy = 0; p.hold = 200; }
    }
    // tackles
    if (owner && owner.team !== tm && !p.cool && Math.hypot(owner.x - p.x, owner.y - p.y) < 12 * u + 4) {
      p.cool = 450; if (Math.random() < Math.min(.95, .6 + .05 * opp)) { ball.owner = p; ball.last = p; p.hold = 200; owner.cool = 700; FX.kick(.6); bubble(owner, pick(['?!', '🙀', 'how?!']), 800); }
    }
    draw(p);
  };
  // sent-off cats sit behind their own goal and cheer… and sneak back on now and then until the referee notices
  const benchSpot = p => { const mates = P.filter(q => q.bench && q.team === p.team), k = Math.max(0, mates.indexOf(p)), side = k % 2 ? 1 : -1, n = Math.floor(k / 2);
    return { x: W / 2 + side * (GW / 2 + 16 + n * 22), y: p.team === 0 ? -14 : H + 16 }; };
  const sendOff = p => { p.off = true; p.bench = true; p.cheat = false; p.chase = false; p.face = 'sorry'; if (ball.owner === p) ball.owner = null; p.cheerAt = clock + rand(3000, 6000); setTimeout(() => { if (p.face === 'sorry') p.face = ''; }, 2500); };
  let cheatAt = rand(8000, 16000);
  const kickOut = p => script(async () => {
    ref.busy = true; FX.whistle(3); say(pick(T.caughtCheat), 2400); if (ball.owner === p) ball.owner = null;
    await new Promise(res => { let last = performance.now(); const step = now => { if (closed || !p.el) return res(); const dt = Math.min(40, now - last); last = now; const dx = p.x - ref.x, dy = p.y - ref.y, d = Math.hypot(dx, dy); if (d < 14 * u + 4) return res(); ref.x += dx / d * .17 * u * dt; ref.y += dy / d * .17 * u * dt; ref.left = dx < 0; ref.pose = 'run'; draw(ref); requestAnimationFrame(step); }; requestAnimationFrame(step); });
    if (closed || !p.el) { ref.busy = false; return; }
    ref.el.style.visibility = p.el.style.visibility = 'hidden';
    await dustUp((ref.x + p.x) / 2, (ref.y + p.y) / 2 - 14, [REF_V, p.v], [{ pitch: 1 }, p.src || {}], field);
    if (closed) return;
    ref.el.style.visibility = p.el.style.visibility = ''; ref.pose = 'sit'; draw(ref); bubble(ref, pick(T.outRef), 1400);
    sendOff(p); bubble(p, pick(T.cheatSorry), 1600); ref.busy = false;
  });
  const benchTick = dt => {
    for (const p of P) {
      if (!p.el || p.gone) continue;
      if (p.bench) {   // walk to the bench behind their goal, then cheer
        const sp = benchSpot(p), dx = sp.x - p.x, dy = sp.y - p.y, d = Math.hypot(dx, dy);
        if (d > 2) { const m = Math.min(d, p.sp * dt); p.x += dx / d * m; p.y += dy / d * m; }
        stride(p, d > 2, 'walk', d > 2 ? dx : (W / 2 - p.x), performance.now(), p.jumpT > clock ? 'jump' : 'sit');
        if (d <= 2) { p.left = p.x > W / 2; if (clock > p.cheerAt) { p.cheerAt = clock + rand(4000, 9000); bubble(p, pick(T.cheer), 1500); p.pose = 'jump'; p.jumpT = clock + 600; } }
        draw(p);
      }
    }
    // a benched cat sneaks back on…
    if (clock > cheatAt && phase === 'play' && !busyScript) {
      cheatAt = clock + rand(6000, 14000);
      const b = P.filter(p => p.bench && p.el); if (b.length) { const p = pick(b); p.bench = false; p.off = false; p.cheat = true; p.face = ''; p.noticeAt = clock + rand(12000, 26000); p.misses = 0; bubble(p, '🤫', 1500); say(pick(T.sneak), 2600); }
    }
    // …until the referee notices
    for (const p of P) if (p.cheat && p.el && clock > p.noticeAt && phase === 'play' && !busyScript && !ref.gone && !ref.busy) {
      if (p.misses < 2 && Math.random() < .55) { p.misses++; p.noticeAt = clock + rand(8000, 15000); bubble(ref, pick(T.refMiss), 1400); continue; }   // he looks right at them… and misses it (never more than twice)
      p.cheat = false; kickOut(p); break;
    }
  };
  // the referee steals the ball and runs off with it; everyone chases, some cut him off; when caught: a brawl
  let heistAt = window.__fbHeist || rand(20000, 45000);   // __fbHeist: testing only
  const heist = () => script(async () => {
    if (ref.gone) return;
    ref.busy = true; FX.whistle(2); say(pick(T.heist), 2400);
    // he trots to the ball and simply picks it up
    ball.owner = null; ball.vx = ball.vy = 0;
    await new Promise(res => { let last = performance.now(); const step = now => { if (closed) return res(); const dt = Math.min(40, now - last); last = now; const dx = ball.x - ref.x, dy = ball.y - ref.y, d = Math.hypot(dx, dy); if (d < 6) return res(); ref.x += dx / d * .16 * u * dt; ref.y += dy / d * .16 * u * dt; ref.left = dx < 0; ref.pose = 'run'; draw(ref); requestAnimationFrame(step); }; requestAnimationFrame(step); });
    if (closed) return;
    bubble(ref, pick(T.refMine), 1400); FX.crowd();
    const chasers = P.filter(p => active(p) && !p.taken);
    chasers.forEach((c, i) => { c.chase = true; c.face = 'mad'; c.icpt = i % 2 === 1 || c.role === 'gk'; });   // half of them cut him off
    let rv = { x: 0, y: 0 }, tgt = null, ret = 0, caught = null;
    const RS = .14 * u;
    await new Promise(res => {
      const t1 = performance.now(), tired = t1 + rand(9000, 13000), shock = t1 + 1600; let last = t1;   // a moment of disbelief gives him a head start
      chasers.forEach(c => { c.pose = 'startle'; draw(c); });
      const step = now => {
        if (closed) return res(); const dt = Math.min(40, now - last); last = now;
        // the referee plans his escape: every few frames he tries 24 directions, looks ~0.9 s ahead along each,
        // predicts where every chaser will be (they run at him, the cutters aim ahead of him), and takes the path that
        // keeps him farthest from all of them — never through them, never into a corner — preferring to keep his line.
        const sp = now > tired ? RS * .55 : RS;
        if (!tgt || now > ret) {
          const live = chasers.filter(active); let best = null, bs = -Infinity;
          for (let k = 0; k < 24; k++) {
            const a = k / 24 * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a); let worst = Infinity, wall = 0;
            for (let st = 1; st <= 6; st++) {
              const t = st * 150, px = ref.x + ux * sp * t, py = ref.y + uy * sp * t;
              const edge = Math.min(px, W - px, py, H - py); if (edge < 0) { worst = -1e9; break; } if (edge < 36 * u) wall += (36 * u - edge) * 1.6;
              for (const c of live) {   // where will this cat be at time t?
                const ax = c.icpt ? px : ref.x, ay = c.icpt ? py : ref.y, cdx = ax - c.x, cdy = ay - c.y, cd = Math.hypot(cdx, cdy) || 1, mv = Math.min(cd, c.sp * 1.05 * t);
                worst = Math.min(worst, Math.hypot(px - (c.x + cdx / cd * mv), py - (c.y + cdy / cd * mv)));
              }
            }
            const keep = tgt ? (ux * tgt.ux + uy * tgt.uy) * 10 : 0;   // smooth runs, no zig-zag dithering
            const score = worst - wall + keep + rand(0, 4);
            if (score > bs) { bs = score; best = { ux, uy }; }
          }
          tgt = best || { ux: 1, uy: 0 }; ret = now + 140;
        }
        rv = { x: tgt.ux * sp, y: tgt.uy * sp };
        ref.x = Math.max(6, Math.min(W - 6, ref.x + rv.x * dt)); ref.y = Math.max(6, Math.min(H - 6, ref.y + rv.y * dt)); ref.left = rv.x < 0; ref.pose = 'run'; draw(ref);
        ball.x = ref.x + (ref.left ? -7 : 7) * u; ball.y = ref.y + 2; ball.z = 0; ball.spin += 6; drawBall();
        if (now < shock) { requestAnimationFrame(step); return; }
        for (const c of chasers) {
          if (!active(c)) continue;
          let gx = ref.x, gy = ref.y;
          if (c.icpt) {   // aim where he will be: lead time = distance / own speed, capped
            const lead = Math.min(1600, Math.hypot(ref.x - c.x, ref.y - c.y) / (c.sp * 1.05));
            gx = Math.max(4, Math.min(W - 4, ref.x + rv.x * lead)); gy = Math.max(4, Math.min(H - 4, ref.y + rv.y * lead));
          }
          const cx = gx - c.x, cy = gy - c.y, cd = Math.hypot(cx, cy) || 1, csp = c.sp * 1.05;
          c.x += cx / cd * Math.min(cd, csp * dt); c.y += cy / cd * Math.min(cd, csp * dt); c.left = cx < 0; c.pose = 'run'; draw(c);
          if (Math.hypot(ref.x - c.x, ref.y - c.y) < 11 * u + 4) { caught = c; return res(); }
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    if (closed) return;
    // the pile-on
    const pile = chasers.filter(c => active(c) && Math.hypot(c.x - ref.x, c.y - ref.y) < 90 * u).slice(0, 5); if (caught && !pile.includes(caught)) pile.push(caught);
    say(pick(T.fight), 2000); FX.whistle(3);
    [ref.el, ...pile.map(c => c.el)].forEach(e => { e.style.visibility = 'hidden'; }); ball.el.style.visibility = 'hidden';
    await dustUp(ref.x, ref.y - 14, [REF_V, ...pile.map(c => c.v)], [{ pitch: 1 }, ...pile.map(c => c.src || {})], field);
    if (closed) return;
    pile.forEach((c, i) => { const a = i / pile.length * Math.PI * 2; c.x = Math.max(6, Math.min(W - 6, ref.x + Math.cos(a) * 26 * u)); c.y = Math.max(6, Math.min(H - 6, ref.y + Math.sin(a) * 18 * u)); c.el.style.visibility = ''; c.pose = 'sit'; draw(c); });
    ref.el.style.visibility = ''; ball.el.style.visibility = ''; ref.pose = 'sorry'; draw(ref); bubble(ref, '💫', 1500); say(pick(T.refCaught), 2200);
    chasers.forEach(c => { c.chase = false; c.face = ''; c.icpt = false; });
    const winner = pick(pile.length ? pile : chasers.filter(active)); await sleep(1100);
    ref.pose = 'sit'; ref.busy = false; heistAt = clock + rand(30000, 60000);
    if (winner) { winner.face = 'happy'; ball.owner = winner; ball.last = winner; winner.hold = 400; setTimeout(() => { winner.face = ''; }, 1200); }
  });
  // two players lose their tempers: a cartoon dust-up, then cards for both
  let fightAt = window.__fbFight || rand(15000, 35000);
  const fightBody = async (a, b) => {
    if (!a || !b || !active(a) || !active(b)) return;
    FX.whistle(3); FX.crowd(true); say(pick(T.fight), 2400); ball.owner = null; ball.vx = ball.vy = 0;
    a.face = b.face = 'mad'; bubble(a, pick(['Hsss!', 'Grrr!']), 800); await sleep(500);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    a.el.style.visibility = b.el.style.visibility = 'hidden';
    await dustUp(mx, my - 14, [a.v, b.v], [a.src || {}, b.src || {}], field);
    if (closed) return;
    a.x = Math.max(8, mx - 22 * u); b.x = Math.min(W - 8, mx + 22 * u); a.y = b.y = my; a.left = false; b.left = true;
    a.el.style.visibility = b.el.style.visibility = ''; a.pose = b.pose = 'sit'; a.face = b.face = 'sorry'; draw(a); draw(b);
    bubble(a, '💫', 1400); bubble(b, '💫', 1400);
    ref.tx = mx; ref.ty = my - 30; await sleep(900);
    for (const p of [a, b]) {   // a card each (a second yellow means off you go)
      const r = window.__fbRed ? .9 : Math.random(); if (r < .2) continue;   // the referee lets this one off… at random (__fbRed: testing)
      const c = p.yel || r > .78 ? 'red' : 'yellow'; ref.left = p.x < ref.x; showCard(c); FX.whistle(1); say(c === 'red' ? T.red : T.yellow, 1300); await sleep(1200);
      if (c === 'yellow') p.yel = true; else { bubble(p, T.off, 1600); await sleep(700); sendOff(p); }
    }
    a.face = b.face = ''; ball.x = mx; ball.y = my; ball.z = 0; drawBall(); FX.whistle(1); say(T.resume, 1400);
    fightAt = clock + rand(20000, 40000);
  };
  const scuffle = (a, b) => script(() => fightBody(a, b));
  // the impostor can crash the match
  let impAt = window.__fbImp || rand(25000, 70000), imp = null;   // the referee is not what he seems… (again and again)
  const impostor = () => script(async () => {
    const victims = P.filter(p => active(p) && p.role !== 'gk'); if (!victims.length) return;
    const v = pick(victims);
    // the referee stops, trembles… and his disguise comes off
    ref.gone = true; ref.pose = 'sit'; draw(ref); FX.whistle(3); say(T.refSus, 2000);
    ref.el.querySelector('.cat').classList.add('glitch'); if (Sound.on) Sound.growl?.(); await sleep(1100);
    say(T.imp, 3000); banner(T.susp, 'susp', 1200);
    const al = document.createElement('div'); al.className = 'alien falien'; al.innerHTML = ALIEN_SVG; field.append(al);
    const A = { x: ref.x, y: ref.y }; let rescued = false;
    ref.el.style.visibility = 'hidden'; ref.el.querySelector('.cat').classList.remove('glitch');
    al.animate([{ opacity: 0, filter: 'brightness(3)' }, { opacity: 1, filter: 'none' }], { duration: 380 });
    al.addEventListener('pointerdown', e => { e.stopPropagation(); rescued = true; });
    const put = () => { al.style.transform = `translate(${A.x}px,${A.y}px) translate(-50%,-100%) scale(${S0 * 1.6})`; al.style.zIndex = Math.round(A.y + 20); };
    ball.owner = null; ball.vx = ball.vy = 0;
    // it swoops in for its target
    await new Promise(res => { const st0 = performance.now(); let last = st0; const step = now => { if (closed) return res(); const dt = Math.min(50, now - last); last = now; const dx = v.x - A.x, dy = v.y - A.y, d = Math.hypot(dx, dy); if (d < 10 || rescued) return res(); A.x += dx / d * .3 * u * dt; A.y += dy / d * .3 * u * dt; al.classList.toggle('left', dx < 0); put(); requestAnimationFrame(step); }; requestAnimationFrame(step); });
    if (closed) { al.remove(); return; }
    v.taken = true; v.pose = 'startle'; v.face = 'sorry'; bubble(v, '!!!', 900); if (Sound.on) Sound.meow(v.src?.pitch || 1, 'yelp');
    const chasers = P.filter(p => active(p) && p !== v);
    chasers.forEach(c => { c.chase = true; c.face = 'mad'; c.csp = rand(.16, .22) * u; });
    let outcome = await new Promise(res => {
      const t1 = performance.now(), end = t1 + rand(6000, 9000); let last = t1, tgt = null, ret = 0, flee = false;
      const step = now => {
        if (closed) return res('closed'); const dt = Math.min(50, now - last); last = now;
        if (rescued) return res('tapped');
        if (!flee && now > end) flee = true;
        let gx, gy; if (flee) { gx = A.x < W / 2 ? -60 : W + 60; gy = A.y; }
        else { if (!tgt || now > ret || Math.hypot(tgt.x - A.x, tgt.y - A.y) < 10) { let best = null, bd = -1; for (let i = 0; i < 8; i++) { const q = { x: rand(10, W - 10), y: rand(10, H - 10) }; const dd = Math.min(...chasers.map(c => Math.hypot(c.x - q.x, c.y - q.y))); if (dd > bd) { bd = dd; best = q; } } tgt = best; ret = now + rand(700, 1200); } gx = tgt.x; gy = tgt.y; }
        const dx = gx - A.x, dy = gy - A.y, d = Math.hypot(dx, dy) || 1; A.x += dx / d * .2 * u * dt; A.y += dy / d * .2 * u * dt; al.classList.toggle('left', dx < 0); put();
        v.x = A.x - Math.sign(dx) * 14; v.y = A.y - 22 * S0; v.left = dx > 0; draw(v);
        for (const c of chasers) { const cx = A.x - c.x, cy = A.y - c.y, cd = Math.hypot(cx, cy) || 1; if (cd < 16 * u + 8) return res('caught'); c.x += cx / cd * c.csp * dt; c.y += cy / cd * c.csp * dt; c.left = cx < 0; c.pose = 'run'; draw(c); }
        if (flee && (A.x < -50 || A.x > W + 50)) return res('gone');
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    if (outcome === 'caught') {
      [al, v.el, ...chasers.map(c => c.el)].forEach(e => { e.style.visibility = 'hidden'; });
      await dustUp(A.x, A.y - 20, [...chasers.map(c => c.v), { body: '#0b0609', dark: '#ff2e6e', light: '#ff2e6e' }], [v.src || {}, ...chasers.map(c => c.src || {})], field);
      chasers.forEach((c, i) => { const a = i / chasers.length * Math.PI * 2; c.x = A.x + Math.cos(a) * 40 * u; c.y = Math.max(8, Math.min(H - 8, A.y + Math.sin(a) * 30 * u)); c.el.style.visibility = ''; draw(c); });
      v.el.style.visibility = ''; al.style.visibility = '';
      if (chasers.length > 4 && Math.random() < .7) { outcome = 'win'; rescued = true; }
      else outcome = 'lose';
    }
    if (outcome === 'tapped' || outcome === 'win') {
      v.taken = false; v.pose = 'sit'; v.face = 'happy'; v.y = Math.max(8, Math.min(H - 8, A.y)); draw(v);
      if (outcome === 'win') { say(T.impWin, 2400); FX.crowd(true); chasers.forEach(c => { c.face = 'happy'; }); }
      al.classList.add('scared'); const dir = A.x < W / 2 ? -1 : 1;
      await new Promise(res => { let last = performance.now(); const step = now => { const dt = Math.min(50, now - last); last = now; A.x += dir * .55 * u * dt; A.y -= .1 * u * dt; put(); if (A.x < -60 || A.x > W + 60 || closed) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); });
    } else if (outcome === 'lose' || outcome === 'gone') {
      say(T.impLose, 2600);
      if (outcome === 'lose') { const dir = A.x < W / 2 ? -1 : 1; await new Promise(res => { let last = performance.now(); const step = now => { const dt = Math.min(50, now - last); last = now; A.x += dir * .3 * u * dt; put(); v.x = A.x - dir * 14; draw(v); if (A.x < -60 || A.x > W + 60 || closed) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); }); }
      v.gone = true; v.el.remove(); v.el = null; onImpostorTake?.(v.src);
      chasers.forEach(c => { c.face = 'sorry'; }); await sleep(1600);
    }
    al.remove();
    // a new referee jogs on from the touchline
    ref.x = ref.x < W / 2 ? -20 : W + 20; ref.el.style.visibility = ''; ref.gone = false; ref.tx = W * (ref.x < 0 ? .2 : .8); ref.ty = H / 2; say(T.newRef, 2400);
    impAt = clock + rand(55000, 100000);
    chasers.forEach(c => { c.chase = false; if (c.face !== 'sorry') c.face = ''; }); setTimeout(() => P.forEach(p => { if (p.face === 'sorry' || p.face === 'mad' || p.face === 'happy') p.face = ''; }), 1800);
    say(T.resume, 1600);
    // drop ball where it stopped
    await kickoff(Math.random() < .5 ? 0 : 1);
  });

  // ---------- the simulation ----------
  for (const p of P) { const h = homeOf(p); p.tx = h.x; p.ty = h.y; }
  say(T.kick, 1800);
  if (window.__fbSuper) teams[0].slice(1).forEach(p => sendOff(p));   // testing only
  await kickoff(kickTeam); if (closed) return cleanup();
  const wd = { t: performance.now() };
  const loop = new Promise(res => {
    let last = performance.now();
    const step = now => {
      if (closed) return res();
      const dt = Math.min(40, now - last); last = now;
      if (phase !== 'celebrate' && phase !== 'script' && phase !== 'walk') clock += dt;
      else if (phase === 'celebrate' || phase === 'walk' || phase === 'script') clock += dt * .15;   // the clock barely moves during stoppages
      st.querySelector('#fClock').textContent = Math.min(90, Math.floor(clock / MATCH * 90)) + '\'';
      // half time (teams stay put; just a breather)
      if (!half2 && clock > MATCH / 2 && phase === 'play' && !busyScript) { half2 = true; script(async () => { FX.whistle(2, true); await banner(T.half, 'half', 1800); await kickoff(1 - kickTeam); }); }
      if (clock >= MATCH && phase === 'play' && !busyScript) return res();
      if (clock > impAt && phase === 'play' && !busyScript) { impAt = Infinity; impostor(); }
      benchTick(dt);
      // watchdog: nothing may freeze. A ball that hasn't moved for 4 s gets played; a stuck stoppage is cleared.
      { const mv = Math.hypot(ball.x - (wd.x ?? ball.x), ball.y - (wd.y ?? ball.y)); if (mv > 3 || phase !== 'play') { wd.x = ball.x; wd.y = ball.y; wd.t = now; }
        if (phase === 'play' && !busyScript && now - wd.t > 4000) {
          wd.t = now; const o = ball.owner;
          if (o && active(o)) { o.hold = 0; o.cool = 0; kick(o, W / 2 + rand(-GW * .4, GW * .4), goalY(o.team) * .5 + H / 4, .55, 5); }
          else { ball.owner = null; ball.x = Math.max(12, Math.min(W - 12, ball.x)); ball.y = Math.max(12, Math.min(H - 12, ball.y)); const n = nearestTo(P, ball.x, ball.y); if (n) { ball.owner = n; ball.last = n; n.hold = 200; } }
        }
        if (busyScript) { wd.s = wd.s || now; if (now - wd.s > 30000) { busyScript = false; phase = 'play'; ref.busy = false; ref.gone = false; ref.el.style.visibility = ''; P.forEach(q => { q.chase = false; if (q.el) q.el.style.visibility = ''; }); ball.el.style.visibility = ''; wd.s = 0; } } else wd.s = 0; }
      if (clock > heistAt && phase === 'play' && !busyScript && !ref.gone) { heistAt = Infinity; heist(); }
      if (clock > fightAt && phase === 'play' && !busyScript) {
        const pair = []; for (const a of teams[0]) for (const b of teams[1]) if (active(a) && active(b) && a.role !== 'gk' && b.role !== 'gk' && Math.hypot(a.x - b.x, a.y - b.y) < 50 * u) pair.push([a, b]);
        if (pair.length) { fightAt = Infinity; const [a, b] = pick(pair); scuffle(a, b); }
      }
      if (clock > talkAt && phase === 'play') { talkAt = clock + rand(5000, 9000); say(pick(T.talk), 2600); comedy(); }
      // ---- players ----
      const owner = ball.owner;
      for (const tm of [0, 1]) {
        const mine = teams[tm].filter(active), fps = mine.filter(p => p.role !== 'gk' && !p.nap);
        { const alone = mine.length === 1 && phase !== 'end' ? mine[0] : null; if (alone && !alone.super) makeSuper(alone); for (const q of teams[tm]) if (q !== alone && q.super) { q.super = false; q.el?.classList.remove('super'); } }
        const chaser = phase === 'play' && !owner ? nearestTo(fps, ball.x, ball.y) : phase === 'play' && owner && owner.team !== tm ? nearestTo(fps, owner.x, owner.y) : null;
        for (const p of mine) {
          if (p.taken || p.chase) continue;
          p.cool = Math.max(0, p.cool - dt); if (p.hold) p.hold = Math.max(0, p.hold - dt);
          if (p.rolling) { p.rolling = Math.max(0, p.rolling - dt); draw(p); continue; }
          if (p.nap) { p.nap = Math.max(0, p.nap - dt); p.pose = 'sit'; p.face = p.nap ? 'sleep' : ''; draw(p); continue; }
          if (p.super && phase === 'play') { superTick(p, tm, dt, now); continue; }
          let tx = p.tx, ty = p.ty, sp = p.sp;
          if (p.leaving) { tx = p.tx; ty = p.ty; sp = p.sp * .6; }
          else if (phase === 'play') {
            const h = homeOf(p), push = ((tm === 0 ? ball.y : H - ball.y) / H - .45) * .45 * H;
            tx = h.x + (ball.x - h.x) * .22; ty = h.y + (tm === 0 ? push : -push);
            if (p.role === 'gk') {   // stays on its line, follows the ball, dives when asked
              const gy = tm === 0 ? 10 : H - 10; tx = Math.max(W / 2 - GW / 2 + 6, Math.min(W / 2 + GW / 2 - 6, ball.x)); ty = gy + (tm === 0 ? 1 : -1) * Math.min(GA.d, Math.abs(ball.y - gy) * .12); sp = p.sp * .8;
              if (owner === p && !p.hold && !p.cool) {   // keeper with the ball: throw or kick it out
                const to = bestPass(p); if (to && Math.random() < .6) kick(p, to.x, to.y, Math.min(.6, .25 + Math.hypot(to.x - p.x, to.y - p.y) / H * .8), 3);
                else kick(p, W / 2 + rand(-W * .3, W * .3), H / 2 + (tm === 0 ? -1 : 1) * rand(-H * .1, H * .1), .62, 8);
              }
              if (p.dive) { p.dive.t -= dt; tx = W / 2 + p.dive.dir * GW * .38; sp = p.sp * 2.2; p.pose = 'jump'; if (p.dive.t <= 0) p.dive = null; }
              // claim a loose ball in its area
              if (!owner && !p.cool && Math.hypot(ball.x - p.x, ball.y - p.y) < 14 * u + 4 && ball.z < 14 && Math.abs(ball.y - (tm === 0 ? 0 : H)) < PB.d) {
                const fast = Math.hypot(ball.vx, ball.vy) > .35 * u;
                let take = !fast;
                if (fast && !ball.rolled) {   // one chance per shot
                  ball.rolled = true;
                  take = penaltyCheck && penaltyCheck.keeper === p ? Math.random() < (penaltyCheck.dive === penaltyCheck.side ? .7 : .1) : Math.random() < .4;
                  if (!take) bubble(p, pick(['😿', 'nooo', '?!']), 800);
                }
                if (take) { ball.owner = p; ball.last = p; p.hold = 900; ball.vx = ball.vy = 0; if (fast) { say(T.saved, 1600); FX.crowd(); bubble(p, '✋', 900); } penaltyCheck = null; }
              }
            } else if (owner === p) {
              const gy = goalY(tm), dir = Math.sign(gy - p.y);
              tx = W / 2 + (p.x - W / 2) * .55 + Math.sin(now / 400 + p.i) * 18; ty = p.y + dir * 60; sp = p.sp * .9;
              if (!p.hold && !p.cool) {
                const opp = teams[1 - tm].filter(active), near = Math.min(...opp.map(o => Math.hypot(o.x - p.x, o.y - p.y)));
                const dg = Math.abs(gy - p.y);
                p.decide = (p.decide || 0) - dt;
                if (p.decide <= 0) {
                  p.decide = rand(350, 800);
                  if (dg < H * .4 && Math.random() < .6) { kick(p, W / 2 + rand(-GW * .5, GW * .5), gy, rand(.62, .8), rand(2, 5)); say(pick(['!', '⚡', '💥']), 600); }
                  else if (near < 24 * u && Math.random() < .6) { const to = bestPass(p); if (to) kick(p, to.x + rand(-6, 6), to.y + (tm === 0 ? 10 : -10), Math.min(.55, .2 + Math.hypot(to.x - p.x, to.y - p.y) / H * .7), 1); }
                }
              }
            } else if (p === chaser) { tx = owner ? owner.x : ball.x + ball.vx * 120; ty = owner ? owner.y : ball.y + ball.vy * 120; sp = p.sp * 1.08; }
          } else if (phase === 'walk' || phase === 'setup' || phase === 'script') { tx = p.tx; ty = p.ty; }
          else if (phase === 'celebrate') { tx = p.tx ?? p.x; ty = p.ty ?? p.y; }
          tx = Math.max(p.leaving ? -60 : 4, Math.min(p.leaving ? W + 60 : W - 4, tx)); ty = Math.max(4, Math.min(H - 4, ty));
          const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
          if (d > 2) { const m = Math.min(d, sp * dt); p.x += dx / d * m; p.y += dy / d * m; }
          if (p.dive) p.pose = 'jump';
          else stride(p, d > 2, sp > p.sp * .95 || d > 30 ? 'run' : 'walk', dx, now, phase === 'celebrate' && p.face === 'happy' ? 'jump' : 'sit');
          if (p.leaving && (p.x < -50 || p.x > W + 50)) { p.el.remove(); p.el = null; p.leaving = false; continue; }
          // pick up a loose ball
          if (phase === 'play' && !ball.owner && p.role !== 'gk' && !p.cool && ball.z < 8 && Math.hypot(ball.x - p.x, ball.y - p.y) < 9 * u + 3) {
            const fast = Math.hypot(ball.vx, ball.vy) > .3 * u;
            if (!fast || Math.random() < .35) { ball.owner = p; ball.last = p; ball.vx = ball.vy = 0; }
            else if (Math.random() < .3) { ball.vx *= -.4; ball.vy *= -.4; ball.vz = 3; bubble(p, pick(['bonk!', 'oof', '🙀']), 800); }   // off the head
          }
          // tackle the player with the ball
          if (phase === 'play' && owner && owner.team !== tm && p.role !== 'gk' && !p.cool && Math.hypot(owner.x - p.x, owner.y - p.y) < 10 * u + 3) {
            p.cool = 700; const r = Math.random();
            if (r < .07) { scuffle(owner, p); break; }   // the tackle turns into a brawl
            else if (r < .15) { foul(owner, p); break; }
            else if (r < (owner.super ? .46 / (1 + .2 * teams[tm].filter(active).length) : .46)) { ball.owner = p; ball.last = p; p.hold = 250; owner.cool = 600; FX.kick(.5); }
          }
          draw(p);
        }
      }
      // ---- nobody stands on top of anybody: players gently push apart ----
      { const act = P.filter(p => active(p) && !p.taken && p.el.style.visibility !== 'hidden'), md = 15 * u + 8;
        for (let a = 0; a < act.length; a++) for (let b = a + 1; b < act.length; b++) {
          const p = act[a], q = act[b], dx = q.x - p.x, dy = (q.y - p.y) * 1.6, d = Math.hypot(dx, dy);
          if (d < md) { const k = (md - d) / 2, nx = d ? dx / d : (Math.random() - .5), ny = d ? dy / d / 1.6 : (Math.random() - .5); p.x -= nx * k; p.y -= ny * k; q.x += nx * k; q.y += ny * k; }
        }
        if (!ref.gone && !ref.busy) for (const p of act) { const dx = ref.x - p.x, dy = (ref.y - p.y) * 1.6, d = Math.hypot(dx, dy); if (d < md && d > 0) { ref.x += dx / d * (md - d); ref.y += dy / d / 1.6 * (md - d); } }
        for (const p of act) { if (!p.leaving) { p.x = Math.max(4, Math.min(W - 4, p.x)); p.y = Math.max(4, Math.min(H - 4, p.y)); } draw(p); } }
      // ---- referee keeps up with play ----
      if (!ref.gone && !ref.busy) { const rx = ref.tx ?? Math.max(10, Math.min(W - 10, ball.x + (ball.x < W / 2 ? 50 : -50) * u)), ry = ref.ty ?? Math.max(10, Math.min(H - 10, ball.y + 20)); const dx = rx - ref.x, dy = ry - ref.y, d = Math.hypot(dx, dy);
        if (d > 3) { const m = Math.min(d, .09 * u * dt); ref.x += dx / d * m; ref.y += dy / d * m; } stride(ref, d > 3, 'walk', dx, now); draw(ref); if (phase === 'play' && !busyScript) { ref.tx = ref.ty = undefined; } }
      // ---- ball ----
      if (ball.owner && active(ball.owner) && !ball.owner.taken) { const o = ball.owner; ball.x = o.x + (o.left ? -7 : 7) * u; ball.y = o.y + 2; ball.z = 0; ball.spin += (Math.abs(o.vx) + 3) * .8; }
      else if (ball.owner && (!active(ball.owner) || ball.owner.taken)) ball.owner = null;
      else {
        ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z = Math.max(0, ball.z + ball.vz * dt * .06); ball.vz -= .012 * dt; if (ball.z === 0 && ball.vz < 0) ball.vz = -ball.vz * .4 < .3 ? 0 : -ball.vz * .4;
        const f = Math.pow(ball.z > 0 ? .9993 : .9975, dt); ball.vx *= f; ball.vy *= f; ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 3;
        if (phase === 'play') {
          // goal or end line
          for (const side of [0, 1]) {
            const over = side === 0 ? ball.y < 0 : ball.y > H;
            if (!over) continue;
            const inGoal = Math.abs(ball.x - W / 2) < GW / 2 - 2 && ball.z < 26;
            const scorer = ball.last; const attackTeam = side === 0 ? 1 : 0;
            if (inGoal) { penaltyCheck = null; ball.vx *= .2; ball.vy *= .2; goals[side].animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(1.25)' }, { transform: 'scaleY(1)' }], { duration: 400 }); script(() => celebrate(attackTeam, scorer?.team === attackTeam ? scorer : nearestTo(teams[attackTeam], ball.x, ball.y))); }
            else {   // goal kick
              if (penaltyCheck) say(T.miss, 1400); penaltyCheck = null;
              const defT = side, gk = teams[defT].find(p => p.role === 'gk' && active(p));
              script(async () => { FX.whistle(1); say(T.goalkick, 1200); ball.vx = ball.vy = 0; ball.x = W / 2 + rand(-GA.w / 3, GA.w / 3); ball.y = side === 0 ? GA.d : H - GA.d; ball.z = 0; drawBall(); if (gk) { gk.tx = ball.x; gk.ty = ball.y + (side === 0 ? -8 : 8); } phase = 'walk'; await sleep(1100); if (gk) { gk.x = gk.tx; gk.y = gk.ty; kick(gk, W / 2 + rand(-W * .3, W * .3), H / 2 + (side === 0 ? -1 : 1) * rand(0, H * .15), .58, 7); } });
            }
            break;
          }
          // throw-in
          if (phase === 'play' && (ball.x < 0 || ball.x > W)) {
            const lineX = ball.x < 0 ? 2 : W - 2, ty_ = Math.max(10, Math.min(H - 10, ball.y)), team = ball.last ? 1 - ball.last.team : 0;
            script(async () => {
              FX.whistle(1); say(T.throwin, 1200); ball.vx = ball.vy = 0; ball.x = lineX; ball.y = ty_; ball.z = 0; drawBall();
              const tk = nearestTo(teams[team].filter(p => p.role !== 'gk'), lineX, ty_); if (!tk) return;
              tk.tx = lineX; tk.ty = ty_; phase = 'walk'; await sleep(1000); tk.x = lineX; tk.y = ty_; tk.pose = 'jump'; draw(tk);
              const to = bestPass(tk); kick(tk, to ? to.x : W / 2, to ? to.y : H / 2, .35, 6);
            });
          }
        }
      }
      drawBall();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  const comedy = () => {   // little gags during play
    const r = Math.random(), fp = P.filter(p => active(p) && p.role !== 'gk' && ball.owner !== p);
    if (r < .3 && fp.length) { const p = pick(fp); p.nap = 2600; bubble(p, 'z z z', 2400); }
    else if (r < .5) { const gk = pick(P.filter(p => p.role === 'gk' && active(p))); if (gk) { gk.pose = 'groom'; bubble(gk, '👅', 1200); } }
    else if (r < .65 && fp.length) { const p = pick(fp); bubble(p, pick(['Mine!', 'Pass!!', 'Over here!', '🐟?']), 1400); }
  };
  await Promise.race([loop, done]);
  if (!closed) {
    // full time
    phase = 'end'; FX.whistle(3, true); FX.crowd(true);
    const res = score[0] === score[1] ? T.draw : T.wins.replace('{x}', T.teams[score[0] > score[1] ? 0 : 1]);
    banner(`${T.full} · ${score[0]}–${score[1]}`, 'full', 3200); say(res, 3500);
    const win = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
    P.filter(active).forEach(p => { p.face = win < 0 ? '' : p.team === win ? 'happy' : 'sorry'; p.pose = p.team === win ? 'jump' : 'sit'; draw(p); });
    if (win >= 0) confetti(TEAM[win].c);
    await Promise.race([sleep(3600), done]);
    // packing up: the pitch rolls back to the edges
    if (!closed) {
      ball.el.style.opacity = '0'; ref.el.style.opacity = '0'; goals.forEach(g => g.remove()); st.classList.remove('lit');
      const t2 = performance.now(), ms = reduced ? 700 : 1800;
      await new Promise(r => { const step = now => { const k = Math.min(1, (now - t2) / ms); ht.style.height = hb.style.height = ((1 - k) * 50) + '%'; P.filter(active).forEach(p => { p.y = p.team ? H - (1 - k) * H / 2 + 14 : (1 - k) * H / 2 - 4; p.pose = 'walk'; draw(p); }); if (k < 1 && !closed) requestAnimationFrame(step); else r(); }; requestAnimationFrame(step); });
    }
  }
  return cleanup();
  function cleanup() { document.body.classList.remove('fb-on'); scrollTo(0, keepY); st.classList.add('bye'); setTimeout(() => st.remove(), 380); }
}
