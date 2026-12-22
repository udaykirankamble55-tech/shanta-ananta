// Titles rendered into a texture: alpha = coverage, G = depth, B = ink flag.
const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

export class Titles {
  constructor() { this.canvas = document.createElement('canvas'); this.ctx = this.canvas.getContext('2d'); this.version = 1; this.sig = ''; }
  resize(W, H) { this.dpr = Math.min(devicePixelRatio || 1, 2); this.canvas.width = Math.round(W * this.dpr); this.canvas.height = Math.round(H * this.dpr); this.W = W; this.H = H; this.sig = ''; }
  measure(font, text, tracking) { const c = this.ctx; c.font = font(100); return c.measureText(text).width + tracking * 100 * ([...text].length - 1); }
  // item: { text, font, x, y (baseline centre, px), px, depth, ink, rise (0..1), drop (px the letters rise from), tracking, spread, alpha }
  draw(items) {
    const sig = items.map(i => `${i.text}${i.x.toFixed(1)},${i.y.toFixed(1)},${i.px.toFixed(1)},${i.rise.toFixed(3)},${(i.alpha ?? 1).toFixed(3)},${i.depth.toFixed(3)}`).join('|');
    if (sig === this.sig) return;
    this.sig = sig;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.textBaseline = 'alphabetic';
    for (const it of items) {
      if (it.rise <= 0.001 || (it.alpha ?? 1) <= 0.002) continue;
      c.font = it.font(it.px);
      const chars = [...it.text], n = chars.length, ge = ease(it.rise);
      const tr = ((it.tracking || 0) + (1 - ge) * (it.spread || 0)) * it.px;
      const ws = chars.map(ch => c.measureText(ch).width);
      const total = ws.reduce((a, b) => a + b, 0) + tr * (n - 1);
      let x = it.x - total / 2;
      const mid = (n - 1) / 2, st = it.stagger ?? 0.22;
      const g = Math.round(Math.min(1, Math.max(0, it.depth)) * 255), b = it.ink ? 90 : 0;
      chars.forEach((ch, i) => {
        const order = mid ? Math.abs(i - mid) / mid : 0;
        const k = ease(it.rise * (1 + st) - st * order);
        const a = (it.alpha ?? 1) * Math.min(1, k * 3);
        if (ch !== ' ' && a > 0.003) { c.fillStyle = `rgba(255,${g},${b},${a})`; c.fillText(ch, x, it.y + (1 - k) * it.drop); }
        x += ws[i] + tr;
      });
    }
    this.version++;
  }
}
