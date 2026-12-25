// Shanta Ananta · a day on the ridge. No Template Studio, 2026.
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/syne/600.css';
import '@fontsource/syne/700.css';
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

/* ---------- the diorama engine: a background pass and a foreground pass ---------- */
const eng = new Diorama($('#gl')), fg = new Diorama($('#fg'), { fg: true });
const pair = (el, o) => [eng.add(el, o), fg.add(el, o)];
const [vHero, fHero] = pair($('#vHero'), { scene: 'ridge', focus: [.5, .56], day: 0, k: .05, textT: .24 });
const [vDive, fDive] = pair($('#vHero'), { scene: 'ridge', scene2: 'atrium', focus: [.5, .67], focus2: [.5, .62], day: .04, k: .05, textT: .14 });
const vPool = eng.add($('#vPool'), { scene: 'pool', focus: [.5, .5], day: .16, k: .045 });
const hourViews = $$('.hour').map(h => eng.add($('.frame', h), { scene: h.dataset.scene, arch: true, day: +h.dataset.day, k: .06, focus: [.5, .5] }));
const [vNight, fNight] = pair($('#vNight'), { scene: 'ridge', focus: [.5, .55], day: 1, k: .05, textT: .24 });
vDive.set({ alpha: 0 }); fDive.set({ alpha: 0 });
vNight.set({ stars: 1, zoom: 1.1, mist: .18 });
const mirror = () => { for (const [b, f] of [[vHero, fHero], [vDive, fDive], [vNight, fNight]]) { const t = f.s.textT; Object.assign(f.s, b.s); f.s.textT = t; f.s.textOn = 0; } };

/* ---------- headline letters that live inside the photo ---------- */
class Title {
  constructor(el, seed = 1) {
    this.el = el;
    el.innerHTML = el.textContent.trim().split(' ').map(w => `<span class="wd">${[...w].map(c => `<span class="l">${c}</span>`).join('')}</span>`).join(' ');
    this.L = $$('.l', el).map((e, i) => ({ e, i, zb: Math.sin(i * 1.7 + seed) * 70, r: (Math.sin(i * 12.9898 + seed * 7) * 43758.5453) % 1, x: 0, y: 0, z: 0, rx: 0, ry: 0, o: 0, b: 0 }));
    this.L.forEach(l => { l.r = Math.abs(l.r); });
  }
  // move every letter to a pose; f(l) returns partial pose
  set(f) { this.L.forEach(l => Object.assign(l, f(l))); }
  draw(mx, my, t, extra = () => ({})) {
    const vh = innerHeight / 100;
    for (const l of this.L) {
      const e = extra(l), x = l.x + (e.x || 0), y = l.y + (e.y || 0) + Math.sin(t * .7 + l.i * .8) * 3, z = l.z + (e.z || 0) + l.zb * .25;
      const o = l.o * (e.o ?? 1), b = l.b + (e.b || 0);
      l.e.style.transform = `translate3d(${x + mx * (40 + l.zb * .6)}px,${y + my * (24 + l.zb * .3)}px,${z}px) rotateX(${l.rx + (e.rx || 0) + my * -6}deg) rotateY(${l.ry + (e.ry || 0) + mx * 10}deg)`;
      l.e.style.opacity = o;
      l.e.style.filter = b > .2 ? `blur(${b.toFixed(1)}px)` : '';
    }
  }
}
const tName = new Title($('#tName'), 2), tHero = new Title($('#h1'), 5), tAtrium = new Title($('#tAtrium'), 9), tNight = new Title($('#visitH'), 3);
// letters waiting deep in the mist, scattered
const scatter = l => ({ x: (l.r - .5) * innerWidth * 1.1, y: (Math.sin(l.i * 3.1) * .5) * innerHeight * .6, z: -1800 - l.r * 1200, rx: (l.r - .5) * 140, ry: (l.r - .5) * 120, o: 0, b: 14 });
// letters hidden behind the ridge, waiting to rise
const behind = l => ({ x: 0, y: innerHeight * (.42 + l.r * .12), z: 0, rx: -30, ry: 0, o: 1, b: 0 });
const home = () => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, o: 1, b: 0 });
tName.set(scatter); tHero.set(behind); tAtrium.set(home); tNight.set(home);
const toPose = (T, pose, o = {}) => { const tl = gsap.timeline(); T.L.forEach((l, k) => { const p = pose(l); tl.to(l, { ...p, duration: o.d || 2.2, ease: o.ease || 'expo.out' }, (o.order ? o.order(l, k) : k) * (o.st ?? .06)); }); return tl; };

/* ---------- nav clock: the day passes as you scroll ---------- */
const clock = $('#clock'), clockT = $('#clockT'), nav = $('#nav');
const fmt = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
let clockMin = 360, clockLabel = 'Dawn on the ridge';
const setClock = (m, label) => { if (Math.floor(m) !== Math.floor(clockMin)) clock.textContent = fmt(m); clockMin = m; if (label !== clockLabel) { clockT.textContent = label; clockLabel = label; } };

/* ---------- cursor ---------- */
const cur = $('#cursor'), curT = $('#cursorT'); const cp = { x: innerWidth / 2, y: innerHeight / 2 };
document.addEventListener('pointerover', e => { const t = e.target.closest('[data-cursor]'); cur.classList.toggle('big', !!t); curT.textContent = t ? t.dataset.cursor : ''; });

