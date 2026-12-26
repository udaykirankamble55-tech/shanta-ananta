// Shanta Ananta · Diorama engine (No Template Studio)
// One fixed canvas. Every [data-scene] element on the page becomes a window onto a photo
// that has depth: the photo is displaced by its own depth map, regraded by the hour of the day,
// and can hold a headline that sits *behind* the architecture (occluded by depth).

const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uC, uD, uC2, uD2, uT;
uniform vec2 uRes, uSize, uSize2, uFocus, uFocus2, uPar, uMouse;
uniform float uFg, uZoom, uZoom2, uMix, uK, uDay, uTextOn, uTextT, uTextY, uMist, uTime, uSweep, uStars, uAlpha, uBlur, uArch, uLine, uDpr, uLift, uTilt, uYaw, uReveal, uTN, uExt, uPivot;

float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
vec2 cover(vec2 uv, vec2 size, float zoom, vec2 focus){
  float rs = uRes.x/uRes.y, rt = size.x/size.y;
  vec2 s = rs > rt ? vec2(1., rt/rs) : vec2(rs/rt, 1.);
  s /= zoom; return (1.-s)*focus + uv*s;
}
vec3 look(sampler2D C, sampler2D D, vec2 uv, vec2 size, float zoom, vec2 focus, out float d){
  vec2 iuv = cover(uv, size, zoom, focus);
  float d0 = texture2D(D, iuv).r;
  vec2 q = iuv + uPar*(d0-.5)*uK;
  d = texture2D(D, q).r;
  q = iuv + uPar*(d-.5)*uK;
  q = clamp(q, .001, .999);
  vec3 c = texture2D(C, q).rgb;
  vec2 px = 1./size;
  vec3 n = (texture2D(C,q+vec2(px.x,0.)).rgb + texture2D(C,q-vec2(px.x,0.)).rgb + texture2D(C,q+vec2(0.,px.y)).rgb + texture2D(C,q-vec2(0.,px.y)).rgb)*.25;
  return clamp(c + (c-n)*.35, 0., 1.);
}
vec3 grade(vec3 c, float day, float d){
  float l = dot(c, vec3(.299,.587,.114));
  // dawn: cool, soft, lifted
  vec3 dawn = mix(vec3(l), c, .82) * vec3(.97,1.,1.05) + vec3(.025,.03,.045);
  // noon: true
  vec3 noon = c;
  // golden hour: warm, rich
  vec3 gold = pow(c, vec3(1.05)) * vec3(1.1,.99,.82); gold = mix(vec3(dot(gold,vec3(.299,.587,.114))), gold, 1.12);
  // night: blue, deep, near things keep a little warm light
  vec3 night = pow(c, vec3(1.35)) * vec3(.32,.4,.62) + vec3(.012,.016,.03);
  night += pow(max(l-.62,0.)/.38, 2.) * vec3(.9,.62,.32) * .55 * smoothstep(.25,.6,d);
  if(day < .33) return mix(dawn, noon, day/.33);
  if(day < .66) return mix(noon, gold, (day-.33)/.33);
  return mix(gold, night, (day-.66)/.34);
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x/uRes.y;
  float d, d2;
  vec3 col = look(uC, uD, uv, uSize, uZoom, uFocus, d);
  if(uBlur > .001){
    vec3 acc = col; float w = 1.; vec2 dir = uv - .5; float j = hash(uv*uRes + uTime);
    for(int i=1;i<8;i++){ float t = (float(i)-j)/7.; float dd; acc += look(uC,uD,uv - dir*uBlur*t*.25,uSize,uZoom,uFocus,dd)*(1.-t*.5); w += 1.-t*.5; }
    col = acc/w;
  }
  if(uMix > .001){ vec3 c2 = look(uC2, uD2, uv, uSize2, uZoom2, uFocus2, d2); col = mix(col, c2, uMix); d = mix(d, d2, uMix); }
  col = grade(col, uDay, d);
  // a slow shaft of sunlight across near surfaces
  if(uSweep > -1.){ float band = exp(-pow((uv.x*.8 + (1.-uv.y)*.6 - uSweep)*3.2, 2.)); col += vec3(1.,.78,.5) * band * .22 * smoothstep(.15,.6,d); }
  // stars in the far sky
  if(uStars > .001){ vec2 g = floor(uv*uRes/uDpr/3.); float h = hash(g); float s = step(.9965, h) * (.55 + .45*sin(uTime*2. + h*40.)); col += vec3(s) * uStars * (1.-smoothstep(.02,.12,d)) * smoothstep(.35,.75,uv.y); }
  // headline living in the scene: a gently leaning plane that ripples like a breath of air,
  // lit by the scene's own light (bevel from the glyph edges), a thin real thickness, a soft shadow,
  // graded with the hour, and hidden wherever the architecture is nearer than uTextT. Mist flows over it after.
  if(uTextOn > .001){
    vec2 s0 = vec2(uv.x, 1.-uv.y + uTextY);
    s0 += vec2(-uPar.x, uPar.y) * (uTextT - .5) * uK;
    float f = 1.7, c = cos(uTilt), sn = sin(uTilt), v = s0.y - uPivot, den = c*f - v*sn;
    if(den > .02){
      float w = v*f/den, z = w*sn;
      float x = (s0.x-.5)*(f+z)/f;
      float cy = cos(uYaw), sy = sin(uYaw);
      x = x*f/max(cy*f - x*sy*2., .05);
      vec2 st = vec2(.5 + x, uPivot + w);
      st.y += sin(st.x*7. + uTime*.9)*.0016 + sin(st.x*13. - uTime*1.3)*.0007;

      float behind = smoothstep(uTextT + .035, uTextT - .035, d) * uTextOn;
      float rv = uReveal*(uTN + 4.);
      #define TA(p) (texture2D(uT, p).a * smoothstep(0., 1.8, rv - texture2D(uT, p).r*21.25))
      float front = TA(st);
      // thin thickness behind the face
      vec2 e = vec2(-sy*.0016 - .0004, .0013 + sn*.001);
      float edge = 0.;
      for(int i=1;i<6;i++){ edge = max(edge, TA(st + e*float(i)) * (1. - float(i)/7.)); }
      // bevel lighting from the glyph's own edges
      vec2 px = vec2(.0016, .0024);
      vec2 n = vec2(TA(st - vec2(px.x,0.)) - TA(st + vec2(px.x,0.)), TA(st - vec2(0.,px.y)) - TA(st + vec2(0.,px.y)));
      float lit = dot(n, normalize(vec2(-.7, .55)));
      // soft shadow drifting onto the mist below
      float sh = (TA(st - vec2(.004, .018)) + TA(st - vec2(-.003, .026)) + TA(st - vec2(0., .034))) / 3.;
      col *= 1. - sh * .22 * behind * (1. - front);
      vec3 rim = grade(vec3(.58,.55,.5), uDay, .6);
      col = mix(col, rim, edge * (1. - front) * behind * .9);
      vec3 face = grade(vec3(.97,.955,.93), uDay, .6);
      face += vec3(1., .86, .66) * max(lit, 0.) * .55 - vec3(.16,.16,.18) * max(-lit, 0.);
      face *= .94 + .06 * sin(st.x*3. + uTime*.4);
      col = mix(col, face, front * behind);
    }
  }
  // mist rolling through the valley, parted by the cursor
  float ma = 0.;
  if(uMist > .001){
    vec2 mp = vec2(uv.x*asp, uv.y)*2.2 + vec2(uTime*.035, uTime*.012);
    float m = fbm(mp + fbm(mp*1.7 - uTime*.02)*.8);
    float hole = smoothstep(.06, .34, distance(vec2(uv.x*asp, uv.y), vec2(uMouse.x*asp, uMouse.y)));
    ma = clamp((smoothstep(.2, .8, m)*.75 + .5*uMist*uMist) * uMist * (1.12 - d*.5) * mix(1., hole, .85), 0., 1.);
  }
  vec3 mc = vec3(.93,.92,.9);
  // foreground pass: only what is nearer than the headline, plus the mist that drifts in front of it
  if(uFg > .5){
    float near = smoothstep(uTextT - .03, uTextT + .03, d) * uAlpha;
    float fm = ma * .55 * uAlpha;
    col += (hash(uv*uRes + fract(uTime)*91.) - .5) * .035;
    gl_FragColor = vec4(col*near*(1.-fm) + mc*fm, near + fm*(1.-near));
    return;
  }
  col = mix(col, mc, ma*.6);
  col += uLift;
  // arched window: rounded top, hairline brass edge
  float alpha = uAlpha;
  if(uArch > .5){
    vec2 a = vec2((uv.x-.5)*asp, uv.y);
    float r = .5*asp; float top = 1. - r;
    float inside = a.y < top ? step(abs(a.x), r) : step(length(vec2(a.x, a.y - top)), r);
    float px = 1.5*uDpr/uRes.y;
    float edgeD = a.y < top ? r - abs(a.x) : r - length(vec2(a.x, a.y - top));
    float edge = smoothstep(px*2., px*.5, abs(edgeD - px*3.)) * uLine;
    alpha *= smoothstep(0., px*1.5, edgeD);
    col = mix(col, vec3(.78,.66,.46), edge);
  }
  // film grain
  col += (hash(uv*uRes + fract(uTime)*91.) - .5) * .035;
  gl_FragColor = vec4(col*alpha, alpha);
}`;

// letters: one quad per glyph, sampled from an atlas drawn once; hidden where the scene is nearer than uT (for letters behind it)
const LVERT = `attribute vec2 p; uniform vec4 uBox; uniform vec4 uGlyph; uniform float uSx; varying vec2 vG; varying vec2 vS;
void main(){ vec2 q = p*.5+.5; vec2 c = uBox.xy + uBox.zw*.5; vec2 s = uBox.xy + (q - .5)*vec2(uBox.z*uSx, uBox.w) + uBox.zw*.5 - (uBox.xy + uBox.zw*.5) + c;
  vS = s; vG = vec2(uGlyph.x + q.x*uGlyph.z, uGlyph.y + (1.-q.y)*uGlyph.w); gl_Position = vec4(s*2.-1., 0., 1.); }`;
const LFRAG = `precision highp float; varying vec2 vG; varying vec2 vS;
uniform sampler2D uA, uD; uniform vec2 uRes, uSize, uFocus, uPar; uniform float uZoom, uK, uT, uBack, uAl, uShadow, uDay, uTop;
vec2 cover(vec2 uv){ float rs=uRes.x/uRes.y, rt=uSize.x/uSize.y; vec2 s = rs>rt ? vec2(1., rt/rs) : vec2(rs/rt, 1.); s/=uZoom; return (1.-s)*uFocus + uv*s; }
void main(){
  float a;
  if(uShadow > .5){ vec2 px = vec2(.0012,.0016); a = 0.; for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++) a += texture2D(uA, vG + vec2(float(i),float(j))*px*2.).a; a /= 25.; }
  else a = texture2D(uA, vG).a;
  if(uBack > .5){ vec2 iuv = cover(vS); float d0 = texture2D(uD, iuv).r; float d = texture2D(uD, clamp(iuv + uPar*(d0-.5)*uK, .001, .999)).r; a *= smoothstep(uT + .03, uT - .03, d); }
  a *= uAl;
  if(uShadow > .5){ gl_FragColor = vec4(0.,0.,0.,a*.32); return; }
  float gy = clamp((vS.y - uTop), 0., 1.);
  vec3 face = mix(vec3(1.,.985,.96), vec3(.86,.9,1.), smoothstep(.7, 1., uDay)*.55);
  face *= mix(.93, 1.02, smoothstep(0., .9, fract(vG.y*0.)));
  gl_FragColor = vec4(face*a, a);
}`;

export class Diorama {
  constructor(canvas, opt = {}) {
    this.canvas = canvas; this.fg = !!opt.fg;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) throw new Error('no webgl');
    this.gl = gl; this.views = []; this.tex = new Map(); this.time = 0;
    this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
    this.pr = pr; this.u = {};
    const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(pr, i); this.u[a.name] = gl.getUniformLocation(pr, a.name); }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); this.loc = loc; gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST);
    [['uC', 0], ['uD', 1], ['uC2', 2], ['uD2', 3], ['uT', 4]].forEach(([k, i]) => gl.uniform1i(this.u[k], i));
    this.blank = this.makeTex(null);
    const lp = gl.createProgram(); gl.attachShader(lp, sh(gl.VERTEX_SHADER, LVERT)); gl.attachShader(lp, sh(gl.FRAGMENT_SHADER, LFRAG)); gl.linkProgram(lp);
    this.lp = lp; this.lu = {}; const ln = gl.getProgramParameter(lp, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < ln; i++) { const a = gl.getActiveUniform(lp, i); this.lu[a.name] = gl.getUniformLocation(lp, a.name); }
    this.lpLoc = gl.getAttribLocation(lp, 'p'); gl.useProgram(lp); gl.uniform1i(this.lu.uA, 5); gl.uniform1i(this.lu.uD, 6); gl.useProgram(pr);
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { this.dpr = Math.min(devicePixelRatio || 1, 1.5); this.canvas.width = innerWidth * this.dpr; this.canvas.height = innerHeight * this.dpr; this.views.forEach(v => v.text && v.buildText()); }
  makeTex(src, lin = true) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  scene(name) {
    if (this.tex.has(name)) return this.tex.get(name);
    const rec = { ready: false, size: [1920, 1080] };
    this.tex.set(name, rec);
    rec.promise = Promise.all([`/m/${name}.webp`, `/m/${name}-d.webp`].map(s => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = s; })))
      .then(([c, d]) => { rec.c = this.makeTex(c); rec.d = this.makeTex(d); rec.size = [c.naturalWidth, c.naturalHeight]; rec.ready = true; return rec; });
    return rec;
  }
  add(el, opts = {}) {
    const v = new View(this, el, opts); this.views.push(v); return v;
  }
  render(dt) {
    const gl = this.gl; this.time += dt;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.scissor(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const v of this.views) v.draw();
  }
}

class View {
  constructor(eng, el, o) {
    this.e = eng; this.el = el;
    this.s = { scene: o.scene, scene2: o.scene2 || null, zoom: 1.06, zoom2: 1, focus: o.focus || [.5, .5], focus2: o.focus2 || [.5, .5], mix: 0, k: o.k ?? .05, day: o.day ?? .33,
      par: [0, 0], mist: 0, sweep: -9, stars: 0, alpha: 1, blur: 0, arch: o.arch ? 1 : 0, line: 1, textOn: 0, textT: o.textT ?? .3, textY: 0, lift: 0, tilt: 1.3, yaw: 0, reveal: 0, ext: 1 };
    this.a = eng.scene(o.scene); if (o.scene2) this.b = eng.scene(o.scene2);
    this.text = o.text || null; this.tt = null;
    if (this.text) { this.buildText(); document.fonts && document.fonts.ready.then(() => this.buildText()); }
  }
  set(p) { Object.assign(this.s, p); if (p.scene2 && (!this.b || this.s.scene2 !== this.bName)) { this.b = this.e.scene(p.scene2); this.bName = p.scene2; } }
  // draw every headline group into one atlas, once; each glyph keeps its home box in view space
  buildText() {
    const r = this.el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), W = Math.max(2, Math.round(r.width * dpr)), H = Math.max(2, Math.round(r.height * dpr));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const mob = innerWidth < 760, groups = Array.isArray(this.text) ? this.text : [this.text];
    this.glyphs = []; let rowY = 0;
    groups.forEach((t, gi) => {
      const size = Math.round((mob ? t.mSize || t.size : t.size) * Math.min(r.width, 1800) * dpr);
      if ('fontStretch' in g) g.fontStretch = t.stretch || 'normal';
      g.font = `${t.weight || 700} ${size}px ${t.family}`; if ('letterSpacing' in g) g.letterSpacing = '0px';
      g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
      const lines = (mob && t.mLines) || t.lines, lh = size * (t.lh || .95), y0 = (mob ? t.mY ?? t.y : t.y) * H;
      const asc = size * .98, desc = size * .26; let n = 0;
      lines.forEach((ln, li) => {
        const tw = [...ln].reduce((s, ch) => s + g.measureText(ch).width + (t.track || 0) * size, 0) - (t.track || 0) * size;
        let x = W / 2 - tw / 2; const by = y0 + li * lh;
        for (const ch of ln) {
          const w = g.measureText(ch).width;
          if (ch !== ' ') {
            // atlas cell: drawn in a strip below the visible area would waste space, so glyphs are drawn at their home spot
            g.fillText(ch, x, by);
            const pad = size * .06;
            this.glyphs.push({ ch, g: gi, i: n++, line: li, home: [(x - pad) / W, (H - by - desc) / H, (w + pad * 2) / W, (asc + desc) / H], uv: [(x - pad) / W, (by - asc) / H, (w + pad * 2) / W, (asc + desc) / H] });
          }
          x += w + (t.track || 0) * size;
        }
      });
      groups[gi].n = n;
    });
    this.groups = groups;
    const gl = this.e.gl; if (this.tt) gl.deleteTexture(this.tt);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.tt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tt);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.onText) this.onText(this);
  }
  // per frame: poses[k] = { dx, dy, sc, sx, a, back } for glyph k (view uv units)
  pose(fn) { this.poser = fn; }
  drawLetters(w, h) {
    if (!this.glyphs || !this.poser || !this.tt) return;
    const e = this.e, gl = e.gl, u = e.lu, s = this.s;
    const src = (this.b && this.b.ready && s.mix > .5) ? this.b : this.a;
    const zoom = src === this.a ? s.zoom : s.zoom2, focus = src === this.a ? s.focus : s.focus2;
    gl.useProgram(e.lp);
    gl.vertexAttribPointer(e.lpLoc, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tt);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, src.d);
    gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uSize, ...src.size); gl.uniform2f(u.uFocus, ...focus); gl.uniform2f(u.uPar, ...s.par);
    gl.uniform1f(u.uZoom, zoom); gl.uniform1f(u.uK, s.k); gl.uniform1f(u.uT, s.textT); gl.uniform1f(u.uDay, s.day);
    const items = [];
    this.glyphs.forEach((gph, k) => { const r = this.poser(gph, this.groups[gph.g].n, k); (Array.isArray(r) ? r : [r]).forEach(p => p && items.push({ p, k })); });
    // draw back-to-front: letters behind the scene first, then those in front
    items.sort((a, b) => (a.p.z || 0) - (b.p.z || 0));
    for (const pass of [1, 0]) {
      gl.uniform1f(u.uShadow, pass);
      for (const { p, k } of items) {
        if ((p.a ?? 1) <= .003) continue;
        const gph = this.glyphs[k], hb = gph.home, sc = p.sc ?? 1;
        const bw = hb[2] * sc, bh = hb[3] * sc, cx = hb[0] + hb[2] / 2 + (p.dx || 0) + (p.x ?? 0), cy = hb[1] + hb[3] / 2 + (p.dy || 0) + (p.y ?? 0);
        const off = pass ? [.003 * sc, -.012 * sc] : [0, 0];
        gl.uniform4f(u.uBox, cx - bw / 2 + off[0], cy - bh / 2 + off[1], bw, bh);
        gl.uniform4f(u.uGlyph, ...gph.uv); gl.uniform1f(u.uSx, p.sx ?? 1);
        gl.uniform1f(u.uBack, p.back ?? 1); gl.uniform1f(u.uAl, (p.a ?? 1) * (pass ? (p.sh ?? 1) : 1)); gl.uniform1f(u.uTop, cy);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    gl.useProgram(e.pr);
    gl.vertexAttribPointer(e.loc, 2, gl.FLOAT, false, 0, 0);
  }
  draw() {
    if (!this.a.ready || this.s.alpha <= .001) return;
    const r = this.el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || r.width < 2) return;
    const e = this.e, gl = e.gl, u = e.u, d = e.dpr, s = this.s;
    const x = Math.round(r.left * d), y = Math.round((innerHeight - r.bottom) * d), w = Math.round(r.width * d), h = Math.round(r.height * d);
    gl.viewport(x, y, w, h);
    const sx = Math.max(0, x), sy = Math.max(0, y); gl.scissor(sx, sy, Math.max(0, Math.min(x + w, e.canvas.width) - sx), Math.max(0, Math.min(y + h, e.canvas.height) - sy));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.a.c);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.a.d);
    const b = this.b && this.b.ready ? this.b : this.a;
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, b.c);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, b.d);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tt || e.blank);
    gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uSize, ...this.a.size); gl.uniform2f(u.uSize2, ...b.size);
    gl.uniform1f(u.uZoom, s.zoom); gl.uniform1f(u.uZoom2, s.zoom2); gl.uniform2f(u.uFocus, ...s.focus); gl.uniform2f(u.uFocus2, ...s.focus2);
    gl.uniform1f(u.uMix, this.b && this.b.ready ? s.mix : 0); gl.uniform2f(u.uPar, ...s.par); gl.uniform1f(u.uK, s.k); gl.uniform1f(u.uDay, s.day);
    gl.uniform1f(u.uTextOn, 0); gl.uniform1f(u.uTextT, s.textT); gl.uniform1f(u.uTextY, s.textY);
    gl.uniform1f(u.uMist, s.mist); gl.uniform2f(u.uMouse, (mouse.x - r.left) / r.width, 1 - (mouse.y - r.top) / r.height);
    gl.uniform1f(u.uTime, e.time); gl.uniform1f(u.uSweep, s.sweep); gl.uniform1f(u.uStars, s.stars); gl.uniform1f(u.uAlpha, s.alpha);
    gl.uniform1f(u.uTilt, s.tilt); gl.uniform1f(u.uYaw, s.yaw); gl.uniform1f(u.uReveal, s.reveal); gl.uniform1f(u.uTN, this.tn || 1); gl.uniform1f(u.uExt, s.ext); gl.uniform1f(u.uPivot, this.pivot || .5);
    gl.uniform1f(u.uFg, e.fg ? 1 : 0);
    gl.uniform1f(u.uBlur, s.blur); gl.uniform1f(u.uArch, s.arch); gl.uniform1f(u.uLine, s.line); gl.uniform1f(u.uDpr, d); gl.uniform1f(u.uLift, s.lift);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.drawLetters(w, h);
  }
}

export const mouse = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = e.clientX / innerWidth - .5; mouse.ny = e.clientY / innerHeight - .5; }, { passive: true });
