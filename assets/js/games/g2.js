// Arcade games, part 2 (16.12.2026): cloud hopper, the Void Tyrant, gravity hook, moon landing, whack a zombie, station
// rhythm, copy the station, typing defense, quick draw, shooting gallery, odd one out.
import { game, S, rand, irand, pick, clamp, hit, circleHit, text, img, stars } from '../kit.js';
import { icon, drawMob, face, tile, playerHead, MOBS } from '../sprites.js';
import { found } from '../eggs.js';
import { note } from '../audio.js';
import { data, L } from '../core.js';

const SKY = (c, W, H, top, bottom) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, bottom); c.fillStyle = gr; c.fillRect(0, 0, W, H); };
const hero = (c, x, y, s = 1) => { c.fillStyle = '#7a5cc7'; c.fillRect(x - 6 * s, y - 12 * s, 12 * s, 14 * s); c.fillStyle = '#3d2a78'; c.fillRect(x - 6 * s, y + 2 * s, 5 * s, 8 * s); c.fillRect(x + s, y + 2 * s, 5 * s, 8 * s); img(c, playerHead(), x - 8 * s, y - 28 * s, 16 * s); };

// ===================================================================== cloud hopper
export function clouds(view, meta) {
  return game(view, meta, {
    lives: 0, w: 270, h: 480, levelEvery: 60,
    help: ['← → или наклоняй/веди пальцем. Прыжки сами. Тёмное облако ломается, грозовое бьёт током, батут — высоко.', '← → or drag. You jump by yourself. Dark clouds break, storm ones shock, the trampoline sends you high.', '← → ya da sürükle. Kendiliğinden zıplarsın.'],
    pad: [[['◀', 'left'], ['▶', 'right']]],
    start(g) { const d = g.data; Object.assign(d, { x: g.W / 2, y: g.H - 80, vx: 0, vy: -380, cam: 0, top: 0, plats: [] }); for (let y = g.H - 40; y > -200; y -= 46) addPlat(g, y); d.plats[0].x = g.W / 2 - 24; d.plats[0].kind = 'bright'; },
    score: g => Math.floor(g.data.top / 10),
    update(g, dt) {
      const d = g.data;
      let ax = (g.keys.right ? 1 : 0) - (g.keys.left ? 1 : 0);
      if (g.ptr.down) ax = clamp((g.ptr.x - d.x) / 30, -1, 1);
      d.vx += (ax * 220 - d.vx) * Math.min(1, dt * 8);
      d.x += d.vx * dt; if (d.x < -10) d.x = g.W + 10; if (d.x > g.W + 10) d.x = -10;
      d.vy += 760 * dt; d.y += d.vy * dt;
      if (d.vy > 0) for (const p of d.plats) {
        if (p.dead) continue;
        if (d.x > p.x - 6 && d.x < p.x + p.w + 6 && d.y > p.y - 4 && d.y < p.y + 10 && d.y - d.vy * dt <= p.y + 2) {
          if (p.kind === 'storm') { g.shake(4, 0.2); g.sfx('hurt'); d.vy = -200; p.dead = true; g.burst(d.x, d.y, 16, '#9ad8ff'); break; }
          if (p.kind === 'dark') { p.dead = true; g.sfx('hit'); g.burst(p.x + p.w / 2, p.y, 14, '#5a4a8a'); continue; }
          d.vy = p.kind === 'tramp' ? -720 : -390; g.sfx(p.kind === 'tramp' ? 'power' : 'jump'); break;
        }
      }
      for (const p of d.plats) if (p.move) { p.x += p.move * dt; if (p.x < 0 || p.x + p.w > g.W) p.move *= -1; }
      const camT = d.y - g.H * 0.45;
      if (camT < d.cam) d.cam = camT;
      d.top = Math.max(d.top, -(d.y - (g.H - 80)));
      g.score = Math.floor(d.top / 10);
      while (d.plats.length && d.plats[d.plats.length - 1].y > d.cam - 60) addPlat(g, d.plats[d.plats.length - 1].y - rand(38, 52 + Math.min(30, g.score / 40)));
      d.plats = d.plats.filter(p => p.y < d.cam + g.H + 40);
      if (d.y > d.cam + g.H + 30) g.over();
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#3a6ad8', '#9ec4ff');
      c.save(); c.translate(0, -(d.cam || 0));
      for (const p of d.plats || []) {
        if (p.dead) continue;
        const ic = { bright: 'bright_cloud', dark: 'dark_cloud', storm: 'storm_cloud', tramp: 'moon_trampoline' }[p.kind];
        for (let x = 0; x < p.w; x += 16) img(c, icon(ic), p.x + x, p.y - 6, 16);
      }
      if (d.x != null) hero(c, d.x, d.y - 10, 0.8);
      c.restore();
      text(c, g.score + ' m', g.W - 8, 22, { align: 'right' });
    },
  });
  function addPlat(g, y) {
    const lvl = g.score || 0, r = Math.random();
    const kind = r < Math.min(0.25, lvl / 800) ? 'dark' : r < Math.min(0.35, 0.05 + lvl / 600) ? 'storm' : r < 0.42 ? 'tramp' : 'bright';
    g.data.plats.push({ x: rand(0, g.W - 48), y, w: 48, kind, move: lvl > 150 && Math.random() < 0.25 ? rand(30, 60) : 0 });
  }
}

