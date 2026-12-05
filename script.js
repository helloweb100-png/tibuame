/* =========================================================
   TIBUAME EL PROTECTOR · script.js (vanilla, sin librerías)
   Módulos independientes: si uno falla, los demás siguen.
   ========================================================= */
'use strict';

/* Número de WhatsApp: ÚNICO lugar donde vive (formato 52 + 10 dígitos). Si queda vacío, el botón y el envío se ocultan. */
const WHATSAPP_NUMBER = "526143701419";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
const safe = (name, fn) => { try { fn(); } catch (e) { console.warn('[tibuame] módulo', name, e); } };
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

root.classList.add('engine');

/* ---------- WhatsApp ---------- */
const waUrl = msg => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
const hasWA = /^\d{10,15}$/.test(WHATSAPP_NUMBER);

safe('whatsapp', () => {
  $$('[data-wa]').forEach(a => {
    if (!hasWA) { a.hidden = true; return; }
    a.href = waUrl(a.dataset.wa);
    a.target = '_blank';
    a.rel = 'noopener';
  });
  if (!hasWA) {
    const f = $('#wa-float'); if (f) f.hidden = true;
  }
});

/* ---------- Motor de scroll con lerp ---------- */
const scrubs = [];
let vel = 0, lastY = window.scrollY, smoothVel = 0;

function registerScrub(el, onUpdate) {
  const s = {
    el, onUpdate,
    mode: el.dataset.scrub || 'pass',
    pass: (el.dataset.pass || '').split(',').map(Number),
    pinEl: el.querySelector(':scope > .pin'),
    pinned: false, p: 0, target: 0, seen: false
  };
  scrubs.push(s);
  return s;
}
function measurePins() {
  scrubs.forEach(s => {
    s.pinned = !!(s.pinEl && getComputedStyle(s.pinEl).position === 'sticky');
  });
}
function computeTarget(s) {
  const r = s.el.getBoundingClientRect();
  const vh = window.innerHeight;
  if (reduce) return (s.mode === 'pass' || s.mode === 'one') ? 1 : 0;
  if (s.pinned) {
    const total = Math.max(1, r.height - s.pinEl.offsetHeight);
    return clamp(-r.top / total);
  }
  switch (s.mode) {
    case 'zero': return 0;
    case 'one': return 1;
    case 'out': return clamp(-r.top / (r.height * .9));
    default: {
      if (s.pass.length === 2 && !isNaN(s.pass[0])) return clamp((vh * s.pass[0] - r.top) / (r.height * s.pass[1]));
      return clamp((vh - r.top) / (vh + r.height));
    }
  }
}

