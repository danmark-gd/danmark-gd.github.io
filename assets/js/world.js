// The world behind every page (16.12.2026, the owner: "in the background, morning and night, a Minecraft landscape with
// the cosmic cannon standing in the sky"). A pixel world drawn at a quarter of the screen's resolution and scaled up with
// crisp pixels: a sky with a square sun (morning, light theme) or a square moon and stars (night, dark theme), blocky
// clouds, three layers of block hills (the radiant wastes far away, grass near), and on a floating island the Cosmic
// Cannon, which fires now and then. Snow and a holiday tree from 15 December to 14 January (as the mod's own New Year
// windows), fireflies at night, meteors, rain and snow on demand. Every picture is drawn here; nothing is the game's.
import { isDark, reduced } from './core.js';

let cv, ctx, W = 0, H = 0, S = 4, raf = 0, last = 0, frameAt = 0, dark = null, mix = 0;
let layers = [], stars = [], clouds = [], fireflies = [], meteors = [], shots = [], flakes = [], drops = [], puffs = [];
let island = null, sunAt = { x: 0, y: 0 }, islandAt = { x: 0, y: 0 }, moon = { x: 0, y: 0, r: 0 }, nextShot = 0, nextMeteor = 0, weather = 'clear', snowAuto = false, drift = 0;
const listeners = new Set();

/** New Year time, as in the mod: 15 December to 14 January. */
export function holiday(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return (m === 11 && day >= 15) || (m === 0 && day <= 14);
}

