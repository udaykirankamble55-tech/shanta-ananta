// Typography layer rendered into a texture so the WebGL scene can hide letters behind
// real geometry (depth test). Channels: alpha = coverage, G = text depth, B = tint (0 ivory, .6 gold, 1 cyan).

export class TypeLayer {
  constructor(scene) {
    this.scene = scene;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.items = [];
    this.version = 1;
    this.sig = '';
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.scene.W * dpr);
    this.canvas.height = Math.round(this.scene.H * dpr);
    this.sig = '';
  }
  // item: { text, font(px)=>string, at:[nx,ny] image coords (baseline anchor), align, depth, tint, fit: fraction of screen width, cap: cap height as image fraction, tracking(em), alpha }
  set(items) { this.items = items; }

  draw() {
    const sc = this.scene, ctx = this.ctx, dpr = this.dpr;
    const parts = [];
    const layout = this.items.filter(it => (it.alpha ?? 1) > 0.001).map(it => {
      const q = sc.project(it.at[0], it.at[1], it.depth);
      if (!q) return null;
      let size;
      if (it.fit) {
        ctx.font = it.font(100);
        const w = measure(ctx, it.text, it.tracking || 0, 100);
        size = (sc.W * it.fit) / w * 100;
        if (it.maxCap) { const capPx = it.maxCap * sc.H; size = Math.min(size, capPx / (it.capRatio || 0.7)); }
      } else size = it.px;
      parts.push(`${it.text}|${q.x.toFixed(1)}|${q.y.toFixed(1)}|${size.toFixed(1)}|${(it.alpha ?? 1).toFixed(3)}|${(it.reveal ?? 1).toFixed(3)}`);
      return { it, q, size };
    }).filter(Boolean);
    const sig = parts.join('#') + sc.W + 'x' + sc.H;
    if (sig === this.sig) return;
    this.sig = sig;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const { it, q, size } of layout) {
      ctx.font = it.font(size);
      ctx.textBaseline = 'alphabetic';
      const g = Math.round((it.depth ?? 0.4) * 255), b = Math.round((it.tint ?? 0) * 255);
      ctx.fillStyle = `rgba(255,${g},${b},${it.alpha ?? 1})`;
      const tr = (it.tracking || 0) * size;
      const w = measure(ctx, it.text, it.tracking || 0, size);
      let x = it.align === 'center' ? q.x - w / 2 : it.align === 'right' ? q.x - w : q.x;
      const reveal = it.reveal ?? 1; // letter-by-letter rise
      const chars = [...it.text];
      chars.forEach((ch, i) => {
        const cw = ctx.measureText(ch).width;
        const k = Math.min(1, Math.max(0, reveal * (chars.length + 4) - i) / 4);
        if (k > 0) {
          ctx.save();
          ctx.beginPath(); ctx.rect(x - 2, q.y - size * 1.2, cw + 4, size * 1.45); ctx.clip();
          ctx.fillText(ch, x, q.y + (1 - easeOut(k)) * size * 0.9);
          ctx.restore();
        }
        x += cw + tr;
      });
    }
    this.version++;
  }
}
function measure(ctx, text, tracking, size) {
  return ctx.measureText(text).width + tracking * size * Math.max(0, [...text].length - 1);
}
const easeOut = t => 1 - Math.pow(1 - t, 3);
