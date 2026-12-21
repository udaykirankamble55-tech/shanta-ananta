// WebGL stage: draws two media layers (A, B) with cinematic transitions,
// a holographic edge-scan pass, grading, vignette and grain.

const VERT = `
attribute vec2 p;
varying vec2 vUv;
void main(){ vUv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA, uB;
uniform vec2 uRes, uSA, uSB, uFA, uFB, uC, uPar;
uniform float uZA, uZB, uP, uTime, uDim, uHolo, uScan, uScanOn, uFade, uMode, uWarm, uDusk;

float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }

vec2 cover(vec2 uv, vec2 ts, float z, vec2 f){
  float rs = uRes.x/uRes.y, rt = ts.x/ts.y;
  vec2 s = rs > rt ? vec2(1., rt/rs) : vec2(rs/rt, 1.);
  s /= z;
  vec2 o = (1.-s)*clamp(f + uPar*vec2(1.,-1.), 0., 1.);
  return o + uv*s;
}
vec3 texA(vec2 uv){ return texture2D(uA, cover(uv,uSA,uZA,uFA)).rgb; }
vec3 texB(vec2 uv){ return texture2D(uB, cover(uv,uSB,uZB,uFB)).rgb; }
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }

float edgeA(vec2 uv){
  vec2 t = 1.4/uRes;
  float tl=luma(texA(uv+vec2(-t.x, t.y))), tc=luma(texA(uv+vec2(0., t.y))), tr=luma(texA(uv+vec2(t.x, t.y)));
  float ml=luma(texA(uv+vec2(-t.x,0.))),                                    mr=luma(texA(uv+vec2(t.x,0.)));
  float bl=luma(texA(uv+vec2(-t.x,-t.y))), bc=luma(texA(uv+vec2(0.,-t.y))), br=luma(texA(uv+vec2(t.x,-t.y)));
  float gx = -tl-2.*ml-bl+tr+2.*mr+br;
  float gy = -tl-2.*tc-tr+bl+2.*bc+br;
  return smoothstep(.10,.42,length(vec2(gx,gy)));
}

void main(){
  vec2 uv = vUv;
  float asp = uRes.x/uRes.y;
  vec3 col;
  float p = uP;
  int mode = int(uMode+.5);

  if(mode==0){
    col = texA(uv);
  } else if(mode==1){
    // MIST: fog rolls up from below, the next scene condenses out of it
    float n = fbm(vec2(uv.x*3.2*asp*.5, uv.y*2.6) + vec2(uTime*.05, -uTime*.08));
    float f = n*.55 + (uv.y)*.55;
    float t = p*1.35 - .15;
    float rev = smoothstep(f+.06, f-.10, t);
    vec3 a = texA(uv), b = texB(uv);
    col = mix(a, b, rev);
    float glow = exp(-pow((t-f)/.09, 2.));
    vec3 mist = vec3(.93,.94,.95);
    col = mix(col, mist, clamp(glow*.85 + sin(p*3.14159)*.38, 0., 1.));
  } else if(mode==2){
    // BLOOM: light pours through a point (the door), white-gold, then resolves into B
    vec2 d2 = (uv-uC)*vec2(asp,1.);
    float d = length(d2);
    vec3 warm = vec3(1.,.95,.86);
    if(p < .5){
      float k = smoothstep(0.,.5,p);
      float L = clamp(k*2.2 - d*1.1*(1.-k), 0., 1.);
      vec3 a = texA(uv);
      col = mix(a, warm, L);
      col += warm*exp(-d*6.)*k*.8;
    } else {
      float k = smoothstep(.5,1.,p);
      vec3 b = texB(uv);
      float W = clamp((1.-k)*1.6 - d*.35, 0., 1.);
      col = mix(b, warm, W);
    }
  } else if(mode==3){
    // GLASS: a slanted pane of glass slides across, refracting both scenes
    float e = mix(-.3, 1.3, p);
    float d = uv.x + (uv.y-.5)*.22 - e;
    float band = 1.-smoothstep(0., .16, abs(d));
    vec2 off = vec2(-d*.35*band, d*.04*band);
    vec3 a = texA(uv+off), b = texB(uv+off);
    float m = smoothstep(.003, -.003, d);
    col = mix(a, b, m);
    // chromatic fringe inside the pane
    col.r = mix(col.r, mix(texA(uv+off*1.25).r, texB(uv+off*1.25).r, m), band);
    col.b = mix(col.b, mix(texA(uv+off*.75).b, texB(uv+off*.75).b, m), band);
    col += band*.05 + exp(-pow(d/.0025,2.))*.55 + exp(-pow((d+.05)/.002,2.))*.18;
  } else if(mode==4){
    // IRIS: a soft circular aperture opens from a point
    vec2 d2 = (uv-uC)*vec2(asp,1.);
    float d = length(d2);
    float r = p*p*1.6*max(asp,1.);
    float edge = d - r;
    float ring = exp(-pow(edge/.018,2.));
    vec2 dir = normalize(d2+1e-5);
    vec3 a = texA(uv), b = texB(uv - dir*ring*.012);
    col = mix(b, a, smoothstep(-.006, .006, edge));
    col += ring*.1 + exp(-pow(edge/.002,2.))*.25;
    col = mix(col, col*.55, (1.-smoothstep(-.02,.0,edge))*0. + smoothstep(0.,.5,edge)*p*.6);
  } else {
    // PUSH: lateral parallax slide, A drifts left & darkens, B enters from the right
    float q = p*p*(3.-2.*p);
    float edgeX = 1.-q;
    vec3 a = texA(uv + vec2(q*.28, 0.));
    vec3 b = texB(uv - vec2((1.-q)*.18, 0.));
    float m = smoothstep(edgeX+.002, edgeX-.002, 1.-uv.x);
    col = mix(a*(1.-q*.55), b, 1.-m);
    float sh = smoothstep(.0,.08, uv.x-(1.-q)) ;
    col *= mix(1., .6+.4*sh, step(1.-q, uv.x)*q);
    col += exp(-pow((uv.x-(1.-q))/.002,2.))*.35*(1.-abs(q*2.-1.));
  }

  // explore dim + holographic edge scan
  float ytop = 1.-uv.y;
  if(uHolo > 0.001 || uScanOn > .001){
    col = mix(col, col*.68*vec3(.88,.96,1.), uDim);
    float scanned = smoothstep(uScan+.012, uScan-.012, ytop);
    float e = edgeA(uv);
    vec3 holo = vec3(.45,.9,1.);
    col += holo*e*uHolo*scanned*.85;
    float gl = (step(.985, fract(uv.x*uRes.x/48.)) + step(.985, fract(ytop*uRes.y/48.)))*.06;
    col += holo*gl*uHolo*scanned;
    float line = exp(-pow((ytop-uScan)/.0028,2.));
    float wide = exp(-pow((ytop-uScan)/.06,2.));
    col += holo*(line*1.2 + wide*.18)*uScanOn;
  } else {
    col = mix(col, col*.68, uDim);
  }

  // dusk grade: the day ends over the ridge (blue hour)
  if(uDusk > .001){
    float l = luma(col);
    vec3 cool = col*vec3(.40,.50,.74) + vec3(.01,.015,.04);
    vec3 warmHi = vec3(1.,.62,.34)*smoothstep(.45,.95,l)*.35;
    vec3 dk = cool + warmHi;
    float horizon = exp(-pow((ytop-.2)/.09,2.));
    float skyTop = smoothstep(.22,.0,ytop);
    dk = mix(dk, dk + vec3(.55,.28,.12)*.55, horizon);
    dk = mix(dk, vec3(.10,.13,.26) + col*.15, skyTop*.6);
    col = mix(col, dk, uDusk);
  }
  // grade
  col = mix(vec3(luma(col)), col, 1.04);
  col = pow(col, vec3(.98));
  col *= vec3(1.+uWarm*.04, 1., 1.-uWarm*.05);
  float v = smoothstep(1.25, .25, length((uv-.5)*vec2(asp*.9,1.)));
  col *= mix(.78, 1., v);
  col += (hash(uv*uRes + fract(uTime)*91.7)-.5)*.035;
  col = mix(vec3(.071,.067,.059), col, uFade);
  gl_FragColor = vec4(col, 1.);
}`;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    const prog = this._program(VERT, FRAG);
    this.prog = prog;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    ['uA', 'uB', 'uRes', 'uSA', 'uSB', 'uFA', 'uFB', 'uC', 'uPar', 'uZA', 'uZB', 'uP', 'uTime', 'uDim', 'uHolo', 'uScan', 'uScanOn', 'uFade', 'uMode', 'uWarm', 'uDusk']
      .forEach(n => (this.u[n] = gl.getUniformLocation(prog, n)));
    this.tex = [this._tex(), this._tex()];
    this.bound = [null, null];      // {media, version}
    gl.uniform1i(this.u.uA, 0);
    gl.uniform1i(this.u.uB, 1);
    this.state = {
      A: null, B: null, zA: 1.06, zB: 1.06, fA: [.5, .5], fB: [.5, .5],
      mode: 0, p: 0, c: [.5, .5], dim: 0, holo: 0, scan: 0, scanOn: 0, fade: 0, warm: 0, dusk: 0, par: [0, 0],
    };
    this.resize();
  }

  _program(vs, fs) {
    const gl = this.gl;
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  _tex() {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([18, 17, 15, 255]));
    return t;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.round(innerWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr || innerHeight * dpr);
    const cap = 2560 / Math.max(w, h);
    const k = cap < 1 ? cap : 1;
    this.canvas.width = Math.round(w * k);
    this.canvas.height = Math.round(h * k);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.W = this.canvas.clientWidth || innerWidth;
    this.H = this.canvas.clientHeight || innerHeight;
  }

  _upload(slot, media) {
    const gl = this.gl;
    const src = media && media.source();
    if (!src) return;
    const b = this.bound[slot];
    if (b && b.media === media && b.version === media.version && b.el === src) return;
    gl.activeTexture(slot ? gl.TEXTURE1 : gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex[slot]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); } catch (e) { return; }
    this.bound[slot] = { media, version: media.version, el: src };
  }

  // Map a point given in normalised full-frame coords (0..1, top-left origin)
  // to screen pixels for layer 'A' or 'B'.
  project(nx, ny, layer = 'A') {
    const s = this.state;
    const media = layer === 'A' ? s.A : s.B;
    if (!media) return null;
    const rect = media.rect; // [x, y, w, h] of the full frame this texture holds
    const tu = (nx - rect[0]) / rect[2];
    const tv = (ny - rect[1]) / rect[3];
    const rs = this.W / this.H, rt = media.w / media.h;
    let sx, sy;
    if (rs > rt) { sx = 1; sy = rt / rs; } else { sx = rs / rt; sy = 1; }
    const z = layer === 'A' ? s.zA : s.zB;
    sx /= z; sy /= z;
    const f = layer === 'A' ? s.fA : s.fB;
    const fx = Math.min(1, Math.max(0, f[0] + s.par[0]));
    const fyTop = Math.min(1, Math.max(0, f[1] + s.par[1]));
    const ox = (1 - sx) * fx, oy = (1 - sy) * fyTop;
    const x = (tu - ox) / sx, y = (tv - oy) / sy;
    return { x: x * this.W, y: y * this.H, inside: tu >= 0 && tu <= 1 && x > 0.02 && x < 0.98 && y > 0.04 && y < 0.96 };
  }

  render(time) {
    const gl = this.gl, s = this.state, u = this.u;
    this._upload(0, s.A);
    if (s.mode !== 0) this._upload(1, s.B);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex[0]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex[1]);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uSA, s.A ? s.A.w : 16, s.A ? s.A.h : 9);
    gl.uniform2f(u.uSB, s.B ? s.B.w : 16, s.B ? s.B.h : 9);
    gl.uniform2f(u.uFA, s.fA[0], 1 - s.fA[1]);
    gl.uniform2f(u.uFB, s.fB[0], 1 - s.fB[1]);
    gl.uniform2f(u.uC, s.c[0], 1 - s.c[1]);
    gl.uniform2f(u.uPar, s.par[0], s.par[1]);
    gl.uniform1f(u.uZA, s.zA); gl.uniform1f(u.uZB, s.zB);
    gl.uniform1f(u.uP, s.p); gl.uniform1f(u.uMode, s.mode);
    gl.uniform1f(u.uTime, time); gl.uniform1f(u.uDim, s.dim); gl.uniform1f(u.uHolo, s.holo);
    gl.uniform1f(u.uScan, s.scan); gl.uniform1f(u.uScanOn, s.scanOn); gl.uniform1f(u.uFade, s.fade); gl.uniform1f(u.uWarm, s.warm); gl.uniform1f(u.uDusk, s.dusk);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
