// Arcade games, part 1 (16.12.2026): titan run, meteor rain, cannon defense, glow bat, star serpent, invasion,
// asteroids, reactor (breakout), missile defense, and the boomerang hammer made anew (a real throw, dirt walls, your head).
import { game, S, rand, irand, pick, clamp, hit, circleHit, text, img, stars } from '../kit.js';
import { icon, drawMob, face, tile, playerHead, MOBS } from '../sprites.js';
import { found } from '../eggs.js';

const GROUND = (c, W, y, kind = 'wastes_grass', off = 0) => { const t = tile(kind, 16); for (let x = -((off % 16 + 16) % 16); x < W; x += 16) { c.drawImage(t, x, y); c.drawImage(tile('dirt', 16), x, y + 16); c.drawImage(tile('dirt', 16, 3), x, y + 32); } };
const SKY = (c, W, H, top = '#1a1040', bottom = '#3b2470') => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, bottom); c.fillStyle = gr; c.fillRect(0, 0, W, H); };

// ===================================================================== titan run
export function runner(view, meta) {
  const GY = 222;
  return game(view, meta, {
    pointer: false, lives: 0, levelEvery: 25,
    help: ['Пробел, ↑ или касание — прыжок (держи — выше). ↓ — пригнуться.', 'Space, ↑ or a tap: jump (hold: higher). ↓: duck.', 'Boşluk, ↑ ya da dokunuş: zıpla (basılı tut: daha yüksek). ↓: eğil.'],
    pad: [[['↓', 'down']], [['⤒', 'jump']]],
    start(g) { Object.assign(g.data, { y: GY - 40, vy: 0, on: true, obs: [], coins: [], next: 1, dist: 0, seedShown: false, frame: 0 }); },
    update(g, dt) {
      const d = g.data, sp = 150 + 22 * g.level;
      d.dist += sp * dt / 10; g.score = Math.floor(d.dist) + (d.bonus || 0);
      const duck = g.keys.down && d.on;
      if ((g.pressed.jump || g.pressed.up) && d.on) { d.vy = -330; d.on = false; g.sfx('jump'); }
      if (!g.keys.jump && !g.keys.up && d.vy < -120) d.vy += 900 * dt;   // let go early: a lower jump
      d.vy += 980 * dt; d.y += d.vy * dt;
      if (d.y >= GY - 40) { d.y = GY - 40; d.vy = 0; d.on = true; }
      d.frame += dt * sp / 18;
      d.next -= dt;
      if (d.next <= 0) {
        const kinds = ['goo', 'creeper', 'meteor', 'spider', 'bat', 'rat'];
        const k = pick(g.level < 1.6 ? ['goo', 'creeper', 'rat'] : kinds);
        const o = { k, x: g.W + 20, w: 28, h: 28, y: GY - 28, vy: 0 };
        if (k === 'goo') Object.assign(o, { w: 34, h: 10, y: GY - 8 });
        if (k === 'creeper') Object.assign(o, { w: 30, h: 40, y: GY - 40 });
        if (k === 'spider') Object.assign(o, { w: 44, h: 22, y: GY - 22 });
        if (k === 'rat') Object.assign(o, { w: 34, h: 18, y: GY - 18 });
        if (k === 'bat') Object.assign(o, { w: 26, h: 20, y: GY - 62 });
        if (k === 'meteor') Object.assign(o, { w: 24, h: 24, y: -30, x: g.W * rand(0.55, 1.05), vy: 170 });
        d.obs.push(o);
        if (Math.random() < 0.5) d.coins.push({ x: g.W + 60, y: GY - rand(50, 110), w: 14, h: 14 });
        d.next = rand(0.75, 1.45) / Math.sqrt(g.level);
      }
      if (!d.seedShown && d.dist > 3000) { d.seedShown = true; d.coins.push({ x: g.W + 40, y: GY - 90, w: 16, h: 16, seed: true }); }
      const me = { x: 64, y: duck ? d.y + 18 : d.y, w: 34, h: duck ? 22 : 40 };
      for (const o of d.obs) {
        o.x -= sp * dt; if (o.vy) { o.y += o.vy * dt; o.x -= 40 * dt; if (o.y > GY - o.h) { o.y = GY - o.h; o.vy = 0; g.burst(o.x + 12, GY, 10, '#ff9a3c'); g.shake(2, 0.1); } }
        if (hit(me, o, 0.7)) { g.burst(me.x + 16, me.y + 20, 24, '#aaec54'); g.shake(6, 0.3); g.over(); return; }
      }
      for (const c of d.coins) {
        c.x -= sp * dt;
        if (!c.got && hit(me, c, 1)) {
          c.got = true;
          if (c.seed) { found('x_seed', 'se4'); g.float(c.x, c.y, S('СЕМЕЧКО!', 'A SEED!', 'TOHUM!'), '#aaec54'); g.sfx('secret'); d.bonus = (d.bonus || 0) + 500; }
          else { d.bonus = (d.bonus || 0) + 10; g.sfx('coin'); g.float(c.x, c.y, '+10'); }
        }
      }
      d.obs = d.obs.filter(o => o.x > -60); d.coins = d.coins.filter(c => c.x > -30 && !c.got);
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#2a1660', '#7a4fc0'); stars(c, g.W, 140, g.t, 40);
      // hills far away
      c.fillStyle = '#3d2a78';
      for (let i = 0; i < 8; i++) { const x = ((i * 90 - (d.dist || 0) * 0.8) % 720 + 720) % 720 - 120; c.fillRect(x, 170 - (i % 3) * 18, 110, 80); }
      GROUND(c, g.W, GY, 'wastes_grass', (d.dist || 0) * 10);
      for (const o of d.obs || []) {
        if (o.k === 'goo') { c.fillStyle = '#7df04a'; c.fillRect(o.x, o.y + 2, o.w, o.h - 2); c.fillStyle = '#c8ff8a'; c.fillRect(o.x + 4, o.y + 2, 8, 2); }
        else if (o.k === 'meteor') img(c, icon('meteorite'), o.x - 4, o.y - 4, 32);
        else if (o.k === 'bat') img(c, face('glow_bat', 0), o.x - 3, o.y - 6, 32);
        else drawMob(c, { creeper: 'radioactive_creeper', spider: 'radioactive_spider', rat: 'radioactive_rat' }[o.k], Math.floor(g.t * 8), o.x - 14, o.y + o.h - 58, 58, true);
      }
      for (const k of d.coins || []) img(c, icon(k.seed ? 'radiant_sapling' : 'stardust'), k.x - 3, k.y - 3, k.seed ? 24 : 20);
      const duck = g.keys.down && d.on;
      if (d.y != null) {
        if (duck) drawMob(c, 'little_titan', 0, 50, d.y + 4, 60, false);
        else drawMob(c, 'little_titan', d.on ? Math.floor(d.frame) % 4 : 1, 50, d.y - 18, 60, false);
      }
      text(c, Math.floor(d.dist || 0) + ' m', g.W - 10, 26, { align: 'right', size: 8 });
    },
  });
}

