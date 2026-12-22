// v2 WebGL scene: packed colour+depth media, real depth parallax, depth-occluded typography,
// holographic edge scan, transitions, dusk grade, grain.

const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA, uB, uT;
uniform vec4 uCA, uDA, uCB, uDB;      // colour / depth sub-rects inside the packed textures (x,y,w,h, bottom-left origin)
uniform vec2 uRes, uSA, uSB, uPar, uC, uFA, uFB;
uniform float uZA, uZB, uP, uMode, uTime, uDim, uHolo, uScan, uScanOn, uFade, uDusk, uDepthK, uTextD, uTextOn, uVel, uLens, uLensR;
uniform vec2 uMouse;

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }

// cover-fit a screen uv into 0..1 image uv
vec2 cover(vec2 uv, vec2 ts, float z, vec2 f){
  float rs=uRes.x/uRes.y, rt=ts.x/ts.y;
  vec2 s = rs>rt ? vec2(1., rt/rs) : vec2(rs/rt, 1.);
  s/=z; return (1.-s)*f + uv*s;
}
vec2 sub(vec2 iuv, vec4 r){ return r.xy + clamp(iuv, .001, .999)*r.zw; }

// sample a layer with depth parallax; returns colour, writes depth
vec3 layer(sampler2D t, vec4 rc, vec4 rd, vec2 ts, float z, vec2 f, vec2 uv, out float d){
  vec2 iuv = cover(uv, ts, z, f);
  float d0 = texture2D(t, sub(iuv, rd)).r;
  vec2 off = uPar * (d0 - .45) * uDepthK;
  vec2 iuv2 = iuv + off;
  d = texture2D(t, sub(iuv2, rd)).r;
  iuv2 = iuv + uPar * (d - .45) * uDepthK;
  return texture2D(t, sub(iuv2, rc)).rgb;
}
vec3 A(vec2 uv, out float d){ return layer(uA, uCA, uDA, uSA, uZA, uFA, uv, d); }
vec3 B(vec2 uv, out float d){ return layer(uB, uCB, uDB, uSB, uZB, uFB, uv, d); }

float edgeA(vec2 uv){
  vec2 t=1.5/uRes; float d;
  float tl=luma(A(uv+vec2(-t.x,t.y),d)), tc=luma(A(uv+vec2(0.,t.y),d)), tr=luma(A(uv+vec2(t.x,t.y),d));
  float ml=luma(A(uv+vec2(-t.x,0.),d)), mr=luma(A(uv+vec2(t.x,0.),d));
  float bl=luma(A(uv+vec2(-t.x,-t.y),d)), bc=luma(A(uv+vec2(0.,-t.y),d)), br=luma(A(uv+vec2(t.x,-t.y),d));
  float gx=-tl-2.*ml-bl+tr+2.*mr+br, gy=-tl-2.*tc-tr+bl+2.*bc+br;
  return smoothstep(.10,.42,length(vec2(gx,gy)));
}

