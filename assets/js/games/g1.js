// Arcade games, part 1 (16.12.2026, reworked 17.12): titan run, meteor rain, cannon defense, glow bat, star serpent,
// invasion, asteroids, reactor (breakout), missile defense, and the boomerang hammer (the old throw and aim, mobs that
// find their way round the walls). Each has its own twist; the pictures are the mod's (icons, mobs, img/blocks).
import { game as kitGame, S, rand, irand, pick, clamp, hit, text, img, stars } from '../kit.js';
import { icon, drawMob, face, tile, playerHead } from '../sprites.js';
import { found } from '../eggs.js';
import { el } from '../core.js';
import { note } from '../audio.js';

// The page's background has an invisible button over its floating island (eggs.js: fixed, above the page). On a wide
// screen it lies over the top right corner of the game and took the clicks meant for the game; while one of these games
// is open, the island lets them through.
let islandOff = null, gamesOpen = 0;
function game(view, meta, def) {
  if (!gamesOpen++) { islandOff = document.createElement('style'); islandOff.textContent = '#island-btn { pointer-events: none !important; }'; document.head.append(islandOff); }
  let open = true;
  const stop0 = def.stop;
  const start0 = def.start;
  // no sound spam: the same sound at most every 60 ms, at most 12 a second (the important ones always pass)
  const quiet = g => {
    if (g.sfx.quiet) return;
    const raw = g.sfx, last = {}; let sec = 0, n = 0;
    g.sfx = Object.assign(name => {
      const now = performance.now();
      if (!/^(hurt|win|lose|power|secret)$/.test(name)) {
        if (now - (last[name] || -1e9) < 60) return;
        if (Math.floor(now / 1000) !== sec) { sec = Math.floor(now / 1000); n = 0; }
        if (++n > 12) return;
      }
      last[name] = now;
      return raw(name);
    }, { quiet: true });
  };
  // on a short screen (a phone) the page's text pushes the game down: at the start the game and its buttons scroll into view
  const fitView = () => {
    const box = view.querySelector('.gbox'), pad = view.querySelector('.gpad');
    if (!box) return;
    const r = box.getBoundingClientRect(), pr = pad && pad.offsetHeight ? pad.getBoundingClientRect() : r;
    const delta = Math.min(Math.max(r.bottom, pr.bottom) - innerHeight + 10, r.top - 64);
    if (delta > 4) scrollBy({ top: delta, behavior: 'smooth' });
  };
  return kitGame(view, meta, { ...def, start(g) { quiet(g); fitView(); if (window.__ccbot) window.__ccbot[meta.id] = Object.assign(window.__ccbot[meta.id] || {}, { g }); if (start0) start0.call(this, g); }, stop(g) { if (stop0) stop0.call(this, g); if (open) { open = false; if (!--gamesOpen && islandOff) { islandOff.remove(); islandOff = null; } } } });
}

const blocks = new Map();
/** A block of the mod: its own 16 px texture (img/blocks), or the drawn tile while it loads or if it is missing. */
function blk(name, fb = 'stone') {
  let im = blocks.get(name);
  if (!im) { im = new Image(); im.src = `img/blocks/${name}.png`; blocks.set(name, im); }
  return im.complete && im.naturalWidth ? im : tile(fb, 16);
}
/** Draws a block (its top 16 x 16 frame) at x, y in a w x h box. */
function block(c, name, fb, x, y, w = 16, h = w) { const im = blk(name, fb); c.drawImage(im, 0, 0, 16, 16, Math.round(x), Math.round(y), w, h); }

const SKY = (c, W, H, top = '#1a1040', bottom = '#3b2470') => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, bottom); c.fillStyle = gr; c.fillRect(0, 0, W, H); };

// ===================================================================== titan run
// The little titan runs. Stardust fills his rage: at twelve he grows into a big titan for five seconds and smashes
// whatever is in his way (+25 a smash). Every 500 m the land changes (wastes, the moon, the ember fields, the star
// clouds). A flag stands where your record is. Endless and ever faster.
export function runner(view, meta) {
  const GY = 222, RAGE = 12;
  const LANDS = [
    { top: 'radiant_grass_block_side', fill: 'infected_dirt', fb: 'wastes_grass', sky: ['#2a1660', '#7a4fc0'], hill: '#3d2a78', name: ['Пустоши', 'The wastes', 'Çorak topraklar'] },
    { top: 'moon_rock', fill: 'moon_rock_bricks', fb: 'moon', sky: ['#05040f', '#26244a'], hill: '#4a4a6a', name: ['Луна', 'The moon', 'Ay'] },
    { top: 'ember_rock', fill: 'ember_rock', fb: 'amber', sky: ['#2a0a0a', '#7a2a1a'], hill: '#4a1a14', name: ['Угольные поля', 'The ember fields', 'Kor tarlaları'] },
    { top: 'star_quartz_block', fill: 'purple_slate', fb: 'snow', sky: ['#0a0a2a', '#3a5aa0'], hill: '#2a3a6a', name: ['Звёздные облака', 'The star clouds', 'Yıldız bulutları'] },
  ];
  return game(view, meta, {
    pointer: false, lives: 0, levelEvery: 25,
    help: ['Пробел, ↑ или касание — прыжок (держи — выше). ↓ — пригнуться. Звёздная пыль копит ярость: 12 штук — титан вырастает и крушит всё на пути.', 'Space, ↑ or a tap: jump (hold: higher). ↓: duck. Stardust fills the rage: at 12 the titan grows and smashes everything in his way.', 'Boşluk, ↑ ya da dokunuş: zıpla (basılı tut: daha yüksek). ↓: eğil. Yıldız tozu öfkeyi doldurur: 12 olunca titan büyür ve önündekini ezer.'],
    pad: [[['↓', 'down']], [['⤒', 'jump']]],
    overExtra: g => el('div', { style: { color: '#cfc8e0' } }, Math.floor(g.data.dist) + ' m · ' + S(...LANDS[g.data.land % LANDS.length].name) + (g.data.smash ? ' · ' + S('сокрушено ', 'smashed ', 'ezilen ') + g.data.smash : '')),
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + Math.floor(g.score), S(...LANDS[(g.data.land || 0) % LANDS.length].name), ''],
    start(g) { Object.assign(g.data, { y: GY - 40, vy: 0, on: true, obs: [], coins: [], next: 1, dist: 0, seedShown: false, frame: 0, rage: 0, big: 0, land: 0, smash: 0, rec: g.best() || 0, recPassed: false }); },
    update(g, dt) {
      const d = g.data, sp = (150 + 22 * g.level) * (d.big > 0 ? 1.25 : 1);
      d.dist += sp * dt / 10; g.score = Math.floor(d.dist) + (d.bonus || 0);
      const land = Math.floor(d.dist / 500);
      if (land !== d.land) { d.land = land; g.float(g.W / 2, 90, S(...LANDS[land % LANDS.length].name), '#ffd23f'); g.sfx('power'); }
      if (!d.recPassed && d.rec > 200 && g.score > d.rec) { d.recPassed = true; g.float(110, 120, S('НОВЫЙ РЕКОРД!', 'NEW RECORD!', 'YENİ REKOR!'), '#aaec54'); g.sfx('win'); }
      if (d.big > 0 && d.big - dt <= 0) d.safe = 1.2;            // back to small: a moment to find your feet
      d.big = Math.max(0, d.big - dt); d.safe = Math.max(0, (d.safe || 0) - dt);
      const duck = g.keys.down && d.on && d.big <= 0;
      if ((g.pressed.jump || g.pressed.up) && d.on) { d.vy = d.big > 0 ? -300 : -330; d.on = false; g.sfx('jump'); }
      if (!g.keys.jump && !g.keys.up && d.vy < -120) d.vy += 900 * dt;   // let go early: a lower jump
      d.vy += 980 * dt; d.y += d.vy * dt;
      if (d.y >= GY - 40) { d.y = GY - 40; if (!d.on && d.big > 0) { g.shake(3, 0.1); g.burst(80, GY, 10, '#ffd23f'); } d.vy = 0; d.on = true; }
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
        // stardust: a single one, or an arc of five over the next obstacle
        if (Math.random() < 0.35) { const n = 5, x0 = g.W + 40; for (let i = 0; i < n; i++) d.coins.push({ x: x0 + i * 22, y: GY - 60 - Math.sin(i / (n - 1) * Math.PI) * 50, w: 14, h: 14 }); }
        else if (Math.random() < 0.6) d.coins.push({ x: g.W + 60, y: GY - rand(50, 110), w: 14, h: 14 });
        d.next = rand(0.75, 1.45) / Math.sqrt(g.level);
      }
      if (!d.seedShown && d.dist > 3000) { d.seedShown = true; d.coins.push({ x: g.W + 40, y: GY - 90, w: 16, h: 16, seed: true }); }
      const big = d.big > 0;
      const me = big ? { x: 56, y: d.y - 30, w: 56, h: 70 } : { x: 64, y: duck ? d.y + 18 : d.y, w: 34, h: duck ? 22 : 40 };
      for (const o of d.obs) {
        o.x -= sp * dt; if (o.vy) { o.y += o.vy * dt; o.x -= 40 * dt; if (o.y > GY - o.h) { o.y = GY - o.h; o.vy = 0; g.burst(o.x + 12, GY, 10, '#ff9a3c'); g.shake(2, 0.1); } }
        if (o.dead || !hit(me, o, 0.7)) continue;
        if (big) {
          // the big titan smashes it
          o.dead = true; d.smash++; d.bonus = (d.bonus || 0) + 25; g.float(o.x, o.y - 10, '+25', '#ff7a1c'); g.burst(o.x + o.w / 2, o.y + o.h / 2, 22, o.k === 'goo' ? '#7df04a' : '#ffb347', 140); g.shake(4, 0.15); g.sfx('boom');
          continue;
        }
        if (d.safe > 0) continue;
        g.burst(me.x + 16, me.y + 20, 24, '#aaec54'); g.shake(6, 0.3); g.over(); return;
      }
      for (const c of d.coins) {
        c.x -= sp * dt;
        if (big && c.x < 200 && c.x > 40) { c.x += (80 - c.x) * dt * 6; c.y += (d.y - c.y) * dt * 6; }      // the big titan pulls the dust in
        if (!c.got && hit(me, c, 1)) {
          c.got = true;
          if (c.seed) { found('x_seed', 'se4'); g.float(c.x, c.y, S('СЕМЕЧКО!', 'A SEED!', 'TOHUM!'), '#aaec54'); g.sfx('secret'); d.bonus = (d.bonus || 0) + 500; }
          else {
            d.bonus = (d.bonus || 0) + 10; g.sfx('coin'); g.float(c.x, c.y, '+10');
            if (!big && ++d.rage >= RAGE) { d.rage = 0; d.big = 5; g.float(g.W / 2, 110, S('ЯРОСТЬ ТИТАНА!', 'TITAN RAGE!', 'TİTAN ÖFKESİ!'), '#ff7a1c'); g.sfx('power'); g.shake(5, 0.3); }
          }
        }
      }
      d.obs = d.obs.filter(o => o.x > -60 && !o.dead); d.coins = d.coins.filter(c => c.x > -30 && !c.got);
    },
    draw(g, c) {
      const d = g.data, L = LANDS[(d.land || 0) % LANDS.length], dist = d.dist || 0;
      SKY(c, g.W, g.H, L.sky[0], L.sky[1]); stars(c, g.W, 140, g.t, 40);
      // hills far away
      c.fillStyle = L.hill;
      for (let i = 0; i < 8; i++) { const x = ((i * 90 - dist * 0.8) % 720 + 720) % 720 - 120, top = 170 - (i % 3) * 18; c.fillRect(x, top, 110, GY - top); }
      const off = ((dist * 10) % 16 + 16) % 16;
      for (let x = -off; x < g.W; x += 16) { block(c, L.top, L.fb, x, GY); block(c, L.fill, 'dirt', x, GY + 16); block(c, L.fill, 'dirt', x, GY + 32); }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, GY + 16, g.W, 32);
      // the record flag
      if (d.rec > 200) { const fx = 80 + (d.rec - (g.score || 0)) * 10; if (fx > -20 && fx < g.W + 20) { c.fillStyle = '#ddd'; c.fillRect(fx, GY - 50, 2, 50); c.fillStyle = '#aaec54'; c.fillRect(fx + 2, GY - 50, 18, 11); text(c, S('рекорд', 'best', 'rekor'), fx + 4, GY - 54, { size: 5, color: '#aaec54' }); } }
      // where a falling meteorite will land: a shadow that darkens as it comes
      const spd = (150 + 22 * g.level) * (d.big > 0 ? 1.25 : 1);
      for (const o of d.obs || []) if (o.k === 'meteor' && o.vy) {
        const t = Math.max(0, (GY - o.h - o.y) / o.vy), lx = o.x - (spd + 40) * t + 12;
        c.fillStyle = `rgba(255,80,40,${clamp(0.75 - t * 0.4, 0.15, 0.75)})`; c.beginPath(); c.ellipse(lx, GY + 2, 14 - Math.min(8, t * 5), 4, 0, 0, 7); c.fill();
      }
      for (const o of d.obs || []) {
        if (o.k === 'goo') { block(c, 'radioactive_goo_still', 'goo', o.x, o.y, 17, o.h); block(c, 'radioactive_goo_still', 'goo', o.x + 17, o.y, 17, o.h); }
        else if (o.k === 'meteor') img(c, icon('meteorite'), o.x - 4, o.y - 4, 32);
        else if (o.k === 'bat') img(c, face('glow_bat', Math.floor(g.t * 8) % 2 ? 2 : 0), o.x - 3, o.y - 6, 32);
        else drawMob(c, { creeper: 'radioactive_creeper', spider: 'radioactive_spider', rat: 'radioactive_rat' }[o.k], Math.floor(g.t * 8), o.x - 14, o.y + o.h - 58, 58, true);
      }
      for (const k of d.coins || []) img(c, icon(k.seed ? 'radiant_sapling' : 'stardust'), k.x - 3, k.y - 3, k.seed ? 24 : 20);
      const duck = g.keys.down && d.on && !(d.big > 0);
      if (d.y != null) {
        if (d.big > 0) {
          const s = 100 + Math.sin(g.t * 20) * 2;
          if (d.big < 1.2 && Math.floor(g.t * 10) % 2) drawMob(c, 'little_titan', Math.floor(d.frame) % 4, 50, d.y - 18, 60, false);
          else { c.fillStyle = 'rgba(255,122,28,.18)'; c.beginPath(); c.arc(84, d.y + 2, 46, 0, 7); c.fill(); drawMob(c, 'little_titan', d.on ? Math.floor(d.frame) % 4 : 1, 34, d.y + 42 - s, s, false); }
        } else if (d.safe > 0 && Math.floor(g.t * 12) % 2) { /* blinking */ } else if (duck) drawMob(c, 'little_titan', 0, 50, d.y + 4, 60, false);
        else drawMob(c, 'little_titan', d.on ? Math.floor(d.frame) % 4 : 1, 50, d.y - 18, 60, false);
      }
      // the rage meter
      const r = d.big > 0 ? d.big / 5 : (d.rage || 0) / RAGE;
      c.fillStyle = '#0008'; c.fillRect(10, 22, 82, 8); c.fillStyle = d.big > 0 ? '#ff7a1c' : '#ffd23f'; c.fillRect(11, 23, 80 * r, 6);
      img(c, icon('stardust'), 94, 18, 14);
      text(c, Math.floor(dist) + ' m', g.W - 10, 26, { align: 'right', size: 8 });
    },
  });
}

// ===================================================================== meteor rain
// Eight kinds of the mod's throwing meteorites, each with its own trick: the speed one falls fast, the dynamite one
// blows up where it lands (keep out of the ring), the storm one calls a lightning bolt down that column, the frost one
// slows you, the strength one is huge, the healing one gives a life. Stardust: points; every five caught without a hit raise
// the multiplier (up to ×5); a meteorite that only just misses you is a graze: +5. Every 30 s a stardust shower.
export function dodge(view, meta) {
  const K = {
    meteorite: { r: 11 }, speed_throwing_meteorite: { r: 10, fast: 1.7 }, frost_throwing_meteorite: { r: 11, frost: 1 },
    storm_throwing_meteorite: { r: 11, storm: 1 }, dynamite_throwing_meteorite: { r: 11, boom: 1 }, strength_throwing_meteorite: { r: 19 },
    healing_throwing_meteorite: { r: 11, heal: 1 }, stardust: { r: 9, dust: 1 },
  };
  const BAD = ['meteorite', 'meteorite', 'speed_throwing_meteorite', 'frost_throwing_meteorite', 'storm_throwing_meteorite', 'dynamite_throwing_meteorite', 'strength_throwing_meteorite'];
  const FLOOR = g => g.H - 14;
  return game(view, meta, {
    lives: 3,
    help: ['← → или веди пальцем/мышью. Звёздная пыль — очки (без ударов — множитель до ×5), пролёт впритирку — +5. Динамитный взрывается кольцом, грозовой зовёт молнию, ледяной замедляет, целебный — лови!', '← → or drag. Stardust: points (no hits: a multiplier up to ×5); a near miss: +5. The dynamite one blows up in a ring, the storm one calls lightning, the frost one slows you, the healing one: catch it!', '← → ya da sürükle. Yıldız tozu: puan (darbe yoksa ×5\'e kadar çarpan); kıl payı kaçış: +5. Dinamitli halka halinde patlar, fırtınalı yıldırım çağırır, buzlu yavaşlatır, şifalıyı yakala!'],
    pad: [[['◀', 'left'], ['▶', 'right']]],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + Math.floor(g.score) + (g.data.mul > 1 ? '  ×' + g.data.mul : ''), g.data.shower > 0 ? S('Звездопад!', 'Stardust shower!', 'Yıldız yağmuru!') : '', '♥'.repeat(Math.max(0, g.lives))],
    start(g) { Object.assign(g.data, { x: g.W / 2, items: [], next: 0.6, inv: 0, slow: 0, streak: 0, mul: 1, bolts: [], booms: [], shower: 0, showerT: 30 }); },
    update(g, dt) {
      const d = g.data, F = FLOOR(g);
      const v = 260 * (d.slow > 0 ? 0.5 : 1);
      if (g.keys.left) d.x -= v * dt; if (g.keys.right) d.x += v * dt;
      if (g.ptr.down) d.x += (g.ptr.x - d.x) * Math.min(1, dt * (d.slow > 0 ? 5 : 12));
      d.x = clamp(d.x, 14, g.W - 14);
      g.score += dt * 10;
      d.inv = Math.max(0, d.inv - dt); d.slow = Math.max(0, d.slow - dt);
      if ((d.showerT -= dt) <= 0) { d.showerT = 30; d.shower = 6; g.float(g.W / 2, 80, S('ЗВЕЗДОПАД!', 'STARDUST SHOWER!', 'YILDIZ YAĞMURU!'), '#ffd23f'); g.sfx('power'); }
      d.shower = Math.max(0, d.shower - dt);
      d.next -= dt;
      if (d.next <= 0) {
        const lv = g.level, roll = Math.random();
        const ic = d.shower > 0 ? (roll < 0.8 ? 'stardust' : 'meteorite') : roll < 0.22 ? 'stardust' : roll < 0.26 ? 'healing_throwing_meteorite' : pick(lv < 1.5 ? BAD.slice(0, 3) : BAD);
        const k = K[ic];
        d.items.push({ ic, k, x: rand(12, g.W - 12), y: -20, vx: rand(-30, 30), vy: rand(80, 130) * (0.8 + lv * 0.22) * (k.fast || 1), r: k.r, rot: 0 });
        d.next = d.shower > 0 ? 0.1 : rand(0.28, 0.62) / Math.sqrt(lv);
      }
      const me = { x: d.x, y: g.H - 30, r: 10 };
      for (const m of d.items) {
        m.x += m.vx * dt; m.y += m.vy * dt; m.rot += dt * 4;
        if (m.x < 8 || m.x > g.W - 8) m.vx *= -1;
        const dist = Math.hypot(me.x - m.x, me.y - m.y);
        if (!m.gone && dist < me.r + m.r) {
          m.gone = true;
          if (m.k.dust) { d.streak++; d.mul = Math.min(5, 1 + Math.floor(d.streak / 5)); g.add(15 * d.mul); g.sfx('coin'); g.float(m.x, m.y, '+' + 15 * d.mul, d.mul > 2 ? '#ff7a1c' : '#ffff55'); }
          else if (m.k.heal) { g.lives = Math.min(5, g.lives + 1); g.sfx('power'); g.float(m.x, m.y, '♥', '#ff5470'); }
          else hurt(g, m);
          if (g.state !== 'play') return;
        } else if (!m.gone && !m.k.dust && !m.k.heal && !m.grazed && dist < me.r + m.r + 12 && m.y > me.y - 6) {
          m.grazed = true; g.add(5); g.float(m.x, m.y - 10, S('впритирку +5', 'close! +5', 'kıl payı +5'), '#9ad8ff'); g.sfx('tick');
        }
        if (m.y > F && !m.gone) {
          m.gone = true;
          if (m.k.dust) continue;
          g.burst(m.x, F + 2, 8, '#ff9a3c', 60);
          if (m.k.boom) { d.booms.push({ x: m.x, t: 0 }); g.sfx('boom'); g.shake(4, 0.2); if (Math.abs(me.x - m.x) < 46) hurt(g, m); }
          if (m.k.storm) d.bolts.push({ x: m.x, t: 0 });
          if (m.k.frost && Math.abs(me.x - m.x) < 40) { d.slow = 2.5; g.float(me.x, me.y - 24, S('заморозка', 'frozen', 'dondu'), '#9ad8ff'); }
          if (g.state !== 'play') return;
        }
      }
      // the storm's lightning: a warning, then the bolt down the column
      for (const b of d.bolts) {
        b.t += dt;
        if (b.t >= 0.8 && !b.hit) { b.hit = true; g.sfx('boom'); g.shake(3, 0.15); if (Math.abs(me.x - b.x) < 16) hurt(g, null); if (g.state !== 'play') return; }
      }
      d.bolts = d.bolts.filter(b => b.t < 1.05);
      for (const b of d.booms) b.t += dt;
      d.booms = d.booms.filter(b => b.t < 0.45);
      d.items = d.items.filter(m => !m.gone && m.y < g.H + 20);
    },
    draw(g, c) {
      const d = g.data, F = FLOOR(g);
      SKY(c, g.W, g.H, '#0b0820', d.shower > 0 ? '#4a3a10' : '#2a1660'); stars(c, g.W, g.H, g.t);
      for (let x = 0; x < g.W; x += 16) block(c, 'radiant_grass_block_side', 'wastes_grass', x, F);
      // the shadows where they will land
      for (const m of d.items || []) if (!m.k.dust && m.vy > 0) { const t = (F - m.y) / m.vy, a = clamp(0.6 - t * 0.35, 0.08, 0.6); c.fillStyle = m.k.heal ? `rgba(255,84,112,${a})` : `rgba(0,0,0,${a})`; c.beginPath(); c.ellipse(m.x + m.vx * t, F + 1, m.r, 3, 0, 0, 7); c.fill(); }
      for (const b of d.bolts || []) {
        if (b.t < 0.8) { c.fillStyle = `rgba(154,216,255,${0.12 + 0.2 * (Math.floor(b.t * 10) % 2)})`; c.fillRect(b.x - 14, 0, 28, F); }
        else { c.fillStyle = '#e8f4ff'; c.fillRect(b.x - 3, 0, 6, F); c.fillStyle = 'rgba(154,216,255,.5)'; c.fillRect(b.x - 12, 0, 24, F); }
      }
      for (const b of d.booms || []) { c.strokeStyle = `rgba(255,${160 - b.t * 200 | 0},40,${1 - b.t * 2})`; c.lineWidth = 4; c.beginPath(); c.arc(b.x, F, 10 + b.t * 80, Math.PI, 0); c.stroke(); c.lineWidth = 1; }
      for (const m of d.items || []) { c.save(); c.translate(m.x, m.y); c.rotate(m.rot); img(c, icon(m.ic), -m.r - 1, -m.r - 1, m.r * 2 + 2); c.restore(); }
      if (d.x != null && (d.inv <= 0 || Math.floor(g.t * 12) % 2)) {
        img(c, playerHead(), d.x - 12, g.H - 42, 24);
        if (d.slow > 0) { c.fillStyle = 'rgba(154,216,255,.4)'; c.fillRect(d.x - 12, g.H - 42, 24, 24); }
      }
    },
  });
  function hurt(g, m) {
    const d = g.data;
    if (d.inv > 0) return;
    if (d.mul > 1) g.float(d.x, g.H - 50, S('множитель сгорел', 'multiplier lost', 'çarpan gitti'), '#aaa');
    g.lives--; d.inv = 1.2; d.streak = 0; d.mul = 1; g.sfx('hurt'); g.shake(5, 0.25); g.burst(d.x, g.H - 30, 16, '#ff9a3c');
    if (m && m.k.frost) d.slow = 2.5;
    if (g.lives <= 0) g.over();
  }
}