// ===================================================================== meteor rain
export function dodge(view, meta) {
  const KINDS = [['meteorite', 0], ['speed_throwing_meteorite', 0], ['frost_throwing_meteorite', 0], ['storm_throwing_meteorite', 0],
    ['dynamite_throwing_meteorite', 'boom'], ['strength_throwing_meteorite', 0], ['healing_throwing_meteorite', 'heal'], ['stardust', 'dust']];
  return game(view, meta, {
    lives: 3,
    help: ['← → или веди пальцем/мышью. Звёздная пыль — очки, целебный метеорит — жизнь, динамитный взрывается.', '← → or drag. Stardust: points; the healing meteorite: a life; the dynamite one explodes.', '← → ya da sürükle. Yıldız tozu: puan; şifalı: can; dinamitli patlar.'],
    pad: [[['◀', 'left'], ['▶', 'right']]],
    start(g) { Object.assign(g.data, { x: g.W / 2, items: [], next: 0.5, inv: 0 }); },
    update(g, dt) {
      const d = g.data;
      if (g.keys.left) d.x -= 260 * dt; if (g.keys.right) d.x += 260 * dt;
      if (g.ptr.down) d.x += (g.ptr.x - d.x) * Math.min(1, dt * 12);
      d.x = clamp(d.x, 14, g.W - 14);
      g.score += dt * 10;
      d.inv = Math.max(0, d.inv - dt);
      d.next -= dt;
      if (d.next <= 0) {
        const [ic, kind] = Math.random() < 0.22 ? KINDS[7] : Math.random() < 0.05 ? KINDS[6] : pick(KINDS.slice(0, 6));
        d.items.push({ ic, kind, x: rand(10, g.W - 10), y: -20, vx: rand(-30, 30), vy: rand(80, 130) * (0.8 + g.level * 0.25), r: kind === 'dust' ? 9 : 11, rot: 0 });
        d.next = rand(0.25, 0.6) / Math.sqrt(g.level);
      }
      const me = { x: d.x, y: g.H - 30, r: 10 };
      for (const m of d.items) {
        m.x += m.vx * dt; m.y += m.vy * dt; m.rot += dt * 4;
        if (m.x < 8 || m.x > g.W - 8) m.vx *= -1;
        if (!m.gone && circleHit(me, m)) {
          m.gone = true;
          if (m.kind === 'dust') { g.add(15); g.sfx('coin'); g.float(m.x, m.y, '+15'); }
          else if (m.kind === 'heal') { g.lives = Math.min(5, g.lives + 1); g.sfx('power'); g.float(m.x, m.y, '♥', '#ff5470'); }
          else if (d.inv <= 0) {
            g.lives--; d.inv = 1.2; g.sfx('hurt'); g.shake(5, 0.25); g.burst(m.x, m.y, 16, '#ff9a3c');
            if (m.kind === 'boom') { g.burst(m.x, m.y, 40, '#ffd23f', 160); g.sfx('boom'); }
            if (g.lives <= 0) { g.over(); return; }
          }
        }
        if (m.y > g.H - 14 && !m.gone && m.kind !== 'dust') { m.gone = true; g.burst(m.x, g.H - 12, 8, '#ff9a3c', 60); }
      }
      d.items = d.items.filter(m => !m.gone && m.y < g.H + 20);
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#0b0820', '#2a1660'); stars(c, g.W, g.H, g.t);
      GROUND(c, g.W, g.H - 14, 'wastes_grass');
      for (const m of d.items || []) { c.save(); c.translate(m.x, m.y); c.rotate(m.rot); img(c, icon(m.ic), -12, -12, 24); c.restore(); }
      if (d.x != null && (d.inv <= 0 || Math.floor(g.t * 12) % 2)) img(c, playerHead(), d.x - 12, g.H - 42, 24);
    },
  });
}

// ===================================================================== cannon defense
export function defense(view, meta) {
  return game(view, meta, {
    lives: 10, levelEvery: 20,
    help: ['Кликай или касайся — пушка бьёт с орбиты в это место. Не дай мобам дойти.', 'Click or tap: the cannon strikes that spot from orbit. Don\'t let the mobs reach it.', 'Tıkla ya da dokun: top oraya yörüngeden vurur.'],
    start(g) { Object.assign(g.data, { mobs: [], strikes: [], next: 1, cool: 0, wave: 1, killed: 0 }); },
    hud: g => [S('Убито', 'Kills', 'Öldürülen') + ' ' + (g.data.killed || 0), S('Волна', 'Wave', 'Dalga') + ' ' + (g.data.wave || 1), '♥ ' + g.lives],
    score: g => g.data.killed,
    update(g, dt) {
      const d = g.data;
      d.cool -= dt;
      if (g.ptr.clicked && d.cool <= 0) { d.strikes.push({ x: g.ptr.x, y: g.ptr.y, t: 0.35, r: 30 }); d.cool = 0.45; g.sfx('shoot'); }
      d.next -= dt;
      d.wave = 1 + Math.floor(g.t / 20);
      if (d.next <= 0) {
        const id = pick(g.level < 2 ? ['radioactive_zombie', 'radioactive_rat'] : ['radioactive_zombie', 'radioactive_rat', 'irradiated_brute', 'radioactive_spider', 'wastes_stalker', 'meteor_thrower']);
        const hp = id === 'irradiated_brute' ? 3 : id === 'wastes_stalker' ? 2 : 1;
        d.mobs.push({ id, x: g.W + 20, y: rand(110, g.H - 40), sp: rand(18, 30) * (id === 'radioactive_rat' ? 2 : 1) * (0.9 + g.level * 0.15), hp, max: hp, f: 0 });
        d.next = rand(0.6, 1.4) / Math.sqrt(g.level);
      }
      for (const s of d.strikes) {
        s.t -= dt;
        if (s.t <= 0 && !s.done) {
          s.done = true; g.sfx('boom'); g.shake(3, 0.15); g.burst(s.x, s.y, 26, '#aaec54', 120);
          for (const m of d.mobs) if (Math.hypot(m.x + 16 - s.x, m.y + 20 - s.y) < s.r + 10) { m.hp--; if (m.hp <= 0) { m.dead = true; d.killed++; g.float(m.x + 16, m.y, '+1'); } }
        }
      }
      d.strikes = d.strikes.filter(s => s.t > -0.3);
      for (const m of d.mobs) {
        m.x -= m.sp * dt; m.f += dt * 6;
        if (m.x < 60) { m.dead = true; g.lives--; g.sfx('hurt'); g.shake(5, 0.2); if (g.lives <= 0) { g.over(); return; } }
      }
      d.mobs = d.mobs.filter(m => !m.dead);
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#1a1040', '#4a2c80'); stars(c, g.W, 90, g.t);
      for (let y = 100; y < g.H; y += 16) for (let x = 0; x < g.W; x += 16) c.drawImage(tile(y === 100 ? 'wastes_grass' : 'wastes', 16, (x * 7 + y) % 5), x, y);
      c.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 116; y < g.H; y += 32) c.fillRect(0, y, g.W, 16);
      img(c, icon('cannon'), 6, g.H / 2 - 30, 64);
      for (const m of [...(d.mobs || [])].sort((a, b) => a.y - b.y)) {
        drawMob(c, m.id, Math.floor(m.f), m.x - 16, m.y - 30, 64, true);
        if (m.max > 1) { c.fillStyle = '#300'; c.fillRect(m.x, m.y - 34, 30, 3); c.fillStyle = '#ff5470'; c.fillRect(m.x, m.y - 34, 30 * m.hp / m.max, 3); }
      }
      for (const s of d.strikes || []) {
        if (s.t > 0) { c.strokeStyle = 'rgba(170,236,84,.8)'; c.beginPath(); c.arc(s.x, s.y, s.r * (1 - s.t / 0.35) + 4, 0, 7); c.stroke(); c.fillStyle = 'rgba(170,236,84,.25)'; c.fillRect(s.x - 3, 0, 6, s.y); }
        else { c.fillStyle = `rgba(220,255,160,${Math.max(0, 0.6 + s.t * 2)})`; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); }
      }
      if (g.data.cool > 0) { c.fillStyle = '#aaec54'; c.fillRect(8, g.H - 10, 64 * (1 - g.data.cool / 0.45), 4); }
    },
  });
}

