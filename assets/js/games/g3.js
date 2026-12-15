// Games, part 3 (16.12.2026): goo fishing, ore merge (2048), crystals (match three), the tower, blockfall, minesweeper,
// the bunker maze, cables, the miner, and the brewer (the mod's real potion recipes).
import { game, S, rand, irand, pick, clamp, hit, text, img, stars } from '../kit.js';
import { icon, drawMob, face, tile, playerHead } from '../sprites.js';
import { found } from '../eggs.js';
import { note } from '../audio.js';
import { data, L } from '../core.js';

// ===================================================================== goo fishing
export function fishing(view, meta) {
  const FISH = [['neon_fish_bucket', 1, 1], ['goo_carp_bucket', 1.4, 2], ['lanternfish_bucket', 1.8, 3], ['bonefish_bucket', 2.3, 4], ['luminous_salmon_bucket', 2.8, 6]];
  return game(view, meta, {
    lives: 3, pointer: false,
    help: ['Держи пробел/касание — рамка поднимается, отпусти — опускается. Держи рыбу в рамке, пока шкала не заполнится.', 'Hold space/touch: the frame rises; let go: it sinks. Keep the fish in the frame until the bar fills.', 'Boşluk/dokunuş: çerçeve yükselir; bırak: iner. Balığı çerçevede tut.'],
    hud: g => [S('Улов', 'Catch', 'Av') + ' ' + g.score, g.data.f ? S(...['Неоновая рыба|Neon fish|Neon balığı', 'Карп жижи|Goo carp|Balçık sazanı', 'Рыба-фонарь|Lanternfish|Fener balığı', 'Костяная рыба|Bonefish|Kemik balığı', 'Светящийся лосось|Luminous salmon|Işıltılı somon'][g.data.f.k].split('|')) : '', '♥'.repeat(Math.max(0, g.lives))],
    start(g) { next(g); },
    update(g, dt) {
      const d = g.data, f = d.f;
      d.bv += (g.keys.jump ? -520 : 420) * dt; d.bv *= 0.92; d.by = clamp(d.by + d.bv * dt, 20, 230 - d.bh); if (d.by === 20 || d.by === 230 - d.bh) d.bv = 0;
      f.t -= dt;
      if (f.t <= 0) { f.target = rand(30, 220); f.t = rand(0.3, 1.2) / f.lvl; }
      f.y += (f.target - f.y) * Math.min(1, dt * 2.4 * f.lvl);
      const inside = f.y > d.by && f.y < d.by + d.bh;
      d.prog = clamp(d.prog + (inside ? 0.28 : -0.2) * dt * (inside ? 1 : f.lvl * 0.8), 0, 1);
      if (inside && Math.random() < dt * 6) note(76 + Math.floor(d.prog * 12), 0.03, { vol: 0.05 });
      if (d.prog >= 1) { g.score += FISH[f.k][2]; g.sfx('win'); g.float(200, 120, '+' + FISH[f.k][2], '#aaec54'); next(g); }
      else if (d.prog <= 0 && d.started) { g.lives--; g.sfx('lose'); g.float(200, 120, S('Сорвалась!', 'Got away!', 'Kaçtı!'), '#ff5470'); if (g.lives <= 0) { g.over(); return; } next(g); }
      if (d.prog > 0.05) d.started = true;
    },
    draw(g, c) {
      const d = g.data;
      const gr = c.createLinearGradient(0, 0, 0, g.H); gr.addColorStop(0, '#1d4a1a'); gr.addColorStop(1, '#0a1f0c'); c.fillStyle = gr; c.fillRect(0, 0, g.W, g.H);
      for (let i = 0; i < 20; i++) { c.fillStyle = 'rgba(160,255,120,.15)'; c.fillRect((i * 53 + g.t * 20) % g.W, (i * 37) % g.H, 2, 2); }
      c.fillStyle = '#2a1640'; c.fillRect(160, 16, 40, 218); c.fillStyle = 'rgba(170,236,84,.35)'; c.fillRect(162, d.by, 36, d.bh); c.strokeStyle = '#aaec54'; c.strokeRect(162.5, d.by + 0.5, 35, d.bh - 1);
      if (d.f) img(c, icon(FISH[d.f.k][0]), 166, d.f.y - 14, 28);
      c.fillStyle = '#2a1640'; c.fillRect(210, 16, 10, 218); c.fillStyle = '#ffd23f'; c.fillRect(210, 234 - 218 * d.prog, 10, 218 * d.prog);
      img(c, playerHead(), 300, 60, 40); c.strokeStyle = '#ddd'; c.beginPath(); c.moveTo(330, 70); c.lineTo(380, 30); c.lineTo(380, 150); c.stroke();
      img(c, icon('goo_carp_bucket'), 360, 180, 40);
    },
  });
  function next(g) {
    const d = g.data, k = Math.min(FISH.length - 1, Math.floor(Math.random() * (1.5 + g.score / 6)));
    Object.assign(d, { by: 120, bv: 0, bh: clamp(70 - g.score * 1.5, 40, 70), prog: 0.25, started: false, f: { k, y: 120, target: 120, t: 0, lvl: FISH[k][1] * (1 + g.score * 0.02) } });
  }
}

