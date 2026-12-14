// Arcade games on the mod's own numbers: the cannon, the boomerang hammer, the luminite glove and the starfall.
// Each returns a cleanup. Ticks are the game's (20 a second); distances are blocks.
import { el, t, lang, store, toast, achieve, count, clamp, rand, pick, css, isDark } from '../core.js';
import { beep } from '../eggs.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
export function best(id) { return store.get('best', {})[id]; }
export function setBest(id, v, lower = false) {
  const b = store.get('best', {});
  if (b[id] == null || (lower ? v < b[id] : v > b[id])) { b[id] = v; store.set('best', b); return true; }
  return false;
}

/** A sharp canvas of W×H logical pixels. */
function surface(W, H, label) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const canvas = el('canvas', { width: Math.round(W * dpr), height: Math.round(H * dpr), 'aria-label': label, role: 'img', tabindex: '0' });
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.imageSmoothingEnabled = false;
  const at = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  return { canvas, ctx, at };
}
/** Fixed 20 ticks a second, drawn every frame. */
function loop(st, tick, draw) {
  let alive = true, acc = 0, last = performance.now();
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!st.paused) { acc += dt * 20 * (st.speed || 1); let n = 0; while (acc >= 1 && n < 80) { tick(); acc -= 1; n++; } }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => { alive = false; };
}
const imgs = {};
function icon(name) { if (!imgs[name]) { const i = new Image(); i.src = `img/icon/${name}.png`; imgs[name] = i; } return imgs[name]; }
function drawIcon(ctx, name, x, y, size) { const i = icon(name); if (i.complete && i.naturalWidth) ctx.drawImage(i, Math.round(x - size / 2), Math.round(y - size / 2), size, size); }
const theme = () => ({ bg: css('--surface-2') || '#1b1536', ink: css('--ink') || '#eeeaff', muted: css('--muted') || '#9a90c0', lum: css('--lum') || '#aaec54',
  line: css('--line') || 'rgba(255,255,255,.1)', dark: isDark() });
function keys(map) {
  const h = e => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && e.key !== 'Escape') return;
    const f = map[e.key] || map[e.key.toLowerCase()];
    if (f) { e.preventDefault(); f(e); }
  };
  addEventListener('keydown', h);
  return () => removeEventListener('keydown', h);
}
function range(label, min, max, step, value, on, fmt = v => v) {
  const out = el('output', fmt(value));
  const input = el('input', { type: 'range', min, max, step, value, oninput: e => { out.textContent = fmt(+e.target.value); on(+e.target.value); } });
  return { node: el('label.slider', el('span', label), input, out), input, set(v) { input.value = v; out.textContent = fmt(v); } };
}
const hearts = (hp, max = 20) => '♥'.repeat(Math.ceil(Math.max(0, hp) / 2)) + '♡'.repeat(Math.max(0, Math.ceil(max / 2) - Math.ceil(Math.max(0, hp) / 2)));