// ===================================================================== glow bat
export function flappy(view, meta) {
  return game(view, meta, {
    pointer: false, lives: 0, levelEvery: 40,
    help: ['Пробел, клик или касание — взмах.', 'Space, click or tap: flap.', 'Boşluk, tıklama ya da dokunuş: kanat çırp.'],
    start(g) { Object.assign(g.data, { y: g.H / 2, vy: 0, cols: [], next: 0.6 }); },
    score: g => g.score,
    update(g, dt) {
      const d = g.data;
      if (g.pressed.jump || g.pressed.up) { d.vy = -210; g.sfx('jump'); }
      d.vy += 620 * dt; d.y += d.vy * dt;
      const sp = 110 + 12 * g.level;
      d.next -= dt;
      if (d.next <= 0) { const gap = clamp(96 - g.level * 6, 70, 96); d.cols.push({ x: g.W + 10, gy: rand(40, g.H - 50 - gap), gap, w: 32 }); d.next = clamp(1.7 - g.level * 0.1, 1.15, 1.7); }
      const me = { x: 80, y: d.y - 9, w: 24, h: 18 };
      if (d.y < 0 || d.y > g.H - 16) { g.over(); return; }
      for (const p of d.cols) {
        p.x -= sp * dt;
        if (!p.passed && p.x + p.w < 80) { p.passed = true; g.score++; g.sfx('coin'); }
        if (hit(me, { x: p.x, y: 0, w: p.w, h: p.gy }, 0.9) || hit(me, { x: p.x, y: p.gy + p.gap, w: p.w, h: g.H }, 0.9)) { g.shake(5, 0.3); g.burst(80, d.y, 20, '#9ad8ff'); g.over(); return; }
      }
      d.cols = d.cols.filter(p => p.x > -40);
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#0b0820', '#1d1240'); stars(c, g.W, g.H, g.t, 80);
      for (const p of d.cols || []) for (let y = 0; y < g.H; y += 16) if (y + 16 <= p.gy || y >= p.gy + p.gap) for (let x = 0; x < p.w; x += 16) c.drawImage(tile('moon', 16, x + y), p.x + x, y);
      if (d.y != null) { c.save(); c.translate(80, d.y); c.rotate(clamp(d.vy / 500, -0.5, 0.7)); img(c, face('glow_bat', Math.floor(g.t * 6) % 2 ? 2 : 0), -14, -14, 28); c.restore(); }
      text(c, String(g.score), g.W / 2, 40, { size: 16, align: 'center' });
    },
  });
}

// ===================================================================== star serpent
export function snake(view, meta) {
  const C = 15, CW = 32, CH = 18;
  return game(view, meta, {
    lives: 0, w: CW * C, h: CH * C,
    help: ['Стрелки/WASD или свайпы. Звёздная пыль +1, ядро +5 и скорость. Стены и хвост — конец.', 'Arrows/WASD or swipes. Stardust +1, a core +5 and speed. Walls and your tail end it.', 'Oklar/WASD ya da kaydırma. Toz +1, çekirdek +5 ve hız.'],
    pad: [[['◀', 'left'], ['▼', 'down']], [['▲', 'up'], ['▶', 'right']]],
    start(g) { Object.assign(g.data, { body: [[8, 9], [7, 9], [6, 9]], dir: [1, 0], nd: [1, 0], acc: 0, food: null, core: null, speed: 7, sx: 0, sy: 0 }); place(g); },
    update(g, dt) {
      const d = g.data;
      const want = g.pressed.left ? [-1, 0] : g.pressed.right ? [1, 0] : g.pressed.up ? [0, -1] : g.pressed.down ? [0, 1] : null;
      if (g.ptr.clicked) { d.sx = g.ptr.x; d.sy = g.ptr.y; }
      if (g.ptr.released) { const dx = g.ptr.x - d.sx, dy = g.ptr.y - d.sy; if (Math.hypot(dx, dy) > 12) d.nd = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; }
      if (want && (want[0] !== -d.dir[0] || want[1] !== -d.dir[1])) d.nd = want;
      d.acc += dt * d.speed;
      while (d.acc >= 1) {
        d.acc--;
        if (d.nd[0] !== -d.dir[0] || d.nd[1] !== -d.dir[1]) d.dir = d.nd;
        const h = [d.body[0][0] + d.dir[0], d.body[0][1] + d.dir[1]];
        if (h[0] < 0 || h[1] < 0 || h[0] >= CW || h[1] >= CH || d.body.some(b => b[0] === h[0] && b[1] === h[1])) { g.shake(5, 0.3); g.over(); return; }
        d.body.unshift(h);
        if (d.food && h[0] === d.food[0] && h[1] === d.food[1]) { g.score++; g.sfx('coin'); place(g); if (Math.random() < 0.2 && !d.core) d.core = free(g); }
        else if (d.core && h[0] === d.core[0] && h[1] === d.core[1]) { g.score += 5; d.speed += 0.6; d.core = null; g.sfx('power'); for (let i = 0; i < 4; i++) d.body.push([...d.body[d.body.length - 1]]); }
        else d.body.pop();
      }
    },
    draw(g, c) {
      const d = g.data;
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { c.fillStyle = (x + y) % 2 ? '#15102b' : '#1b1536'; c.fillRect(x * C, y * C, C, C); }
      if (d.food) img(c, icon('stardust'), d.food[0] * C - 2, d.food[1] * C - 2, 19);
      if (d.core) img(c, icon('star_core'), d.core[0] * C - 3, d.core[1] * C - 3, 21);
      (d.body || []).forEach(([x, y], i) => { c.drawImage(tile(i === 0 ? 'goo' : i % 2 ? 'wastes' : 'amber', C, i), x * C, y * C); if (i === 0) { c.fillStyle = '#000'; c.fillRect(x * C + 4, y * C + 4, 2, 2); c.fillRect(x * C + 9, y * C + 4, 2, 2); } });
    },
  });
  function free(g) { for (;;) { const p = [irand(0, CW - 1), irand(0, CH - 1)]; if (!g.data.body.some(b => b[0] === p[0] && b[1] === p[1])) return p; } }
  function place(g) { g.data.food = free(g); }
}

