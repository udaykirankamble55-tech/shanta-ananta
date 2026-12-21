// Architectural drawing layer: dimension lines, callouts, reticles and brackets pinned to the image.
const IVORY = 'rgba(243,238,229,0.92)';
const IVORY_D = 'rgba(243,238,229,0.5)';
const HOLO = 'rgba(122,232,255,0.95)';
const MONO = '500 10px "JetBrains Mono", monospace';
const WIDE = (px, w = 600) => `${w} ${px}px "Archivo Variable", sans-serif`;

export class Blueprint {
  constructor(canvas, scene) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.scene = scene; this.items = [];
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.c.width = Math.round(this.scene.W * dpr); this.c.height = Math.round(this.scene.H * dpr);
    this.c.style.width = this.scene.W + 'px'; this.c.style.height = this.scene.H + 'px';
    this.dpr = dpr;
  }
  draw(items, t) {
    const ctx = this.ctx, sc = this.scene;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, sc.W, sc.H);
    for (const it of items) {
      const p = it.progress ?? 1;
      if (p <= 0.001) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 1.6) * (it.alpha ?? 1);
      this[it.type](ctx, it, p, t);
      ctx.restore();
    }
  }
  pt(a) { const q = this.scene.project(a[0], a[1], a[2] ?? 0.45); return q; }

  dim(ctx, it, p) {
    const A = this.pt(it.a), B = this.pt(it.b);
    if (!A || !B) return;
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const nx = -uy * (it.off || 0), ny = ux * (it.off || 0);
    const a = { x: A.x + nx, y: A.y + ny }, b = { x: B.x + nx, y: B.y + ny };
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const k = easeInOut(p);
    // extension lines
    ctx.strokeStyle = IVORY_D; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
    line(ctx, A.x, A.y, a.x + nx * 0.15, a.y + ny * 0.15);
    line(ctx, B.x, B.y, b.x + nx * 0.15, b.y + ny * 0.15);
    ctx.setLineDash([]);
    // dimension line grows from the middle
    ctx.strokeStyle = IVORY; ctx.lineWidth = 1;
    const h = L / 2 * k;
    line(ctx, m.x - ux * h, m.y - uy * h, m.x + ux * h, m.y + uy * h);
    // architectural ticks (45°)
    if (k > 0.98) for (const e of [a, b]) line(ctx, e.x - 6 * (ux + uy) * 0.7, e.y - 6 * (uy - ux) * 0.7, e.x + 6 * (ux + uy) * 0.7, e.y + 6 * (uy - ux) * 0.7);
    // label
    if (p > 0.4) {
      ctx.globalAlpha *= Math.min(1, (p - 0.4) / 0.4);
      ctx.save(); ctx.translate(m.x, m.y);
      let ang = Math.atan2(uy, ux); if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
      ctx.rotate(ang);
      ctx.font = WIDE(13, 700); ctx.textAlign = 'center';
      const w = ctx.measureText(it.label).width + 18;
      ctx.fillStyle = 'rgba(14,13,11,0.55)'; roundRect(ctx, -w / 2, -24, w, 18, 2); ctx.fill();
      ctx.fillStyle = IVORY; ctx.fillText(it.label, 0, -10.5);
      if (it.sub) { ctx.font = MONO; ctx.fillStyle = IVORY_D; spaced(ctx, it.sub, 0, 14, 1.6, 'center'); }
      ctx.restore();
    }
  }

  callout(ctx, it, p, t) {
    const A = this.pt(it.at); if (!A) return;
    const dir = it.dir || [1, -1];
    const len = (it.len || 70) * easeOut(Math.min(1, p * 1.4));
    const ex = A.x + dir[0] * len * 0.7, ey = A.y + dir[1] * len * 0.7;
    const hx = ex + Math.sign(dir[0]) * (it.arm || 46) * easeOut(Math.max(0, p * 1.4 - 0.4));
    // node
    ctx.strokeStyle = HOLO; ctx.fillStyle = HOLO; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(A.x, A.y, 3, 0, Math.PI * 2); ctx.fill();
    const pr = 9 + (t * 14 % 14);
    ctx.globalAlpha *= 1; ctx.beginPath(); ctx.arc(A.x, A.y, pr, 0, Math.PI * 2); ctx.strokeStyle = `rgba(122,232,255,${0.7 * (1 - (pr - 9) / 14)})`; ctx.stroke();
    ctx.strokeStyle = IVORY; line(ctx, A.x, A.y, ex, ey); line(ctx, ex, ey, hx, ey);
    if (p > 0.55) {
      ctx.globalAlpha *= Math.min(1, (p - 0.55) / 0.3);
      const right = dir[0] >= 0, tx = hx + (right ? 8 : -8);
      ctx.textAlign = right ? 'left' : 'right';
      ctx.font = WIDE(12.5, 700); ctx.fillStyle = IVORY; ctx.fillText(it.label, tx, ey + 4);
      if (it.sub) { ctx.font = MONO; ctx.fillStyle = HOLO; spaced(ctx, it.sub, tx, ey + 19, 1.6, right ? 'left' : 'right'); }
    }
  }

  reticle(ctx, it, p, t) {
    const A = this.pt(it.at); if (!A) return;
    const r = (it.r || 40) * (1.6 - 0.6 * easeOut(p));
    ctx.strokeStyle = HOLO; ctx.lineWidth = 1;
    const g = 0.18 + Math.sin(t * 2) * 0.04;
    for (let i = 0; i < 4; i++) {
      const a0 = i * Math.PI / 2 + g + t * 0.3, a1 = a0 + Math.PI / 2 - g * 2;
      ctx.beginPath(); ctx.arc(A.x, A.y, r, a0, a1); ctx.stroke();
    }
    ctx.setLineDash([1, 4]); ctx.beginPath(); ctx.arc(A.x, A.y, r * 1.35, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    line(ctx, A.x - r * 1.6, A.y, A.x - r * 1.15, A.y); line(ctx, A.x + r * 1.15, A.y, A.x + r * 1.6, A.y);
    line(ctx, A.x, A.y - r * 1.6, A.x, A.y - r * 1.15); line(ctx, A.x, A.y + r * 1.15, A.x, A.y + r * 1.6);
  }

  bracket(ctx, it, p) {
    const A = this.pt([it.box[0], it.box[1], it.d]), B = this.pt([it.box[2], it.box[3], it.d]);
    if (!A || !B) return;
    const k = easeOut(p), s = Math.min(22, (B.x - A.x) * 0.2) * k;
    ctx.strokeStyle = IVORY; ctx.lineWidth = 1.2;
    const cs = [[A.x, A.y, 1, 1], [B.x, A.y, -1, 1], [A.x, B.y, 1, -1], [B.x, B.y, -1, -1]];
    for (const [x, y, sx, sy] of cs) { ctx.beginPath(); ctx.moveTo(x + sx * s, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * s); ctx.stroke(); }
    if (it.label && p > 0.5) {
      ctx.globalAlpha *= (p - 0.5) * 2;
      ctx.font = MONO; ctx.fillStyle = IVORY; spaced(ctx, it.label, A.x, A.y - 8, 1.6, 'left');
    }
  }
}

function line(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function spaced(ctx, s, x, y, sp, align) {
  s = s.toUpperCase();
  const w = ctx.measureText(s).width + sp * (s.length - 1);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const al = ctx.textAlign; ctx.textAlign = 'left';
  for (const ch of s) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + sp; }
  ctx.textAlign = al;
}
const easeOut = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeInOut = t => (t = Math.min(1, Math.max(0, t)), t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