// ===================================================================== the cannon
const MODES = [
  { id: 'planet', color: '#FF8A3D', r: 5, shells: 1, name: ['Падение планеты', 'Planet Fall', 'Gezegen Düşüşü'] },
  { id: 'stars', color: '#FFD36B', r: 2.6, shells: 3, spread: 0.07, name: ['Десять звёзд', 'Ten Stars', 'On Yıldız'] },
  { id: 'fire', color: '#FF4A1C', r: 3.2, shells: 1, burn: 80, name: ['Огненная сингулярность', 'Fire Singularity', 'Ateş Tekilliği'] },
  { id: 'black_hole', color: '#9C6BFF', r: 2.5, shells: 1, pull: 12, name: ['Чёрная дыра', 'Black Hole', 'Kara Delik'] },
  { id: 'meteors', color: '#FF7A3C', r: 2.2, shells: 5, spread: 0.1, name: ['Метеоритный дождь', 'Meteor Shower', 'Meteor Yağmuru'] },
  { id: 'cryo', color: '#8FE3FF', r: 3.5, shells: 1, freeze: 6, name: ['Крио-нова', 'Cryo Nova', 'Kriyo Nova'] },
  { id: 'storm', color: '#7FA8FF', r: 2.5, shells: 1, chain: 18, name: ['Ионная буря', 'Ion Storm', 'İyon Fırtınası'] },
];
export function cannon(view) {
  view.classList.add('wide');
  const W = 960, H = 480, PX = 8, G = 0.05;          // 120 × 60 blocks; an arrow's gravity and drag
  const { canvas, ctx, at } = surface(W, H, S('Пушка', 'Cannon', 'Top'));
  const ground = x => 7 + 2.5 * Math.sin(x / 9) + (x > 50 ? 5 * Math.sin((x - 50) / 15) : 0);
  const gun = { x: 6, y: ground(6) + 1.2 };
  const st = { mode: MODES[0], angle: 42, power: 2.4, wind: 0, shells: [], fx: [], fires: [], targets: [], hits: 0, shots: 0, wave: 0, paused: false, aiming: false };
  const sx = x => x * PX, sy = y => H - y * PX;
  function wave() {
    st.wave++;
    st.wind = st.wave === 1 ? 0 : rand(-1, 1) * Math.min(0.006, 0.0015 * st.wave);
    st.targets = Array.from({ length: 3 }, () => ({ x: rand(35, 112), dir: pick([-1, 1]), speed: rand(0.02, 0.05) * (1 + st.wave * 0.12), alive: true, frozen: 0, pull: null }));
    hud();
  }
  function fire() {
    if (st.shells.length) return;
    st.shots++;
    const n = st.mode.shells;
    for (let i = 0; i < n; i++) {
      const a = st.angle * Math.PI / 180 + (n === 1 ? 0 : (i - (n - 1) / 2) * st.mode.spread);
      const v = st.power * (n === 1 ? 1 : 1 - Math.abs(i - (n - 1) / 2) * 0.03);
      st.shells.push({ x: gun.x + Math.cos(a) * 2.2, y: gun.y + Math.sin(a) * 2.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, trail: [] });
    }
    beep(90, 0.18, 0, 'square', 0.07); beep(60, 0.25, 0.04, 'sawtooth', 0.05);
    hud();
  }
  function hit(tg) {
    if (!tg.alive) return;
    tg.alive = false;
    st.hits++;
    const total = count('gunner');
    if (total >= 5) achieve('gunner');
    if (setBest('cannon', st.hits)) bestOut.textContent = st.hits;
    beep(520, 0.08, 0, 'triangle', 0.06); beep(780, 0.1, 0.06, 'triangle', 0.05);
    if (st.targets.every(x => !x.alive)) setTimeout(wave, 900);
    hud();
  }
  function explode(x, y) {
    const m = st.mode;
    st.fx.push({ x, y, t: 0, r: m.r, color: m.color });
    beep(70, 0.3, 0, 'sawtooth', 0.06);
    for (const tg of st.targets) {
      if (!tg.alive) continue;
      const d = Math.abs(tg.x - x);
      if (m.pull && d <= m.pull) tg.pull = { x, t: 0 };
      else if (d <= m.r + 0.6) hit(tg);
      if (m.freeze && d <= m.r + m.freeze) tg.frozen = 120;
    }
    if (m.burn) st.fires.push({ x0: x - m.r, x1: x + m.r, t: m.burn });
    if (m.chain) {
      const first = st.targets.filter(tg => !tg.alive && Math.abs(tg.x - x) <= m.r + 0.6)[0];
      if (first) {
        const next = st.targets.filter(tg => tg.alive && Math.abs(tg.x - x) <= m.chain).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
        if (next) { st.fx.push({ x, y, x2: next.x, y2: ground(next.x) + 1, t: 0, bolt: true, color: m.color }); hit(next); }
      }
    }
  }
  function tick() {
    for (const s of st.shells) {
      s.trail.push([s.x, s.y]); if (s.trail.length > 40) s.trail.shift();
      s.x += s.vx; s.y += s.vy;
      s.vx = s.vx * 0.99 + st.wind; s.vy = s.vy * 0.99 - G;
      if (s.x < -2 || s.x > 124) s.dead = true;
      else if (s.y <= ground(s.x)) { s.dead = true; explode(s.x, ground(s.x)); }
    }
    st.shells = st.shells.filter(s => !s.dead);
    for (const tg of st.targets) {
      if (!tg.alive) continue;
      if (tg.pull) {
        tg.x += (tg.pull.x - tg.x) * 0.15;
        if (++tg.pull.t > 18) { hit(tg); st.fx.push({ x: tg.pull.x, y: ground(tg.pull.x), t: 0, r: 2, color: '#9C6BFF' }); }
        continue;
      }
      if (tg.frozen > 0) { tg.frozen--; continue; }
      tg.x += tg.dir * tg.speed;
      if (tg.x < 30 || tg.x > 116) tg.dir *= -1;
      if (st.fires.some(f => tg.x >= f.x0 && tg.x <= f.x1)) hit(tg);
    }
    for (const f of st.fires) f.t--;
    st.fires = st.fires.filter(f => f.t > 0);
    for (const f of st.fx) f.t++;
    st.fx = st.fx.filter(f => f.t < 26);
  }
  function draw() {
    const th = theme();
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (th.dark) { sky.addColorStop(0, '#120d29'); sky.addColorStop(1, '#2a1f55'); } else { sky.addColorStop(0, '#cfe6ff'); sky.addColorStop(1, '#f2f0fa'); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // the ground: the Radiant Wastes' purple grass
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= 120; x += 0.5) ctx.lineTo(sx(x), sy(ground(x)));
    ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = th.dark ? '#2b2154' : '#cbbff0'; ctx.fill();
    ctx.strokeStyle = th.dark ? '#8f6bf0' : '#7d5fdc'; ctx.lineWidth = 3; ctx.stroke();
    for (const f of st.fires) { ctx.fillStyle = `rgba(255,90,30,${0.35 + 0.25 * Math.sin(f.t)})`; for (let x = f.x0; x < f.x1; x += 0.5) ctx.fillRect(sx(x), sy(ground(x)) - 6 - Math.random() * 6, 4, 6); }
    // the aim: where the first ticks go (no wind in the hint)
    if (!st.shells.length) {
      let x = gun.x, y = gun.y, a = st.angle * Math.PI / 180, vx = Math.cos(a) * st.power, vy = Math.sin(a) * st.power;
      ctx.fillStyle = th.muted;
      for (let i = 0; i < 16; i++) { x += vx; y += vy; vx *= 0.99; vy = vy * 0.99 - G; if (i % 2) { ctx.beginPath(); ctx.arc(sx(x), sy(y), 2.5, 0, 7); ctx.fill(); } }
    }
    // the cannon
    ctx.save(); ctx.translate(sx(gun.x), sy(gun.y)); ctx.rotate(-st.angle * Math.PI / 180);
    ctx.fillStyle = th.dark ? '#c9c2ec' : '#3a2f66'; ctx.fillRect(-6, -7, 30, 14); ctx.fillStyle = st.mode.color; ctx.fillRect(18, -8, 8, 16);
    ctx.restore();
    ctx.fillStyle = th.dark ? '#7a70a8' : '#5a4f8a'; ctx.fillRect(sx(gun.x) - 14, sy(gun.y) - 2, 28, 14);
    // walkers: little radioactive zombies
    for (const tg of st.targets) {
      if (!tg.alive) continue;
      const x = sx(tg.x), y = sy(ground(tg.x));
      ctx.fillStyle = tg.frozen ? '#bfefff' : '#3f8f5a'; ctx.fillRect(x - 6, y - 34, 12, 12);
      ctx.fillStyle = tg.frozen ? '#9ad8ff' : '#2d6b7a'; ctx.fillRect(x - 6, y - 22, 12, 14);
      ctx.fillStyle = '#3a2f66'; ctx.fillRect(x - 6, y - 8, 5, 8); ctx.fillRect(x + 1, y - 8, 5, 8);
      ctx.fillStyle = '#aaec54'; ctx.fillRect(x + (tg.dir > 0 ? 1 : -5), y - 30, 4, 3);
    }
    for (const s of st.shells) {
      ctx.strokeStyle = st.mode.color; ctx.globalAlpha = 0.5; ctx.lineWidth = 2; ctx.beginPath();
      s.trail.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y)))); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = st.mode.color; ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), 5, 0, 7); ctx.fill();
    }
    for (const f of st.fx) {
      const k = f.t / 26;
      ctx.globalAlpha = 1 - k;
      if (f.bolt) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx(f.x), sy(f.y)); for (let i = 1; i <= 6; i++) { const q = i / 6; ctx.lineTo(sx(f.x + (f.x2 - f.x) * q) + (i < 6 ? rand(-8, 8) : 0), sy(f.y + (f.y2 - f.y) * q + 8 * Math.sin(q * 3)) + (i < 6 ? rand(-8, 8) : 0)); } ctx.stroke(); }
      else { ctx.strokeStyle = f.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(sx(f.x), sy(f.y), (0.3 + 0.7 * k) * f.r * PX * 1.3, 0, 7); ctx.stroke(); ctx.fillStyle = f.color; ctx.globalAlpha = (1 - k) * 0.3; ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    // the wind
    ctx.fillStyle = th.ink; ctx.font = '600 14px Golos Text, sans-serif';
    const wtxt = S('Ветер', 'Wind', 'Rüzgâr') + (st.wind === 0 ? ': 0' : `: ${st.wind > 0 ? '→' : '←'} ${Math.round(Math.abs(st.wind) * 1000)}`);
    ctx.fillText(wtxt, W - 140, 26);
  }
  // controls
  const angle = range(S('Угол', 'Angle', 'Açı'), 5, 85, 1, st.angle, v => (st.angle = v), v => v + '°');
  const power = range(S('Сила', 'Power', 'Güç'), 0.8, 3.4, 0.05, st.power, v => (st.power = v), v => v.toFixed(2));
  const modeChips = el('div.chips', MODES.map(m => el('button.chip', { 'aria-pressed': String(m === st.mode), onclick: e => {
    st.mode = m; [...modeChips.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
  } }, el('i.dot', { style: { background: m.color } }), S(...m.name))));
  const hudBox = el('div.hud');
  const bestOut = el('b', best('cannon') ?? 0);
  function hud() {
    hudBox.replaceChildren(el('div', el('span', S('Попаданий', 'Hits', 'İsabet') + ': '), st.hits), el('div', el('span', S('Выстрелов', 'Shots', 'Atış') + ': '), st.shots),
      el('div', el('span', S('Волна', 'Wave', 'Dalga') + ': '), st.wave), el('div', el('span', t('game.best') + ': '), bestOut));
  }
  canvas.addEventListener('pointerdown', e => { st.aiming = true; canvas.setPointerCapture(e.pointerId); aim(e); });
  canvas.addEventListener('pointermove', e => { if (st.aiming) aim(e); });
  canvas.addEventListener('pointerup', () => { if (st.aiming) { st.aiming = false; fire(); } });
  function aim(e) {
    const p = at(e), dx = p.x / PX - gun.x, dy = (H - p.y) / PX - gun.y;
    st.angle = clamp(Math.round(Math.atan2(dy, dx) * 180 / Math.PI), 5, 85);
    st.power = clamp(Math.hypot(dx, dy) / 18, 0.8, 3.4);
    angle.set(st.angle); power.set(+st.power.toFixed(2));
  }
  const unkeys = keys({ ' ': fire, ArrowLeft: () => angle.set(st.angle = Math.min(85, st.angle + 1)), ArrowRight: () => angle.set(st.angle = Math.max(5, st.angle - 1)),
    ArrowUp: () => power.set(+(st.power = Math.min(3.4, st.power + 0.05)).toFixed(2)), ArrowDown: () => power.set(+(st.power = Math.max(0.8, st.power - 0.05)).toFixed(2)) });
  view.append(modeChips, el('div.stage', canvas), hudBox, el('div.row.sliders', angle.node, power.node, el('button.btn.lum', { onclick: fire }, S('Огонь', 'Fire', 'Ateş'))),
    el('p.small.muted', S('Тяни от пушки и отпусти — выстрел. Или ползунки и пробел. Стрелки меняют угол и силу.',
      'Drag from the cannon and let go to fire. Or use the sliders and Space; the arrow keys change the angle and power.',
      'Toptan sürükle ve bırak: ateş. Ya da kaydırıcılar ve boşluk; oklar açıyı ve gücü değiştirir.')),
    el('p.small.muted', S('Это упрощённая игра. Настоящая пушка мода бьёт по точке на карте, а удар падает с неба на радиус от 4 до 3000 блоков. Цвета режимов — из кода мода, полёт снаряда — как у стрелы в игре (притяжение 0,05, сопротивление 0,99).',
      'A simplified game. The mod\'s real cannon strikes a point on the map, and the strike falls from the sky over a radius of 4 to 3000 blocks. The mode colours come from the mod\'s code; the shell flies like an arrow in the game (gravity 0.05, drag 0.99).',
      'Basitleştirilmiş bir oyun. Modun gerçek topu haritada bir noktayı vurur ve saldırı gökten 4 ile 3000 blok yarıçapa düşer. Mod renkleri modun kodundan; mermi oyundaki ok gibi uçar.')));
  wave();
  const stop = loop(st, tick, draw);
  return () => { stop(); unkeys(); };
}