// ------------------------------------------------------------------ tiny helpers
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const noise1 = (x, s) => {
  const i = Math.floor(x), f = x - i, a = hash(i, 0, s), b = hash(i + 1, 0, s);
  return a + (b - a) * (f * f * (3 - 2 * f));
};
const lerp = (a, b, k) => a + (b - a) * k;
const rgb = (c, k = 1) => `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;
const lerpC = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// palettes: morning and night
const SKY = {
  day: [[120, 168, 255], [168, 204, 255], [255, 214, 170]],
  night: [[10, 8, 30], [26, 16, 62], [58, 30, 96]],
};

// ------------------------------------------------------------------ the blocks: drawn pixel by pixel into small tiles
function tile(kind, n, seed, night, snow) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const K = night ? 0.5 : 1;
  const px = (x, y, col) => { g.fillStyle = rgb(col, K); g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = hash(x, y, seed);
      let col;
      if (kind === 'grass' || kind === 'wastes') {
        const lip = y < Math.max(2, Math.round(n * 0.28)) - (hash(x, 9, seed) < 0.4 ? 1 : 0);
        if (lip) col = snow ? (r < 0.2 ? [214, 226, 240] : [244, 248, 255]) : kind === 'grass' ? (r < 0.25 ? [86, 150, 44] : r < 0.5 ? [104, 176, 52] : [96, 164, 48])
          : (r < 0.3 ? [120, 70, 200] : [146, 96, 228]);
        else col = r < 0.15 ? [96, 64, 40] : r < 0.3 ? [140, 98, 64] : [122, 84, 54];
        if (kind === 'wastes' && !lip && r > 0.93) col = [170, 236, 84];
      } else if (kind === 'dirt') col = r < 0.15 ? [96, 64, 40] : r < 0.3 ? [140, 98, 64] : [122, 84, 54];
      else if (kind === 'stone') col = r < 0.2 ? [104, 104, 112] : r < 0.4 ? [140, 140, 148] : [124, 124, 132];
      else if (kind === 'far') col = night ? [40, 28, 84] : [146, 156, 214];
      px(x, y, col);
    }
  }
  return c;
}

// one layer of hills: blocks of size n (world pixels), height from noise; returns an offscreen canvas twice the width
function hills({ n, base, amp, freq, seed, top, under, trees, flowers, night, snow, tree }) {
  const cols = Math.ceil((W * 2) / n) + 2, w = cols * n;
  const c = document.createElement('canvas');
  c.width = w; c.height = H;
  const g = c.getContext('2d');
  const tTop = tile(top, n, seed, night, snow), tUnder = tile(under, n, seed + 1, night, false);
  const heights = [];
  for (let i = 0; i < cols; i++) {
    // seamless over the doubled width: the noise of a circle
    const a = (i / cols) * Math.PI * 2;
    const v = noise1(Math.cos(a) * freq + 50, seed) * 0.6 + noise1(Math.sin(a) * freq + 80, seed + 7) * 0.4;
    heights.push(Math.round((base + v * amp) / n));
  }
  for (let i = 0; i < cols; i++) {
    const hb = heights[i];
    for (let j = 0; j < hb; j++) g.drawImage(j === hb - 1 ? tTop : tUnder, i * n, H - (j + 1) * n);
  }
  // flowers and tall grass on the near layer, trees here and there
  for (let i = 0; i < cols; i++) {
    const y = H - heights[i] * n, x = i * n, r = hash(i, 3, seed);
    if (flowers && r < 0.22) {
      const col = [[255, 214, 64], [255, 90, 110], [180, 120, 255], [120, 200, 255]][Math.floor(r * 18) % 4];
      g.fillStyle = rgb([70, 140, 40], night ? 0.5 : 1); g.fillRect(x + n / 2, y - 3, 1, 3);
      g.fillStyle = rgb(col, night ? 0.6 : 1); g.fillRect(x + n / 2 - 1, y - 5, 3, 2);
    } else if (flowers && r < 0.4) {
      g.fillStyle = rgb([84, 160, 46], night ? 0.5 : 1);
      g.fillRect(x + 2, y - 2, 1, 2); g.fillRect(x + 4, y - 3, 1, 3); g.fillRect(x + 6, y - 2, 1, 2);
    }
    if (trees && hash(i, 5, seed) < trees && i > 1 && i < cols - 2) {
      const th = 3 + Math.floor(hash(i, 6, seed) * 3), K = night ? 0.5 : 1;
      g.fillStyle = rgb([102, 72, 44], K); g.fillRect(x + n / 2 - 1, y - th * n / 2, 2, th * n / 2);
      const leaf = tree === 'wastes' ? [124, 70, 200] : [52, 128, 40], leaf2 = tree === 'wastes' ? [150, 96, 228] : [70, 150, 52];
      const cy = y - th * n / 2;
      for (let a = -2; a <= 2; a++) for (let b = 0; b < 3; b++) {
        if ((Math.abs(a) === 2 && b !== 1) || (b === 2 && Math.abs(a) > 1)) continue;
        g.fillStyle = rgb(hash(a, b, i + seed) < 0.3 ? leaf2 : leaf, K);
        g.fillRect(x + n / 2 + a * n / 2 - n / 4, cy - (b + 1) * n / 2, n / 2, n / 2);
      }
      if (snow) { g.fillStyle = rgb([244, 248, 255], K); g.fillRect(x + n / 2 - n * 0.75, cy - n * 1.5, n * 1.5, 1); }
    }
  }
  return { c, w, heights, n };
}

// the floating island and the Cosmic Cannon on it: the mod's real cannon block (its icon, drawn from the mod's own model)
const cannonImg = new Image();
cannonImg.src = 'img/icon/cannon.png';
cannonImg.onload = () => { if (cv) build(); };
function makeIsland(night) {
  const small = W < 200, n = small ? 4 : 5, cols = small ? 7 : 9, size = small ? 30 : 44;
  const c = document.createElement('canvas');
  c.width = cols * n + 8; c.height = size + 6 * n + 4;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const grass = tile('grass', n, 31, night, holiday() || weather === 'snow'), dirt = tile('dirt', n, 32, night), stone = tile('stone', n, 33, night);
  const ox = 4, oy = size - 6;
  for (let i = 0; i < cols; i++) {
    g.drawImage(grass, ox + i * n, oy);
    const depth = 1 + Math.round((1 - Math.abs(i - (cols - 1) / 2) / (cols / 2)) * 4);
    for (let j = 1; j <= depth; j++) g.drawImage(j < 2 ? dirt : stone, ox + i * n, oy + j * n);
  }
  const cx = ox + Math.round((cols * n - size) / 2), cy = oy - size + Math.round(size * 0.22);
  if (cannonImg.complete && cannonImg.naturalWidth) {
    if (night) { g.globalAlpha = 0.85; }
    g.drawImage(cannonImg, cx, cy, size, size);
    g.globalAlpha = 1;
  }
  return { c, muzzle: { x: cx + Math.round(size * 0.42), y: cy + Math.round(size * 0.36) }, w: c.width, h: c.height };
}

function build() {
  const night = dark;
  const snow = holiday() || weather === 'snow';
  layers = [
    { ...hills({ n: 4, base: H * 0.1, amp: H * 0.07, freq: 2.2, seed: 11, top: 'far', under: 'far', night }), speed: 0.6 },
    { ...hills({ n: 5, base: H * 0.06, amp: H * 0.06, freq: 3, seed: 21, top: 'wastes', under: 'dirt', trees: 0.1, tree: 'wastes', night, snow }), speed: 1.5 },
    { ...hills({ n: 6, base: H * 0.02, amp: H * 0.05, freq: 4, seed: 41, top: 'grass', under: 'dirt', trees: 0.06, flowers: true, night, snow }), speed: 3 },
  ];
  island = makeIsland(night);
  stars = Array.from({ length: Math.round(W * H / 260) }, (_, i) => ({ x: hash(i, 1, 7) * W, y: hash(i, 2, 7) * H * 0.7, p: hash(i, 3, 7) * 6.3,
    s: 0.5 + hash(i, 4, 7) * 1.5, big: hash(i, 5, 7) < 0.08 }));
  clouds = Array.from({ length: Math.max(4, Math.round(W / 70)) }, (_, i) => ({ x: hash(i, 1, 9) * W * 1.4, y: 8 + hash(i, 2, 9) * H * 0.32,
    w: 3 + Math.floor(hash(i, 3, 9) * 6), h: 1 + Math.floor(hash(i, 4, 9) * 2), v: 0.6 + hash(i, 5, 9) * 1.2, cells: i }));
  fireflies = Array.from({ length: 24 }, (_, i) => ({ x: hash(i, 1, 13) * W, y: H - 10 - hash(i, 2, 13) * H * 0.2, p: hash(i, 3, 13) * 6 }));
  const rail = innerWidth >= 900 ? Math.ceil(264 / S) : 0;
  const mx = Math.round(rail + (W - rail) * 0.56);
  sunAt = { x: mx, y: 12 };
  placeMoon();
  islandAt = { x: W - island.w - 4, y: 2 };
  placeMoonButton();
}

function placeMoon() {
  const rail = innerWidth >= 900 ? Math.ceil(264 / S) : 0;
  const p = nightProgress();
  const x = Math.round(rail + 10 + (W - rail - 20) * (0.08 + 0.84 * p));
  const y = Math.round(10 + Math.min(H * 0.35, 40) * (1 - Math.sin(Math.PI * p)));
  moon = { x, y, r: 7 };
}

function placeMoonButton() {
  placeMoon();
  const b = document.getElementById('moon-btn');
  if (!b) return;
  const r = (moon.r + 3) * S;
  Object.assign(b.style, { left: moon.x * S - r + 'px', top: moon.y * S - r + 'px', width: r * 2 + 'px', height: r * 2 + 'px', display: realNight() ? 'block' : 'none' });
}

function resize() {
  const small = innerWidth < 720;
  S = small ? 3 : 4;
  W = Math.ceil(innerWidth / S); H = Math.ceil(innerHeight / S);
  cv.width = W; cv.height = H;
  ctx.imageSmoothingEnabled = false;
  build();
}

// ------------------------------------------------------------------ what moves
function cloud(cl, t, k) {
  const day = 1 - k;
  ctx.fillStyle = `rgba(${Math.round(lerp(255, 120, k))},${Math.round(lerp(255, 96, k))},${Math.round(lerp(255, 170, k))},${0.55 * day + 0.25 * k})`;
  const x = ((cl.x + t * cl.v) % (W * 1.4)) - W * 0.2;
  for (let i = 0; i < cl.w; i++) for (let j = 0; j < cl.h; j++) {
    if (hash(i, j, cl.cells) < 0.18 && i > 0 && i < cl.w - 1) continue;
    ctx.fillRect(Math.round(x + i * 4), Math.round(cl.y + j * 4), 4, 4);
  }
}

function sun(t) {
  const x = sunAt.x, y = Math.round(sunAt.y + Math.sin(t * 0.05) * 1.5);
  ctx.fillStyle = 'rgba(255,240,170,0.25)'; ctx.fillRect(x - 10, y - 10, 20, 20);
  ctx.fillStyle = '#fff3a8'; ctx.fillRect(x - 7, y - 7, 14, 14);
  ctx.fillStyle = '#ffe066'; ctx.fillRect(x - 5, y - 5, 10, 10);
  ctx.fillStyle = '#fff9d6'; ctx.fillRect(x - 3, y - 3, 4, 4);
}

// 17.12.2026: the eclipse secret used to turn the whole sky green (a hue filter); now the moon's dark disc slides over
// the sun, a ring of light round it at the middle, and the sky dims (site.css .egg-eclipse)
let eclipseAt = 0;
const ECLIPSE_MS = 9000;
export function startEclipse() { eclipseAt = performance.now(); }
function eclipse(now) {
  const u = (now - eclipseAt) / ECLIPSE_MS;
  if (u >= 1) { eclipseAt = 0; return; }
  const x = sunAt.x, y = sunAt.y, R = 9;
  ctx.fillStyle = 'rgba(255,240,170,0.25)'; ctx.fillRect(x - R - 4, y - R - 4, (R + 4) * 2, (R + 4) * 2);
  ctx.fillStyle = '#fff3a8'; ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.fillStyle = '#ffe066'; ctx.fillRect(x - R + 2, y - R + 2, R * 2 - 4, R * 2 - 4);
  const off = Math.round((0.5 - Math.min(1, u * 1.25)) * 2 * (R * 2 + 4));        // from the right, past the middle
  const full = Math.max(0, 1 - Math.abs(off) / 3);
  if (full > 0) {                                                                    // the corona at totality
    ctx.fillStyle = `rgba(255,250,230,${0.55 * full})`;
    ctx.fillRect(x - R - 3, y - R - 3, (R + 3) * 2, 2); ctx.fillRect(x - R - 3, y + R + 1, (R + 3) * 2, 2);
    ctx.fillRect(x - R - 3, y - R - 3, 2, (R + 3) * 2); ctx.fillRect(x + R + 1, y - R - 3, 2, (R + 3) * 2);
  }
  ctx.save();                                    // the moon shows only where it covers the sun and its glow
  ctx.beginPath(); ctx.rect(x - R - 4, y - R - 4, (R + 4) * 2, (R + 4) * 2); ctx.clip();
  ctx.fillStyle = '#0d0a1c'; ctx.fillRect(x - R + off, y - R, R * 2, R * 2);
  ctx.restore();
}

function drawMoon() {
  const { x, y, r } = moon;
  ctx.fillStyle = 'rgba(154,216,255,0.16)'; ctx.fillRect(x - r - 5, y - r - 5, r * 2 + 10, r * 2 + 10);
  ctx.fillStyle = '#dff1ff'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = '#a9c9e6';
  for (const [dx, dy, s] of [[-4, -3, 3], [2, 1, 2], [-1, 3, 2], [3, -4, 1]]) ctx.fillRect(x + dx, y + dy, s, s);
  // the phase: the unlit part is the sky's own dark colour (a square moon still waxes and wanes)
  const age = moonAge(), f = age / 29.530588853;            // 0 new .. 0.5 full .. 1 new
  const lit = 1 - Math.abs(f - 0.5) * 2;                    // 0 new .. 1 full
  const cols = Math.round((1 - lit) * r * 2);
  if (cols > 0) {
    ctx.fillStyle = 'rgba(16,20,48,0.88)';
    if (f < 0.5) ctx.fillRect(x - r, y - r, cols, r * 2);   // waxing: lit on the right
    else ctx.fillRect(x + r - cols, y - r, cols, r * 2);    // waning: lit on the left
  }
}

function fire(now) {
  if (!island) return;
  const ix = islandAt.x, iy = Math.round(islandAt.y + Math.sin(now / 1600) * 2);
  const mx = ix + island.muzzle.x, my = iy + island.muzzle.y;
  shots.push({ x: mx, y: my, vx: 30 + Math.random() * 30, vy: -110 - Math.random() * 40, life: 0 });
  for (let i = 0; i < 10; i++) puffs.push({ x: mx, y: my, vx: (Math.random() - 0.3) * 30, vy: (Math.random() - 0.6) * 30, life: 0, max: 0.6 + Math.random() * 0.5 });
  listeners.forEach(f => { try { f('shot'); } catch (e) { /* fine */ } });
}

export function skyMeteorShower() {
  for (let i = 0; i < 36; i++) setTimeout(() => meteor(true), i * 90 + Math.random() * 160);
}
function meteor(big) {
  meteors.push({ x: W * (0.3 + Math.random() * 0.9), y: -4 - Math.random() * H * 0.2, vx: -(60 + Math.random() * 60) * (big ? 1.3 : 1),
    vy: 40 + Math.random() * 40, life: 0, max: 1.4 + Math.random(), hue: Math.random() < 0.5 ? [170, 236, 84] : [255, 200, 90] });
}
// 17.12.2026, the owner: "the moon only at night - real night, by the real clock - rising somewhere in the background,
// and it can be pressed only then". Night is 20:00-06:00 on the visitor's own clock (?night=1 / ?night=0 force it, for
// films and tests); the moon crosses the sky over those ten hours, low at dusk, high at midnight, low at dawn, and wears
// the real phase of the moon for the date.
export function realNight(d = new Date()) {
  const f = new URLSearchParams(location.search).get('night');
  if (f === '1') return true;
  if (f === '0') return false;
  const h = d.getHours();
  return h >= 20 || h < 6;
}
function nightProgress(d = new Date()) {
  const f = new URLSearchParams(location.search).get('night');
  if (f === '1') return 0.42;
  const h = d.getHours() + d.getMinutes() / 60;
  return Math.max(0, Math.min(1, ((h >= 20 ? h - 20 : h + 4)) / 10));
}
// the moon's age in days (0 new, ~14.8 full) from a known new moon (6 Jan 2000 18:14 UTC)
export function moonAge(d = new Date()) {
  const syn = 29.530588853, days = (d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5;
  return ((days % syn) + syn) % syn;
}
export function moonUp() { return realNight(); }
export function moonRect() { return { x: moon.x * S, y: moon.y * S, r: moon.r * S }; }
export function islandRect() { return island ? { x: islandAt.x * S, y: islandAt.y * S, w: island.w * S, h: island.h * S } : null; }
export function setWeather(kind) { weather = kind; build(); }
export function getWeather() { return weather; }
export function fireCannon() { fire(performance.now()); }
export function onWorld(f) { listeners.add(f); return () => listeners.delete(f); }

function draw(now) {
  raf = requestAnimationFrame(draw);
  if (now - frameAt < 33) return;            // 30 frames a second is plenty for pixels
  frameAt = now;
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  const d = isDark();
  if (d !== dark) { dark = d; build(); }
  mix += ((dark ? 1 : 0) - mix) * Math.min(1, dt * 2);
  const t = now / 1000, k = mix;
  // the sky in bands, as the game's sky looks from the ground
  const bands = 18;
  for (let i = 0; i < bands; i++) {
    const v = i / (bands - 1);
    const day = v < 0.7 ? lerpC(SKY.day[0], SKY.day[1], v / 0.7) : lerpC(SKY.day[1], SKY.day[2], (v - 0.7) / 0.3);
    const night = v < 0.7 ? lerpC(SKY.night[0], SKY.night[1], v / 0.7) : lerpC(SKY.night[1], SKY.night[2], (v - 0.7) / 0.3);
    ctx.fillStyle = rgb(lerpC(day, night, k));
    ctx.fillRect(0, Math.floor(i * H / bands), W, Math.ceil(H / bands) + 1);
  }
  if (k > 0.05) {
    for (const s of stars) {
      const a = k * (reduced() ? 0.8 : 0.45 + 0.55 * Math.sin(s.p + t * s.s));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.big ? 2 : 1, s.big ? 2 : 1);
    }
  }
  const nightNow = realNight();
  if (eclipseAt) eclipse(now);                  // the secret: the sun and the moon meet (any hour, any theme)
  else if (nightNow) { ctx.globalAlpha = 0.55 + 0.45 * k; drawMoon(); ctx.globalAlpha = 1; }
  else if (k < 0.95) { ctx.globalAlpha = 1 - k; sun(t); ctx.globalAlpha = 1; }
  for (const cl of clouds) cloud(cl, reduced() ? 0 : t * 3, k);
  // meteors
  if (!reduced() && dark && now > nextMeteor) { meteor(false); nextMeteor = now + 7000 + Math.random() * 9000; }
  for (const m of meteors) {
    m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt;
    const a = Math.max(0, 1 - m.life / m.max);
    for (let j = 0; j < 8; j++) {
      ctx.fillStyle = `rgba(${m.hue[0]},${m.hue[1]},${m.hue[2]},${a * (1 - j / 8)})`;
      ctx.fillRect(Math.round(m.x - m.vx * 0.02 * j), Math.round(m.y - m.vy * 0.02 * j), j ? 1 : 2, j ? 1 : 2);
    }
  }
  meteors = meteors.filter(m => m.life < m.max);
  // the island with the cannon, bobbing a little
  const ix = islandAt.x, iy = Math.round(islandAt.y + (reduced() ? 0 : Math.sin(now / 1600) * 2));
  if (island) {
    ctx.drawImage(island.c, ix, iy);
    if (!reduced() && now > nextShot) { if (nextShot) fire(now); nextShot = now + 6000 + Math.random() * 8000; }
  }
  for (const s of shots) {
    s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 10 * dt;
    for (let j = 0; j < 6; j++) {
      ctx.fillStyle = `rgba(190,250,110,${1 - j / 6})`;
      ctx.fillRect(Math.round(s.x - s.vx * 0.015 * j), Math.round(s.y - s.vy * 0.015 * j), j ? 2 : 3, j ? 2 : 3);
    }
  }
  shots = shots.filter(s => s.y > -20 && s.x < W + 20);
  for (const p of puffs) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.fillStyle = `rgba(230,230,240,${Math.max(0, 1 - p.life / p.max) * 0.8})`;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
  }
  puffs = puffs.filter(p => p.life < p.max);
  // the hills, far to near, drifting like the game's title panorama
  drift += reduced() ? 0 : dt;
  for (const L of layers) {
    const off = Math.round((drift * L.speed) % L.w);
    ctx.drawImage(L.c, -off, 0); if (L.w - off < W) ctx.drawImage(L.c, -off + L.w, 0);
  }
  // fireflies at night
  if (k > 0.3 && !reduced()) for (const f of fireflies) {
    const x = (f.x + Math.sin(t * 0.7 + f.p) * 6 + W) % W, y = f.y + Math.cos(t * 0.9 + f.p) * 3;
    ctx.fillStyle = `rgba(190,250,110,${k * (0.4 + 0.6 * Math.abs(Math.sin(t * 2 + f.p)))})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  // snow (New Year or /weather snow) and rain
  const snowing = (holiday() && weather !== 'clear-forced') || weather === 'snow';
  if (snowing && !reduced()) {
    if (flakes.length < W / 3) flakes.push({ x: Math.random() * W, y: -2, v: 8 + Math.random() * 10, p: Math.random() * 6 });
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const f of flakes) { f.y += f.v * dt; f.x += Math.sin(t + f.p) * 0.2; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); }
    flakes = flakes.filter(f => f.y < H);
  } else flakes = [];
  if (weather === 'rain' && !reduced()) {
    if (drops.length < W) for (let i = 0; i < 6; i++) drops.push({ x: Math.random() * W * 1.2, y: -4, v: 160 + Math.random() * 60 });
    ctx.fillStyle = dark ? 'rgba(140,160,255,0.6)' : 'rgba(70,100,200,0.5)';
    for (const r of drops) { r.y += r.v * dt; r.x -= r.v * dt * 0.15; ctx.fillRect(Math.round(r.x), Math.round(r.y), 1, 3); }
    drops = drops.filter(r => r.y < H);
  } else drops = [];
}

export function startSky(canvas) {
  cv = canvas;
  ctx = cv.getContext('2d');
  cv.classList.add('px');
  const b = document.createElement('button');
  b.id = 'moon-btn';
  b.setAttribute('aria-hidden', 'true');
  b.tabIndex = -1;
  Object.assign(b.style, { position: 'fixed', zIndex: 2, border: 0, background: 'transparent', padding: 0, cursor: 'pointer' });
  document.body.append(b);
  addEventListener('cc-theme', () => { dark = null; });
  addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });
  dark = isDark();
  resize();
  nextShot = performance.now() + 3500;
  nextMeteor = performance.now() + 4000;
  raf = requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(draw); }
  });
  setInterval(placeMoonButton, 1000);
}