// ===================================================================== the Void Tyrant
export function tyrant(view, meta) {
  return game(view, meta, {
    lives: 3, levelEvery: 25,
    help: ['WASD/стрелки или веди пальцем. Уворачивайся от тёмной материи. Shift — медленно и точно.', 'WASD/arrows or drag. Dodge the dark matter. Shift: slow and precise.', 'WASD/oklar ya da sürükle. Karanlık maddeden kaç. Shift: yavaş.'],
    pad: [[['◀', 'left'], ['▲', 'up']], [['▼', 'down'], ['▶', 'right']]],
    score: g => Math.floor(g.t),
    hud: g => [S('Время', 'Time', 'Süre') + ' ' + Math.floor(g.t) + ' s', '', '♥'.repeat(Math.max(0, g.lives))],
    start(g) { Object.assign(g.data, { x: g.W / 2, y: g.H - 40, bul: [], t: 0, pat: 0, inv: 0, crown: false }); },
    update(g, dt) {
      const d = g.data;
      const sp = g.keys.shift ? 70 : 150;
      d.x += ((g.keys.right ? 1 : 0) - (g.keys.left ? 1 : 0)) * sp * dt; d.y += ((g.keys.down ? 1 : 0) - (g.keys.up ? 1 : 0)) * sp * dt;
      if (g.ptr.down) { d.x += (g.ptr.x - d.x) * Math.min(1, dt * 8); d.y += (g.ptr.y - 20 - d.y) * Math.min(1, dt * 8); }
      d.x = clamp(d.x, 6, g.W - 6); d.y = clamp(d.y, 70, g.H - 6);
      d.inv = Math.max(0, d.inv - dt);
      d.t -= dt;
      const bx = g.W / 2 + Math.sin(g.t * 0.7) * 120, by = 40;
      if (d.t <= 0) {
        d.pat = (d.pat + 1) % 4;
        const lvl = g.level, n = Math.floor(10 + lvl * 4);
        if (d.pat === 0) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + g.t; d.bul.push({ x: bx, y: by, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70 + 30, r: 4 }); }
        if (d.pat === 1) for (let i = 0; i < 5; i++) { const a = Math.atan2(d.y - by, d.x - bx) + (i - 2) * 0.18; d.bul.push({ x: bx, y: by, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, r: 4 }); }
        if (d.pat === 2) for (let i = 0; i < n; i++) d.bul.push({ x: rand(0, g.W), y: -10 - rand(0, 80), vx: 0, vy: rand(80, 140), r: 3 });
        if (d.pat === 3) for (let i = 0; i < 3; i++) d.bul.push({ x: bx, y: by, vx: rand(-60, 60), vy: 90, r: 9, big: true });
        d.t = clamp(1.6 - lvl * 0.12, 0.55, 1.6);
        g.sfx('shoot');
      }
      for (const b of d.bul) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.big && b.y > g.H * 0.6 && !b.split) { b.split = true; b.dead = true; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; d.bul.push({ x: b.x, y: b.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, r: 3 }); } }
        if (!b.dead && d.inv <= 0 && Math.hypot(b.x - d.x, b.y - d.y) < b.r + 3) { b.dead = true; g.lives--; d.inv = 1.5; g.sfx('hurt'); g.shake(6, 0.3); g.burst(d.x, d.y, 22, '#ff5470'); if (g.lives <= 0) { g.over(); return; } }
      }
      d.bul = d.bul.filter(b => !b.dead && b.y < g.H + 20 && b.y > -120 && b.x > -20 && b.x < g.W + 20);
      if (!d.crown && g.t >= 120) { d.crown = true; found('x_crown', 'cw1'); g.float(g.W / 2, g.H / 2, S('КОРОНА БЕЗДНЫ!', 'CROWN OF THE ABYSS!', 'BOŞLUK TACI!'), '#d989ff'); g.sfx('secret'); }
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#05030f', '#1d0a2e'); stars(c, g.W, g.H, g.t, 70, 3);
      const bx = g.W / 2 + Math.sin(g.t * 0.7) * 120;
      drawMob(c, 'void_tyrant', 4, bx - 36, -6, 72);
      c.fillStyle = '#ff2b6a'; for (const b of d.bul || []) { c.globalAlpha = 0.35; c.beginPath(); c.arc(b.x, b.y, b.r + 2, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = b.big ? '#b04dff' : '#ff2b6a'; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); c.fillStyle = '#ff2b6a'; }
      if (d.x != null && (d.inv <= 0 || Math.floor(g.t * 12) % 2)) { img(c, playerHead(), d.x - 7, d.y - 7, 14); c.fillStyle = '#fff'; c.fillRect(d.x - 1, d.y - 1, 2, 2); }
    },
  });
}

