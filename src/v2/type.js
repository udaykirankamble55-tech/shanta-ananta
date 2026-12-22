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
    const plan = [];
    for (const it of live) {
      const q = sc.project(it.at[0], it.at[1], it.depth);
      const q0 = it.from != null ? sc.project(it.at[0], it.from, it.depth) : q;
      if (!q || !q0) continue;
      ctx.font = it.font(100);
      const base = ctx.measureText(it.text).width + (it.tracking || 0) * 100 * (it.text.length - 1);
      let size = (sc.W * it.fit) / base * 100;
      if (it.maxCap) size = Math.min(size, (it.maxCap * sc.H) / 0.7);
      plan.push({ it, q, q0, size });
    }
    const sig = plan.map(p => `${p.it.text}${p.q.x.toFixed(1)},${p.q.y.toFixed(1)},${p.q0.y.toFixed(1)},${p.size.toFixed(1)},${(p.it.rise ?? 1).toFixed(3)},${(p.it.alpha ?? 1).toFixed(3)}`).join('|') + sc.W + 'x' + sc.H;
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
      chars.forEach((ch, i) => {
        const order = mid ? Math.abs(i - mid) / mid : 0;
        const k = ease(rise * (1 + st) - st * order);
        const y = q0.y + (q.y - q0.y) * k;
        const a = (it.alpha ?? 1) * Math.min(1, k * 3);
        if (a > 0.003 && ch !== ' ') {
          ctx.fillStyle = `rgba(255,${g},${b},${a})`;
          ctx.fillText(ch, x, y);
        }
        x += widths[i] + tr;
      });
    }
    this.version++;
  }
}
