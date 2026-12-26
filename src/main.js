// Shanta Ananta · a day on the ridge. No Template Studio, 2026.
import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Diorama, mouse } from './gl.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mob = () => innerWidth < 760;

/* ---------- smooth scroll ---------- */
const lenis = new Lenis({ lerp: RM ? 1 : .075, smoothWheel: !RM });
window.__sa = { lenis };
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.lagSmoothing(0);
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const id = a.getAttribute('href'); if (id.length < 2) return; e.preventDefault(); lenis.scrollTo(id === '#top' ? 0 : id, { duration: 2.2, easing: t => 1 - Math.pow(1 - t, 4) }); }));

/* ---------- the diorama engine ---------- */
const eng = new Diorama($('#gl'));
const FONT = "'Archivo Variable', system-ui, sans-serif";
const H1 = (lines, y, o = {}) => ({ lines, y, size: .098, mSize: .15, mY: y - .1, family: FONT, stretch: 'expanded', weight: 660, lh: .9, track: -.018, ...o });
const NAME = H1(['Shanta Ananta'], .27, { size: .09, mSize: .12, mLines: ['Shanta', 'Ananta'] });
const HEAD = H1(['Above the mist.'], .27, { mLines: ['Above', 'the mist.'] });
const vHero = eng.add($('#vHero'), { scene: 'ridge', focus: [.5, .56], day: 0, k: .05, textT: .24, text: HEAD });
const RING = 'BUILT AROUND THE ROCK  ·  ';
const vDive = eng.add($('#vHero'), { scene: 'ridge', scene2: 'atrium', focus: [.5, .67], focus2: [.5, .62], day: .04, k: .05, textT: .16, text: H1([RING.trim()], .5, { size: .05, mSize: .08, mLines: [RING.trim()], mY: .5, weight: 700, track: .012 }) });
const vPool = eng.add($('#vPool'), { scene: 'pool', focus: [.5, .5], day: .16, k: .045 });
const hourViews = $$('.hour').map(h => eng.add($('.frame', h), { scene: h.dataset.scene, arch: true, day: +h.dataset.day, k: .06, focus: [.5, .5] }));
const vNight = eng.add($('#vNight'), { scene: 'ridge', focus: [.5, .55], day: 1, k: .05, textT: .24, text: H1(['Come at sunrise.'], .27, { mLines: ['Come at', 'sunrise.'] }) });
[vHero, vDive, vNight].forEach(v => v.set({ tilt: 0, reveal: 1, textOn: 1 }));
vDive.set({ alpha: 0 });
vNight.set({ stars: 1, zoom: 1.1, mist: .18 });