// ===================================================================== gravity hook
export function hook(view, meta) {
  return game(view, meta, {
    pointer: false, lives: 0, levelEvery: 60,
    help: ['Держи пробел/касание — крюк цепляется за ближайшую точку впереди; отпусти — летишь. Не упади в жижу.', 'Hold space/touch: the hook grabs the nearest point ahead; let go and you fly. Don\'t fall into the goo.', 'Boşluk/dokunuşu basılı tut: kanca öndeki en yakın noktaya takılır; bırak, uç.'],
    score: g => Math.floor(g.data.best || 0),
    start(g) { const d = g.data; Object.assign(d, { x: 40, y: 80, vx: 90, vy: 0, cam: 0, pts: [], hook: null, best: 0 }); for (let x = 90; x < 900; x += rand(70, 110)) d.pts.push({ x, y: rand(40, 120) }); },
    update(g, dt) {
      const d = g.data;
      if (g.keys.jump && !d.hook) { const p = d.pts.filter(p => p.x > d.x - 10 && p.x < d.x + 200).sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y))[0]; if (p) { d.hook = { p, L: Math.hypot(p.x - d.x, p.y - d.y) }; g.sfx('select'); } }
      if (!g.keys.jump && d.hook) { d.hook = null; d.vx *= 1.06; d.vy *= 1.06; }
      d.vy += 420 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.hook) {
        const p = d.hook.p, dx = d.x - p.x, dy = d.y - p.y, L = Math.hypot(dx, dy) || 1;
        if (L > d.hook.L) { const nx = dx / L, ny = dy / L; d.x = p.x + nx * d.hook.L; d.y = p.y + ny * d.hook.L; const dot = d.vx * nx + d.vy * ny; if (dot > 0) { d.vx -= dot * nx; d.vy -= dot * ny; } }
      }
      d.cam = Math.max(d.cam, d.x - 120);
      d.best = Math.max(d.best, d.x / 10);
      g.score = Math.floor(d.best);
      while (d.pts[d.pts.length - 1].x < d.cam + g.W + 200) { const last = d.pts[d.pts.length - 1]; d.pts.push({ x: last.x + rand(80, 120 + Math.min(80, g.score / 10)), y: rand(30, 130) }); }
      d.pts = d.pts.filter(p => p.x > d.cam - 100);
      if (d.y > g.H - 20) { g.burst(d.x - d.cam, g.H - 20, 30, '#7df04a'); g.sfx('splash'); g.over(); }
      if (d.y < -60) d.vy = Math.abs(d.vy) * 0.3;
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#160c34', '#3b2470'); stars(c, g.W, g.H, g.t);
      c.save(); c.translate(-(d.cam || 0), 0);
      for (const p of d.pts || []) img(c, icon('gravity_pad'), p.x - 8, p.y - 8, 16);
      if (d.hook) { c.strokeStyle = '#aaec54'; c.lineWidth = 2; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.hook.p.x, d.hook.p.y); c.stroke(); c.lineWidth = 1; }
      if (d.x != null) img(c, playerHead(), d.x - 8, d.y - 8, 16);
      c.restore();
      c.fillStyle = '#7df04a'; c.fillRect(0, g.H - 20, g.W, 20); c.fillStyle = '#c8ff8a'; for (let x = 0; x < g.W; x += 24) c.fillRect((x - (d.cam || 0) * 0.5 % 24 + 24) % g.W, g.H - 20, 10, 2);
      text(c, g.score + ' m', g.W - 10, 22, { align: 'right' });
    },
  });
}