const loopFns = [];
function tick() {
  const y = window.scrollY;
  const dy = y - lastY; lastY = y;
  smoothVel = lerp(smoothVel, Math.min(1, Math.abs(dy) / 70), .12);
  vel = smoothVel;
  if (Math.abs(parseFloat(root.style.getPropertyValue('--vel') || 0) - vel) > .01) root.style.setProperty('--vel', vel.toFixed(3));

  const vh = window.innerHeight;
  scrubs.forEach(s => {
    const r = s.el.getBoundingClientRect();
    const near = r.bottom > -vh && r.top < vh * 2;
    s.target = computeTarget(s);
    if (reduce || !near || !s.seen) { s.p = s.target; s.seen = true; }
    else s.p = lerp(s.p, s.target, .085);
    if (Math.abs(s.p - s.target) < .0004) s.p = s.target;
    if (s.last !== s.p) {
      s.last = s.p;
      s.el.style.setProperty('--p', s.p.toFixed(4));
      if (s.onUpdate) { try { s.onUpdate(s.p, s); } catch (e) { /* aislado */ } }
    }
  });

  const bar = $('.read-progress i');
  if (bar) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? clamp(y / max) : 0})`;
  }
  loopFns.forEach(fn => { try { fn(y, dy); } catch (e) { /* aislado */ } });
  requestAnimationFrame(tick);
}

/* ---------- Encabezado y menú ---------- */
safe('header', () => {
  const header = $('#header'), burger = $('#burger'), menu = $('#mmenu');
  let prev = window.scrollY;
  loopFns.push(y => {
    if (document.body.classList.contains('menu-open')) return;
    if (y > prev + 6 && y > 200) header.classList.add('hide');
    else if (y < prev - 6 || y < 120) header.classList.remove('hide');
    prev = y;
  });
  const setMenu = open => {
    menu.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    menu.setAttribute('aria-hidden', String(!open));
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  window.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  // enlace activo
  const links = $$('.nav-main a');
  const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => {
      es.forEach(e => {
        if (e.isIntersecting) {
          links.forEach(l => l.removeAttribute('aria-current'));
          const a = map.get(e.target.id); if (a) a.setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }
});

/* ---------- Reveals con respaldo geométrico ---------- */
safe('reveal', () => {
  const items = $$('[data-reveal]');
  const show = el => el.classList.add('in');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(i => io.observe(i));
  } else items.forEach(show);
  const geo = () => {
    const h = window.innerHeight;
    items.forEach(el => {
      if (el.classList.contains('in')) return;
      const r = el.getBoundingClientRect();
      if (r.top < h * .92 && r.bottom > 0) show(el);
    });
  };
  let queued = false;
  const q = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; geo(); }); };
  window.addEventListener('scroll', q, { passive: true });
  window.addEventListener('resize', q);
  window.addEventListener('load', () => { setTimeout(geo, 2000); setTimeout(geo, 4000); });
  setTimeout(geo, 2000);
  geo();
  if (reduce) items.forEach(show);
});

/* ---------- Puntero global (paralaje) ---------- */
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', e => {
  pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
}, { passive: true });
window.addEventListener('deviceorientation', e => {
  if (e.gamma == null) return;
  pointer.tx = clamp(e.gamma / 30, -1, 1);
  pointer.ty = clamp((e.beta - 45) / 30, -1, 1);
}, { passive: true });

/* =========================================================
   HERO · estrellas, brasas, cristal 3D, satélites
   ========================================================= */
function makeCrystalRenderer() {
  const N = 6;
  const hexB = [], hexT = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    hexB.push([Math.cos(a) * .8, -.88, Math.sin(a) * .8]);
    hexT.push([Math.cos(a) * .8, .48, Math.sin(a) * .8]);
  }
  const apex = [0, 1.24, 0], bot = [0, -.88, 0];
  const PS = 2.1, PB = -1.3, PH = 2.7;
  const pyr = [[-PS, PB, -PS], [PS, PB, -PS], [PS, PB, PS], [-PS, PB, PS], [0, PB + PH, 0]];
  const pyrEdges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 4], [3, 4]];
  const shards = [
    { r: 2.5, inc: .5, sp: .55, ph: 0, s: .34, h: 262, st: 1.6, col: '#B9A3F5' },
    { r: 2.9, inc: -.7, sp: -.42, ph: 1.3, s: .28, h: 310, st: 1.0, col: '#E58AE0' },
    { r: 3.2, inc: 1.0, sp: .34, ph: 2.6, s: .4, h: 40, st: 1.5, col: '#F2B84B' },
    { r: 2.4, inc: -.2, sp: .7, ph: 3.9, s: .26, h: 200, st: 1.2, col: '#9FD8FF' },
    { r: 3.4, inc: .3, sp: -.3, ph: 5.0, s: .45, h: 262, st: 1.4, col: '#B9A3F5' },
    { r: 2.7, inc: -1.1, sp: .48, ph: .8, s: .3, h: 310, st: 1.0, col: '#E58AE0' },
    { r: 3.0, inc: .8, sp: -.6, ph: 4.4, s: .25, h: 200, st: 1.6, col: '#9FD8FF' }
  ];
  const light = norm([-.4, .6, .7]);
  function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function rotY(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }
  function rotX(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }

  return function draw(ctx, w, h, t, tilt) {
    ctx.clearRect(0, 0, w, h);
    const u = Math.min(w, h) / 8.6;
    const cx = w / 2, cy = h / 2 + Math.sin(t * Math.PI * .5) * 6 * (w / 400);
    const baseX = .35 + Math.sin(t * .5) * .05;
    const G = p => rotY(rotX(p, baseX + tilt.y * .25), tilt.x * .25);
    const proj = p => { const k = 10 / (10 - p[2]); return [cx + p[0] * k * u, cy - p[1] * k * u, p[2]]; };
    const items = [];

    // halo
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 3.6);
    g.addColorStop(0, 'rgba(142,107,255,.55)'); g.addColorStop(.5, 'rgba(108,71,224,.22)'); g.addColorStop(1, 'rgba(108,71,224,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();

    // pirámide
    const pa = -t * .12;
    const pv = pyr.map(p => proj(G(rotY(p, pa))));
    pyrEdges.forEach(([a, b]) => items.push({ z: (pv[a][2] + pv[b][2]) / 2, line: [pv[a], pv[b]] }));

    // cristal (prisma + cima)
    const ca = t * .35;
    const tv = p => G(rotY(p, ca));
    const B = hexB.map(tv), T = hexT.map(tv), AP = tv(apex), BO = tv(bot);
    const faces = [];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      faces.push([B[i], B[j], T[j], T[i]]);
      faces.push([T[i], T[j], AP]);
    }
    faces.push([BO, B[0], B[1]]); faces.push([BO, B[2], B[3]]); faces.push([BO, B[4], B[5]]);
    faces.forEach(f => pushFace(items, f, 262, .55, .8, 1));

    // esquirlas
    shards.forEach(sh => {
      const th = sh.ph + t * sh.sp;
      const cp = [sh.r * Math.cos(th), sh.r * Math.sin(th) * Math.sin(sh.inc), sh.r * Math.sin(th) * Math.cos(sh.inc)];
      const sp = t * 1.1 + sh.ph;
      const s = sh.s;
      const vs = [[s, 0, 0], [-s, 0, 0], [0, s * sh.st, 0], [0, -s * sh.st, 0], [0, 0, s], [0, 0, -s]]
        .map(v => { const q = rotY(v, sp); return G([q[0] + cp[0], q[1] + cp[1], q[2] + cp[2]]); });
      const fs = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 3, 4], [4, 3, 1], [1, 3, 5], [5, 3, 0]];
      fs.forEach(f => pushFace(items, f.map(i => vs[i]), sh.h, .5, .78, .9, sh.col));
    });

    function pushFace(list, f, hue, a0, a1, edgeA, col) {
      const n = norm(cross(sub(f[1], f[0]), sub(f[2], f[0])));
      const l = Math.abs(n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
      const L = 35 + l * 53;
      const pts = f.map(proj);
      const z = f.reduce((s, p) => s + p[2], 0) / f.length;
      list.push({ z, poly: pts, fill: `hsla(${hue},80%,${L.toFixed(0)}%,${(a0 + l * (a1 - a0)).toFixed(2)})`, edge: col || `rgba(255,255,255,.8)`, ea: edgeA });
    }

    items.sort((a, b) => a.z - b.z);
    ctx.lineJoin = 'round';
    items.forEach(it => {
      if (it.line) {
        ctx.save();
        ctx.strokeStyle = '#B24BD6'; ctx.lineWidth = 1.6; ctx.shadowColor = '#B24BD6'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(it.line[0][0], it.line[0][1]); ctx.lineTo(it.line[1][0], it.line[1][1]); ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        it.poly.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.closePath();
        ctx.fillStyle = it.fill; ctx.fill();
        ctx.strokeStyle = it.edge; ctx.globalAlpha = it.ea; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
      }
    });

    // núcleo brillante
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * .75);
    cg.addColorStop(0, 'rgba(255,255,255,.95)'); cg.addColorStop(.4, 'rgba(185,163,245,.6)'); cg.addColorStop(1, 'rgba(108,71,224,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.moveTo(cx, cy - u * .6); ctx.lineTo(cx + u * .32, cy); ctx.lineTo(cx, cy + u * .6); ctx.lineTo(cx - u * .32, cy); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
}

safe('hero', () => {
  const hero = $('#inicio'), stars = $('#stars'), cv = $('#crystal');
  if (!hero || !stars || !cv) return;
  registerScrub(hero);
  const sctx = stars.getContext('2d'), cctx = cv.getContext('2d');
  const drawCrystal = makeCrystalRenderer();
  const dprMax = 2;
  let sw = 0, sh = 0, cw = 0, ch = 0, visible = true;

  const mobile = () => window.innerWidth < 768;
  let starList = [];
  const embers = Array.from({ length: 28 }, () => ({ x: Math.random(), y: Math.random(), sp: .04 + Math.random() * .09, ph: Math.random() * 6.28, sz: .8 + Math.random() * 1.8, life: Math.random() }));
  const shoot = { on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, next: 4 };

  function size() {
    const dpr = Math.min(dprMax, window.devicePixelRatio || 1);
    const r = stars.getBoundingClientRect();
    sw = Math.max(1, r.width); sh = Math.max(1, r.height);
    stars.width = sw * dpr; stars.height = sh * dpr; sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r2 = cv.getBoundingClientRect();
    cw = Math.max(1, r2.width); ch = Math.max(1, r2.height);
    cv.width = cw * dpr; cv.height = ch * dpr; cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = mobile() ? 140 : 280;
    if (starList.length !== n) {
      starList = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), z: Math.floor(Math.random() * 3), r: .4 + Math.random() * 1.1, ph: Math.random() * 6.28, sp: .6 + Math.random() * 2.2, vx: (Math.random() - .5) * .004 }));
    }
  }
  size();
  window.addEventListener('resize', size);
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(hero);
  }

  // satélites
  const orbEls = $$('.orb-e', hero);
  const sats = [
    { el: $('.s1', hero), orbit: 0, th: 0, sp: .55 },
    { el: $('.s2', hero), orbit: 1, th: 2.1, sp: -.42 },
    { el: $('.s3', hero), orbit: 2, th: 4.2, sp: .35 },
    { el: $('.s4', hero), orbit: 1, th: 5.4, sp: .5 }
  ];
  const periods = [40, 60, 90], base = [0, 60, 120];
  function orbitAngle(i, t) { return (base[i] + (t * 360 / periods[i])) * Math.PI / 180; }

  const tilt = { x: 0, y: 0 };
  let t = 0, last = performance.now();

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (visible) {
      t += dt;
      pointer.x = lerp(pointer.x, pointer.tx, .05); pointer.y = lerp(pointer.y, pointer.ty, .05);
      tilt.x = lerp(tilt.x, pointer.x, .06); tilt.y = lerp(tilt.y, pointer.y, .06);
      drawStars(dt);
      drawCrystal(cctx, cw, ch, t, tilt);
      drawSats();
    }
    if (!reduce) requestAnimationFrame(frame);
  }

  function drawStars(dt) {
    const c = sctx; c.clearRect(0, 0, sw, sh);
    const warp = vel;
    const px = pointer.x, py = pointer.y;
    const par = [4, 9, 14];
    starList.forEach(s => {
      s.x += s.vx * dt * (s.z + 1); if (s.x < 0) s.x += 1; if (s.x > 1) s.x -= 1;
      const a = .35 + .65 * (.5 + .5 * Math.sin(t * s.sp + s.ph));
      const x = s.x * sw + px * par[s.z], y = s.y * sh + py * par[s.z];
      c.fillStyle = s.z === 2 ? `rgba(255,227,200,${a})` : `rgba(215,205,255,${a})`;
      const len = warp * (30 + s.z * 45);
      if (len > 2) {
        c.strokeStyle = c.fillStyle; c.lineWidth = s.r * .8;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + len); c.stroke();
      } else { c.beginPath(); c.arc(x, y, s.r * (1 + s.z * .3), 0, 6.283); c.fill(); }
    });
    // estrella fugaz
    shoot.next -= dt;
    if (!shoot.on && shoot.next <= 0) {
      shoot.on = true; shoot.life = 1; shoot.x = Math.random() * sw * .7; shoot.y = Math.random() * sh * .35;
      shoot.vx = 420 + Math.random() * 200; shoot.vy = 180 + Math.random() * 100; shoot.next = 5 + Math.random() * 4;
    }
    if (shoot.on) {
      shoot.x += shoot.vx * dt; shoot.y += shoot.vy * dt; shoot.life -= dt * 1.1;
      const g = c.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * .18, shoot.y - shoot.vy * .18);
      g.addColorStop(0, `rgba(255,255,255,${clamp(shoot.life)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.strokeStyle = g; c.lineWidth = 1.6; c.beginPath(); c.moveTo(shoot.x, shoot.y); c.lineTo(shoot.x - shoot.vx * .18, shoot.y - shoot.vy * .18); c.stroke();
      if (shoot.life <= 0) shoot.on = false;
    }
    // brasas
    embers.forEach(e => {
      e.life += dt * e.sp * 2.2; if (e.life > 1) { e.life = 0; e.x = Math.random(); e.y = .75 + Math.random() * .3; }
      const yy = (e.y - e.life * .7) * sh;
      const xx = (e.x + Math.sin(t * .8 + e.ph) * .02) * sw;
      const al = Math.sin(e.life * Math.PI);
      c.fillStyle = `rgba(255,180,138,${al * .22})`; c.beginPath(); c.arc(xx, yy, e.sz * 3.2, 0, 6.283); c.fill();
      c.fillStyle = `rgba(255,214,150,${al * .9})`; c.beginPath(); c.arc(xx, yy, e.sz, 0, 6.283); c.fill();
    });
  }

  function drawSats() {
    orbEls.forEach((el, i) => el.setAttribute('transform', `rotate(${(orbitAngle(i, t) * 180 / Math.PI).toFixed(2)})`));
    sats.forEach(s => {
      if (!s.el) return;
      const th = s.th + t * s.sp;
      const lx = 94 * Math.cos(th), ly = 34 * Math.sin(th);
      const a = orbitAngle(s.orbit, t);
      const x = lx * Math.cos(a) - ly * Math.sin(a), y = lx * Math.sin(a) + ly * Math.cos(a);
      s.el.style.left = (50 + x / 2).toFixed(2) + '%';
      s.el.style.top = (50 + y / 2).toFixed(2) + '%';
    });
  }

  requestAnimationFrame(frame);
  if (reduce) { t = 2; drawStars(0); drawCrystal(cctx, cw, ch, t, tilt); drawSats(); }

  // Segundo cristal (CTA final), versión reducida
  const c2 = $('#crystal2');
  if (c2) {
    const x2 = c2.getContext('2d'); let w2 = 0, h2 = 0, vis2 = false, t2 = 0, l2 = performance.now();
    const draw2 = makeCrystalRenderer();
    const sz = () => { const dpr = Math.min(2, window.devicePixelRatio || 1), r = c2.getBoundingClientRect(); w2 = r.width; h2 = r.height; c2.width = w2 * dpr; c2.height = h2 * dpr; x2.setTransform(dpr, 0, 0, dpr, 0, 0); };
    sz(); window.addEventListener('resize', sz);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis2 = es[0].isIntersecting; }, { rootMargin: '50px' }).observe(c2);
    else vis2 = true;
    const f2 = now => {
      const dt = Math.min(.05, (now - l2) / 1000); l2 = now;
      if (vis2 && w2 > 0) { t2 += dt; draw2(x2, w2, h2, t2, { x: pointer.x * .6, y: pointer.y * .6 }); }
      if (!reduce) requestAnimationFrame(f2);
    };
    requestAnimationFrame(f2);
    if (reduce) { vis2 = true; draw2(x2, w2, h2, 2, { x: 0, y: 0 }); }
  }
});

