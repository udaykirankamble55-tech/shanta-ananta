// One Take renderer: a single packed layer (colour on top, depth below) with frame blending,
// real depth parallax, zoom-through (radial blur + exposure), depth-occluded titles, dusk grade.

const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA, uA2, uT;
uniform vec2 uRes, uSize, uFocus, uPar, uC, uSizeB, uFocusB;
uniform float uZoom, uFrac, uDepthK, uBlur, uExpo, uDusk, uTextOn, uFade, uTime, uVel, uZoomB, uX;
const vec4 CR = vec4(0., 1./3., 1., 2./3.);   // colour rect (bottom-left origin after flip)
const vec4 DR = vec4(0., 0., .5, 1./3.);       // depth rect

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
vec2 sub(vec2 iuv, vec4 r){ return r.xy + clamp(iuv,.0015,.9985)*r.zw; }
vec2 coverG(vec2 uv, vec2 size, float zoom, vec2 focus){
  float rs=uRes.x/uRes.y, rt=size.x/size.y;
  vec2 s = rs>rt ? vec2(1., rt/rs) : vec2(rs/rt, 1.);
  s/=zoom; return (1.-s)*focus + uv*s;
}
vec2 cover(vec2 uv){ return coverG(uv, uSize, uZoom, uFocus); }
vec3 layerB(vec2 uv, out float d){
  vec2 iuv = coverG(uv, uSizeB, uZoomB, uFocusB);
  d = texture2D(uA2, sub(iuv, DR)).r;
  return texture2D(uA2, sub(iuv + uPar*(d-.45)*uDepthK, CR)).rgb;
}
float depthAt(vec2 iuv){ return mix(texture2D(uA, sub(iuv,DR)).r, texture2D(uA2, sub(iuv,DR)).r, uFrac); }
vec3 colAt(vec2 iuv){
  vec2 cu = sub(iuv,CR);
  vec3 c = mix(texture2D(uA, cu).rgb, texture2D(uA2, cu).rgb, uFrac);
  // light unsharp mask: keeps the upscaled frames crisp
  vec2 px = vec2(1./1440., 1./1215.);
  vec3 n = (texture2D(uA, cu+vec2(px.x,0.)).rgb + texture2D(uA, cu-vec2(px.x,0.)).rgb + texture2D(uA, cu+vec2(0.,px.y)).rgb + texture2D(uA, cu-vec2(0.,px.y)).rgb)*.25;
  return clamp(c + (c - n)*.45, 0., 1.);
}
vec3 scene(vec2 uv, out float d){
  vec2 iuv = cover(uv);
  float d0 = depthAt(iuv);
  vec2 iuv2 = iuv + uPar*(d0-.45)*uDepthK;
  d = depthAt(iuv2);
  return colAt(iuv + uPar*(d-.45)*uDepthK);
}

