// Holographic 3D floor plan of the estate (three.js), opened from the estate scan.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { gsap } from 'gsap';

const HOLO = new THREE.Color('#72e6ff');
const GOLD = new THREE.Color('#ecd29b');

export function createPlan(host, labelsHost) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
  camera.position.set(46, 40, 58);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.enablePan = false; controls.minDistance = 36; controls.maxDistance = 120;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.55;
  controls.target.set(3, 3, 1);

  const root = new THREE.Group(); scene.add(root);
  const parts = [];

  const lineMat = (c = HOLO, o = 0.95) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  const fillMat = (c = HOLO, o = 0.07) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });

  function solid(geo, pos, group, opts = {}) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(geo, fillMat(opts.color || HOLO, opts.fill ?? 0.07));
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), lineMat(opts.color || HOLO, opts.line ?? 0.9));
    g.add(m, e); g.position.set(...pos); group.add(g);
    parts.push({ g, m, e, base: { fill: m.material.opacity, line: e.material.opacity } });
    return g;
  }

  // site
  const site = new THREE.Group(); root.add(site);
  const grid = new THREE.GridHelper(120, 60, HOLO, HOLO);
  grid.material.transparent = true; grid.material.opacity = 0.08; grid.material.depthWrite = false; site.add(grid);
  // ridge contour rings
  for (let i = 1; i <= 5; i++) {
    const c = new THREE.EllipseCurve(0, 0, 28 + i * 7, 20 + i * 5.5, 0, Math.PI * 2);
    const pts = c.getPoints(120).map(p => new THREE.Vector3(p.x + Math.sin(p.y * 0.2) * 1.5, -0.4 * i, p.y));
    const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMat(HOLO, 0.16 - i * 0.018));
    site.add(l);
  }

  // ground floor
  const ground = new THREE.Group(); root.add(ground);
  const upper = new THREE.Group(); root.add(upper);
  const pool = new THREE.Group(); root.add(pool);

  solid(new THREE.BoxGeometry(20, 3.6, 10), [-17, 1.8, -1], ground);        // west wing (green roof)
  solid(new THREE.BoxGeometry(20, 0.25, 10), [-17, 3.75, -1], ground, { color: new THREE.Color('#9fffb8'), fill: 0.12, line: 0.5 }); // planted roof
  solid(new THREE.BoxGeometry(22, 3.6, 12), [13, 1.8, -2], ground);         // living / dining pavilion
  solid(new THREE.CylinderGeometry(6.5, 6.5, 7.6, 48, 1, true), [-2, 3.8, -1], ground); // atrium glass ring
  // boulder
  const bg = new THREE.IcosahedronGeometry(4.2, 2);
  const pa = bg.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pa, i);
    const k = 1 + Math.sin(v.x * 1.3) * 0.08 + Math.cos(v.z * 1.7 + v.y) * 0.07;
    v.multiplyScalar(k); v.y *= 1.45; pa.setXYZ(i, v.x, v.y, v.z);
  }
  bg.computeVertexNormals();
  solid(bg, [-2, 5.2, -1], ground, { color: GOLD, fill: 0.08, line: 0.55 });

  // upper floor + cantilever
  solid(new THREE.BoxGeometry(18, 3.4, 11), [10, 5.3, -2], upper);
  solid(new THREE.BoxGeometry(14, 3.4, 9), [25, 5.6, -1], upper);           // cantilevered master suite
  solid(new THREE.BoxGeometry(8, 0.2, 9), [25, 7.4, -1], upper, { fill: 0.02, line: 0.3 });

  // pool + lawn
  solid(new THREE.BoxGeometry(46, 0.8, 4.5), [0, -0.2, 13], pool, { color: new THREE.Color('#4fb8ff'), fill: 0.22, line: 0.85 });
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(44, 6), fillMat(new THREE.Color('#7dffb0'), 0.05));
  lawn.rotation.x = -Math.PI / 2; lawn.position.set(0, 0.02, 7.6); pool.add(lawn);
  [-10, 0, 10].forEach(x => {
    const t = new THREE.Group();
    const trunk = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.15, 0.2, 2.6, 6)), lineMat(new THREE.Color('#9fffb8'), 0.6));
    trunk.position.y = 1.3;
    const crown = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.6, 0)), lineMat(new THREE.Color('#9fffb8'), 0.7));
    crown.position.y = 3.1; crown.scale.y = 0.6;
    t.add(trunk, crown); t.position.set(x, 0, 7.4); pool.add(t);
  });

  // scanning plane
  const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), new THREE.MeshBasicMaterial({ color: HOLO, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  scanPlane.rotation.x = -Math.PI / 2; root.add(scanPlane);
  const scanRing = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, 1, 1).getPoints(96).map(p => new THREE.Vector3(p.x, 0, p.y))), lineMat(HOLO, 0.6));
  root.add(scanRing);

  // labels
  const LABELS = [
    { t: 'Atrium · boulder', p: new THREE.Vector3(-2, 12, -1), g: ground },
    { t: 'Living + dining', p: new THREE.Vector3(16, 3.8, 4), g: ground },
    { t: 'West wing · guest suites', p: new THREE.Vector3(-20, 4.4, 4), g: ground },
    { t: 'Master suite', p: new THREE.Vector3(27, 7.8, 3.6), g: upper },
    { t: 'Infinity pool · 32 m', p: new THREE.Vector3(-14, 0.6, 15.5), g: pool },
  ];
  labelsHost.innerHTML = '';
  LABELS.forEach(l => { l.el = document.createElement('div'); l.el.className = 'pl'; l.el.textContent = l.t; labelsHost.appendChild(l.el); });

  let w = 1, h = 1, running = false, raf = 0;
  const clock = new THREE.Clock();
  function size() {
    const r = host.getBoundingClientRect(); w = r.width; h = r.height;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.position.copy(controls.target).add(new THREE.Vector3(46, 40, 58).setLength(w < 600 ? 96 : 72));
    camera.updateProjectionMatrix();
  }
  const v = new THREE.Vector3();
  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const t = clock.getElapsedTime();
    controls.update();
    const sy = (Math.sin(t * 0.9) * 0.5 + 0.5) * 10;
    scanPlane.position.y = sy; scanPlane.material.opacity = 0.03 + 0.04 * Math.sin(t * 0.9 + 1.2) ** 2;
    const rr = (t * 14) % 50; scanRing.scale.setScalar(rr); scanRing.material.opacity = 0.5 * (1 - rr / 50);
    renderer.render(scene, camera);
    const hr = host.getBoundingClientRect(), lr = labelsHost.getBoundingClientRect();
    LABELS.forEach(l => {
      v.copy(l.p).add(l.g.position).project(camera);
      const x = (v.x * 0.5 + 0.5) * w + hr.left - lr.left, y = (-v.y * 0.5 + 0.5) * h + hr.top - lr.top;
      l.el.style.transform = `translate(${x}px, ${y}px) translate(0, -50%)`;
      l.el.style.opacity = v.z < 1 ? (l.g.userData.hidden ? 0 : 1) : 0;
    });
  }

  function build() {
    // assemble: each part rises and its lines fade up
    parts.forEach((p, i) => {
      gsap.fromTo(p.g.position, { y: p.g.position.y - 8 }, { y: p.g.position.y, duration: 1.4, delay: 0.15 + i * 0.07, ease: 'expo.out' });
      gsap.fromTo(p.e.material, { opacity: 0 }, { opacity: p.base.line, duration: 1, delay: 0.15 + i * 0.07 });
      gsap.fromTo(p.m.material, { opacity: 0 }, { opacity: p.base.fill, duration: 1.2, delay: 0.4 + i * 0.07 });
    });
    gsap.fromTo(root.rotation, { y: -0.9 }, { y: 0, duration: 2.2, ease: 'expo.out' });
    gsap.fromTo(root.scale, { x: 0.7, y: 0.7, z: 0.7 }, { x: 1, y: 1, z: 1, duration: 1.8, ease: 'expo.out' });
  }

  function level(mode) {
    const show = (g, on) => {
      g.userData.hidden = !on;
      g.traverse(o => { if (o.material) gsap.to(o.material, { opacity: on ? (o.isLineSegments || o.isLine ? 0.9 : 0.08) : 0.02, duration: 0.6 }); });
    };
    gsap.to(upper.position, { y: mode === 'explode' ? 9 : 0, duration: 1.1, ease: 'expo.inOut' });
    gsap.to(pool.position, { y: mode === 'explode' ? -3 : 0, duration: 1.1, ease: 'expo.inOut' });
    show(ground, mode !== 'upper');
    show(upper, mode !== 'ground');
    show(pool, mode !== 'upper');
  }

  return {
    open() { size(); running = true; clock.start(); build(); frame(); },
    close() { running = false; cancelAnimationFrame(raf); },
    resize: size,
    level,
  };
}