// ===================================================================== cannon defense
// The mod's mobs march on the cannon in waves. A click: the cannon strikes that spot from orbit. Several mobs in one
// strike score more each (10 × how many). Creepers blow up at the cannon, meteor throwers stop and throw from afar.
// After every wave pick an upgrade (a wider blast, a faster reload, cryo, a double strike, chain lightning, repairs);
// every fifth wave the titan golem comes.
export function defense(view, meta) {
  const KIND = {
    radioactive_zombie: { hp: 1, sp: 24 }, radioactive_rat: { hp: 1, sp: 52 }, radioactive_spider: { hp: 1, sp: 40 }, wastes_stalker: { hp: 2, sp: 28 },
    irradiated_brute: { hp: 4, sp: 16 }, radioactive_creeper: { hp: 1, sp: 30, boom: 2 }, meteor_thrower: { hp: 2, sp: 24, thrower: 1 }, titan_golem: { hp: 30, sp: 9, boss: 1, size: 96 },
  };
  const UPS = [
    { id: 'radius', ic: 'cannon', n: ['Шире взрыв', 'Wider blast', 'Daha geniş patlama'], d: ['+25 % к радиусу', '+25 % radius', '+%25 yarıçap'], max: 3 },
    { id: 'reload', ic: 'speed_meteorite_shard', n: ['Быстрая перезарядка', 'Fast reload', 'Hızlı dolum'], d: ['−25 % ко времени заряда', '−25 % reload time', '−%25 dolum süresi'], max: 3 },
    { id: 'cryo', ic: 'frost_core', n: ['Крио-удар', 'Cryo strike', 'Kriyo vuruş'], d: ['выжившие замедлены на 3 с', 'the survivors are slowed for 3 s', 'hayatta kalanlar 3 sn yavaşlar'], max: 1 },
    { id: 'double', ic: 'star_core', n: ['Двойной удар', 'Double strike', 'Çift vuruş'], d: ['второй взрыв на том же месте', 'a second blast in the same spot', 'aynı yerde ikinci patlama'], max: 1 },
    { id: 'chain', ic: 'ion_coil', n: ['Цепная молния', 'Chain lightning', 'Zincir yıldırım'], d: ['взрыв бьёт молнией ещё 2 мобов', 'the blast zaps 2 more mobs', 'patlama 2 yaratığı daha çarpar'], max: 2 },
    { id: 'repair', ic: 'healing_meteorite_shard', n: ['Ремонт', 'Repairs', 'Onarım'], d: ['+3 прочности пушке', '+3 cannon health', 'topa +3 dayanıklılık'], max: 9 },
  ];
  let ov = null;
  const stop = game(view, meta, {
    lives: 10, levelEvery: 9999,
    help: ['Кликай или касайся — пушка бьёт с орбиты в это место. Несколько мобов одним ударом — больше очков. Не дай им дойти: крипер взрывается у пушки. После волны — улучшение, каждая пятая волна — титан-голем.', 'Click or tap: the cannon strikes that spot from orbit. Several mobs in one strike score more. Don\'t let them reach it: a creeper blows up at the cannon. An upgrade after each wave; every fifth wave the titan golem.', 'Tıkla ya da dokun: top oraya yörüngeden vurur. Tek vuruşta birkaç yaratık daha çok puan. Topa ulaşmalarına izin verme: creeper topun yanında patlar. Her dalgadan sonra geliştirme, her beşincide titan golem.'],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, S('Волна', 'Wave', 'Dalga') + ' ' + (g.data.wave || 1), '♥ ' + g.lives],
    start(g) { closePick(); Object.assign(g.data, { mobs: [], strikes: [], shots: [], zaps: [], cool: 0, wave: 0, killed: 0, up: { radius: 0, reload: 0, cryo: 0, double: 0, chain: 0, repair: 0 }, pick: null, pause: 0 }); nextWave(g); },
    stop() { closePick(); },
    onKey(g, e) { if (g.data.pick && /^Digit[1-3]$/.test(e.code)) { choose(g, +e.code.slice(5) - 1); return true; } return false; },
    update(g, dt) {
      const d = g.data;
      if (d.pick) return;
      if (d.pause > 0) { d.pause -= dt; if (d.pause <= 0) offer(g); return; }
      d.cool -= dt;
      const R = 30 * (1 + 0.25 * d.up.radius), reload = 0.45 * Math.pow(0.75, d.up.reload);
      if (g.ptr.clicked && d.cool <= 0 && g.ptr.y > 60) { d.strikes.push({ x: g.ptr.x, y: g.ptr.y, t: 0.35, r: R }); if (d.up.double) d.strikes.push({ x: g.ptr.x, y: g.ptr.y, t: 0.7, r: R * 0.7, second: true }); d.cool = reload; d.coolMax = reload; g.sfx('shoot'); }
      // the wave's mobs come one after another
      d.next -= dt;
      if (d.queue.length && d.next <= 0) {
        const id = d.queue.shift(), k = KIND[id];
        d.mobs.push({ id, x: g.W + 20, y: k.boss ? 170 : rand(110, g.H - 30), sp: k.sp * rand(0.85, 1.15) * (1 + Math.min(0.9, d.wave * 0.06)), hp: k.hp + (k.boss ? 6 * Math.floor(d.wave / 5) : 0), max: k.hp + (k.boss ? 6 * Math.floor(d.wave / 5) : 0), f: rand(0, 4), slow: 0, cool: rand(1, 2) });
        d.next = rand(0.5, 1.2) * Math.max(0.3, 1 - d.wave * 0.06);
      }
      for (const s of d.strikes) {
        s.t -= dt;
        if (s.t <= 0 && !s.done) {
          s.done = true; g.sfx('boom'); g.shake(s.second ? 2 : 3, 0.15); g.burst(s.x, s.y, 26, s.second ? '#ffd23f' : '#aaec54', 120);
          const hitM = d.mobs.filter(m => !m.dead && Math.hypot(m.x + 16 - s.x, m.y + 20 - s.y) < s.r + (KIND[m.id].boss ? 30 : 10));
          if (d.up.chain) { const more = d.mobs.filter(m => !m.dead && !hitM.includes(m)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)).slice(0, 2 * d.up.chain).filter(m => Math.hypot(m.x - s.x, m.y - s.y) < 140); for (const m of more) { d.zaps.push({ x0: s.x, y0: s.y, x1: m.x + 16, y1: m.y + 16, t: 0.25 }); hitM.push(m); } }
          let n = 0;
          for (const m of hitM) { m.hp--; m.hurt = 0.15; if (d.up.cryo) m.slow = 3; if (m.hp <= 0) { m.dead = true; n++; d.killed++; g.burst(m.x + 16, m.y + 20, 14, '#ff9a3c'); } }
          const boss = hitM.find(m => m.dead && KIND[m.id].boss);
          if (n) {
            const pts = 10 * n * n + (boss ? 300 : 0);
            g.add(pts);
            g.float(s.x, s.y - 20, (n >= 3 ? S('МНОГО! ', 'MULTI! ', 'ÇOKLU! ') : n === 2 ? S('ДВОЙНОЙ! ', 'DOUBLE! ', 'ÇİFT! ') : '') + '+' + pts, n >= 3 ? '#ff7a1c' : n === 2 ? '#ffd23f' : '#ffff55');
            if (n >= 3) g.sfx('coin');
          }
          if (boss) { g.shake(8, 0.6); g.burst(boss.x + 40, boss.y + 30, 60, '#ffd23f', 160, 1); }
        }
      }
      d.strikes = d.strikes.filter(s => s.t > -0.3);
      for (const z of d.zaps) z.t -= dt;
      d.zaps = d.zaps.filter(z => z.t > 0);
      for (const m of d.mobs) {
        if (m.dead) continue;
        const k = KIND[m.id];
        m.slow = Math.max(0, m.slow - dt); m.hurt = Math.max(0, (m.hurt || 0) - dt);
        const sp = m.sp * (m.slow > 0 ? 0.45 : 1);
        if (k.thrower && m.x < 250) {
          // the meteor thrower stops and throws at the cannon
          m.f = 4; m.cool -= dt;
          if (m.cool <= 0) { m.cool = rand(2.2, 3.2); d.shots.push({ x: m.x + 10, y: m.y + 10, vx: (40 - m.x) / 1.4, vy: (g.H / 2 - m.y) / 1.4 - 60, t: 1.4 }); g.sfx('shoot'); }
        } else { m.x -= sp * dt; m.f += dt * 6 * (m.slow > 0 ? 0.5 : 1); }
        if (m.x < 60) { m.dead = true; const dmg = k.boss ? 5 : k.boom || 1; g.lives -= dmg; g.sfx(k.boom ? 'boom' : 'hurt'); g.shake(k.boom ? 8 : 5, 0.3); if (k.boom) g.burst(50, m.y, 40, '#7df04a', 140); g.float(50, g.H / 2 - 40, '−' + dmg, '#ff5470'); if (g.lives <= 0) { g.over(); return; } }
      }
      for (const s of d.shots) { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 85 * dt; if (s.t <= 0) { s.gone = true; g.lives--; g.sfx('hurt'); g.shake(3, 0.15); g.burst(40, g.H / 2, 10, '#ff9a3c'); if (g.lives <= 0) { g.over(); return; } } }
      // a strike can blow a thrown fragment out of the air
      for (const s of d.shots) for (const st of d.strikes) if (st.done && st.t > -0.15 && Math.hypot(s.x - st.x, s.y - st.y) < st.r) { s.gone = true; g.add(5); }
      d.shots = d.shots.filter(s => !s.gone);
      d.mobs = d.mobs.filter(m => !m.dead);
      if (!d.queue.length && !d.mobs.length && !d.shots.length) { const b = 25 * d.wave; g.add(b); g.float(g.W / 2, g.H / 2 - 30, S('Волна отбита! +', 'Wave held! +', 'Dalga savuşturuldu! +') + b, '#aaec54'); g.sfx('win'); d.pause = 1.2; }
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#1a1040', '#4a2c80'); stars(c, g.W, 90, g.t);
      for (let y = 100; y < g.H; y += 16) for (let x = 0; x < g.W; x += 16) block(c, y === 100 ? 'radiant_grass_block_side' : ((x * 7 + y * 13) >> 4) % 5 === 0 ? 'radioactive_rock' : ((x * 3 + y * 5) >> 4) % 7 === 0 ? 'acid_tuff' : 'infected_dirt', 'wastes', x, y);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 116, g.W, g.H - 116);
      img(c, icon('cannon'), 6, g.H / 2 - 30, 64);
      for (const m of [...(d.mobs || [])].sort((a, b) => a.y - b.y)) {
        const k = KIND[m.id], sz = k.size || 64;
        drawMob(c, m.id, Math.floor(m.f), m.x - 16, m.y + 34 - sz, sz, true, m.hurt > 0 ? 0.5 : 1);
        if (m.slow > 0) { c.fillStyle = 'rgba(154,216,255,.35)'; c.fillRect(m.x, m.y - 10, 32, 44); }
        if (m.max > 1) { const w = k.boss ? 70 : 30; c.fillStyle = '#300'; c.fillRect(m.x, m.y + 30 - sz, w, 3); c.fillStyle = '#ff5470'; c.fillRect(m.x, m.y + 30 - sz, w * m.hp / m.max, 3); }
      }
      for (const s of d.shots || []) img(c, icon('meteor_fragment'), s.x - 6, s.y - 6, 12);
      for (const z of d.zaps || []) { c.strokeStyle = `rgba(190,225,255,${z.t * 4})`; c.lineWidth = 2; c.beginPath(); c.moveTo(z.x0, z.y0); c.lineTo((z.x0 + z.x1) / 2 + rand(-6, 6), (z.y0 + z.y1) / 2 + rand(-6, 6)); c.lineTo(z.x1, z.y1); c.stroke(); c.lineWidth = 1; }
      for (const s of d.strikes || []) {
        if (s.t > 0) { if (s.t < 0.35) { c.strokeStyle = 'rgba(170,236,84,.8)'; c.beginPath(); c.arc(s.x, s.y, Math.max(0, s.r * (1 - s.t / 0.35)) + 4, 0, 7); c.stroke(); } c.fillStyle = 'rgba(170,236,84,.25)'; c.fillRect(s.x - 3, 0, 6, s.y); }
        else { c.fillStyle = s.second ? `rgba(255,220,120,${Math.max(0, 0.6 + s.t * 2)})` : `rgba(220,255,160,${Math.max(0, 0.6 + s.t * 2)})`; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); }
      }
      if (d.cool > 0 && d.coolMax) { c.fillStyle = '#aaec54'; c.fillRect(8, g.H - 10, 64 * (1 - d.cool / d.coolMax), 4); }
      if (d.pause > 0) text(c, S('Волна отбита!', 'Wave held!', 'Dalga savuşturuldu!'), g.W / 2, g.H / 2, { size: 10, align: 'center', color: '#aaec54' });
    },
  });
  return () => { closePick(); stop(); };
  function nextWave(g) {
    const d = g.data;
    d.wave++; d.next = 1.2;
    const pool = ['radioactive_zombie', 'radioactive_rat', 'radioactive_zombie'];
    if (d.wave >= 2) pool.push('wastes_stalker', 'radioactive_spider');
    if (d.wave >= 3) pool.push('radioactive_creeper', 'meteor_thrower');
    if (d.wave >= 4) pool.push('irradiated_brute');
    d.queue = Array.from({ length: 6 + 3 * d.wave }, () => pick(pool));
    if (d.wave % 5 === 0) d.queue.splice(Math.floor(d.queue.length / 2), 0, 'titan_golem');
    g.float(g.W / 2, 70, d.wave % 5 === 0 ? S('Волна ', 'Wave ', 'Dalga ') + d.wave + S(': титан-голем!', ': the titan golem!', ': titan golem!') : S('Волна ', 'Wave ', 'Dalga ') + d.wave, '#ffd23f');
  }
  function offer(g) {
    const d = g.data;
    const pool = UPS.filter(u => d.up[u.id] < u.max);
    const three = [];
    while (three.length < 3 && pool.length) three.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    d.pick = three;
    const box = view.querySelector('.gbox');
    if (!box) return;
    const w = box.clientWidth, fs = Math.max(9, Math.round(w / 52)), small = Math.max(9, Math.round(w / 64));
    ov = el('div', { style: { position: 'absolute', inset: '0', display: 'grid', alignContent: 'center', justifyItems: 'center', gap: Math.round(fs * 0.6) + 'px', padding: '8px', background: 'rgba(11,8,32,.86)', color: '#fff', font: `${fs}px "Press Start 2P", monospace`, textAlign: 'center', zIndex: 3 } },
      el('div', { style: { color: '#ffd23f' } }, S('Выбери улучшение', 'Pick an upgrade', 'Bir geliştirme seç')),
      ...three.map((u, i) => el('button', { type: 'button', style: { display: 'flex', alignItems: 'center', gap: '10px', width: 'min(92%, 560px)', padding: Math.round(fs * 0.45) + 'px 10px', background: '#1d1240', color: '#fff', border: '2px solid #4a3f7a', borderRadius: '6px', font: 'inherit', fontSize: fs + 'px', textAlign: 'left', cursor: 'pointer', touchAction: 'manipulation' }, onclick: e => { e.stopPropagation(); choose(g, i); } },
        el('img', { src: `img/icon/${u.ic}.png`, alt: '', style: { width: fs * 2.4 + 'px', height: fs * 2.4 + 'px', imageRendering: 'pixelated', flex: 'none' } }),
        el('span', { style: { display: 'grid', gap: '4px' } }, el('span', { style: { color: '#aaec54' } }, `${i + 1}. ` + S(...u.n) + (d.up[u.id] ? ` (${d.up[u.id] + 1})` : '')), el('span', { style: { fontSize: small + 'px', color: '#cfc8e0', lineHeight: 1.4 } }, S(...u.d))))));
    box.append(ov);
  }
  function choose(g, i) {
    const d = g.data, u = d.pick && d.pick[i];
    if (!u) return;
    d.up[u.id]++;
    if (u.id === 'repair') g.lives = Math.min(15, g.lives + 3);
    g.sfx('power');
    d.pick = null; closePick();
    nextWave(g);
  }
  function closePick() { if (ov) { ov.remove(); ov = null; } }
}

