import './v2.css';
import { gsap } from 'gsap';
import { Scene, PackedStill } from './scene.js';
import { TypeLayer } from './type.js';
import { Blueprint } from './blueprint.js';

const scene = new Scene(document.getElementById('scene'));
const type = new TypeLayer(scene);
const bp = new Blueprint(document.getElementById('bp'), scene);
const still = new PackedStill('media/v2/hero-pack.webp');
const portrait = () => innerWidth / innerHeight < 0.9;

const serif = px => `500 ${px}px "Bodoni Moda"`;
const anim = { name: 0, bp: 0, fade: 0, z: 1.18 };

function typeItems() {
  if (portrait()) {
    return [
      { text: 'SHANTA', font: serif, at: [0.5, 0.205], align: 'center', depth: 0.3, fit: 0.8, tracking: 0.04, reveal: anim.name },
      { text: 'ANANTA', font: serif, at: [0.5, 0.3], align: 'center', depth: 0.3, fit: 0.8, tracking: 0.04, reveal: Math.max(0, anim.name * 1.2 - 0.2) },
    ];
  }
  return [{ text: 'SHANTA ANANTA', font: serif, at: [0.5, 0.37], align: 'center', depth: 0.3, fit: 0.9, tracking: 0.035, reveal: anim.name }];
}

function bpItems(t) {
  const k = i => Math.min(1, Math.max(0, anim.bp * 3 - i * 0.45));
  if (portrait()) return [
    { type: 'reticle', at: [0.515, 0.43, 0.48], r: 22, progress: k(0.5) },
    { type: 'dim', a: [0.606, 0.255, 0.48], b: [0.606, 0.56, 0.48], off: -16, label: '14.2 M', sub: 'Atrium', progress: k(1) },
  ];
  return [
    { type: 'bracket', box: [0.128, 0.33, 0.915, 0.575], d: 0.45, label: '', progress: k(0) },
    { type: 'dim', a: [0.172, 0.69, 0.66], b: [0.94, 0.69, 0.66], off: -12, label: '32.0 M', sub: 'Infinity edge', progress: k(1) },
    { type: 'dim', a: [0.606, 0.255, 0.48], b: [0.606, 0.56, 0.48], off: -22, label: '14.2 M', sub: 'Atrium', progress: k(2) },
    { type: 'reticle', at: [0.515, 0.43, 0.48], r: 22, progress: k(2.5) },
    { type: 'callout', at: [0.515, 0.43, 0.48], dir: [-1, 0.55], len: 120, arm: 40, label: 'Granite boulder', sub: '≈ 2.5 bn yrs · left in place', progress: k(3) },
    { type: 'callout', at: [0.8, 0.44, 0.47], dir: [0.35, 1], len: 150, arm: 30, label: 'Cantilevered suite', sub: '9 m overhang', progress: k(3.6) },
  ];
}

// depth readout under the cursor (from the packed depth map)
const dc = document.createElement('canvas'); const dctx = dc.getContext('2d', { willReadFrequently: true });
let dpix = null;
still.load().then(() => {
  dc.width = 800; dc.height = 450; dctx.drawImage(still.img, 0, 900, 800, 450, 0, 0, 800, 450);
  dpix = dctx.getImageData(0, 0, 800, 450).data;
  scene.s.A = still; start();
});
function depthAtScreen(x, y) {
  if (!dpix) return 0;
  const rs = scene.W / scene.H, rt = 16 / 9; let sx, sy; if (rs > rt) { sx = 1; sy = rt / rs; } else { sx = rs / rt; sy = 1; }
  sx /= scene.s.zA; sy /= scene.s.zA;
  const u = (1 - sx) / 2 + (x / scene.W) * sx, v = (1 - sy) / 2 + (y / scene.H) * sy;
  const i = (Math.min(449, Math.max(0, Math.floor(v * 450))) * 800 + Math.min(799, Math.max(0, Math.floor(u * 800)))) * 4;
  return { d: dpix[i] / 255, u, v };
}

const mouse = { x: innerWidth * 0.5, y: innerHeight * 0.5 }, par = { x: 0, y: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
const ret = document.getElementById('reticle'), rl = document.getElementById('rlbl'), rng = document.getElementById('rng');

// dial ticks
const ticks = document.querySelector('.dial__ticks');
for (let i = 0; i < 36; i++) { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); const a = i * 10 * Math.PI / 180, r0 = i % 9 ? 27 : 23; l.setAttribute('x1', 32 + Math.sin(a) * r0); l.setAttribute('y1', 32 - Math.cos(a) * r0); l.setAttribute('x2', 32 + Math.sin(a) * 30); l.setAttribute('y2', 32 - Math.cos(a) * 30); ticks.appendChild(l); }
gsap.to('.dial__n', { rotate: 42, duration: 2.4, ease: 'elastic.out(1, .4)', delay: 1.5 });

function resize() { scene.resize(); type.resize(); bp.resize(); }
addEventListener('resize', resize);

function start() {
  resize();
  const tl = gsap.timeline();
  tl.fromTo(anim, { fade: 0, z: 1.22 }, { fade: 1, z: 1.04, duration: 3, ease: 'expo.out' }, 0)
    .to(anim, { name: 1, duration: 2.2, ease: 'power2.out' }, 0.5)
    .to(anim, { bp: 1, duration: 2.6, ease: 'none' }, 1.4)
    .from('.eyebrow-wide', { opacity: 0, letterSpacing: '1.2em', duration: 1.8, ease: 'expo.out' }, 0.9)
    .from('.bar, .side, .frame', { opacity: 0, duration: 1.2, stagger: 0.1 }, 1.2)
    .from('.lower > *', { opacity: 0, y: 30, duration: 1.2, stagger: 0.12, ease: 'expo.out' }, 1.5)
    .from('.hud', { opacity: 0, duration: 1 }, 2);
  gsap.ticker.add(frame);
}

function frame() {
  const t = performance.now() / 1000;
  par.x += ((mouse.x / innerWidth - 0.5) * 2 - par.x) * 0.06;
  par.y += ((mouse.y / innerHeight - 0.5) * 1.4 - par.y) * 0.06;
  Object.assign(scene.s, { fade: anim.fade, zA: anim.z, par: [par.x, par.y], depthK: 0.045, textOn: 1, textD: 0.3, text: type });
  type.set(typeItems()); type.draw();
  scene.render(t);
  bp.draw(bpItems(t), t);
  ret.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
  const q = depthAtScreen(mouse.x, mouse.y);
  if (q) {
    const m = Math.round(12 + Math.pow(1 - q.d, 2.2) * 1400);
    rl.textContent = `X ${q.u.toFixed(3)}  Y ${q.v.toFixed(3)}\nRange ${m} m`;
    rng.textContent = `${m} m`;
  }
}