// ===================================================================== ore merge (2048)
export function ores2048(view, meta) {
  const ORES = ['coal_ore_icon', 'meteorite_ore', 'amber_deposit', 'stardust_ore', 'luminite_ore', 'moonstone_ore', 'star_ore', 'luminite', 'moonstone', 'amber', 'blood_crystal', 'star_core'];
  const ICON = ['meteorite_stone', 'meteorite_ore', 'amber_deposit', 'stardust_ore', 'luminite_ore', 'moonstone_ore', 'star_ore', 'luminite', 'moonstone', 'amber', 'blood_crystal', 'star_core'];
  void ORES;
  return game(view, meta, {
    lives: 0, w: 300, h: 330,
    help: ['Стрелки/WASD или свайпы. Две одинаковые руды сливаются в следующую. Цель — звёздное ядро (2048).', 'Arrows/WASD or swipes. Two equal ores merge into the next. Aim for the star core (2048).', 'Oklar/WASD ya da kaydırma. İki aynı cevher birleşir.'],
    pad: [[['◀', 'left'], ['▼', 'down']], [['▲', 'up'], ['▶', 'right']]],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, '', ''],
    score: g => g.data.max || 0,
    start(g) { g.data.b = Array(16).fill(0); g.data.max = 0; add(g); add(g); g.data.sx = 0; },
    update(g) {
      const d = g.data;
      let dir = g.pressed.left ? 'L' : g.pressed.right ? 'R' : g.pressed.up ? 'U' : g.pressed.down ? 'D' : null;
      if (g.ptr.clicked) { d.sx = g.ptr.x; d.sy = g.ptr.y; }
      if (g.ptr.released) { const dx = g.ptr.x - d.sx, dy = g.ptr.y - d.sy; if (Math.hypot(dx, dy) > 20) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'); }
      if (!dir) return;
      if (slide(g, dir)) { add(g); g.sfx('tick'); if (!canMove(d.b)) g.over(); }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#1b1536'; c.fillRect(0, 0, g.W, g.H);
      for (let i = 0; i < 16; i++) {
        const x = 14 + (i % 4) * 68, y = 44 + Math.floor(i / 4) * 68, v = d.b ? d.b[i] : 0;
        c.fillStyle = '#2a2253'; c.fillRect(x, y, 64, 64);
        if (v) { c.fillStyle = `hsl(${260 - v * 18},50%,${22 + v * 3}%)`; c.fillRect(x, y, 64, 64); img(c, icon(ICON[Math.min(v - 1, ICON.length - 1)]), x + 8, y + 4, 48); text(c, String(2 ** v), x + 32, y + 60, { size: 7, align: 'center' }); }
      }
    },
  });
  function add(g) { const free = g.data.b.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (free.length) g.data.b[pick(free)] = Math.random() < 0.9 ? 1 : 2; }
  function line(b, idx) { return idx.map(i => b[i]); }
  function slide(g, dir) {
    const b = g.data.b; let moved = false;
    for (let k = 0; k < 4; k++) {
      let idx = [0, 1, 2, 3].map(j => dir === 'L' || dir === 'R' ? k * 4 + j : j * 4 + k);
      if (dir === 'R' || dir === 'D') idx = idx.reverse();
      const vals = line(b, idx).filter(v => v), out = [];
      for (let i = 0; i < vals.length; i++) {
        if (vals[i] === vals[i + 1]) { const v = vals[i] + 1; out.push(v); g.score += 2 ** v; g.data.max = Math.max(g.data.max, 2 ** v); if (2 ** v >= 2048) g.goalCheck(2048); i++; note(60 + v * 2, 0.08); }
        else out.push(vals[i]);
      }
      while (out.length < 4) out.push(0);
      idx.forEach((i, j) => { if (b[i] !== out[j]) moved = true; b[i] = out[j]; });
    }
    return moved;
  }
  function canMove(b) { if (b.includes(0)) return true; for (let i = 0; i < 16; i++) { if (i % 4 < 3 && b[i] === b[i + 1]) return true; if (i < 12 && b[i] === b[i + 4]) return true; } return false; }
}

// ===================================================================== crystals (match three)
export function match3(view, meta) {
  const GEMS = ['luminite', 'moonstone', 'amber', 'blood_crystal', 'star_core', 'atomic_shard'], N = 8, CS = 30;
  return game(view, meta, {
    lives: 0, w: 360, h: 290,
    help: ['Кликни кристалл и соседний — они поменяются. Три и больше в ряд исчезают. 25 ходов.', 'Click a crystal and a neighbour to swap. Three or more in a row vanish. 25 moves.', 'Bir kristale ve komşusuna tıkla. Üç ve fazlası yok olur. 25 hamle.'],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, S('Ходов', 'Moves', 'Hamle') + ' ' + (g.data.moves ?? 25), ''],
    start(g) { const d = g.data; d.moves = 25; d.sel = null; do { d.b = Array.from({ length: N * N }, () => irand(0, GEMS.length - 1)); } while (matches(d.b).size); d.busy = 0; },
    update(g, dt) {
      const d = g.data;
      if (d.busy > 0) { d.busy -= dt; if (d.busy <= 0) cascade(g); return; }
      if (!g.ptr.clicked) return;
      const x = Math.floor((g.ptr.x - 16) / CS), y = Math.floor((g.ptr.y - 40) / CS);
      if (x < 0 || y < 0 || x >= N || y >= N) return;
      const i = y * N + x;
      if (d.sel == null) { d.sel = i; g.sfx('tick'); return; }
      const j = d.sel; d.sel = null;
      if (Math.abs(i % N - j % N) + Math.abs(Math.floor(i / N) - Math.floor(j / N)) !== 1) { d.sel = i; return; }
      [d.b[i], d.b[j]] = [d.b[j], d.b[i]];
      if (!matches(d.b).size) { [d.b[i], d.b[j]] = [d.b[j], d.b[i]]; g.sfx('error'); return; }
      d.moves--; d.chain = 0; cascade(g);
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#15102b'; c.fillRect(0, 0, g.W, g.H);
      for (let i = 0; i < N * N; i++) { const x = 16 + (i % N) * CS, y = 40 + Math.floor(i / N) * CS; c.fillStyle = (i + Math.floor(i / N)) % 2 ? '#1f1840' : '#261e4d'; c.fillRect(x, y, CS, CS); if (d.b && d.b[i] >= 0) img(c, icon(GEMS[d.b[i]]), x + 2, y + 2, CS - 4); if (d.sel === i) { c.strokeStyle = '#ffff55'; c.strokeRect(x + 1.5, y + 1.5, CS - 3, CS - 3); } }
      img(c, playerHead(), 290, 60, 48);
      text(c, '×' + (d.chain || 0), 314, 140, { align: 'center', color: '#ffd23f' });
    },
  });
  function matches(b) {
    const m = new Set();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = b[y * N + x]; if (v < 0) continue;
      if (x < N - 2 && b[y * N + x + 1] === v && b[y * N + x + 2] === v) [0, 1, 2].forEach(k => m.add(y * N + x + k));
      if (y < N - 2 && b[(y + 1) * N + x] === v && b[(y + 2) * N + x] === v) [0, 1, 2].forEach(k => m.add((y + k) * N + x));
    }
    return m;
  }
  function cascade(g) {
    const d = g.data, m = matches(d.b);
    if (!m.size) { if (d.moves <= 0) g.over(); return; }
    d.chain = (d.chain || 0) + 1;
    g.score += m.size * 10 * d.chain; note(64 + d.chain * 3, 0.1);
    for (const i of m) { g.burst(16 + (i % N) * CS + 15, 40 + Math.floor(i / N) * CS + 15, 5, '#ffd23f', 50, 0.4); d.b[i] = -1; }
    for (let x = 0; x < N; x++) { const col = []; for (let y = N - 1; y >= 0; y--) if (d.b[y * N + x] >= 0) col.push(d.b[y * N + x]); for (let y = N - 1, k = 0; y >= 0; y--, k++) d.b[y * N + x] = k < col.length ? col[k] : irand(0, GEMS.length - 1); }
    d.busy = 0.25;
  }
}

