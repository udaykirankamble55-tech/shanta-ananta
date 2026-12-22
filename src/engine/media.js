// Image sequences (the camera footage as frames) and colour+depth stills.
export const MOBILE = matchMedia('(max-aspect-ratio: 1/1)').matches;
const RECT_FULL = [0, 0, 1, 1];
const RECT_MOB = [0.3125, 0, 0.375, 1];

// Frames load in passes (every 8th, then 4th, 2nd, all) so scrubbing works early and sharpens as it loads.
export class Seq {
  constructor(name, count) {
    this.name = name; this.count = count;
    this.dir = `/seq/${name}/${MOBILE ? 'm' : 'd'}/`;
    this.w = MOBILE ? 540 : 1600; this.h = MOBILE ? 810 : 900;
    this.rect = MOBILE ? RECT_MOB : RECT_FULL;
    this.crect = [0, 0, 1, 1]; this.drect = null; this.hasDepth = false;
    this.imgs = new Array(count); this.ok = new Uint8Array(count); this.dec = new Uint8Array(count);
    this.f = 0; this.target = 0; this.loaded = 0;
  }
  url(i) { return this.dir + String(i).padStart(3, '0') + '.webp'; }
  order() {
    const seen = new Set(), out = [];
    for (const st of [8, 4, 2, 1]) for (let i = 0; i < this.count; i += st) if (!seen.has(i)) { seen.add(i); out.push(i); }
    if (!seen.has(this.count - 1)) out.splice(1, 0, this.count - 1);
    return out;
  }
  load(onProgress, conc = 6) {
    if (this.loading) return this.loading;
    const q = this.order();
    this.loading = new Promise(res => {
      let active = 0, done = 0;
      const next = () => {
        if (!q.length) { if (!active) res(this); return; }
        const i = q.shift(); active++;
        const im = new Image(); im.decoding = 'async';
        im.onload = () => { this.imgs[i] = im; this.ok[i] = 1; this.loaded++; active--; done++; onProgress && onProgress(done / this.count); next(); };
        im.onerror = () => { active--; done++; next(); };
        im.src = this.url(i);
      };
      for (let k = 0; k < conc; k++) next();
    });
    return this.loading;
  }
  ready(frac = 0.13) { return this.loaded >= Math.ceil(this.count * frac); }
  set(f) { this.target = Math.max(0, Math.min(this.count - 1, f)); }
  tick() { this.f += (this.target - this.f) * 0.3; if (Math.abs(this.target - this.f) < 0.002) this.f = this.target; }
  near(i, dir) { // nearest loaded frame searching in a direction
    for (let k = 0; k < this.count; k++) {
      const j = i + k * dir; if (j < 0 || j >= this.count) return -1;
      if (this.ok[j]) return j;
    }
    return -1;
  }
  frame() {
    const f = this.f, i0 = Math.floor(f);
    let a = this.near(i0, -1), b = this.near(Math.min(this.count - 1, i0 + 1), 1);
    if (a < 0) a = b; if (b < 0) b = a; if (a < 0) return null;
    // pre-decode the frames just ahead and behind so drawing never stalls
    for (let k = -3; k <= 6; k++) { const j = i0 + k; if (j >= 0 && j < this.count && this.ok[j] && !this.dec[j] && this.imgs[j].decode) { this.dec[j] = 1; this.imgs[j].decode().catch(() => {}); } }
    const t = b === a ? 0 : Math.min(1, Math.max(0, (f - a) / (b - a)));
    return { a: this.imgs[a], b: this.imgs[b], t };
  }
}

// colour on top, depth below at half size (left half)
export class Pack {
  constructor(url) {
    this.url = url; this.w = 1920; this.h = 1080; this.rect = RECT_FULL; this.hasDepth = true;
    const H = this.h * 1.5;
    this.crect = [0, (H - this.h) / H, 1, this.h / H];
    this.drect = [0, 0, 0.5, (this.h / 2) / H];
  }
  load() {
    if (this.p) return this.p;
    this.p = new Promise((res, rej) => { const i = new Image(); i.onload = () => { this.img = i; i.decode ? i.decode().then(() => res(this), () => res(this)) : res(this); }; i.onerror = rej; i.src = this.url; });
    return this.p;
  }
  frame() { return this.img ? { a: this.img, b: null, t: 0 } : null; }
}