/* ---------- intro: the name flies out of the mist into the valley, past the dome, then away; the headline rises from behind the house ---------- */
const intro = $('#intro');
const heroP = { p: 0 };
let introDone = false;
lenis.stop();
const ridge = eng.scene('ridge'); fg.scene('ridge');
const prog = { v: 0 }, pct = $('#introPct');
gsap.to(prog, { v: 90, duration: 2.2, ease: 'power1.out', onUpdate: () => pct.textContent = String(Math.round(prog.v)).padStart(2, '0') });
['atrium', 'pool'].forEach(n => eng.scene(n)); fg.scene('atrium');
vHero.set({ mist: 1, zoom: 1.5, day: .02 });
Promise.all([ridge.promise, fg.scene('ridge').promise, document.fonts.ready]).then(() => {
  gsap.to(prog, { v: 100, duration: .3, onUpdate: () => pct.textContent = String(Math.round(prog.v)).padStart(2, '0') });
  if (RM) { intro.remove(); vHero.set({ mist: .3, zoom: 1.08 }); tHero.set(home); tName.set(l => ({ o: 0 })); gsap.set('#nav, #heroFoot, #heroHint', { opacity: 1 }); introDone = true; lenis.start(); return; }
  const tl = gsap.timeline({ delay: .1 });
  const centre = (l, k) => Math.abs(k - (tName.L.length - 1) / 2) + l.r * 2;
  tl.to('#introVeil', { opacity: 0, duration: 1.4, ease: 'power2.inOut' }, 0)
    .to('#introPct', { opacity: 0, duration: .6 }, .8)
    .to(vHero.s, { zoom: 1.28, duration: 5.4, ease: 'power1.inOut' }, 0)
    .to(vHero.s, { mist: .55, duration: 3.2, ease: 'power2.inOut' }, .4)
    // the name assembles out of the mist, each letter on its own path through depth
    .add(toPose(tName, home, { d: 2.6, st: .09, order: centre }), .6)
    // and leaves past the camera
    .add(toPose(tName, l => ({ z: 900 + l.r * 500, y: (l.r - .5) * innerHeight * .5, x: (l.i - 6) * 40, rx: 30, o: 0, b: 10 }), { d: 1.3, st: .03, ease: 'power3.in', order: centre }), 4.4)
    .to(vHero.s, { zoom: 1.08, duration: 2.8, ease: 'expo.inOut' }, 4.6)
    .to(vHero.s, { mist: .32, duration: 2.6, ease: 'power2.inOut' }, 4.6)
    // the headline rises out from behind the house, letter by letter
    .add(toPose(tHero, home, { d: 2.4, st: .055, order: (l, k) => k + l.r * 1.5 }), 5.2)
    .to('#nav', { opacity: 1, duration: 1.2 }, 6.2)
    .add(() => riseIn($('#heroFoot')), 6.4)
    .to('#heroFoot', { opacity: 1, duration: .1 }, 6.4)
    .to('#heroHint', { opacity: 1, duration: 1 }, 7)
    .add(() => { intro.remove(); introDone = true; lenis.start(); }, 7.4);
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
$$('.book__row').forEach(row => row.addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; $$('.chip', row).forEach(x => { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c); }); }));
$('#bookGo').addEventListener('click', () => { $('#bookGo').disabled = true; $('#bookDone').hidden = false; gsap.from('#bookDone', { opacity: 0, y: 10, duration: .8, ease: 'expo.out' }); gsap.to(vNight.s, { lift: .05, duration: .3, yoyo: true, repeat: 1 }); });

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
  // the headline breaks apart into the mist as you scroll: each letter lifts, turns and drifts into depth at its own pace
  tName.draw(cs.mx, cs.my, tt);
  tHero.draw(cs.mx, cs.my, tt, l => { const k = sm(.25 + l.r * .2, .85 + l.r * .15, h); return { y: -k * innerHeight * (.25 + l.r * .3), z: k * (500 + l.r * 900), rx: k * (40 + l.r * 40), ry: k * (l.r - .5) * 90, o: 1 - k, b: k * 8 }; });
  const diving = dv.p > 0; vHero.set({ alpha: diving ? 0 : 1 }); vDive.set({ alpha: diving ? 1 : 0 });
  $('#h1').style.visibility = diving && dv.p > .2 ? 'hidden' : '';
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
  tAtrium.draw(cs.mx, cs.my, tt, l => { const k = sm(.64 + l.i * .008 + l.r * .03, .84 + l.i * .008 + l.r * .03, q); return { y: (1 - k) * -innerHeight * .55, rx: (1 - k) * 80, z: (1 - k) * -400, o: k, b: (1 - k) * 10 }; });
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
  tNight.draw(cs.mx, cs.my, tt, l => { const k = sm(.08 + l.i * .01 + l.r * .04, .36 + l.i * .01 + l.r * .04, n); return { y: (1 - k) * innerHeight * (.42 + l.r * .12), rx: (1 - k) * -30 }; });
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
  const light = (top('.estate') < 40 && top('.hours') > 40) || (top('.hours') <= 40 && top('.plan') > 40 && hp.p < .82);
  nav.style.color = light ? 'var(--ink)' : 'var(--ivory)';

  mirror();
  eng.render(dt); fg.render(dt);
}
gsap.ticker.add(t => { lenis.raf(t * 1000); frame(); });
addEventListener('load', () => ScrollTrigger.refresh());