void main(){
  vec2 uv=vUv; float asp=uRes.x/uRes.y, p=uP; int mode=int(uMode+.5);
  // viewing lens: a soft magnifier that follows the cursor
  vec2 m = uMouse/uRes; vec2 dl = (uv-m)*vec2(asp,1.); float dd = length(dl); float R = uLensR/uRes.y;
  float inLens = 0.;
  if(uLens>.001 && dd < R){
    float t = dd/R; float k = mix(1./1.55, 1., pow(t,3.5));
    uv = m + (uv-m)*mix(1., k, uLens); inLens = uLens;
  }
  float dA, dB, depth;
  vec3 col;
  if(mode==0){ col=A(uv,dA); depth=dA; }
  else if(mode==1){
    float n=fbm(vec2(uv.x*1.6*asp, uv.y*2.6)+vec2(uTime*.05,-uTime*.08));
    float f=n*.55+uv.y*.55, t=p*1.35-.15, rev=smoothstep(f+.06,f-.1,t);
    vec3 a=A(uv,dA), b=B(uv,dB); col=mix(a,b,rev); depth=mix(dA,dB,rev);
    float glow=exp(-pow((t-f)/.09,2.));
    col=mix(col, vec3(.93,.94,.95), clamp(glow*.85+sin(p*3.14159)*.38,0.,1.));
  } else if(mode==2){
    vec2 d2=(uv-uC)*vec2(asp,1.); float d=length(d2); vec3 warm=vec3(1.,.95,.86);
    if(p<.5){ float k=smoothstep(0.,.5,p); float L=clamp(k*2.2-d*1.1*(1.-k),0.,1.);
      col=mix(A(uv,dA),warm,L)+warm*exp(-d*6.)*k*.8; depth=dA; }
    else { float k=smoothstep(.5,1.,p); float W=clamp((1.-k)*1.6-d*.35,0.,1.); col=mix(B(uv,dB),warm,W); depth=dB; }
  } else if(mode==3){
    float e=mix(-.3,1.3,p), d=uv.x+(uv.y-.5)*.22-e, band=1.-smoothstep(0.,.16,abs(d));
    vec2 off=vec2(-d*.35*band, d*.04*band);
    vec3 a=A(uv+off,dA), b=B(uv+off,dB); float m=smoothstep(.003,-.003,d);
    col=mix(a,b,m); depth=mix(dA,dB,m);
    col+=band*.05+exp(-pow(d/.0025,2.))*.55+exp(-pow((d+.05)/.002,2.))*.18;
  } else if(mode==4){
    vec2 d2=(uv-uC)*vec2(asp,1.); float d=length(d2), r=p*p*1.6*max(asp,1.), edge=d-r;
    float ring=exp(-pow(edge/.018,2.)); vec2 dir=normalize(d2+1e-5);
    vec3 a=A(uv,dA), b=B(uv-dir*ring*.012,dB); float m=smoothstep(-.006,.006,edge);
    col=mix(b,a,m); depth=mix(dB,dA,m); col+=ring*.1+exp(-pow(edge/.002,2.))*.25;
    col=mix(col,col*.55,smoothstep(0.,.5,edge)*p*.6);
  } else if(mode==6){
    float q=p*p*(3.-2.*p);
    vec3 a=A(uv,dA), b=B(uv,dB);
    col=mix(a,b,q); depth=mix(dA,dB,q);
  } else {
    float q=p*p*(3.-2.*p), e=1.-q;
    vec3 a=A(uv+vec2(q*.25,0.),dA), b=B(uv-vec2(e*.75,0.),dB);
    float m=smoothstep(e-.002,e+.002,uv.x);
    col=mix(a*(1.-q*.5),b,m); depth=mix(dA,dB,m);
    col*=mix(1., .82+.18*smoothstep(0.,.06,uv.x-e), m);
    col+=exp(-pow((uv.x-e)/.0018,2.))*.4*(1.-abs(q*2.-1.));
  }

  float ytop=1.-uv.y;
  // depth fog: far planes lift toward mist, gives air between layers
  col = mix(col, vec3(.86,.89,.92), (1.-smoothstep(.0,.35,depth))*.06);

  // holographic scan
  col = mix(col, col*.66*vec3(.88,.96,1.), uDim);
  if(uHolo>.001 || uScanOn>.001){
    float scanned=smoothstep(uScan+.012,uScan-.012,ytop);
    vec3 holo=vec3(.45,.9,1.);
    col += holo*edgeA(uv)*uHolo*scanned*.85;
    // depth contour lines: topographic bands of the real geometry
    float bands = abs(fract(depth*22.)-.5);
    col += holo*smoothstep(.06,.0,bands)*.22*uHolo*scanned;
    col += holo*(exp(-pow((ytop-uScan)/.0028,2.))*1.2 + exp(-pow((ytop-uScan)/.06,2.))*.18)*uScanOn;
  }

  // dusk grade: warm last light over the ridge, cool shadows, no purple cast
  if(uDusk>.001){
    float l=luma(col);
    vec3 dk=col*vec3(.62,.62,.74);
    dk+=vec3(1.,.6,.3)*smoothstep(.5,.95,l)*.22;
    dk=mix(dk, dk*vec3(1.08,.92,.8)+vec3(.12,.06,.02), exp(-pow((ytop-.22)/.12,2.))*.8);
    dk=mix(dk, vec3(.16,.19,.3)+col*.2, smoothstep(.2,.0,ytop)*.5);
    col=mix(col,dk,uDusk*.85);
  }

  // typography set inside the scene. alpha = coverage, g = depth, b = material
  if(uTextOn>.001){
    vec2 tuv = vec2(uv.x, 1.-uv.y);
    vec4 tx = texture2D(uT, tuv);
    float td = tx.g, tb = tx.b;
    vec2 o = vec2(2.5)/uRes;
    float vis = smoothstep(depth-.012, depth+.012, td);
    float sh = (texture2D(uT, tuv+vec2(o.x, o.y*2.)).a + texture2D(uT, tuv+vec2(-o.x, o.y*3.)).a + texture2D(uT, tuv+vec2(0., o.y*5.)).a + texture2D(uT, tuv+vec2(o.x*2., o.y*4.)).a)*.25;
    float shd = max(texture2D(uT, tuv+vec2(0., o.y*3.)).g, td);
    float svis = smoothstep(depth-.012, depth+.012, shd)*(1.-tx.a)*uTextOn;
    float a = tx.a*vis*uTextOn;
    vec3 tcol = vec3(.965,.94,.9);
    if(tb < .1){                      // ivory
      col = mix(col, col*.7, sh*svis*.9);
    } else if(tb < .27){              // engraved into stone
      float up = texture2D(uT, tuv-vec2(0.,o.y*1.6)).a, dn = texture2D(uT, tuv+vec2(0.,o.y*1.6)).a;
      float lf = texture2D(uT, tuv-vec2(o.x*1.6,0.)).a;
      tcol = col*.46 + vec3(.02,.015,.01);
      tcol -= clamp(tx.a-up,0.,1.)*.22;           // shadowed upper lip
      tcol += clamp(tx.a-dn,0.,1.)*vec3(.5,.46,.4) + clamp(tx.a-lf,0.,1.)*.12;  // lit lower lip
    } else if(tb < .4){               // ink with a light halo
      tcol = vec3(.11,.095,.075);
      col = mix(col, mix(col,vec3(1.),.35), sh*svis*.9);
    } else if(tb < .52){              // etched on glass
      vec2 bo = vec2(7.)/uRes; float d0;
      vec3 bl = (A(uv+bo,d0)+A(uv-bo,d0)+A(uv+vec2(bo.x,-bo.y),d0)+A(uv+vec2(-bo.x,bo.y),d0)+A(uv+vec2(bo.x*1.6,0.),d0)+A(uv-vec2(bo.x*1.6,0.),d0))/6.;
      float up = texture2D(uT, tuv-vec2(0.,o.y*1.4)).a;
      tcol = mix(bl*1.1, vec3(1.), .3) + clamp(tx.a-up,0.,1.)*.35;
      a *= .92;
    } else if(tb < .68){              // brass inlay with a moving highlight
      float brush = .5+.5*sin(uv.y*uRes.y*.9 + sin(uv.x*30.)*2.);
      vec3 dark = vec3(.42,.30,.13), light = vec3(.98,.86,.60);
      float spec = exp(-pow((uv.x + (uv.y-.5)*.55 - .5 - uPar.x*.22)/.07,2.));
      float up = texture2D(uT, tuv-vec2(0.,o.y*1.4)).a;
      tcol = mix(dark, light, .55 + .2*brush) + spec*.55 + clamp(tx.a-up,0.,1.)*.25;
      col = mix(col, col*.62, sh*svis);
    } else if(tb < .88){              // drifting mist passes through the letters
      float fog = fbm(vec2(uv.x*3.2*asp*.4, uv.y*5.) + vec2(uTime*.045, uTime*.01));
      a *= mix(.5, 1., smoothstep(.62, .32, fog));
      col = mix(col, col*.74, sh*svis*.8);
    } else { tcol = vec3(.56,.92,1.); }
    tcol = mix(tcol, col, .04);
    col = mix(col, tcol, a);
  }

  // lens rim
  if(inLens > .001 || uLens > .001){
    float rim = exp(-pow((dd-R)/(1.2/uRes.y),2.));
    float rim2 = exp(-pow((dd-R*1.035)/(.8/uRes.y),2.));
    col = mix(col, vec3(.93,.83,.62), rim*.85*uLens);
    col = mix(col, vec3(.97,.95,.9), rim2*.35*uLens);
    col *= 1. - smoothstep(R, R*1.18, dd)*(1.-smoothstep(R*1.18, R*1.6, dd))*.12*uLens;
    col += inLens*(1.-smoothstep(0.,R,dd))*.03;
  }

  float v=smoothstep(1.25,.25,length((uv-.5)*vec2(asp*.9,1.)));
  col*=mix(.8,1.,v);
  col+=(hash(uv*uRes+fract(uTime)*91.7)-.5)*.012;
  col=mix(vec3(.071,.067,.059),col,uFade);
  gl_FragColor=vec4(col,1.);
}`;

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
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
    for (const n of ['uA', 'uB', 'uT', 'uCA', 'uDA', 'uCB', 'uDB', 'uRes', 'uSA', 'uSB', 'uPar', 'uC', 'uZA', 'uZB', 'uP', 'uMode', 'uTime', 'uDim', 'uHolo', 'uScan', 'uScanOn', 'uFade', 'uDusk', 'uDepthK', 'uTextD', 'uTextOn', 'uVel', 'uFA', 'uFB', 'uLens', 'uLensR', 'uMouse'])
      this.u[n] = gl.getUniformLocation(pr, n);
    this.tex = [this._tex(), this._tex(), this._tex()];
    gl.uniform1i(this.u.uA, 0); gl.uniform1i(this.u.uB, 1); gl.uniform1i(this.u.uT, 2);
    this.bound = [null, null, null];
    this.s = { A: null, B: null, zA: 1.04, zB: 1.04, fA: [.5, .5], fB: [.5, .5], mode: 0, p: 0, c: [.5, .5], par: [0, 0], dim: 0, holo: 0, scan: 1, scanOn: 0, fade: 1, dusk: 0, depthK: 0.06, textD: 0.4, textOn: 0, vel: 0, lens: 0, lensR: 70, mouse: [0, 0] };
    this.resize();
  }
  _tex() {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([18, 17, 15, 255]));
    return t;
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    this.W = innerWidth; this.H = this.canvas.clientHeight || innerHeight;
    let w = Math.round(this.W * dpr), h = Math.round(this.H * dpr);
    const k = Math.min(1, 2560 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    this.canvas.width = w; this.canvas.height = h; this.gl.viewport(0, 0, w, h);
  }
  upload(slot, src, key, rgba) {
    const gl = this.gl;
    if (!src) return;
    const b = this.bound[slot];
    if (b && b.key === key && b.src === src) return;
    gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, this.tex[slot]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, slot !== 2);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, rgba ? gl.RGBA : gl.RGB, rgba ? gl.RGBA : gl.RGB, gl.UNSIGNED_BYTE, src); } catch (e) { return; }
    this.bound[slot] = { key, src };
  }
  // project a normalised image point (0..1 top-left) of layer A to screen px, using its depth for parallax
  project(nx, ny, d = 0.45, layer = 'A') {
    const s = this.s, m = layer === 'A' ? s.A : s.B; if (!m) return null;
    const rs = this.W / this.H, rt = m.w / m.h;
    let sx, sy; if (rs > rt) { sx = 1; sy = rt / rs; } else { sx = rs / rt; sy = 1; }
    const z = layer === 'A' ? s.zA : s.zB; sx /= z; sy /= z;
    const r = m.rect || [0, 0, 1, 1];
    const tu = (nx - r[0]) / r[2] - s.par[0] * (d - .45) * s.depthK;
    const tv = (ny - r[1]) / r[3] + s.par[1] * (d - .45) * s.depthK;
    const f = layer === 'A' ? s.fA : s.fB;
    const x = (tu - (1 - sx) * f[0]) / sx, y = (tv - (1 - sy) * f[1]) / sy;
    return { x: x * this.W, y: y * this.H, inside: x > .01 && x < .99 && y > .02 && y < .98 };
  }
  render(t) {
    const gl = this.gl, s = this.s, u = this.u;
    for (const [i, m] of [[0, s.A], [1, s.mode ? s.B : null]]) {
      if (!m) continue;
      this.upload(i, m.source(), m.version);
      const v = i === 0 ? ['uCA', 'uDA', 'uSA'] : ['uCB', 'uDB', 'uSB'];
      gl.uniform4fv(u[v[0]], m.crect); gl.uniform4fv(u[v[1]], m.drect); gl.uniform2f(u[v[2]], m.w, m.h);
    }
    if (s.text) this.upload(2, s.text.canvas, s.text.version, true);
    for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]); }
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uFA, s.fA[0], 1 - s.fA[1]); gl.uniform2f(u.uFB, s.fB[0], 1 - s.fB[1]);
    gl.uniform2f(u.uPar, s.par[0], s.par[1]); gl.uniform2f(u.uC, s.c[0], 1 - s.c[1]);
    gl.uniform1f(u.uZA, s.zA); gl.uniform1f(u.uZB, s.zB); gl.uniform1f(u.uP, s.p); gl.uniform1f(u.uMode, s.mode);
    gl.uniform1f(u.uTime, t); gl.uniform1f(u.uDim, s.dim); gl.uniform1f(u.uHolo, s.holo); gl.uniform1f(u.uScan, s.scan);
    gl.uniform1f(u.uScanOn, s.scanOn); gl.uniform1f(u.uFade, s.fade); gl.uniform1f(u.uDusk, s.dusk);
    gl.uniform1f(u.uDepthK, s.depthK); gl.uniform1f(u.uTextD, s.textD); gl.uniform1f(u.uTextOn, s.textOn); gl.uniform1f(u.uVel, s.vel);
    const k = this.canvas.width / this.W;
    gl.uniform1f(u.uLens, s.lens); gl.uniform1f(u.uLensR, s.lensR * k); gl.uniform2f(u.uMouse, s.mouse[0] * k, (this.H - s.mouse[1]) * k);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

// A packed still: colour on top (W x H), depth below at half size (left half).
export class PackedStill {
  constructor(url, w = 1920, h = 1080) {
    this.url = url; this.w = w; this.h = h; this.version = 1; this.rect = [0, 0, 1, 1];
    const H = h * 1.5; // texture height
    // bottom-left origin rects (texture is flipped on upload)
    this.crect = [0, (H - h) / H, 1, h / H];
    this.drect = [0, 0, 0.5, (h / 2) / H];
  }
  load() { return new Promise((res, rej) => { const i = new Image(); i.onload = () => { this.img = i; this.version++; res(this); }; i.onerror = rej; i.src = this.url; }); }
  source() { return this.img || null; }
}
