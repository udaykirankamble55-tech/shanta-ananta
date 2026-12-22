import './one.css';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { GL } from './gl.js';
import { Seq, Still, MOBILE } from './seq.js';
import { Titles } from './titles.js';
import { initSound, initHold } from '../ui.js';

gsap.registerPlugin(SplitText);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeIn = t => t * t * t;
const serif = px => `500 ${px}px "Bodoni Moda"`;

/* ---------------- footage ---------------- */
const seqs = { drone: new Seq('drone', 192), court: new Seq('court', 97), living: new Seq('living', 97), dining: new Seq('dining', 97), suite: new Seq('suite', 97) };
const stills = { atrium: new Still('atrium'), ridge: new Still('ridge') };
let TRACK = null;

/* ---------------- the take (lengths in % of viewport height) ---------------- */
const T = [
  { id: 'hero', len: 110, kind: 'hold', seq: 'drone', sc: 1, scene: 'The ridge', bars: 'wide', subs: [[0, 1, 'A single private residence on a granite ridge outside Hyderabad.']] },
  { id: 'drone', len: 560, kind: 'seq', seq: 'drone', sc: 1, scene: 'The ridge', bars: 'wide', subs: [[0.06, 0.46, 'Six hundred metres up, the morning fog settles below the lawn.'], [0.5, 1, 'The house is drawn around a boulder that was here first.']] },
  { id: 'z1', len: 60, kind: 'zt', A: { seq: 'drone', c: [0.69, 0.5] }, B: { seq: 'court', c: [0.505, 0.45] }, sc: 2, scene: 'Arrival', bars: 'slim' },
  { id: 'court', len: 280, kind: 'seq', seq: 'court', word: 'court', sc: 2, scene: 'Arrival', bars: 'slim', subs: [[0.08, 1, 'Stepping stones over still water. Bronze doors, five metres tall.']] },
  { id: 'z2', len: 55, kind: 'zt', A: { seq: 'court', c: [0.505, 0.5] }, B: { still: 'atrium', c: [0.5, 0.14] }, sc: 3, scene: 'The atrium', bars: 'slim' },
  { id: 'atrium', len: 210, kind: 'still', still: 'atrium', zoom: [1.14, 1.025], word: 'atrium', sc: 3, scene: 'The atrium', bars: 'slim', subs: [[0.06, 1, 'Deccan granite, about 2.5 billion years old. The roof stays open to the sky.']] },
  { id: 'z3', len: 55, kind: 'zt', A: { still: 'atrium', c: [0.5, 0.12] }, B: { seq: 'living', c: [0.5, 0.38] }, sc: 4, scene: 'Living', bars: 'slim' },
  { id: 'living', len: 280, kind: 'seq', seq: 'living', word: 'living', sc: 4, scene: 'Living', bars: 'slim', subs: [[0.08, 1, 'Eighteen metres of glass, facing east over the pool.']] },
  { id: 'z4', len: 55, kind: 'zt', A: { seq: 'living', c: [0.5, 0.35] }, B: { seq: 'dining', c: [0.3, 0.4] }, sc: 5, scene: 'Dining', bars: 'slim' },
  { id: 'dining', len: 280, kind: 'seq', seq: 'dining', word: 'dining', sc: 5, scene: 'Dining', bars: 'slim', subs: [[0.08, 1, 'A walnut table for twelve, in light that moves across the floor all afternoon.']] },
  { id: 'z5', len: 55, kind: 'zt', A: { seq: 'dining', c: [0.32, 0.42] }, B: { seq: 'suite', c: [0.55, 0.45] }, sc: 6, scene: 'Master suite', bars: 'slim' },
  { id: 'suite', len: 280, kind: 'seq', seq: 'suite', word: 'suite', sc: 6, scene: 'Master suite', bars: 'slim', subs: [[0.08, 1, 'The master suite turns its corner of glass toward the valley.']] },
  { id: 'z6', len: 75, kind: 'zt', A: { seq: 'suite', c: [0.55, 0.5] }, B: { still: 'ridge', c: [0.5, 0.45], pull: 1.0 }, sc: 7, scene: 'Private viewing', bars: 'wide' },
  { id: 'finale', len: 230, kind: 'still', still: 'ridge', zoom: [1.16, 1.025], dusk: true, word: 'finale', sc: 7, scene: 'Private viewing', bars: 'wide', subs: [[0, 0.3, 'And the day ends where it began, above the mist.']] },
];
let acc = 0; T.forEach(s => { s.start = acc; acc += s.len; s.end = acc; });
const TOTAL = acc, byId = Object.fromEntries(T.map(s => [s.id, s]));