// ===================================================================== the boomerang hammer
// ThrownHammer.java: 3..5 blocks a second by food, 6 food a throw, a bounce +1 power, damage (8 + 4 power) x (1 + 0.15 (level - 1)),
// 6 + 2 level bounces, back after 40 blocks without a bounce, flies back through anything at max(speed x 1.25, 0.22), the G key: 0.7.
const H_LEVELS = [
  ['##############################',
   '#............................#',
   '#............................#',
   '#............................#',
   '#............................#',
   '#............................#',
   '#............................#',
   '#............................#',
   '#..P....................Z....#',
   '#............................#',
   '#............................#',
   '#............................#',
   '#............................#',
   '#............................#',
   '#............................#',
   '#............................#',
   '##############################'],
  ['##############################',
   '#............................#',
   '#............................#',
   '#............................#',
   '#.............#..............#',
   '#.............#..............#',
   '#.............#..............#',
   '#.............#..............#',
   '#..P..........#.......Z......#',
   '#.............#..............#',
   '#.............#..............#',
   '#.............#..............#',
   '#.............#..............#',
   '#............................#',
   '#............................#',
   '#............................#',
   '##############################'],
  ['##############################',
   '#............................#',
   '#............................#',
   '#.................#####......#',
   '#.................#...#......#',
   '#.................#.Z.#......#',
   '#.................#...#......#',
   '#..........................Z.#',
   '#..P.........................#',
   '#............................#',
   '#.........####...............#',
   '#.........#..#...............#',
   '#.........#Z.#...............#',
   '#.........#..#...............#',
   '#............................#',
   '#............................#',
   '##############################'],
  ['##############################',
   '#............................#',
   '#....Z..........#............#',
   '#...............#.....Z......#',
   '#.....###.......#............#',
   '#.....#.........#............#',
   '#.....#.........#####........#',
   '#............................#',
   '#..P.....#############.......#',
   '#............................#',
   '#.............#..............#',
   '#....Z........#......Z.......#',
   '#.............#..............#',
   '#.....####....#..........Z...#',
   '#.............#..............#',
   '#............................#',
   '##############################'],
];
export function hammer(view) {
  view.classList.add('wide');
  const CW = 30, CH = 17, PX = 32, W = CW * PX, H = CH * PX;
  const { canvas, ctx, at } = surface(W, H, S('Комната с зомби', 'A room with zombies', 'Zombili oda'));
  const SLOW = 3 / 20, FAST = 5 / 20;
  const st = { lvl: 0, enchant: 1, food: 20, speed: 2, paused: false, hammer: null, fx: [], throws: 0, total: 0, dealt: 0, aim: null, done: false };
  let grid, player, zombies;
  function load(n) {
    st.lvl = n; st.hammer = null; st.fx = []; st.throws = 0; st.done = false;
    grid = H_LEVELS[n].map(r => r.split(''));
    zombies = [];
    grid.forEach((row, y) => row.forEach((c, x) => {
      if (c === 'P') { player = { x: x + 0.5, y: y + 0.5 }; row[x] = '.'; }
      if (c === 'Z') { zombies.push({ x: x + 0.5, y: y + 0.5, hp: 20, hurt: 0, fire: 0 }); row[x] = '.'; }
    }));
    hud();
  }
  const wall = (x, y) => x < 0 || y < 0 || x >= CW || y >= CH || grid[Math.floor(y)][Math.floor(x)] === '#';
  const speedFor = food => SLOW + (FAST - SLOW) * clamp(food, 0, 20) / 20;
  const maxBounces = () => 6 + 2 * st.enchant;
  function throwAt(p) {
    if (st.hammer || st.done) return;
    if (st.food < 6) { toast(S('Слишком голоден', 'Too hungry', 'Çok aç'), S('Бросок съедает 6 единиц сытости (3 окорочка). Поешь.', 'A throw eats 6 food points (3 drumsticks). Eat something.', 'Bir atış 6 tokluk puanı yer. Bir şey ye.'), 'img/icon/meteor_hammer.png'); return; }
    const speed = speedFor(st.food);
    st.food -= 6;
    const dx = p.x - player.x, dy = p.y - player.y, d = Math.hypot(dx, dy) || 1;
    st.hammer = { x: player.x, y: player.y, vx: dx / d * speed, vy: dy / d * speed, speed, power: 0, free: 0, back: false, recall: false, stuck: null, stuckT: 0, spin: 0 };
    st.throws++; st.total++;
    beep(180, 0.12, 0, 'triangle', 0.06);
    hud();
  }
  function bounce(h) {
    h.power++; h.free = 0;
    st.fx.push({ x: h.x, y: h.y, t: 0, kind: 'spark', p: h.power });
    beep(300 + 40 * h.power, 0.06, 0, 'square', 0.04);
    if (h.power >= maxBounces()) h.back = true;
  }
  function strike(h, z) {
    const dmg = (8 + 4 * h.power) * (1 + 0.15 * (st.enchant - 1));
    z.hp -= dmg; z.hurt = 10; z.fire = Math.round((3 + 1.5 * h.power) * 20);
    st.dealt += dmg;
    st.fx.push({ x: z.x, y: z.y, t: 0, kind: 'hit', text: '−' + (Math.round(dmg * 10) / 10) });
    if (h.power >= 3) {
      st.fx.push({ x: z.x, y: z.y, t: 0, kind: 'flare' });
      for (const o of zombies) if (o !== z && o.hp > 0 && Math.hypot(o.x - z.x, o.y - z.y) <= 2.8) { o.hp -= dmg * 0.4; o.hurt = 10; o.fire = 80; st.fx.push({ x: o.x, y: o.y, t: 0, kind: 'hit', text: '−' + Math.round(dmg * 4) / 10 }); }
    }
    beep(120, 0.15, 0, 'sawtooth', 0.06);
    if (z.hp > 0) { h.stuck = z; h.stuckT = 0; h.vx = h.vy = 0; } else h.back = true;
    hud();
  }
  function tick() {
    for (const z of zombies) { if (z.hurt > 0) z.hurt--; if (z.fire > 0 && z.hp > 0) { z.fire--; if (z.fire % 20 === 0) z.hp -= 1; } }
    if (!st.done && zombies.length && zombies.every(z => z.hp <= 0)) levelDone();
    const h = st.hammer;
    if (!h) return;
    h.spin += 0.6;
    if (h.stuck) {
      h.x = h.stuck.x; h.y = h.stuck.y;
      if (++h.stuckT >= 24) { h.stuck = null; h.back = true; }
      return;
    }
    if (h.back) {
      const pace = h.recall ? 0.7 : Math.max(h.speed * 1.25, 0.22);
      const dx = player.x - h.x, dy = player.y - h.y, d = Math.hypot(dx, dy);
      if (d < 1.7) { st.hammer = null; beep(660, 0.08, 0, 'triangle', 0.05); hud(); return; }
      h.x += dx / d * Math.min(pace, d); h.y += dy / d * Math.min(pace, d);
      return;
    }
    // flies level, in small steps, bouncing like a ball off the blocks
    const steps = 6;
    for (let i = 0; i < steps && !h.back && !h.stuck; i++) {
      const nx = h.x + h.vx / steps, ny = h.y + h.vy / steps;
      let bx = false, by = false;
      if (wall(nx, h.y)) { h.vx = -h.vx; bx = true; } else h.x = nx;
      if (wall(h.x, ny)) { h.vy = -h.vy; by = true; } else h.y = ny;
      if (bx || by) bounce(h);
      h.free += Math.hypot(h.vx, h.vy) / steps;
      for (const z of zombies) if (z.hp > 0 && Math.hypot(z.x - h.x, z.y - h.y) < 0.75) { strike(h, z); break; }
    }
    if (h.free >= 40) h.back = true;
  }
  function levelDone() {
    st.done = true;
    const last = st.lvl === H_LEVELS.length - 1;
    beep(523, 0.12, 0, 'triangle', 0.06); beep(659, 0.12, 0.12, 'triangle', 0.06); beep(784, 0.2, 0.24, 'triangle', 0.06);
    if (last && setBest('hammer', st.total, true)) toast(t('game.best'), S(`${st.total} бросков на все комнаты`, `${st.total} throws for all rooms`, `Tüm odalar için ${st.total} atış`), 'img/icon/meteor_hammer.png');
    msg.replaceChildren(el('b', last ? S('Все комнаты пройдены!', 'All rooms cleared!', 'Tüm odalar temizlendi!') : S('Комната пройдена!', 'Room cleared!', 'Oda temizlendi!')), ' ',
      last ? el('button.btn.small', { onclick: () => { st.total = 0; load(0); msg.replaceChildren(); } }, t('game.again'))
        : el('button.btn.small.lum', { onclick: () => { load(st.lvl + 1); msg.replaceChildren(); } }, S('Следующая комната', 'Next room', 'Sonraki oda')));
  }
  function ray(x, y, vx, vy, bounces) {
    // the hint: the path up to a few bounces, as the hammer would fly
    const pts = [[x, y]];
    let left = bounces, dist = 0;
    const d = Math.hypot(vx, vy); vx /= d * 8; vy /= d * 8;
    while (left >= 0 && dist < 60) {
      const nx = x + vx, ny = y + vy;
      let b = false;
      if (wall(nx, y)) { vx = -vx; b = true; } else x = nx;
      if (wall(x, ny)) { vy = -vy; b = true; } else y = ny;
      dist += 1 / 8;
      if (b) { pts.push([x, y]); left--; }
      if (zombies.some(z => z.hp > 0 && Math.hypot(z.x - x, z.y - y) < 0.75)) { pts.push([x, y]); break; }
    }
    pts.push([x, y]);
    return pts;
  }
  function draw() {
    const th = theme();
    ctx.fillStyle = th.dark ? '#1a1433' : '#ece8fa'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = th.dark ? 'rgba(170,150,240,0.07)' : 'rgba(60,40,120,0.06)'; ctx.lineWidth = 1;
    for (let x = 0; x <= CW; x++) { ctx.beginPath(); ctx.moveTo(x * PX, 0); ctx.lineTo(x * PX, H); ctx.stroke(); }
    for (let y = 0; y <= CH; y++) { ctx.beginPath(); ctx.moveTo(0, y * PX); ctx.lineTo(W, y * PX); ctx.stroke(); }
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (grid[y][x] === '#') {
      ctx.fillStyle = th.dark ? '#4a3d82' : '#8c7cc8'; ctx.fillRect(x * PX, y * PX, PX, PX);
      ctx.fillStyle = th.dark ? '#5d4f9c' : '#a597da'; ctx.fillRect(x * PX + 2, y * PX + 2, PX - 4, 6);
    }
    if (st.aim && !st.hammer && !st.done) {
      const pts = ray(player.x, player.y, st.aim.x - player.x, st.aim.y - player.y, 2);
      ctx.strokeStyle = th.muted; ctx.setLineDash([5, 7]); ctx.lineWidth = 2; ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * PX, y * PX) : ctx.moveTo(x * PX, y * PX))); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const z of zombies) {
      if (z.hp <= 0) continue;
      const x = z.x * PX, y = z.y * PX;
      ctx.fillStyle = z.hurt ? '#ff6b6b' : '#3f8f5a'; ctx.fillRect(x - 11, y - 11, 22, 22);
      ctx.fillStyle = '#aaec54'; ctx.fillRect(x - 6, y - 4, 4, 3); ctx.fillRect(x + 2, y - 4, 4, 3);
      if (z.fire) { ctx.fillStyle = 'rgba(255,120,40,0.8)'; ctx.fillRect(x - 11, y - 15, 22, 4); }
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x - 14, y - 22, 28, 4);
      ctx.fillStyle = '#ff5c7a'; ctx.fillRect(x - 14, y - 22, 28 * clamp(z.hp / 20, 0, 1), 4);
    }
    // the player
    ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(player.x * PX, player.y * PX, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2f66'; ctx.fillRect(player.x * PX - 5, player.y * PX - 3, 3, 3); ctx.fillRect(player.x * PX + 2, player.y * PX - 3, 3, 3);
    const h = st.hammer;
    if (h) {
      const heat = clamp(h.power / maxBounces(), 0, 1);
      ctx.save(); ctx.translate(h.x * PX, h.y * PX); ctx.rotate(h.spin);
      ctx.fillStyle = `rgb(${120 + 135 * heat}, ${110 + 20 * heat}, ${150 - 120 * heat})`; ctx.fillRect(-12, -6, 24, 12);
      ctx.fillStyle = '#8a6a4a'; ctx.fillRect(-2, 6, 4, 10);
      ctx.restore();
      if (h.power) { ctx.fillStyle = th.ink; ctx.font = '700 13px Golos Text, sans-serif'; ctx.fillText('×' + h.power, h.x * PX + 14, h.y * PX - 12); }
    }
    for (const f of st.fx) {
      const k = f.t / 30;
      ctx.globalAlpha = 1 - k;
      if (f.kind === 'spark') { ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x * PX, f.y * PX, 6 + k * (14 + f.p * 3), 0, 7); ctx.stroke(); }
      if (f.kind === 'flare') { ctx.strokeStyle = '#ff5a1c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(f.x * PX, f.y * PX, k * 2.8 * PX, 0, 7); ctx.stroke(); }
      if (f.kind === 'hit') { ctx.fillStyle = '#ff5c7a'; ctx.font = '800 16px Golos Text, sans-serif'; ctx.fillText(f.text, f.x * PX + 12, f.y * PX - 18 - k * 20); }
      ctx.globalAlpha = 1;
      f.t += 0.5;
    }
    st.fx = st.fx.filter(f => f.t < 30);
  }
  const hudBox = el('div.hud'), msg = el('p.row');
  function hud() {
    const dmgNow = (8 + 4 * (st.hammer ? st.hammer.power : 0)) * (1 + 0.15 * (st.enchant - 1));
    hudBox.replaceChildren(
      el('div', el('span', S('Комната', 'Room', 'Oda') + ': '), `${st.lvl + 1} / ${H_LEVELS.length}`),
      el('div', el('span', S('Бросков', 'Throws', 'Atış') + ': '), st.throws),
      el('div', el('span', S('Сытость', 'Food', 'Tokluk') + ': '), `${st.food} / 20`),
      el('div', el('span', S('Скорость', 'Speed', 'Hız') + ': '), (speedFor(st.food) * 20).toFixed(1) + ' ' + S('бл/с', 'bl/s', 'bl/sn')),
      el('div', el('span', S('Удар сейчас', 'Blow now', 'Şu anki darbe') + ': '), dmgNow.toFixed(1)),
      el('div', el('span', S('Отскоков до возврата', 'Bounces before it returns', 'Dönüşe kadar sekme') + ': '), maxBounces()));
  }
  canvas.addEventListener('pointermove', e => { const p = at(e); st.aim = { x: p.x / PX, y: p.y / PX }; });
  canvas.addEventListener('pointerleave', () => (st.aim = null));
  canvas.addEventListener('pointerdown', e => { const p = at(e); st.aim = { x: p.x / PX, y: p.y / PX }; throwAt(st.aim); });
  const recall = () => { if (st.hammer && !st.hammer.back) { st.hammer.back = true; st.hammer.recall = true; st.hammer.stuck = null; } else if (st.hammer) st.hammer.recall = true; };
  const unkeys = keys({ g: recall });
  const ench = el('div.chips', [1, 2, 3].map(n => el('button.chip', { 'aria-pressed': String(n === st.enchant), onclick: e => {
    st.enchant = n; [...ench.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); hud();
  } }, S('Метание', 'Throwing', 'Fırlatma') + ' ' + ['I', 'II', 'III'][n - 1])));
  const speedSel = el('select', { 'aria-label': S('Скорость игры', 'Game speed', 'Oyun hızı'), onchange: e => (st.speed = +e.target.value) }, [1, 2, 4].map(v => el('option', { value: v, selected: v === st.speed || null }, '×' + v)));
  view.append(ench, el('div.stage', canvas), hudBox,
    el('div.row', el('button.btn.small', { onclick: () => { st.food = Math.min(20, st.food + 8); hud(); beep(260, 0.1, 0, 'triangle', 0.05); } }, S('Съесть стейк (+8)', 'Eat a steak (+8)', 'Biftek ye (+8)')),
      el('button.btn.ghost.small', { onclick: recall }, S('Позвать молот (G)', 'Call the hammer back (G)', 'Çekici geri çağır (G)')),
      el('button.btn.ghost.small', { onclick: () => load(st.lvl) }, S('Заново', 'Restart', 'Yeniden')), speedSel), msg,
    el('p.small.muted', S('Нажми — молот полетит туда. Каждый отскок делает его горячее и удар сильнее: 8 + 4 за отскок. С третьего отскока — огненное кольцо по соседям. Цифры — из кода мода (ThrownHammer).',
      'Click and the hammer flies there. Every bounce makes it hotter and its blow stronger: 8 + 4 per bounce. From the third bounce a ring of flame hits the neighbours too. The numbers are the mod\'s code (ThrownHammer).',
      'Tıkla, çekiç oraya uçar. Her sekme onu ısıtır ve darbesini güçlendirir: 8 + sekme başına 4. Üçüncü sekmeden itibaren alev halkası komşulara da vurur.')));
  load(0);
  const stop = loop(st, tick, draw);
  return () => { stop(); unkeys(); };
}