/* =========================================================
   Marquesina: la velocidad reacciona al scroll
   ========================================================= */
safe('band', () => {
  if (reduce) return;
  const tracks = $$('.band-track');
  const anims = tracks.map(t => (t.getAnimations ? t.getAnimations().find(a => a.animationName === 'marq') : null));
  let rate = 1;
  loopFns.push(() => {
    const target = 1 + vel * 4;
    rate = lerp(rate, target, .1);
    anims.forEach(a => { if (a && a.updatePlaybackRate) a.updatePlaybackRate(rate); });
  });
});

/* =========================================================
   Manifiesto: palabras que se encienden
   ========================================================= */
safe('manifiesto', () => {
  const el = $('#manifest-text'); const sec = $('#esencia');
  if (!el || !sec) return;
  // dividir en palabras conservando <em class="key">
  const words = [];
  const wrap = node => {
    Array.from(node.childNodes).forEach(ch => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(tok => {
          if (!tok) return;
          if (/^\s+$/.test(tok)) frag.appendChild(document.createTextNode(' '));
          else { const sp = document.createElement('span'); sp.className = 'w'; sp.textContent = tok; frag.appendChild(sp); words.push(sp); }
        });
        node.replaceChild(frag, ch);
      } else if (ch.nodeType === 1) wrap(ch);
    });
  };
  wrap(el);
  const cta = $('.manifest-cta', sec);
  const pill = $$('.pillars li', sec);
  const set = p => {
    const n = words.length;
    words.forEach((w, i) => {
      const a = .1 + (i / n) * .8;
      const v = clamp((p - a) / (.8 / n * 3));
      const base = window.innerWidth < 768 ? .34 : .16;
      w.style.opacity = (base + (1 - base) * v).toFixed(3);
      w.classList.toggle('on', v > .95 || (window.innerWidth < 768 && v > .5));
    });
    sec.style.setProperty('--f1', clamp(p / .33).toFixed(3));
    sec.style.setProperty('--f2', clamp((p - .33) / .33).toFixed(3));
    sec.style.setProperty('--f3', clamp((p - .66) / .34).toFixed(3));
    if (cta) cta.classList.toggle('show', p > .9 || window.innerWidth < 768 || reduce);
  };
  set(0);
  const s = registerScrub(sec, p => set(p));
  s.onUpdate = (p) => { set(p); sec.style.setProperty('--par', p); };
  // paralaje del mandala
  const man = $('.mandala', sec);
  if (man && !reduce) loopFns.push(() => {
    const r = sec.getBoundingClientRect();
    man.style.translate = `0 ${(-r.top * .06).toFixed(1)}px`;
  });
});

