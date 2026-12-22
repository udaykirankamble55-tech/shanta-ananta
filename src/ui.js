import { gsap } from 'gsap';

const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- cursor ---------------- */
export function initCursor() {
  if (!fine) return;
  const el = document.getElementById('cursor');
  const dot = el.querySelector('.c-dot'), ring = el.querySelector('.c-ring'), hint = el.querySelector('.c-hint');
  const lbl = document.getElementById('cursorLbl');
  const pos = { x: innerWidth / 2, y: innerHeight / 2 }, r = { ...pos };
  addEventListener('pointermove', e => { pos.x = e.clientX; pos.y = e.clientY; }, { passive: true });
  addEventListener('pointerdown', () => el.classList.add('is-down'));
  addEventListener('pointerup', () => el.classList.remove('is-down'));
  gsap.ticker.add(() => {
    r.x += (pos.x - r.x) * 0.18; r.y += (pos.y - r.y) * 0.18;
    dot.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
    ring.style.transform = `translate(${r.x}px, ${r.y}px)`;
    if (hint) hint.style.transform = `translate(${pos.x}px, ${pos.y + Math.min(innerWidth, innerHeight) * 0.085 + 14}px)`;
  });
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-cursor]');
    if (t) {
      lbl.textContent = t.dataset.cursor;
      el.classList.add('has-label');
      el.classList.toggle('is-holo', !!t.closest('.btn-plan, .explore, .plan'));
    } else { el.classList.remove('has-label', 'is-holo'); }
  });
}

/* ---------------- magnetic buttons ---------------- */
export function initMagnetic() {
  if (!fine || reduced) return;
  document.querySelectorAll('.magnetic').forEach(b => {
    const qx = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3' });
    const qy = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3' });
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      qx((e.clientX - r.left - r.width / 2) * 0.28);
      qy((e.clientY - r.top - r.height / 2) * 0.38);
    });
    b.addEventListener('pointerleave', () => { qx(0); qy(0); });
  });
}

/* ---------------- clock ---------------- */
export function initClock() {
  const el = document.getElementById('clock');
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const t = () => (el.textContent = `Hyderabad ${fmt.format(new Date())} IST`);
  t(); setInterval(t, 15000);
}

/* ---------------- ambient sound: wind over the ridge, synthesised ---------------- */
export function initSound() {
  const btn = document.getElementById('soundBtn'), lbl = document.getElementById('soundLbl');
  let ctx, master, on = false;
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c); let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    }
    const layer = (freq, q, gain, lfoRate) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      src.playbackRate.value = 0.8 + Math.random() * 0.4;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = gain;
      const lfo = ctx.createOscillator(); lfo.frequency.value = lfoRate;
      const lg = ctx.createGain(); lg.gain.value = freq * 0.35;
      lfo.connect(lg); lg.connect(f.frequency);
      const lfo2 = ctx.createOscillator(); lfo2.frequency.value = lfoRate * 0.7;
      const lg2 = ctx.createGain(); lg2.gain.value = gain * 0.6;
      lfo2.connect(lg2); lg2.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(); lfo.start(); lfo2.start();
    };
    layer(320, 0.7, 0.9, 0.07);
    layer(900, 1.2, 0.35, 0.11);
    layer(2400, 2.5, 0.08, 0.05);
  }
  btn.addEventListener('click', () => {
    if (!ctx) build();
    on = !on;
    ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.6);
    btn.setAttribute('aria-pressed', on);
    document.body.classList.toggle('is-sound', on);
    lbl.textContent = on ? 'Sound on' : 'Sound off';
  });
}

/* ---------------- hold to confirm ---------------- */
export function initHold() {
  const wrap = document.getElementById('hold'), btn = document.getElementById('holdBtn');
  const fill = wrap.querySelector('.hold__fill'), ring = wrap.querySelector('.hold__ring circle') || { style: {} };
  const done = document.getElementById('confirmed'), burstC = document.getElementById('burst');
  const st = { p: 0 };
  let tw, finished = false;
  const draw = () => {
    fill.style.clipPath = `inset(0 ${100 - st.p * 100}% 0 0)`;
    ring.style.strokeDashoffset = 289 * (1 - st.p);
  };
  const start = e => {
    if (finished) return;
    e && e.preventDefault();
    wrap.classList.add('is-holding');
    tw && tw.kill();
    tw = gsap.to(st, { p: 1, duration: 1.6 * (1 - st.p), ease: 'none', onUpdate: draw, onComplete: complete });
    gsap.to(btn, { scale: 0.97, duration: 0.4, ease: 'power2.out' });
    navigator.vibrate && navigator.vibrate(8);
  };
  const stop = () => {
    if (finished) return;
    wrap.classList.remove('is-holding');
    tw && tw.kill();
    tw = gsap.to(st, { p: 0, duration: 0.5, ease: 'power2.out', onUpdate: draw });
    gsap.to(btn, { scale: 1, duration: 0.5, ease: 'elastic.out(1, .5)' });
  };
  function complete() {
    finished = true;
    navigator.vibrate && navigator.vibrate([12, 40, 20]);
    const r = btn.getBoundingClientRect();
    burst(burstC, r.left + r.width / 2, r.top + r.height / 2);
    gsap.timeline()
      .to(btn, { scale: 1.06, duration: 0.18, ease: 'power2.out' })
      .to(wrap, { autoAlpha: 0, y: -20, filter: 'blur(6px)', duration: 0.6, ease: 'power2.in' })
      .add(() => { wrap.style.display = 'none'; done.hidden = false; })
      .fromTo(done.children, { autoAlpha: 0, y: 24, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 1, stagger: 0.12, ease: 'expo.out' });
  }
  btn.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => btn.addEventListener(t, stop));
  btn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) start(e); });
  btn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') stop(); });
  btn.addEventListener('contextmenu', e => e.preventDefault());
}

function burst(canvas, x, y) {
  const dpr = Math.min(devicePixelRatio, 2);
  const r = canvas.getBoundingClientRect();
  canvas.width = r.width * dpr; canvas.height = r.height * dpr;
  const c = canvas.getContext('2d'); c.scale(dpr, dpr);
  x -= r.left; y -= r.top;
  const ps = Array.from({ length: 140 }, () => {
    const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 9;
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 1, s: 0.6 + Math.random() * 2.2, h: 38 + Math.random() * 12, l: 62 + Math.random() * 25 };
  });
  let rings = 0;
  const loop = () => {
    c.clearRect(0, 0, r.width, r.height);
    rings += 1;
    c.strokeStyle = `rgba(236,210,155,${Math.max(0, 0.7 - rings / 50)})`;
    c.lineWidth = 1; c.beginPath(); c.arc(x, y, rings * 9, 0, Math.PI * 2); c.stroke();
    let alive = 0;
    for (const p of ps) {
      if (p.life <= 0) continue;
      alive++;
      p.x += p.vx; p.y += p.vy; p.vx *= 0.96; p.vy = p.vy * 0.96 + 0.08; p.life -= 0.012;
      c.fillStyle = `hsla(${p.h}, 70%, ${p.l}%, ${p.life})`;
      c.beginPath(); c.arc(p.x, p.y, p.s, 0, Math.PI * 2); c.fill();
    }
    if (alive) requestAnimationFrame(loop); else c.clearRect(0, 0, r.width, r.height);
  };
  loop();
}
