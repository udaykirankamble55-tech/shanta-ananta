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
const headline = (lines, y, extra = {}) => ({ lines, y, size: .088, mSize: .13, mY: y + .02, family: FONT, stretch: 'expanded', weight: 640, lh: .92, track: -.02, color: '#F4EFE6', ...extra });

const vHero = eng.add($('#vHero'), { scene: 'ridge', focus: [.5, .56], day: 0, k: .05, textT: .24, text: headline(['Above the mist.'], .245, { mLines: ['Above', 'the mist.'], mY: .135 }) });
const vDive = eng.add($('#vHero'), { scene: 'ridge', scene2: 'atrium', focus: [.5, .67], focus2: [.5, .62], day: .04, k: .05, textT: .14, text: headline(['Built around', 'the rock.'], .17, { size: .1, mSize: .12, mY: .15 }) });
vDive.set({ alpha: 0 });
const vPool = eng.add($('#vPool'), { scene: 'pool', focus: [.5, .5], day: .16, k: .045 });
const hourViews = $$('.hour').map(h => eng.add($('.frame', h), { scene: h.dataset.scene, arch: true, day: +h.dataset.day, k: .06, focus: [.5, .5] }));
const vNight = eng.add($('#vNight'), { scene: 'ridge', focus: [.5, .55], day: 1, k: .05, textT: .24, text: headline(['Come at sunrise.'], .245, { mLines: ['Come at', 'sunrise.'], mY: .135 }) });
vHero.set({ mist: 1, textOn: 0, zoom: 1.08 });
vNight.set({ stars: 1, textOn: 0, zoom: 1.1, mist: .18 });

/* ---------- nav clock: the day passes as you scroll ---------- */
const clock = $('#clock'), clockT = $('#clockT'), nav = $('#nav');
const fmt = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
let clockMin = 360, clockLabel = 'Dawn on the ridge';
const setClock = (m, label) => { if (Math.floor(m) !== Math.floor(clockMin)) clock.textContent = fmt(m); clockMin = m; if (label !== clockLabel) { clockT.textContent = label; clockLabel = label; } };

/* ---------- cursor ---------- */
const cur = $('#cursor'), curT = $('#cursorT'); const cp = { x: innerWidth / 2, y: innerHeight / 2 };
document.addEventListener('pointerover', e => { const t = e.target.closest('[data-cursor]'); cur.classList.toggle('big', !!t); curT.textContent = t ? t.dataset.cursor : ''; });

/* ---------- intro: the name forms in the mist, then the mist parts ---------- */
const intro = $('#intro'), nameEl = $('#introName');
nameEl.innerHTML = [...nameEl.textContent].map(c => c === ' ' ? ' ' : `<span>${c}</span>`).join('');
const heroP = { p: 0 };
let introDone = false;
lenis.stop();
const ridge = eng.scene('ridge');
const prog = { v: 0 }, bar = $('#introBar');
gsap.to(prog, { v: .9, duration: 2.4, ease: 'power1.out', onUpdate: () => bar.style.transform = `scaleX(${prog.v})` });
['atrium', 'pool'].forEach(n => eng.scene(n));
Promise.all([ridge.promise, document.fonts.ready]).then(() => {
  vHero.buildText(); vDive.buildText(); vNight.buildText();
  gsap.to(prog, { v: 1, duration: .4, onUpdate: () => bar.style.transform = `scaleX(${prog.v})` });
  if (RM) { intro.remove(); vHero.set({ mist: .25, textOn: 1 }); gsap.set('#nav, #heroFoot, #heroHint', { opacity: 1 }); introDone = true; lenis.start(); return; }
  const tl = gsap.timeline({ delay: .3 });
  tl.to('.intro__name span', { filter: 'blur(0px)', opacity: 1, duration: 1.6, stagger: .06, ease: 'power3.out' })
    .to('.intro__sub', { opacity: 1, duration: 1 }, '-=1')
    .to('.intro__load', { opacity: 0, duration: .4 }, '<')
    .to('.intro__name span', { filter: 'blur(14px)', opacity: 0, y: -20, duration: 1.1, stagger: .03, ease: 'power2.in' }, '+=.5')
    .to('.intro__sub', { opacity: 0, duration: .6 }, '<')
    .to(vHero.s, { mist: .34, duration: 3.2, ease: 'power2.inOut' }, '-=.6')
    .to(vHero.s, { textOn: 1, duration: 2.4, ease: 'power2.out' }, '-=2.2')
    .fromTo(vHero.s, { zoom: 1.2 }, { zoom: 1.08, duration: 3.6, ease: 'expo.out' }, '<-1')
    .to('#nav', { opacity: 1, duration: 1.2 }, '-=1.6')
    .to('#heroFoot', { opacity: 1, duration: 1.2 }, '<')
    .to('#heroHint', { opacity: 1, duration: 1 }, '<.3')
    .add(() => { intro.remove(); introDone = true; lenis.start(); });
});