/* =========================================================
   Cuarzos: carrusel horizontal anclado (≥1024) + inclinación 3D
   ========================================================= */
safe('cuarzos', () => {
  const wrap = $('#q-wrap'), track = $('#q-track'), sec = $('#cuarzos');
  if (!wrap || !track) return;
  const count = $('#q-count'), bar = $('#q-bar'), dots = $$('#q-dots i');
  const cards = $$('.q-card', track);
  const word = $('.q-word', sec);

  const measure = () => {
    const vw = window.innerWidth;
    if (vw >= 1024 && !reduce) {
      const dx = Math.max(0, track.scrollWidth - vw + 96);
      wrap.style.setProperty('--dx', dx + 'px');
      wrap.style.setProperty('--pinh', (dx + window.innerHeight) + 'px');
    } else {
      wrap.style.removeProperty('--dx'); wrap.style.removeProperty('--pinh');
    }
  };
  measure();
  window.addEventListener('resize', () => { measure(); measurePins(); });
  window.addEventListener('load', () => { measure(); measurePins(); });

  const s = registerScrub(wrap, (p, st) => {
    if (!st.pinned) return;
    const i = Math.min(cards.length - 1, Math.round(p * (cards.length - 1)));
    if (count) count.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(cards.length).padStart(2, '0');
    if (bar) bar.style.setProperty('--bar', Math.max(.02, p).toFixed(3));
    wrap.style.setProperty('--bar', Math.max(.02, p).toFixed(3));
  });
  if (bar) { const q = $('.q-bar', sec); if (q) q.style.setProperty('--bar', .2); }

  // móvil: puntos indicadores
  track.addEventListener('scroll', () => {
    const c = cards[0]; if (!c) return;
    const step = c.offsetWidth + 18;
    const i = Math.round(track.scrollLeft / step);
    dots.forEach((d, k) => d.classList.toggle('on', k === Math.min(i, dots.length - 1)));
  }, { passive: true });

  // inclinación 3D y brillo
  if (fine && !reduce) cards.forEach(c => {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', ((x - .5) * 14).toFixed(2) + 'deg');
      c.style.setProperty('--rx', ((.5 - y) * 14).toFixed(2) + 'deg');
      c.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      c.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
  });

  // palabra gigante en paralaje opuesto
  if (word && !reduce) loopFns.push(() => {
    const r = sec.getBoundingClientRect();
    word.style.transform = `translateX(${(r.top * .22).toFixed(1)}px)`;
  });

  // imágenes de stock: si fallan, queda el degradado violeta
  $$('.q-media img', sec).forEach(img => img.addEventListener('error', () => img.remove()));
});