/* ---------- letter motion inside the scene (uv offsets, y up) ---------- */
const E = t => 1 - Math.pow(1 - t, 4);
// a letter rising from behind the architecture: the depth test hides it until it clears the roofline
const rise = (k, l) => ({ dy: -(1 - E(k)) * (.3 + (l.i % 3) * .03), a: clamp(k * 3), back: 1 });
// a letter sinking back behind it
const sink = (k, l) => ({ dy: -E(k) * (.32 + (l.i % 3) * .03), a: 1 - clamp((k - .7) * 3.3), back: 1 });
// per-letter progress with a stagger across the word
const stag = (P, l, n, span = .45, from = 'start') => { const ord = from === 'edges' ? Math.abs(l.i - (n - 1) / 2) / ((n - 1) / 2 || 1) : from === 'centre' ? 1 - Math.abs(l.i - (n - 1) / 2) / ((n - 1) / 2 || 1) : l.i / Math.max(1, n - 1); return clamp((P - ord * (1 - span)) / span); };
// the ring: letters laid out by their own widths around the boulder; the near half passes in front, the far half behind
let ringCum = null;
vDive.onText = v => { const G = v.glyphs, x0 = G[0].home[0], last = G[G.length - 1].home, sp = G[0].home[3] * .55; ringCum = G.map(g => g.home[0] + g.home[2] / 2 - x0); ringCum.total = last[0] + last[2] - x0 + sp; };
function ringPose(gph, P, t) {
  const mob = innerWidth < 760, k = gph.i, tot = ringCum ? ringCum.total : 1, COPIES = 3;
  const asp = innerWidth / innerHeight, R = Math.min(mob ? .46 : .36, tot * COPIES / (Math.PI * 2) * 1.02) * (.72 + .28 * E(P)), Ry = (mob ? .07 : .11);
  const cx = .5, cy = mob ? .5 : .47, hb = gph.home, hx = hb[0] + hb[2] / 2, hy = hb[1] + hb[3] / 2;
  const out = [];
  for (let j = 0; j < COPIES; j++) {
    const th = (ringCum ? ringCum[k] / tot : k / 24) * Math.PI * 2 / COPIES + j * Math.PI * 2 / COPIES + t;
    const cz = Math.cos(th), sz = Math.sin(th), sc = .8 + .3 * (cz + 1) / 2;
    out.push({ dx: cx + sz * R - hx, dy: cy + cz * Ry - hy, sc, sx: Math.max(.1, Math.abs(cz)), a: E(P) * (cz > 0 ? 1 : .9) * (Math.abs(cz) < .08 ? Math.abs(cz) / .08 : 1), back: cz > 0 ? 0 : 1, z: cz, sh: cz > 0 ? 1 : .4 });
  }
  return out;
}

const heroT = { name: 0, nameOut: 0, head: 0 };

/* ---------- nav clock: the day passes as you scroll ---------- */
const clock = $('#clock'), clockT = $('#clockT'), nav = $('#nav');
const fmt = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
let clockMin = 360, clockLabel = 'Dawn on the ridge';
const setClock = (m, label) => { if (Math.floor(m) !== Math.floor(clockMin)) clock.textContent = fmt(m); clockMin = m; if (label !== clockLabel) { clockT.textContent = label; clockLabel = label; } };

/* ---------- cursor ---------- */
const cur = $('#cursor'), curT = $('#cursorT'); const cp = { x: innerWidth / 2, y: innerHeight / 2 };
document.addEventListener('pointerover', e => { const t = e.target.closest('[data-cursor]'); cur.classList.toggle('big', !!t); curT.textContent = t ? t.dataset.cursor : ''; });