// ===================================================================== moon landing
export function lander(view, meta) {
  return game(view, meta, {
    lives: 3, levelEvery: 9999,
    help: ['↑/пробел — двигатель, ← → — поворот. Садись на площадку медленно (< 40) и ровно.', '↑/space: engine, ← →: turn. Land on the pad slowly (< 40) and level.', '↑/boşluk: motor, ← →: dön. Piste yavaş ve düz in.'],
    pad: [[['⟲', 'left'], ['⟳', 'right']], [['▲', 'up']]],
    score: g => g.score,
    hud: g => [S('Посадок', 'Landings', 'İniş') + ' ' + g.score, S('Топливо', 'Fuel', 'Yakıt') + ' ' + Math.max(0, Math.floor(g.data.fuel || 0)), '♥'.repeat(Math.max(0, g.lives))],
    start(g) { g.data.n = 0; level(g); },
    update(g, dt) {
      const d = g.data;
      if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) level(g); return; }
      if (g.keys.left) d.a -= 2.5 * dt; if (g.keys.right) d.a += 2.5 * dt;
      d.thr = (g.keys.up || g.keys.jump || g.ptr.down) && d.fuel > 0;
      if (d.thr) { d.vx += Math.sin(d.a) * 90 * dt; d.vy -= Math.cos(d.a) * 90 * dt; d.fuel -= 12 * dt; g.parts.push({ x: d.x - Math.sin(d.a) * 10, y: d.y + Math.cos(d.a) * 10, vx: rand(-20, 20) - Math.sin(d.a) * 60, vy: Math.cos(d.a) * 60, life: 0.4, max: 0.4, color: '#ffd23f', size: 2, g: 0 }); if (Math.random() < 0.2) note(40, 0.04, { type: 'square', vol: 0.03 }); }
      d.vy += 30 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      const gy = groundAt(d, d.x);
      if (d.y + 10 >= gy) {
        const onPad = d.x > d.pad.x && d.x < d.pad.x + d.pad.w, soft = Math.hypot(d.vx, d.vy) < 40, level = Math.abs(d.a) < 0.3;
        if (onPad && soft && level) { g.score++; g.sfx('win'); g.float(d.x, d.y - 20, S('Посадка!', 'Landed!', 'İndi!'), '#aaec54'); d.wait = 1.2; d.vx = d.vy = 0; d.y = gy - 10; }
        else { g.lives--; g.sfx('boom'); g.shake(6, 0.4); g.burst(d.x, d.y, 40, '#ff9a3c', 120); d.wait = 1.4; d.vx = d.vy = 0; d.y = gy - 10; if (g.lives <= 0) g.over(); }
      }
      if (d.x < 0 || d.x > g.W) d.vx *= -0.5, d.x = clamp(d.x, 0, g.W);
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#05030f'; c.fillRect(0, 0, g.W, g.H); stars(c, g.W, g.H, g.t, 90);
      if (!d.ground) return;
      c.fillStyle = '#9aa6c8'; c.beginPath(); c.moveTo(0, g.H); d.ground.forEach((y, i) => c.lineTo(i * 16, y)); c.lineTo(g.W, g.H); c.fill();
      c.fillStyle = '#7e8aac'; d.ground.forEach((y, i) => { if (i % 3 === 0) c.fillRect(i * 16 + 4, y + 10, 4, 4); });
      c.fillStyle = '#aaec54'; c.fillRect(d.pad.x, groundAt(d, d.pad.x + 1) - 2, d.pad.w, 3);
      c.save(); c.translate(d.x, d.y); c.rotate(d.a); img(c, icon('figurine_rocket'), -12, -14, 24); c.restore();
      text(c, 'v ' + Math.round(Math.hypot(d.vx, d.vy)), 10, g.H - 10, { color: Math.hypot(d.vx, d.vy) < 40 ? '#aaec54' : '#ff5470' });
    },
  });
  function groundAt(d, x) { const i = clamp(Math.floor(x / 16), 0, d.ground.length - 2), k = (x - i * 16) / 16; return d.ground[i] + (d.ground[i + 1] - d.ground[i]) * k; }
  function level(g) {
    const d = g.data; d.n++;
    d.ground = []; let y = g.H - 40;
    for (let i = 0; i <= g.W / 16 + 1; i++) { y = clamp(y + rand(-18, 18), g.H - 110, g.H - 20); d.ground.push(y); }
    const w = clamp(70 - d.n * 5, 34, 70), px = rand(20, g.W - w - 20);
    const i0 = Math.floor(px / 16), i1 = Math.ceil((px + w) / 16), yy = d.ground[i0];
    for (let i = i0; i <= i1 && i < d.ground.length; i++) d.ground[i] = yy;
    d.pad = { x: i0 * 16, w: (i1 - i0) * 16 };
    Object.assign(d, { x: rand(40, g.W - 40), y: 30, vx: rand(-30, 30), vy: 0, a: 0, fuel: 100, wait: 0 });
  }
}

// ===================================================================== whack a zombie
export function whack(view, meta) {
  const HOLES = []; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) HOLES.push({ x: 70 + k * 110, y: 100 + r * 60 });
  return game(view, meta, {
    lives: 0, levelEvery: 10,
    help: ['Бей зомби (клик/касание). Аксолотль — минус очки. Время — 45 секунд.', 'Hit the zombies (click/tap). An axolotl costs points. 45 seconds.', 'Zombilere vur. Aksolotl puan kaybettirir. 45 saniye.'],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, Math.max(0, Math.ceil(45 - g.t)) + ' s', ''],
    start(g) { g.data.up = []; g.data.next = 0.4; },
    update(g, dt) {
      const d = g.data;
      if (g.t >= 45) { g.over(true); return; }
      d.next -= dt;
      if (d.next <= 0) {
        const free = HOLES.filter(h => !d.up.some(u => u.h === h));
        if (free.length) { const good = Math.random() < 0.18; d.up.push({ h: pick(free), id: good ? 'axolotl' : pick(['radioactive_zombie', 'radioactive_zombie', 'irradiated_brute', 'wastes_stalker']), t: 0, stay: rand(0.7, 1.3) / Math.sqrt(g.level) }); }
        d.next = rand(0.25, 0.6) / Math.sqrt(g.level);
      }
      for (const u of d.up) {
        u.t += dt;
        if (g.ptr.clicked && !u.hitT && Math.abs(g.ptr.x - u.h.x) < 26 && g.ptr.y > u.h.y - 46 && g.ptr.y < u.h.y + 6) {
          u.hitT = 0.25;
          if (u.id === 'axolotl') { g.score = Math.max(0, g.score - 5); g.sfx('error'); g.float(u.h.x, u.h.y - 40, '-5', '#ff5470'); }
          else { g.score += u.id === 'irradiated_brute' ? 3 : 1; g.sfx('hit'); g.shake(2, 0.08); g.burst(u.h.x, u.h.y - 20, 10, '#aaec54'); }
        }
        if (u.hitT) u.hitT -= dt;
      }
      d.up = d.up.filter(u => (u.hitT == null || u.hitT > 0) && u.t < u.stay + 0.3);
    },
    draw(g, c) {
      for (let y = 0; y < g.H; y += 16) for (let x = 0; x < g.W; x += 16) c.drawImage(tile(y < 40 ? 'wastes' : 'wastes_grass', 16, (x + y) % 4), x, y);
      for (const h of HOLES) { c.fillStyle = '#140c22'; c.beginPath(); c.ellipse(h.x, h.y, 28, 10, 0, 0, 7); c.fill(); }
      for (const u of g.data.up || []) {
        const k = u.hitT != null ? Math.max(0, u.hitT / 0.25) : Math.min(1, u.t / 0.12) * (u.t > u.stay ? Math.max(0, 1 - (u.t - u.stay) / 0.3) : 1);
        c.save(); c.beginPath(); c.rect(u.h.x - 30, u.h.y - 60, 60, 60); c.clip();
        if (u.id === 'axolotl') img(c, icon('infected_axolotl_spawn_egg'), u.h.x - 16, u.h.y - 36 * k, 32);
        else drawMob(c, u.id, 4, u.h.x - 24, u.h.y - 50 * k - 6, 48);
        c.restore();
        c.fillStyle = '#140c22'; c.beginPath(); c.ellipse(u.h.x, u.h.y + 2, 28, 6, 0, 0, Math.PI); c.fill();
      }
    },
  });
}