// words set into the footage. at = baseline centre in the reference frame; fit = share of the screen width at that frame
const WORDS = {
  name: { text: 'SHANTA  ANANTA', at: [0.5, 0.315], fit: 0.9, maxCap: 0.17, tracking: 0.03, spread: 0.18, clip: 'drone', title: 'name', depth: 0.34, fixedDepth: true },
  court: { text: 'ARRIVE', at: [0.5, 0.45], fit: 0.6, tracking: 0.08, spread: 0.2, clip: 'court', title: 'word' },
  atrium: { text: 'ORIGIN', at: [0.5, 0.34], fit: 0.66, tracking: 0.08, spread: 0.2, depth: 0.4 },
  living: { text: 'MORNINGS', at: [0.53, 0.6], fit: 0.66, tracking: 0.06, spread: 0.18, ink: true, clip: 'living', title: 'word' },
  dining: { text: 'GATHER', at: [0.3, 0.6], fit: 0.44, tracking: 0.08, spread: 0.2, ink: true, clip: 'dining', title: 'word' },
  suite: { text: 'STILLNESS', at: [0.56, 0.62], fit: 0.7, tracking: 0.05, spread: 0.18, clip: 'suite', title: 'word' },
  finale: { text: 'SHANTA  ANANTA', at: [0.5, 0.3], fit: 0.9, maxCap: 0.17, tracking: 0.03, spread: 0.18, depth: 0.3 },
};
if (MOBILE) {
  WORDS.name = { ...WORDS.name, text: 'SHANTA', at: [0.5, 0.2], fit: 0.78, maxCap: 1, line2: 'ANANTA', gap: 0.08 };
  WORDS.finale = { ...WORDS.finale, text: 'SHANTA', at: [0.5, 0.2], fit: 0.78, maxCap: 1, line2: 'ANANTA', gap: 0.08 };
  for (const k of ['court', 'atrium', 'living', 'dining', 'suite']) WORDS[k] = { ...WORDS[k], at: [0.5, WORDS[k].at[1]], fit: 0.84 };
}