// ===================================================================== glow bat
// The cave is dark: the bat's own glow is your light, and it fades. Stardust in the gaps feeds it (and the light grows),
// glowing mushrooms mark the edges of every gap. After 15 pillars the gaps start to move. Medals at 10, 20, 30 and 50.
export function flappy(view, meta) {
  const MEDALS = [[10, ['Бронза', 'Bronze', 'Bronz'], '#cd7f32'], [20, ['Серебро', 'Silver', 'Gümüş'], '#d8d8e8'], [30, ['Золото', 'Gold', 'Altın'], '#ffd23f'], [50, ['Лунная медаль', 'Moon medal', 'Ay madalyası'], '#9ad8ff']];
  return game(view, meta, {
    pointer: false, lives: 0, levelEvery: 40,
    help: ['Пробел, клик или касание — взмах. Свет мыши гаснет: лови звёздную пыль в проёмах, чтобы светить дальше. Светящиеся грибы отмечают края проёма.', 'Space, click or tap: flap. The bat\'s light fades: catch the stardust in the gaps to shine farther. Glowing mushrooms mark the edges of a gap.', 'Boşluk, tık ya da dokunuş: kanat çırp. Yarasanın ışığı söner: daha uzağı görmek için boşluklardaki yıldız tozunu yakala. Parlayan mantarlar boşluğun kenarlarını gösterir.'],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, '', ''],
    overExtra: g => { const m = [...MEDALS].reverse().find(m => g.score >= m[0]), n = MEDALS.find(m => g.score < m[0]); return el('div', { style: { color: m ? m[2] : '#cfc8e0' } }, (m ? S('Медаль: ', 'Medal: ', 'Madalya: ') + S(...m[1]) : '') + (n ? (m ? ' · ' : '') + S('до медали «', 'next: ', 'sıradaki: ') + S(...n[1]) + S('» — ', ' at ', ' — ') + n[0] : '')); },
    start(g) { Object.assign(g.data, { y: g.H / 2, vy: 0, cols: [], next: 0.6, glow: 1, dusts: [], medal: 0 }); },
    score: g => g.score,
    update(g, dt) {
      const d = g.data;
      if (g.pressed.jump || g.pressed.up) { d.vy = -210; g.sfx('jump'); for (let i = 0; i < 3; i++) g.parts.push({ x: 74, y: d.y + 4, vx: rand(-40, -10), vy: rand(10, 40), life: 0.3, max: 0.3, color: '#9ad8ff', size: 2, g: 0 }); }
      d.vy += 620 * dt; d.y += d.vy * dt;
      const sp = 110 + 12 * g.level;
      d.glow = Math.max(0.12, d.glow - dt * 0.035);
      d.next -= dt;
      if (d.next <= 0) {
        const gap = clamp(96 - g.level * 6, 72, 96), gy = rand(40, g.H - 50 - gap);
        const move = g.score >= 15 ? rand(0.6, 1.2) * Math.min(28, 8 + g.score) : 0;
        d.cols.push({ x: g.W + 10, gy, gy0: gy, gap, w: 32, move, ph: rand(0, 6) });
        if (Math.random() < 0.75) d.dusts.push({ x: g.W + 26, y: gy + gap / 2, col: d.cols[d.cols.length - 1] });
        d.next = clamp(1.7 - g.level * 0.1, 1.15, 1.7);
      }
      const me = { x: 80, y: d.y - 9, w: 24, h: 18 };
      if (d.y < 0 || d.y > g.H - 16) { g.over(); return; }
      for (const p of d.cols) {
        p.x -= sp * dt;
        if (p.move) { p.ph += dt * 1.6; p.gy = clamp(p.gy0 + Math.sin(p.ph) * p.move, 24, g.H - 30 - p.gap); }
        if (!p.passed && p.x + p.w < 80) {
          p.passed = true; g.score++; g.sfx('coin');
          const m = MEDALS.find(m => m[0] === g.score);
          if (m) { d.medal = g.score; g.float(g.W / 2, 70, S(...m[1]) + '!', m[2]); g.sfx('win'); }
        }
        if (hit(me, { x: p.x, y: 0, w: p.w, h: p.gy }, 0.9) || hit(me, { x: p.x, y: p.gy + p.gap, w: p.w, h: g.H }, 0.9)) { g.shake(5, 0.3); g.burst(80, d.y, 20, '#9ad8ff'); g.over(); return; }
      }
      for (const s of d.dusts) {
        s.x -= sp * dt; if (s.col) s.y = s.col.gy + s.col.gap / 2;
        if (!s.got && Math.hypot(s.x - 82, s.y - d.y) < 16) { s.got = true; d.glow = Math.min(1, d.glow + 0.35); g.sfx('power'); g.burst(s.x, s.y, 10, '#d9b3ff', 50); g.float(s.x, s.y - 8, S('свет!', 'light!', 'ışık!'), '#d9b3ff'); }
      }
      d.cols = d.cols.filter(p => p.x > -40); d.dusts = d.dusts.filter(s => s.x > -20 && !s.got);
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#0b0820', '#1d1240'); stars(c, g.W, g.H, g.t, 80);
      for (const p of d.cols || []) {
        for (let y = Math.floor(p.gy) - 16; y > -16; y -= 16) block(c, 'moonstone_block', 'moon', p.x, y, 16), block(c, 'moonstone_block', 'moon', p.x + 16, y, 16);
        for (let y = Math.floor(p.gy + p.gap); y < g.H; y += 16) block(c, 'moonstone_block', 'moon', p.x, y, 16), block(c, 'moonstone_block', 'moon', p.x + 16, y, 16);
        block(c, 'moon_rock_bricks', 'moon', p.x - 2, p.gy - 8, 36, 8); block(c, 'moon_rock_bricks', 'moon', p.x - 2, p.gy + p.gap, 36, 8);
      }
      for (const s of d.dusts || []) img(c, icon('stardust'), s.x - 8, s.y - 8 + Math.sin(g.t * 5 + s.x) * 2, 16);
      // the darkness, with the bat's light
      if (d.y != null) {
        const R = 70 + 170 * d.glow;
        const gr = c.createRadialGradient(80, d.y, R * 0.35, 80, d.y, R);
        gr.addColorStop(0, 'rgba(4,2,14,0)'); gr.addColorStop(1, 'rgba(4,2,14,.93)');
        c.fillStyle = gr; c.fillRect(0, 0, g.W, g.H);
        // the mushrooms at the gaps shine through the dark
        for (const p of d.cols || []) for (const [y, up] of [[p.gy - 8, true], [p.gy + p.gap + 8, false]]) {
          c.globalAlpha = 0.85; block(c, 'glowshroom_blue', 'moon', p.x + 8, up ? y - 16 : y, 16, 16); c.globalAlpha = 1;
          c.fillStyle = 'rgba(90,170,255,.12)'; c.beginPath(); c.arc(p.x + 16, y, 16, 0, 7); c.fill();
        }
        c.save(); c.translate(80, d.y); c.rotate(clamp(d.vy / 500, -0.5, 0.7)); img(c, face('glow_bat', Math.floor(g.t * 6) % 2 ? 2 : 0), -14, -14, 28); c.restore();
        // the glow meter
        c.fillStyle = '#0009'; c.fillRect(g.W - 92, 24, 80, 6); c.fillStyle = d.glow < 0.3 ? '#ff5470' : '#d9b3ff'; c.fillRect(g.W - 91, 25, 78 * d.glow, 4);
        img(c, icon('stardust'), g.W - 108, 20, 14);
        const m = [...MEDALS].reverse().find(m => g.score >= m[0]);
        if (m) { c.fillStyle = m[2]; c.beginPath(); c.arc(g.W / 2 + 24, 32, 5, 0, 7); c.fill(); }
      }
      text(c, String(g.score), g.W / 2, 40, { size: 16, align: 'center' });
    },
  });
}

// ===================================================================== star serpent
// Eat stardust and grow. Eat again within 3 s and the multiplier grows (up to ×5). A star core: +5 and speed. A comet
// (a meteor fragment) drifts across the field: catch it for +10. The hollow shard lets you pass through your own tail
// for 6 s. Every fifth meal a meteorite falls on the field (its shadow shows where) and stays as a rock. Turns are
// queued, so a quick up-left works.
export function snake(view, meta) {
  const C = 15, CW = 32, CH = 18;
  const at = (p, x, y) => p[0] === x && p[1] === y;
  return game(view, meta, {
    lives: 0, w: CW * C, h: CH * C,
    help: ['Стрелки/WASD, свайпы или кнопки. Звёздная пыль +1, быстро подряд — множитель до ×5. Ядро +5 и скорость, комета +10, полый осколок — 6 с сквозь хвост. Метеориты падают и остаются камнями.', 'Arrows/WASD, swipes or the buttons. Stardust +1; quickly in a row: a multiplier up to ×5. A core: +5 and speed; a comet: +10; the hollow shard: 6 s through your tail. Meteorites fall and stay as rocks.', 'Oklar/WASD, kaydırma ya da düğmeler. Yıldız tozu +1; hızlı art arda: ×5\'e kadar çarpan. Çekirdek: +5 ve hız; kuyruklu yıldız: +10; oyuk parça: 6 sn kuyruğunun içinden. Göktaşları düşer ve kaya olarak kalır.'],
    pad: [[['◀', 'left'], ['▼', 'down']], [['▲', 'up'], ['▶', 'right']]],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score + (g.data.mul > 1 ? '  ×' + g.data.mul : ''), g.data.ghost > 0 ? S('Сквозь хвост ', 'Phasing ', 'Hayalet ') + Math.ceil(g.data.ghost) : '', ''],
    start(g) { Object.assign(g.data, { body: [[8, 9], [7, 9], [6, 9]], dir: [1, 0], q: [], acc: 0, food: null, core: null, shard: null, comet: null, cometT: 12, rocks: [], falls: [], speed: 7, sx: 0, sy: 0, mul: 1, lastEat: -9, meals: 0, ghost: 0 }); place(g); },
    update(g, dt) {
      const d = g.data;
      const want = g.pressed.left ? [-1, 0] : g.pressed.right ? [1, 0] : g.pressed.up ? [0, -1] : g.pressed.down ? [0, 1] : null;
      if (g.ptr.clicked) { d.sx = g.ptr.x; d.sy = g.ptr.y; }
      let sw = null;
      if (g.ptr.released) { const dx = g.ptr.x - d.sx, dy = g.ptr.y - d.sy; if (Math.hypot(dx, dy) > 12) sw = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; }
      for (const w of [want, sw]) if (w && d.q.length < 3) {
        const last = d.q.length ? d.q[d.q.length - 1] : d.dir;
        if (!(w[0] === -last[0] && w[1] === -last[1]) && !(w[0] === last[0] && w[1] === last[1])) d.q.push(w);
      }
      d.ghost = Math.max(0, d.ghost - dt);
      if (g.t - d.lastEat > 3 && d.mul > 1) d.mul = 1;
      // the comet drifts across
      if ((d.cometT -= dt) <= 0 && !d.comet) { const y = irand(2, CH - 3), r = Math.random() < 0.5; d.comet = { x: r ? -1 : CW, y, vx: r ? 3 : -3 }; d.cometT = rand(14, 22); }
      if (d.comet) { d.comet.x += d.comet.vx * dt; if (d.comet.x < -2 || d.comet.x > CW + 1) d.comet = null; }
      // meteorites falling: a shadow, then a rock
      for (const f of d.falls) { f.t -= dt; if (f.t <= 0) { f.done = true; if (!d.body.some(b => at(b, f.x, f.y))) { d.rocks.push([f.x, f.y]); g.burst(f.x * C + 7, f.y * C + 7, 16, '#ff9a3c', 80); g.shake(3, 0.15); g.sfx('boom'); } } }
      d.falls = d.falls.filter(f => !f.done);
      d.acc += dt * d.speed;
      while (d.acc >= 1) {
        d.acc--;
        if (d.q.length) d.dir = d.q.shift();
        const h = [d.body[0][0] + d.dir[0], d.body[0][1] + d.dir[1]];
        const wall = h[0] < 0 || h[1] < 0 || h[0] >= CW || h[1] >= CH;
        const self = d.body.slice(0, -1).some(b => at(b, h[0], h[1]));
        if (wall || d.rocks.some(r => at(r, h[0], h[1])) || (self && d.ghost <= 0)) { g.shake(5, 0.3); g.burst(d.body[0][0] * C + 7, d.body[0][1] * C + 7, 24, '#d9b3ff', 90); g.over(); return; }
        d.body.unshift(h);
        let grow = false;
        if (d.food && at(h, ...d.food)) { eat(g, 1, h); grow = true; place(g); if (Math.random() < 0.2 && !d.core) d.core = free(g); if (Math.random() < 0.1 && !d.shard) d.shard = free(g); }
        else if (d.core && at(h, ...d.core)) { eat(g, 5, h); d.speed = Math.min(16, d.speed + 0.6); d.core = null; g.sfx('power'); for (let i = 0; i < 3; i++) d.body.push([...d.body[d.body.length - 1]]); grow = true; }
        else if (d.shard && at(h, ...d.shard)) { d.ghost = 6; d.shard = null; g.sfx('power'); g.float(h[0] * C, h[1] * C, S('сквозь хвост!', 'phasing!', 'hayalet!'), '#d9b3ff'); }
        if (d.comet && at(h, Math.round(d.comet.x), d.comet.y)) { eat(g, 10, h); d.comet = null; g.sfx('coin'); grow = true; }
        if (!grow) d.body.pop();
      }
    },
    draw(g, c) {
      const d = g.data;
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) block(c, (x + y) % 2 ? 'purple_slate' : 'meteorite_stone', 'stone', x * C, y * C, C);
      c.fillStyle = 'rgba(10,6,30,.55)'; c.fillRect(0, 0, g.W, g.H);
      for (const r of d.rocks || []) block(c, 'meteorite_ore', 'stone', r[0] * C, r[1] * C, C);
      for (const f of d.falls || []) { const k = 1 - f.t / 1.4; c.fillStyle = `rgba(255,80,40,${0.25 + 0.4 * k})`; c.fillRect(f.x * C + 2, f.y * C + 2, C - 4, C - 4); img(c, icon('meteorite'), f.x * C - 2, f.y * C - 2 - (1 - k) * 60, 19); }
      if (d.food) img(c, icon('stardust'), d.food[0] * C - 2, d.food[1] * C - 2, 19);
      if (d.core) img(c, icon('star_core'), d.core[0] * C - 3, d.core[1] * C - 3, 21);
      if (d.shard) img(c, icon('hollow_meteorite_shard'), d.shard[0] * C - 2, d.shard[1] * C - 2, 19);
      if (d.comet) { const x = Math.round(d.comet.x); c.fillStyle = 'rgba(255,154,60,.3)'; c.fillRect(x * C - d.comet.vx * 4, d.comet.y * C + 5, d.comet.vx * 4, 5); img(c, icon('meteor_fragment'), x * C - 2, d.comet.y * C - 2, 19); }
      c.globalAlpha = d.ghost > 0 ? 0.55 : 1;
      (d.body || []).forEach(([x, y], i) => {
        block(c, i === 0 ? 'star_core_block' : i % 2 ? 'stardust_block' : 'star_quartz_block', 'wastes', x * C, y * C, C);
        if (i === 0) { const [dx, dy] = d.dir; c.fillStyle = '#000'; c.fillRect(x * C + 5 + dx * 3 - dy * 2, y * C + 5 + dy * 3 - dx * 2, 2, 2); c.fillRect(x * C + 8 + dx * 3 + dy * 2, y * C + 5 + dy * 3 + dx * 2, 2, 2); }
      });
      c.globalAlpha = 1;
    },
  });
  function eat(g, n, h) {
    const d = g.data;
    d.mul = g.t - d.lastEat <= 3 ? Math.min(5, d.mul + 1) : 1;
    d.lastEat = g.t;
    g.score += n * d.mul;
    g.sfx('coin');
    if (d.mul > 1 || n > 1) g.float(h[0] * C + 7, h[1] * C, '+' + n * d.mul, d.mul >= 3 ? '#ff7a1c' : '#ffd23f');
    if (++d.meals % 5 === 0) { const f = free(g, 3); if (f) d.falls.push({ x: f[0], y: f[1], t: 1.4 }); }
  }
  function free(g, away = 0) {
    const d = g.data, h = d.body[0];
    for (let i = 0; i < 200; i++) {
      const p = [irand(0, CW - 1), irand(0, CH - 1)];
      if (d.body.some(b => at(b, ...p)) || d.rocks.some(r => at(r, ...p)) || (d.food && at(d.food, ...p))) continue;
      if (away && Math.abs(p[0] - h[0]) + Math.abs(p[1] - h[1]) < 6) continue;
      return p;
    }
    return null;
  }
  function place(g) { g.data.food = free(g) || [0, 0]; }
}

