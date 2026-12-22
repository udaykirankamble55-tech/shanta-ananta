import './app.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { Scene, PackedStill } from './v2/scene.js';
import { TypeLayer } from './v2/type.js';
import { Clip, ClipView, MOBILE } from './media.js';
import { ESTATE, TARGETS } from './data.js';
import { initCursor, initMagnetic, initSound, initHold } from './ui.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const serif = px => `500 ${px}px "Bodoni Moda"`;

/* ---------------- media ---------------- */
const clips = { drone: new Clip('drone', 383), court: new Clip('court', 192), living: new Clip('living', 192), dining: new Clip('dining', 192), suite: new Clip('suite', 192) };
class Vid { // a video clip as a scene layer (no depth)
  constructor(c) { this.c = c; this.v = new ClipView(c); this.crect = [0, 0, 1, 1]; this.drect = [0, 0, 1, 1]; }
  get w() { return this.v.w; } get h() { return this.v.h; } get rect() { return this.v.rect; }
  get version() { return this.v.version; } source() { return this.v.source(); }
}
const vids = Object.fromEntries(Object.entries(clips).map(([k, c]) => [k, new Vid(c)]));
const packs = Object.fromEntries(['hero', 'estate', 'court', 'atrium', 'living', 'dining', 'suite', 'ridge'].map(k => [k, new PackedStill(`/media/v2/${k}-pack.webp`)]));

/* ---------------- choreography (units = viewport heights) ---------------- */
const SEGMENTS = [
  { id: 'hero', len: 110, kind: 'pack', pack: 'hero', word: 'hero', fy: 0.12, ch: 'Private estate · Hyderabad' },
  { id: 'descent', len: 420, kind: 'seq', clip: 'drone', ch: 'The ridge' },
  { id: 'scan', len: 190, kind: 'pack', pack: 'estate', scan: true, ch: 'The estate' },
  { id: 't-mist', len: 80, kind: 'trans', mode: 1, A: { pack: 'estate' }, B: { clip: 'court', f: 0 }, ch: 'Arrival' },
  { id: 'arrival', len: 200, kind: 'seq', clip: 'court', ch: 'Arrival' },
  { id: 'arrival-h', len: 140, kind: 'pack', pack: 'court', word: 'court', ch: 'Arrival' },
  { id: 't-door', len: 90, kind: 'trans', mode: 6, A: { pack: 'court' }, B: { pack: 'atrium' }, focusA: [0.505, 0.5], zoomA: [1.02, 1.35], ch: 'The atrium' },
  { id: 'atrium', len: 240, kind: 'pack', pack: 'atrium', zoom: [1.16, 1.02], word: 'atrium', ch: 'The atrium' },
  { id: 't-glass', len: 80, kind: 'trans', mode: 6, A: { pack: 'atrium' }, B: { clip: 'living', f: 0 }, ch: 'Living' },
  { id: 'living', len: 200, kind: 'seq', clip: 'living', ch: 'Living' },
  { id: 'living-h', len: 140, kind: 'pack', pack: 'living', word: 'living', ch: 'Living' },
  { id: 't-push', len: 80, kind: 'trans', mode: 6, A: { pack: 'living' }, B: { clip: 'dining', f: 0 }, ch: 'Dining' },
  { id: 'dining', len: 200, kind: 'seq', clip: 'dining', ch: 'Dining' },
  { id: 'dining-h', len: 140, kind: 'pack', pack: 'dining', word: 'dining', ch: 'Dining' },
  { id: 't-iris', len: 80, kind: 'trans', mode: 6, A: { pack: 'dining' }, B: { clip: 'suite', f: 0 }, ch: 'Master suite' },
  { id: 'suite', len: 200, kind: 'seq', clip: 'suite', ch: 'Master suite' },
  { id: 'suite-h', len: 140, kind: 'pack', pack: 'suite', word: 'suite', ch: 'Master suite' },
  { id: 't-fog', len: 100, kind: 'trans', mode: 1, A: { pack: 'suite' }, B: { pack: 'ridge' }, ch: 'Private viewing' },
  { id: 'finale', len: 190, kind: 'pack', pack: 'ridge', zoom: [1.1, 1.02], word: 'finale', dusk: true, fy: 0.12, ch: 'Private viewing' },
];
let acc = 0; SEGMENTS.forEach(s => { s.start = acc; acc += s.len; s.end = acc; });
const TOTAL = acc, SEG = Object.fromEntries(SEGMENTS.map(s => [s.id, s]));