/* =========================================================
   Meditaciones: cuatro escenas ligadas al scroll
   ========================================================= */
safe('meditaciones', () => {
  const med = $('#meditaciones'); if (!med) return;
  const scenes = $$('.scene', med), dots = $$('#med-nav button', med);
  let mode = 'Individual';

  // brasas y centelleos generados
  $$('[data-embers]', med).forEach(c => {
    const n = +c.dataset.embers || 14;
    for (let i = 0; i < n; i++) {
      const e = document.createElement('i');
      e.style.setProperty('--x', (30 + Math.random() * 40).toFixed(1) + '%');
      e.style.setProperty('--dl', (Math.random() * 4).toFixed(2) + 's');
      e.style.setProperty('--t', (3 + Math.random() * 3).toFixed(2) + 's');
      e.style.setProperty('--dx', ((Math.random() - .5) * 60).toFixed(0) + 'px');
      c.appendChild(e);
    }
  });
  $$('[data-twinkle]', med).forEach(c => {
    const n = +c.dataset.twinkle || 16;
    for (let i = 0; i < n; i++) {
      const e = document.createElement('i');
      e.style.setProperty('--x', (Math.random() * 100).toFixed(1) + '%');
      e.style.setProperty('--y', (Math.random() * 100).toFixed(1) + '%');
      e.style.setProperty('--dl', (Math.random() * 3).toFixed(2) + 's');
      c.appendChild(e);
    }
  });

  const setScene = i => {
    scenes.forEach((s, k) => s.classList.toggle('active', k === i));
    dots.forEach((d, k) => { d.classList.toggle('on', k === i); k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'); });
    med.dataset.scene = String(i);
  };
  let cur = 0;
  registerScrub(med, (p, st) => {
    if (!st.pinned) return;
    const i = Math.min(3, Math.floor(p * 4));
    if (i !== cur) { cur = i; setScene(i); }
  });
  dots.forEach((d, i) => d.addEventListener('click', () => {
    const r = med.getBoundingClientRect();
    const total = med.offsetHeight - window.innerHeight;
    const top = window.scrollY + r.top + total * (i / 4 + .125);
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
  }));

  const lines = { 'Individual': 'Un espacio solo para ti y tu intención.', 'En grupo': 'Compartir el silencio también acompaña.' };
  const refresh = () => {
    $$('.seg button', med).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    $$('.mode-line', med).forEach(l => { l.textContent = lines[mode]; });
    scenes.forEach(s => {
      const cta = $('[data-wa-scene]', s);
      if (!cta) return;
      if (!hasWA) { cta.hidden = true; return; }
      cta.href = waUrl(`Hola, quiero vivir la meditación de ${s.dataset.name} (${mode.toLowerCase()}) en Tibuame El Protector.`);
      cta.target = '_blank'; cta.rel = 'noopener';
    });
  };
  $$('.seg button', med).forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; refresh(); }));
  refresh();
});