// ===================================================================== invasion
// Rows of the mod's mobs come down; shields of armor plate. A hit streak without a miss raises the multiplier (up to
// ×5). Downed mobs sometimes drop a bonus: a triple shot (ion coil), rapid fire (speed shard), a shield bubble (armor
// plate) or an ion grenade that clears a whole column. A glow bat flies over now and then: shoot it for a big bonus.
// Every third wave is the titan golem himself.
export function invaders(view, meta) {
  const ROW = ['radioactive_creeper', 'radioactive_zombie', 'wastes_stalker', 'frost_skeleton', 'meteor_thrower'];
  const BON = { triple: 'ion_coil', rapid: 'speed_meteorite_shard', bubble: 'armor_plate', grenade: 'ion_grenade' };
  return game(view, meta, {
    lives: 3,
    help: ['← → или веди пальцем/мышью; пробел, клик или касание — огонь (держи — очередь). Без промахов растёт множитель. Сбей светящуюся мышь. Каждая третья волна — титан-голем.', '← → or drag with the finger/mouse; Space, click or touch fires (hold: auto). No misses: the multiplier grows. Shoot the glow bat. Every third wave: the titan golem.', '← → ya da parmak/fare ile sürükle; boşluk, tık ya da dokunuş ateş (basılı tut: seri). Iska yoksa çarpan büyür. Parlak yarasayı vur. Her üçüncü dalga: titan golem.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['●', 'jump']]],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score + (g.data.mul > 1 ? '  ×' + g.data.mul : ''), S('Волна', 'Wave', 'Dalga') + ' ' + (g.data.wave || 1), '♥'.repeat(Math.max(0, g.lives))],
    start(g) { Object.assign(g.data, { x: g.W / 2, shots: [], bombs: [], drops: [], cool: 0, inv: 0, wave: 0, streak: 0, mul: 1, triple: 0, rapid: 0, bubble: 0, bat: null, batT: rand(8, 14), boss: null }); wave(g); },
    update(g, dt) {
      const d = g.data;
      if (g.keys.left) d.x -= 210 * dt; if (g.keys.right) d.x += 210 * dt;
      if (g.ptr.down) d.x += (g.ptr.x - d.x) * Math.min(1, dt * 10);
      d.x = clamp(d.x, 14, g.W - 14);
      d.cool -= dt; d.inv = Math.max(0, d.inv - dt); d.triple = Math.max(0, d.triple - dt); d.rapid = Math.max(0, d.rapid - dt);
      if ((g.keys.jump || g.keys.fire || g.ptr.down) && d.cool <= 0) {
        for (const a of d.triple > 0 ? [-0.22, 0, 0.22] : [0]) d.shots.push({ x: d.x, y: g.H - 34, vx: Math.sin(a) * 330 });
        d.cool = d.rapid > 0 ? 0.13 : 0.3; g.sfx('shoot');
      }
      const alive = d.al.filter(a => !a.dead);
      if (!alive.length && !(d.boss && !d.boss.dead)) { g.add(50 * d.wave); g.float(g.W / 2, g.H / 2 - 20, S('Волна отбита! +', 'Wave cleared! +', 'Dalga bitti! +') + 50 * d.wave, '#aaec54'); wave(g); return; }
      // the rows march
      if (alive.length) {
        let minX = Infinity, maxX = -Infinity, maxY = 0;
        for (const a of alive) { minX = Math.min(minX, a.x); maxX = Math.max(maxX, a.x + 22); maxY = Math.max(maxY, a.y); }
        const sp = (22 + (alive.length < 8 ? (8 - alive.length) * 9 : 0) + (45 - alive.length) * 1.2) * (1 + d.wave * 0.1);
        if ((d.dir > 0 && maxX > g.W - 6) || (d.dir < 0 && minX < 6)) { d.dir *= -1; for (const a of alive) a.y += 8; }
        for (const a of alive) a.x += d.dir * sp * dt;
        if (maxY > g.H - 74) { g.lives = 0; g.float(g.W / 2, g.H / 2, S('Они дошли!', 'They got through!', 'Geçtiler!'), '#ff5470'); g.over(); return; }
        if (Math.random() < dt * Math.min(2.2, 0.4 + d.wave * 0.25 + Math.min(0.3, g.t / 200))) { const a = pick(alive); d.bombs.push({ x: a.x + 11, y: a.y + 20, vx: 0, ic: a.id === 'frost_skeleton' ? 'frost_meteorite_shard' : 'meteor_fragment' }); }
      }
      // the titan golem: walks to and fro, stamps out a fan of fragments
      const B = d.boss;
      if (B && !B.dead) {
        B.t += dt; B.x = g.W / 2 + Math.sin(B.t * 0.7) * (g.W / 2 - 50); B.hurt = Math.max(0, B.hurt - dt);
        if ((B.cool -= dt) <= 0) { B.cool = Math.max(0.9, 2.2 - d.wave * 0.08); for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) d.bombs.push({ x: B.x, y: B.y + 40, vx: Math.sin(a) * 120, ic: 'meteor_fragment' }); g.shake(2, 0.1); g.sfx('boom'); }
      }
      // the glow bat
      if ((d.batT -= dt) <= 0 && !d.bat) { const dir = Math.random() < 0.5 ? 1 : -1; d.bat = { x: dir > 0 ? -20 : g.W + 20, y: 16, dir }; d.batT = rand(14, 22); }
      if (d.bat) { d.bat.x += d.bat.dir * 70 * dt; if (d.bat.x < -30 || d.bat.x > g.W + 30) d.bat = null; }
      for (const s of d.shots) {
        s.y -= 330 * dt; s.x += s.vx * dt;
        const box = { x: s.x - 1, y: s.y, w: 3, h: 8 };
        for (const a of alive) if (!a.dead && !s.gone && hit(box, { x: a.x, y: a.y, w: 22, h: 22 }, 1)) { a.dead = true; s.gone = true; score(g, a.pts, a.x + 11, a.y); g.burst(a.x + 11, a.y + 11, 14, '#aaec54'); g.sfx('hit'); if (Math.random() < 0.09) d.drops.push({ x: a.x + 11, y: a.y + 11, kind: pick(Object.keys(BON)) }); }
        if (B && !B.dead && !s.gone && hit(box, { x: B.x - 24, y: B.y, w: 48, h: 56 }, 1)) {
          s.gone = true; B.hp--; B.hurt = 0.1; g.sfx('hit'); g.burst(s.x, s.y, 4, '#ffd23f');
          if (B.hp <= 0) { B.dead = true; score(g, 500, B.x, B.y); g.burst(B.x, B.y + 30, 60, '#ffd23f', 160, 1); g.shake(8, 0.6); g.sfx('boom'); d.drops.push({ x: B.x, y: B.y + 30, kind: 'grenade' }); }
        }
        if (d.bat && !s.gone && Math.abs(s.x - d.bat.x) < 14 && Math.abs(s.y - d.bat.y) < 12) { s.gone = true; const pts = pick([100, 150, 200, 300]); score(g, pts, d.bat.x, d.bat.y + 10); g.burst(d.bat.x, d.bat.y, 24, '#9ad8ff'); g.sfx('coin'); d.bat = null; }
        for (const b of d.blocks) if (b.hp > 0 && !s.gone && hit(box, b, 1)) { b.hp--; s.gone = true; }
        if (!s.gone && s.y < -10) { s.gone = true; d.streak = 0; d.mul = 1; }      // a miss
      }
      for (const b of d.bombs) {
        b.y += (115 + 8 * Math.min(10, d.wave)) * dt; b.x += b.vx * dt;
        const box = { x: b.x - 3, y: b.y, w: 6, h: 8 };
        for (const k of d.blocks) if (k.hp > 0 && !b.gone && hit(box, k, 1)) { k.hp--; b.gone = true; }
        if (!b.gone && d.inv <= 0 && hit(box, { x: d.x - 10, y: g.H - 30, w: 20, h: 16 }, 1)) {
          b.gone = true;
          if (d.bubble > 0) { d.bubble--; g.sfx('tick'); g.burst(d.x, g.H - 24, 12, '#9ad8ff'); continue; }
          g.lives--; d.inv = 1.2; d.streak = 0; d.mul = 1; g.sfx('hurt'); g.shake(5, 0.3); g.burst(d.x, g.H - 24, 20, '#ff5470'); if (g.lives <= 0) { g.over(); return; }
        }
      }
      for (const p of d.drops) {
        p.y += 70 * dt;
        if (!p.got && Math.abs(p.x - d.x) < 16 && p.y > g.H - 38 && p.y < g.H - 10) {
          p.got = true; g.sfx('power');
          if (p.kind === 'triple') d.triple = 9; else if (p.kind === 'rapid') d.rapid = 9; else if (p.kind === 'bubble') d.bubble = 3;
          else { for (const a of alive) if (!a.dead && Math.abs(a.x + 11 - d.x) < 30) { a.dead = true; score(g, a.pts, a.x + 11, a.y); g.burst(a.x + 11, a.y + 11, 14, '#9ad8ff'); } g.shake(4, 0.2); g.sfx('boom'); }
          g.float(d.x, g.H - 44, S(...{ triple: ['Тройной выстрел', 'Triple shot', 'Üçlü atış'], rapid: ['Скорострельность', 'Rapid fire', 'Seri atış'], bubble: ['Щит ×3', 'Shield ×3', 'Kalkan ×3'], grenade: ['Ионная граната!', 'Ion grenade!', 'İyon bombası!'] }[p.kind]), '#aaec54');
        }
      }
      d.shots = d.shots.filter(s => !s.gone); d.bombs = d.bombs.filter(b => !b.gone && b.y < g.H); d.drops = d.drops.filter(p => !p.got && p.y < g.H);
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#0b0820', '#1d1240'); stars(c, g.W, g.H, g.t, 90);
      for (let x = 0; x < g.W; x += 16) block(c, 'moon_rock', 'moon', x, g.H - 8, 16, 8);
      for (const a of d.al || []) if (!a.dead) c.drawImage(face(a.id, Math.floor(g.t * 2 + a.x / 40) % 2 ? 0 : 2), Math.round(a.x), Math.round(a.y), 22, 22);
      const B = d.boss;
      if (B && !B.dead) {
        drawMob(c, 'titan_golem', 4, B.x - 32, B.y - 4, 64, false, B.hurt > 0 ? 0.5 : 1);
        c.fillStyle = '#000a'; c.fillRect(g.W / 2 - 80, g.H - 15, 160, 5); c.fillStyle = '#ff5470'; c.fillRect(g.W / 2 - 79, g.H - 14, 158 * B.hp / B.max, 3);
      }
      if (d.bat) img(c, face('glow_bat', Math.floor(g.t * 8) % 2 ? 2 : 0), d.bat.x - 12, d.bat.y - 12, 24);
      for (const b of d.blocks || []) if (b.hp > 0) { c.globalAlpha = 0.45 + b.hp * 0.18; block(c, 'armor_plate', 'plate', b.x, b.y, b.w, b.h); c.globalAlpha = 1; }
      for (const s of d.shots || []) { c.fillStyle = '#9ad8ff'; c.fillRect(Math.round(s.x) - 1, Math.round(s.y), 3, 8); c.fillStyle = '#fff'; c.fillRect(Math.round(s.x), Math.round(s.y), 1, 3); }
      for (const b of d.bombs || []) img(c, icon(b.ic), b.x - 5, b.y - 2, 10);
      for (const p of d.drops || []) { c.fillStyle = 'rgba(170,236,84,.25)'; c.beginPath(); c.arc(p.x, p.y, 9, 0, 7); c.fill(); img(c, icon(BON[p.kind]), p.x - 7, p.y - 7, 14); }
      if (d.x != null && (d.inv <= 0 || Math.floor(g.t * 12) % 2)) {
        img(c, icon('ion_rifle'), d.x - 14, g.H - 40, 28); img(c, playerHead(), d.x - 8, g.H - 22, 16);
        if (d.bubble > 0) { c.strokeStyle = `rgba(154,216,255,${0.4 + 0.15 * d.bubble})`; c.lineWidth = 2; c.beginPath(); c.arc(d.x, g.H - 24, 18, Math.PI, 0); c.stroke(); c.lineWidth = 1; }
      }
    },
  });
  function score(g, pts, x, y) {
    const d = g.data;
    d.streak++; d.mul = Math.min(5, 1 + Math.floor(d.streak / 6));
    g.add(pts * d.mul);
    if (d.mul > 1 || pts >= 100) g.float(x, y, '+' + pts * d.mul, d.mul >= 4 ? '#ff7a1c' : '#ffd23f');
  }
  function wave(g) {
    const d = g.data;
    d.wave++; d.dir = 1; d.bombs = []; d.al = []; d.boss = null;
    if (d.wave % 3 === 0) {
      const hp = 30 + 10 * d.wave;
      d.boss = { x: g.W / 2, y: 18, t: 0, hp, max: hp, cool: 2, hurt: 0 };
      for (let k = 0; k < 6; k++) d.al.push({ id: 'radioactive_zombie', x: 70 + k * 58, y: 92, pts: 20 });
      g.float(g.W / 2, g.H / 2, S('Титан-голем!', 'The titan golem!', 'Titan golem!'), '#ff5470'); g.sfx('power');
    } else {
      const rows = Math.min(5, 3 + Math.floor(d.wave / 2));
      for (let r = 0; r < rows; r++) for (let k = 0; k < 9; k++) d.al.push({ id: ROW[(r + d.wave) % ROW.length], x: 40 + k * 34, y: 26 + r * 26 + Math.min(30, d.wave * 4), pts: (5 - r) * 10 });
      if (d.wave > 1) { g.float(g.W / 2, g.H / 2, S('Волна ', 'Wave ', 'Dalga ') + d.wave); g.sfx('power'); }
    }
    if (d.wave === 1 || d.wave % 3 === 1) {
      d.blocks = [];
      for (let s = 0; s < 4; s++) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) d.blocks.push({ x: 60 + s * 110 + i * 10, y: g.H - 70 + j * 10, w: 10, h: 10, hp: 3 });
    }
  }
}

// ===================================================================== asteroids
// A rocket among the mod's meteorites; the big ones split. Some are special and do their own thing when shot: the
// dynamite one blows up the rocks round it (chains!), the frost one freezes them for 3 s, the storm one sends lightning
// to the two nearest, the speed one gives rapid fire, the healing one a life. Kills close together make a combo (every
// three: +1, up to ×4). Every cleared wave: a bonus.
export function asteroids(view, meta) {
  const SPEC = [['dynamite_throwing_meteorite', 'boom'], ['frost_throwing_meteorite', 'frost'], ['storm_throwing_meteorite', 'storm'], ['speed_throwing_meteorite', 'rapid'], ['healing_throwing_meteorite', 'heal']];
  return game(view, meta, {
    lives: 3,
    help: ['← → поворот, ↑ тяга, пробел — выстрел. На телефоне — кнопки. Особые метеориты: динамитный взрывается, ледяной замораживает соседей, грозовой бьёт молнией, скоростной даёт скорострельность, целебный — жизнь. Быстрые сбития подряд — комбо до ×4.', '← → turn, ↑ thrust, Space fire. Buttons on a phone. Special meteorites: the dynamite one explodes, the frost one freezes its neighbours, the storm one throws lightning, the speed one gives rapid fire, the healing one a life. Quick kills in a row: a combo up to ×4.', '← → dön, ↑ itiş, boşluk ateş. Telefonda düğmeler. Özel göktaşları: dinamitli patlar, buzlu komşularını dondurur, fırtınalı yıldırım atar, hızlı seri atış verir, şifalı can verir. Art arda hızlı vuruşlar: ×4\'e kadar kombo.'],
    pad: [[['⟲', 'left'], ['⟳', 'right']], [['▲', 'up'], ['●', 'jump']]],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score + (g.data.mul > 1 ? '  ×' + g.data.mul : ''), S('Волна', 'Wave', 'Dalga') + ' ' + (g.data.wave || 1), '♥'.repeat(Math.max(0, g.lives))],
    start(g) { Object.assign(g.data, { x: g.W / 2, y: g.H / 2, a: -Math.PI / 2, vx: 0, vy: 0, shots: [], rocks: [], cool: 0, inv: 2, wave: 0, mul: 1, lastKill: -9, rapid: 0, zaps: [], booms: [] }); waveA(g); },
    update(g, dt) {
      const d = g.data;
      if (g.keys.left) d.a -= 4 * dt; if (g.keys.right) d.a += 4 * dt;
      if (g.keys.up) { d.vx += Math.cos(d.a) * 180 * dt; d.vy += Math.sin(d.a) * 180 * dt; if (Math.random() < 0.6) g.parts.push({ x: d.x - Math.cos(d.a) * 10, y: d.y - Math.sin(d.a) * 10, vx: -Math.cos(d.a) * 60 + rand(-20, 20), vy: -Math.sin(d.a) * 60 + rand(-20, 20), life: 0.3, max: 0.3, color: '#ffd23f', size: 2, g: 0 }); }
      const v = Math.hypot(d.vx, d.vy); if (v > 220) { d.vx *= 220 / v; d.vy *= 220 / v; }
      d.vx *= 0.995; d.vy *= 0.995; d.x = (d.x + d.vx * dt + g.W) % g.W; d.y = (d.y + d.vy * dt + g.H) % g.H;
      d.cool -= dt; d.inv -= dt; d.rapid = Math.max(0, d.rapid - dt);
      if (g.t - d.lastKill > 1.2) { d.mul = 1; d.combo = 0; }
      if ((g.keys.jump || g.keys.fire) && d.cool <= 0) {
        for (const o of d.rapid > 0 ? [-0.08, 0.08] : [0]) d.shots.push({ x: d.x, y: d.y, vx: Math.cos(d.a + o) * 300 + d.vx, vy: Math.sin(d.a + o) * 300 + d.vy, t: 0.9 });
        d.cool = d.rapid > 0 ? 0.11 : 0.22; g.sfx('shoot');
      }
      for (const s of d.shots) { s.x = (s.x + s.vx * dt + g.W) % g.W; s.y = (s.y + s.vy * dt + g.H) % g.H; s.t -= dt; }
      const born = [];
      for (const r of d.rocks) {
        r.frozen = Math.max(0, r.frozen - dt);
        const k = r.frozen > 0 ? 0.08 : 1;
        r.x = (r.x + r.vx * dt * k + g.W) % g.W; r.y = (r.y + r.vy * dt * k + g.H) % g.H; r.rot += r.vr * dt * k;
        for (const s of d.shots) if (s.t > 0 && !r.dead && Math.hypot(s.x - r.x, s.y - r.y) < r.r) { s.t = 0; kill(g, r, born); }
        if (!r.dead && d.inv <= 0 && Math.hypot(d.x - r.x, d.y - r.y) < r.r * 0.8 + 6) { g.lives--; d.inv = 2; d.mul = 1; g.sfx('hurt'); g.shake(6, 0.3); g.burst(d.x, d.y, 30, '#aaec54'); d.vx = d.vy = 0; d.x = g.W / 2; d.y = g.H / 2; if (g.lives <= 0) { g.over(); return; } }
      }
      for (const z of d.zaps) z.t -= dt;
      d.zaps = d.zaps.filter(z => z.t > 0);
      for (const b of d.booms) b.t += dt;
      d.booms = d.booms.filter(b => b.t < 0.4);
      d.rocks = d.rocks.filter(r => !r.dead).concat(born); d.shots = d.shots.filter(s => s.t > 0);
      if (!d.rocks.length) { const bonus = 100 * d.wave; g.add(bonus); g.float(g.W / 2, g.H / 2 - 30, S('Волна чиста! +', 'Wave clear! +', 'Dalga temiz! +') + bonus, '#aaec54'); g.sfx('win'); waveA(g); }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#0b0820'; c.fillRect(0, 0, g.W, g.H); stars(c, g.W, g.H, g.t, 100);
      // a moon of the mod's moon rock far behind
      c.save(); c.globalAlpha = 0.45; c.beginPath(); c.arc(g.W - 64, 50, 26, 0, 7); c.clip(); block(c, 'moon_rock', 'moon', g.W - 90, 24, 52); c.fillStyle = 'rgba(11,8,32,.55)'; c.beginPath(); c.arc(g.W - 52, 44, 26, 0, 7); c.fill(); c.restore();
      for (const b of d.booms || []) { c.fillStyle = `rgba(255,${170 - b.t * 300 | 0},50,${0.6 - b.t * 1.4})`; c.beginPath(); c.arc(b.x, b.y, 10 + b.t * 120, 0, 7); c.fill(); }
      for (const r of d.rocks || []) {
        c.save(); c.translate(r.x, r.y); c.rotate(r.rot); img(c, icon(r.ic), -r.r * 1.2, -r.r * 1.2, r.r * 2.4); c.restore();
        if (r.frozen > 0) { c.fillStyle = 'rgba(154,216,255,.35)'; c.beginPath(); c.arc(r.x, r.y, r.r + 2, 0, 7); c.fill(); }
        if (r.sp && Math.floor(g.t * 3) % 2) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(r.x, r.y, r.r + 4, 0, 7); c.stroke(); }
      }
      for (const z of d.zaps || []) { c.strokeStyle = `rgba(190,225,255,${z.t * 3})`; c.lineWidth = 2; c.beginPath(); c.moveTo(z.x0, z.y0); const mx = (z.x0 + z.x1) / 2 + rand(-8, 8), my = (z.y0 + z.y1) / 2 + rand(-8, 8); c.lineTo(mx, my); c.lineTo(z.x1, z.y1); c.stroke(); c.lineWidth = 1; }
      for (const s of d.shots || []) { c.fillStyle = '#9ad8ff'; c.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3); }
      if (d.x != null && (d.inv <= 0 || Math.floor(g.t * 10) % 2)) {
        c.save(); c.translate(d.x, d.y); c.rotate(d.a + Math.PI / 2); img(c, icon('figurine_rocket'), -14, -14, 28); c.restore();
        if (d.rapid > 0) { c.strokeStyle = 'rgba(255,210,63,.5)'; c.beginPath(); c.arc(d.x, d.y, 17, 0, 7); c.stroke(); }
      }
    },
  });
  function kill(g, r, born, chain = 0) {
    const d = g.data;
    if (r.dead) return;
    r.dead = true;
    d.combo = g.t - d.lastKill <= 1.2 ? (d.combo || 0) + 1 : 0; d.mul = Math.min(4, 1 + Math.floor(d.combo / 3)); d.lastKill = g.t;
    const pts = [0, 100, 50, 20][r.size] * d.mul;
    g.add(pts); g.burst(r.x, r.y, 14, '#ff9a3c'); g.sfx('hit');
    if (d.mul > 1 || r.sp) g.float(r.x, r.y - 8, '+' + pts, d.mul >= 3 ? '#ff7a1c' : '#ffd23f');
    if (r.size > 1) for (let i = 0; i < 2; i++) born.push(rock(r.x, r.y, r.size - 1, g.level));
    if (r.sp === 'boom') { d.booms.push({ x: r.x, y: r.y, t: 0 }); g.sfx('boom'); g.shake(5, 0.25); for (const o of d.rocks) if (!o.dead && Math.hypot(o.x - r.x, o.y - r.y) < 60) kill(g, o, born, chain + 1); }
    if (r.sp === 'frost') { for (const o of d.rocks) if (!o.dead && Math.hypot(o.x - r.x, o.y - r.y) < 110) o.frozen = 3; g.float(r.x, r.y - 18, S('заморозка!', 'freeze!', 'dondur!'), '#9ad8ff'); }
    if (r.sp === 'storm') { const near = d.rocks.filter(o => !o.dead).sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y)).slice(0, 2); for (const o of near) { d.zaps.push({ x0: r.x, y0: r.y, x1: o.x, y1: o.y, t: 0.3 }); kill(g, o, born, chain + 1); } g.sfx('boom'); }
    if (r.sp === 'rapid') { d.rapid = 6; g.float(r.x, r.y - 18, S('скорострельность!', 'rapid fire!', 'seri atış!'), '#ffd23f'); g.sfx('power'); }
    if (r.sp === 'heal') { g.lives = Math.min(5, g.lives + 1); g.float(r.x, r.y - 18, '♥', '#ff5470'); g.sfx('power'); }
  }
  function rock(x, y, size, lvl, special) {
    const a = rand(0, 7), v = rand(20, 50) * (1 + (3 - size) * 0.4) * (0.8 + Math.min(lvl, 4) * 0.15);
    const sp = special || (size < 3 && Math.random() < 0.13 ? pick(SPEC) : null);
    return { x, y, size, r: [0, 8, 14, 22][size], vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: 0, vr: rand(-2, 2), frozen: 0, ic: sp ? sp[0] : 'meteorite', sp: sp ? sp[1] : null };
  }
  function waveA(g) {
    const d = g.data; d.wave++;
    for (let i = 0; i < 2 + d.wave; i++) { let x, y; do { x = rand(0, g.W); y = rand(0, g.H); } while (Math.hypot(x - d.x, y - d.y) < 90); d.rocks.push(rock(x, y, 3, g.level, i === 0 && d.wave > 1 ? pick(SPEC.slice(0, 3)) : null)); }
    d.inv = 1.5;
    if (d.wave > 1) g.float(g.W / 2, g.H / 2, S('Волна ', 'Wave ', 'Dalga ') + d.wave, '#ffd23f');
  }
}

