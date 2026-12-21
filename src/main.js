import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { Stage } from './stage.js';
import { Clip, Still, ClipView, MOBILE } from './media.js';
import { SEGMENTS, CHAPTERS, RAIL, ESTATE, TARGETS } from './data.js';
import { initCursor, initMagnetic, initClock, initSound, initHold } from './ui.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

document.body.classList.add('is-loading');

/* ---------------- layout in viewport units ---------------- */
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
document.body.appendChild(probe);
let VH = probe.offsetHeight || innerHeight;
let lastW = innerWidth;

let acc = 0;
SEGMENTS.forEach(s => { s.start = acc; acc += s.len; s.end = acc; });
const TOTAL = acc;
const SEG = Object.fromEntries(SEGMENTS.map(s => [s.id, s]));
const track = $('#track');
const layoutTrack = () => { track.style.height = `${TOTAL * VH + innerHeight}px`; };
layoutTrack();

/* ---------------- media ---------------- */
const clips = {
  drone: new Clip('drone', 383), court: new Clip('court', 192), living: new Clip('living', 192),
  dining: new Clip('dining', 192), suite: new Clip('suite', 192),
};
const views = Object.fromEntries(Object.entries(clips).map(([k, c]) => [k, new ClipView(c)]));
const stills = {
  atrium: new Still('atrium', `/media/atrium-${MOBILE ? 'm' : 'd'}.webp`),
  ridge: new Still('ridge', `/media/ridge-${MOBILE ? 'm' : 'd'}.webp`),
};

function media(ref) {
  const name = Array.isArray(ref) ? ref[0] : ref;
  if (stills[name]) return stills[name];
  const c = clips[name];
  let f = ref[1]; if (f < 0) f = c.frames - 1;
  c.set(f);
  return views[name];
}
const stillZoom = (name, which) => {
  const s = SEGMENTS.find(x => x.kind === 'still' && x.A === name);
  return s ? s.zoom[which] : 1.06;
};

/* ---------------- stage ---------------- */
let stage;
try { stage = new Stage($('#stage')); } catch (e) { console.error(e); }
const st = stage ? stage.state : null;

/* ---------------- smooth scroll ---------------- */
const lenis = new Lenis({ lerp: reduced ? 1 : 0.075, smoothWheel: !reduced, wheelMultiplier: 0.9, touchMultiplier: 1.4 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop();

const unitNow = () => lenis.scroll / VH;
const goUnit = (u, duration) => {
  const dist = Math.abs(u - unitNow());
  lenis.scrollTo(u * VH, { duration: duration ?? clamp(dist / 260, 1.2, 4.2), easing: t => 1 - Math.pow(1 - t, 4) });
};

/* ---------------- chapter copy timeline ---------------- */
const chapters = {};
const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
tl.set({}, {}, TOTAL);

$$('.ch').forEach(el => {
  const id = el.dataset.ch, conf = CHAPTERS[id], seg = SEG[conf.seg];
  const w = conf.win.map(f => seg.start + f * seg.len);
  const head = el.querySelector('.split');
  const split = head ? SplitText.create(head, { type: 'lines,words,chars', mask: 'lines', linesClass: 'line', wordsClass: 'word' }) : null;
  const rest = [...el.children].filter(c => c !== head && c.id !== 'burst' && c.id !== 'confirmed');
  chapters[id] = { el, w, split, rest };

  if (id === 'hero') {
    // intro is time-based (after loading); the scroll only takes it away
    const d = w[3] - w[2];
    tl.to(split.words, { yPercent: -120, opacity: 0, filter: 'blur(10px)', stagger: { each: d * 0.025, from: 'center' }, duration: d * 0.5, ease: 'power2.in' }, w[2]);
    tl.to(rest, { opacity: 0, y: -40, filter: 'blur(8px)', stagger: d * 0.03, duration: d * 0.45, ease: 'power2.in' }, w[2] + d * 0.05);
    return;
  }
  const din = Math.max(w[1] - w[0], 1), dout = Math.max(w[3] - w[2], 1);
  if (split) {
    tl.fromTo(split.words, { yPercent: 118, rotate: 3 }, { yPercent: 0, rotate: 0, stagger: din * 0.05, duration: din * 0.6, ease: 'power3.out', immediateRender: true }, w[0]);
  }
  tl.fromTo(rest, { opacity: 0, y: 34, filter: 'blur(10px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', stagger: din * 0.12, duration: din * 0.55, ease: 'power2.out', immediateRender: true }, w[0] + din * 0.2);
  if (w[2] < TOTAL) {
    if (split) tl.to(split.words, { yPercent: -118, stagger: dout * 0.03, duration: dout * 0.6, ease: 'power2.in' }, w[2]);
    tl.to(rest, { opacity: 0, y: -26, filter: 'blur(10px)', stagger: dout * 0.06, duration: dout * 0.6, ease: 'power2.in' }, w[2]);
  }
  // count-ups in the scan panel
  el.querySelectorAll('[data-count]').forEach(n => {
    const o = { v: 0 }, to = +n.dataset.count;
    tl.to(o, { v: to, duration: din * 1.2, ease: 'power2.out', onUpdate: () => { n.textContent = Math.round(o.v).toLocaleString('en-IN'); } }, w[0] + din * 0.3);
  });
});

ScrollTrigger.create({ trigger: track, start: 'top top', end: () => `+=${TOTAL * VH}`, scrub: true, animation: tl });

/* ---------------- rail ---------------- */
const railEl = $('#rail');
const railStops = RAIL.map(([label, id]) => {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.innerHTML = `<i></i><span>${label}</span>`;
  b.setAttribute('aria-label', `Go to ${label}`);
  const seg = SEG[id];
  const u = id === 'hero' ? 0 : id === 'finale' ? seg.start + seg.len * 0.55 : seg.start + seg.len * 0.28;
  b.addEventListener('click', () => goUnit(u));
  li.appendChild(b); railEl.appendChild(li);
  return { b, from: id === 'hero' ? 0 : SEG[id].start - 40 };
});
$$('[data-goto]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const id = a.dataset.goto, seg = SEG[id];
  goUnit(id === 'hero' ? 0 : seg.start + seg.len * 0.55);
}));