// ===================================================================== the tower
export function stack(view, meta) {
  const BLOCKS = ['meteorite_bricks', 'luminite_bricks', 'moonstone_bricks', 'amber_bricks', 'reactor_tiles', 'acid_tuff_bricks', 'magnetite_bricks', 'ember_rock_bricks'];
  return game(view, meta, {
    lives: 0, pointer: false, w: 300, h: 420,
    help: ['Пробел/клик — поставить блок. Что свисает — отпадает. Точно в край — блок не уменьшается.', 'Space/click: drop the block. What overhangs falls off. A perfect drop keeps the size.', 'Boşluk/tıkla: bloğu bırak. Taşan düşer. Tam isabet boyutu korur.'],
    hud: g => [S('Этаж', 'Floor', 'Kat') + ' ' + g.score, (g.data.perfect || 0) > 1 ? S('Идеально ×', 'Perfect ×', 'Kusursuz ×') + g.data.perfect : '', ''],
    start(g) { Object.assign(g.data, { tower: [{ x: 90, w: 120 }], cur: { x: 0, w: 120, v: 120 }, fall: [], cam: 0, perfect: 0 }); },
    update(g, dt) {
      const d = g.data, cur = d.cur;
      cur.x += cur.v * dt; if (cur.x < -cur.w * 0.4 || cur.x + cur.w > g.W + cur.w * 0.4) cur.v *= -1, cur.x = clamp(cur.x, -cur.w * 0.4, g.W - cur.w * 0.6);
      for (const f of d.fall) { f.vy += 600 * dt; f.y += f.vy * dt; }
      d.fall = d.fall.filter(f => f.y < 1000);
      const camT = Math.max(0, d.tower.length * 18 - 220); d.cam += (camT - d.cam) * Math.min(1, dt * 4);
      if (!g.pressed.jump) return;
      const top = d.tower[d.tower.length - 1];
      const l = Math.max(cur.x, top.x), r = Math.min(cur.x + cur.w, top.x + top.w);
      if (r - l <= 0) { d.fall.push({ x: cur.x, w: cur.w, y: yOf(g, d.tower.length), vy: 0, ic: BLOCKS[d.tower.length % BLOCKS.length] }); g.over(); return; }
      const perfect = Math.abs(cur.x - top.x) < 4;
      let nx = l, nw = r - l;
      if (perfect) { nx = top.x; nw = top.w; d.perfect++; g.sfx('coin'); note(72 + Math.min(12, d.perfect), 0.12); if (d.perfect >= 10) found('x_stack', 'st3'); }
      else { d.perfect = 0; g.sfx('hit'); const cutX = cur.x < top.x ? cur.x : r, cutW = cur.w - nw; d.fall.push({ x: cutX, w: cutW, y: yOf(g, d.tower.length), vy: 0, ic: BLOCKS[d.tower.length % BLOCKS.length] }); }
      d.tower.push({ x: nx, w: nw });
      g.score = d.tower.length - 1;
      d.cur = { x: cur.v > 0 ? -nw * 0.4 : g.W - nw * 0.6, w: nw, v: Math.sign(cur.v || 1) * (120 + g.score * 6) };
    },
    draw(g, c) {
      const d = g.data;
      const gr = c.createLinearGradient(0, 0, 0, g.H); gr.addColorStop(0, `hsl(${250 - (g.score || 0) * 3},45%,18%)`); gr.addColorStop(1, '#0b0820'); c.fillStyle = gr; c.fillRect(0, 0, g.W, g.H);
      stars(c, g.W, g.H, g.t);
      c.save(); c.translate(0, d.cam || 0);
      (d.tower || []).forEach((b, i) => row(c, g, b.x, b.w, yOf(g, i), BLOCKS[i % BLOCKS.length]));
      if (d.cur && g.state === 'play') row(c, g, d.cur.x, d.cur.w, yOf(g, d.tower.length), BLOCKS[d.tower.length % BLOCKS.length]);
      for (const f of d.fall || []) row(c, g, f.x, f.w, f.y, f.ic);
      c.restore();
    },
  });
  function yOf(g, i) { return g.H - 30 - i * 18; }
  function row(c, g, x, w, y, ic) { const t = icon(ic); if (!(t.complete && t.naturalWidth)) { c.fillStyle = '#777'; c.fillRect(x, y, w, 18); return; } for (let k = 0; k < w; k += 18) { const ww = Math.min(18, w - k); c.drawImage(t, 8, 8, 48 * ww / 18, 48, x + k, y, ww, 18); } c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y + 16, w, 2); }
}