// ===================================================================== reactor (breakout)
// The wall is built of the mod's blocks. Hazard blocks blow up and take their neighbours with them (chains!), a reactor
// block takes three hits and always drops a bonus. Bonuses: a wide armor-plate paddle, three balls, a heart, the ion
// beam (the paddle shoots) and the star core (the ball burns straight through). Hits in a row without the paddle make a
// combo: every brick scores 10 × the combo (up to ×8). Every level has its own picture; the ball gets faster.
export function breakout(view, meta) {
  const BR = [['luminite_bricks', 'leaves'], ['meteorite_bricks', 'stone'], ['moon_rock_bricks', 'moon'], ['amber_block', 'amber'], ['acid_tuff', 'goo'],
    ['magnetite', 'plate'], ['ember_rock', 'amber'], ['purple_slate', 'wastes']];
  const COLS = 12, BW = 36, BH = 16, X0 = 24, Y0 = 30;
  const LAYOUT = [
    r => r < 4,                                                  // rows
    (r, k) => r < 6 && Math.abs(k - 5.5) <= 6 - r,                 // a pyramid upside down
    (r, k) => r < 7 && (r + k) % 2 === 0,                          // a chessboard
    (r, k) => r < 7 && Math.abs(k - 5.5) + Math.abs(r - 3) <= 5.5,  // a diamond
    (r, k) => r < 7 && (k % 3 !== 1 || r === 0 || r === 6),         // pillars
    (r, k) => r < 8 && (r === 0 || r === 7 || k === 0 || k === 11 || (r === 3 || r === 4) && k > 3 && k < 8),   // the reactor
  ];
  const DROPS = { wide: 'armor_plate', multi: 'star_core', life: 'healing_meteorite_shard', ion: 'ion_rifle', fire: 'heart_of_fire' };
  return game(view, meta, {
    lives: 3,
    help: ['Веди мышью/пальцем или ← →. Клик, касание или пробел — запустить шар. Опасные блоки взрываются цепочкой; кирпичи подряд без ракетки — комбо.', 'Move with the mouse/finger or ← →. Click, tap or Space launches the ball. Hazard blocks blow up in chains; bricks in a row without the paddle make a combo.', 'Fare/parmak ya da ← →. Tık, dokunuş ya da boşluk topu fırlatır. Tehlike blokları zincirleme patlar; raketsiz art arda tuğlalar kombo yapar.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['●', 'jump']]],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, S('Уровень', 'Level', 'Seviye') + ' ' + (g.data.lvl || 1) + (g.data.combo > 1 ? '  ×' + Math.min(8, g.data.combo) : ''), '♥'.repeat(Math.max(0, g.lives))],
    start(g) { Object.assign(g.data, { px: g.W / 2, balls: [], drops: [], bolts: [], booms: [], lvl: 0, wide: 0, ion: 0, fire: 0, combo: 0, ionCool: 0, speed: 1 }); level(g); serve(g); },
    update(g, dt) {
      const d = g.data;
      if (g.keys.left) d.px -= 320 * dt; if (g.keys.right) d.px += 320 * dt;
      if (g.ptr.x !== d.lastPx) { if (d.lastPx != null) d.px = g.ptr.x; d.lastPx = g.ptr.x; }
      d.wide = Math.max(0, d.wide - dt); d.ion = Math.max(0, d.ion - dt); d.fire = Math.max(0, d.fire - dt);
      d.speed = Math.min(1.45, d.speed + dt * 0.004);
      const pw = d.wide > 0 ? 90 : 56;
      d.px = clamp(d.px, pw / 2, g.W - pw / 2);
      // the ion beam: the paddle shoots by itself
      if (d.ion > 0 && (d.ionCool -= dt) <= 0) { d.ionCool = 0.28; for (const s of [-1, 1]) d.bolts.push({ x: d.px + s * (pw / 2 - 6), y: g.H - 24 }); g.sfx('shoot'); }
      for (const b of d.bolts) { b.y -= 360 * dt; const k = brickAt(d, b.x, b.y); if (k) { b.gone = true; hitBrick(g, k, 1); } if (b.y < 0) b.gone = true; }
      d.bolts = d.bolts.filter(b => !b.gone);
      for (const b of d.balls) {
        if (b.stuck) { b.x = d.px; b.y = g.H - 26; if (g.pressed.jump || g.ptr.clicked) { b.stuck = false; const a = rand(-0.5, 0.5); b.vx = Math.sin(a) * 230; b.vy = -Math.cos(a) * 230; g.sfx('bounce'); } continue; }
        // small steps, so a fast ball never jumps over a brick
        const v = Math.hypot(b.vx, b.vy), n = Math.max(1, Math.ceil(v * d.speed * dt / 4));
        for (let i = 0; i < n && !b.lost; i++) {
          b.x += b.vx * d.speed * dt / n; b.y += b.vy * d.speed * dt / n;
          if (b.x < 4) { b.vx = Math.abs(b.vx); b.x = 4; g.sfx('tick'); }
          if (b.x > g.W - 4) { b.vx = -Math.abs(b.vx); b.x = g.W - 4; g.sfx('tick'); }
          if (b.y < 4) { b.vy = Math.abs(b.vy); b.y = 4; g.sfx('tick'); }
          if (b.vy > 0 && b.y > g.H - 24 && b.y < g.H - 12 && Math.abs(b.x - d.px) < pw / 2 + 4) {
            const k = clamp((b.x - d.px) / (pw / 2), -1, 1), sp = Math.min(330, v * 1.015);
            b.vx = sp * Math.sin(k * 1.05); b.vy = -sp * Math.cos(k * 1.05); b.y = g.H - 24;
            if (d.combo >= 5) g.float(d.px, g.H - 34, S('комбо ×', 'combo ×', 'kombo ×') + Math.min(8, d.combo), '#ffd23f');
            d.combo = 0; g.sfx('bounce');
          }
          const k = brickAt(d, b.x, b.y);
          if (k) {
            if (!(d.fire > 0 && k.kind !== 'steel')) {
              // back out of the brick the way it came in
              const ox = Math.min(b.x - k.x, k.x + BW - 2 - b.x), oy = Math.min(b.y - k.y, k.y + BH - 2 - b.y);
              if (ox < oy) { b.vx = b.x < k.x + BW / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); } else { b.vy = b.y < k.y + BH / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); }
            }
            hitBrick(g, k, d.fire > 0 ? 3 : 1);
          }
          if (b.y > g.H + 10) b.lost = true;
        }
        if (Math.abs(b.vy) < 60) b.vy = Math.sign(b.vy || -1) * 60;          // never a flat endless zig-zag
        if (d.fire > 0 && Math.random() < 0.7) g.parts.push({ x: b.x, y: b.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, max: 0.3, color: pick(['#ff7a1c', '#ffd23f']), size: 2, g: 0 });
      }
      d.balls = d.balls.filter(b => !b.lost);
      if (!d.balls.length) { g.lives--; d.combo = 0; g.sfx('hurt'); g.shake(5, 0.3); if (g.lives <= 0) { g.over(); return; } serve(g); }
      for (const p of d.drops) {
        p.y += 85 * dt;
        if (p.y > g.H - 26 && p.y < g.H - 8 && Math.abs(p.x - d.px) < pw / 2 + 8) {
          p.got = true; g.sfx('power');
          const say = { wide: ['Широкая плита', 'Wide plate', 'Geniş plaka'], multi: ['Три шара', 'Three balls', 'Üç top'], life: ['+1 жизнь', '+1 life', '+1 can'], ion: ['Ионный луч!', 'Ion beam!', 'İyon ışını!'], fire: ['Звёздное ядро: насквозь!', 'Star core: straight through!', 'Yıldız çekirdeği: delip geçer!'] }[p.kind];
          g.float(p.x, g.H - 40, S(...say), '#aaec54');
          if (p.kind === 'wide') d.wide = 14; else if (p.kind === 'life') g.lives = Math.min(6, g.lives + 1); else if (p.kind === 'ion') d.ion = 7; else if (p.kind === 'fire') d.fire = 6;
          else { const b0 = d.balls.find(b => !b.stuck) || d.balls[0]; if (b0) for (let i = 0; i < 2; i++) d.balls.push({ x: b0.x, y: b0.y, vx: rand(-160, 160), vy: -200, stuck: false }); }
        }
      }
      d.drops = d.drops.filter(p => !p.got && p.y < g.H + 10);
      for (const b of d.booms) b.t += dt;
      d.booms = d.booms.filter(b => b.t < 0.4);
      if (d.bricks.every(k => k.hp <= 0 || k.kind === 'steel')) { g.add(100 * d.lvl); g.float(g.W / 2, g.H / 2, S('Уровень пройден! +', 'Level clear! +', 'Seviye tamam! +') + 100 * d.lvl, '#aaec54'); level(g); serve(g); g.sfx('win'); }
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#0b0820', '#231543'); stars(c, g.W, g.H, g.t, 50, 3);
      for (const k of d.bricks || []) {
        if (k.hp <= 0) continue;
        const [name, fb] = k.kind === 'hazard' ? ['hazard_block', 'amber'] : k.kind === 'core' ? ['reactor_block', 'plate'] : k.kind === 'steel' ? ['titanium_block', 'plate'] : BR[k.b];
        block(c, name, fb, k.x, k.y, 17, BH); block(c, name, fb, k.x + 17, k.y, 17, BH);
        if (k.kind === 'core' && Math.floor(g.t * 4) % 2) { c.fillStyle = 'rgba(120,220,255,.25)'; c.fillRect(k.x, k.y, 34, BH); }
        if (k.hp < k.max) { c.strokeStyle = 'rgba(0,0,0,.7)'; c.beginPath(); c.moveTo(k.x + 8, k.y + 2); c.lineTo(k.x + 14, k.y + 9); c.lineTo(k.x + 11, k.y + 14); if (k.hp < k.max - 1) { c.moveTo(k.x + 24, k.y + 3); c.lineTo(k.x + 20, k.y + 10); } c.stroke(); }
      }
      for (const b of d.booms || []) { c.fillStyle = `rgba(255,${180 - b.t * 300 | 0},60,${0.7 - b.t * 1.6})`; c.beginPath(); c.arc(b.x, b.y, 10 + b.t * 70, 0, 7); c.fill(); }
      for (const p of d.drops || []) { c.fillStyle = 'rgba(170,236,84,.25)'; c.beginPath(); c.arc(p.x, p.y, 10, 0, 7); c.fill(); img(c, icon(DROPS[p.kind]), p.x - 8, p.y - 8, 16); }
      c.fillStyle = '#9ad8ff'; for (const b of d.bolts || []) c.fillRect(b.x - 1, b.y - 6, 2, 7);
      const pw = d.wide > 0 ? 90 : 56;
      if (d.px != null) {
        for (let x = -pw / 2; x < pw / 2; x += 8) block(c, 'armor_plate', 'plate', d.px + x, g.H - 20, Math.min(8, pw / 2 - x), 8);
        if (d.ion > 0) for (const s of [-1, 1]) img(c, icon('ion_rifle'), d.px + s * (pw / 2 - 6) - 6, g.H - 30, 12);
      }
      for (const b of d.balls || []) { if (d.fire > 0) { c.fillStyle = 'rgba(255,122,28,.45)'; c.beginPath(); c.arc(b.x, b.y, 8, 0, 7); c.fill(); } img(c, icon('star_core'), b.x - 5, b.y - 5, 10); }
      if (d.balls && d.balls.some(b => b.stuck) && g.state === 'play') text(c, S('Клик — запуск', 'Click to launch', 'Tıkla: fırlat'), g.W / 2, g.H - 40, { size: 7, align: 'center', color: '#cfc8e0' });
    },
  });
  function brickAt(d, x, y) { for (const k of d.bricks) if (k.hp > 0 && x > k.x - 2 && x < k.x + BW && y > k.y - 2 && y < k.y + BH) return k; return null; }
  function hitBrick(g, k, dmg) {
    const d = g.data;
    if (k.kind === 'steel') { g.sfx('tick'); return; }
    k.hp -= dmg; d.combo++;
    const mul = Math.min(8, Math.max(1, d.combo));
    g.sfx('hit');
    if (k.hp > 0) return;
    g.add(10 * mul);
    if (mul >= 3) g.float(k.x + 17, k.y, '+' + 10 * mul, mul >= 6 ? '#ff7a1c' : '#ffd23f');
    g.burst(k.x + 17, k.y + 8, 10, k.kind === 'hazard' ? '#ffb347' : '#ffd23f');
    if (k.kind === 'core' || Math.random() < 0.12) d.drops.push({ x: k.x + 17, y: k.y + 8, kind: k.kind === 'core' ? pick(['ion', 'fire', 'multi', 'wide']) : pick(['wide', 'multi', 'life', 'ion', 'fire', 'multi', 'wide']) });
    if (k.kind === 'hazard') {
      // it blows up: the bricks round it take a hit, and other hazard blocks go off one after another
      d.booms.push({ x: k.x + 17, y: k.y + 8, t: 0 }); g.sfx('boom'); g.shake(4, 0.2);
      setTimeout(() => { if (g.data !== d) return; for (const o of d.bricks) if (o.hp > 0 && o !== k && Math.abs(o.x - k.x) <= BW && Math.abs(o.y - k.y) <= BH + 2) hitBrick(g, o, o.kind === 'hazard' ? 9 : 1); }, 110);
    }
  }
  function serve(g) { g.data.balls = [{ x: g.data.px, y: g.H - 26, vx: 0, vy: 0, stuck: true }]; g.data.combo = 0; }
  function level(g) {
    const d = g.data; d.lvl++;
    d.bricks = []; d.drops = []; d.bolts = [];
    const shape = LAYOUT[(d.lvl - 1) % LAYOUT.length], tough = Math.floor((d.lvl - 1) / LAYOUT.length);
    for (let r = 0; r < 8; r++) for (let k = 0; k < COLS; k++) {
      if (!shape(r, k)) continue;
      let kind = 'brick', hp = 1 + (r < tough ? 1 : 0);
      const roll = Math.random();
      if (roll < 0.09 + 0.01 * d.lvl) kind = 'hazard';
      else if (roll < 0.14 + 0.01 * d.lvl) { kind = 'core'; hp = 3; }
      else if (d.lvl >= 3 && roll < 0.17 + 0.01 * d.lvl && r > 1) kind = 'steel';
      d.bricks.push({ x: X0 + k * BW, y: Y0 + r * (BH + 2), hp, max: hp, kind, b: (r + d.lvl) % BR.length });
    }
    d.speed = 1 + Math.min(0.3, 0.05 * (d.lvl - 1));
    if (d.lvl > 1) g.float(g.W / 2, g.H / 2 + 20, S('Уровень ', 'Level ', 'Seviye ') + d.lvl, '#ffd23f');
  }
}