// words set inside each scene, hidden behind real geometry by depth
const WORDS = {
  hero:   { text: 'SHANTA  ANANTA', at: [0.5, 0.315], from: 0.64, depth: 0.3, fit: 0.9, maxCap: 0.17, tracking: 0.03, spread: 0.18, tint: 0 },
  court:  { text: 'ARRIVE', at: [0.5, 0.45], from: 0.78, depth: 0.42, fit: 0.6, tracking: 0.08, spread: 0.2, tint: 0 },
  atrium: { text: 'ORIGIN', at: [0.5, 0.34], from: 0.72, depth: 0.4, fit: 0.66, tracking: 0.08, spread: 0.2, tint: 0 },
  living: { text: 'MORNINGS', at: [0.53, 0.6], from: 0.95, depth: 0.42, fit: 0.66, tracking: 0.06, spread: 0.18, tint: 0.33 },
  dining: { text: 'GATHER', at: [0.3, 0.6], from: 0.95, depth: 0.5, fit: 0.44, tracking: 0.08, spread: 0.2, tint: 0.33 },
  suite:  { text: 'STILLNESS', at: [0.56, 0.62], from: 0.95, depth: 0.5, fit: 0.7, tracking: 0.05, spread: 0.18, tint: 0 },
  finale: { text: 'SHANTA  ANANTA', at: [0.5, 0.3], from: 0.64, depth: 0.3, fit: 0.9, maxCap: 0.17, tracking: 0.03, spread: 0.18, tint: 0 },
};
if (MOBILE) {
  WORDS.hero = { ...WORDS.hero, text: 'SHANTA', at: [0.5, 0.185], from: 0.5, fit: 0.78, maxCap: 1, lines2: 'ANANTA', gap: 0.075 };
  WORDS.finale = { ...WORDS.finale, text: 'SHANTA', at: [0.5, 0.185], from: 0.5, fit: 0.78, maxCap: 1, lines2: 'ANANTA', gap: 0.075 };
  for (const k of ['court', 'atrium', 'living', 'dining', 'suite']) WORDS[k] = { ...WORDS[k], at: [0.5, WORDS[k].at[1]], fit: 0.86 };
  WORDS.atrium = { ...WORDS.atrium, at: [0.5, 0.34], fit: 0.86 };
  WORDS.suite.tint = 0.33;
}
const wordRise = Object.fromEntries(Object.keys(WORDS).map(k => [k, { r: 0 }]));
const CHAPTER_COPY = {
  hero: ['hero', 0, 0, 0.3, 0.8],
  ridge: ['descent', 0.16, 0.27, 0.44, 0.54],
  rock: ['descent', 0.62, 0.74, 0.92, 1.0],
  scan: ['scan', 0.08, 0.2, 0.88, 1.0],
  arrival: ['arrival-h', 0.1, 0.25, 0.85, 1.0],
  atrium: ['atrium', 0.12, 0.26, 0.85, 1.0],
  living: ['living-h', 0.1, 0.25, 0.85, 1.0],
  dining: ['dining-h', 0.1, 0.25, 0.85, 1.0],
  suite: ['suite-h', 0.1, 0.25, 0.85, 1.0],
  finale: ['finale', 0.12, 0.35, 99, 99],
};
const INDEX = [['I', 'The ridge', 'hero'], ['II', 'The estate', 'scan'], ['III', 'Arrival', 'arrival'], ['IV', 'Atrium', 'atrium'], ['V', 'Living', 'living'], ['VI', 'Dining', 'dining'], ['VII', 'Suite', 'suite'], ['VIII', 'Viewing', 'finale']];