void main(){
  vec2 uv = vUv; float asp = uRes.x/uRes.y;
  float depth;
  vec3 col = scene(uv, depth);
  if(uX > .001){ float dB; vec3 cB = layerB(uv, dB); col = mix(col, cB, uX); depth = mix(depth, dB, uX); }
  // radial motion blur toward the push point (zoom-through) + vertical streak from scroll speed
  if(uBlur > .001 || abs(uVel) > .001){
    vec3 acc = col; float wsum = 1.;
    vec2 dir = (uv - uC);
    float jit = hash(uv*uRes + fract(uTime)*13.1);
    for(int i=1;i<10;i++){
      float t = (float(i) - jit)/9.;
      vec2 o = dir*uBlur*t*.35 + vec2(0., uVel*t*.012);
      acc += texture2D(uA, sub(cover(uv - o), CR)).rgb*(1.-t*.5); wsum += 1.-t*.5;
    }
    col = acc/wsum;
  }
  float ytop = 1.-uv.y;
  // dusk grade
  if(uDusk > .001){
    float l = luma(col);
    vec3 dk = col*vec3(.62,.62,.74) + vec3(1.,.6,.3)*smoothstep(.5,.95,l)*.22;
    dk = mix(dk, dk*vec3(1.08,.92,.8)+vec3(.12,.06,.02), exp(-pow((ytop-.22)/.12,2.))*.8);
    dk = mix(dk, vec3(.16,.19,.3)+col*.2, smoothstep(.2,.0,ytop)*.5);
    col = mix(col, dk, uDusk*.85);
  }
  // titles set into the footage, hidden behind nearer geometry
  if(uTextOn > .001){
    vec2 tuv = vec2(uv.x, 1.-uv.y);
    vec4 tx = texture2D(uT, tuv);
    vec2 o = vec2(2.5)/uRes;
    float vis = smoothstep(depth-.012, depth+.012, tx.g);
    float sh = (texture2D(uT, tuv+vec2(o.x,o.y*2.)).a + texture2D(uT, tuv+vec2(-o.x,o.y*3.)).a + texture2D(uT, tuv+vec2(0.,o.y*5.)).a + texture2D(uT, tuv+vec2(o.x*2.,o.y*4.)).a)*.25;
    float shd = max(texture2D(uT, tuv+vec2(0.,o.y*3.)).g, tx.g);
    float svis = smoothstep(depth-.012, depth+.012, shd)*(1.-tx.a);
    float ink = step(.2, tx.b);
    vec3 tint = mix(vec3(.965,.94,.9), vec3(.11,.095,.075), ink);
    col = mix(col, mix(col*.68, mix(col, vec3(1.), .35), ink), sh*svis*uTextOn*.9);
    col = mix(col, mix(tint, col, .05), tx.a*vis*uTextOn);
  }
  // exposure: light pouring through the opening we push into
  vec3 warm = vec3(1., .96, .89);
  float r = length((uv-uC)*vec2(asp,1.));
  col = mix(col, warm, clamp(uExpo*(1.25 - r*.5), 0., 1.));
  float v = smoothstep(1.3,.25,length((uv-.5)*vec2(asp*.9,1.)));
  col *= mix(.84, 1., v);
  col += (hash(uv*uRes + fract(uTime)*91.7)-.5)*.012;
  col = mix(vec3(.043,.039,.031), col, uFade);
  gl_FragColor = vec4(col, 1.);
}`;

export class GL {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance', desynchronized: true });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const pr = gl.createProgram();
    gl.attachShader(pr, mk(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['uA', 'uA2', 'uT', 'uRes', 'uSize', 'uFocus', 'uPar', 'uC', 'uZoom', 'uFrac', 'uDepthK', 'uBlur', 'uExpo', 'uDusk', 'uTextOn', 'uFade', 'uTime', 'uVel', 'uSizeB', 'uFocusB', 'uZoomB', 'uX']) this.u[n] = gl.getUniformLocation(pr, n);
    this.tex = [0, 1, 2].map(() => this._tex());
    gl.uniform1i(this.u.uA, 0); gl.uniform1i(this.u.uA2, 1); gl.uniform1i(this.u.uT, 2);
    this.keys = [null, null, null];
    this.cache = new Map(); this.uploadsThisFrame = 0;
    this.s = { a: null, a2: null, frac: 0, w: 1920, h: 1080, zoom: 1, focus: [.5, .5], par: [0, 0], c: [.5, .5], depthK: .03, blur: 0, expo: 0, dusk: 0, textOn: 0, fade: 1, vel: 0, text: null, textKey: 0 };
    this.resize();
  }
  _tex() {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([11, 10, 8, 255]));
    return t;
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.W = innerWidth; this.H = this.canvas.clientHeight || innerHeight;
    let w = Math.round(this.W * dpr), h = Math.round(this.H * dpr);
    const k = Math.min(1, 2880 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    this.canvas.width = w; this.canvas.height = h; this.gl.viewport(0, 0, w, h);
  }
  // frames live in a small texture cache so scrolling only binds, it never re-uploads
  frameTex(fr) {
    if (!fr) return null;
    let e = this.cache.get(fr.key);
    if (e) { e.t = performance.now(); return e.tex; }
    if (this.uploadsThisFrame >= 3) return null;
    this.uploadsThisFrame++;
    const gl = this.gl, tex = this._tex();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, fr.bm);
    this.cache.set(fr.key, { tex, t: performance.now() });
    if (this.cache.size > 40) {
      const old = [...this.cache.entries()].sort((a, b) => a[1].t - b[1].t).slice(0, this.cache.size - 40);
      for (const [k, v] of old) { gl.deleteTexture(v.tex); this.cache.delete(k); }
    }
    return tex;
  }
  _up(slot, src, key, flip = true) {
    if (!src || this.keys[slot] === key) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, this.tex[slot]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, slot === 2 ? gl.RGBA : gl.RGB, slot === 2 ? gl.RGBA : gl.RGB, gl.UNSIGNED_BYTE, src);
    this.keys[slot] = key;
  }
  // width of the full frame on screen at a given zoom (used to size words in world units)
  fullWidth(zoom) { const s = this.s, rs = this.W / this.H, rt = s.w / s.h; const sx = (rs > rt ? 1 : rs / rt) / zoom; return this.W / sx / ((s.rect || [0, 1])[1]); }
  // image coords (0..1, top-left) -> screen px, matching the shader's cover + parallax
  project(nx, ny, d = .45) {
    const s = this.s, rs = this.W / this.H, rt = s.w / s.h;
    let sx, sy; if (rs > rt) { sx = 1; sy = rt / rs; } else { sx = rs / rt; sy = 1; }
    sx /= s.zoom; sy /= s.zoom;
    const r = s.rect || [0, 1];
    const tu = (nx - r[0]) / r[1] - s.par[0] * (d - .45) * s.depthK, tv = ny + s.par[1] * (d - .45) * s.depthK;
    const fx = s.focus[0], fy = s.focus[1];
    return { x: (tu - (1 - sx) * fx) / sx * this.W, y: (tv - (1 - sy) * fy) / sy * this.H, k: 1 / sx, full: this.W / sx / r[1] };
  }
  // drop the render resolution a step if this machine can't hold ~55fps
  adapt(dt) {
    this._acc = (this._acc || 0) * 0.95 + dt * 0.05;
    this._n = (this._n || 0) + 1;
    if (this._n > 90 && this._acc > 21 && (this.scale || 1) > 0.6) { this.scale = (this.scale || 1) - 0.15; this._n = 0; this.resize(); }
  }
  render(t) {
    const gl = this.gl, s = this.s, u = this.u;
    this.uploadsThisFrame = 0;
    let tA = this.frameTex(s.a), tA2 = s.a2 ? this.frameTex(s.a2) : null;
    if (tA) this.lastA = tA; else tA = this.lastA;
    let frac = s.frac;
    if (!tA2) { tA2 = tA; frac = 0; }
    if (s.text) this._up(2, s.text.canvas, s.text.version, false);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tA || this.tex[0]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tA2 || this.tex[1]);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tex[2]);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uSize, s.w, s.h);
    gl.uniform2f(u.uFocus, s.focus[0], 1 - s.focus[1]);
    gl.uniform2f(u.uPar, s.par[0], s.par[1]);
    gl.uniform2f(u.uC, s.c[0], 1 - s.c[1]);
    gl.uniform1f(u.uZoom, s.zoom); gl.uniform1f(u.uFrac, s.x > 0 ? 0 : frac); gl.uniform1f(u.uDepthK, s.depthK);
    gl.uniform2f(u.uSizeB, s.wB || s.w, s.hB || s.h); gl.uniform2f(u.uFocusB, (s.focusB || [.5, .5])[0], 1 - (s.focusB || [.5, .5])[1]); gl.uniform1f(u.uZoomB, s.zoomB || 1); gl.uniform1f(u.uX, s.x || 0);
    gl.uniform1f(u.uBlur, s.blur); gl.uniform1f(u.uExpo, s.expo); gl.uniform1f(u.uDusk, s.dusk);
    gl.uniform1f(u.uTextOn, s.textOn); gl.uniform1f(u.uFade, s.fade); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uVel, s.vel);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