/* ---------- scene choreography, driven by scroll ---------- */
// 1 · hero: a slow push over the ridge, the mist thins, the copy hands over to the dive
// 2 · dive (same scene, later in the same scroll): through the sky, into the dome, out under the atrium's ring
const dv = { p: 0 };
ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom bottom', onUpdate: s => { heroP.p = clamp(s.progress / .26); dv.p = clamp((s.progress - .26) / .74); } });
// 3 · estate words light up one by one
const estT = $('#estT'); estT.innerHTML = estT.textContent.split(' ').map(w => `<span class="w">${w}</span>`).join(' ');
const words = $$('.w', estT);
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
  vHero.set({ par: [pm[0], pm[1] - h * .6], day: h * .06 });
  if (introDone) vHero.set({ zoom: 1.08 + h * .16, mist: lerp(.34, .1, sm(0, .8, h)), textY: -h * .05, focus: [.5, .56 + h * .04], textOn: 1 - sm(.55, .95, h) });
  const diving = dv.p > 0; vHero.set({ alpha: diving ? 0 : 1 }); vDive.set({ alpha: diving ? 1 : 0 });
  $('#heroFoot').style.opacity = introDone ? 1 - sm(.35, .7, h) : $('#heroFoot').style.opacity;
  $('#heroHint').style.opacity = introDone ? 1 - sm(.05, .2, h) : $('#heroHint').style.opacity;

  // dive: ease in hard so the plunge feels like falling, then a long soft landing
  const q = dv.p, z1 = Math.pow(sm(.0, .6, q), 2.2);
  vDive.set({
    zoom: lerp(1.24, 4.6, z1), focus: [.5, lerp(.6, .67, sm(0, .3, q))], day: lerp(.06, .1, q), blur: Math.sin(sm(.15, .7, q) * Math.PI) * .32,
    mix: sm(.44, .66, q), zoom2: lerp(1.9, 1.04, Math.pow(sm(.46, .9, q), .6)), focus2: [.5, lerp(.7, .6, sm(.5, .95, q))],
    par: [pm[0], pm[1] - .6 + sm(0, .2, q) * .6 + (1 - sm(.6, 1, q)) * .0], textOn: sm(.7, .86, q), textY: (1 - sm(.7, .95, q)) * .05,
    sweep: lerp(-.3, 1.6, sm(.66, 1, q)), mist: (1 - sm(0, .4, q)) * .1
  });
  $('#diveCap').style.opacity = sm(.82, .92, q);

  // pool: drifts with scroll and pointer
  { const r = vPool.el.getBoundingClientRect(), c = clamp((r.top + r.height / 2) / innerHeight, -.5, 1.5) - .5; vPool.set({ par: [pm[0], pm[1] + c * 1.6], zoom: 1.12 - c * .06 }); }

  // hours: each window moves sideways in depth as it passes; background follows the hour
  const hpp = hp.p * 3, i0 = Math.min(2, Math.floor(hpp)), f = sm(0, 1, hpp - i0);
  const bg = HB[i0].map((v, k) => Math.round(lerp(v, HB[i0 + 1][k], f)));
  hoursPin.style.setProperty('--hbg', `rgb(${bg})`); hoursPin.style.setProperty('--hfg', f > .5 ? HF[i0 + 1] : HF[i0]);
  hourViews.forEach((v, i) => { const r = v.el.getBoundingClientRect(), c = ((r.left + r.width / 2) / innerWidth - .5); v.set({ par: [pm[0] * .8 - c * 2.4, pm[1] * .8], zoom: 1.14 }); });

  // night
  const n = nt.p;
  vNight.set({ par: [pm[0], pm[1] + (1 - n) * .6], zoom: lerp(1.2, 1.06, sm(0, .7, n)), textOn: sm(.12, .34, n), textY: (1 - sm(.1, .4, n)) * .05 });
  if (!bookShown && n > .4) { bookShown = true; gsap.to('#book', { opacity: 1, translate: '0 0', duration: 1.2, ease: 'expo.out' }); }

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

  eng.render(dt);
}
gsap.ticker.add(t => { lenis.raf(t * 1000); frame(); });
addEventListener('load', () => ScrollTrigger.refresh());