// ===================================================================== missile defense
// Meteorites fall on the bunkers in waves. Each wave gives a set of interceptors: a click fires one from the antenna,
// its blast takes out everything near, and a meteorite caught in a blast bursts too: chains score ×2, ×3… The dynamite
// ones split in three on the way, the speed ones are fast. A star core drifts over now and then: blow it up and a
// bunker is rebuilt. After each wave: a bonus for every bunker standing and every interceptor left.
export function missile(view, meta) {
  return game(view, meta, {
    lives: 3, levelEvery: 9999,
    help: ['Кликай/касайся по небу — антенна выпускает перехватчик, взрыв сбивает метеориты рядом, а сбитый метеорит взрывается сам: цепочки — очки ×2, ×3… Перехватчиков на волну мало — целься. Взорви звёздное ядро — бункер вернётся.', 'Click/tap the sky: the antenna fires an interceptor; its blast takes out the meteorites near, and a downed meteorite bursts too: chains score ×2, ×3… Few interceptors a wave: aim. Blow up the star core and a bunker comes back.', 'Gökyüzüne tıkla/dokun: anten önleyici fırlatır; patlama yakındaki göktaşlarını vurur, vurulan göktaşı da patlar: zincirler ×2, ×3 puan… Dalga başına az önleyici var: nişan al. Yıldız çekirdeğini patlat, bir sığınak geri gelir.'],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, S('Волна', 'Wave', 'Dalga') + ' ' + (g.data.wave || 1), '⌂'.repeat(g.data.bunkers ? g.data.bunkers.filter(b => b.alive).length : 3)],
    start(g) { Object.assign(g.data, { mets: [], ints: [], blasts: [], wave: 0, bunkers: [70, 150, 330, 410].map(x => ({ x, alive: true })), core: null, coreT: 14, pause: 0 }); nextWave(g); },
    update(g, dt) {
      const d = g.data;
      if (d.pause > 0) { d.pause -= dt; if (d.pause <= 0) nextWave(g); return; }
      if (g.ptr.clicked && g.ptr.y < g.H - 46) {
        if (d.ammo > 0) { d.ammo--; d.ints.push({ x: g.W / 2, y: g.H - 40, tx: g.ptr.x, ty: g.ptr.y, sx: g.W / 2, sy: g.H - 40 }); g.sfx('shoot'); }
        else { g.float(g.W / 2, g.H - 60, S('нет перехватчиков', 'no interceptors', 'önleyici yok'), '#ff5470'); g.sfx('tick'); }
      }
      // the wave's meteorites, one after another
      d.next -= dt;
      if (d.left > 0 && d.next <= 0) {
        d.left--;
        const t = pick(d.bunkers.filter(b => b.alive).concat([{ x: g.W / 2 }]));
        const roll = Math.random(), kind = d.wave >= 2 && roll < 0.18 ? 'split' : d.wave >= 3 && roll < 0.34 ? 'fast' : 'normal';
        d.mets.push(met(rand(10, g.W - 10), -10, t.x + rand(-14, 14), kind, d.wave));
        d.next = rand(0.5, 1.4) * Math.max(0.45, 1 - d.wave * 0.06);
      }
      // the star core
      if ((d.coreT -= dt) <= 0 && !d.core && d.wave >= 2) { const r = Math.random() < 0.5; d.core = { x: r ? -10 : g.W + 10, y: rand(40, 90), vx: r ? 45 : -45 }; d.coreT = rand(18, 26); }
      if (d.core) { d.core.x += d.core.vx * dt; if (d.core.x < -20 || d.core.x > g.W + 20) d.core = null; }
      for (const i of d.ints) { const a = Math.atan2(i.ty - i.y, i.tx - i.x); i.x += Math.cos(a) * 320 * dt; i.y += Math.sin(a) * 320 * dt; if (Math.hypot(i.tx - i.x, i.ty - i.y) < 7) { i.done = true; d.blasts.push({ x: i.tx, y: i.ty, r: 0, t: 0, max: 34, chain: 0, life: 0.8 }); g.sfx('boom'); } }
      d.ints = d.ints.filter(i => !i.done);
      for (const b of d.blasts) b.t += dt, b.r = Math.sin(Math.min(1, b.t / b.life) * Math.PI) * b.max;
      for (const m of d.mets) {
        const a = Math.atan2(m.ty - m.y, m.tx - m.x); m.x += Math.cos(a) * m.sp * dt; m.y += Math.sin(a) * m.sp * dt;
        if (m.kind === 'split' && !m.split && m.y > g.H * 0.38) { m.dead = true; for (let k = -1; k <= 1; k++) { const t = pick(d.bunkers.filter(b => b.alive).concat([{ x: g.W / 2 }])); d.mets.push(met(m.x, m.y, clamp(t.x + k * 30, 10, g.W - 10), 'normal', d.wave, true)); } g.burst(m.x, m.y, 10, '#ffb347'); g.sfx('hit'); continue; }
        for (const b of d.blasts) if (!m.dead && Math.hypot(m.x - b.x, m.y - b.y) < b.r + 4) {
          m.dead = true; const ch = b.chain + 1, pts = 25 * ch;
          g.add(pts); g.burst(m.x, m.y, 10, '#ffd23f');
          if (ch > 1) g.float(m.x, m.y - 8, (ch > 2 ? S('ЦЕПЬ ', 'CHAIN ', 'ZİNCİR ') : '') + '+' + pts, ch >= 3 ? '#ff7a1c' : '#ffd23f');
          d.blasts.push({ x: m.x, y: m.y, r: 0, t: 0, max: 22, chain: ch, life: 0.6 });
        }
        if (!m.dead && m.y >= m.ty - 2) {
          m.dead = true; g.shake(5, 0.3); g.sfx('hurt'); g.burst(m.x, m.y, 20, '#ff5470');
          for (const k of d.bunkers) if (k.alive && Math.abs(k.x - m.x) < 26) { k.alive = false; g.burst(k.x, g.H - 28, 30, '#8b6a40', 100); }
          if (!d.bunkers.some(k => k.alive)) { g.over(); return; }
        }
      }
      if (d.core) for (const b of d.blasts) if (Math.hypot(d.core.x - b.x, d.core.y - b.y) < b.r + 8) {
        const k = d.bunkers.find(k => !k.alive);
        if (k) { k.alive = true; g.float(k.x, g.H - 60, S('бункер восстановлен!', 'bunker rebuilt!', 'sığınak onarıldı!'), '#aaec54'); } else { g.add(150); g.float(d.core.x, d.core.y, '+150', '#aaec54'); }
        g.burst(d.core.x, d.core.y, 30, '#ffd23f', 120); g.sfx('power'); d.core = null; break;
      }
      d.blasts = d.blasts.filter(b => b.t < b.life);
      d.mets = d.mets.filter(m => !m.dead);
      if (d.left <= 0 && !d.mets.length && !d.ints.length) {
        const alive = d.bunkers.filter(k => k.alive).length, bonus = alive * 50 + d.ammo * 10;
        g.add(bonus); g.float(g.W / 2, g.H / 2 - 20, S('Волна отбита! +', 'Wave held! +', 'Dalga savuşturuldu! +') + bonus, '#aaec54'); g.sfx('win');
        d.pause = 2.2;
      }
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#0b0820', '#3a1e5c'); stars(c, g.W, g.H - 40, g.t);
      for (let x = 0; x < g.W; x += 16) { block(c, 'radiant_grass_block_side', 'wastes_grass', x, g.H - 16); }
      for (const k of d.bunkers || []) if (k.alive) { block(c, 'bunker_chest_side', 'plate', k.x - 12, g.H - 40, 24); block(c, 'bunker_chest_top', 'plate', k.x - 12, g.H - 44, 24, 6); } else { c.fillStyle = '#2a1a10'; c.fillRect(k.x - 14, g.H - 20, 28, 5); }
      img(c, icon('antenna_tower'), g.W / 2 - 16, g.H - 50, 32);
      for (const m of d.mets || []) { c.strokeStyle = m.kind === 'fast' ? 'rgba(154,216,255,.4)' : 'rgba(255,154,60,.35)'; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.sx, m.sy); c.stroke(); img(c, icon(m.ic), m.x - 8, m.y - 8, 16); }
      if (d.core) { c.fillStyle = 'rgba(255,210,63,.25)'; c.beginPath(); c.arc(d.core.x, d.core.y, 12, 0, 7); c.fill(); img(c, icon('star_core'), d.core.x - 9, d.core.y - 9, 18); }
      for (const i of d.ints || []) { c.strokeStyle = 'rgba(170,236,84,.35)'; c.beginPath(); c.moveTo(i.sx, i.sy); c.lineTo(i.x, i.y); c.stroke(); c.fillStyle = '#aaec54'; c.fillRect(i.x - 1, i.y - 1, 3, 3); c.strokeStyle = 'rgba(170,236,84,.5)'; c.strokeRect(i.tx - 3, i.ty - 3, 6, 6); }
      for (const b of d.blasts || []) { const k = b.t / b.life; c.fillStyle = b.chain ? `rgba(255,${200 - b.chain * 30},80,${0.55 - k * 0.5})` : `rgba(200,255,140,${0.5 - k * 0.45})`; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); }
      // the interceptors left
      img(c, icon('antenna'), 4, g.H - 62, 12);
      for (let i = 0; i < (d.ammo || 0); i++) { c.fillStyle = '#aaec54'; c.fillRect(6 + (i % 10) * 4, g.H - 46 + Math.floor(i / 10) * 7, 2, 5); }
      if (d.pause > 0) text(c, S('Волна ', 'Wave ', 'Dalga ') + (d.wave + 1), g.W / 2, g.H / 2 + 10, { size: 10, align: 'center', color: '#ffd23f' });
    },
  });
  function met(x, y, tx, kind, wave, child) {
    const sp = rand(24, 38) * (0.85 + Math.min(wave, 12) * 0.09) * (kind === 'fast' ? 1.8 : 1) * (child ? 1.1 : 1);
    return { x, y, sx: x, sy: y, tx, ty: 250, sp, kind, ic: kind === 'split' ? 'dynamite_throwing_meteorite' : kind === 'fast' ? 'speed_throwing_meteorite' : 'meteorite' };
  }
  function nextWave(g) {
    const d = g.data;
    d.wave++; d.left = 7 + d.wave * 3; d.ammo = 10 + d.wave * 2; d.next = 0.8;
    if (d.wave > 1) g.sfx('power');
  }
}

// ===================================================================== the boomerang hammer
// The throw of the old game (before 16.12), which the owner liked, now on the mod's pictures: the aim follows the
// pointer and draws the dashed path of the next bounces, a click throws at once (on a touch screen: touch, drag to aim,
// let go), the hammer flies level at an even pace and bounces off the dirt like a ball, with the mod's numbers
// (ThrownHammer.java): every bounce +1 power, a blow of 8 + 4 per power, from the third bounce a ring of flame, it
// sticks in the mob it hits for a moment, it comes back after 6 + 2·level bounces or 40 blocks without one, and G
// (or the right button) calls it back. The old game ran at ×2 with full food: 10 blocks a second, so it does here.
// New: you walk, and the mod's mobs hunt you by the shortest way round the walls (a distance map of the grid, made
// again whenever you step into another cell or a wall breaks); a brute smashes the dirt in its way; they spread out
// round you and never push into a wall for long. The first four rooms are the old game's; after every room you pick
// an upgrade, every fifth room has a boss.
const H_OLD = [
  ['##############################', '#............................#', '#............................#', '#............................#',
    '#............................#', '#............................#', '#............................#', '#............................#',
    '#..P....................Z....#', '#............................#', '#............................#', '#............................#',
    '#............................#', '#............................#', '#............................#', '#............................#',
    '##############################'],
  ['##############################', '#............................#', '#............................#', '#............................#',
    '#.............#..............#', '#.............#..............#', '#.............#..............#', '#.............#..............#',
    '#..P..........#.......Z......#', '#.............#..............#', '#.............#..............#', '#.............#..............#',
    '#.............#..............#', '#............................#', '#............................#', '#............................#',
    '##############################'],
  ['##############################', '#............................#', '#............................#', '#.................#####......#',
    '#.................#...#......#', '#.................#.Z.#......#', '#.................#...#......#', '#..........................Z.#',
    '#..P.........................#', '#............................#', '#.........####...............#', '#.........#..#...............#',
    '#.........#Z.#...............#', '#.........#..#...............#', '#............................#', '#............................#',
    '##############################'],
  ['##############################', '#............................#', '#....Z..........#............#', '#...............#.....Z......#',
    '#.....###.......#............#', '#.....#.........#............#', '#.....#.........#####........#', '#............................#',
    '#..P.....#############.......#', '#............................#', '#.............#..............#', '#....Z........#......Z.......#',
    '#.............#..............#', '#.....####....#..........Z...#', '#.............#..............#', '#............................#',
    '##############################'],
];
const H_OLD_MOBS = [['radioactive_zombie'], ['radioactive_zombie', 'radioactive_rat'], ['radioactive_zombie', 'radioactive_rat', 'radioactive_zombie'],
  ['radioactive_zombie', 'meteor_thrower', 'radioactive_rat', 'wastes_stalker', 'radioactive_zombie', 'radioactive_zombie']];