// ===================================================================== blockfall
export function blocks(view, meta) {
  const C = 14, COLS = 10, ROWS = 18;
  const SHAPES = [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [0, 1], [1, 1], [2, 1]], [[2, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]]];
  const TILES = ['luminite_block', 'moonstone_block', 'amber_block', 'meteorite_bricks', 'reactor_tiles', 'blood_crystal_block', 'magnetite_bricks'];
  return game(view, meta, {
    lives: 0, w: 300, h: 260,
    help: ['← → двигать, ↑ повернуть, ↓ быстрее, пробел — уронить.', '← → move, ↑ turn, ↓ faster, space drops.', '← → hareket, ↑ döndür, ↓ hızlı, boşluk bırak.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['⟳', 'up'], ['▼', 'down'], ['⤓', 'jump']]],
    hud: g => [S('Линий', 'Lines', 'Satır') + ' ' + g.score, '', ''],
    start(g) { Object.assign(g.data, { grid: Array.from({ length: ROWS }, () => Array(COLS).fill(-1)), drop: 0 }); spawn(g); },
    update(g, dt) {
      const d = g.data, p = d.p;
      const tryMove = (dx, dy, cells = p.cells) => { if (fits(d, cells, p.x + dx, p.y + dy)) { p.x += dx; p.y += dy; return true; } return false; };
      if (g.pressed.left) tryMove(-1, 0); if (g.pressed.right) tryMove(1, 0);
      if (g.pressed.up) { const rot = p.cells.map(([x, y]) => [-y, x]); const mx = Math.min(...rot.map(c => c[0])), my = Math.min(...rot.map(c => c[1])); const r = rot.map(([x, y]) => [x - mx, y - my]); for (const k of [0, -1, 1]) if (fits(d, r, p.x + k, p.y)) { p.cells = r; p.x += k; g.sfx('tick'); break; } }
      if (g.pressed.jump) { while (tryMove(0, 1)); lock(g); return; }
      d.drop += dt * (g.keys.down ? 14 : 1.4 + g.score * 0.08);
      while (d.drop >= 1) { d.drop--; if (!tryMove(0, 1)) { lock(g); return; } }
    },
    draw(g, c) {
      const d = g.data, ox = 20, oy = 4;
      c.fillStyle = '#120c24'; c.fillRect(0, 0, g.W, g.H); c.fillStyle = '#1f1840'; c.fillRect(ox, oy, COLS * C, ROWS * C);
      if (!d.grid) return;
      d.grid.forEach((r, y) => r.forEach((v, x) => { if (v >= 0) img(c, icon(TILES[v]), ox + x * C, oy + y * C, C); }));
      if (d.p) { let gy = d.p.y; while (fits(d, d.p.cells, d.p.x, gy + 1)) gy++; c.globalAlpha = 0.25; for (const [x, y] of d.p.cells) img(c, icon(TILES[d.p.t]), ox + (d.p.x + x) * C, oy + (gy + y) * C, C); c.globalAlpha = 1; for (const [x, y] of d.p.cells) img(c, icon(TILES[d.p.t]), ox + (d.p.x + x) * C, oy + (d.p.y + y) * C, C); }
      img(c, playerHead(), 200, 30, 40);
      if (d.next != null) { text(c, S('Дальше', 'Next', 'Sonra'), 200, 100); for (const [x, y] of SHAPES[d.next]) img(c, icon(TILES[d.next]), 200 + x * C, 110 + y * C, C); }
    },
  });
  function fits(d, cells, px, py) { return cells.every(([x, y]) => { const gx = px + x, gy = py + y; return gx >= 0 && gx < COLS && gy < ROWS && (gy < 0 || d.grid[gy][gx] < 0); }); }
  function spawn(g) { const d = g.data, t = d.next ?? irand(0, 6); d.next = irand(0, 6); d.p = { t, cells: SHAPES[t].map(c => [...c]), x: 3, y: 0 }; if (!fits(d, d.p.cells, 3, 0)) g.over(); }
  function lock(g) {
    const d = g.data;
    for (const [x, y] of d.p.cells) if (d.p.y + y >= 0) d.grid[d.p.y + y][d.p.x + x] = d.p.t;
    let cleared = 0;
    d.grid = d.grid.filter(r => { if (r.every(v => v >= 0)) { cleared++; return false; } return true; });
    while (d.grid.length < ROWS) d.grid.unshift(Array(COLS).fill(-1));
    if (cleared) { g.score += cleared; g.sfx(cleared >= 4 ? 'win' : 'coin'); g.burst(90, 120, 20 * cleared, '#ffd23f', 120); } else g.sfx('tick');
    spawn(g);
  }
}