/* ---------------- layout ---------------- */
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
document.body.appendChild(probe);
let VH = probe.offsetHeight || innerHeight, lastW = innerWidth;
const track = $('#track');
const layoutTrack = () => { track.style.height = `${TOTAL * VH * 0.0085 + innerHeight}px`; };
layoutTrack();

/* ---------------- scene ---------------- */
let scene, type;
try { scene = new Scene($('#scene')); type = new TypeLayer(scene); type.resize(); } catch (e) { console.error(e); }
const S = scene ? scene.s : {};

/* ---------------- smooth scroll ---------------- */
const lenis = new Lenis({ lerp: reduced ? 1 : 0.075, smoothWheel: !reduced, wheelMultiplier: 0.9, touchMultiplier: 1.3 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop();
const UPX = () => VH * 0.0085; // one unit = 0.85% of the viewport height
const unitNow = () => lenis.scroll / UPX();
const goUnit = u => lenis.scrollTo(u * UPX(), { duration: clamp(Math.abs(u - unitNow()) / 700, 1.2, 4.5), easing: t => 1 - Math.pow(1 - t, 4) });

/* ---------------- chapter copy (scroll-scrubbed) ---------------- */
const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
tl.set({}, {}, TOTAL);
const chapters = [];
$$('.ch').forEach(el => {
  const id = el.dataset.ch, [segId, a, b, c, d] = CHAPTER_COPY[id], seg = SEG[segId];
  const w = [a, b, c, d].map(f => seg.start + f * seg.len);
  const head = el.querySelector('.split');
  const split = head ? SplitText.create(head, { type: 'lines,words', mask: 'lines', linesClass: 'line', wordsClass: 'word' }) : null;
  const rest = [...el.children].filter(x => x !== head && x.id !== 'burst');
  const restAnim = id === 'finale' ? [...el.querySelector('.finale__box').children].filter(x => x.id !== 'confirmed') : rest;
  chapters.push({ id, el, w, live: false });
  if (id === 'hero') {
    tl.to(restAnim, { opacity: 0, y: 30, filter: 'blur(8px)', stagger: 2, duration: (d - c) * seg.len * 0.5, ease: 'power2.in' }, w[2]);
    return;
  }
  const din = Math.max(w[1] - w[0], 1), dout = Math.max(w[3] - w[2], 1);
  if (split) tl.fromTo(split.words, { yPercent: 115 }, { yPercent: 0, stagger: din * 0.045, duration: din * 0.6, ease: 'power3.out', immediateRender: true }, w[0]);
  tl.fromTo(restAnim, { opacity: 0, y: 28, filter: 'blur(10px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', stagger: din * 0.12, duration: din * 0.55, ease: 'power2.out', immediateRender: true }, w[0] + din * 0.2);
  if (w[2] < TOTAL) {
    if (split) tl.to(split.words, { yPercent: -115, stagger: dout * 0.03, duration: dout * 0.6, ease: 'power2.in' }, w[2]);
    tl.to(restAnim, { opacity: 0, y: -22, filter: 'blur(10px)', stagger: dout * 0.06, duration: dout * 0.6, ease: 'power2.in' }, w[2]);
  }
  el.querySelectorAll('[data-count]').forEach(n => {
    const o = { v: 0 }, to = +n.dataset.count;
    tl.to(o, { v: to, duration: din * 1.2, ease: 'power2.out', onUpdate: () => { n.textContent = Math.round(o.v).toLocaleString('en-IN'); } }, w[0] + din * 0.3);
  });
});
ScrollTrigger.create({ trigger: track, start: 'top top', end: () => `+=${TOTAL * VH * 0.0085}`, scrub: true, animation: tl });

/* ---------------- index nav ---------------- */
const indexEl = $('#index');
const indexStops = INDEX.map(([n, label, id]) => {
  const li = document.createElement('li'), b = document.createElement('button');
  b.innerHTML = `<span>${label}</span><i></i>`;
  b.setAttribute('aria-label', `Go to ${label}`);
  b.dataset.cursor = n;
  const seg = SEG[id];
  const target = id === 'hero' ? 0 : id === 'finale' ? seg.start + seg.len * 0.6 : seg.start + seg.len * (seg.kind === 'seq' ? 0.05 : 0.3);
  b.addEventListener('click', () => goUnit(target));
  li.appendChild(b); indexEl.appendChild(li);
  return { b, from: id === 'hero' ? 0 : seg.start - 30 };
});
$$('[data-goto]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  goUnit(a.dataset.goto === 'hero' ? 0 : SEG.finale.start + SEG.finale.len * 0.6);
}));