export function hammer(view, meta) {
  const T = 16, CW = 30, CH = 18, N = CW * CH;
  const PACE = 10 * T, BACK = 12.5 * T, RECALL = 28 * T, CATCH = 1.7 * T, FREE = 40 * T, STICK = 0.6, WALK = 92;
  const PB = 5, MB = 6;                         // half sizes of your box and of a mob's box against the walls
  const KIND = {
    radioactive_zombie: { hp: 20, sp: 24, s: 36, hb: [0.15, 0.86], pts: 10 },
    radioactive_rat: { hp: 8, sp: 44, s: 28, hb: [0.44, 0.36], pts: 8 },
    wastes_stalker: { hp: 30, sp: 31, s: 38, hb: [0.16, 0.9], pts: 15 },
    irradiated_brute: { hp: 60, sp: 17, s: 46, hb: [0.15, 0.9], pts: 30, smash: 1 },
    meteor_thrower: { hp: 24, sp: 24, s: 38, hb: [0.16, 0.9], pts: 15, shot: 'meteor_fragment' },
    frost_skeleton: { hp: 20, sp: 26, s: 38, hb: [0.14, 0.9], pts: 15, shot: 'frost_meteorite_shard', slow: 1 },
    titan_golem: { hp: 200, sp: 15, s: 60, hb: [0.2, 0.9], pts: 200, smash: 1, hit: 2, boss: 1 },
  };
  const UPS = [
    { id: 'lvl', icon: 'meteor_hammer', max: 4, n: ['Метание +1', 'Throwing +1', 'Fırlatma +1'], d: ['+2 отскока до возврата, удар +15 %', '+2 bounces before it comes back, +15 % blow', 'dönmeden önce +2 sekme, darbe +15 %'] },
    { id: 'ring', icon: 'heart_of_fire', max: 2, n: ['Кольцо огня', 'Ring of fire', 'Ateş halkası'], d: ['кольцо огня на отскок раньше и шире', 'the ring of flame a bounce sooner and wider', 'ateş halkası bir sekme önce ve daha geniş'] },
    { id: 'heart', icon: 'healing_meteorite_shard', max: 9, n: ['Целебный осколок', 'Healing shard', 'Şifa parçası'], d: ['+1 сердце (до 6)', '+1 heart (up to 6)', '+1 kalp (6\'ya kadar)'] },
    { id: 'pace', icon: 'speed_meteorite_shard', max: 3, n: ['Быстрый молот', 'Swift hammer', 'Hızlı çekiç'], d: ['молот летит на 15 % быстрее', 'the hammer flies 15 % faster', 'çekiç %15 daha hızlı uçar'] },
    { id: 'pierce', icon: 'titan_arrow', max: 2, n: ['Пробой', 'Pierce', 'Delme'], d: ['пролетает сквозь моба и летит дальше', 'goes through a mob and flies on', 'yaratığın içinden geçip uçmaya devam eder'] },
    { id: 'magnet', icon: 'magnet', max: 2, n: ['Магнит', 'Magnet', 'Mıknatıs'], d: ['молот возвращается быстрее', 'the hammer comes back faster', 'çekiç daha hızlı döner'] },
    { id: 'boots', icon: 'moon_boots', max: 3, n: ['Лунные ботинки', 'Moon boots', 'Ay botları'], d: ['ходишь на 12 % быстрее', 'you walk 12 % faster', '%12 daha hızlı yürürsün'] },
  ];
  const HEAT = ['#e8e2ff', '#ffe066', '#ffb347', '#ff7a1c', '#ff4a1c', '#ff2a55'];
  const heat = p => HEAT[Math.min(HEAT.length - 1, p)];
  let G = null, cv = null, ov = null;
  const D8 = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
  const HC = new Float32Array(N * 8 + 8), HI = new Int32Array(N * 8 + 8);
  const cx = i => (i % CW + 0.5) * T, cy = i => (((i / CW) | 0) + 0.5) * T;
  const pace = d => PACE * (1 + 0.15 * d.up.pace);
  const maxB = d => 6 + 2 * (1 + d.up.lvl);
  const ringAt = d => 3 - d.up.ring;

  const stop = game(view, meta, {
    lives: 3, w: CW * T, h: CH * T, levelEvery: 9999,
    keys: { KeyG: 'g' },
    overExtra: g => el('div', { style: { color: '#cfc8e0' } }, S('Комната ', 'Room ', 'Oda ') + g.data.room + ' · ' + S('побеждено ', 'defeated ', 'yenilen ') + g.data.kills + ' · ' + S('бросков ', 'throws ', 'atış ') + g.data.throws + (g.data.bestPow > 1 ? ' · ' + S('лучший рикошет ×', 'best bank shot ×', 'en iyi sekme ×') + (1 + g.data.bestPow) : '')),
    help: ['Целься мышью: пунктир показывает путь и отскоки. Клик — бросок сразу. На телефоне: коснись, веди пальцем и отпусти. Ходи WASD/стрелками (или кнопками). G, пробел или правая кнопка — позвать молот. Каждый отскок от земли: удар +4, с третьего — кольцо огня.',
      'Aim with the mouse: the dashes show the path and the bounces. A click throws at once. On a phone: touch, drag and let go. Walk with WASD/arrows (or the buttons). G, Space or the right button calls the hammer back. Every bounce off the dirt: +4 to the blow, from the third a ring of flame.',
      'Fareyle nişan al: kesik çizgi yolu ve sekmeleri gösterir. Tık: hemen fırlat. Telefonda: dokun, sürükle, bırak. WASD/oklarla (ya da düğmelerle) yürü. G, boşluk ya da sağ tuş çekici çağırır. Topraktan her sekme: darbe +4, üçüncüden itibaren ateş halkası.'],
    pad: [[['◀', 'left'], ['▲', 'up'], ['▼', 'down'], ['▶', 'right']], [['↩', 'g']]],
    hud: g => [S('Очки', 'Score', 'Puan') + ' ' + Math.floor(g.score), S('Комната', 'Room', 'Oda') + ' ' + (g.data.room || 1) + (g.data.boss && !g.data.boss.dead ? ' · ' + S('БОСС', 'BOSS', 'PATRON') : ''), '♥'.repeat(Math.max(0, g.lives))],
    start(g) {
      G = g; bind(g);
      Object.assign(g.data, { room: 0, up: { lvl: 0, ring: 0, heart: 0, pace: 0, pierce: 0, magnet: 0, boots: 0 }, throws: 0, kills: 0, best: 0, walk: 0, face: 1 });
      closePick();
      room(g);
      if (window.__ccbot) window.__ccbot.hammer = { g, room: n => { g.data.room = n - 1; room(g); }, trace: (x, y) => trace(g.data, x, y), solid: (x, y) => solid(g.data, x, y), KIND };   // the test bots' handle
    },
    stop() { closePick(); },
    onKey(g, e) {
      const d = g.data;
      if (d.pick && /^Digit[1-3]$/.test(e.code)) { choose(g, +e.code.slice(5) - 1); return true; }
      return false;
    },
    update(g, dt) {
      const d = g.data;
      if (d.pick) return;                                   // choosing an upgrade: the room waits
      if (d.clear) { d.clearT -= dt; if (d.clearT <= 0) offer(g); return; }
      d.banner = Math.max(0, d.banner - dt);
      d.inv = Math.max(0, d.inv - dt); d.slow = Math.max(0, d.slow - dt); d.flash = Math.max(0, d.flash - dt);
      // walking, with a helping hand round corners
      const mx = (g.keys.right ? 1 : 0) - (g.keys.left ? 1 : 0), my = (g.keys.down ? 1 : 0) - (g.keys.up ? 1 : 0);
      if (mx || my) {
        const L = Math.hypot(mx, my), v = WALK * (1 + 0.12 * d.up.boots) * (d.slow > 0 ? 0.55 : 1) * dt;
        slide(d, { x: d.px, y: d.py, set(x, y) { d.px = x; d.py = y; } }, mx / L * v, my / L * v, PB, true);
        d.walk += dt * 9; if (mx) d.face = mx;
      }
      const pc = cellAt(d.px, d.py);
      if (pc !== d.pcell) { d.pcell = pc; d.dirty = true; }
      d.planT += dt;
      if (d.dirty || d.planT > 0.5) plan(d);
      if (g.pressed.g || g.pressed.jump) recall(g);
      fly(g, dt);
      mobs(g, dt);
      shots(g, dt);
      for (const r of d.rings) r.t += dt;
      d.rings = d.rings.filter(r => r.t < 0.45);
      if (g.state === 'play' && !d.clear && d.mobs.every(m => m.dead)) roomClear(g);
    },
    draw(g, c) {
      const d = g.data;
      if (!d.map) return;
      if (d.mapDirty || !d.bg) paintMap(d);
      c.drawImage(d.bg, 0, 0);
      // cracks on the block a brute is smashing
      for (const m of d.mobs) if (!m.dead && m.pound > 0 && m.target != null) {
        const x = (m.target % CW) * T, y = ((m.target / CW) | 0) * T, k = Math.min(1, m.pound / 1.1);
        c.strokeStyle = 'rgba(20,10,0,.85)'; c.lineWidth = 1; c.beginPath();
        c.moveTo(x + 8, y + 8); c.lineTo(x + 8 - 6 * k, y + 2); c.moveTo(x + 8, y + 8); c.lineTo(x + 14, y + 8 + 5 * k); c.moveTo(x + 8, y + 8); c.lineTo(x + 3, y + 8 + 7 * k); c.stroke();
      }
      // everyone, from the back to the front
      const all = d.mobs.filter(m => !m.dead).map(m => ({ y: m.y, m }));
      all.push({ y: d.py, me: true });
      all.sort((a, b) => a.y - b.y);
      for (const o of all) o.me ? drawMe(g, c) : drawMobH(g, c, o.m);
      for (const s of d.shots) img(c, icon(s.ic), s.x - 6, s.y - 6, 12);
      for (const r of d.rings) { const k = r.t / 0.45; c.strokeStyle = `rgba(255,${Math.round(120 - 80 * k)},30,${1 - k})`; c.lineWidth = 3; c.beginPath(); c.arc(r.x, r.y, 6 + k * r.r, 0, 7); c.stroke(); c.lineWidth = 1; }
      drawHammer(g, c);
      if (d.boss && !d.boss.dead) {
        const b = d.boss;
        c.fillStyle = '#000a'; c.fillRect(140, CH * T - 12, 200, 6); c.fillStyle = '#ff5470'; c.fillRect(141, CH * T - 11, 198 * Math.max(0, b.hp) / b.max, 4);
        text(c, S('Титан-голем', 'Titan golem', 'Titan golem'), 240, CH * T - 15, { size: 6, align: 'center', color: '#ffd23f' });
      }
      if (d.flash > 0) { c.fillStyle = `rgba(255,60,60,${d.flash})`; c.fillRect(0, 0, CW * T, CH * T); }
      if (d.banner > 0) { text(c, d.bannerText, CW * T / 2, CH * T / 2 - 20, { size: 12, align: 'center', color: '#ffd23f' }); }
    },
  });

  // the pad on a phone: a cross for walking, a big button to call the hammer back
  const pad = view.querySelector('.gpad');
  if (pad && pad.children.length === 2) {
    const [cross, right] = pad.children;
    Object.assign(cross.style, { display: 'grid', gridTemplateColumns: 'repeat(3, 56px)', gridTemplateRows: '46px 46px', gap: '6px' });
    const [bl, bu, bd, br] = cross.children;
    for (const b of cross.children) Object.assign(b.style, { minWidth: '0', width: '56px', height: '46px' });
    Object.assign(bu.style, { gridColumn: '2', gridRow: '1' }); Object.assign(bl.style, { gridColumn: '1', gridRow: '2' });
    Object.assign(bd.style, { gridColumn: '2', gridRow: '2' }); Object.assign(br.style, { gridColumn: '3', gridRow: '2' });
    Object.assign(right.style, { alignItems: 'flex-end' });
    Object.assign(right.children[0].style, { width: '76px', height: '76px', borderRadius: '50%', fontSize: '22px' });
  }
  return () => { closePick(); stop(); };

  // ---------------------------------------------------------------- the grid
  function cellAt(x, y) { return clamp(Math.floor(y / T), 0, CH - 1) * CW + clamp(Math.floor(x / T), 0, CW - 1); }
  function solid(d, x, y) { const cx = Math.floor(x / T), cy = Math.floor(y / T); return cx < 0 || cy < 0 || cx >= CW || cy >= CH || d.map[cy * CW + cx] !== 0; }
  function boxHit(d, x, y, b) { return solid(d, x - b, y - b) || solid(d, x + b - 0.01, y - b) || solid(d, x - b, y + b - 0.01) || solid(d, x + b - 0.01, y + b - 0.01); }
  /** Moves a box by (dx, dy) without entering a wall; with help, a gap a few pixels aside lets you round the corner. */
  function slide(d, o, dx, dy, b, help) {
    let x = o.x, y = o.y;
    if (dx) {
      if (!boxHit(d, x + dx, y, b)) x += dx;
      else if (help && !dy) { const k = nudge(d, x, y, dx, 0, b); if (k) y += Math.sign(k) * Math.min(Math.abs(k), Math.abs(dx)); }
    }
    if (dy) {
      if (!boxHit(d, x, y + dy, b)) y += dy;
      else if (help && !dx) { const k = nudge(d, x, y, 0, dy, b); if (k) x += Math.sign(k) * Math.min(Math.abs(k), Math.abs(dy)); }
    }
    const moved = Math.hypot(x - o.x, y - o.y);
    o.set ? o.set(x, y) : (o.x = x, o.y = y);
    return moved;
  }
  function nudge(d, x, y, dx, dy, b) {     // the smallest side step (up to 7 px) after which the way is free
    for (let k = 1; k <= 7; k++) for (const s of [1, -1]) {
      const ox = dy ? s * k : 0, oy = dx ? s * k : 0;
      if (!boxHit(d, x + ox, y + oy, b) && !boxHit(d, x + ox + dx, y + oy + dy, b)) return s * k;
    }
    return 0;
  }
  /** Is the straight way from (x0, y0) to (x1, y1) free for a box of half size b? */
  function clear(d, x0, y0, x1, y1, b) {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 3);
    for (let i = 1; i <= n; i++) { const t = i / n; if (boxHit(d, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, b)) return false; }
    return true;
  }

  // ---------------------------------------------------------------- the way to you: a distance map from your cell
  /** Dijkstra from cell src over the floor; smash > 0 lets the way go through dirt at that extra cost (a brute's map);
   *  extra[cell] adds a cost of its own (the crowd's map: a cell where a mob already stands and fights costs more). */
  function distMap(map, src, smash, extra) {
    const dist = new Float32Array(N).fill(1e9);
    let n = 0;
    const push = (c, i) => { let k = n++; while (k > 0) { const p = (k - 1) >> 1; if (HC[p] <= c) break; HC[k] = HC[p]; HI[k] = HI[p]; k = p; } HC[k] = c; HI[k] = i; };
    const pop = () => { const top = HI[0], c = HC[--n], i = HI[n]; let k = 0; for (;;) { let m = 2 * k + 1; if (m >= n) break; if (m + 1 < n && HC[m + 1] < HC[m]) m++; if (HC[m] >= c) break; HC[k] = HC[m]; HI[k] = HI[m]; k = m; } HC[k] = c; HI[k] = i; return top; };
    dist[src] = 0; push(0, src);
    while (n) {
      const c0 = HC[0], i = pop();
      if (c0 > dist[i]) continue;
      const x = i % CW, y = (i / CW) | 0;
      for (const [dx, dy, w] of D8) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= CW || ny >= CH) continue;
        const j = ny * CW + nx, v = map[j];
        if (v === 2 || (v === 1 && !smash)) continue;
        if (dx && dy && (map[y * CW + nx] || map[ny * CW + x])) continue;      // no cutting a corner
        const c = c0 + w + (v === 1 ? smash : 0) + (extra ? extra[j] : 0);
        if (c < dist[j]) { dist[j] = c; push(c, j); }
      }
    }
    return dist;
  }
  /** The maps to you, made again when you step into another cell, when a wall changes and twice a second for the crowd. */
  function plan(d) {
    d.dirty = false; d.planT = 0;
    const src = cellAt(d.px, d.py);
    d.field = distMap(d.map, src, 0);
    // the crowd's map: where mobs already stand and fight you costs more, so the others come round from another side
    const crowd = d.crowd || (d.crowd = new Float32Array(N));
    crowd.fill(0);
    for (const m of d.mobs) if (!m.dead && m.attacking) crowd[cellAt(m.x, m.y)] += 30;
    d.fieldC = distMap(d.map, src, 0, crowd);
    d.fieldS = d.mobs.some(m => !m.dead && KIND[m.id].smash) ? distMap(d.map, src, 70) : null;
    d.plans = (d.plans || 0) + 1;
  }
  /** The next cell down the map from cell i. The mob's own side breaks ties, so a crowd takes different ways; with occ
   *  (mobs per cell) a full cell costs a little more, so they flow round one another. -1: no cell is nearer. */
  function nextCell(d, f, i, side, occ) {
    const x = i % CW, y = (i / CW) | 0;
    let best = f[i], bi = -1;
    for (let k = 0; k < 8; k++) {
      const [dx, dy] = D8[side > 0 ? k : 7 - k];
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= CW || ny >= CH) continue;
      const j = ny * CW + nx;
      if (dx && dy && (d.map[y * CW + nx] || d.map[ny * CW + x])) continue;
      const v = f[j] + (occ ? occ[j] * 8 : 0);
      if (v < best - 0.01) { best = v; bi = j; }
    }
    return bi;
  }
  /** Its own place round you: its angle, pushed away from the angles of the others near you, so a crowd surrounds you
   *  instead of queueing on one side. Falls back to you yourself when that place is in a wall. */
  function ringSpot(d, m, L) {
    let a = Math.atan2(m.y - d.py, m.x - d.px);
    if (L < 90) {
      let push = 0;
      for (const o of d.mobs) {
        if (o === m || o.dead || Math.hypot(o.x - d.px, o.y - d.py) > 90) continue;
        let da = Math.atan2(o.y - d.py, o.x - d.px) - a;
        da = ((da + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        if (Math.abs(da) < 0.8) push -= (Math.abs(da) < 1e-3 ? m.side : Math.sign(da)) * (0.8 - Math.abs(da));
      }
      a += clamp(push, -1, 1) * 0.5;
    }
    const sx = d.px + Math.cos(a) * 9, sy = d.py + Math.sin(a) * 9;
    if (!boxHit(d, sx, sy, MB) && clear(d, m.x, m.y, sx, sy, MB)) return [sx, sy];
    return [d.px, d.py];
  }
  /** Who gives way when two mobs bump: the one further from you (the one fighting you never does). */
  function rank(d, m) { return m.attacking ? 0 : d.field[cellAt(m.x, m.y)] + Math.hypot(m.x - d.px, m.y - d.py) * 0.05; }
  // ---------------------------------------------------------------- rooms
  function room(g) {
    const d = g.data;
    d.room++;
    closePick();
    d.boss = null; d.clear = false; d.hm = null; d.shots = []; d.rings = []; d.inv = 1; d.slow = 0; d.flash = 0;
    d.map = new Uint8Array(N);
    const old = H_OLD[d.room - 1];
    const spots = [];
    let sp = null;
    if (old) {
      const rows = [...old.slice(0, 16), '#............................#', old[16]];
      rows.forEach((r, y) => [...r].forEach((ch, x) => {
        const edge = !x || !y || x === CW - 1 || y === CH - 1;
        if (ch === '#') d.map[y * CW + x] = edge ? 2 : 1;
        if (ch === 'P') sp = [x, y];
        if (ch === 'Z') spots.push(y * CW + x);
      }));
    } else {
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (!x || !y || x === CW - 1 || y === CH - 1) d.map[y * CW + x] = 2;
      const bossRoom = d.room % 5 === 0;
      const pieces = bossRoom ? 6 : 6 + Math.min(10, d.room);
      for (let i = 0; i < pieces; i++) {
        if (Math.random() < 0.3) { const x = irand(7, CW - 4), y = irand(2, CH - 4); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) d.map[(y + b) * CW + x + a] = 1; }
        else {
          const hz = Math.random() < 0.55, len = irand(3, hz ? 8 : 6);
          const x = irand(7, CW - 2 - (hz ? len : 1)), y = irand(2, CH - 2 - (hz ? 1 : len));
          for (let k = 0; k < len; k++) d.map[(hz ? y : y + k) * CW + (hz ? x + k : x)] = 1;
        }
      }
      sp = [3, 8];
    }
    for (let y = 6; y <= 11; y++) for (let x = 1; x <= 5; x++) if (d.map[y * CW + x] === 1) d.map[y * CW + x] = 0;
    d.px = cx(sp[1] * CW + sp[0]); d.py = cy(sp[1] * CW + sp[0]); d.pcell = -1;
    // a pocket nobody can reach is filled with dirt
    const reach = distMap(d.map, cellAt(d.px, d.py), 0);
    for (let i = 0; i < N; i++) if (!d.map[i] && reach[i] >= 1e9) d.map[i] = 1;
    // the mobs
    const list = old ? H_OLD_MOBS[d.room - 1].slice() : roster(d.room);
    d.mobs = [];
    const far = [];
    for (let i = 0; i < N; i++) if (!d.map[i] && reach[i] >= 150 && reach[i] < 1e9) far.push(i);
    list.forEach((id, n) => {
      let at = spots[n];
      if (at == null) { for (let tries = 0; tries < 60; tries++) { at = pick(far); if (!d.mobs.some(m => Math.hypot(m.x - cx(at), m.y - cy(at)) < 40)) break; } }
      d.mobs.push(mob(id, cx(at), cy(at), n, d.room));
    });
    d.boss = d.mobs.find(m => KIND[m.id].boss) || null;
    d.mapDirty = true; d.dirty = true;
    d.bannerText = d.boss ? S('Босс: титан-голем!', 'Boss: the titan golem!', 'Patron: titan golem!') : S('Комната ', 'Room ', 'Oda ') + d.room;
    d.banner = d.room > 1 || d.boss ? 1.4 : 0;
    plan(d);
  }
  function roster(n) {
    if (n % 5 === 0) return ['titan_golem', 'radioactive_zombie', 'radioactive_zombie'].concat(n >= 10 ? ['meteor_thrower'] : []);
    const pool = ['radioactive_zombie', 'radioactive_rat', 'wastes_stalker', 'meteor_thrower', 'irradiated_brute', 'frost_skeleton'];
    const open = pool.slice(0, Math.min(pool.length, n - 2));
    const count = Math.min(11, 3 + Math.floor(n * 0.75));
    const out = ['radioactive_zombie'];
    while (out.length < count) out.push(pick(open));
    return out;
  }
  function mob(id, x, y, n, rn) {
    const k = KIND[id];
    const boost = 1 + Math.min(0.5, 0.035 * (rn - 1));
    const hp = k.boss ? k.hp + 80 * (Math.floor(rn / 5) - 1) : Math.round(k.hp * (1 + Math.min(1, 0.06 * Math.max(0, rn - 4))));
    return { id, x, y, hp, max: hp, sp: k.sp * boost, f: rand(0, 4), side: n % 2 ? 1 : -1, burn: 0, burnAcc: 0, cool: rand(0.5, 1.5), wind: 0, hurtT: 0,
      kx: 0, ky: 0, pound: 0, target: null, attacking: false, vx: 0, summon: 6, ghost: 0, wT: rand(0, 1.2), wC: cellAt(x, y), wE: 1e9, sawAtt: false, jams: 0 };
  }
  function roomClear(g) {
    const d = g.data;
    d.clear = true;
    const bonus = 25 * d.room;
    g.add(bonus);
    g.float(CW * T / 2, CH * T / 2 + 10, S('Комната пройдена! +', 'Room cleared! +', 'Oda temizlendi! +') + bonus, '#aaec54');
    g.sfx('win');
    d.hm = null; d.shots = []; d.aim = null; d.clearT = 0.9;
  }

  // ---------------------------------------------------------------- upgrades between rooms
  function offer(g) {
    const d = g.data;
    const pool = UPS.filter(u => d.up[u.id] < u.max && !(u.id === 'heart' && g.lives >= 6));
    const three = [];
    while (three.length < 3 && pool.length) three.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    if (!three.length) { room(g); return; }
    d.pick = three;
    const box = view.querySelector('.gbox');
    if (!box) return;
    const w = box.clientWidth, fs = Math.max(9, Math.round(w / 52)), small = Math.max(9, Math.round(w / 64));
    ov = el('div', { style: { position: 'absolute', inset: '0', display: 'grid', alignContent: 'center', justifyItems: 'center', gap: Math.round(fs * 0.6) + 'px', padding: '8px',
      background: 'rgba(11,8,32,.86)', color: '#fff', font: `${fs}px "Press Start 2P", monospace`, textAlign: 'center', zIndex: 3 } },
      el('div', { style: { color: '#ffd23f' } }, S('Выбери улучшение', 'Pick an upgrade', 'Bir geliştirme seç')),
      ...three.map((u, i) => el('button', { type: 'button', style: { display: 'flex', alignItems: 'center', gap: '10px', width: 'min(92%, 560px)', padding: Math.round(fs * 0.45) + 'px 10px',
        background: '#1d1240', color: '#fff', border: '2px solid #4a3f7a', borderRadius: '6px', font: 'inherit', fontSize: fs + 'px', textAlign: 'left', cursor: 'pointer', touchAction: 'manipulation' },
        onclick: e => { e.stopPropagation(); choose(g, i); } },
        el('img', { src: `img/icon/${u.icon}.png`, alt: '', style: { width: fs * 2.4 + 'px', height: fs * 2.4 + 'px', imageRendering: 'pixelated', flex: 'none' } }),
        el('span', { style: { display: 'grid', gap: '4px' } }, el('span', { style: { color: '#aaec54' } }, `${i + 1}. ` + S(...u.n) + (d.up[u.id] ? ` (${d.up[u.id] + 1})` : '')),
          el('span', { style: { fontSize: small + 'px', color: '#cfc8e0', lineHeight: 1.4 } }, S(...u.d))))));
    box.append(ov);
  }
  function choose(g, i) {
    const d = g.data, u = d.pick && d.pick[i];
    if (!u) return;
    d.up[u.id]++;
    if (u.id === 'heart') g.lives = Math.min(6, g.lives + 1);
    g.sfx('power');
    d.pick = null; closePick();
    room(g);
  }
  function closePick() { if (ov) { ov.remove(); ov = null; } if (G && G.data) G.data.pick = null; }

  // ---------------------------------------------------------------- the throw
  function bind(g) {
    if (cv) return;
    cv = g.c.canvas;
    // the canvas is scaled by CSS (and by the screen's pixel ratio): a point of the page is mapped through the box the
    // picture fills, without its border and padding, to the game's own 480 × 288 (not to the canvas's pixels)
    const cs = getComputedStyle(cv), px = v => parseFloat(v) || 0;
    const at = e => {
      const r = cv.getBoundingClientRect();
      const l = px(cs.borderLeftWidth) + px(cs.paddingLeft), rr = px(cs.borderRightWidth) + px(cs.paddingRight);
      const t = px(cs.borderTopWidth) + px(cs.paddingTop), b = px(cs.borderBottomWidth) + px(cs.paddingBottom);
      return { x: (e.clientX - r.left - l) / (r.width - l - rr) * CW * T, y: (e.clientY - r.top - t) / (r.height - t - b) * CH * T };
    };
    const live = () => G && G.state === 'play' && !G.data.pick;
    cv.addEventListener('pointermove', e => { if (!live()) return; const d = G.data; if (e.pointerType === 'mouse' || d.touching) d.aim = at(e); });
    cv.addEventListener('pointerleave', e => { if (G && e.pointerType === 'mouse') G.data.aim = null; });
    cv.addEventListener('pointerdown', e => {
      if (!live()) return;
      const d = G.data, p = at(e);
      if (e.pointerType === 'mouse') {
        if (e.button === 2) { recall(G); return; }
        if (e.button !== 0) return;
        d.aim = p;
        if (!d.hm) throwAt(G, p.x, p.y); else if (d.hm.back) d.queued = p;
      } else { d.touching = true; d.aim = p; }
    });
    const up = e => {
      if (!G || e.pointerType === 'mouse') return;
      const d = G.data;
      if (d.touching && live() && e.type === 'pointerup') { const p = at(e); if (!d.hm) throwAt(G, p.x, p.y); else if (d.hm.back) d.queued = p; }
      d.touching = false; d.aim = null;
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', e => e.preventDefault());
  }
  function throwAt(g, tx, ty) {
    const d = g.data;
    if (d.hm || d.pick || d.clear) return false;
    const dx = tx - d.px, dy = ty - d.py, L = Math.hypot(dx, dy);
    if (L < 3) return false;
    d.hm = { x: d.px, y: d.py, ux: dx / L, uy: dy / L, acc: 0, power: 0, free: 0, back: false, recall: false, stuck: null, stuckT: 0, spin: Math.atan2(dy, dx), pierce: d.up.pierce, hits: new Set(), x0: d.px, y0: d.py, tx, ty, ux0: dx / L, uy0: dy / L };
    d.throws++; d.queued = null;
    g.sfx('shoot');
    return true;
  }
  function recall(g) {
    const h = g.data.hm;
    if (!h) return;
    h.back = true; h.recall = true; h.stuck = null;
  }
  /** One step of 1 px of a hammer flying level; the aim's dashes use the very same rule. Returns true on a bounce. */
  function step(d, p) {
    const nx = p.x + p.ux, ny = p.y + p.uy;
    let b = false;
    if (solid(d, nx, p.y)) { p.ux = -p.ux; b = true; } else p.x = nx;
    if (solid(d, p.x, ny)) { p.uy = -p.uy; b = true; } else p.y = ny;
    return b;
  }
  function hitBox(m) { const k = KIND[m.id], s = k.s; return { x0: m.x - s * k.hb[0] - 3, x1: m.x + s * k.hb[0] + 3, y0: m.y + MB - s * k.hb[1] - 2, y1: m.y + MB + 2 }; }
  function mobAt(d, x, y, skip) {
    for (const m of d.mobs) {
      if (m.dead || (skip && skip.has(m))) continue;
      const b = hitBox(m);
      if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return m;
    }
    return null;
  }
  /** The way the hammer would fly now: up to three bounces, or the first mob in the way. */
  function trace(d, tx, ty) {
    const dx = tx - d.px, dy = ty - d.py, L = Math.hypot(dx, dy);
    if (L < 3) return null;
    const p = { x: d.px, y: d.py, ux: dx / L, uy: dy / L };
    const pts = [[p.x, p.y, 0]];
    let b = 0, hitM = null;
    for (let s = 0; s < 960 && b < 3; s++) {
      if (step(d, p)) { b++; pts.push([p.x, p.y, b]); }
      if ((hitM = mobAt(d, p.x, p.y))) break;
    }
    pts.push([p.x, p.y, b]);
    return { pts, hit: hitM, power: b };
  }
  function fly(g, dt) {
    const d = g.data, h = d.hm;
    if (!h) return;
    h.spin += dt * (14 + 2 * Math.min(8, h.power)) * (h.back ? 1.5 : 1);
    if (h.stuck) {
      if (h.stuck.dead) { h.stuck = null; h.back = true; }
      else { const b = hitBox(h.stuck); h.x = h.stuck.x; h.y = (b.y0 + b.y1) / 2; if ((h.stuckT += dt) >= STICK) { h.stuck = null; h.back = true; } return; }
    }
    if (h.back) {
      const v = h.recall ? RECALL : Math.max(pace(d) * 1.25, BACK) * (1 + 0.35 * d.up.magnet);
      const dx = d.px - h.x, dy = d.py - h.y, L = Math.hypot(dx, dy);
      if (L < CATCH * (1 + 0.4 * d.up.magnet)) {
        d.hm = null; g.sfx('pickup');
        if (d.queued) { const q = d.aim || d.queued; d.queued = null; throwAt(g, q.x, q.y); }
        return;
      }
      const s = Math.min(L, v * dt); h.x += dx / L * s; h.y += dy / L * s;
      if (Math.random() < 0.5) g.parts.push({ x: h.x, y: h.y, vx: 0, vy: 0, life: 0.2, max: 0.2, color: heat(h.power), size: 2, g: 0 });
      return;
    }
    h.acc += pace(d) * dt;
    while (h.acc >= 1 && !h.back && !h.stuck) {
      h.acc -= 1; h.free++;
      if (step(d, h)) bounce(g, h);
      if (h.back) break;
      const m = mobAt(d, h.x, h.y, h.hits);
      if (m) strike(g, h, m);
      for (const s of d.shots) if (!s.gone && Math.abs(s.x - h.x) < 7 && Math.abs(s.y - h.y) < 7) { s.gone = true; g.add(5); g.float(s.x, s.y - 6, '+5', '#9ad8ff'); g.burst(s.x, s.y, 8, '#ff9a3c', 60, 0.3); }
    }
    if (Math.random() < 0.6) g.parts.push({ x: h.x + rand(-2, 2), y: h.y + rand(-2, 2), vx: 0, vy: 0, life: 0.25, max: 0.25, color: heat(h.power), size: h.power >= 3 ? 3 : 2, g: 0 });
    if (h.free >= FREE) h.back = true;
  }
  function bounce(g, h) {
    const d = g.data;
    h.power++; h.free = 0; h.hits.clear();
    g.burst(h.x, h.y, 5 + h.power * 2, heat(h.power), 50 + 10 * h.power, 0.35);
    if (h.power >= 3) g.shake(1 + Math.min(3, h.power - 2), 0.08);
    note(64 + 3 * Math.min(10, h.power), 0.06, { type: 'square', vol: 0.1 });
    if (h.power >= maxB(d)) h.back = true;
  }
  function strike(g, h, m) {
    const d = g.data;
    const dmg = Math.round((8 + 4 * h.power) * (1 + 0.15 * d.up.lvl));
    m.burn = Math.max(m.burn, 3 + 1.5 * h.power);
    m.kx += h.ux * (70 + 10 * h.power); m.ky += h.uy * (70 + 10 * h.power);
    g.float(m.x, m.y - KIND[m.id].s * 0.9, '−' + dmg, heat(h.power));
    g.sfx('hit'); g.shake(2 + Math.min(4, h.power), 0.12);
    hurtMob(g, m, dmg, h.power);
    if (h.power >= ringAt(d)) ring(g, m, dmg * 0.4, h.power);
    if (h.pierce > 0) { h.pierce--; h.hits.add(m); return; }
    if (!m.dead) { h.stuck = m; h.stuckT = 0; } else h.back = true;
  }
  function ring(g, src, dmg, power) {
    const d = g.data, R = 2.8 * T * (1 + 0.25 * d.up.ring);
    d.rings.push({ x: src.x, y: src.y - 6, r: R, t: 0 });
    g.sfx('boom'); g.shake(4, 0.2);
    for (const o of d.mobs) {
      if (o === src || o.dead) continue;
      const L = Math.hypot(o.x - src.x, o.y - src.y);
      if (L > R) continue;
      o.burn = Math.max(o.burn, 4); o.kx += (o.x - src.x) / (L || 1) * 120; o.ky += (o.y - src.y) / (L || 1) * 120;
      g.float(o.x, o.y - KIND[o.id].s * 0.8, '−' + Math.round(dmg), '#ff7a1c');
      hurtMob(g, o, dmg, power, true);
    }
  }
  function hurtMob(g, m, dmg, power, byRing) {
    const d = g.data;
    m.hp -= dmg; m.hurtT = 0.25;
    if (m.hp > 0 || m.dead) return;
    m.dead = true; d.kills++;
    if (power != null && !byRing) d.bestPow = Math.max(d.bestPow || 0, power);
    const k = KIND[m.id], mul = power == null ? 1 : byRing ? 2 : 1 + power;
    const pts = k.pts * mul;
    g.add(pts);
    g.burst(m.x, m.y - k.s * 0.4, 22, '#aaec54', 90);
    if (mul >= 3) { g.float(m.x, m.y - k.s - 8, (byRing ? S('КОЛЬЦО', 'RING', 'HALKA') : S('РИКОШЕТ', 'BANK SHOT', 'SEKME')) + ' +' + pts, '#ffd23f'); g.sfx('coin'); }
    if (k.boss) { g.shake(8, 0.6); g.burst(m.x, m.y - 20, 60, '#ffd23f', 160, 1); g.sfx('boom'); }
  }

  // ---------------------------------------------------------------- the mobs
  function mobs(g, dt) {
    const d = g.data;
    let changed = false;
    const occ = d.occ || (d.occ = new Uint8Array(N));
    occ.fill(0);
    for (const m of d.mobs) if (!m.dead) occ[cellAt(m.x, m.y)]++;
    for (const m of d.mobs) {
      if (m.dead) continue;
      const k = KIND[m.id];
      m.hurtT = Math.max(0, m.hurtT - dt); m.cool -= dt; m.ghost = Math.max(0, m.ghost - dt);
      if (m.burn > 0) { m.burn -= dt; m.burnAcc += dt; if (m.burnAcc >= 0.5) { m.burnAcc -= 0.5; hurtMob(g, m, 1, null); if (Math.random() < 0.7) g.parts.push({ x: m.x + rand(-4, 4), y: m.y - rand(4, k.s * 0.7), vx: 0, vy: -30, life: 0.4, max: 0.4, color: pick(['#ff7a1c', '#ffd23f']), size: 2, g: -20 }); } }
      if (m.dead) continue;
      // knocked back by a blow
      if (Math.abs(m.kx) + Math.abs(m.ky) > 1) { slide(d, m, m.kx * dt, m.ky * dt, MB); const f = Math.max(0, 1 - dt * 7); m.kx *= f; m.ky *= f; }
      const dx = d.px - m.x, dy = d.py - m.y, L = Math.hypot(dx, dy) || 1;
      const sp = m.sp * dt * (m.hurtT > 0 ? 0.4 : 1);
      m.attacking = false;
      let tx = null, ty = null, speed = sp;
      const reach = (k.boss ? 18 : 13);
      if (k.shot) {
        const los = L < 175 && clear(d, m.x, m.y - 6, d.px, d.py, 2);
        if (los) {
          m.attacking = true;
          if (L < 80) { tx = m.x - dx / L * 20; ty = m.y - dy / L * 20; speed = sp * 0.8; }
          if (m.cool <= 0 && m.wind <= 0) m.wind = 0.45;
          if (m.wind > 0) { m.wind -= dt; if (m.wind <= 0) { m.cool = rand(1.8, 2.6); const v = 105 + 3 * d.room; d.shots.push({ x: m.x, y: m.y - 8, vx: dx / L * v, vy: dy / L * v, ic: k.shot, slow: k.slow }); g.sfx('shoot'); } }
        }
      } else if (L < reach) {
        m.attacking = true;
        if (m.cool <= 0 && m.wind <= 0) m.wind = 0.28;
        if (m.wind > 0) { m.wind -= dt; if (m.wind <= 0) { m.cool = 1.0; if (L < reach + 4) hurtMe(g, m); } }
      }
      if (k.boss) { m.summon -= dt; if (m.summon <= 0 && d.mobs.filter(o => !o.dead).length < 7) { m.summon = 8; for (let i = 0; i < 2; i++) d.mobs.push(mob('radioactive_rat', m.x, m.y, d.mobs.length + i, d.room)); g.float(m.x, m.y - 64, S('Крысы!', 'Rats!', 'Fareler!'), '#ff5470'); } }
      if (!m.attacking || tx != null) {
        if (tx == null) {
          const here = cellAt(m.x, m.y);
          if (L < 160 && clear(d, m.x, m.y, d.px, d.py, MB)) {
            // in plain sight: to its own place in the ring round you
            [tx, ty] = ringSpot(d, m, L);
            m.pound = 0; m.target = null;
          } else {
            // round the walls: down the map (the crowd's map, unless it is jammed and pushing through)
            const f = k.smash && d.fieldS ? d.fieldS : m.ghost > 0 ? d.field : d.fieldC;
            let nx = nextCell(d, f, here, m.side, m.ghost > 0 ? null : occ);
            if (nx < 0) nx = nextCell(d, f, here, m.side, null);
            if (nx >= 0 && d.map[nx] === 1) {
              // a dirt block in a brute's way: smash it
              m.target = nx; m.pound += dt; m.attacking = true;
              if (Math.random() < dt * 6) g.burst(cx(nx) + rand(-6, 6), cy(nx) + rand(-6, 6), 3, '#8b6a40', 40, 0.3);
              if (m.pound >= 1.1) { d.map[nx] = 0; m.pound = 0; m.target = null; changed = true; g.burst(cx(nx), cy(nx), 26, '#8b6a40', 110, 0.6, 3); g.sfx('boom'); g.shake(4, 0.2); }
              nx = -1;
            } else { m.pound = 0; m.target = null; }
            if (nx >= 0) {
              // look a few cells ahead and cut straight to the farthest one in plain sight
              let ti = nx;
              for (let s = 0, i = nx; s < 4; s++) { const j = nextCell(d, f, i, m.side, null); if (j < 0 || d.map[j]) break; if (!clear(d, m.x, m.y, cx(j), cy(j), MB)) break; ti = i = j; }
              tx = cx(ti); ty = cy(ti);
            } else if (m.pound <= 0) { tx = cx(here); ty = cy(here); }
          }
        }
        if (tx != null) {
          const ex = tx - m.x, ey = ty - m.y, el2 = Math.hypot(ex, ey);
          if (el2 > 0.5) {
            const s = Math.min(el2, speed);
            const got = slide(d, m, ex / el2 * s, ey / el2 * s, MB, true);
            m.vx = ex; m.f += got * 0.35;
          }
        }
      } else m.f = 4;
      // the watchdog: not a step nearer to you in 1.2 s while not fighting -> it stops minding the crowd for a while and
      // pushes through; jammed three times running -> it hops to the middle of the next cell on its way
      if (m.attacking || m.pound > 0) m.sawAtt = true;
      m.wT += dt;
      if (m.wT >= 1.2) {
        const c = cellAt(m.x, m.y);
        const prog = m.sawAtt || d.field[c] < d.field[m.wC] - 5 || L < m.wE - 6;
        if (prog) m.jams = 0;
        else {
          m.ghost = 1.5; m.side = -m.side; m.jams++; m.stuckCount = (m.stuckCount || 0) + 1;
          if (m.jams >= 3) { const nx = nextCell(d, d.field, c, m.side, null); const to = nx >= 0 && !d.map[nx] ? nx : c; m.x = cx(to); m.y = cy(to); m.jams = 0; m.hops = (m.hops || 0) + 1; }
        }
        m.wT = 0; m.wC = cellAt(m.x, m.y); m.wE = L; m.sawAtt = false;
      }
    }
    // they keep apart; the one further from you gives way, so the one in front is never pushed back out of a gap
    const live = d.mobs.filter(m => !m.dead);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.ghost > 0 || b.ghost > 0) continue;
      let ex = b.x - a.x, ey = b.y - a.y, L = Math.hypot(ex, ey);
      const min = KIND[a.id].boss || KIND[b.id].boss ? 22 : 12;
      if (L >= min) continue;
      if (L < 0.01) { ex = rand(-1, 1); ey = rand(-1, 1); L = Math.hypot(ex, ey) || 1; }
      const ra = rank(d, a), rb = rank(d, b), wa = ra > rb + 3 ? 0.9 : ra < rb - 3 ? 0.1 : 0.5;
      const over = Math.min(min - L, 60 * dt);
      slide(d, a, -ex / L * over * wa, -ey / L * over * wa, MB); slide(d, b, ex / L * over * (1 - wa), ey / L * over * (1 - wa), MB);
    }
    if (changed) { d.mapDirty = true; d.dirty = true; }
  }
  function hurtMe(g, m) {
    const d = g.data;
    if (d.inv > 0) return;
    const k = m ? KIND[m.id] : null;
    g.lives -= k && k.hit ? k.hit : 1;
    d.inv = 1.3; d.flash = 0.35;
    g.sfx('hurt'); g.shake(6, 0.3); g.burst(d.px, d.py - 6, 18, '#ff5470', 90);
    if (m) { const L = Math.hypot(d.px - m.x, d.py - m.y) || 1; for (let i = 0; i < 6; i++) slide(d, { x: d.px, y: d.py, set(x, y) { d.px = x; d.py = y; } }, (d.px - m.x) / L * 3, (d.py - m.y) / L * 3, PB); }
    if (g.lives <= 0) g.over();
  }
  function shots(g, dt) {
    const d = g.data;
    for (const s of d.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (solid(d, s.x, s.y)) { s.gone = true; g.burst(s.x, s.y, 6, '#ff9a3c', 50, 0.3); continue; }
      if (Math.abs(s.x - d.px) < PB + 3 && Math.abs(s.y - d.py) < PB + 6 && d.inv <= 0) { s.gone = true; if (s.slow) d.slow = 2; hurtMe(g, null); }
    }
    d.shots = d.shots.filter(s => !s.gone);
  }

  // ---------------------------------------------------------------- pictures
  function paintMap(d) {
    if (!d.bg) { d.bg = document.createElement('canvas'); d.bg.width = CW * T; d.bg.height = CH * T; }
    const c = d.bg.getContext('2d');
    c.imageSmoothingEnabled = false;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const v = d.map[y * CW + x];
      if (v) block(c, y > 0 && !d.map[(y - 1) * CW + x] ? 'radiant_grass_block_side' : v === 2 ? 'infected_deepslate' : 'infected_dirt', v === 2 ? 'stone' : 'dirt', x * T, y * T, T);
      else { block(c, 'radioactive_rock', 'stone', x * T, y * T, T); c.fillStyle = 'rgba(14,8,34,.55)'; c.fillRect(x * T, y * T, T, T); }
    }
    // a soft shadow under the walls
    c.fillStyle = 'rgba(0,0,0,.25)';
    for (let y = 1; y < CH; y++) for (let x = 0; x < CW; x++) if (!d.map[y * CW + x] && d.map[(y - 1) * CW + x]) c.fillRect(x * T, y * T, T, 4);
    d.mapDirty = false;
    if (!['radiant_grass_block_side', 'infected_dirt', 'infected_deepslate', 'radioactive_rock'].every(n => blk(n) instanceof HTMLImageElement)) setTimeout(() => { d.mapDirty = true; }, 300);
  }
  function drawMobH(g, c, m) {
    const k = KIND[m.id], s = k.s, d = g.data;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(m.x - s * 0.18, m.y + MB - 2, s * 0.36, 3);
    const frame = m.attacking && !m.target && !k.shot ? (m.wind > 0 ? 4 : Math.floor(g.t * 4) % 2 ? 4 : 0) : Math.floor(m.f) % 4;
    const blink = m.hurtT > 0 && Math.floor(g.t * 30) % 2;
    drawMob(c, m.id, frame, m.x - s / 2, m.y + MB - s * 0.97, s, m.attacking ? d.px < m.x : m.vx < 0, blink ? 0.45 : 1);
    if (m.burn > 0 && Math.floor(g.t * 10) % 2) { c.fillStyle = 'rgba(255,120,30,.55)'; c.fillRect(m.x - 3, m.y + MB - s * 0.55, 6, 4); }
    if (m.wind > 0 && k.shot) { c.fillStyle = '#ff5470'; c.fillRect(m.x - 1, m.y + MB - s - 4, 3, 3); }
    if (m.max > 8 && (m.hp < m.max || k.boss)) { const w = k.boss ? 30 : 18; c.fillStyle = '#300'; c.fillRect(m.x - w / 2, m.y + MB - s - 2, w, 3); c.fillStyle = '#ff5470'; c.fillRect(m.x - w / 2, m.y + MB - s - 2, w * Math.max(0, m.hp) / m.max, 3); }
  }
  function drawMe(g, c) {
    const d = g.data;
    if (d.inv > 0 && Math.floor(g.t * 12) % 2) return;
    const x = Math.round(d.px), y = Math.round(d.py), step = Math.floor(d.walk) % 2;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x - 6, y + PB - 1, 12, 3);
    c.fillStyle = '#3d2a78'; c.fillRect(x - 5, y + 1, 4, 6 - step); c.fillRect(x + 1, y + 1, 4, 5 + step);      // legs
    c.fillStyle = '#7a5cc7'; c.fillRect(x - 6, y - 7, 12, 9);                                                  // the suit
    c.fillStyle = '#aaec54'; c.fillRect(x - 6, y - 4, 12, 2);
    img(c, playerHead(), x - 7, y - 20, 14);
    if (d.slow > 0) { c.fillStyle = 'rgba(150,220,255,.45)'; c.fillRect(x - 7, y - 20, 14, 27); }
  }
  function drawHammer(g, c) {
    const d = g.data, h = d.hm;
    if (h) {
      if (h.power) { c.fillStyle = heat(h.power) + '55'; c.beginPath(); c.arc(h.x, h.y, 9 + Math.min(6, h.power), 0, 7); c.fill(); }
      c.save(); c.translate(h.x, h.y); c.rotate(h.spin); img(c, icon('meteor_hammer'), -10, -10, 20); c.restore();
      if (h.power) text(c, '×' + h.power, h.x + 9, h.y - 9, { size: 6, color: heat(h.power) });
      return;
    }
    // in your hand, and the aim: the path it would fly, bounces and all (the old game's dashes)
    const a = d.aim;
    const ang = a ? Math.atan2(a.y - d.py, a.x - d.px) : (d.face > 0 ? -0.6 : Math.PI + 0.6);
    c.save(); c.translate(d.px + Math.cos(ang) * 6, d.py - 4 + Math.sin(ang) * 6); c.rotate(ang + Math.PI / 4); img(c, icon('meteor_hammer'), -7, -7, 14); c.restore();
    if (!a || d.clear) return;
    const tr = trace(d, a.x, a.y);
    if (!tr) return;
    c.lineWidth = 1; c.setLineDash([4, 4]); c.lineDashOffset = -g.t * 12;
    for (let i = 1; i < tr.pts.length; i++) {
      const [x0, y0, b0] = tr.pts[i - 1], [x1, y1] = tr.pts[i];
      c.strokeStyle = b0 ? heat(b0) : 'rgba(255,255,255,.75)';
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
    c.setLineDash([]);
    for (let i = 1; i < tr.pts.length - 1; i++) { const [x, y, b] = tr.pts[i]; c.fillStyle = heat(b); c.fillRect(x - 1.5, y - 1.5, 3, 3); }
    if (tr.hit) {
      const b = hitBox(tr.hit), n = tr.power, col = heat(n);
      c.strokeStyle = col; c.strokeRect(Math.round(b.x0) + 0.5, Math.round(b.y0) + 0.5, Math.round(b.x1 - b.x0), Math.round(b.y1 - b.y0));
      const dmg = Math.round((8 + 4 * n) * (1 + 0.15 * d.up.lvl));
      text(c, '−' + dmg, b.x1 + 3, b.y0 + 6, { size: 6, color: col });
    }
  }
}