/* =========================================================
   Cuencos: ondas + sonido opcional con WebAudio
   ========================================================= */
safe('cuencos', () => {
  const btn = $('#bowl-btn'), stage = $('#bowl-stage'), tog = $('#sound-toggle');
  const sec = $('#cuencos'); if (!btn || !stage) return;
  registerScrub(sec);
  const band = $('.photo-band', sec); if (band) registerScrub(band);
  let sound = false, ac = null;

  function ring(delay) {
    const w = document.createElement('i'); w.className = 'hit-wave'; w.style.animationDelay = delay + 'ms';
    $('.waves', stage).appendChild(w);
    setTimeout(() => w.remove(), 2300 + delay);
  }
  function tone() {
    if (!sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const now = ac.currentTime, base = 392;
      const partials = [[1, 1], [2.76, .5], [5.4, .22]];
      const master = ac.createGain(); master.gain.value = .18; master.connect(ac.destination);
      partials.forEach(([m, g]) => {
        [0, 1.5].forEach((beat, k) => {
          if (k && m !== 1) return;
          const o = ac.createOscillator(), gn = ac.createGain();
          o.type = 'sine'; o.frequency.value = base * m + beat;
          gn.gain.setValueAtTime(0, now); gn.gain.linearRampToValueAtTime(g * (k ? .6 : 1), now + .02);
          gn.gain.exponentialRampToValueAtTime(.0001, now + 6);
          o.connect(gn); gn.connect(master); o.start(now); o.stop(now + 6.1);
        });
      });
    } catch (e) { /* sin audio */ }
  }
  btn.addEventListener('click', () => { ring(0); ring(220); ring(440); tone(); });
  tog && tog.addEventListener('click', () => {
    sound = !sound;
    tog.setAttribute('aria-pressed', String(sound));
    $('span', tog).textContent = sound ? 'Sonido: activado' : 'Sonido: desactivado';
  });
  // foto de respaldo si falla la primera
  const img = $('.pb-frame img', sec);
  if (img) img.addEventListener('error', () => {
    const alt = img.dataset.alt;
    if (alt && img.src !== alt && !img.dataset.tried) { img.dataset.tried = '1'; img.src = alt; }
    else img.remove();
  });
});