/* ---------------- hologram: estate polygons + targets ---------------- */
const svg = $('#holo');
const NS = 'http://www.w3.org/2000/svg';
const polyGroups = {};
const defs = document.createElementNS(NS, 'defs');
defs.innerHTML = `<pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="8" stroke="rgba(150,240,255,.6)" stroke-width="1.4"/></pattern>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
svg.appendChild(defs);
Object.entries(ESTATE.polys).forEach(([k, list]) => {
  const g = document.createElementNS(NS, 'g');
  g.style.opacity = 0; g.dataset.floor = k;
  list.forEach(() => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('fill', 'url(#hatch)');
    p.setAttribute('stroke', '#b9f5ff'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-dasharray', '10 6');
    p.style.animation = 'march 1.6s linear infinite'; p.setAttribute('filter', 'url(#glow)');
    p.setAttribute('vector-effect', 'non-scaling-stroke');
    g.appendChild(p);
  });
  svg.appendChild(g);
  polyGroups[k] = { g, list };
});
let polyFocus = null;
$$('.stats li').forEach(li => {
  li.addEventListener('pointerenter', () => { polyFocus = li.dataset.floor; li.classList.add('is-on'); });
  li.addEventListener('pointerleave', () => { polyFocus = null; li.classList.remove('is-on'); });
});

const targetsHost = $('#targets');
const targetSets = {};
Object.entries(TARGETS).forEach(([k, list]) => {
  targetSets[k] = list.map(t => {
    const el = document.createElement('div');
    el.className = 'tg' + (t.left ? ' is-left' : '');
    el.innerHTML = `<div class="tg__ring"></div><div class="tg__line"></div><div class="tg__card"><b>${t.t}</b><span>${t.s}</span></div>`;
    targetsHost.appendChild(el);
    return { ...t, el, shown: false };
  });
});
let activeTargets = null;
function showTargets(key, delay = 0) {
  if (activeTargets === key) return;
  if (activeTargets) targetSets[activeTargets].forEach(t => { gsap.to(t.el, { opacity: 0, scale: 0.8, duration: 0.35, overwrite: true }); });
  activeTargets = key;
  if (!key) return;
  targetSets[key].forEach((t, i) => {
    gsap.fromTo(t.el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.7, delay: delay + i * 0.14, ease: 'back.out(2)', overwrite: true });
    gsap.fromTo(t.el.querySelector('.tg__line'), { scaleX: 0 }, { scaleX: 1, duration: 0.5, delay: delay + i * 0.14 + 0.2, ease: 'power3.out' });
    gsap.fromTo(t.el.querySelector('.tg__card'), { opacity: 0, x: t.left ? 10 : -10 }, { opacity: 1, x: 0, duration: 0.6, delay: delay + i * 0.14 + 0.35, ease: 'power3.out' });
  });
}

/* ---------------- explore mode ---------------- */
const holoS = { holo: 0, dim: 0, scan: 1, scanOn: 0, poly: 0 };
const exploreBtn = $('#exploreBtn'), exploreLbl = $('#exploreLbl');
let exploreOn = false, exploreTl;
function setExplore(on) {
  exploreOn = on;
  exploreBtn.setAttribute('aria-pressed', on);
  exploreLbl.textContent = on ? 'Exit scan' : 'Explore';
  exploreTl && exploreTl.kill();
  if (on) {
    exploreTl = gsap.timeline()
      .to(holoS, { dim: 0.32, duration: 0.8, ease: 'power2.out' }, 0)
      .fromTo(holoS, { scan: 0, scanOn: 1 }, { scan: 1.02, duration: reduced ? 0.01 : 2.1, ease: 'power1.inOut' }, 0.1)
      .to(holoS, { holo: 0.46, duration: 1.6, ease: 'power1.inOut' }, 0.1)
      .to(holoS, { scanOn: 0, duration: 0.4 }, 2.1)
      .to(holoS, { poly: 1, duration: 1.2, ease: 'power2.out' }, 1.0);
  } else {
    exploreTl = gsap.timeline().to(holoS, { dim: 0, holo: 0, scanOn: 0, poly: 0, duration: 0.6, ease: 'power2.out' });
  }
}
exploreBtn.addEventListener('click', () => setExplore(!exploreOn));
addEventListener('keydown', e => { if ((e.key === 'e' || e.key === 'E') && exploreBtn.classList.contains('is-avail') && !e.target.closest('input,textarea')) setExplore(!exploreOn); });

/* ---------------- 3D plan ---------------- */
const planEl = $('#plan');
let plan, planOpen = false;
async function openPlan() {
  if (planOpen) return;
  planOpen = true;
  lenis.stop();
  planEl.hidden = false;
  const card = planEl.querySelector('.plan__card');
  gsap.fromTo(planEl, { backgroundColor: 'rgba(6,10,12,0)' }, { backgroundColor: 'rgba(6,10,12,.72)', duration: 0.6 });
  gsap.fromTo(card, { clipPath: 'inset(48% 48% 48% 48% round 24px)', scale: 0.92 }, { clipPath: 'inset(0% 0% 0% 0% round 24px)', scale: 1, duration: 1, ease: 'expo.out' });
  if (!plan) {
    const { createPlan } = await import('./plan3d.js');
    plan = createPlan($('#planView'), $('#planLabels'));
    $$('.plan__tabs button').forEach(b => b.addEventListener('click', () => {
      $$('.plan__tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
      plan.level(b.dataset.level);
    }));
  }
  plan.open();
  $('#planClose').focus();
}
function closePlan() {
  if (!planOpen) return;
  const card = planEl.querySelector('.plan__card');
  gsap.to(card, { clipPath: 'inset(48% 48% 48% 48% round 24px)', scale: 0.94, duration: 0.6, ease: 'expo.in' });
  gsap.to(planEl, { backgroundColor: 'rgba(6,10,12,0)', duration: 0.6, onComplete: () => { planEl.hidden = true; plan && plan.close(); planOpen = false; lenis.start(); $('#openPlan').focus({ preventScroll: true }); } });
}
$('#openPlan').addEventListener('click', openPlan);
$('#planClose').addEventListener('click', closePlan);
planEl.addEventListener('click', e => { if (e.target === planEl) closePlan(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closePlan(); });

/* ---------------- pointer parallax ---------------- */
const par = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', e => { par.tx = (e.clientX / innerWidth - 0.5) * 0.7; par.ty = (e.clientY / innerHeight - 0.5) * 0.5; }, { passive: true });

/* ---------------- per-frame director ---------------- */
const intro = { z: 1.3 };
const hudRead = $('#hudRead'), pctEl = $('#pct');
let curSeg = null, lastHud = '';
const chapterEls = Object.values(chapters);

function director(time) {
  if (!st) return;
  const u = clamp(unitNow(), 0, TOTAL - 0.001);
  const seg = SEGMENTS.find(s => u >= s.start && u < s.end) || SEGMENTS[SEGMENTS.length - 1];
  const p = clamp((u - seg.start) / seg.len);

  if (seg !== curSeg) onSegment(seg, curSeg);

  st.dim = 0; st.warm = 0; st.dusk = 0;
  if (seg.kind === 'hold') {
    st.mode = 0; st.A = media(seg.A); st.zA = 1.06; st.fA = [0.5, 0.5];
  } else if (seg.kind === 'seq') {
    const c = clips[seg.clip];
    c.set(p * (c.frames - 1));
    st.mode = 0; st.A = views[seg.clip]; st.zA = 1.06; st.fA = [0.5, 0.5];
  } else if (seg.kind === 'still') {
    st.mode = 0; st.A = stills[seg.A]; st.zA = lerp(seg.zoom[0], seg.zoom[1], ease(p)); st.fA = [0.5, 0.5];
    st.dim = seg.dim || 0;
    if (seg.id === 'finale') st.dusk = ease(clamp(p * 1.25));
  } else {
    st.mode = seg.mode; st.p = reduced ? Math.round(p) : p;
    st.A = media(seg.A); st.B = media(seg.B);
    const aName = Array.isArray(seg.A) ? seg.A[0] : seg.A, bName = Array.isArray(seg.B) ? seg.B[0] : seg.B;
    st.zA = seg.zoomA ? lerp(seg.zoomA[0], seg.zoomA[1], ease(clamp(p * 1.6))) : (stills[aName] ? stillZoom(aName, 1) : 1.06);
    st.zB = stills[bName] ? stillZoom(bName, 0) : 1.06;
    st.c = seg.c || [0.5, 0.5];
    st.fA = [0.5, 0.5]; st.fB = [0.5, 0.5];
    if (bName === 'ridge') st.dim = 0.12 * p;
  }
  st.zA *= intro.z;
  // parallax (subtle, eased)
  par.x += (par.tx - par.x) * 0.05; par.y += (par.ty - par.y) * 0.05;
  st.par = reduced ? [0, 0] : [par.x, par.y];

  // holo uniforms
  st.holo = holoS.holo; st.scan = holoS.scan; st.scanOn = holoS.scanOn;
  st.dim = Math.max(st.dim, holoS.dim);

  Object.values(clips).forEach(c => c.tick());
  stage.render(time);

  // estate polygons
  const polyOn = seg.holo === 'estate' ? holoS.poly : 0;
  svg.style.display = polyOn > 0.001 ? '' : 'none';
  if (polyOn > 0.001) {
    Object.entries(polyGroups).forEach(([k, { g, list }]) => {
      const focus = polyFocus === null || polyFocus === 'all' || polyFocus === k;
      g.style.opacity = polyOn * (focus ? (polyFocus && polyFocus !== 'all' ? 1 : 0.55) : 0.08);
      [...g.children].forEach((path, i) => {
        const pts = list[i].map(([x, y]) => stage.project(x, y, 'A'));
        path.setAttribute('d', 'M' + pts.map(q => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join('L') + 'Z');
      });
    });
  }

  // targets follow the image
  let want = null, delay = 0;
  if (seg.holo === 'estate') { want = holoS.poly > 0.3 ? 'estate' : null; }
  else if (seg.targets && p >= (seg.targetsFrom ?? 0.12)) { want = seg.targets; delay = 0.1; }
  showTargets(want, delay);
  if (activeTargets) {
    targetSets[activeTargets].forEach(t => {
      const q = stage.project(t.at[0], t.at[1], 'A');
      if (!q) return;
      t.el.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
      const need = stage.W < 600 ? 215 : 280;
      const flip = t.left ? q.x > need : stage.W - q.x < need;
      if (flip !== t.flip) { t.flip = flip; t.el.classList.toggle('is-left', flip); }
      t.el.style.visibility = q.inside ? 'visible' : 'hidden';
    });
  }

  // chapters visibility
  for (const ch of chapterEls) {
    const live = u >= ch.w[0] - 2 && u <= ch.w[3] + 2;
    if (live !== ch.live) { ch.live = live; ch.el.classList.toggle('is-live', live); }
  }

  // HUD
  let hud = lastHud;
  if (seg.hud === 'alt') {
    const k = seg.id === 'descent' ? p : 0;
    hud = `ALT ${Math.round(lerp(142, 2, ease(k)))} m · ${k > 0.002 && k < 0.998 ? 'Descending' : 'Hold'}`;
  } else if (seg.hud === 'scan') hud = exploreOn ? 'Scan · 4 zones mapped' : 'Scan ready';
  else if (seg.hud) hud = seg.hud;
  if (hud !== lastHud) { hudRead.textContent = hud; lastHud = hud; }
  pctEl.textContent = String(Math.round((u / TOTAL) * 100)).padStart(3, '0');
  railStops.forEach((r, i) => r.b.classList.toggle('is-on', u >= r.from && (i === railStops.length - 1 || u < railStops[i + 1].from)));
  document.body.classList.toggle('on-light', !MOBILE && u < SEG.hero.end * 0.9);
}

function onSegment(seg, prev) {
  curSeg = seg;
  exploreBtn.classList.toggle('is-avail', !!seg.explore);
  if (seg.id === 'scan' && !exploreOn) setExplore(true);
  if (!seg.explore && exploreOn) setExplore(false);
  if (prev && prev.explore && seg.explore && prev.id !== seg.id && exploreOn && seg.id !== 'scan') {
    // re-sweep for the new view
    setExplore(true);
  }
}

/* ---------------- loading & reveal ---------------- */
const loadBar = $('.loader__bar i'), loadPct = $('#loadPct'), loadLabel = $('#loadLabel');
const prog = { v: 0 };
function setProgress(v) {
  gsap.to(prog, { v, duration: 0.4, ease: 'power2.out', overwrite: true, onUpdate: () => {
    loadBar.style.transform = `scaleX(${prog.v})`;
    loadPct.textContent = String(Math.round(prog.v * 100)).padStart(3, '0');
  } });
}

const loaderSplit = SplitText.create('.loader__mark .lm', { type: 'chars' });
gsap.from(loaderSplit.chars, { yPercent: 100, opacity: 0, duration: 1.2, stagger: 0.05, ease: 'expo.out', delay: 0.15 });
gsap.from('.loader__eyebrow, .loader__meaning, .loader__bar, .loader__status', { opacity: 0, y: 12, duration: 1, stagger: 0.08, delay: 0.5 });

const heroSplit = chapters.hero.split;

async function boot() {
  if (stage) { st.A = views.drone; clips.drone.set(0); st.fade = 0; }
  gsap.ticker.add(() => director(performance.now() / 1000));

  const postersAll = Promise.all(Object.values(clips).map(c => c.posters()).concat(Object.values(stills).map(s => s.load())));
  await clips.drone.first.load().catch(() => {});
  setProgress(0.06);
  await postersAll.catch(() => {});
  setProgress(0.15);
  loadLabel.textContent = 'Loading the descent';
  await clips.drone.load(p => setProgress(0.15 + p * 0.85)).catch(e => console.error(e));
  setProgress(1);
  await new Promise(r => setTimeout(r, 450));
  reveal();
  // the rest of the estate streams in while you look at the hero
  for (const k of ['court', 'living', 'dining', 'suite']) { await clips[k].load().catch(e => console.error(e)); }
}

function reveal() {
  const t = gsap.timeline({ onComplete: () => { document.body.classList.remove('is-loading'); lenis.start(); } });
  t.to(loaderSplit.chars, { yPercent: -110, opacity: 0, duration: 0.8, stagger: 0.025, ease: 'power3.in' }, 0)
   .to('.loader__eyebrow, .loader__meaning, .loader__bar, .loader__status', { opacity: 0, y: -10, duration: 0.5, stagger: 0.04 }, 0)
   .to('#loader', { opacity: 0, duration: 1, ease: 'power2.inOut' }, 0.7)
   .set('#loader', { display: 'none' });
  if (st) t.fromTo(st, { fade: 0 }, { fade: 1, duration: 2.2, ease: 'power2.out' }, 0.8)
    .fromTo(intro, { z: 1.3 }, { z: 1, duration: 3.4, ease: 'expo.out' }, 0.8);
  t.from(heroSplit.chars, { yPercent: 110, duration: 1.4, stagger: 0.035, ease: 'expo.out' }, 1.2)
   .from(chapters.hero.rest, { opacity: 0, y: 26, filter: 'blur(10px)', duration: 1.2, stagger: 0.1, ease: 'expo.out' }, 1.5)
   .from('.top, .rail, .hud, .credit', { opacity: 0, duration: 1.2, stagger: 0.08 }, 1.8);
}

/* ---------------- resize ---------------- */
addEventListener('resize', () => {
  if (stage) stage.resize();
  if (Math.abs(innerWidth - lastW) > 2) { // ignore mobile URL-bar height changes
    lastW = innerWidth; VH = probe.offsetHeight || innerHeight; layoutTrack(); ScrollTrigger.refresh();
  }
  plan && planOpen && plan.resize();
});

initCursor(); initMagnetic(); initClock(); initSound(); initHold();
chapters.hero.el.classList.add('is-live');
boot();