// ===================================================================== the luminite glove
// Glove215.java: charge 0..30 ticks -> range 8..32 blocks (at least 15 %), the line flies 2.4 blocks a tick, holds 200 ticks,
// pulls at 0.95 + 0.35 per Quick Pull level, Multi-Line: 1 + level lines fanned 9 degrees apart, a cooldown of 10 ticks.
const LOOT = [
  { id: 'stardust', p: 45, pts: 1 }, { id: 'meteor_fragment', p: 25, pts: 2 }, { id: 'star_core', p: 12, pts: 5 },
  { id: 'reactor_matrix', p: 4, pts: 10 }, { id: 'creeper', p: 14, pts: -5 },
];
export function glove(view) {
  view.classList.add('wide');
  const W = 960, H = 540, PX = 16;
  const { canvas, ctx, at } = surface(W, H, S('Перчатка', 'Glove', 'Eldiven'));
  const st = { paused: false, speed: 1, time: 1200, score: 0, items: [], lines: [], charging: false, charge: 0, cool: 0, quick: 0, multi: 0, pointer: { x: 40, y: 16 }, fx: [], over: false };
  const me = { x: 5, y: 5 };
  const toW = p => ({ x: p.x / PX, y: (H - p.y) / PX });
  function spawn() {
    const r = Math.random() * 100;
    let acc = 0, kind = LOOT[0];
    for (const k of LOOT) { acc += k.p; if (r < acc) { kind = k; break; } }
    st.items.push({ ...kind, x: 62, y: rand(10, 30), vx: -rand(0.08, 0.2), vy: rand(-0.02, 0.06), held: null, reel: 0 });
  }
  function fire() {
    if (st.cool > 0 || st.over) return;
    const f = clamp(st.charge / 30, 0.15, 1);
    const range = 8 + 24 * f, n = 1 + st.multi;
    const base = Math.atan2(st.pointer.y - me.y, st.pointer.x - me.x);
    for (let i = 0; i < n; i++) {
      const a = base + (n === 1 ? 0 : (i - (n - 1) / 2) * 9 * Math.PI / 180);
      st.lines.push({ x: me.x, y: me.y, dx: Math.cos(a), dy: Math.sin(a), went: 0, range, held: null, hold: 0 });
    }
    st.cool = 10;
    beep(880 + f * 300, 0.08, 0, 'sine', 0.05);
  }
  function pull() {
    const holding = st.lines.filter(l => l.held && !l.reel);
    if (!holding.length) return false;
    const speed = 0.95 + 0.35 * st.quick;
    holding.forEach(l => (l.reel = speed));
    beep(420, 0.12, 0, 'triangle', 0.05);
    return true;
  }
  function tick() {
    if (st.over) return;
    if (--st.time <= 0) return end();
    if (st.charging) st.charge = Math.min(30, st.charge + 1);
    if (st.cool > 0) st.cool--;
    if (Math.random() < 0.045) spawn();
    for (const it of st.items) {
      if (it.held) continue;
      it.x += it.vx; it.y += it.vy; it.vy -= 0.002;
      if (it.x < -3 || it.y < -3) it.gone = true;
    }
    for (const l of st.lines) {
      if (l.reel) {
        const it = l.held;
        const dx = me.x - it.x, dy = me.y - it.y, d = Math.hypot(dx, dy);
        if (d < 1) {
          it.gone = true; l.gone = true;
          st.score += it.pts;
          st.fx.push({ x: me.x, y: me.y + 1.5, t: 0, text: (it.pts > 0 ? '+' : '') + it.pts, bad: it.pts < 0 });
          if (it.pts < 0) { beep(80, 0.35, 0, 'sawtooth', 0.08); st.fx.push({ x: me.x, y: me.y, t: 0, boom: true }); } else beep(660 + it.pts * 40, 0.08, 0, 'triangle', 0.05);
          hud();
          continue;
        }
        it.x += dx / d * Math.min(l.reel, d); it.y += dy / d * Math.min(l.reel, d);
        continue;
      }
      if (l.held) { if (++l.hold > 200) { l.held.held = null; l.gone = true; } continue; }
      const step = 2.4 / 4;
      for (let k = 0; k < 4 && !l.held; k++) {
        l.x += l.dx * step; l.y += l.dy * step; l.went += step;
        const it = st.items.find(o => !o.held && !o.gone && Math.hypot(o.x - l.x, o.y - l.y) < 0.9);
        if (it) { l.held = it; it.held = l; beep(1200, 0.05, 0, 'sine', 0.04); }
        if (l.went >= l.range || l.y < 0) { l.gone = true; break; }
      }
    }
    st.items = st.items.filter(i => !i.gone);
    st.lines = st.lines.filter(l => !l.gone);
    if (st.time % 20 === 0) hud();
  }
  function end() {
    st.over = true;
    const rec = setBest('glove', st.score);
    msg.replaceChildren(el('b', S(`Время! Очков: ${st.score}`, `Time! Score: ${st.score}`, `Süre bitti! Puan: ${st.score}`)), rec ? ' ' + S('Новый рекорд!', 'A new best!', 'Yeni rekor!') : '', ' ',
      el('button.btn.small.lum', { onclick: restart }, t('game.again')));
  }
  function restart() { Object.assign(st, { time: 1200, score: 0, items: [], lines: [], charge: 0, charging: false, cool: 0, over: false, fx: [] }); msg.replaceChildren(); hud(); }
  function draw() {
    const th = theme();
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (th.dark) { sky.addColorStop(0, '#0e0a22'); sky.addColorStop(1, '#241b4a'); } else { sky.addColorStop(0, '#dcecff'); sky.addColorStop(1, '#f4f1ff'); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = th.dark ? '#2b2154' : '#cbbff0'; ctx.fillRect(0, H - 4 * PX, W, 4 * PX);
    const mx = me.x * PX, my = H - me.y * PX;
    if (st.charging) {
      const f = clamp(st.charge / 30, 0.15, 1), r = (8 + 24 * f) * PX;
      ctx.strokeStyle = 'rgba(170,236,84,0.55)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mx, my, r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = th.ink; ctx.font = '600 13px Golos Text, sans-serif';
      ctx.fillText(`${Math.round(8 + 24 * f)} ${S('бл.', 'bl.', 'bl.')}`, mx + 18, my - 40);
    }
    for (const it of st.items) {
      const x = it.x * PX, y = H - it.y * PX;
      if (it.id === 'creeper') { ctx.fillStyle = '#5bbf4a'; ctx.fillRect(x - 10, y - 10, 20, 20); ctx.fillStyle = '#163a12'; ctx.fillRect(x - 6, y - 5, 4, 4); ctx.fillRect(x + 2, y - 5, 4, 4); ctx.fillRect(x - 2, y, 4, 6); }
      else drawIcon(ctx, it.id, x, y, 28);
    }
    for (const l of st.lines) {
      const ex = (l.held ? l.held.x : l.x) * PX, ey = H - (l.held ? l.held.y : l.y) * PX;
      ctx.strokeStyle = '#aaec54'; ctx.lineWidth = 3; ctx.shadowColor = '#aaec54'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(mx + 8, my - 18); ctx.lineTo(ex, ey); ctx.stroke(); ctx.shadowBlur = 0;
    }
    // the player, glove in the left hand
    ctx.fillStyle = '#ffd84a'; ctx.fillRect(mx - 7, my - 34, 14, 14);
    ctx.fillStyle = '#5fb8f0'; ctx.fillRect(mx - 7, my - 20, 14, 14);
    ctx.fillStyle = '#3a2f66'; ctx.fillRect(mx - 7, my - 6, 6, 6); ctx.fillRect(mx + 1, my - 6, 6, 6);
    ctx.fillStyle = '#aaec54'; ctx.fillRect(mx + 7, my - 20, 6, 6);
    for (const f of st.fx) {
      const k = f.t / 30; ctx.globalAlpha = 1 - k;
      if (f.boom) { ctx.strokeStyle = '#ff7a3c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(f.x * PX, H - f.y * PX, k * 80, 0, 7); ctx.stroke(); }
      else { ctx.fillStyle = f.bad ? '#ff5c7a' : th.lum; ctx.font = '800 18px Golos Text, sans-serif'; ctx.fillText(f.text, f.x * PX + 14, H - f.y * PX - 30 - k * 30); }
      ctx.globalAlpha = 1; f.t += 0.5;
    }
    st.fx = st.fx.filter(f => f.t < 30);
  }
  const hudBox = el('div.hud'), msg = el('p.row');
  function hud() {
    hudBox.replaceChildren(el('div', el('span', t('game.score') + ': '), st.score), el('div', el('span', t('game.time') + ': '), Math.ceil(st.time / 20) + ' ' + S('с', 's', 'sn')),
      el('div', el('span', t('game.best') + ': '), best('glove') ?? 0));
  }
  canvas.addEventListener('pointermove', e => (st.pointer = toW(at(e))));
  canvas.addEventListener('pointerdown', e => {
    st.pointer = toW(at(e));
    canvas.setPointerCapture(e.pointerId);
    if (pull()) return;
    if (st.cool <= 0 && !st.over) { st.charging = true; st.charge = 0; }
  });
  canvas.addEventListener('pointerup', () => { if (st.charging) { st.charging = false; fire(); } });
  let spaceDown = false;
  const kd = e => { if (e.key === ' ' && !spaceDown && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); spaceDown = true; if (!pull() && st.cool <= 0) { st.charging = true; st.charge = 0; } } };
  const ku = e => { if (e.key === ' ') { spaceDown = false; if (st.charging) { st.charging = false; fire(); } } };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  const lvlChips = (label, key) => {
    const box = el('div.chips', el('span.small.muted', label), [0, 1, 2, 3].map(n => el('button.chip', { 'aria-pressed': String(st[key] === n), onclick: e => {
      st[key] = n; [...box.querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
    } }, n ? ['I', 'II', 'III'][n - 1] : '—')));
    return box;
  };
  const legend = el('div.legend', LOOT.map(k => el('span', k.id === 'creeper' ? el('i.dot', { style: { background: '#5bbf4a' } }) : el('img', { src: `img/icon/${k.id}.png`, alt: '' }),
    (k.pts > 0 ? '+' : '') + k.pts)));
  view.append(el('div.row', lvlChips(S('Быстрое притягивание', 'Quick Pull', 'Hızlı Çekiş'), 'quick'), lvlChips(S('Множество линий', 'Multi-Line', 'Çoklu Hat'), 'multi')),
    el('div.stage', canvas), hudBox, legend, msg,
    el('p.small.muted', S('Зажми — перчатка заряжается (8…32 блока), отпусти — линия летит. Поймала — нажми ещё раз, и притянешь. Крипера лучше не тянуть. Цифры — из кода мода (Glove215).',
      'Hold to charge the glove (8 to 32 blocks), let go and the line flies. Once it holds something, click again to pull it in. Better not pull the creeper. The numbers are the mod\'s code (Glove215).',
      'Basılı tut: eldiven dolar (8–32 blok), bırak: hat uçar. Bir şey tutunca tekrar tıkla ve çek. Creeper\'ı çekmesen iyi olur.')));
  hud();
  const stop = loop(st, tick, draw);
  return () => { stop(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
}

// ===================================================================== the starfall
// Meteorites215.java: 4 in 5 plain, 1 in 5 special (speed, strength, dynamite, hollow, frost, storm, healing), the kinds' colours,
// ranges (boosts 5, frost and healing 4.5, storm 4), heal 6, speed 600 ticks, strength 400 ticks; a flying meteorite can be hit back.
const KINDS = {
  normal: { color: '#C9A27A', name: ['обычный', 'plain', 'sıradan'] },
  speed: { color: '#6FE3FF', name: ['скорости', 'speed', 'hız'] },
  strength: { color: '#E8463A', name: ['силы', 'strength', 'güç'] },
  dynamite: { color: '#FF8A1F', name: ['динамитный', 'dynamite', 'dinamit'] },
  hollow: { color: '#B98CFF', name: ['полый', 'hollow', 'oyuk'] },
  frost: { color: '#BFEFFF', name: ['ледяной', 'frost', 'buz'] },
  storm: { color: '#FFE14A', name: ['грозовой', 'storm', 'fırtına'] },
  healing: { color: '#FF7FB3', name: ['целебный', 'healing', 'şifa'] },
};
const SPECIAL = ['speed', 'strength', 'dynamite', 'hollow', 'frost', 'storm', 'healing'];
export function starfall(view) {
  view.classList.add('wide');
  const W = 960, H = 540, PX = 20, GROUND = 2;          // 48 × 27 blocks
  const { canvas, ctx, at } = surface(W, H, S('Звездопад', 'Starfall', 'Yıldız yağmuru'));
  const st = { paused: false, speed: 1, t: 0, hp: 20, score: 0, ms: [], fx: [], swing: 0, cool: 0, fx2: [], over: false, started: false,
    boost: { speed: 0, strength: 0, frozen: 0 }, target: 24 };
  const me = { x: 24 };
  function spawn() {
    const kind = Math.random() < 0.2 ? pick(SPECIAL) : 'normal';
    const lvl = Math.min(1, st.t / 3600);
    st.ms.push({ kind, x: rand(2, 46), y: 28, vx: rand(-0.06, 0.06), vy: -rand(0.14, 0.24) - lvl * 0.14, batted: false, trail: [] });
  }
  function swing() {
    if (st.over || !st.started || st.cool > 0 || st.boost.frozen > 0) return;
    st.swing = 8; st.cool = 10;
    const cx = me.x, cy = GROUND + 1.2;
    const m = st.ms.filter(o => !o.batted && Math.hypot(o.x - cx, o.y - cy) < 3.4).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0];
    if (!m) { beep(200, 0.05, 0, 'triangle', 0.03); return; }
    m.batted = true; m.vy = 0.65; m.vx = (m.x - cx) * 0.08 + rand(-0.08, 0.08);
    const pts = (m.kind === 'normal' ? 1 : 2) * (st.boost.strength > 0 ? 2 : 1);
    st.score += pts;
    st.fx.push({ x: m.x, y: m.y, t: 0, text: '+' + pts });
    beep(700, 0.06, 0, 'square', 0.05); beep(1050, 0.08, 0.04, 'triangle', 0.04);
    hud();
  }
  function land(m) {
    const d = Math.abs(m.x - me.x);
    let kind = m.kind;
    if (kind === 'hollow') kind = pick(['speed', 'strength', 'healing', 'frost']);   // its potion: here a random one
    st.fx.push({ x: m.x, y: GROUND, t: 0, ring: { normal: 2.5, dynamite: 4, storm: 4, frost: 4.5, healing: 4.5, speed: 5, strength: 5 }[kind], color: KINDS[m.kind].color });
    if (kind === 'normal' && d <= 2.5) hurt(2);
    if (kind === 'dynamite' && d <= 4) hurt(5);
    if (kind === 'storm') { st.fx.push({ x: m.x, y: GROUND, t: 0, bolt: true }); if (d <= 4) hurt(3); }
    if (kind === 'frost' && d <= 4.5) st.boost.frozen = 40;
    if (kind === 'speed' && d <= 5) st.boost.speed = 600;
    if (kind === 'strength' && d <= 5) st.boost.strength = 400;
    if (kind === 'healing' && d <= 4.5) { st.hp = Math.min(20, st.hp + 6); st.fx.push({ x: me.x, y: GROUND + 2, t: 0, text: '+6 ♥' }); }
    beep(kind === 'dynamite' ? 55 : 90, 0.2, 0, 'sawtooth', 0.05);
    hud();
  }
  function hurt(n) {
    st.hp -= n;
    st.fx.push({ x: me.x, y: GROUND + 2, t: 0, text: '−' + n / 2 + ' ♥', bad: true });
    if (st.hp <= 0) end();
  }
  function tick() {
    if (!st.started || st.over) return;
    st.t++;
    const every = Math.max(9, 34 - Math.floor(st.t / 150));
    if (st.t % every === 0) spawn();
    for (const k in st.boost) if (st.boost[k] > 0) st.boost[k]--;
    if (st.cool > 0) st.cool--;
    if (st.swing > 0) st.swing--;
    if (st.boost.frozen <= 0) {
      const sp = 0.25 * (st.boost.speed > 0 ? 1.4 : 1);
      const dx = st.target - me.x;
      me.x += clamp(dx, -sp, sp);
    }
    for (const m of st.ms) {
      m.trail.push([m.x, m.y]); if (m.trail.length > 12) m.trail.shift();
      m.x += m.vx; m.y += m.vy;
      if (m.batted) { m.vy += 0.01; if (m.y > 30) m.gone = true; }
      else if (m.y <= GROUND) { m.gone = true; land(m); }
    }
    st.ms = st.ms.filter(m => !m.gone);
    if (st.t % 20 === 0) hud();
  }
  function end() {
    st.over = true;
    const rec = setBest('meteors', st.score);
    msg.replaceChildren(el('b', S(`Конец! Очков: ${st.score}, продержался ${Math.round(st.t / 20)} с`, `Game over! Score: ${st.score}, lasted ${Math.round(st.t / 20)} s`, `Bitti! Puan: ${st.score}, ${Math.round(st.t / 20)} sn dayandın`)),
      rec ? ' ' + S('Новый рекорд!', 'A new best!', 'Yeni rekor!') : '', ' ', el('button.btn.small.lum', { onclick: start }, t('game.again')));
  }
  function start() {
    Object.assign(st, { t: 0, hp: 20, score: 0, ms: [], fx: [], over: false, started: true, boost: { speed: 0, strength: 0, frozen: 0 } });
    me.x = 24; st.target = 24;
    msg.replaceChildren(); hud(); canvas.focus();
  }
  function draw() {
    const th = theme();
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, th.dark ? '#0b0820' : '#3a2f66'); sky.addColorStop(1, th.dark ? '#2a1f55' : '#8a77d6');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 60; i++) { const x = (i * 157) % W, y = (i * 83) % (H - 80); ctx.fillRect(x, y, (i % 3) + 1, (i % 3) + 1); }
    ctx.fillStyle = '#2b2154'; ctx.fillRect(0, H - GROUND * PX, W, GROUND * PX);
    ctx.fillStyle = '#8f6bf0'; ctx.fillRect(0, H - GROUND * PX, W, 4);
    for (const m of st.ms) {
      const c = KINDS[m.kind].color;
      ctx.strokeStyle = c; ctx.globalAlpha = 0.45; ctx.lineWidth = 6; ctx.beginPath();
      m.trail.forEach(([x, y], i) => (i ? ctx.lineTo(x * PX, H - y * PX) : ctx.moveTo(x * PX, H - y * PX))); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(m.x * PX, H - m.y * PX, 9, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      if (m.kind === 'dynamite' && st.t % 10 < 5) { ctx.fillStyle = '#fff'; ctx.fillRect(m.x * PX - 2, H - m.y * PX - 2, 4, 4); }
    }
    const x = me.x * PX, y = H - GROUND * PX;
    ctx.fillStyle = st.boost.frozen > 0 ? '#bfefff' : '#ffd84a'; ctx.fillRect(x - 8, y - 38, 16, 14);
    ctx.fillStyle = st.boost.strength > 0 ? '#E8463A' : st.boost.speed > 0 ? '#6FE3FF' : '#5fb8f0'; ctx.fillRect(x - 8, y - 24, 16, 14);
    ctx.fillStyle = '#3a2f66'; ctx.fillRect(x - 8, y - 10, 7, 10); ctx.fillRect(x + 1, y - 10, 7, 10);
    // the sword swing
    if (st.swing > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4; ctx.beginPath();
      ctx.arc(x, y - 24, 3.4 * PX * 0.9, Math.PI * 1.1 + (8 - st.swing) * 0.12, Math.PI * 1.9 - (8 - st.swing) * 0.05); ctx.stroke();
    }
    for (const f of st.fx) {
      const k = f.t / 30; ctx.globalAlpha = 1 - k;
      if (f.ring) { ctx.strokeStyle = f.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(f.x * PX, H - GROUND * PX, f.ring * PX * (0.4 + 0.6 * k), f.ring * PX * 0.3 * (0.4 + 0.6 * k), 0, 0, 7); ctx.stroke(); }
      else if (f.bolt) { ctx.strokeStyle = '#fff6a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x * PX + rand(-30, 30), 0); for (let i = 1; i <= 7; i++) ctx.lineTo(f.x * PX + (i < 7 ? rand(-14, 14) : 0), (H - GROUND * PX) * i / 7); ctx.stroke(); }
      else { ctx.fillStyle = f.bad ? '#ff5c7a' : '#aaec54'; ctx.font = '800 18px Golos Text, sans-serif'; ctx.fillText(f.text, f.x * PX + 10, H - f.y * PX - 20 - k * 30); }
      ctx.globalAlpha = 1; f.t += 0.5;
    }
    st.fx = st.fx.filter(f => f.t < 30);
    if (!st.started) {
      ctx.fillStyle = 'rgba(10,8,30,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff'; ctx.font = '700 26px Unbounded, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(S('Нажми, чтобы начать', 'Click to start', 'Başlamak için tıkla'), W / 2, H / 2); ctx.textAlign = 'left';
    }
  }
  const hudBox = el('div.hud'), msg = el('p.row');
  function hud() {
    const b = [];
    if (st.boost.speed > 0) b.push(S('скорость', 'speed', 'hız') + ' ' + Math.ceil(st.boost.speed / 20));
    if (st.boost.strength > 0) b.push(S('сила ×2', 'strength ×2', 'güç ×2') + ' ' + Math.ceil(st.boost.strength / 20));
    if (st.boost.frozen > 0) b.push(S('заморожен', 'frozen', 'donmuş'));
    hudBox.replaceChildren(el('div.hearts', { 'aria-label': `HP ${st.hp}` }, hearts(st.hp)), el('div', el('span', t('game.score') + ': '), st.score),
      el('div', el('span', t('game.time') + ': '), Math.round(st.t / 20) + ' ' + S('с', 's', 'sn')), el('div', el('span', t('game.best') + ': '), best('meteors') ?? 0),
      b.length ? el('div', b.join(' · ')) : '');
  }
  canvas.addEventListener('pointermove', e => (st.target = clamp(at(e).x / PX, 1, 47)));
  canvas.addEventListener('pointerdown', e => { if (!st.started || st.over) { if (!st.over) start(); return; } st.target = clamp(at(e).x / PX, 1, 47); swing(); });
  const unkeys = keys({ ' ': () => (st.started ? swing() : start()), ArrowLeft: () => (st.target = Math.max(1, me.x - 3)), ArrowRight: () => (st.target = Math.min(47, me.x + 3)),
    a: () => (st.target = Math.max(1, me.x - 3)), d: () => (st.target = Math.min(47, me.x + 3)) });
  const legend = el('div.legend', Object.entries(KINDS).map(([k, v]) => el('span', el('i.dot', { style: { background: v.color } }), S(...v.name))));
  view.append(el('div.stage', canvas), hudBox, msg, legend,
    el('p.small.muted', S('Веди мышкой — игрок идёт следом. Нажми, когда метеорит рядом, — отобьёшь мечом (особый — 2 очка). Упавший рядом обычный метеорит ранит; скорости, силы и целебный — помогают, если упадут рядом: иногда их лучше не отбивать. Цвета, виды и радиусы — из кода мода (Meteorites215); полый здесь даёт случайное зелье.',
      'Move the mouse and the player follows. Click when a meteorite is close to bat it back with your sword (a special one: 2 points). A plain one landing near you hurts; speed, strength and healing ones help when they land near you, so sometimes it is better not to bat them. The colours, kinds and ranges are the mod\'s code (Meteorites215); the hollow one gives a random potion here.',
      'Fareyi gezdir, oyuncu takip eder. Göktaşı yakınken tıkla ve kılıçla geri vur (özel olan: 2 puan). Yakına düşen sıradan göktaşı yaralar; hız, güç ve şifa göktaşları yakına düşerse yardım eder.')));
  hud();
  const stop = loop(st, tick, draw);
  return () => { stop(); unkeys(); };
}