// ===================================================================== station rhythm
export function rhythm(view, meta) {
  const KEYS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
  return game(view, meta, {
    lives: 0, levelEvery: 30,
    help: ['Клавиши D F J K (или касания по дорожкам) — когда сигнал на линии. 10 промахов — конец.', 'Keys D F J K (or taps on the lanes) when a signal crosses the line. 10 misses and it\'s over.', 'Sinyal çizgideyken D F J K tuşları (ya da şeritlere dokun). 10 kaçırma: son.'],
    keys: { KeyD: 'l0', KeyF: 'l1', KeyJ: 'l2', KeyK: 'l3' },
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, S('Комбо', 'Combo', 'Kombo') + ' ×' + (g.data.combo || 0), S('Промахи', 'Misses', 'Kaçan') + ' ' + (g.data.miss || 0) + '/10'],
    start(g) { Object.assign(g.data, { notes: [], beat: 0, step: 0, combo: 0, miss: 0, flash: [0, 0, 0, 0] }); },
    update(g, dt) {
      const d = g.data;
      const bpm = 100 + g.level * 10, sp = 140 + g.level * 20;
      d.beat -= dt;
      if (d.beat <= 0) { d.beat = 60 / bpm / 2; d.step++; if (Math.random() < 0.55 + Math.min(0.3, g.level * 0.05)) d.notes.push({ lane: irand(0, 3), y: -10 }); }
      const LINE = g.H - 40, X = l => 120 + l * 80;
      for (let l = 0; l < 4; l++) {
        let tap = g.pressed['l' + l];
        if (g.ptr.clicked && Math.abs(g.ptr.x - X(l) - 20) < 40) tap = true;
        if (!tap) continue;
        d.flash[l] = 0.15;
        const n = d.notes.filter(n => n.lane === l && !n.done).sort((a, b) => Math.abs(a.y - LINE) - Math.abs(b.y - LINE))[0];
        if (n && Math.abs(n.y - LINE) < 22) { n.done = true; d.combo++; const pts = Math.abs(n.y - LINE) < 8 ? 3 : 1; g.score += pts * Math.min(4, 1 + Math.floor(d.combo / 10)); note([60, 64, 67, 72][l] + (pts === 3 ? 12 : 0), 0.1); g.burst(X(l) + 20, LINE, 8, pts === 3 ? '#ffff55' : '#aaec54'); }
        else { d.combo = 0; g.sfx('tick'); }
      }
      for (const n of d.notes) { n.y += sp * dt; if (!n.done && n.y > LINE + 26) { n.done = true; d.miss++; d.combo = 0; g.sfx('error'); if (d.miss >= 10) { g.over(); return; } } }
      d.notes = d.notes.filter(n => !n.done && n.y < g.H + 10);
      d.flash = d.flash.map(f => Math.max(0, f - dt));
    },
    draw(g, c) {
      const d = g.data, LINE = g.H - 40, X = l => 120 + l * 80;
      c.fillStyle = '#0b0820'; c.fillRect(0, 0, g.W, g.H); stars(c, g.W, g.H, g.t);
      for (let l = 0; l < 4; l++) {
        c.fillStyle = `rgba(122,92,199,${0.18 + (d.flash ? d.flash[l] * 3 : 0)})`; c.fillRect(X(l), 0, 40, g.H);
        text(c, 'DFJK'[l], X(l) + 20, g.H - 10, { align: 'center', color: '#b18cff' });
      }
      c.fillStyle = '#ffff55'; c.fillRect(110, LINE - 1, 340, 2);
      for (const n of d.notes || []) img(c, icon(['luminite', 'moonstone', 'amber', 'blood_crystal'][n.lane]), X(n.lane) + 8, n.y - 12, 24);
    },
  });
}

