// Frame sequences: every frame is fetched once (bytes kept), and only frames near the playhead
// are decoded into ImageBitmaps, off the main thread. Nothing ever waits on a video decoder.

export const MOBILE = matchMedia('(max-aspect-ratio: 1/1)').matches;
const DIR = MOBILE ? 'm' : 'd';

export class Seq {
  constructor(name, count) {
    this.name = name; this.count = count;
    this.w = MOBILE ? 720 : 1440; this.h = MOBILE ? 1080 : 810;
    this.blobs = new Array(count); this.bms = new Array(count); this.pending = new Set();
    this.loaded = 0;
  }
  url(i) { return `/f/${DIR}/${this.name}/${String(i).padStart(3, '0')}.webp`; }
  async load(onProgress, order) {
    if (this._loading) return this._loading;
    const idx = order || [...Array(this.count).keys()];
    let next = 0;
    const worker = async () => {
      while (next < idx.length) {
        const i = idx[next++];
        try { const r = await fetch(this.url(i)); this.blobs[i] = await r.blob(); } catch (e) { /* retried below */ }
        this.loaded++; onProgress && onProgress(this.loaded / this.count);
      }
    };
    this._loading = Promise.all(Array.from({ length: 6 }, worker)).then(async () => {
      for (let i = 0; i < this.count; i++) if (!this.blobs[i]) { try { const r = await fetch(this.url(i)); this.blobs[i] = await r.blob(); } catch (e) {} }
    });
    return this._loading;
  }
  // decode a window around the playhead, free the rest
  ensure(f, ahead = 24, behind = 10) {
    const c = Math.round(f);
    for (let k = c - behind; k <= c + ahead; k++) {
      if (k < 0 || k >= this.count || this.bms[k] || this.pending.has(k) || !this.blobs[k]) continue;
      if (this.pending.size > 8) break;
      this.pending.add(k);
      createImageBitmap(this.blobs[k], { imageOrientation: 'flipY' }).then(bm => { this.bms[k] = bm; this.pending.delete(k); }).catch(() => this.pending.delete(k));
    }
    for (let k = 0; k < this.count; k++) {
      if (this.bms[k] && (k < c - behind - 10 || k > c + ahead + 16)) { this.bms[k].close && this.bms[k].close(); this.bms[k] = null; }
    }
  }
  // nearest decoded frame to i
  near(i) {
    i = Math.max(0, Math.min(this.count - 1, i));
    for (let d = 0; d < this.count; d++) {
      if (this.bms[i - d]) return i - d;
      if (this.bms[i + d]) return i + d;
    }
    return -1;
  }
  frame(i) { const k = this.near(i); return k < 0 ? null : { bm: this.bms[k], key: `${this.name}${k}`, k }; }
}

export class Still {
  constructor(name) { this.name = name; this.w = 1920; this.h = 1080; this.bm = null; }
  async load() { const r = await fetch(`/media/v2/${this.name}-pack.webp`); this.bm = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY' }); return this; }
  frame() { return this.bm ? { bm: this.bm, key: this.name, k: 0 } : null; }
}