/* ---------------- estate scan: polygons ---------------- */
const svg = $('#holo'), NS = 'http://www.w3.org/2000/svg';
svg.innerHTML = `<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="7" stroke="rgba(160,240,255,.45)" stroke-width="1"/></pattern></defs>`;
const polyGroups = Object.entries(ESTATE.polys).map(([k, list]) => {
  const g = document.createElementNS(NS, 'g'); g.dataset.floor = k; g.style.opacity = 0;
  list.forEach(() => { const p = document.createElementNS(NS, 'path'); p.setAttribute('fill', 'url(#hatch)'); p.setAttribute('stroke', '#bff6ff'); p.setAttribute('stroke-width', '1.2'); p.setAttribute('stroke-dasharray', '8 5'); p.style.animation = 'march 1.8s linear infinite'; g.appendChild(p); });
  svg.appendChild(g); return { k, g, list };
});
const st = document.createElement('style'); st.textContent = '@keyframes march{to{stroke-dashoffset:-26}}'; document.head.appendChild(st);
let polyFocus = null;
$$('.spec').forEach(li => {
  li.addEventListener('pointerenter', () => { polyFocus = li.dataset.floor; li.classList.add('is-on'); });
  li.addEventListener('pointerleave', () => { polyFocus = null; li.classList.remove('is-on'); });
  li.addEventListener('click', () => { polyFocus = li.dataset.floor; });
});

/* ---------------- points of interest ---------------- */
const poiHost = $('#pois'), poiSets = {};
Object.entries(TARGETS).forEach(([k, list]) => {
  poiSets[k] = list.map(t => {
    const el = document.createElement('div');
    el.className = 'poi' + (k === 'estate' ? ' poi--holo' : '');
    el.innerHTML = `<div class="poi__dot"></div><div class="poi__line"></div><div class="poi__card"><b>${t.t}</b><span>${t.s}</span></div>`;
    poiHost.appendChild(el);
    return { ...t, el };
  });
});
let activePois = null;
function showPois(key, delay = 0) {
  if (activePois === key) return;
  if (activePois) poiSets[activePois].forEach(t => gsap.to(t.el, { opacity: 0, duration: 0.35, overwrite: true }));
  activePois = key;
  if (!key) return;
  poiSets[key].forEach((t, i) => {
    const d = delay + i * 0.18;
    gsap.fromTo(t.el, { opacity: 0 }, { opacity: 1, duration: 0.6, delay: d, overwrite: true });
    gsap.fromTo(t.el.querySelector('.poi__dot'), { scale: 0 }, { scale: 1, duration: 0.8, delay: d, ease: 'back.out(2)' });
    gsap.fromTo(t.el.querySelector('.poi__line'), { scaleX: 0 }, { scaleX: 1, duration: 0.6, delay: d + 0.25, ease: 'power3.out' });
    gsap.fromTo(t.el.querySelector('.poi__card'), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.8, delay: d + 0.4, ease: 'expo.out' });
  });
}