/* ---------- intro: a veil with SHANTA ANANTA cut out of it; the living ridge moves inside the letters, then we fly through them ---------- */
const intro = $('#intro'), msvg = $('#maskSvg'), mtext = $('#mText');
const heroP = { p: 0 };
let introDone = false;
lenis.stop();
function layoutMask() {
  const W = innerWidth, H = innerHeight; msvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const ts = $$('text', mtext); ts.forEach(t => { t.style.fontSize = '100px'; t.setAttribute('x', W / 2); });
  let wr = 0; ts.forEach(t => { try { wr = Math.max(wr, t.getComputedTextLength() / 100); } catch (e) { wr = Math.max(wr, 5.2); } });
  const size = Math.min(W * .88 / (wr || 5.2), H * .34), lead = size * .92;
  ts.forEach((t, i) => { t.style.fontSize = size + 'px'; t.setAttribute('y', H / 2 + (i ? lead * .5 : -lead * .5) + size * .36); });
}
$$('text', mtext).forEach(t => { t.innerHTML = [...t.textContent].map(ch => `<tspan>${ch}</tspan>`).join(''); });
layoutMask(); addEventListener('resize', () => { if (!introDone) layoutMask(); });
const ridge = eng.scene('ridge');
const prog = { v: 0 }, pct = $('#introPct');
gsap.to(prog, { v: 90, duration: 2, ease: 'power1.out', onUpdate: () => pct.textContent = String(Math.round(prog.v)).padStart(2, '0') });
['atrium', 'pool'].forEach(n => eng.scene(n));
vHero.set({ mist: .3, zoom: 1.55, day: .02, k: .09 });
Promise.all([ridge.promise, document.fonts.ready]).then(() => {
  layoutMask(); vHero.buildText(); vDive.buildText(); vNight.buildText();
  gsap.to(prog, { v: 100, duration: .3, onUpdate: () => pct.textContent = String(Math.round(prog.v)).padStart(2, '0') });
  if (RM) { intro.remove(); vHero.set({ mist: .3, zoom: 1.08, k: .05 }); heroT.head = 1; gsap.set('#nav, #heroFoot, #heroHint', { opacity: 1 }); introDone = true; lenis.start(); return; }
  const spans = $$('tspan', mtext);
  // fly through the crossbar of the H
  const h = $$('text', mtext)[0]; let ox = innerWidth / 2, oy = innerHeight / 2;
  try { const bb = h.getExtentOfChar(1); ox = bb.x + bb.width / 2; oy = bb.y + bb.height * .56; } catch (e) {}
  gsap.timeline({ delay: .2 })
    .fromTo(spans, { fillOpacity: 0 }, { fillOpacity: 1, duration: 1.2, stagger: { each: .07, from: 'random' }, ease: 'power2.out' }, 0)
    .to('#introSub', { opacity: 1, duration: 1 }, .9)
    .to(vHero.s, { zoom: 1.32, duration: 4.4, ease: 'power1.inOut' }, 0)
    .to('#introSub, #introPct', { opacity: 0, duration: .5 }, 3)
    .to(mtext, { scale: 60, svgOrigin: `${ox} ${oy}`, duration: 1.9, ease: 'expo.in' }, 3.1)
    .to(vHero.s, { zoom: 1.08, k: .05, duration: 2.6, ease: 'expo.inOut' }, 3.6)
    .to('#maskVeil', { opacity: 0, duration: .5 }, 4.7)
    .to(heroT, { head: 1, duration: 2.2, ease: 'none' }, 4.6)
    .to('#nav', { opacity: 1, duration: 1.2 }, 5.2)
    .add(() => riseIn($('#heroFoot')), 5.4)
    .to('#heroFoot', { opacity: 1, duration: .1 }, 5.4)
    .to('#heroHint', { opacity: 1, duration: 1 }, 6)
    .to('#bookFloat', { opacity: 1, duration: .1 }, 6)
    .add(() => { intro.remove(); introDone = true; lenis.start(); }, 5.4);
});

/* ---------- split text that rises, word by word ---------- */
function splitRise(el) { if (el.dataset.split) return; el.dataset.split = 1; el.innerHTML = el.innerHTML.split(/(<br>|\s+)/).map(w => w === '<br>' ? w : /^\s+$/.test(w) || !w ? w : `<span class="rise"><span>${w}</span></span>`).join(''); }
function riseIn(scope, delay = 0) { const ws = $$('.rise>span', scope); if (!ws.length) { $$('h2,h3,p,.btn', scope).forEach(splitTarget => {}); } gsap.fromTo($$('.rise>span', scope), { yPercent: 110, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1.3, stagger: .035, ease: 'expo.out', delay }); }
$$('.hero__p, .hours__h, .hour h3, .hour__txt>p:last-child, .plan__h, .plan__copy p, .book__t').forEach(splitRise);
$$('.hours__h, .plan__copy, .book').forEach(el => ScrollTrigger.create({ trigger: el.closest('section'), start: 'top 70%', once: true, onEnter: () => riseIn(el) }));