/* =========================================================
   El espacio: portal + hotspots + comparador
   ========================================================= */
safe('espacio', () => {
  const sec = $('#espacio'); if (!sec) return;
  const cmp = $('#cmp-layer'), range = $('#cmp-range');
  const title = $('.big-title', sec);
  const apply = p => {
    const e = easeIO(clamp(p / .7));
    sec.style.setProperty('--r', (8 + 142 * e).toFixed(2) + '%');
    sec.style.setProperty('--sc', (1.3 - .3 * e).toFixed(4));
    sec.style.setProperty('--tt', clamp(1 - p / .3).toFixed(3));
    sec.classList.toggle('show-hot', p > .72);
    sec.classList.toggle('show-cmp', p > .88);
    if (cmp) cmp.classList.toggle('show', p > .88);
  };
  const st = registerScrub(sec, (p, s) => { if (s.pinned) apply(p); });
  measurePins();
  if (st.pinned) apply(0);
  else if (title) title.classList.add('static');

  // comparador
  const setW = v => { sec.style.setProperty('--w', clamp(v, 0, 100).toFixed(1) + '%'); cmp.style.setProperty('--w', clamp(v, 0, 100).toFixed(1) + '%'); if (range) range.value = v; };
  if (cmp && range) {
    range.addEventListener('input', () => setW(+range.value));
    let down = false;
    const move = e => { const r = cmp.getBoundingClientRect(); setW(((e.clientX - r.left) / r.width) * 100); };
    cmp.addEventListener('pointerdown', e => { down = true; try { cmp.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } move(e); });
    cmp.addEventListener('pointermove', e => { if (down) move(e); });
    cmp.addEventListener('pointerup', () => { down = false; });
    cmp.addEventListener('pointercancel', () => { down = false; });
  }
  // hotspots en toque
  $$('.hot', sec).forEach(h => h.addEventListener('click', () => {
    const was = h.classList.contains('open');
    $$('.hot', sec).forEach(x => x.classList.remove('open'));
    if (!was) h.classList.add('open');
  }));
});

/* =========================================================
   Señales: carrusel 3D cilíndrico con arrastre e inercia
   ========================================================= */
safe('senales', () => {
  const stage = $('#ring-stage'), ring = $('#ring');
  if (!stage || !ring || reduce) return;
  ring.classList.add('manual');
  let rot = 0, v = 0, dragging = false, lastX = 0, idle = 0, paused = false;
  const auto = -360 / 52; // grados por segundo
  let last = performance.now(), vis = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(stage);

  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('a')) return;
    dragging = true; lastX = e.clientX; v = 0; stage.classList.add('drag');
    try { stage.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    rot += dx * .35; v = dx * .35 * 60; idle = 0;
  });
  const end = () => { dragging = false; stage.classList.remove('drag'); idle = 0; };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('mouseenter', () => { if (fine) paused = true; });
  stage.addEventListener('mouseleave', () => { paused = false; });
  stage.addEventListener('focusin', () => { paused = true; });
  stage.addEventListener('focusout', () => { paused = false; });

  const f = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (vis) {
      if (!dragging) {
        idle += dt;
        rot += v * dt; v *= Math.pow(.04, dt);
        if (!paused && idle > 2.5) rot += auto * dt * Math.min(1, (idle - 2.5));
      }
      ring.style.setProperty('--rot', rot.toFixed(2) + 'deg');
    }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});

/* =========================================================
   Ruta: hilo dorado que se dibuja y cristal viajero
   ========================================================= */
safe('ruta', () => {
  const track = $('#ruta-track'), path = $('#thread-path'), gem = $('#thread-gem');
  if (!track || !path) return;
  const steps = $$('.step', track);
  let centers = [];
  const measure = () => {
    const tr = track.getBoundingClientRect();
    centers = steps.map(s => { const r = s.getBoundingClientRect(); return ((r.top - tr.top + r.height / 2) / tr.height) * 100; });
  };
  measure();
  window.addEventListener('resize', measure); window.addEventListener('load', measure);
  const len = path.getTotalLength();
  registerScrub(track, p => {
    const pt = path.getPointAtLength(p * len);
    if (gem) { gem.style.left = pt.x + '%'; gem.style.top = (pt.y / 10) + '%'; }
    const y = pt.y / 10;
    steps.forEach((s, i) => s.classList.toggle('lit', y >= (centers[i] || 0) - 4));
  });
});

/* =========================================================
   Preguntas: acordeón animado
   ========================================================= */
safe('faq', () => {
  $$('.qa').forEach(d => {
    const sum = $('summary', d);
    if (d.open) d.classList.add('ready');
    sum.addEventListener('click', e => {
      e.preventDefault();
      if (d.open) {
        d.classList.remove('ready');
        setTimeout(() => { d.open = false; }, reduce ? 0 : 420);
      } else {
        d.open = true;
        requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('ready')));
      }
    });
  });
});