// ===================================================================== invasion
export function invaders(view, meta) {
  const ROW = ['radioactive_creeper', 'radioactive_zombie', 'wastes_stalker', 'frost_skeleton', 'meteor_thrower'];
  return game(view, meta, {
    lives: 3,
    help: ['← → двигаться, пробел/касание — выстрел. Щиты из брони держат удары.', '← → to move, space/tap to fire. The armor shields take hits.', '← → hareket, boşluk/dokunuş: ateş. Zırh kalkanlar darbeleri tutar.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['●', 'jump']]],
    start(g) { Object.assign(g.data, { x: g.W / 2, shots: [], bombs: [], cool: 0, wave: 0 }); wave(g); },
    update(g, dt) {
      const d = g.data;
      if (g.keys.left) d.x -= 200 * dt; if (g.keys.right) d.x += 200 * dt;
      if (g.ptr.down) d.x += (g.ptr.x - d.x) * Math.min(1, dt * 10);
      d.x = clamp(d.x, 14, g.W - 14);
      d.cool -= dt;
      if ((g.keys.jump || g.keys.fire || g.ptr.down) && d.cool <= 0) { d.shots.push({ x: d.x, y: g.H - 34 }); d.cool = 0.32; g.sfx('shoot'); }
      const alive = d.al.filter(a => !a.dead);
      if (!alive.length) { wave(g); return; }
      let minX = Infinity, maxX = -Infinity;
      for (const a of alive) { minX = Math.min(minX, a.x); maxX = Math.max(maxX, a.x + 22); }
      const sp = (24 + (40 - alive.length) * 2.2) * (1 + d.wave * 0.12);
      if ((d.dir > 0 && maxX > g.W - 6) || (d.dir < 0 && minX < 6)) { d.dir *= -1; for (const a of alive) a.y += 8; }
      for (const a of alive) { a.x += d.dir * sp * dt; if (a.y > g.H - 60) { g.lives = 0; g.over(); return; } }
      if (Math.random() < dt * (0.8 + d.wave * 0.3)) { const a = pick(alive); d.bombs.push({ x: a.x + 11, y: a.y + 20 }); }
      for (const s of d.shots) {
        s.y -= 320 * dt;
        for (const a of alive) if (!a.dead && !s.gone && hit({ x: s.x - 1, y: s.y, w: 3, h: 8 }, { x: a.x, y: a.y, w: 22, h: 22 }, 1)) { a.dead = true; s.gone = true; g.add(a.pts); g.burst(a.x + 11, a.y + 11, 14, '#aaec54'); g.sfx('hit'); }
        for (const b of d.blocks) if (b.hp > 0 && !s.gone && hit({ x: s.x - 1, y: s.y, w: 3, h: 8 }, b, 1)) { b.hp--; s.gone = true; }
      }
      for (const b of d.bombs) {
        b.y += 140 * dt;
        for (const k of d.blocks) if (k.hp > 0 && !b.gone && hit({ x: b.x - 2, y: b.y, w: 4, h: 8 }, k, 1)) { k.hp--; b.gone = true; }
        if (!b.gone && hit({ x: b.x - 2, y: b.y, w: 4, h: 8 }, { x: d.x - 10, y: g.H - 30, w: 20, h: 16 }, 1)) { b.gone = true; g.lives--; g.sfx('hurt'); g.shake(5, 0.3); g.burst(d.x, g.H - 24, 20, '#ff5470'); if (g.lives <= 0) { g.over(); return; } }
      }
      d.shots = d.shots.filter(s => !s.gone && s.y > -10); d.bombs = d.bombs.filter(b => !b.gone && b.y < g.H);
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#0b0820', '#1d1240'); stars(c, g.W, g.H, g.t, 90);
      for (const a of d.al || []) if (!a.dead) c.drawImage(face(a.id, Math.floor(g.t * 2) % 2 ? 0 : 2), a.x, a.y, 22, 22);
      for (const b of d.blocks || []) if (b.hp > 0) { c.globalAlpha = 0.4 + b.hp * 0.2; c.drawImage(tile('plate', 8), b.x, b.y, b.w, b.h); c.globalAlpha = 1; }
      c.fillStyle = '#aaec54'; for (const s of d.shots || []) c.fillRect(s.x - 1, s.y, 3, 8);
      c.fillStyle = '#ff5470'; for (const b of d.bombs || []) c.fillRect(b.x - 2, b.y, 4, 8);
      if (d.x != null) { img(c, icon('ion_rifle'), d.x - 14, g.H - 40, 28); img(c, playerHead(), d.x - 8, g.H - 22, 16); }
    },
  });
  function wave(g) {
    const d = g.data;
    d.wave++; d.dir = 1;
    d.al = [];
    for (let r = 0; r < 5; r++) for (let k = 0; k < 9; k++) d.al.push({ id: ROW[r], x: 40 + k * 34, y: 30 + r * 26, pts: (5 - r) * 10 });
    d.blocks = [];
    for (let s = 0; s < 4; s++) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) d.blocks.push({ x: 60 + s * 110 + i * 10, y: g.H - 70 + j * 10, w: 10, h: 10, hp: 3 });
    if (d.wave > 1) { g.float(g.W / 2, g.H / 2, S('Волна ', 'Wave ', 'Dalga ') + d.wave); g.sfx('power'); }
  }
}