/* ---------------- scan mode ---------------- */
const holoS = { holo: 0, dim: 0, scan: 1, scanOn: 0, poly: 0 };
const exploreBtn = $('#exploreBtn'), exploreLbl = $('#exploreLbl');
let scanOn = false, scanTl;
function setScan(on) {
  scanOn = on; exploreBtn.setAttribute('aria-pressed', on); exploreLbl.textContent = on ? 'Exit scan' : 'Scan the estate';
  scanTl && scanTl.kill();
  scanTl = on
    ? gsap.timeline().to(holoS, { dim: 0.3, duration: 0.8 }, 0)
        .fromTo(holoS, { scan: 0, scanOn: 1 }, { scan: 1.02, duration: reduced ? 0.01 : 2.2, ease: 'power1.inOut' }, 0.1)
        .to(holoS, { holo: 0.3, duration: 1.6 }, 0.1).to(holoS, { scanOn: 0, duration: 0.4 }, 2.2)
        .to(holoS, { poly: 1, duration: 1.2, ease: 'power2.out' }, 1.0)
    : gsap.timeline().to(holoS, { dim: 0, holo: 0, scanOn: 0, poly: 0, duration: 0.6 });
}
exploreBtn.addEventListener('click', () => setScan(!scanOn));

/* ---------------- 3D plan ---------------- */
const planEl = $('#plan'); let plan, planOpen = false;
async function openPlan() {
  if (planOpen) return; planOpen = true; lenis.stop(); planEl.hidden = false;
  const card = planEl.querySelector('.plan__card');
  gsap.fromTo(planEl, { opacity: 0 }, { opacity: 1, duration: 0.5 });
  gsap.fromTo(card, { clipPath: 'inset(46% 46% 46% 46% round 22px)', scale: 0.94 }, { clipPath: 'inset(0% 0% 0% 0% round 22px)', scale: 1, duration: 1, ease: 'expo.out' });
  if (!plan) {
    const { createPlan } = await import('./plan3d.js');
    plan = createPlan($('#planView'), $('#planLabels'));
    $$('.plan__tabs button').forEach(b => b.addEventListener('click', () => { $$('.plan__tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); plan.level(b.dataset.level); }));
  }
  plan.open(); $('#planClose').focus();
}
function closePlan() {
  if (!planOpen) return;
  gsap.to(planEl.querySelector('.plan__card'), { clipPath: 'inset(46% 46% 46% 46% round 22px)', scale: 0.95, duration: 0.55, ease: 'expo.in' });
  gsap.to(planEl, { opacity: 0, duration: 0.55, onComplete: () => { planEl.hidden = true; plan && plan.close(); planOpen = false; lenis.start(); } });
}
$('#openPlan').addEventListener('click', openPlan);
$('#planClose').addEventListener('click', closePlan);
planEl.addEventListener('click', e => { if (e.target === planEl) closePlan(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closePlan(); });

/* ---------------- pointer parallax ---------------- */
const par = { x: 0, y: 0, tx: 0, ty: 0 };
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const pointer = { x: -999, y: -999, in: false };
let lens = 0;
addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.in = true; }, { passive: true });
document.addEventListener('pointerleave', () => { pointer.in = false; });
document.documentElement.addEventListener('mouseleave', () => { pointer.in = false; });
addEventListener('pointermove', e => { par.tx = (e.clientX / innerWidth - 0.5) * 2; par.ty = (e.clientY / innerHeight - 0.5) * 1.4; }, { passive: true });

/* ---------------- tag sits just above the name ---------------- */
const heroTag = $('.ch--hero .tag');
function placeTag(k) {
  if (k !== 'hero' || MOBILE) return;
  const w = WORDS.hero, q = scene.project(w.at[0], w.at[1], w.depth); if (!q) return;
  const ctx = type.ctx; ctx.font = serif(100);
  const base = ctx.measureText(w.text).width + w.tracking * 100 * (w.text.length - 1);
  let size = (scene.W * w.fit) / base * 100; if (w.maxCap) size = Math.min(size, (w.maxCap * scene.H) / 0.7);
  const capTop = q.y - size * 0.7;
  heroTag.style.position = 'absolute'; heroTag.style.left = '50%'; heroTag.style.translate = '-50% 0';
  heroTag.style.top = `${Math.max(70, capTop - 40)}px`; heroTag.style.marginTop = '0';
}

/* ---------------- director ---------------- */
const intro = { z: 1, fade: 0, hero: 0 };
let cur = null, depthK = 0;
const chName = $('#chName');
const layer = ref => ref.pack ? packs[ref.pack] : (clips[ref.clip].set(ref.f < 0 ? clips[ref.clip].frames - 1 : ref.f), vids[ref.clip]);
const packZoom = (name, which) => { const s = SEGMENTS.find(x => x.kind === 'pack' && x.pack === name && x.zoom); return s ? s.zoom[which] : 1.02; };

function onSegment(seg, prev) {
  cur = seg;
  chName.textContent = seg.ch;
  exploreBtn.classList.toggle('is-avail', !!seg.scan);
  if (seg.scan && !scanOn) setScan(true);
  if (!seg.scan && scanOn) setScan(false);
  // words inside the rooms rise when you arrive, sink when you leave
  for (const k of Object.keys(WORDS)) {
    if (k === 'hero') continue;
    const want = seg.word === k;
    const w = wordRise[k];
    if (want && !w.on) { w.on = true; gsap.to(w, { r: 1, duration: reduced ? 0.01 : 2.4, ease: 'none', delay: 0.15, overwrite: true }); }
    if (!want && w.on) { w.on = false; gsap.to(w, { r: 0, duration: 0.7, ease: 'none', overwrite: true }); }
  }
  document.body.classList.toggle('show-credit', seg.id === 'finale');
}

function director(time) {
  if (!scene) return;
  const u = clamp(unitNow(), 0, TOTAL - 0.001);
  const seg = SEGMENTS.find(s => u >= s.start && u < s.end) || SEGMENTS[SEGMENTS.length - 1];
  const p = clamp((u - seg.start) / seg.len);
  if (seg !== cur) onSegment(seg, cur);

  let kWant = 0;
  S.dusk = 0; S.dim = 0;
  const fyOf = sg => sg && sg.fy != null ? sg.fy : 0.5;
  S.fA = [0.5, 0.5]; S.fB = [0.5, 0.5];
  if (seg.kind === 'pack') {
    S.mode = 0; S.A = packs[seg.pack]; S.fA = [0.5, fyOf(seg)];
    S.zA = seg.zoom ? lerp(seg.zoom[0], seg.zoom[1], ease(p)) : 1.02;
    kWant = 0.035;
    if (seg.dusk) S.dusk = ease(clamp(p * 1.4));
  } else if (seg.kind === 'seq') {
    const c = clips[seg.clip]; c.set(p * (c.frames - 1));
    if (seg.id === 'descent') S.fA = [0.5, lerp(0.12, 0.5, ease(clamp(p * 4)))];
    S.mode = 0; S.A = vids[seg.clip]; S.zA = 1.0;
  } else {
    S.mode = seg.mode; S.p = reduced ? Math.round(p) : p;
    S.A = layer(seg.A); S.B = layer(seg.B);
    S.zA = seg.zoomA ? lerp(seg.zoomA[0], seg.zoomA[1], ease(p)) : (seg.A.pack ? packZoom(seg.A.pack, 1) : 1.0) * (1 + 0.04 * ease(p));
    S.zB = (seg.B.pack ? packZoom(seg.B.pack, 0) : 1.0) * (1 + 0.05 * (1 - ease(p)));
    if (seg.focusA) S.fA = seg.focusA;
    S.c = seg.c || [0.5, 0.5];
    if (seg.B.pack === 'ridge') S.fB = [0.5, 0.12];
  }
  S.zA *= intro.z;
  depthK += (kWant - depthK) * 0.06;
  par.x += (par.tx - par.x) * 0.05; par.y += (par.ty - par.y) * 0.05;
  S.par = reduced ? [0, 0] : [par.x, par.y];
  S.depthK = depthK;
  S.lens = 0; S.mouse = [pointer.x, pointer.y];
  S.lensR = clamp(Math.min(scene.W, scene.H) * 0.085, 46, 78);
  S.fade = intro.fade;
  S.holo = holoS.holo; S.scan = holoS.scan; S.scanOn = holoS.scanOn; S.dim = Math.max(S.dim, holoS.dim);

  // words
  const items = [];
  const heroRise = intro.hero * (1 - ease(clamp((u - SEG.hero.len * 0.2) / (SEG.hero.len * 0.75))));
  const add = (k, rise) => {
    if (rise <= 0.001) return;
    const w = WORDS[k];
    items.push({ ...w, font: serif, align: 'center', rise, tilt: 0 });
    if (w.lines2) items.push({ ...w, text: w.lines2, at: [w.at[0], w.at[1] + (w.gap || 0.1)], from: w.from + (w.gap || 0.1), font: serif, align: 'center', rise: clamp(rise * 1.15 - 0.15) });
  };
  if (seg.id === 'hero') add('hero', heroRise);
  for (const k of Object.keys(WORDS)) if (k !== 'hero' && seg.kind === 'pack') add(k, wordRise[k].r);
  type.set(items); type.draw();
  if (seg.id === 'hero' || seg.id === 'finale') placeTag(seg.id === 'hero' ? 'hero' : 'finale');
  S.text = type; S.textOn = items.length && seg.kind === 'pack' ? 1 : 0;

  Object.values(clips).forEach(c => c.tick());
  scene.render(time);

  // estate polygons
  const polyOn = seg.scan ? holoS.poly : 0;
  svg.style.display = polyOn > 0.001 ? '' : 'none';
  if (polyOn > 0.001) polyGroups.forEach(({ k, g, list }) => {
    const focus = !polyFocus || polyFocus === 'all' || polyFocus === k;
    g.style.opacity = polyOn * (focus ? (polyFocus && polyFocus !== 'all' ? 1 : 0.5) : 0.08);
    [...g.children].forEach((path, i) => {
      const pts = list[i].map(([x, y]) => scene.project(x, y, 0.45));
      path.setAttribute('d', 'M' + pts.map(q => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join('L') + 'Z');
    });
  });

  // points of interest
  let want = null, delay = 0;
  if (seg.scan) want = holoS.poly > 0.3 ? 'estate' : null;
  else if (seg.pois && p > 0.12 && (WORDS[seg.word] ? wordRise[seg.word].r > 0.6 : true)) { want = seg.pois; delay = 0.1; }
  showPois(want, delay);
  if (activePois) poiSets[activePois].forEach(t => {
    const q = scene.project(t.at[0], t.at[1], 0.5); if (!q) return;
    t.el.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
    const inCaption = q.y > scene.H * 0.7;
    t.el.style.visibility = q.inside && !inCaption && q.y > 90 ? 'visible' : 'hidden';
    const need = scene.W < 700 ? 190 : 250;
    const flip = t.left ? q.x > need : scene.W - q.x < need;
    if (flip !== t.flip) { t.flip = flip; t.el.classList.toggle('is-left', flip); }
  });

  // chapter copy visibility
  for (const ch of chapters) {
    const live = ch.id === 'hero' ? u <= ch.w[3] + 2 : (u >= ch.w[0] - 2 && u <= ch.w[3] + 2);
    if (live !== ch.live) { ch.live = live; ch.el.classList.toggle('is-live', live); }
  }
  indexStops.forEach((r, i) => r.b.classList.toggle('is-on', u >= r.from && (i === indexStops.length - 1 || u < indexStops[i + 1].from)));
  const light = !MOBILE && seg.id === 'hero' && heroRise > 0.2;
  document.body.classList.toggle('on-light', light);
}

/* ---------------- loading & intro ---------------- */
const introLine = $('.intro__line i'), introPct = $('#introPct'), introLbl = $('#introLbl');
const prog = { v: 0 };
const setProgress = v => gsap.to(prog, { v, duration: 0.5, ease: 'power2.out', overwrite: true, onUpdate: () => { introLine.style.transform = `scaleX(${prog.v})`; introPct.textContent = Math.round(prog.v * 100); } });
const markSplit = SplitText.create('.intro__mark span', { type: 'chars' });
gsap.from(markSplit.chars, { opacity: 0, y: 6, filter: 'blur(6px)', duration: 1.4, stagger: 0.045, ease: 'power3.out', delay: 0.2 });
gsap.from('.intro__meta', { opacity: 0, duration: 1.2, delay: 0.8 });

let droneReady = false, introDone = false;
const cueLbl = document.querySelector('.scrollcue span');
const tryStart = () => { if (droneReady && introDone) { document.body.classList.remove('is-loading'); lenis.start(); cueLbl.textContent = 'Scroll'; } };
async function boot() {
  if (scene) { S.A = packs.hero; S.fade = 0; }
  gsap.ticker.add(() => director(performance.now() / 1000));
  const fonts = Promise.all([document.fonts.load('500 100px "Bodoni Moda"'), document.fonts.ready]).catch(() => {});
  setProgress(0.2);
  await Promise.all([packs.hero.load(), fonts]).catch(() => {});
  setProgress(0.7);
  const drone = clips.drone.load(p => { if (introDone && !droneReady) cueLbl.textContent = `Loading ${Math.round(p * 100)}%`; })
    .then(() => { droneReady = true; tryStart(); }).catch(e => { console.error(e); droneReady = true; tryStart(); });
  await Promise.all(['estate', 'ridge'].map(k => packs[k].load())).catch(() => {});
  setProgress(1);
  await new Promise(r => setTimeout(r, 400));
  reveal();
  await drone;
  await Promise.all(Object.values(packs).map(p => p.img ? p : p.load()).concat(Object.values(clips).map(c => c.posters()))).catch(() => {});
  for (const k of ['court', 'living', 'dining', 'suite']) await clips[k].load().catch(e => console.error(e));
}

function reveal() {
  const t = gsap.timeline({ onComplete: () => { introDone = true; if (!droneReady) cueLbl.textContent = 'Loading'; tryStart(); } });
  t.to(introLine, { scaleX: 1, opacity: 0, duration: 0.9, ease: 'expo.inOut' }, 0)
   .to(markSplit.chars, { opacity: 0, y: -6, filter: 'blur(6px)', duration: 0.7, stagger: 0.025, ease: 'power2.in' }, 0)
   .to('.intro__meta', { opacity: 0, duration: 0.5 }, 0)
   .set(intro, { fade: 1 }, 0.75)
   .fromTo(intro, { z: 1.28 }, { z: 1, duration: 3.6, ease: 'expo.out' }, 0.75)
   .to('.intro__panel--t', { yPercent: -100, duration: 1.8, ease: 'expo.inOut' }, 0.75)
   .to('.intro__panel--b', { yPercent: 100, duration: 1.8, ease: 'expo.inOut' }, 0.75)
   .set('#intro', { display: 'none' }, 2.6)
   .to(intro, { hero: 1, duration: 3.2, ease: 'none' }, 1.7)
   .from('.ch--hero .tag', { opacity: 0, letterSpacing: '1.1em', duration: 2.2, ease: 'expo.out' }, 2.6)
   .from('.hero__foot > *', { opacity: 0, y: 26, filter: 'blur(8px)', duration: 1.4, stagger: 0.12, ease: 'expo.out' }, 3.2)
   .from('.bar, .index', { opacity: 0, duration: 1.4 }, 3.4);
}

addEventListener('resize', () => {
  if (scene) { scene.resize(); type.resize(); }
  if (Math.abs(innerWidth - lastW) > 2) { lastW = innerWidth; VH = probe.offsetHeight || innerHeight; layoutTrack(); ScrollTrigger.refresh(); }
  plan && planOpen && plan.resize();
});

initMagnetic(); initSound(); initHold();
boot();
