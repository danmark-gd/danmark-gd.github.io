// The sky behind every page: stars, a moon and now and then a meteor at night; a pale haze by day.
import { isDark, reduced, rand } from './core.js';

let ctx, cv, W = 0, H = 0, stars = [], meteors = [], last = 0, nextMeteor = 0, moon = { x: 0, y: 0, r: 0 }, raf = 0, dpr = 1;

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = Math.round(Math.min(260, W * H / 6500));
  stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() < 0.08 ? 1.6 : rand(0.4, 1.1),
    p: Math.random() * Math.PI * 2, s: rand(0.4, 1.4), depth: rand(0.15, 1), hue: Math.random() < 0.12 ? (Math.random() < 0.5 ? 95 : 45) : 250 }));
  moon = { x: W - Math.min(150, W * 0.16), y: Math.min(120, H * 0.14), r: Math.min(34, W * 0.035 + 12) };
  const b = document.getElementById('moon-btn');
  if (b) Object.assign(b.style, { left: moon.x - moon.r + 'px', top: moon.y - moon.r + 'px', width: moon.r * 2 + 'px', height: moon.r * 2 + 'px' });
}

function meteor(big) {
  const a = rand(0.35, 0.65);
  meteors.push({ x: rand(W * 0.1, W * 1.1), y: rand(-40, H * 0.35), vx: -Math.cos(a) * rand(520, 820) * (big ? 1.2 : 1), vy: Math.sin(a) * rand(520, 820),
    life: 0, max: rand(0.7, 1.3), hue: Math.random() < 0.5 ? 92 : 48 });
}

export function skyMeteorShower() {
  if (!cv) return;
  for (let i = 0; i < 28; i++) setTimeout(() => meteor(true), i * 110 + Math.random() * 200);
}
export function moonRect() { return moon; }

function draw(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  const dark = isDark();
  ctx.clearRect(0, 0, W, H);
  const sy = scrollY * 0.04;
  if (dark) {
    for (const s of stars) {
      const tw = reduced() ? 0.8 : 0.55 + 0.45 * Math.sin(s.p + t / 1000 * s.s);
      const y = ((s.y - sy * s.depth) % H + H) % H;
      ctx.fillStyle = `hsla(${s.hue}, ${s.hue === 250 ? 60 : 85}%, ${s.hue === 250 ? 92 : 70}%, ${tw * (0.35 + s.depth * 0.6)})`;
      ctx.fillRect(s.x, y, s.r, s.r);
    }
    // the moon: moonstone blue with a soft halo
    const g = ctx.createRadialGradient(moon.x, moon.y, moon.r * 0.6, moon.x, moon.y, moon.r * 3.2);
    g.addColorStop(0, 'rgba(154, 216, 255, 0.22)'); g.addColorStop(1, 'rgba(154, 216, 255, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(moon.x, moon.y, moon.r * 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#cfeaff'; ctx.beginPath(); ctx.arc(moon.x, moon.y, moon.r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(120, 170, 220, 0.35)';
    for (const [dx, dy, rr] of [[-0.3, -0.2, 0.18], [0.25, 0.25, 0.12], [0.1, -0.4, 0.08], [-0.15, 0.35, 0.1]]) {
      ctx.beginPath(); ctx.arc(moon.x + dx * moon.r, moon.y + dy * moon.r, rr * moon.r, 0, 7); ctx.fill();
    }
    if (!reduced()) {
      if (t > nextMeteor) { meteor(false); nextMeteor = t + rand(9000, 17000); }
    }
  } else {
    for (const s of stars) {
      if (s.r < 1) continue;
      const y = ((s.y - sy * s.depth) % H + H) % H;
      ctx.fillStyle = `rgba(120, 100, 200, ${0.05 + s.depth * 0.06})`;
      ctx.beginPath(); ctx.arc(s.x, y, s.r * 2.2, 0, 7); ctx.fill();
    }
  }
  for (const m of meteors) {
    m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt;
    const k = 1 - m.life / m.max;
    if (k <= 0) continue;
    const tail = 0.12;
    const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * tail, m.y - m.vy * tail);
    grad.addColorStop(0, `hsla(${m.hue}, 95%, ${dark ? 75 : 45}%, ${k})`); grad.addColorStop(1, `hsla(${m.hue}, 95%, 70%, 0)`);
    ctx.strokeStyle = grad; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * tail, m.y - m.vy * tail); ctx.stroke();
    ctx.fillStyle = `hsla(${m.hue}, 100%, 92%, ${k})`; ctx.beginPath(); ctx.arc(m.x, m.y, 2.2, 0, 7); ctx.fill();
  }
  meteors = meteors.filter(m => m.life < m.max);
  raf = requestAnimationFrame(draw);
}

export function startSky(canvas) {
  cv = canvas;
  ctx = cv.getContext('2d');
  const b = document.createElement('button');
  b.id = 'moon-btn';
  b.setAttribute('aria-hidden', 'true');
  b.tabIndex = -1;
  Object.assign(b.style, { position: 'fixed', zIndex: 2, border: 0, background: 'transparent', borderRadius: '50%', padding: 0, cursor: 'pointer' });
  document.body.append(b);
  const vis = () => (b.style.display = isDark() ? 'block' : 'none');
  addEventListener('cc-theme', vis);
  vis();
  addEventListener('resize', resize);
  resize();
  nextMeteor = performance.now() + 5000;
  raf = requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(draw); }
  });
}