// ===================================================================== asteroids
export function asteroids(view, meta) {
  return game(view, meta, {
    lives: 3,
    help: ['← → поворот, ↑ тяга, пробел — выстрел. На телефоне — кнопки.', '← → turn, ↑ thrust, space fire. Buttons on a phone.', '← → dön, ↑ itiş, boşluk ateş.'],
    pad: [[['⟲', 'left'], ['⟳', 'right']], [['▲', 'up'], ['●', 'jump']]],
    start(g) { Object.assign(g.data, { x: g.W / 2, y: g.H / 2, a: -Math.PI / 2, vx: 0, vy: 0, shots: [], rocks: [], cool: 0, inv: 2, wave: 0 }); waveA(g); },
    update(g, dt) {
      const d = g.data;
      if (g.keys.left) d.a -= 4 * dt; if (g.keys.right) d.a += 4 * dt;
      if (g.keys.up) { d.vx += Math.cos(d.a) * 180 * dt; d.vy += Math.sin(d.a) * 180 * dt; if (Math.random() < 0.6) g.parts.push({ x: d.x - Math.cos(d.a) * 10, y: d.y - Math.sin(d.a) * 10, vx: -Math.cos(d.a) * 60 + rand(-20, 20), vy: -Math.sin(d.a) * 60 + rand(-20, 20), life: 0.3, max: 0.3, color: '#ffd23f', size: 2, g: 0 }); }
      d.vx *= 0.995; d.vy *= 0.995; d.x = (d.x + d.vx * dt + g.W) % g.W; d.y = (d.y + d.vy * dt + g.H) % g.H;
      d.cool -= dt; d.inv -= dt;
      if ((g.keys.jump || g.keys.fire) && d.cool <= 0) { d.shots.push({ x: d.x, y: d.y, vx: Math.cos(d.a) * 300 + d.vx, vy: Math.sin(d.a) * 300 + d.vy, t: 0.9 }); d.cool = 0.22; g.sfx('shoot'); }
      for (const s of d.shots) { s.x = (s.x + s.vx * dt + g.W) % g.W; s.y = (s.y + s.vy * dt + g.H) % g.H; s.t -= dt; }
      const born = [];
      for (const r of d.rocks) {
        r.x = (r.x + r.vx * dt + g.W) % g.W; r.y = (r.y + r.vy * dt + g.H) % g.H; r.rot += r.vr * dt;
        for (const s of d.shots) if (s.t > 0 && !r.dead && Math.hypot(s.x - r.x, s.y - r.y) < r.r) {
          s.t = 0; r.dead = true; g.add([0, 100, 50, 20][r.size]); g.burst(r.x, r.y, 14, '#ff9a3c'); g.sfx('hit');
          if (r.size > 1) for (let i = 0; i < 2; i++) born.push(rock(r.x, r.y, r.size - 1, g.level));
        }
        if (!r.dead && d.inv <= 0 && Math.hypot(d.x - r.x, d.y - r.y) < r.r * 0.8 + 6) { g.lives--; d.inv = 2; g.sfx('hurt'); g.shake(6, 0.3); g.burst(d.x, d.y, 30, '#aaec54'); d.vx = d.vy = 0; d.x = g.W / 2; d.y = g.H / 2; if (g.lives <= 0) { g.over(); return; } }
      }
      d.rocks = d.rocks.filter(r => !r.dead).concat(born); d.shots = d.shots.filter(s => s.t > 0);
      if (!d.rocks.length) waveA(g);
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#0b0820'; c.fillRect(0, 0, g.W, g.H); stars(c, g.W, g.H, g.t, 100);
      for (const r of d.rocks || []) { c.save(); c.translate(r.x, r.y); c.rotate(r.rot); img(c, icon('meteorite'), -r.r * 1.2, -r.r * 1.2, r.r * 2.4); c.restore(); }
      c.fillStyle = '#aaec54'; for (const s of d.shots || []) c.fillRect(s.x - 1, s.y - 1, 3, 3);
      if (d.x != null && (d.inv <= 0 || Math.floor(g.t * 10) % 2)) { c.save(); c.translate(d.x, d.y); c.rotate(d.a + Math.PI / 2); img(c, icon('figurine_rocket'), -14, -14, 28); c.restore(); }
    },
  });
  function rock(x, y, size, lvl) { const a = rand(0, 7), v = rand(20, 50) * (1 + (3 - size) * 0.4) * (0.8 + lvl * 0.15); return { x, y, size, r: [0, 8, 14, 22][size], vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: 0, vr: rand(-2, 2) }; }
  function waveA(g) {
    const d = g.data; d.wave++;
    for (let i = 0; i < 2 + d.wave; i++) { let x, y; do { x = rand(0, g.W); y = rand(0, g.H); } while (Math.hypot(x - d.x, y - d.y) < 90); d.rocks.push(rock(x, y, 3, g.level)); }
    d.inv = 1.5;
  }
}

