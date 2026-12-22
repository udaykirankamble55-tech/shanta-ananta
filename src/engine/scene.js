// WebGL scene for a single continuous "take": one layer of imagery (blended frame pair or a
// colour+depth still), camera moves (zoom, focus, offset), motion blur, exposure, depth parallax,
// depth-occluded typography, dusk grade and grain.

const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA0, uA1, uT;
uniform vec4 uC0, uD0;          // colour / depth rects inside texture A0 (bottom-left origin)
uniform vec2 uRes, uS, uF, uOff, uPar, uC, uDir;
uniform float uZ, uMix, uHasD, uDepthK, uRad, uExp, uTime, uFade, uDusk, uTextOn;

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }

vec2 cover(vec2 uv){
  float rs=uRes.x/uRes.y, rt=uS.x/uS.y;
  vec2 s = rs>rt ? vec2(1., rt/rs) : vec2(rs/rt, 1.);
  s/=uZ; return (1.-s)*uF + uv*s + uOff;
}
vec2 sub(vec2 iuv, vec4 r){ return r.xy + clamp(iuv,.0008,.9992)*r.zw; }
float depthAt(vec2 iuv){ return uHasD > .5 ? texture2D(uA0, sub(iuv, uD0)).r : .5; }

vec3 img(vec2 uv, out float d){
  vec2 iuv = cover(uv);
  float d0 = depthAt(iuv);
  vec2 iuv2 = iuv + uPar*(d0-.45)*uDepthK;
  d = depthAt(iuv2);
  iuv2 = iuv + uPar*(d-.45)*uDepthK;
  vec3 a = texture2D(uA0, sub(iuv2, uC0)).rgb;
  if(uMix > .001){ vec3 b = texture2D(uA1, sub(iuv2, uC0)).rgb; a = mix(a, b, uMix); }
  return a;
}