// ===================================================================== minesweeper
export function mines(view, meta) {
  return game(view, meta, {
    lives: 0, w: 360, h: 290,
    help: ['Клик — открыть, правый клик или удержание — флажок. Цифра — сколько динамита рядом. Каждый уровень — больше поле.', 'Click to open, right-click or hold to flag. A number tells how much dynamite is near. Each level a bigger field.', 'Tıkla: aç; sağ tık ya da basılı tut: bayrak.'],
    hud: g => [S('Уровень', 'Level', 'Seviye') + ' ' + ((g.data.lvl || 1)), '⚑ ' + ((g.data.mines || 0) - (g.data.flags || 0)), ''],
    score: g => (g.data.lvl || 1) - 1,
    start(g) { g.data.lvl = 0; level(g); },
    update(g, dt) {
      const d = g.data;
      if (g.ptr.clicked) { d.downAt = g.t; d.downXY = [g.ptr.x, g.ptr.y]; d.held = false; }
      if (g.ptr.down && !d.held && g.t - (d.downAt || 0) > 0.45) { d.held = true; act(g, d.downXY, true); }
      if (g.ptr.released && !d.held) act(g, d.downXY || [g.ptr.x, g.ptr.y], d.right);
      d.right = false;
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#1b1536'; c.fillRect(0, 0, g.W, g.H);
      if (!d.n) return;
      for (let i = 0; i < d.n * d.m; i++) {
        const x = d.ox + (i % d.n) * d.cs, y = d.oy + Math.floor(i / d.n) * d.cs, cell = d.cells[i];
        if (!cell.open) { c.drawImage(tile('plate', d.cs, i % 3), x, y); if (cell.flag) img(c, icon('emergency_button'), x + 2, y + 2, d.cs - 4); }
        else { c.fillStyle = '#2a2253'; c.fillRect(x, y, d.cs, d.cs); if (cell.mine) img(c, icon('mega_dynamite'), x + 1, y + 1, d.cs - 2); else if (cell.n) text(c, String(cell.n), x + d.cs / 2, y + d.cs / 2 + 4, { align: 'center', size: Math.max(6, d.cs / 3), color: ['', '#45c4ff', '#62d64a', '#ff5470', '#b18cff', '#ffd23f', '#9ad8ff', '#fff', '#aaa'][cell.n] }); }
        c.strokeStyle = 'rgba(0,0,0,.3)'; c.strokeRect(x + 0.5, y + 0.5, d.cs - 1, d.cs - 1);
      }
    },
  });
  function level(g) {
    const d = g.data; d.lvl++;
    d.n = Math.min(16, 6 + d.lvl * 2); d.m = Math.min(10, 5 + d.lvl); d.mines = Math.round(d.n * d.m * Math.min(0.2, 0.12 + d.lvl * 0.015));
    d.cs = Math.floor(Math.min((g.W - 16) / d.n, (g.H - 40) / d.m)); d.ox = (g.W - d.cs * d.n) / 2; d.oy = 34 + (g.H - 38 - d.cs * d.m) / 2;
    d.cells = Array.from({ length: d.n * d.m }, () => ({ mine: false, open: false, flag: false, n: 0 })); d.first = true; d.flags = 0;
  }
  function nb(d, i) { const x = i % d.n, y = Math.floor(i / d.n), out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && x + dx < d.n && y + dy >= 0 && y + dy < d.m) out.push((y + dy) * d.n + x + dx); return out; }
  function act(g, [px, py], flag) {
    const d = g.data, x = Math.floor((px - d.ox) / d.cs), y = Math.floor((py - d.oy) / d.cs);
    if (x < 0 || y < 0 || x >= d.n || y >= d.m) return;
    const i = y * d.n + x, cell = d.cells[i];
    if (flag) { if (!cell.open) { cell.flag = !cell.flag; d.flags += cell.flag ? 1 : -1; g.sfx('tick'); } return; }
    if (cell.flag || cell.open) return;
    if (d.first) { d.first = false; const safe = new Set([i, ...nb(d, i)]); let k = 0; while (k < d.mines) { const j = irand(0, d.cells.length - 1); if (!safe.has(j) && !d.cells[j].mine) { d.cells[j].mine = true; k++; } } d.cells.forEach((c, j) => (c.n = nb(d, j).filter(q => d.cells[q].mine).length)); }
    if (cell.mine) { d.cells.forEach(c => { if (c.mine) c.open = true; }); g.sfx('boom'); g.shake(8, 0.5); g.burst(px, py, 50, '#ff9a3c', 160); g.over(); return; }
    const stack = [i];
    while (stack.length) { const j = stack.pop(), c = d.cells[j]; if (c.open || c.flag) continue; c.open = true; if (!c.n) stack.push(...nb(d, j)); }
    g.sfx('select');
    if (d.cells.every(c => c.open || c.mine)) { g.sfx('win'); g.goalCheck(d.lvl); level(g); }
  }
}
// right click flags in the minesweeper (the canvas never shows the browser's menu)
addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.gbox')) e.preventDefault(); });