// ===================================================================== reactor (breakout)
export function breakout(view, meta) {
  const BRICKS = ['luminite_bricks', 'meteorite_bricks', 'moonstone_bricks', 'amber_bricks', 'reactor_tiles', 'acid_tuff_bricks', 'magnetite_bricks', 'ember_rock_bricks'];
  return game(view, meta, {
    lives: 3,
    help: ['Веди мышью/пальцем или ← →. Пробел — запустить шар.', 'Move with the mouse/finger or ← →. Space launches the ball.', 'Fare/parmak ya da ← →. Boşluk topu fırlatır.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['●', 'jump']]],
    start(g) { Object.assign(g.data, { px: g.W / 2, pw: 56, balls: [], drops: [], lvl: 0, wide: 0 }); level(g); serve(g); },
    update(g, dt) {
      const d = g.data;
      if (g.keys.left) d.px -= 300 * dt; if (g.keys.right) d.px += 300 * dt;
      if (g.ptr.down || g.ptr.x !== d.lastPx) { if (g.ptr.down) d.px = g.ptr.x; d.lastPx = g.ptr.x; }
      d.wide = Math.max(0, d.wide - dt);
      const pw = d.wide > 0 ? 90 : 56;
      d.px = clamp(d.px, pw / 2, g.W - pw / 2);
      for (const b of d.balls) {
        if (b.stuck) { b.x = d.px; b.y = g.H - 26; if (g.pressed.jump || g.ptr.clicked) { b.stuck = false; b.vx = rand(-80, 80); b.vy = -200 - g.level * 10; g.sfx('bounce'); } continue; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 4 || b.x > g.W - 4) { b.vx *= -1; b.x = clamp(b.x, 4, g.W - 4); g.sfx('tick'); }
        if (b.y < 4) { b.vy = Math.abs(b.vy); g.sfx('tick'); }
        if (b.vy > 0 && b.y > g.H - 24 && b.y < g.H - 14 && Math.abs(b.x - d.px) < pw / 2 + 4) {
          const k = (b.x - d.px) / (pw / 2); const sp = Math.min(380, Math.hypot(b.vx, b.vy) * 1.02);
          b.vx = sp * k * 0.8; b.vy = -Math.sqrt(Math.max(100, sp * sp - b.vx * b.vx)); g.sfx('bounce');
        }
        for (const k of d.bricks) {
          if (k.hp <= 0) continue;
          if (b.x > k.x - 3 && b.x < k.x + k.w + 3 && b.y > k.y - 3 && b.y < k.y + k.h + 3) {
            const fromSide = Math.min(Math.abs(b.x - k.x), Math.abs(b.x - k.x - k.w)) < Math.min(Math.abs(b.y - k.y), Math.abs(b.y - k.y - k.h));
            if (fromSide) b.vx *= -1; else b.vy *= -1;
            k.hp--; g.add(10); g.sfx('hit');
            if (k.hp <= 0) { g.burst(k.x + k.w / 2, k.y + k.h / 2, 10, '#ffd23f'); if (Math.random() < 0.14) d.drops.push({ x: k.x + k.w / 2, y: k.y, kind: pick(['wide', 'multi', 'life']) }); }
            break;
          }
        }
        if (b.y > g.H + 10) b.lost = true;
      }
      d.balls = d.balls.filter(b => !b.lost);
      if (!d.balls.length) { g.lives--; g.sfx('hurt'); if (g.lives <= 0) { g.over(); return; } serve(g); }
      for (const p of d.drops) {
        p.y += 80 * dt;
        if (p.y > g.H - 24 && Math.abs(p.x - d.px) < pw / 2 + 6) { p.got = true; g.sfx('power');
          if (p.kind === 'wide') d.wide = 12; else if (p.kind === 'life') g.lives++; else { const b0 = d.balls[0]; if (b0) for (let i = 0; i < 2; i++) d.balls.push({ x: b0.x, y: b0.y, vx: rand(-150, 150), vy: -200 }); } }
      }
      d.drops = d.drops.filter(p => !p.got && p.y < g.H);
      if (d.bricks.every(k => k.hp <= 0)) { level(g); serve(g); g.sfx('win'); }
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#0b0820', '#231543');
      for (const k of d.bricks || []) if (k.hp > 0) { img(c, icon(k.ic), k.x, k.y - 4, k.w); if (k.hp > 1) { c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(k.x, k.y, k.w, 2); } }
      for (const p of d.drops || []) img(c, icon({ wide: 'armor_plate', multi: 'star_core', life: 'healing_meteorite_shard' }[p.kind]), p.x - 8, p.y - 8, 16);
      const pw = d.wide > 0 ? 90 : 56;
      if (d.px != null) for (let x = -pw / 2; x < pw / 2; x += 8) c.drawImage(tile('plate', 8), d.px + x, g.H - 20);
      for (const b of d.balls || []) img(c, icon('star_core'), b.x - 5, b.y - 5, 10);
    },
  });
  function serve(g) { g.data.balls = [{ x: g.data.px, y: g.H - 26, vx: 0, vy: 0, stuck: true }]; }
  function level(g) {
    const d = g.data; d.lvl++;
    d.bricks = [];
    const rows = Math.min(8, 3 + d.lvl);
    for (let r = 0; r < rows; r++) for (let k = 0; k < 12; k++) { if ((r + k + d.lvl) % 7 === 0 && d.lvl > 1) continue; d.bricks.push({ x: 24 + k * 36, y: 28 + r * 18, w: 34, h: 16, hp: 1 + (r < d.lvl - 2 ? 1 : 0), ic: BRICKS[(r + d.lvl) % BRICKS.length] }); }
  }
}

// ===================================================================== missile defense
export function missile(view, meta) {
  return game(view, meta, {
    lives: 3, levelEvery: 20,
    help: ['Кликай/касайся по небу — антенна выпускает перехватчик, взрыв сбивает метеориты рядом. Береги бункеры.', 'Click/tap the sky: the antenna fires an interceptor; its blast takes out the meteorites near. Save the bunkers.', 'Gökyüzüne tıkla: anten önleyici fırlatır; patlama yakındaki göktaşlarını vurur.'],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, '', '⌂'.repeat(g.data.bunkers ? g.data.bunkers.filter(b => b.alive).length : 3)],
    start(g) { Object.assign(g.data, { mets: [], ints: [], blasts: [], next: 1, bunkers: [100, 240, 380].map(x => ({ x, alive: true })) }); },
    update(g, dt) {
      const d = g.data;
      if (g.ptr.clicked && g.ptr.y < g.H - 40) { d.ints.push({ x: g.W / 2, y: g.H - 30, tx: g.ptr.x, ty: g.ptr.y }); g.sfx('shoot'); }
      d.next -= dt;
      if (d.next <= 0) { const t = pick(d.bunkers.filter(b => b.alive)); if (!t) { g.over(); return; } d.mets.push({ x: rand(0, g.W), y: -10, tx: t.x + rand(-20, 20), ty: g.H - 20, sp: rand(25, 40) * (0.8 + g.level * 0.3) }); d.next = rand(0.6, 1.5) / Math.sqrt(g.level); }
      for (const i of d.ints) { const a = Math.atan2(i.ty - i.y, i.tx - i.x); i.x += Math.cos(a) * 300 * dt; i.y += Math.sin(a) * 300 * dt; if (Math.hypot(i.tx - i.x, i.ty - i.y) < 6) { i.done = true; d.blasts.push({ x: i.tx, y: i.ty, r: 0, t: 0 }); g.sfx('boom'); } }
      d.ints = d.ints.filter(i => !i.done);
      for (const b of d.blasts) { b.t += dt; b.r = Math.sin(Math.min(1, b.t / 0.8) * Math.PI) * 34; }
      d.blasts = d.blasts.filter(b => b.t < 0.8);
      for (const m of d.mets) {
        const a = Math.atan2(m.ty - m.y, m.tx - m.x); m.x += Math.cos(a) * m.sp * dt; m.y += Math.sin(a) * m.sp * dt;
        for (const b of d.blasts) if (Math.hypot(m.x - b.x, m.y - b.y) < b.r) { m.dead = true; g.add(25); g.burst(m.x, m.y, 10, '#ffd23f'); }
        if (!m.dead && m.y >= m.ty - 2) { m.dead = true; g.shake(5, 0.3); g.sfx('hurt'); g.burst(m.x, m.y, 20, '#ff5470');
          for (const k of d.bunkers) if (k.alive && Math.abs(k.x - m.x) < 32) k.alive = false;
          if (!d.bunkers.some(k => k.alive)) { g.over(); return; } }
      }
      d.mets = d.mets.filter(m => !m.dead);
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#0b0820', '#3a1e5c'); stars(c, g.W, g.H - 40, g.t);
      GROUND(c, g.W, g.H - 16, 'wastes_grass');
      for (const k of d.bunkers || []) if (k.alive) img(c, icon('bunker_chest'), k.x - 16, g.H - 44, 32); else { c.fillStyle = '#2a1a10'; c.fillRect(k.x - 16, g.H - 20, 32, 6); }
      img(c, icon('antenna_tower'), g.W / 2 - 16, g.H - 50, 32);
      for (const m of d.mets || []) { c.strokeStyle = 'rgba(255,154,60,.35)'; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x - (m.tx - m.x) * 0.15, m.y - 30); c.stroke(); img(c, icon('meteorite'), m.x - 8, m.y - 8, 16); }
      c.fillStyle = '#aaec54'; for (const i of d.ints || []) c.fillRect(i.x - 1, i.y - 1, 3, 3);
      for (const b of d.blasts || []) { c.fillStyle = `rgba(200,255,140,${0.5 - b.t * 0.5})`; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); }
    },
  });
}

