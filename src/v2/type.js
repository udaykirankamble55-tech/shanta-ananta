// Typography rendered into a texture so the WebGL scene can hide letters behind real geometry.
// Channels: alpha = coverage, G = text depth, B = tint (0 ivory, .33 ink, .6 gold, 1 cyan).

const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

export class TypeLayer {
  constructor(scene) {
    this.scene = scene;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.items = []; this.version = 1; this.sig = '';
  }
  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(2, Math.round(this.scene.W * this.dpr));
    this.canvas.height = Math.max(2, Math.round(this.scene.H * this.dpr));
    this.sig = '';
  }
  set(items) { this.items = items; }

  draw() {
    const sc = this.scene, ctx = this.ctx;
    const live = this.items.filter(it => (it.alpha ?? 1) > 0.002 && (it.rise ?? 1) > 0.001);
    const plan = [], rings = live.filter(it => it.ring);
    for (const it of live) {
      if (it.ring) continue;
      const q = sc.project(it.at[0], it.at[1], it.depth);
      const q0 = it.from != null ? sc.project(it.at[0], it.from, it.depth) : q;
      if (!q || !q0) continue;
      ctx.font = it.font(100);
      const base = ctx.measureText(it.text).width + (it.tracking || 0) * 100 * (it.text.length - 1);
      let size = (sc.W * it.fit) / base * 100;
      if (it.maxCap) size = Math.min(size, (it.maxCap * sc.H) / 0.7);
      plan.push({ it, q, q0, size });
    }
    const sig = (rings.length ? 'r' + performance.now() : '') + plan.map(p => `${p.it.text}${p.q.x.toFixed(1)},${p.q.y.toFixed(1)},${p.q0.y.toFixed(1)},${p.size.toFixed(1)},${(p.it.rise ?? 1).toFixed(3)},${(p.it.alpha ?? 1).toFixed(3)}`).join('|') + sc.W + 'x' + sc.H;
    if (sig === this.sig) return;
    this.sig = sig;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.textBaseline = 'alphabetic';
    for (const { it, q, q0, size } of plan) {
      ctx.font = it.font(size);
      const rise = it.rise ?? 1, chars = [...it.text], n = chars.length;
      const ge = ease(rise);
      const tr = ((it.tracking || 0) + (1 - ge) * (it.spread || 0)) * size;
      const widths = chars.map(c => ctx.measureText(c).width);
      const total = widths.reduce((a, b) => a + b, 0) + tr * (n - 1);
      let x = it.align === 'left' ? q.x : it.align === 'right' ? q.x - total : q.x - total / 2;
      const g = Math.round((it.depth ?? 0.4) * 255), b = Math.round((it.tint ?? 0) * 255);
      const mid = (n - 1) / 2, st = it.stagger ?? 0.55;
      const mx = (sc.s.par && sc.s.par[0]) || 0;
      chars.forEach((ch, i) => {
        const order = mid ? Math.abs(i - mid) / mid : 0;
        const k = ease(rise * (1 + st) - st * order);
        const side = mid ? (i - mid) / mid : 0;
        const y = q0.y + (q.y - q0.y) * k + (it.tilt || 0.6) * mx * side * size * 0.045;
        const a = (it.alpha ?? 1) * Math.min(1, k * 3);
        if (a > 0.003 && ch !== ' ') {
          ctx.fillStyle = `rgba(255,${g},${b},${a})`;
          ctx.fillText(ch, x, y);
        }
        x += widths[i] + tr;
      });
    }
    for (const it of rings) this.ring(it);
    this.version++;
  }

  // letters orbiting an object: an ellipse in image space, front half in front of the object, back half behind it
  ring(it) {
    const sc = this.scene, ctx = this.ctx;
    const P = th => sc.project(it.cx + it.rx * Math.sin(th), it.cy - it.ry * Math.cos(th), 0.5);
    let per = 0, prev = P(0);
    for (let k = 1; k <= 64; k++) { const q = P(k / 64 * Math.PI * 2); per += Math.hypot(q.x - prev.x, q.y - prev.y); prev = q; }
    const size = it.size * sc.H;
    ctx.font = it.font(size);
    const unitW = ctx.measureText(it.text).width + (it.tracking || 0) * size * it.text.length;
    const reps = Math.max(1, Math.round(per / unitW));
    const text = it.text.repeat(reps), chars = [...text];
    const ws = chars.map(c => ctx.measureText(c).width + (it.tracking || 0) * size);
    const total = ws.reduce((a, b) => a + b, 0);
    const b = Math.round((it.tint ?? 0) * 255);
    let cum = 0;
    const rise = ease(it.rise ?? 1);
    chars.forEach((ch, i) => {
      const th = it.angle + Math.PI * 2 * (cum + ws[i] / 2) / total;
      cum += ws[i];
      if (ch === ' ') return;
      const c = Math.cos(th), f = (c + 1) / 2;
      const q = P(th); if (!q) return;
      const s = (0.62 + 0.38 * f) * (0.4 + 0.6 * rise);
      const sx = Math.sign(c || 1) * Math.max(0.06, Math.abs(c));
      const depth = it.depthBack + (it.depthFront - it.depthBack) * f;
      const a = (it.alpha ?? 1) * (0.35 + 0.65 * f) * rise;
      ctx.save();
      ctx.translate(q.x, q.y + (1 - rise) * size * 1.2);
      ctx.rotate(-Math.sin(th) * (it.ry / it.rx) * 0.9);
      ctx.scale(sx * s, s);
      ctx.fillStyle = `rgba(255,${Math.round(depth * 255)},${b},${a})`;
      ctx.fillText(ch, -ctx.measureText(ch).width / 2, 0);
      ctx.restore();
    });
  }
}
