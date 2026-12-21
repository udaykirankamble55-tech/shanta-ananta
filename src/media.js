// Media sources for the stage: scroll-scrubbed video clips and stills.
// Videos are fetched fully into memory (blob URL) so scrubbing never stalls on the network.

export const MOBILE = matchMedia('(max-aspect-ratio: 1/1)').matches;
const RECT_FULL = [0, 0, 1, 1];
const RECT_MOB = [0.3125, 0, 0.375, 1]; // centre crop used for portrait files
const FPS = 24;

function loadImage(url) {
  return new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = url; });
}

export class Still {
  constructor(name, url) {
    this.name = name; this.url = url; this.version = 1; this.ready = false;
    this.rect = MOBILE ? RECT_MOB : RECT_FULL;
    this.w = MOBILE ? 640 : 1672; this.h = MOBILE ? 960 : 941;
  }
  async load() {
    this.img = await loadImage(this.url);
    this.w = this.img.naturalWidth; this.h = this.img.naturalHeight; this.ready = true; this.version++;
    return this;
  }
  source() { return this.ready ? this.img : null; }
  tick() {}
}

export class Clip {
  constructor(name, frames) {
    this.name = name; this.frames = frames;
    this.url = `/media/${name}-${MOBILE ? 'm' : 'd'}.mp4`;
    this.rect = MOBILE ? RECT_MOB : RECT_FULL;
    this.w = MOBILE ? 640 : 1600; this.h = MOBILE ? 960 : 900;
    this.version = 1; this.ready = false; this.progress = 0;
    this.target = 0; this.shown = -1; this.seeking = false; this.frame = 0;
    this.first = new Still(name + '-first', `/media/${name}-first.webp`);
    this.last = new Still(name + '-last', `/media/${name}-last.webp`);
    this.first.rect = this.last.rect = RECT_FULL; // posters are full-frame 16:9
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
    v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    v.addEventListener('seeked', () => { this.seeking = false; this.shown = this.pending; this.version++; });
    this.video = v;
  }

  async posters() { await Promise.all([this.first.load(), this.last.load()]); }

  async load(onProgress) {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const res = await fetch(this.url);
      const total = +res.headers.get('content-length') || 0;
      let blob;
      if (res.body && total) {
        const reader = res.body.getReader(); const chunks = []; let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value); got += value.length;
          this.progress = got / total; onProgress && onProgress(this.progress);
        }
        blob = new Blob(chunks, { type: 'video/mp4' });
      } else {
        blob = await res.blob();
      }
      this.progress = 1; onProgress && onProgress(1);
      this.video.src = URL.createObjectURL(blob);
      await new Promise(r => {
        if (this.video.readyState >= 2) return r();
        this.video.addEventListener('loadeddata', r, { once: true });
        this.video.load();
      });
      // nudge decoders (iOS) so that seeking paints frames
      try { await this.video.play(); this.video.pause(); } catch (e) { /* autoplay blocked: seeking still works */ }
      this.ready = true;
      this.pending = 0; this.video.currentTime = 0.5 / FPS; this.seeking = true;
      return this;
    })();
    return this.loading;
  }

  // the stage asks for a frame index (float) – we ease toward it and seek
  set(frame) { this.target = Math.max(0, Math.min(this.frames - 1, frame)); }

  tick() {
    if (!this.ready) return;
    this.frame += (this.target - this.frame) * 0.35;
    if (Math.abs(this.target - this.frame) < 0.05) this.frame = this.target;
    const want = Math.round(this.frame);
    if (!this.seeking && want !== this.shown) {
      this.pending = want; this.seeking = true;
      this.video.currentTime = (want + 0.5) / FPS;
    }
  }

  source() {
    if (this.ready && this.video.readyState >= 2 && this.shown >= 0) return this.video;
    return null;
  }
}

// A thin wrapper so the stage can use a clip OR its poster when the video is not ready yet
export class ClipView {
  constructor(clip) {
    this.clip = clip; this.rect = clip.rect;
  }
  get w() { return this.cur().w; }
  get h() { return this.cur().h; }
  get version() { const c = this.cur(); return (c === this.clip ? 1e6 : 0) + c.version; }
  get rect() { return this.cur().rect; }
  set rect(v) {}
  cur() {
    const c = this.clip;
    if (c.source()) return c;
    return c.target > c.frames / 2 ? c.last : c.first;
  }
  source() { const c = this.cur(); return c.source(); }
}