void main(){
  vec2 uv = vUv;
  float asp = uRes.x/uRes.y, depth;
  vec3 col;
  float blur = length(uDir) + uRad;
  if(blur > .0015){
    // camera motion blur: along a direction (whip) and/or out from a point (push)
    vec3 acc = vec3(0.); float dd; float wsum = 0.;
    for(int i=0;i<14;i++){
      float t = float(i)/13. - .5;
      float w = 1. - abs(t)*1.2;
      vec2 q = uv + uDir*t + (uv-uC)*uRad*t;
      acc += img(q, dd)*w; wsum += w;
    }
    col = acc/wsum; img(uv, depth);
  } else {
    col = img(uv, depth);
  }

  col *= uExp;

  if(uDusk > .001){
    float l = luma(col), ytop = 1.-uv.y;
    vec3 dk = col*vec3(.62,.62,.74) + vec3(1.,.6,.3)*smoothstep(.5,.95,l)*.22;
    dk = mix(dk, dk*vec3(1.08,.92,.8)+vec3(.12,.06,.02), exp(-pow((ytop-.22)/.12,2.))*.8);
    dk = mix(dk, vec3(.16,.19,.3)+col*.2, smoothstep(.2,.0,ytop)*.5);
    col = mix(col, dk, uDusk*.85);
  }

  // words set inside the scene: alpha = coverage, g = depth, b = tint (0 ivory, .33 ink)
  if(uTextOn > .001){
    vec2 tuv = vec2(uv.x, 1.-uv.y);
    vec4 tx = texture2D(uT, tuv);
    vec2 o = vec2(2.5)/uRes;
    float sh = (texture2D(uT, tuv+vec2(o.x,o.y*2.)).a + texture2D(uT, tuv+vec2(-o.x,o.y*3.)).a + texture2D(uT, tuv+vec2(0.,o.y*5.)).a + texture2D(uT, tuv+vec2(o.x*2.,o.y*4.)).a)*.25;
    float shd = max(texture2D(uT, tuv+vec2(0.,o.y*3.)).g, tx.g);
    float vis = smoothstep(depth-.012, depth+.012, tx.g);
    float svis = smoothstep(depth-.012, depth+.012, shd)*(1.-tx.a)*uTextOn;
    float ink = step(.2, tx.b);
    col = mix(col, mix(col*.7, mix(col, vec3(1.), .35), ink), sh*svis*.9);
    vec3 tint = mix(vec3(.965,.94,.9), vec3(.11,.095,.075), ink);
    col = mix(col, mix(tint, col, .05), tx.a*vis*uTextOn);
  }

  float v = smoothstep(1.3,.25,length((uv-.5)*vec2(asp*.9,1.)));
  col *= mix(.84, 1., v);
  col += (hash(uv*uRes + fract(uTime)*91.7)-.5)*.01;
  col = mix(vec3(.059,.055,.047), col, uFade);
  gl_FragColor = vec4(col, 1.);
}`;

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const pr = gl.createProgram();
    gl.attachShader(pr, mk(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['uA0', 'uA1', 'uT', 'uC0', 'uD0', 'uRes', 'uS', 'uF', 'uOff', 'uPar', 'uC', 'uDir', 'uZ', 'uMix', 'uHasD', 'uDepthK', 'uRad', 'uExp', 'uTime', 'uFade', 'uDusk', 'uTextOn'])
      this.u[n] = gl.getUniformLocation(pr, n);
    this.tex = [0, 1, 2].map(() => this._tex());
    gl.uniform1i(this.u.uA0, 0); gl.uniform1i(this.u.uA1, 1); gl.uniform1i(this.u.uT, 2);
    this.bound = [null, null, null];
    this.s = { layer: null, z: 1, f: [.5, .5], off: [0, 0], par: [0, 0], depthK: 0, c: [.5, .5], dir: [0, 0], rad: 0, exp: 1, fade: 0, dusk: 0, text: null, textOn: 0 };
    this.resize();
  }
  _tex() {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([15, 14, 12, 255]));
    return t;
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.6);
    this.W = innerWidth; this.H = this.canvas.clientHeight || innerHeight;
    let w = Math.round(this.W * dpr), h = Math.round(this.H * dpr);
    const k = Math.min(1, 2400 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    this.canvas.width = w; this.canvas.height = h; this.gl.viewport(0, 0, w, h);
  }
  upload(slot, src, rgba) {
    if (!src || this.bound[slot] === src && !rgba) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, this.tex[slot]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, slot !== 2);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, rgba ? gl.RGBA : gl.RGB, rgba ? gl.RGBA : gl.RGB, gl.UNSIGNED_BYTE, src); } catch (e) { return; }
    this.bound[slot] = src;
  }
  // image point (0..1, top-left) → screen px, matching cover(), offset and depth parallax
  project(nx, ny, d = 0.45) {
    const s = this.s, m = s.layer; if (!m) return null;
    const r = m.rect || [0, 0, 1, 1];
    const rs = this.W / this.H, rt = m.w / m.h;
    let sx, sy; if (rs > rt) { sx = 1; sy = rt / rs; } else { sx = rs / rt; sy = 1; }
    sx /= s.z; sy /= s.z;
    const tu = (nx - r[0]) / r[2] - s.off[0] - s.par[0] * (d - .45) * s.depthK;
    const tv = (ny - r[1]) / r[3] - s.off[1] - s.par[1] * (d - .45) * s.depthK;
    const x = (tu - (1 - sx) * s.f[0]) / sx, y = (tv - (1 - sy) * s.f[1]) / sy;
    return { x: x * this.W, y: y * this.H };
  }
  render(t) {
    const gl = this.gl, s = this.s, u = this.u, m = s.layer;
    let mix = 0;
    if (m) {
      const fr = m.frame();
      if (fr) {
        this.upload(0, fr.a);
        if (fr.b && fr.t > 0.001) { this.upload(1, fr.b); mix = fr.t; }
      }
      gl.uniform4fv(u.uC0, m.crect); gl.uniform4fv(u.uD0, m.drect || m.crect);
      gl.uniform2f(u.uS, m.w, m.h); gl.uniform1f(u.uHasD, m.hasDepth ? 1 : 0);
    }
    if (s.text && s.textOn > 0.001) { this.upload(2, s.text.canvas, true); }
    for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]); }
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uF, s.f[0], 1 - s.f[1]); gl.uniform2f(u.uOff, s.off[0], -s.off[1]);
    gl.uniform2f(u.uPar, s.par[0], -s.par[1]); gl.uniform2f(u.uC, s.c[0], 1 - s.c[1]);
    gl.uniform2f(u.uDir, s.dir[0], -s.dir[1]);
    gl.uniform1f(u.uZ, s.z); gl.uniform1f(u.uMix, mix); gl.uniform1f(u.uDepthK, m && m.hasDepth ? s.depthK : 0);
    gl.uniform1f(u.uRad, s.rad); gl.uniform1f(u.uExp, s.exp); gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uFade, s.fade); gl.uniform1f(u.uDusk, s.dusk); gl.uniform1f(u.uTextOn, s.textOn);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