/* ---------- scene choreography, driven by scroll ---------- */
// 1 · hero: a slow push over the ridge, the mist thins, the copy hands over to the dive
// 2 · dive (same scene, later in the same scroll): through the sky, into the dome, out under the atrium's ring
const dv = { p: 0 };
ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom bottom', onUpdate: s => { heroP.p = clamp(s.progress / .26); dv.p = clamp((s.progress - .26) / .74); } });
// 3 · estate words light up one by one
const estT = $('#estT'); estT.innerHTML = estT.textContent.split(' ').map(w => `<span class="w">${w}</span>`).join(' ');
const words = $$('.w', estT);
if (!RM) {
  gsap.fromTo('.estate', { clipPath: 'inset(6% 5% 0% 5% round 48px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: '.estate', start: 'top bottom', end: 'top 20%', scrub: true } });
  gsap.fromTo('#vPool', { scale: .84 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '#vPool', start: 'top bottom', end: 'center center', scrub: true } });
}
ScrollTrigger.create({ trigger: estT, start: 'top 80%', end: 'bottom 45%', scrub: true, onUpdate: s => { const n = Math.round(s.progress * words.length); words.forEach((w, i) => w.classList.toggle('on', i < n)); } });
// 4 · hours: a pinned walk sideways through the day
const track = $('#hoursTrack'), hoursPin = $('.hours__pin'), hoursFill = $('#hoursFill'), hours = $$('.hour');
const HB = [[242, 237, 228], [236, 226, 208], [214, 178, 128], [16, 14, 12]], HF = ['#1b1814', '#1b1814', '#1b1814', '#F2EDE4'];
const HT = [[400, 'In the court'], [735, 'In the living room'], [1070, 'At the long table'], [1290, 'In the suite']];
const hp = { p: 0 };
gsap.to(track, { x: () => -(track.scrollWidth - innerWidth), ease: 'none',
  scrollTrigger: { trigger: '.hours', pin: hoursPin, start: 'top top', end: () => '+=' + (track.scrollWidth - innerWidth) * 1.15, scrub: RM ? true : 1, invalidateOnRefresh: true,
    onUpdate: s => { hp.p = s.progress; hoursFill.style.transform = `scaleX(${s.progress})`; } } });
// 5 · plan draws itself
const plPaths = $$('.pl path, .pl circle');
plPaths.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
gsap.to(plPaths, { strokeDashoffset: 0, ease: 'none', stagger: .08, scrollTrigger: { trigger: '.plan', start: 'top 75%', end: 'center 55%', scrub: true } });
const peek = $('#peek'), peekImg = $('#peekImg');
$$('.rm').forEach(r => {
  r.addEventListener('pointerenter', () => { peekImg.src = `/m/${r.dataset.room}.webp`; peek.classList.add('on'); });
  r.addEventListener('pointerleave', () => peek.classList.remove('on'));
});
// 6 · night
const nt = { p: 0 };
ScrollTrigger.create({ trigger: '.night', start: 'top bottom', end: 'bottom bottom', onUpdate: s => { nt.p = s.progress; } });
let bookShown = false;
// booking: the next three weekend mornings, a time, a name and a phone; a calendar file at the end
const days = []; { const d = new Date(); d.setHours(0, 0, 0, 0); while (days.length < 3) { d.setDate(d.getDate() + 1); if (d.getDay() === 6 || d.getDay() === 0) days.push(new Date(d)); } }
const fmtD = d => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
$('#days').innerHTML = days.map((d, i) => `<button type="button" class="chip${i ? '' : ' on'}" aria-pressed="${!i}" data-i="${i}">${fmtD(d)}</button>`).join('');
$$('.book .chips').forEach(row => row.addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; $$('.chip', row).forEach(x => { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c); }); }));
let booked = null;
$('#book').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, name = f.name.value.trim(), phone = f.phone.value.replace(/[^0-9]/g, '');
  if (name.length < 2 || phone.length < 10) { $('#bookErr').hidden = false; (name.length < 2 ? f.name : f.phone).focus(); return; }
  $('#bookErr').hidden = true;
  const day = days[+$('#days .chip.on').dataset.i], time = $('.book .chips:not(#days) .chip.on').dataset.v;
  booked = { name, day, sunrise: time.includes('sunrise') };
  $$('.book>*:not(.book__done)').forEach(x => x.hidden = true);
  $('#doneT').textContent = `See you on the ridge, ${name.split(' ')[0]}.`;
  $('#doneS').textContent = `${day.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${time}.`;
  $('#bookDone').hidden = false; gsap.from('#bookDone > *', { opacity: 0, y: 14, stagger: .08, duration: .9, ease: 'expo.out' });
});
$('#ics').addEventListener('click', () => {
  if (!booked) return; const d = new Date(booked.day); d.setHours(booked.sunrise ? 6 : 17, booked.sunrise ? 15 : 30); const end = new Date(d.getTime() + 90 * 60000);
  const z = t => t.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Shanta Ananta//Visit//EN', 'BEGIN:VEVENT', `UID:${Date.now()}@shanta-ananta`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(d)}`, `DTEND:${z(end)}`, 'SUMMARY:Private visit · Shanta Ananta', 'DESCRIPTION:A concept estate by No Template Studio.', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'shanta-ananta-visit.ics'; a.click();
});
// take the tour: a long, slow scroll through the dive
$('#tour').addEventListener('click', () => { const hs = $('.hero'); lenis.scrollTo(hs.offsetTop + hs.offsetHeight - innerHeight, { duration: 9, easing: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 }); });
const flt = $('#bookFloat');