/* ---------------- layout + scroll ---------------- */
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
document.body.appendChild(probe);
let VH = probe.offsetHeight || innerHeight, lastW = innerWidth;
const U = () => VH / 100;
const track = $('#track');
const layout = () => { track.style.height = `${TOTAL * U() + innerHeight}px`; };
layout();
const lenis = new Lenis({ lerp: reduced ? 1 : 0.085, smoothWheel: !reduced, wheelMultiplier: 0.85, touchMultiplier: 1.4 });
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop();
const unit = () => clamp(lenis.scroll / U(), 0, TOTAL - 0.001);
const goto = u => lenis.scrollTo(u * U(), { duration: clamp(Math.abs(u - unit()) / 600, 1.4, 5), easing: t => 1 - Math.pow(1 - t, 4) });
$$('[data-goto]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); goto(a.dataset.goto === 'end' ? byId.finale.start + byId.finale.len * 0.55 : 0); }));

/* ---------------- renderer ---------------- */
const gl = new GL($('#film'));
const S = gl.s;
const titles = new Titles(); titles.resize(gl.W, gl.H);
const BASE = 1.025;

/* ---------------- pointer ---------------- */
const par = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', e => { par.tx = (e.clientX / innerWidth - .5) * 2; par.ty = (e.clientY / innerHeight - .5) * 1.4; }, { passive: true });

/* ---------------- tracked word placement ---------------- */
const trAt = (clip, title, f) => {
  const t = TRACK && TRACK[clip] && TRACK[clip].titles[title]; if (!t) return null;
  const i0 = Math.floor(f), i1 = Math.min(t.tr.length - 1, i0 + 1), fr = f - i0;
  const a = t.tr[i0], b = t.tr[i1];
  if (!a) return null;
  const m = b ? a.map((v, k) => lerp(v, b[k], fr)) : a;
  const z0 = t.z[i0], z1 = t.z[i1];
  return { m, z: z0 == null ? null : (z1 == null ? z0 : lerp(z0, z1, fr)) };
};
const sizeCache = {};
function wordItems(key, rise, f, alpha = 1) {
  const w = WORDS[key];
  let m = [1, 0, 0, 1, 0, 0], z = w.depth ?? 0.4;
  if (w.clip) { const r = trAt(w.clip, w.title, f); if (!r) return []; m = r.m; if (r.z != null && !w.fixedDepth) z = r.z; }
  const out = [];
  const lines = [[w.text, w.at[1]]].concat(w.line2 ? [[w.line2, w.at[1] + w.gap]] : []);
  lines.forEach(([text, y], li) => {
    const ax = w.at[0], ay = y;
    const px_ = m[0] * ax + m[1] * ay + m[4], py_ = m[2] * ax + m[3] * ay + m[5];
    const sc = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    const q = gl.project(px_, py_, z);
    // size in image units, fixed at the reference frame so the word scales with the world
    const ck = `${key}${li}${gl.W}x${gl.H}`;
    if (!sizeCache[ck]) {
      const w100 = titles.measure(serif, text, w.tracking || 0);
      let px = (gl.W * w.fit) / w100 * 100;
      if (w.maxCap) px = Math.min(px, (w.maxCap * gl.H) / 0.7);
      sizeCache[ck] = px / gl.fullWidth(w.clip ? BASE : (key === 'atrium' ? 1.025 : 1.025));
    }
    const px = sizeCache[ck] * q.full * sc;
    out.push({ text, font: serif, x: q.x, y: q.y, px, depth: z, ink: !!w.ink, rise: li ? clamp(rise * 1.15 - 0.15) : rise, drop: px * 1.4, tracking: w.tracking, spread: w.spread, alpha });
  });
  return out;
}

/* ---------------- film chrome ---------------- */
const barT = $('#barT'), barB = $('#barB'), sceneN = $('#sceneN'), sceneT = $('#sceneT'), sub = $('#sub'), tc = $('#tc'), tcFill = $('#tcFill'), act = $('#act'), fin = $('#finale');
const bars = { t: innerHeight / 2, b: innerHeight / 2, open: 0 };
function barTarget(kind) {
  if (MOBILE) return { t: 58, b: 150 };
  const wide = Math.max(64, (innerHeight - innerWidth / 2.39) / 2);
  return kind === 'wide' ? { t: wide, b: wide } : { t: 64, b: 72 };
}
let curSub = '';
function setSub(text) {
  if (text === curSub) return; curSub = text;
  gsap.killTweensOf(sub);
  gsap.to(sub, { opacity: 0, filter: 'blur(6px)', duration: 0.25, onComplete: () => {
    sub.innerHTML = text ? text.split(' ').map(w => `<span class="w">${w}</span>`).join(' ') : '';
    gsap.set(sub, { opacity: 1, filter: 'blur(0px)' });
    gsap.from(sub.querySelectorAll('.w'), { opacity: 0, y: 6, filter: 'blur(6px)', duration: 0.8, stagger: 0.035, ease: 'power3.out' });
  } });
}
const fmt = n => String(Math.floor(n)).padStart(2, '0');

/* ---------------- director ---------------- */
const intro = { fade: 0, z: 1.25, hero: 0, open: 0 };
let cur = null;
const frameOf = (seq, f) => {
  const s = seqs[seq]; s.ensure(f);
  const i0 = Math.floor(f), a = s.frame(i0), b = s.frame(i0 + 1);
  return { a, a2: a && b && b.k === a.k + 1 ? b : null, frac: f - i0 };
};
function setLayer(ref, f) {
  if (ref.still) { const fr = stills[ref.still].frame(); S.a = fr; S.a2 = null; S.frac = 0; S.w = 1920; S.h = 1080; S.rect = [0, 1]; return; }
  const s = seqs[ref.seq]; const r = frameOf(ref.seq, f);
  S.a = r.a; S.a2 = r.a2; S.frac = r.frac; S.w = s.w; S.h = s.h; S.rect = MOBILE ? [0.3125, 0.375] : [0, 1];
}

function director(time) {
  const u = unit();
  const seg = T.find(s => u >= s.start && u < s.end) || T[T.length - 1];
  const p = clamp((u - seg.start) / seg.len);
  if (seg !== cur) { cur = seg; sceneN.textContent = `SC ${String(seg.sc).padStart(2, '0')}`; sceneT.textContent = seg.scene; }

  par.x += (par.tx - par.x) * 0.05; par.y += (par.ty - par.y) * 0.05;
  S.par = reduced ? [0, 0] : [par.x, par.y];
  S.depthK = 0.028; S.blur = 0; S.expo = 0; S.dusk = 0; S.focus = [0.5, 0.5]; S.c = [0.5, 0.5];
  let items = [];

  if (seg.kind === 'hold') {
    setLayer({ seq: seg.seq }, 0); S.zoom = BASE * intro.z;
    const heroRise = intro.hero * (1 - 0 * p);
    items = wordItems('name', heroRise, 0);
  } else if (seg.kind === 'seq') {
    const n = seqs[seg.seq].count, f = p * (n - 1);
    setLayer({ seq: seg.seq }, f); S.zoom = BASE;
    // prefetch the start of whatever comes next
    const nx = T[T.indexOf(seg) + 2]; if (nx && nx.seq && p > 0.7) seqs[nx.seq].ensure(0, 6, 0);
    if (seg.id === 'drone') {
      const a = 1 - clamp((p - 0.32) / 0.14);
      if (a > 0) items = wordItems('name', intro.hero, f, a);
    } else if (seg.word) items = wordItems(seg.word, clamp((p - 0.08) / 0.26), f);
  } else if (seg.kind === 'still') {
    setLayer({ still: seg.still }); S.zoom = lerp(seg.zoom[0], seg.zoom[1], ease(p));
    if (seg.dusk) S.dusk = ease(clamp(p * 1.4));
    if (seg.word) items = wordItems(seg.word, ease(clamp((p - (seg.dusk ? 0.12 : 0.05)) / 0.35)), 0);
  } else { // zoom-through: push into the light, come out moving
    const A = seg.A, B = seg.B;
    if (p < 0.5) {
      const k = p / 0.5;
      const f = A.seq ? seqs[A.seq].count - 1 : 0;
      setLayer(A, f);
      const z0 = A.still ? byId[T[T.indexOf(seg) - 1].id].zoom?.[1] ?? BASE : BASE;
      S.zoom = z0 * (1 + 1.15 * Math.pow(k, 2.2));
      S.focus = [lerp(0.5, A.c[0], clamp(k * 1.6)), lerp(0.5, A.c[1], clamp(k * 1.6))];
      S.blur = 0.75 * Math.pow(k, 2); S.expo = clamp((k - 0.45) / 0.55);
      S.c = A.c;
      const prev = T[T.indexOf(seg) - 1];
      if (prev.word) items = wordItems(prev.word, 1, f, 1 - clamp((k - 0.5) / 0.5));
    } else {
      const k = (p - 0.5) / 0.5;
      setLayer(B, 0);
      const z1 = B.still ? (T[T.indexOf(seg) + 1].zoom?.[0] ?? BASE) : BASE;
      const push = B.pull ? 1.2 : 0.75;
      S.zoom = z1 * (1 + push * Math.pow(1 - k, 2.2));
      S.focus = [lerp(0.5, B.c[0], 1 - k), lerp(0.5, B.c[1], 1 - k)];
      S.blur = 0.6 * Math.pow(1 - k, 2); S.expo = 1 - clamp(k / 0.55);
      S.c = B.c;
      if (B.still === 'ridge') S.dusk = 0;
    }
    S.depthK = 0.01;
  }
  // the light centre in screen space
  if (S.expo > 0 || S.blur > 0) { const q = gl.project(S.c[0], S.c[1], 0.45); S.c = [clamp(q.x / gl.W), clamp(q.y / gl.H)]; }
  // scroll speed adds a little vertical streak
  const v = clamp((lenis.velocity || 0) / 60, -1, 1);
  S.vel = reduced ? 0 : v * 0.6;
  S.fade = intro.fade;

  titles.draw(items); S.text = titles; S.textOn = items.length ? 1 : 0;
  gl.render(time);

  // bars
  const tgt = barTarget(seg.bars || 'slim');
  bars.t += (lerp(innerHeight / 2, tgt.t, intro.open) - bars.t) * (intro.open < 1 ? 1 : 0.08);
  bars.b += (lerp(innerHeight / 2, tgt.b, intro.open) - bars.b) * (intro.open < 1 ? 1 : 0.08);
  document.documentElement.style.setProperty('--bt', `${bars.t.toFixed(1)}px`);
  document.documentElement.style.setProperty('--bb', `${bars.b.toFixed(1)}px`);

  // subtitles, timecode, call to action
  if (intro.open >= 1) {
    let text = '';
    if (seg.subs) for (const [a, b, t] of seg.subs) if (p >= a && p <= b) text = t;
    if (!droneReady && seg.id === 'hero' && false) text = `Loading the descent · ${Math.round(seqs.drone.loaded / seqs.drone.count * 100)}%`;
    setSub(text);
  }
  const secs = (u / TOTAL) * 96;
  tc.textContent = `00:${fmt(secs / 60)}:${fmt(secs % 60)}:${fmt((secs * 24) % 24)}`;
  tcFill.style.transform = `scaleX(${(u / TOTAL).toFixed(4)})`;
  const atEnd = seg.id === 'finale' || (seg.id === 'z6' && p > 0.6);
  act.style.opacity = atEnd ? 0 : 1; act.style.pointerEvents = atEnd ? 'none' : '';
  const fo = seg.id === 'finale' ? clamp((p - 0.3) / 0.15) : 0;
  fin.style.opacity = fo; fin.classList.toggle('is-on', fo > 0.01);
}

/* ---------------- loading & intro ---------------- */
const line = $('.intro__line i'), pct = $('#introPct');
const prog = { v: 0 };
const setProg = v => gsap.to(prog, { v, duration: 0.4, overwrite: true, onUpdate: () => { line.style.transform = `scaleX(${prog.v})`; pct.textContent = Math.round(prog.v * 100); } });
const mark = SplitText.create('.intro__mark span', { type: 'chars' });
gsap.from(mark.chars, { opacity: 0, y: 6, filter: 'blur(6px)', duration: 1.4, stagger: 0.045, ease: 'power3.out', delay: 0.2 });

let droneReady = false, introDone = false;
const tryStart = () => { if (droneReady && introDone) { document.body.classList.remove('is-loading'); lenis.start(); } };

async function boot() {
  let last = performance.now();
  gsap.ticker.add(() => { const now = performance.now(); if (!navigator.webdriver) gl.adapt(now - last); last = now; director(now / 1000); });
  const fonts = Promise.all([document.fonts.load('500 100px "Bodoni Moda"'), document.fonts.ready]).catch(() => {});
  const tj = fetch('/f/track.json').then(r => r.json()).then(j => { TRACK = j; }).catch(e => console.error(e));
  // drone frames in order; the film can open once the first ones are in
  const droneLoad = seqs.drone.load(v => setProg(Math.min(1, v * 6)));
  await Promise.all([tj, fonts]);
  while (seqs.drone.loaded < 24) await new Promise(r => setTimeout(r, 60));
  seqs.drone.ensure(0, 2, 0);
  while (!seqs.drone.bms[0]) await new Promise(r => setTimeout(r, 30));
  setProg(1);
  await new Promise(r => setTimeout(r, 350));
  reveal();
  droneLoad.then(() => { droneReady = true; tryStart(); });
  await droneLoad;
  await seqs.court.load();
  await stills.atrium.load().catch(() => {});
  for (const k of ['living', 'dining', 'suite']) await seqs[k].load();
  await stills.ridge.load().catch(() => {});
}

function reveal() {
  gsap.timeline({ onComplete: () => { introDone = true; tryStart(); } })
    .to(line, { scaleX: 1, opacity: 0, duration: 0.9, ease: 'expo.inOut' }, 0)
    .to(mark.chars, { opacity: 0, y: -6, filter: 'blur(6px)', duration: 0.7, stagger: 0.025, ease: 'power2.in' }, 0)
    .to('.intro__meta', { opacity: 0, duration: 0.5 }, 0)
    .set('#intro', { display: 'none' }, 0.9)
    .to(intro, { fade: 1, duration: 1.2, ease: 'power2.out' }, 0.8)
    .to(intro, { open: 1, duration: 1.9, ease: 'expo.inOut' }, 0.8)
    .to(intro, { z: 1, duration: 3.6, ease: 'expo.out' }, 0.8)
    .to(intro, { hero: 1, duration: 3.2, ease: 'none' }, 1.8)
    .from('.bar__in', { opacity: 0, duration: 1.2, stagger: 0.1 }, 2.4);
}

addEventListener('resize', () => {
  gl.resize(); titles.resize(gl.W, gl.H);
  if (Math.abs(innerWidth - lastW) > 2) { lastW = innerWidth; VH = probe.offsetHeight || innerHeight; layout(); }
});

initSound(); initHold();
boot();