// ===================================================================== copy the station
export function simon(view, meta) {
  const LAMPS = [{ c: '#ff5470', n: 64 }, { c: '#45c4ff', n: 67 }, { c: '#62d64a', n: 71 }, { c: '#ffd23f', n: 74 }];
  return game(view, meta, {
    lives: 0,
    help: ['Станция мигает лампами — повтори порядок кликами или клавишами 1-4.', 'The station blinks its lamps: repeat the order with clicks or keys 1-4.', 'İstasyon lambaları yakıp söndürüyor: sırayı tıklayarak ya da 1-4 tuşlarıyla tekrarla.'],
    keys: { Digit1: 'k0', Digit2: 'k1', Digit3: 'k2', Digit4: 'k3' },
    hud: g => [S('Раунд', 'Round', 'Tur') + ' ' + g.score, g.data.show ? S('Смотри…', 'Watch…', 'İzle…') : S('Повтори!', 'Repeat!', 'Tekrarla!'), ''],
    start(g) { Object.assign(g.data, { seq: [], pos: 0, show: true, t: 0.8, lit: -1, litT: 0, i: 0 }); g.data.seq.push(irand(0, 3)); },
    update(g, dt) {
      const d = g.data;
      d.litT = Math.max(0, d.litT - dt);
      if (d.show) {
        d.t -= dt;
        if (d.t <= 0) {
          if (d.i < d.seq.length) { d.lit = d.seq[d.i]; d.litT = 0.35; note(LAMPS[d.lit].n, 0.3, { type: 'triangle', vol: 0.18 }); d.i++; d.t = Math.max(0.25, 0.55 - d.seq.length * 0.015); }
          else { d.show = false; d.pos = 0; }
        }
        return;
      }
      let k = -1;
      for (let i = 0; i < 4; i++) if (g.pressed['k' + i]) k = i;
      if (g.ptr.clicked) LAMPS.forEach((_, i) => { const x = g.W / 2 + (i % 2 ? 10 : -110), y = 50 + (i > 1 ? 110 : 0); if (g.ptr.x > x && g.ptr.x < x + 100 && g.ptr.y > y && g.ptr.y < y + 100) k = i; });
      if (k < 0) return;
      d.lit = k; d.litT = 0.2; note(LAMPS[k].n, 0.2, { type: 'triangle', vol: 0.18 });
      if (k !== d.seq[d.pos]) { g.over(); return; }
      d.pos++;
      if (d.pos >= d.seq.length) { g.score = d.seq.length; d.seq.push(irand(0, 3)); d.show = true; d.i = 0; d.t = 0.9; g.sfx('coin'); }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#120c24'; c.fillRect(0, 0, g.W, g.H);
      LAMPS.forEach((L, i) => {
        const x = g.W / 2 + (i % 2 ? 10 : -110), y = 50 + (i > 1 ? 110 : 0), on = d.lit === i && d.litT > 0;
        c.fillStyle = on ? L.c : '#2a2244'; c.fillRect(x, y, 100, 100);
        c.fillStyle = on ? '#fff' : L.c; c.globalAlpha = on ? 0.5 : 0.35; c.fillRect(x + 10, y + 10, 80, 80); c.globalAlpha = 1;
        text(c, String(i + 1), x + 50, y + 56, { align: 'center', size: 12 });
      });
      img(c, icon('antenna_star'), 20, 20, 48);
    },
  });
}

// ===================================================================== typing defense
export function typing(view, meta) {
  let WORDS = ['пушка', 'титан', 'метеорит', 'люминит', 'бункер', 'реактор', 'жижа', 'звезда', 'молот', 'луна'];
  data('items').then(d => { const n = Object.values(d.items).map(x => L(x.name)).filter(s => s && s.length <= 14 && !/\s{2}/.test(s)); if (n.length) WORDS = n; }).catch(() => {});
  return game(view, meta, {
    lives: 5, typing: true,
    help: ['Печатай названия падающих предметов (регистр не важен). Enter — стереть.', 'Type the names of the falling items (case does not matter). Enter clears.', 'Düşen eşyaların adlarını yaz. Enter siler.'],
    hud: g => [S('Слов', 'Words', 'Kelime') + ' ' + g.score, '> ' + (g.data.buf || ''), '♥'.repeat(Math.max(0, g.lives))],
    start(g) { Object.assign(g.data, { words: [], buf: '', next: 0.5 }); },
    onKey(g, e) {
      const d = g.data;
      if (e.key === 'Backspace') { d.buf = d.buf.slice(0, -1); return true; }
      if (e.key === 'Enter' || e.key === 'Escape') { d.buf = ''; return true; }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        d.buf += e.key.toLowerCase(); g.sfx('tick');
        const w = d.words.find(w => w.text.toLowerCase() === d.buf.trim());
        if (w) { w.dead = true; d.buf = ''; g.score++; g.sfx('boom'); g.burst(w.x + 20, w.y, 20, '#ffd23f', 100); }
        return true;
      }
      return false;
    },
    update(g, dt) {
      const d = g.data;
      d.next -= dt;
      if (d.next <= 0) { d.words.push({ text: pick(WORDS), x: rand(10, g.W - 160), y: -10, v: rand(14, 22) * (0.8 + g.level * 0.25) }); d.next = rand(1.6, 2.8) / Math.sqrt(g.level); }
      for (const w of d.words) { w.y += w.v * dt; if (w.y > g.H - 10 && !w.dead) { w.dead = true; g.lives--; g.sfx('hurt'); g.shake(4, 0.2); if (g.lives <= 0) { g.over(); return; } } }
      d.words = d.words.filter(w => !w.dead);
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#0b0820'; c.fillRect(0, 0, g.W, g.H); stars(c, g.W, g.H, g.t);
      for (const w of d.words || []) {
        const typed = d.buf && w.text.toLowerCase().startsWith(d.buf) ? d.buf.length : 0;
        img(c, icon('meteorite'), w.x - 18, w.y - 14, 16);
        text(c, w.text, w.x, w.y, { color: '#fff' });
        if (typed) text(c, w.text.slice(0, typed), w.x, w.y, { color: '#aaec54', shadow: null });
      }
    },
  });
}