// ===================================================================== the boomerang hammer, made anew
export function hammer(view, meta) {
  const T = 16;
  return game(view, meta, {
    lives: 3, w: 480, h: 288,
    help: ['Двигайся WASD/стрелками (на телефоне — кнопки), целься мышью/пальцем, держи — заряд, отпусти — бросок. Молот отскакивает от стен из земли (каждый отскок — удар сильнее) и возвращается в руку.',
      'Move with WASD/arrows (buttons on a phone), aim with the mouse/finger, hold to charge, let go to throw. The hammer bounces off the dirt walls (each bounce hits harder) and comes back to your hand.',
      'WASD/oklarla yürü, fare/parmakla nişan al, basılı tut: güç, bırak: fırlat. Çekiç toprak duvarlardan seker (her sekme daha sert) ve eline döner.'],
    pad: [[['◀', 'left'], ['▲', 'up']], [['▼', 'down'], ['▶', 'right']]],
    hud: g => [S('Побеждено', 'Defeated', 'Yenilen') + ' ' + g.score, S('Комната', 'Room', 'Oda') + ' ' + (g.data.room || 1), '♥'.repeat(Math.max(0, g.lives))],
    start(g) { Object.assign(g.data, { room: 0, x: 40, y: 140, hm: null, charge: 0, inv: 0, shots: [] }); room(g); },
    update(g, dt) {
      const d = g.data;
      const sp = 110;
      let mx = (g.keys.right ? 1 : 0) - (g.keys.left ? 1 : 0), my = (g.keys.down ? 1 : 0) - (g.keys.up ? 1 : 0);
      move(d, mx * sp * dt, my * sp * dt);
      d.inv = Math.max(0, d.inv - dt);
      // aim and charge
      const ax = g.ptr.x - d.x, ay = g.ptr.y - d.y;
      if (g.ptr.down && !d.hm) d.charge = Math.min(1, d.charge + dt * 1.4);
      if (g.ptr.released && !d.hm && d.charge > 0) {
        const L = Math.hypot(ax, ay) || 1, v = 180 + 240 * d.charge;
        d.hm = { x: d.x, y: d.y, vx: ax / L * v, vy: ay / L * v, bounces: 0, t: 0, back: false, rot: 0, hitSet: new Set() };
        d.charge = 0; g.sfx('shoot');
      }
      // the hammer: flies, bounces off walls, then turns back to the hand like a boomerang
      const h = d.hm;
      if (h) {
        h.t += dt; h.rot += dt * 18;
        if (!h.back && (h.t > 1.6 || h.bounces >= 4)) h.back = true;
        if (h.back) { const L = Math.hypot(d.x - h.x, d.y - h.y) || 1, v = 320; h.vx += ((d.x - h.x) / L * v - h.vx) * Math.min(1, dt * 5); h.vy += ((d.y - h.y) / L * v - h.vy) * Math.min(1, dt * 5); if (L < 14) { d.hm = null; g.sfx('pickup'); } }
        if (d.hm) {
          const nx = h.x + h.vx * dt, ny = h.y + h.vy * dt;
          if (!h.back && wall(d, nx, h.y)) { h.vx *= -1; h.bounces++; g.sfx('bounce'); g.burst(h.x, h.y, 6, '#8b6a40', 60); h.hitSet.clear(); } else h.x = nx;
          if (!h.back && wall(d, h.x, ny)) { h.vy *= -1; h.bounces++; g.sfx('bounce'); g.burst(h.x, h.y, 6, '#8b6a40', 60); h.hitSet.clear(); } else h.y = ny;
          if (h.back) { h.x = nx; h.y = ny; }
          for (const m of d.mobs) if (!m.dead && !h.hitSet.has(m) && Math.hypot(m.x - h.x, m.y - 10 - h.y) < 16) {
            h.hitSet.add(m); const dmg = 1 + h.bounces; m.hp -= dmg; g.float(m.x, m.y - 30, '-' + dmg, h.bounces ? '#ffd23f' : '#fff'); g.sfx('hit'); g.shake(2, 0.1);
            m.kx = h.vx * 0.15; m.ky = h.vy * 0.15;
            if (m.hp <= 0) { m.dead = true; g.add(1); g.burst(m.x, m.y - 10, 20, '#aaec54'); }
          }
        }
      }
      // the mobs walk at you; the meteor throwers keep away and throw
      for (const m of d.mobs) {
        if (m.dead) continue;
        m.f += dt * 6;
        const L = Math.hypot(d.x - m.x, d.y - m.y) || 1;
        const want = m.id === 'meteor_thrower' ? (L < 110 ? -1 : L > 160 ? 1 : 0) : 1;
        move(m, (d.x - m.x) / L * m.sp * want * dt + (m.kx || 0) * dt * 10, (d.y - m.y) / L * m.sp * want * dt + (m.ky || 0) * dt * 10);
        m.kx = (m.kx || 0) * 0.85; m.ky = (m.ky || 0) * 0.85;
        if (m.id === 'meteor_thrower') { m.cool = (m.cool ?? 2) - dt; if (m.cool <= 0) { m.cool = rand(1.6, 2.6); d.shots.push({ x: m.x, y: m.y - 16, vx: (d.x - m.x) / L * 120, vy: (d.y - m.y) / L * 120 }); } }
        if (L < 16 && d.inv <= 0) { hurt(g); }
      }
      for (const s of d.shots) { s.x += s.vx * dt; s.y += s.vy * dt; if (wall(d, s.x, s.y)) s.gone = true; if (Math.hypot(s.x - d.x, s.y - d.y) < 10 && d.inv <= 0) { s.gone = true; hurt(g); } }
      d.shots = d.shots.filter(s => !s.gone);
      if (g.state === 'play' && d.mobs.every(m => m.dead)) { g.sfx('win'); room(g); }
    },
    draw(g, c) {
      const d = g.data;
      if (!d.map) return;
      for (let y = 0; y < d.rows; y++) for (let x = 0; x < d.cols; x++) c.drawImage(tile(d.map[y][x] ? (y > 0 && !d.map[y - 1][x] ? 'grass' : 'dirt') : 'stone', T, (x * 3 + y) % 4), x * T, y * T);
      c.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < d.rows; y++) for (let x = 0; x < d.cols; x++) if (!d.map[y][x]) c.fillRect(x * T, y * T, T, T);
      for (const m of d.mobs) if (!m.dead) { drawMob(c, m.id, Math.floor(m.f), m.x - 20, m.y - 38, 44, m.x > d.x); if (m.max > 1) { c.fillStyle = '#300'; c.fillRect(m.x - 10, m.y - 42, 20, 3); c.fillStyle = '#ff5470'; c.fillRect(m.x - 10, m.y - 42, 20 * Math.max(0, m.hp) / m.max, 3); } }
      for (const s of d.shots) img(c, icon('meteor_fragment'), s.x - 6, s.y - 6, 12);
      // you: a body in the wastes' suit, your own head on top
      if (d.inv <= 0 || Math.floor(g.t * 12) % 2) { c.fillStyle = '#7a5cc7'; c.fillRect(d.x - 6, d.y - 12, 12, 14); c.fillStyle = '#3d2a78'; c.fillRect(d.x - 6, d.y + 2, 5, 8); c.fillRect(d.x + 1, d.y + 2, 5, 8); img(c, playerHead(), d.x - 8, d.y - 28, 16); }
      if (!d.hm) {
        const ax = g.ptr.x - d.x, ay = g.ptr.y - d.y, L = Math.hypot(ax, ay) || 1;
        c.strokeStyle = 'rgba(255,214,64,.6)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(d.x, d.y - 6); c.lineTo(d.x + ax / L * (30 + 50 * d.charge), d.y - 6 + ay / L * (30 + 50 * d.charge)); c.stroke(); c.setLineDash([]);
        c.save(); c.translate(d.x + 8, d.y - 8); c.rotate(Math.atan2(ay, ax) - 0.8 - d.charge); img(c, icon('meteor_hammer'), 0, -16, 18); c.restore();
        if (d.charge > 0) { c.fillStyle = '#000'; c.fillRect(d.x - 12, d.y + 14, 24, 4); c.fillStyle = '#ffd23f'; c.fillRect(d.x - 12, d.y + 14, 24 * d.charge, 4); }
      } else { const h = d.hm; c.save(); c.translate(h.x, h.y); c.rotate(h.rot); img(c, icon('meteor_hammer'), -11, -11, 22); c.restore(); if (h.bounces) text(c, '×' + (1 + h.bounces), h.x + 10, h.y - 8, { size: 6, color: '#ffd23f' }); }
    },
  });
  function hurt(g) { const d = g.data; g.lives--; d.inv = 1.4; g.sfx('hurt'); g.shake(5, 0.25); if (g.lives <= 0) g.over(); }
  function wall(d, x, y) { const cx = Math.floor(x / T), cy = Math.floor(y / T); return cy < 0 || cx < 0 || cy >= d.rows || cx >= d.cols || d.map[cy][cx] === 1; }
  function move(o, dx, dy) { const d = o.map ? o : null; void d; const D = move.d; if (!wall(D, o.x + dx + Math.sign(dx) * 6, o.y)) o.x += dx; if (!wall(D, o.x, o.y + dy + Math.sign(dy) * 6)) o.y += dy; }
  function room(g) {
    const d = g.data; d.room++;
    d.cols = 30; d.rows = 18;
    d.map = Array.from({ length: d.rows }, (_, y) => Array.from({ length: d.cols }, (_, x) => (x === 0 || y === 0 || x === d.cols - 1 || y === d.rows - 1) ? 1 : 0));
    // dirt pillars and short walls to bounce off
    const n = 5 + Math.min(10, d.room * 2);
    for (let i = 0; i < n; i++) {
      const x = irand(5, d.cols - 4), y = irand(2, d.rows - 4), horiz = Math.random() < 0.5, len = irand(2, 5);
      for (let k = 0; k < len; k++) { const xx = horiz ? x + k : x, yy = horiz ? y : y + k; if (xx > 0 && yy > 0 && xx < d.cols - 1 && yy < d.rows - 1) d.map[yy][xx] = 1; }
    }
    for (let y = 6; y < 12; y++) for (let x = 1; x < 5; x++) d.map[y][x] = 0;
    d.x = 40; d.y = 150; d.hm = null; d.shots = [];
    move.d = d;
    const pool = ['radioactive_zombie', 'radioactive_rat', 'wastes_stalker', 'irradiated_brute', 'meteor_thrower', 'frost_skeleton'];
    d.mobs = [];
    const count = 2 + Math.min(8, d.room);
    for (let i = 0; i < count; i++) {
      let x, y; do { x = irand(10, d.cols - 3) * T + 8; y = irand(2, d.rows - 3) * T + 12; } while (wall(d, x, y) || wall(d, x, y - 10));
      const id = pick(pool.slice(0, Math.min(pool.length, 2 + d.room)));
      const hp = id === 'irradiated_brute' ? 4 : id === 'wastes_stalker' ? 3 : 2;
      d.mobs.push({ id, x, y, hp, max: hp, sp: id === 'radioactive_rat' ? 46 : 24 + d.room * 2, f: rand(0, 4) });
    }
    if (d.room > 1) g.float(g.W / 2, g.H / 2, S('Комната ', 'Room ', 'Oda ') + d.room);
  }
}