// ===================================================================== the bunker maze
export function maze(view, meta) {
  return game(view, meta, {
    lives: 0,
    help: ['Стрелки/WASD или свайпы. Найди сундук бункера, пока не погас фонарь. Фонарики продлевают свет.', 'Arrows/WASD or swipes. Find the bunker chest before your light goes out. Flares give more light.', 'Oklar/WASD. Fenerin sönmeden sandığı bul.'],
    pad: [[['◀', 'left'], ['▼', 'down']], [['▲', 'up'], ['▶', 'right']]],
    hud: g => [S('Лабиринтов', 'Mazes', 'Labirent') + ' ' + g.score, S('Свет', 'Light', 'Işık') + ' ' + Math.max(0, Math.ceil(g.data.light || 0)), ''],
    start(g) { g.data.n = 0; next(g); },
    update(g, dt) {
      const d = g.data;
      d.light -= dt; if (d.light <= 0) { g.over(); return; }
      let dir = g.pressed.left ? [-1, 0] : g.pressed.right ? [1, 0] : g.pressed.up ? [0, -1] : g.pressed.down ? [0, 1] : null;
      d.hold = (d.hold || 0) - dt;
      if (!dir && d.hold <= 0) { dir = g.keys.left ? [-1, 0] : g.keys.right ? [1, 0] : g.keys.up ? [0, -1] : g.keys.down ? [0, 1] : null; if (dir) d.hold = 0.11; }
      if (g.ptr.clicked) { d.sx = g.ptr.x; d.sy = g.ptr.y; }
      if (g.ptr.released) { const dx = g.ptr.x - d.sx, dy = g.ptr.y - d.sy; if (Math.hypot(dx, dy) > 10) dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; }
      if (!dir) return;
      const nx = d.px + dir[0], ny = d.py + dir[1];
      if (d.g[ny] && d.g[ny][nx] === 0) { d.px = nx; d.py = ny; g.sfx('tick'); }
      const f = d.flares.findIndex(f => f[0] === d.px && f[1] === d.py); if (f >= 0) { d.flares.splice(f, 1); d.light += 8; g.sfx('power'); }
      if (d.px === d.ex && d.py === d.ey) { g.score++; g.sfx('win'); next(g); }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#000'; c.fillRect(0, 0, g.W, g.H);
      if (!d.g) return;
      const cs = d.cs, ox = (g.W - d.w * cs) / 2, oy = (g.H - d.h * cs) / 2, R = 3.2 + Math.min(4, d.light / 6);
      for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
        const dd = Math.hypot(x - d.px, y - d.py); if (dd > R + 1) continue;
        c.drawImage(tile(d.g[y][x] ? 'plate' : 'stone', cs, (x * 7 + y) % 4), ox + x * cs, oy + y * cs);
        c.fillStyle = `rgba(0,0,0,${clamp((dd - R + 1.5) / 2.5, 0, 1)})`; c.fillRect(ox + x * cs, oy + y * cs, cs, cs);
      }
      for (const [x, y] of d.flares) if (Math.hypot(x - d.px, y - d.py) <= R) img(c, icon('cave_flare'), ox + x * cs, oy + y * cs, cs);
      if (Math.hypot(d.ex - d.px, d.ey - d.py) <= R) img(c, icon('bunker_chest'), ox + d.ex * cs, oy + d.ey * cs, cs);
      img(c, playerHead(), ox + d.px * cs + 1, oy + d.py * cs + 1, cs - 2);
    },
  });
  function next(g) {
    const d = g.data; d.n++;
    const w = Math.min(41, 11 + d.n * 4) | 1, h = Math.min(25, 9 + d.n * 2) | 1;
    const G = Array.from({ length: h }, () => Array(w).fill(1));
    const st = [[1, 1]]; G[1][1] = 0;
    while (st.length) { const [x, y] = st[st.length - 1]; const ns = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && G[ny][nx]); if (!ns.length) { st.pop(); continue; } const [nx, ny, dx, dy] = pick(ns); G[y + dy / 2][x + dx / 2] = 0; G[ny][nx] = 0; st.push([nx, ny]); }
    const flares = []; for (let i = 0; i < 2 + d.n; i++) { let x, y; do { x = irand(1, w - 2); y = irand(1, h - 2); } while (G[y][x]); flares.push([x, y]); }
    Object.assign(d, { g: G, w, h, px: 1, py: 1, ex: w - 2, ey: h - 2, cs: Math.floor(Math.min((g.W - 10) / w, (g.H - 10) / h)), light: 20 + d.n * 4, flares });
  }
}

// ===================================================================== cables
export function cables(view, meta) {
  // a piece: which of its four sides (N E S W) have cable; a turn moves each side one step clockwise
  return game(view, meta, {
    lives: 0,
    help: ['Кликай по кускам кабеля, чтобы повернуть. Соедини зарядник (слева) с пушкой (справа). Поле растёт.', 'Click the cable pieces to turn them. Connect the charger (left) to the cannon (right). The field grows.', 'Kablo parçalarına tıklayıp çevir. Şarj cihazını topa bağla.'],
    hud: g => [S('Уровень', 'Level', 'Seviye') + ' ' + ((g.data.lvl || 0) + 1), S('Ходов', 'Turns', 'Hamle') + ' ' + (g.data.turns || 0), ''],
    score: g => g.data.lvl || 0,
    start(g) { g.data.lvl = 0; level(g); },
    update(g) {
      const d = g.data;
      if (d.won > 0) { d.won -= 1 / 60; if (d.won <= 0) { d.lvl++; g.goalCheck(d.lvl); level(g); } return; }
      if (!g.ptr.clicked) return;
      const x = Math.floor((g.ptr.x - d.ox) / d.cs), y = Math.floor((g.ptr.y - d.oy) / d.cs);
      if (x < 0 || y < 0 || x >= d.n || y >= d.m) return;
      const p = d.p[y * d.n + x]; p.s = [p.s[3], p.s[0], p.s[1], p.s[2]]; d.turns++; g.sfx('tick');
      powered(d);
      if (d.on.has(d.goal)) { d.won = 1; g.sfx('win'); g.score = d.lvl + 1; }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#15102b'; c.fillRect(0, 0, g.W, g.H);
      if (!d.p) return;
      img(c, icon('charger'), d.ox - d.cs - 4, d.oy + d.sy * d.cs, d.cs);
      img(c, icon('cannon'), d.ox + d.n * d.cs + 4, d.oy + d.gy * d.cs - 4, d.cs + 8);
      for (let i = 0; i < d.p.length; i++) {
        const x = d.ox + (i % d.n) * d.cs, y = d.oy + Math.floor(i / d.n) * d.cs, p = d.p[i], on = d.on.has(i), h = d.cs / 2, w = Math.max(3, d.cs / 6);
        c.fillStyle = '#1f1840'; c.fillRect(x + 1, y + 1, d.cs - 2, d.cs - 2);
        c.fillStyle = on ? '#aaec54' : '#5a4a8a';
        if (p.s[0]) c.fillRect(x + h - w / 2, y, w, h + w / 2); if (p.s[2]) c.fillRect(x + h - w / 2, y + h - w / 2, w, h + w / 2);
        if (p.s[1]) c.fillRect(x + h - w / 2, y + h - w / 2, h + w / 2, w); if (p.s[3]) c.fillRect(x, y + h - w / 2, h + w / 2, w);
      }
    },
  });
  function level(g) {
    const d = g.data, n = Math.min(10, 4 + d.lvl), m = Math.min(7, 3 + Math.floor(d.lvl / 2));
    d.n = n; d.m = m; d.cs = Math.floor(Math.min((g.W - 120) / n, (g.H - 50) / m)); d.ox = (g.W - d.cs * n) / 2; d.oy = 36 + (g.H - 40 - d.cs * m) / 2;
    // a random spanning tree; its cable is right by construction, then every piece is turned at random
    const p = Array.from({ length: n * m }, () => ({ s: [0, 0, 0, 0] })), seen = new Set([0]), st = [0];
    while (st.length) { const i = st[st.length - 1], x = i % n, y = Math.floor(i / n); const ns = [[0, -1, 0, 2], [1, 0, 1, 3], [0, 1, 2, 0], [-1, 0, 3, 1]].filter(([dx, dy]) => x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < m && !seen.has((y + dy) * n + x + dx)); if (!ns.length) { st.pop(); continue; } const [dx, dy, a, b] = pick(ns); const j = (y + dy) * n + x + dx; p[i].s[a] = 1; p[j].s[b] = 1; seen.add(j); st.push(j); }
    d.sy = irand(0, m - 1); d.gy = irand(0, m - 1); d.start = d.sy * n; d.goal = d.gy * n + n - 1;
    p[d.start].s[3] = 1; p[d.goal].s[1] = 1;
    for (const q of p) for (let k = irand(0, 3); k > 0; k--) q.s = [q.s[3], q.s[0], q.s[1], q.s[2]];
    d.p = p; d.turns = 0; d.won = 0; powered(d);
  }
  function powered(d) {
    const on = new Set(), q = [];
    if (d.p[d.start].s[3]) { on.add(d.start); q.push(d.start); }
    while (q.length) { const i = q.pop(), x = i % d.n, y = Math.floor(i / d.n); [[0, -1, 0, 2], [1, 0, 1, 3], [0, 1, 2, 0], [-1, 0, 3, 1]].forEach(([dx, dy, a, b]) => { const nx = x + dx, ny = y + dy, j = ny * d.n + nx; if (nx < 0 || ny < 0 || nx >= d.n || ny >= d.m || on.has(j)) return; if (d.p[i].s[a] && d.p[j].s[b]) { on.add(j); q.push(j); } }); }
    if (on.has(d.goal) && !d.p[d.goal].s[1]) on.delete(d.goal);
    d.on = on;
  }
}