/* ---------- frame loop ---------- */
const cs = { day: 0 };
let last = performance.now();
function frame() {
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
  // eased pointer for parallax
  cs.mx = lerp(cs.mx || 0, mouse.nx, .05); cs.my = lerp(cs.my || 0, mouse.ny, .05);
  cp.x = lerp(cp.x, mouse.x, .2); cp.y = lerp(cp.y, mouse.y, .2); cur.style.transform = `translate(${cp.x}px,${cp.y}px)`;
  const pm = [cs.mx * 1.6, -cs.my * 1.1];

  // hero
  const h = heroP.p;
  vHero.set({ par: [pm[0], pm[1] - h * .6] }); if (introDone) vHero.set({ day: h * .06 });
  const tt = now / 1000;
  if (introDone) vHero.set({ zoom: 1.08 + h * .16, mist: lerp(.32, .1, sm(0, .8, h)), focus: [.5, .56 + h * .04] });
  // the name rises and sinks, the headline rises; scrolling sinks the headline back behind the house before the dive
  const hx = sm(.38, .95, h);
  vHero.pose((l, n) => {
    if (hx > 0) return sink(stag(hx, l, n, .5, 'edges'), l);
    return rise(stag(heroT.head, l, n, .45), l);
  });
  const diving = dv.p > 0; vHero.set({ alpha: diving ? 0 : 1 }); vDive.set({ alpha: diving ? 1 : 0 });
  if (introDone) $('#heroFoot').style.opacity = 1 - sm(.35, .7, h);
  $('#heroHint').style.opacity = introDone ? 1 - sm(.05, .2, h) : $('#heroHint').style.opacity;

  // dive: ease in hard so the plunge feels like falling, then a long soft landing
  const q = dv.p, z1 = Math.pow(sm(.0, .6, q), 2.2);
  vDive.set({
    zoom: lerp(1.24, 4.6, z1), focus: [.5, lerp(.6, .67, sm(0, .3, q))], day: lerp(.06, .1, q), blur: Math.sin(sm(.15, .7, q) * Math.PI) * .32,
    mix: sm(.44, .66, q), zoom2: lerp(1.9, 1.04, Math.pow(sm(.46, .9, q), .6)), focus2: [.5, lerp(.7, .6, sm(.5, .95, q))],
    par: [pm[0], pm[1] - .6 + sm(0, .2, q) * .6 + (1 - sm(.6, 1, q)) * .0], 
    sweep: lerp(-.3, 1.6, sm(.66, 1, q)), mist: (1 - sm(0, .4, q)) * .1
  });
  // the atrium headline falls in from the sky behind the boulder
  { const P = sm(.6, .88, q), rt = tt * .16 + q * 4; vDive.pose(l => ringPose(l, P, rt)); }
  $('#diveCap').style.opacity = sm(.82, .92, q);
  if (!dv.cap && q > .82) { dv.cap = 1; riseIn($('#diveCap')); }

  // pool: drifts with scroll and pointer
  { const r = vPool.el.getBoundingClientRect(), c = clamp((r.top + r.height / 2) / innerHeight, -.5, 1.5) - .5; vPool.set({ par: [pm[0], pm[1] + c * 1.6], zoom: 1.12 - c * .06 }); }

  // hours: each window moves sideways in depth as it passes; background follows the hour
  const hpp = hp.p * 3, i0 = Math.min(2, Math.floor(hpp)), f = sm(0, 1, hpp - i0);
  const bg = HB[i0].map((v, k) => Math.round(lerp(v, HB[i0 + 1][k], f)));
  hoursPin.style.setProperty('--hbg', `rgb(${bg})`); hoursPin.style.setProperty('--hfg', f > .5 ? HF[i0 + 1] : HF[i0]);
  hourViews.forEach((v, i) => {
    const r = hours[i].getBoundingClientRect(), c = ((r.left + r.width * .35) / innerWidth - .5);
    v.set({ par: [pm[0] * .8 - c * 2.6, pm[1] * .8], zoom: 1.14 + Math.abs(c) * .2 });
    v.el.style.transform = `scale(${1 - Math.min(.22, Math.abs(c) * .3)}) rotate(${c * -3}deg)`;
    if (!hours[i].dataset.in && c < .25 && c > -.6) { hours[i].dataset.in = 1; riseIn(hours[i]); gsap.fromTo($('.hour__time', hours[i]), { opacity: 0, y: 40, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.2, ease: 'expo.out' }); }
  });

  // night
  const n = nt.p;
  vNight.set({ par: [pm[0], pm[1] + (1 - n) * .6], zoom: lerp(1.2, 1.06, sm(0, .7, n)) });
  { const P = sm(.08, .42, n); vNight.pose((l, nn) => rise(stag(P, l, nn, .45, 'centre'), l)); }
  if (!bookShown && n > .4) { bookShown = true; gsap.to('#book', { opacity: 1, translate: '0 0', duration: 1.2, ease: 'expo.out' }); riseIn($('#book'), .2); }

  // clock + nav tone
  const top = s => $(s).getBoundingClientRect().top;
  let m, lab;
  if (top('.estate') > innerHeight * .5) { m = lerp(360, 395, clamp(scrollY / ($('.estate').offsetTop || 1))); lab = 'Dawn on the ridge'; }
  else if (top('.hours') > 1) { m = 398; lab = 'Morning'; }
  else if (top('.plan') > innerHeight * .5) { const t = hp.p * 3, j = Math.min(3, Math.round(t)); m = lerp(HT[Math.min(3, Math.floor(t))][0], HT[Math.min(3, Math.floor(t) + 1)][0], t - Math.floor(t)); lab = HT[j][1]; }
  else if (top('.night') > innerHeight * .5) { m = 1300; lab = 'Evening'; }
  else { m = 1320 + nt.p * 20; lab = 'Night on the ridge'; }
  setClock(m, lab);
  flt.classList.toggle('on', introDone && heroP.p > .3 && top('.night') > innerHeight * .4);
  const light = (top('.estate') < 40 && top('.hours') > 40) || (top('.hours') <= 40 && top('.plan') > 40 && hp.p < .82);
  nav.style.color = light ? 'var(--ink)' : 'var(--ivory)';

  eng.render(dt);
}
gsap.ticker.add(t => { lenis.raf(t * 1000); frame(); });
addEventListener('load', () => ScrollTrigger.refresh());