// ===================================================================== quick draw
export function duel(view, meta) {
  return game(view, meta, {
    lives: 3,
    help: ['Жди «ОГОНЬ!» и только тогда жми пробел/клик. Раньше — промах. Противник с каждым разом быстрее.', 'Wait for "FIRE!" and only then press space/click. Too early is a miss. Each rival is faster.', '"ATEŞ!" yazısını bekle, sonra boşluk/tıkla. Erken: ıska.'],
    pointer: false,
    hud: g => [S('Побед', 'Wins', 'Galibiyet') + ' ' + g.score, g.data.msg || '', '♥'.repeat(Math.max(0, g.lives))],
    start(g) { next(g); },
    update(g, dt) {
      const d = g.data;
      d.t -= dt;
      if (d.phase === 'wait') {
        if (g.pressed.jump || g.pressed.fire) { d.phase = 'after'; d.t = 1.2; d.msg = S('Рано!', 'Too early!', 'Erken!'); g.lives--; g.sfx('error'); if (g.lives <= 0) g.over(); return; }
        if (d.t <= 0) { d.phase = 'fire'; d.t = d.react; d.msg = S('ОГОНЬ!', 'FIRE!', 'ATEŞ!'); g.sfx('select'); }
      } else if (d.phase === 'fire') {
        if (g.pressed.jump || g.pressed.fire) { d.phase = 'after'; d.t = 1.2; g.score++; d.msg = S('Попал!', 'Hit!', 'Vurdun!'); g.sfx('shoot'); g.burst(g.W - 110, 150, 24, '#aaec54'); return; }
        if (d.t <= 0) { d.phase = 'after'; d.t = 1.2; d.msg = S('Не успел…', 'Too slow…', 'Yavaş…'); g.lives--; g.sfx('hurt'); g.shake(6, 0.3); if (g.lives <= 0) g.over(); }
      } else if (d.t <= 0) next(g);
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#2a1640'; c.fillRect(0, 0, g.W, g.H);
      for (let x = 0; x < g.W; x += 16) { c.drawImage(tile('wastes_grass', 16), x, 220); c.drawImage(tile('dirt', 16), x, 236); c.drawImage(tile('dirt', 16, 2), x, 252); }
      if (!d.id) return;
      img(c, playerHead(), 90, 170, 24); c.fillStyle = '#7a5cc7'; c.fillRect(92, 194, 20, 26);
      img(c, icon('cosmic_blaster'), 108, 192, 22);
      drawMob(c, d.id, 4, g.W - 150, 140, 84);
      if (d.phase === 'fire') text(c, S('ОГОНЬ!', 'FIRE!', 'ATEŞ!'), g.W / 2, 90, { size: 20, align: 'center', color: '#ff5470' });
      else if (d.phase === 'wait') text(c, '…', g.W / 2, 90, { size: 20, align: 'center' });
      else text(c, d.msg || '', g.W / 2, 90, { size: 12, align: 'center', color: '#ffff55' });
    },
  });
  function next(g) { const d = g.data; Object.assign(d, { phase: 'wait', t: rand(1.2, 3.6), react: clamp(0.75 - g.score * 0.04, 0.28, 0.75), id: pick(MOBS.slice(2)), msg: '' }); }
}