// ===================================================================== the miner
export function miner(view, meta) {
  const C = 16, COLS = 30;
  const ORES = [['luminite_ore', 10], ['stardust_ore', 15], ['amber_deposit', 20], ['moonstone_ore', 30], ['star_ore', 50], ['meteorite_ore', 25]];
  return game(view, meta, {
    lives: 0,
    help: ['← → ↓ копать (свайпы на телефоне). Руда — очки, пузырь — воздух. Жижа и обвал — конец. Глубже — дороже руда.', '← → ↓ to dig (swipes on a phone). Ore: points, a bubble: air. Goo and cave-ins end it. Deeper ore is worth more.', '← → ↓ kaz. Cevher puan, kabarcık hava.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['▼', 'down']]],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, S('Глубина', 'Depth', 'Derinlik') + ' ' + (g.data.py || 0), S('Воздух', 'Air', 'Hava') + ' ' + Math.max(0, Math.ceil(g.data.air || 0))],
    start(g) { Object.assign(g.data, { rows: [], px: 15, py: 0, air: 30, cam: 0 }); for (let y = 0; y < 30; y++) g.data.rows.push(genRow(y)); g.data.rows[0][15] = 0; g.data.rows[1][15] = 'dirt'; },
    update(g, dt) {
      const d = g.data;
      d.air -= dt * (1 + d.py / 80); if (d.air <= 0) { g.over(); return; }
      let dir = g.pressed.left ? -1 : g.pressed.right ? 1 : g.pressed.down ? 'd' : null;
      if (g.ptr.clicked) { d.sx = g.ptr.x; d.sy = g.ptr.y; }
      if (g.ptr.released) { const dx = g.ptr.x - d.sx, dy = g.ptr.y - d.sy; if (Math.hypot(dx, dy) > 10) dir = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 'd'; }
      if (dir === null) return;
      let nx = d.px, ny = d.py; if (dir === 'd') ny++; else nx = clamp(nx + dir, 0, COLS - 1);
      while (d.rows.length < ny + 30) d.rows.push(genRow(d.rows.length));
      const cell = d.rows[ny][nx];
      if (cell === 'goo') { g.burst(160, 120, 30, '#7df04a'); g.sfx('splash'); g.over(); return; }
      if (cell === 'air') { d.air = Math.min(40, d.air + 10); g.sfx('power'); }
      else if (cell && cell !== 'dirt' && cell !== 'stone' && cell !== 0) { const o = ORES.find(o => o[0] === cell); const pts = Math.round(o[1] * (1 + ny / 60)); g.score += pts; g.float(nx * C + 8 - 0, ny * C - d.cam, '+' + pts); g.sfx('coin'); }
      else g.sfx('hit');
      d.rows[ny][nx] = 0; d.px = nx; d.py = ny;
      // cave-in: a boulder over an empty cell falls
      for (let y = Math.max(1, ny - 6); y < ny; y++) if (d.rows[y][nx] === 'boulder' && d.rows[y + 1][nx] === 0 && y + 1 === ny) { g.shake(6, 0.4); g.sfx('boom'); g.over(); return; }
    },
    draw(g, c) {
      const d = g.data;
      if (!d.rows) return;
      d.cam += ((d.py - 6) * C - d.cam) * 0.2;
      c.fillStyle = '#0b0820'; c.fillRect(0, 0, g.W, g.H);
      const y0 = Math.max(0, Math.floor(d.cam / C));
      for (let y = y0; y < y0 + Math.ceil(g.H / C) + 1 && y < d.rows.length; y++) for (let x = 0; x < COLS; x++) {
        const v = d.rows[y][x], X = x * C, Y = y * C - d.cam;
        if (v === 0) { c.fillStyle = '#1a1230'; c.fillRect(X, Y, C, C); continue; }
        if (v === 'goo') { c.fillStyle = '#7df04a'; c.fillRect(X, Y, C, C); continue; }
        if (v === 'air') { c.fillStyle = '#1a1230'; c.fillRect(X, Y, C, C); c.fillStyle = '#9ad8ff'; c.beginPath(); c.arc(X + 8, Y + 8, 4, 0, 7); c.fill(); continue; }
        c.drawImage(tile(v === 'dirt' ? 'dirt' : v === 'boulder' ? 'obsidian' : 'stone', C, (x + y) % 5), X, Y);
        if (v !== 'dirt' && v !== 'stone' && v !== 'boulder') img(c, icon(v), X, Y, C);
      }
      img(c, playerHead(), d.px * C + 1, d.py * C - d.cam + 1, C - 2);
    },
  });
  function genRow(y) {
    return Array.from({ length: COLS }, () => {
      if (y < 2) return y === 0 ? 0 : 'dirt';
      const r = Math.random(), deep = Math.min(1, y / 120);
      if (r < 0.02 + deep * 0.05) return 'goo';
      if (r < 0.06 + deep * 0.06) return 'boulder';
      if (r < 0.08 + deep * 0.06) return 'air';
      if (r < 0.2 + deep * 0.08) return ORES[Math.min(ORES.length - 1, Math.floor(Math.random() * (2 + deep * 5)))][0];
      return y < 8 ? 'dirt' : 'stone';
    });
  }
}

// ===================================================================== the brewer (the mod's real brewing recipes, data/brewing.json)
export function brew(view, meta) {
  let recipes = [];
  data('brewing').then(rs => { recipes = rs; }).catch(() => {});
  const pics = {};
  const pic = r => { if (!r.img) return null; if (!pics[r.img]) { const im = new Image(); im.src = r.img; pics[r.img] = im; } return pics[r.img]; };
  return game(view, meta, {
    lives: 3,
    help: ['Посетитель заказывает зелье. Кликни ингредиент, который превращает основу в заказ (настоящие рецепты мода).', 'A visitor orders a potion. Click the ingredient that turns the base into the order (the mod\'s real recipes).', 'Bir ziyaretçi iksir istiyor. Tabanı siparişe çeviren malzemeye tıkla.'],
    hud: g => [S('Зелий', 'Potions', 'İksir') + ' ' + g.score, Math.max(0, Math.ceil(g.data.left || 0)) + ' s', '♥'.repeat(Math.max(0, g.lives))],
    start(g) { g.data.order = null; g.data.wait = 0.5; },
    update(g, dt) {
      const d = g.data;
      if (!d.order) { d.wait -= dt; if (d.wait <= 0) order(g); return; }
      d.left -= dt;
      if (d.left <= 0) { g.lives--; g.sfx('hurt'); d.order = null; d.wait = 0.8; if (g.lives <= 0) g.over(); return; }
      if (!g.ptr.clicked) return;
      d.opts.forEach((o, i) => {
        const x = 30 + i * 108, y = 186;
        if (g.ptr.x > x && g.ptr.x < x + 96 && g.ptr.y > y && g.ptr.y < y + 74) {
          if (o.id === d.order.reagent) { g.score++; g.sfx('win'); g.burst(240, 100, 24, '#b18cff'); g.float(240, 90, '+1'); }
          else { g.lives--; g.sfx('error'); g.shake(4, 0.2); if (g.lives <= 0) { g.over(); return; } }
          d.order = null; d.wait = 0.6;
        }
      });
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#21183c'; c.fillRect(0, 0, g.W, g.H);
      for (let x = 0; x < g.W; x += 16) c.drawImage(tile('wood', 16, x), x, 170);
      img(c, icon('potion_mixer'), 300, 96, 56);
      if (!d.order) { text(c, S('Следующий посетитель…', 'Next visitor…', 'Sıradaki ziyaretçi…'), g.W / 2, 140, { align: 'center' }); return; }
      drawMob(c, d.order.mob, 4, 10, 40, 110);
      text(c, S('Хочу:', 'I want:', 'İstiyorum:'), 130, 44);
      text(c, L(d.order.outName).slice(0, 30), 130, 62, { color: '#ffff55', size: 8 });
      text(c, S('Основа: ', 'Base: ', 'Taban: ') + L(d.order.baseName).slice(0, 24), 130, 84, { size: 7, color: '#b18cff' });
      d.opts.forEach((o, i) => { const x = 30 + i * 108, y = 186; c.fillStyle = '#2a2253'; c.fillRect(x, y, 96, 74); const im = pic(o.r); if (im) img(c, im, x + 28, y + 6, 40); text(c, L(o.r.name).slice(0, 14), x + 48, y + 66, { align: 'center', size: 5 }); });
    },
  });
  function order(g) {
    const d = g.data;
    if (!recipes.length) { d.wait = 0.5; return; }
    const r = pick(recipes);
    const pool = [...new Map(recipes.filter(x => x.reagent !== r.reagent).map(x => [x.reagent, x])).values()];
    const opts = [{ id: r.reagent, r: r.r }];
    while (opts.length < 4 && pool.length) { const o = pool.splice(irand(0, pool.length - 1), 1)[0]; opts.push({ id: o.reagent, r: o.r }); }
    opts.sort(() => Math.random() - 0.5);
    d.order = { reagent: r.reagent, outName: r.outName, baseName: r.baseName, mob: pick(['little_titan', 'meteor_thrower', 'frost_skeleton', 'radioactive_zombie', 'temple_guardian']) };
    d.opts = opts; d.left = Math.max(4, 10 - g.score * 0.3);
  }
}