/* =========================================================
   Formulario → WhatsApp
   ========================================================= */
safe('formulario', () => {
  const form = $('#contact-form'); if (!form) return;
  const name = $('#f-nombre'), err = $('#e-nombre'), note = $('#form-note'), btn = $('#f-submit');
  if (!hasWA) {
    btn.hidden = true; form.classList.add('disabled');
    $$('input,select,textarea', form).forEach(x => { x.disabled = true; });
    note.textContent = 'El envío por WhatsApp estará disponible muy pronto. Mientras tanto, llámanos al 614 370 1419.';
    return;
  }
  name.addEventListener('input', () => { if (name.value.trim()) { err.textContent = ''; name.closest('.field').classList.remove('invalid'); name.removeAttribute('aria-invalid'); } });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const n = name.value.trim();
    if (!n) {
      err.textContent = 'Cuéntanos tu nombre para saludarte.';
      name.closest('.field').classList.add('invalid'); name.setAttribute('aria-invalid', 'true'); name.focus();
      return;
    }
    const interes = $('#f-interes').value, extra = $('#f-msg').value.trim();
    const msg = `Hola, soy ${n}. Me interesa: ${interes}.${extra ? ' ' + extra : ''}`;
    window.open(waUrl(msg), '_blank', 'noopener');
    note.textContent = '¡Listo! Si WhatsApp no se abrió, toca de nuevo el botón.';
  });
});

/* =========================================================
   Botón flotante de WhatsApp: tooltip
   ========================================================= */
safe('wa-tip', () => {
  const tip = $('#wa-tip'); if (!tip || !hasWA) return;
  let shown = false;
  const hide = () => tip.classList.remove('show');
  setTimeout(() => { if (window.scrollY < 4000) { tip.classList.add('show'); shown = true; setTimeout(hide, 5000); } }, 6000);
  window.addEventListener('scroll', () => { if (shown) hide(); }, { passive: true });
});

/* =========================================================
   Cursor personalizado y botones magnéticos
   ========================================================= */
safe('cursor', () => {
  if (!fine || reduce) return;
  const dot = $('.cursor-dot'), ring = $('.cursor-ring');
  root.classList.add('has-cursor');
  let x = -100, y = -100, rx = -100, ry = -100;
  window.addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; }, { passive: true });
  loopFns.push(() => {
    rx = lerp(rx, x, .18); ry = lerp(ry, y, .18);
    dot.style.transform = `translate(${x}px,${y}px)`;
    ring.style.transform = `translate(${rx}px,${ry}px)`;
  });
  document.addEventListener('pointerover', e => {
    const t = e.target;
    ring.classList.toggle('is-view', !!t.closest('.portal, .pb-frame, .q-media img, .cmp-layer'));
    ring.classList.toggle('is-link', !!t.closest('a, button, summary, .hot') && !t.closest('.portal, .cmp-layer'));
  });
});

safe('magnetic', () => {
  if (!fine || reduce) return;
  $$('.mag').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      const dx = ((e.clientX - r.left) / r.width - .5) * 16, dy = ((e.clientY - r.top) / r.height - .5) * 16;
      b.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
});

/* =========================================================
   Pie: palabra TIBUAME que se llena + volver arriba
   ========================================================= */
safe('pie', () => {
  const mega = $('.mega-wrap'); if (mega) registerScrub(mega);
  const top = $('#to-top');
  if (top) top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));
});

/* =========================================================
   Catálogo de meditaciones: pestañas accesibles (flechas, Inicio y Fin)
   Sin JS, el CSS oculta la tira y todos los paneles quedan a la vista.
   ========================================================= */
safe('catalogo', () => {
  const tabs = $$('.cat-tabs [role="tab"]');
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
  if (!tabs.length || panels.some(p => !p)) return;
  const bar = tabs[0].parentElement;
  const center = t => bar.scrollTo({ left: t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  const select = (i, focus) => {
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
      panels[k].hidden = k !== i;
    });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { select(i); center(t); });
    t.addEventListener('keydown', e => {
      let n = null;
      if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = tabs.length - 1;
      if (n === null) return;
      e.preventDefault(); select(n, true); center(tabs[n]);
    });
  });
  const fromHash = tabs.findIndex(t => '#' + t.getAttribute('aria-controls') === location.hash);
  select(fromHash > -1 ? fromHash : 0);
});

/* ---------- Experiencias: al dar play a un video, el otro se pausa ---------- */
safe('videos', () => {
  const vids = $$('.exp-video video');
  vids.forEach(v => v.addEventListener('play', () => vids.forEach(o => { if (o !== v) o.pause(); })));
});

/* ---------- Arranque ---------- */
safe('arranque', () => {
  measurePins();
  window.addEventListener('resize', measurePins);
  window.addEventListener('load', measurePins);
  requestAnimationFrame(tick);
});