// ===================================================================== shooting gallery
export function gallery(view, meta) {
  return game(view, meta, {
    lives: 0,
    help: ['Кликай/касайся мишеней. 6 патронов, R или клик по ящику — перезарядка. 60 секунд. Аксолотлей не трогать!', 'Click/tap the targets. 6 shots, R or the crate to reload. 60 seconds. Leave the axolotls alone!', 'Hedeflere tıkla. 6 mermi, R ya da sandık: doldur. 60 saniye.'],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, Math.max(0, Math.ceil(60 - g.t)) + ' s', '•'.repeat(g.data.ammo || 0) + (g.data.reload > 0 ? ' …' : '')],
    start(g) { Object.assign(g.data, { tg: [], ammo: 6, reload: 0, next: 0.3 }); },
    update(g, dt) {
      const d = g.data;
      if (g.t >= 60) { g.over(true); return; }
      if (d.reload > 0) { d.reload -= dt; if (d.reload <= 0) { d.ammo = 6; g.sfx('select'); } }
      if (g.pressed.r && d.reload <= 0 && d.ammo < 6) d.reload = 0.9;
      d.next -= dt;
      if (d.next <= 0) { const good = Math.random() < 0.15; d.tg.push({ id: good ? 'axolotl' : pick(MOBS), x: rand(20, g.W - 60), y: rand(60, g.H - 90), t: 0, stay: rand(0.9, 1.6) / Math.sqrt(g.level), s: rand(36, 54), good }); d.next = rand(0.3, 0.8) / Math.sqrt(g.level); }
      if (g.ptr.clicked) {
        if (g.ptr.x > g.W - 50 && g.ptr.y > g.H - 50) { if (d.reload <= 0) d.reload = 0.9; }
        else if (d.ammo > 0 && d.reload <= 0) {
          d.ammo--; g.sfx('shoot');
          const t = d.tg.find(t => !t.dead && g.ptr.x > t.x + t.s * 0.15 && g.ptr.x < t.x + t.s * 0.85 && g.ptr.y > t.y + t.s * 0.1 && g.ptr.y < t.y + t.s);
          if (t) { t.dead = true; if (t.good) { g.score = Math.max(0, g.score - 10); g.float(t.x + t.s / 2, t.y, '-10', '#ff5470'); g.sfx('error'); } else { const p = Math.round(60 / t.s * 10); g.score += p; g.float(t.x + t.s / 2, t.y, '+' + p); g.burst(t.x + t.s / 2, t.y + t.s / 2, 12, '#ffd23f'); } }
        } else g.sfx('tick');
      }
      for (const t of d.tg) t.t += dt;
      d.tg = d.tg.filter(t => !t.dead && t.t < t.stay);
    },
    draw(g, c) {
      c.fillStyle = '#3a2410'; c.fillRect(0, 0, g.W, g.H);
      for (let y = 0; y < g.H; y += 16) for (let x = 0; x < g.W; x += 16) c.drawImage(tile(y > g.H - 40 ? 'dirt' : 'wood', 16, (x + y) % 5), x, y);
      for (const t of g.data.tg || []) { if (t.good) img(c, icon('infected_axolotl_spawn_egg'), t.x, t.y, t.s); else drawMob(c, t.id, 4, t.x, t.y, t.s); }
      img(c, icon('bunker_chest'), g.W - 44, g.H - 44, 36);
      c.strokeStyle = '#ff5470'; c.beginPath(); c.arc(g.ptr.x, g.ptr.y, 7, 0, 7); c.moveTo(g.ptr.x - 11, g.ptr.y); c.lineTo(g.ptr.x + 11, g.ptr.y); c.moveTo(g.ptr.x, g.ptr.y - 11); c.lineTo(g.ptr.x, g.ptr.y + 11); c.stroke();
    },
  });
}

// ===================================================================== odd one out
export function oddone(view, meta) {
  return game(view, meta, {
    lives: 3,
    help: ['Найди и кликни моба, который отличается (другое лицо или другой моб). Время на поиск сокращается.', 'Find and click the mob that is different (another face or another mob). Less time each round.', 'Farklı olan yaratığı bul ve tıkla.'],
    hud: g => [S('Найдено', 'Found', 'Bulunan') + ' ' + g.score, Math.max(0, (g.data.left || 0)).toFixed(1) + ' s', '♥'.repeat(Math.max(0, g.lives))],
    start(g) { round(g); },
    update(g, dt) {
      const d = g.data;
      d.left -= dt;
      if (d.left <= 0) { g.lives--; g.sfx('hurt'); if (g.lives <= 0) { g.over(); return; } round(g); return; }
      if (!g.ptr.clicked) return;
      const i = Math.floor((g.ptr.x - d.ox) / d.cs) + Math.floor((g.ptr.y - d.oy) / d.cs) * d.n;
      if (g.ptr.x < d.ox || g.ptr.y < d.oy || i < 0 || i >= d.n * d.m) return;
      if (i === d.odd) { g.score++; g.sfx('coin'); round(g); } else { g.lives--; g.sfx('error'); g.shake(4, 0.2); if (g.lives <= 0) g.over(); }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#15102b'; c.fillRect(0, 0, g.W, g.H);
      if (!d.n) return;
      for (let k = 0; k < d.n * d.m; k++) { const x = d.ox + (k % d.n) * d.cs, y = d.oy + Math.floor(k / d.n) * d.cs; c.fillStyle = (k + Math.floor(k / d.n)) % 2 ? '#1f1840' : '#261e4d'; c.fillRect(x, y, d.cs, d.cs); c.drawImage(face(k === d.odd ? d.b : d.a, k === d.odd ? d.bm : d.am), x + 2, y + 2, d.cs - 4, d.cs - 4); }
    },
  });
  function round(g) {
    const d = g.data, s = g.score;
    d.n = clamp(3 + Math.floor(s / 3), 3, 12); d.m = clamp(Math.round(d.n * 0.56), 2, 7);
    d.cs = Math.min(Math.floor((g.W - 20) / d.n), Math.floor((g.H - 50) / d.m)); d.ox = (g.W - d.cs * d.n) / 2; d.oy = 36 + (g.H - 40 - d.cs * d.m) / 2;
    const ids = ['titan_golem', 'radioactive_zombie', 'irradiated_brute', 'wastes_stalker', 'frost_skeleton', 'radioactive_spider', 'radioactive_creeper', 'glowhorn', 'meteor_thrower'];
    d.a = pick(ids); d.am = irand(0, 9);
    if (s < 6) { d.b = pick(ids.filter(x => x !== d.a)); d.bm = d.am; } else { d.b = d.a; d.bm = (d.am + irand(1, 9)) % 10; }
    d.odd = irand(0, d.n * d.m - 1);
    d.left = clamp(8 - s * 0.25, 2.5, 8);
  }
}
