// Arcade games, part 2 (16.12.2026, reworked 17.12.2026): cloud hopper, the Void Tyrant, gravity hook, moon landing, whack a
// zombie, station rhythm, copy the station, typing defense, quick draw, shooting gallery, odd one out. Each one has its own
// twist (power-ups, a boss with phases, a ghost of your best run, multiplier pads, combos, fever, decoys…), draws the mod's
// own icons, mobs and tiles, and plays with keys, mouse or touch.
import { game, S, rand, irand, pick, clamp, text, img, stars } from '../kit.js';
import { icon, sheet, ready, drawMob, tile, playerHead, SPR } from '../sprites.js';
import { found } from '../eggs.js';
import { note } from '../audio.js';
import { data, L, store } from '../core.js';

// test hook: a test bot sets window.__g2 = {} and can then read the running game (does nothing for players)
const DBG = g => { try { if (window.__g2) window.__g2[g.meta.id] = g; } catch (e) { /* fine */ } };
const SKY = (c, W, H, top, bottom) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, bottom); c.fillStyle = gr; c.fillRect(0, 0, W, H); };
const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * clamp(k, 0, 1))).join(',')})`; };
/** Our cosmonaut (the player): the visitor's own head on a white suit with the violet stripe; dir -1/1, squash 0..1. */
function hero(c, x, y, s = 1, dir = 1, squash = 0) {
  const h = 1 - squash * 0.25, w = 1 + squash * 0.2;
  c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(s * w * dir, s * h);
  c.fillStyle = '#c9c6d6'; c.fillRect(-5, -12, 10, 12);
  c.fillStyle = '#f2f0fa'; c.fillRect(-4, -12, 6, 11);
  c.fillStyle = '#7a5cc7'; c.fillRect(-5, -7, 10, 2);
  c.fillStyle = '#aaec54'; c.fillRect(1, -10, 2, 2);
  c.fillStyle = '#8f8aa6'; c.fillRect(-5, 0, 4, 6); c.fillRect(1, 0, 4, 6);
  c.fillStyle = '#3d2a78'; c.fillRect(-5, 5, 4, 2); c.fillRect(1, 5, 4, 2);
  c.fillStyle = '#c9c6d6'; c.fillRect(-7, -11, 2, 7); c.fillRect(5, -11, 2, 7);
  c.drawImage(playerHead(), -7, -26, 14, 14);
  c.restore();
}
/** The opaque part of an icon (some icons, like the rocket, are small in the middle of their 64 px square). */
const TRIM = new Map();
function trim(id) {
  if (TRIM.has(id)) return TRIM.get(id);
  const im = icon(id);
  if (!ready(im)) return null;
  const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (d[(y * W + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  TRIM.set(id, o);
  return o;
}
/** Where a mob really is inside its 96 px sprite frame: [x0, y0, x1, y1] as fractions (for fair hitboxes). */
const BOX = new Map();
function mobBox(id, frame = 4) {
  const key = id + ':' + frame;
  if (BOX.has(key)) return BOX.get(key);
  const im = sheet(id);
  if (!ready(im)) return [0.25, 0.1, 0.75, 1];
  const c = document.createElement('canvas'); c.width = c.height = SPR;
  const x = c.getContext('2d'); x.drawImage(im, frame * SPR, 0, SPR, SPR, 0, 0, SPR, SPR);
  const d = x.getImageData(0, 0, SPR, SPR).data;
  let x0 = SPR, y0 = SPR, x1 = -1, y1 = -1;
  for (let y = 0; y < SPR; y++) for (let i = 0; i < SPR; i++) if (d[(y * SPR + i) * 4 + 3] > 40) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const b = x1 < 0 ? [0.25, 0.1, 0.75, 1] : [x0 / SPR, y0 / SPR, (x1 + 1) / SPR, (y1 + 1) / SPR];
  BOX.set(key, b);
  return b;
}
/** The height of the site's sticky top bar (phones have one; the desktop has a side menu instead). */
function topBar() {
  const h = document.querySelector('body > header, header');
  if (!h) return 0;
  const cs = getComputedStyle(h);
  return (cs.position === 'sticky' || cs.position === 'fixed') && cs.display !== 'none' ? h.getBoundingClientRect().height : 0;
}
const padH = view => { const pad = view.querySelector('.gpad'); return pad && getComputedStyle(pad).display !== 'none' ? pad.getBoundingClientRect().height + 20 : 0; };
/** The game box on screen when the game starts (a phone may have the canvas half below the fold or under the top bar). */
function onScreen(view) {
  fitTitle(view);
  const b = view.querySelector('.gbox');
  if (!b) return;
  const r = b.getBoundingClientRect(), ph = padH(view), hh = topBar();
  if (r.top >= hh && r.bottom + ph <= innerHeight) return;
  const want = hh + Math.max(4, (innerHeight - hh - r.height - ph) / 2);
  scrollBy({ top: r.top - want, behavior: 'smooth' });
}
/** A long game name in the page title must not stick out of a phone's screen (it would scroll the page sideways). */
function fitTitle(view) {
  const h = view.querySelector('h1');
  if (!h) return;
  requestAnimationFrame(() => { for (let i = 0; i < 4 && h.scrollWidth > h.clientWidth + 1; i++) h.style.fontSize = parseFloat(getComputedStyle(h).fontSize) * 0.88 + 'px'; });
}
/** A tall game (portrait canvas): the box fits the window's height under the top bar, with the touch pad, centred. */
function fitTall(view, W, H) {
  const b = view.querySelector('.gbox');
  if (!b) return;
  const avail = Math.max(240, innerHeight - topBar() - padH(view) - 16);
  Object.assign(b.style, { maxWidth: Math.min(960, Math.floor(avail * W / H)) + 'px', marginInline: 'auto' });
}
/** The goal of the game's achievement, met in the middle of a run: the achievement comes now, with a little fanfare. */
function goalWatch(def) {
  const up = def.update;
  def.update = (g, dt) => {
    up(g, dt);
    if (g.state !== 'play') return;
    const d = g.data, goal = g.meta.goal;
    if (d.best0 == null) d.best0 = g.best() || 0;
    // passing your own record (clouds, hook and simon say it their own way)
    if (!d.recMet && d.best0 > 0 && g.score > d.best0 && !['clouds', 'hook', 'simon'].includes(g.meta.id)) { d.recMet = true; g.float(g.W / 2, g.H / 2 - 12, S('Новый рекорд!', 'New record!', 'Yeni rekor!'), '#ffd23f'); g.sfx('power'); }
    if (goal == null || g.meta.lower || d.goalMet || g.score < goal) return;
    d.goalMet = true;
    g.goalCheck(g.score);
    g.float(g.W / 2, g.H / 2 - 30, S('Цель выполнена!', 'Goal reached!', 'Hedef tamam!'), '#aaec54');
    g.sfx('achievement');
  };
  return def;
}
/** A per-game memory of this visitor (best runs, ghosts, best reaction…). */
const mem = (id, v) => { const all = store.get('g2mem', {}); if (v === undefined) return all[id] || {}; all[id] = v; store.set('g2mem', all); return v; };
/** Draws a 16 px tile pattern over a rectangle (cached: one drawImage per frame, not hundreds). */
const TILED = new Map();
function tiles(c, kind, x, y, w, h, size = 16, seed = 1) {
  const key = kind + ':' + w + 'x' + h + ':' + size + ':' + seed;
  let cv = TILED.get(key);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const k = cv.getContext('2d');
    for (let j = 0; j < h; j += size) for (let i = 0; i < w; i += size) k.drawImage(tile(kind, size, seed + ((i / size + j / size) % 3)), i, j);
    TILED.set(key, cv);
  }
  c.drawImage(cv, x, y);
}
/** A small pixel arrow (the pixel font has no arrows): dir 'down' | 'up' | 'left' | 'right', centred at x, y. */
function arrow(c, x, y, dir, color, s = 1) {
  c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate({ down: 0, left: Math.PI / 2, up: Math.PI, right: -Math.PI / 2 }[dir] || 0); c.scale(s, s);
  c.fillStyle = color; c.fillRect(-1, -4, 2, 6); c.fillRect(-4, 0, 8, 1); c.fillRect(-3, 1, 6, 1); c.fillRect(-2, 2, 4, 1); c.fillRect(-1, 3, 2, 1);
  c.restore();
}
/** A picture painted once and reused every frame (backgrounds). */
const PAINTED = new Map();
function painted(key, w, h, paint) {
  let cv = PAINTED.get(key);
  if (!cv) { cv = document.createElement('canvas'); cv.width = w; cv.height = h; const k = cv.getContext('2d'); k.imageSmoothingEnabled = false; paint(k); PAINTED.set(key, cv); }
  return cv;
}

// ===================================================================== cloud hopper
export function clouds(view, meta) {
  fitTitle(view);
  const JUMP = -390, GRAV = 760, MAXGAP = 82; // a jump reaches 100 px; a cloud you can stand on is never more than 82 px above the last one
  const ZONES = [ // from this height (m): the sky's top and bottom colours, the zone's name
    [0, '#3a6ad8', '#9ec4ff', null],
    [250, '#2a3fa8', '#f0a36a', ['Закат над облаками', 'Sunset above the clouds', 'Bulutların üstünde gün batımı']],
    [600, '#120c3a', '#3a2a7a', ['Ночная высота', 'Night altitude', 'Gece irtifası']],
    [1000, '#05030f', '#24104a', ['Космос!', 'Space!', 'Uzay!']],
    [1600, '#000000', '#3b1d5c', ['Орбита Луны', 'Lunar orbit', 'Ay yörüngesi']],
  ];
  const POWER = { jet: 'turbine_pack', boots: 'moon_boots', shield: 'shield_generator', magnet: 'magnet', star: 'stardust' };
  const stop = game(view, meta, goalWatch({
    lives: 0, w: 270, h: 480, levelEvery: 60,
    help: ['← → или веди пальцем/мышью. Прыгаешь сам. Тёмное облако ломается, грозовое бьёт током, когда сверкает. Ранец — взлёт, сапоги — высокие прыжки, щит спасает от падения, магнит тянет звёзды. С 300 м падают метеориты — следи за «!». Пунктир — твой рекорд.',
      '← → or drag with a finger/mouse. You jump by yourself. Dark clouds break, storm clouds shock you while they sparkle. Jetpack: lift-off, boots: high jumps, shield: saves one fall, magnet: pulls stars. From 300 m meteorites fall: watch the "!". The dashed line is your record.',
      '← → ya da parmak/fareyle sürükle. Kendiliğinden zıplarsın. Kara bulut kırılır, fırtına bulutu parlarken çarpar. Jetpack: yükseliş, botlar: yüksek zıplama, kalkan: bir düşüşten kurtarır, mıknatıs: yıldızları çeker. 300 m\'den sonra göktaşları düşer: "!" işaretine dikkat. Kesikli çizgi rekorun.'],
    pad: [[['◀', 'left'], ['▶', 'right']]],
    score: g => g.score,
    hud: g => { const d = g.data; return [S('Счёт', 'Score', 'Skor') + ' ' + g.score, '', Math.floor((d.top || 0) / 10) + S(' м', ' m', ' m')]; },
    start(g) {
      DBG(g);
      const d = g.data;
      Object.assign(d, { x: g.W / 2, y: g.H - 80, vx: 0, vy: JUMP, cam: 0, top: 0, plats: [], items: [], rocks: [], stars: 0, jet: 0, boots: 0, shield: false, magnet: 0,
        stun: 0, squash: 0, dir: 1, zone: 0, best: (mem('clouds').top || 0), beat: false, nextRock: 8, lastSolid: g.H - 40, lastX: g.W / 2, sinceItem: 0 });
      d.plats.push({ x: g.W / 2 - 24, y: g.H - 40, w: 48, kind: 'bright', ph: 0, move: 0 }); d.genY = g.H - 40;
      while (d.genY > -260) nextPlat(g);
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data, m = d.top / 10;
      let ax = (g.keys.right ? 1 : 0) - (g.keys.left ? 1 : 0);
      if (g.ptr.down) ax = clamp((g.ptr.x - d.x) / 24, -1, 1);
      if (d.stun > 0) { d.stun -= dt; ax = 0; }
      d.vx += (ax * 230 - d.vx) * Math.min(1, dt * 9);
      if (Math.abs(d.vx) > 20) d.dir = d.vx > 0 ? 1 : -1;
      d.x += d.vx * dt; if (d.x < -8) d.x = g.W + 8; if (d.x > g.W + 8) d.x = -8;
      const prevY = d.y;
      if (d.jet > 0) { d.jet -= dt; d.vy = Math.min(d.vy, -560); g.parts.push({ x: d.x + rand(-4, 4), y: d.y - d.cam, vx: rand(-20, 20), vy: 160, life: 0.35, max: 0.35, color: pick(['#ffd23f', '#ff9a3c', '#fff']), size: 2, g: 0 }); }
      else d.vy += GRAV * dt;
      d.y += d.vy * dt;
      d.squash = Math.max(0, d.squash - dt * 4);
      // landing on a cloud: only when falling and the feet cross its top
      if (d.vy > 0 && d.jet <= 0) for (const p of d.plats) {
        if (p.dead || d.x < p.x - 7 || d.x > p.x + p.w + 7 || prevY > p.y + 3 || d.y < p.y - 2) continue;
        if (p.kind === 'dark') { p.dead = true; p.fall = 0; g.sfx('hit'); g.burst(p.x + p.w / 2, p.y - d.cam, 14, '#5a4a8a'); continue; }
        if (p.kind === 'storm' && charged(p, g.t)) {
          p.dead = true; d.vy = 120; d.stun = 0.45; g.shake(5, 0.25); g.sfx('hurt'); g.burst(d.x, d.y - d.cam, 18, '#9ad8ff', 120);
          g.float(d.x, d.y - d.cam - 30, S('Разряд!', 'Zap!', 'Çarptı!'), '#9ad8ff'); break;
        }
        d.y = p.y; d.squash = 1;
        const hi = d.boots > 0;
        d.vy = p.kind === 'tramp' ? -720 : hi ? -560 : JUMP;
        if (hi) d.boots--;
        g.sfx(p.kind === 'tramp' || hi ? 'power' : 'jump');
        if (p.kind === 'tramp') g.burst(d.x, d.y - d.cam, 10, '#d9c9ff');
        break;
      }
      for (const p of d.plats) {
        if (p.move && !p.dead) { p.x += p.move * dt; if (p.x < 0 || p.x + p.w > g.W) { p.move *= -1; p.x = clamp(p.x, 0, g.W - p.w); } }
        if (p.fall != null) p.fall += dt;
      }
      // power-ups and stars
      for (const it of d.items) {
        if (it.got) continue;
        if (d.magnet > 0 && it.kind === 'star') { const dx = d.x - it.x, dy = d.y - 12 - it.y, r = Math.hypot(dx, dy); if (r < 150) { it.x += dx / r * 260 * dt; it.y += dy / r * 260 * dt; } }
        if (Math.abs(it.x - d.x) < 13 && Math.abs(it.y - (d.y - 12)) < 18) {
          it.got = true;
          const sy = it.y - d.cam;
          if (it.kind === 'star') { d.stars++; g.sfx('coin'); g.burst(it.x, sy, 6, '#ffd23f', 50); }
          else {
            g.sfx('power'); g.burst(it.x, sy, 16, '#aaec54', 90);
            if (it.kind === 'jet') { d.jet = 2.2; g.float(it.x, sy - 14, S('Ранец!', 'Jetpack!', 'Jetpack!'), '#ffd23f'); }
            if (it.kind === 'boots') { d.boots = 6; g.float(it.x, sy - 14, S('Лунные сапоги ×6', 'Moon boots ×6', 'Ay botları ×6'), '#9ad8ff'); }
            if (it.kind === 'shield') { d.shield = true; g.float(it.x, sy - 14, S('Щит!', 'Shield!', 'Kalkan!'), '#45c4ff'); }
            if (it.kind === 'magnet') { d.magnet = 8; g.float(it.x, sy - 14, S('Магнит!', 'Magnet!', 'Mıknatıs!'), '#ff5470'); }
          }
        }
      }
      d.magnet = Math.max(0, d.magnet - dt);
      // meteorites from 300 m: a "!" first, then the rock
      if (m > 300) {
        d.nextRock -= dt;
        if (d.nextRock <= 0) { d.rocks.push({ x: rand(16, g.W - 16), y: d.cam - 30, warn: 1.1, vx: rand(-25, 25), vy: 0, a: 0 }); d.nextRock = rand(4.5, 8) * clamp(1.6 - m / 2000, 0.55, 1); }
      }
      for (const r of d.rocks) {
        if (r.warn > 0) { r.warn -= dt; r.y = d.cam - 30; if (r.warn <= 0) { r.vy = 230; g.sfx('shoot'); } continue; }
        r.x += r.vx * dt; r.y += r.vy * dt; r.vy += 120 * dt; r.a += dt * 6;
        if (Math.random() < 0.6) g.parts.push({ x: r.x + rand(-3, 3), y: r.y - d.cam - 6, vx: rand(-10, 10), vy: -30, life: 0.4, max: 0.4, color: pick(['#ff9a3c', '#ffd23f', '#8a6a4a']), size: 2, g: 0 });
        if (!r.hit && Math.abs(r.x - d.x) < 12 && Math.abs(r.y - (d.y - 12)) < 16) {
          r.hit = true; g.shake(6, 0.3); g.burst(d.x, d.y - d.cam - 12, 22, '#ff9a3c', 120);
          if (d.shield) { d.shield = false; g.sfx('hit'); g.float(d.x, d.y - d.cam - 30, S('Щит спас!', 'Shield saved you!', 'Kalkan kurtardı!'), '#45c4ff'); }
          else { d.vy = Math.max(d.vy, 260); d.stun = 0.5; d.jet = 0; g.sfx('hurt'); }
        }
      }
      d.rocks = d.rocks.filter(r => !r.hit && r.y < d.cam + g.H + 40);
      // the camera follows upward only; score = height + 5 per star
      const camT = d.y - g.H * 0.45;
      if (camT < d.cam) d.cam = camT;
      d.top = Math.max(d.top, -(d.y - (g.H - 80)));
      g.score = Math.floor(d.top / 10) + d.stars * 5;
      const z = ZONES.reduce((k, zz, i) => (m >= zz[0] ? i : k), 0);
      if (z > d.zone) { d.zone = z; g.float(g.W / 2, g.H * 0.35, S(...ZONES[z][3]), '#ffff55'); g.sfx('select'); }
      if (!d.beat && d.best > 50 && d.top > d.best) { d.beat = true; g.float(g.W / 2, g.H * 0.3, S('Новый рекорд!', 'New record!', 'Yeni rekor!'), '#aaec54'); g.sfx('win'); }
      while (d.genY > d.cam - 80) nextPlat(g);
      d.plats = d.plats.filter(p => p.y < d.cam + g.H + 40 && !(p.fall > 1));
      d.items = d.items.filter(it => !it.got && it.y < d.cam + g.H + 40);
      // falling out of the screen: the shield throws you back up once
      if (d.y > d.cam + g.H + 20) {
        if (d.shield) { d.shield = false; d.vy = -900; d.stun = 0; g.sfx('power'); g.float(d.x, g.H - 60, S('Щит спас!', 'Shield saved you!', 'Kalkan kurtardı!'), '#45c4ff'); }
        else { if (d.top > d.best) mem('clouds', { top: d.top }); g.over(); }
      }
    },
    draw(g, c) {
      const d = g.data, m = (d.top || 0) / 10;
      let z = 0; for (let i = 0; i < ZONES.length; i++) if (m >= ZONES[i][0]) z = i;
      const z2 = Math.min(ZONES.length - 1, z + 1), k = z2 === z ? 0 : (m - ZONES[z][0]) / (ZONES[z2][0] - ZONES[z][0]);
      SKY(c, g.W, g.H, mix(ZONES[z][1], ZONES[z2][1], k), mix(ZONES[z][2], ZONES[z2][2], k));
      if (m > 450) { c.globalAlpha = clamp((m - 450) / 300, 0, 1); stars(c, g.W, g.H, g.t, 80, 5); c.globalAlpha = 1; }
      if (m > 1200) { c.globalAlpha = clamp((m - 1200) / 400, 0, 1); img(c, icon('figurine_planet'), g.W - 90, 40 + ((d.cam || 0) * -0.02) % 40, 64); c.globalAlpha = 1; }
      // far clouds (parallax)
      c.globalAlpha = 0.25 * clamp(1 - m / 900, 0, 1);
      for (let i = 0; i < 6; i++) { const y = ((i * 97 - (d.cam || 0) * 0.3) % (g.H + 60) + g.H + 60) % (g.H + 60) - 30; img(c, icon('bright_cloud'), (i * 71 + g.t * 6) % (g.W + 60) - 30, y, 40); }
      c.globalAlpha = 1;
      c.save(); c.translate(0, -(d.cam || 0));
      if (d.best > 100) { // the record line
        const y = (g.H - 80) - d.best;
        if (y > d.cam - 10 && y < d.cam + g.H + 10) { c.fillStyle = d.beat ? '#aaec54' : '#ffff55'; for (let x = 0; x < g.W; x += 12) c.fillRect(x, y, 7, 2); text(c, S('рекорд', 'record', 'rekor') + ' ' + Math.floor(d.best / 10), 4, y - 4, { size: 8, color: d.beat ? '#aaec54' : '#ffff55' }); }
      }
      for (const p of d.plats || []) {
        const ic = { bright: 'bright_cloud', dark: 'dark_cloud', storm: 'storm_cloud', tramp: 'moon_trampoline' }[p.kind];
        if (p.fall != null) { c.globalAlpha = Math.max(0, 1 - p.fall); for (let x = 0; x < p.w; x += 16) img(c, icon(ic), p.x + x + (x - p.w / 2) * p.fall * 0.6, p.y - 6 + p.fall * p.fall * 120, 16); c.globalAlpha = 1; continue; }
        if (p.dead) continue;
        const ch = p.kind === 'storm' && charged(p, g.t);
        for (let x = 0; x < p.w; x += 16) img(c, icon(ic), p.x + x, p.y - 6, 16);
        if (p.kind === 'storm') {
          const warm = !ch && ((g.t + p.ph) % 2.4) > 1.2; // flickers before it charges
          if (ch || (warm && Math.floor(g.t * 10) % 2)) {
            c.strokeStyle = ch ? '#fff59a' : 'rgba(255,245,154,.5)'; c.lineWidth = 1; c.beginPath();
            for (let i = 0; i < 3; i++) { let x = p.x + 8 + i * 16, y = p.y + 10; c.moveTo(x, y); for (let j = 0; j < 3; j++) { x += rand(-4, 4); y += 5; c.lineTo(x, y); } }
            c.stroke();
          }
          if (ch) { c.fillStyle = 'rgba(255,255,180,.18)'; c.fillRect(p.x - 2, p.y - 8, p.w + 4, 20); }
        }
      }
      for (const it of d.items || []) {
        const bob = Math.sin(g.t * 4 + it.x) * 2;
        if (it.kind !== 'star') { c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(it.x, it.y + bob, 11, 0, 7); c.fill(); }
        img(c, icon(POWER[it.kind]), it.x - 8, it.y - 8 + bob, 16);
      }
      for (const r of d.rocks || []) {
        if (r.warn > 0) { if (Math.floor(r.warn * 8) % 2) text(c, '!', r.x, d.cam + 26, { size: 16, align: 'center', color: '#ff5470' }); continue; }
        c.save(); c.translate(r.x, r.y); c.rotate(r.a); img(c, icon('meteorite'), -10, -10, 20); c.restore();
      }
      if (d.x != null) {
        const flick = d.stun > 0 && Math.floor(g.t * 16) % 2;
        if (d.jet > 0) img(c, icon('turbine_pack'), d.x - 9 - d.dir * 3, d.y - 22, 14);
        if (!flick) hero(c, d.x, d.y - 7, 1, d.dir, d.squash);
        if (d.boots > 0) img(c, icon('moon_boots'), d.x - 6, d.y - 9, 12);
        if (d.shield) { c.strokeStyle = `rgba(69,196,255,${0.55 + 0.25 * Math.sin(g.t * 6)})`; c.lineWidth = 2; c.beginPath(); c.arc(d.x, d.y - 14, 17, 0, 7); c.stroke(); c.lineWidth = 1; }
        if (d.magnet > 0) img(c, icon('magnet'), d.x + 8, d.y - 34, 10);
      }
      c.restore();
      if (d.x != null) { img(c, icon('stardust'), g.W - 22, 24, 14); text(c, String(d.stars), g.W - 24, 35, { align: 'right', color: '#ffd23f' }); }
    },
  }));
  // a tall game: the box fits the window height, centred (on a wide screen it would be 1600 px tall otherwise); on a phone
  // the page opens with the box (and its Play button) on screen
  fitTall(view, 270, 480);
  setTimeout(() => { const b = view.querySelector('.gbox'), r = b && b.getBoundingClientRect(); if (r && b.isConnected && r.top + r.height / 2 > innerHeight - 40) onScreen(view); }, 350);
  return stop;

  function charged(p, t) { return ((t + p.ph) % 2.4) > 1.5; }
  function nextPlat(g) {
    const d = g.data, m = (d.top || 0) / 10, r = Math.random();
    let y = d.genY - rand(36, 46 + Math.min(34, m / 25));
    const pDark = Math.min(0.22, m / 1400), pStorm = m > 60 ? Math.min(0.18, (m - 60) / 1100) : 0;
    let kind = r < pDark ? 'dark' : r < pDark + pStorm ? 'storm' : r > 0.94 ? 'tramp' : 'bright';
    // the way up always exists: a cloud you can safely stand on is never more than MAXGAP above the previous safe one
    if (d.lastSolid - y >= MAXGAP) { y = d.lastSolid - MAXGAP; kind = kind === 'tramp' ? 'tramp' : 'bright'; }
    const w = m > 700 && Math.random() < 0.5 ? 32 : 48;
    let x = rand(0, g.W - w);
    const solid = kind === 'bright' || kind === 'tramp';
    // a safe cloud high above the last safe one is also near it sideways: reachable without the wrap-around trick
    if (solid && d.lastSolid - y > 50 && d.lastX != null) x = clamp(x, d.lastX - 120 - w / 2, d.lastX + 120 - w / 2);
    x = clamp(x, 0, g.W - w);
    const p = { x, y, w, kind, ph: rand(0, 2.4), move: kind !== 'dark' && m > 120 && Math.random() < Math.min(0.35, (m - 120) / 900) ? pick([-1, 1]) * rand(30, 40 + Math.min(40, m / 30)) : 0 };
    d.plats.push(p); d.genY = y;
    if (solid) { d.lastSolid = y; d.lastX = x + w / 2; }
    // things to pick up above the cloud
    d.sinceItem++;
    if (y < g.H - 120 && kind !== 'dark') {
      if (d.sinceItem > 9 && Math.random() < 0.22) { d.sinceItem = 0; d.items.push({ x: p.x + w / 2, y: y - 22, kind: pick(m < 150 ? ['jet', 'boots', 'magnet'] : ['jet', 'boots', 'shield', 'magnet', 'shield']) }); }
      else if (Math.random() < 0.35) for (let i = 0; i < 3; i++) d.items.push({ x: clamp(p.x + w / 2 + (i - 1) * 14, 8, g.W - 8), y: y - 22 - (i === 1 ? 6 : 0), kind: 'star' });
    }
  }
}

// ===================================================================== the Void Tyrant
export function tyrant(view, meta) {
  fitTitle(view);
  const ROMAN = ['I', 'II', 'III'];
  const MSG = (g, s, t = 1.6) => { g.data.msg = s; g.data.msgT = t; };
  return game(view, meta, goalWatch({
    lives: 3, levelEvery: 25,
    help: ['WASD/стрелки или тяни пальцем/мышью (игрок идёт за движением, палец его не закрывает). Shift — медленно и точно. Попадает только белая точка. Собирай звёздные ядра — они бьют по Тирану; три фазы, и он повержен. Пролёт рядом с осколком — +1 очко.',
      'WASD/arrows or drag with a finger/mouse (you move with the drag, the finger doesn\'t hide you). Shift: slow and precise. Only the white dot can be hit. Collect star cores: they strike the Tyrant; three phases and he falls. A near miss: +1 point.',
      'WASD/oklar ya da parmak/fareyle sürükle. Shift: yavaş ve hassas. Yalnızca beyaz nokta vurulur. Yıldız çekirdeklerini topla: Tiran\'a vururlar; üç evre ve düşer. Sıyırıp geçmek: +1 puan.'],
    pad: [[['◀', 'left'], ['▲', 'up']], [['▼', 'down'], ['▶', 'right']]],
    score: g => g.score,
    hud: g => { const d = g.data; return [S('Счёт', 'Score', 'Skor') + ' ' + g.score, S('Фаза ', 'Phase ', 'Evre ') + ROMAN[(d.phase || 1) - 1] + (d.loop ? S(' · круг ', ' · lap ', ' · tur ') + (d.loop + 1) : ''), '♥'.repeat(Math.max(0, g.lives))]; },
    start(g) {
      DBG(g);
      Object.assign(g.data, { x: g.W / 2, y: g.H - 40, bul: [], t: 1.5, pat: -1, inv: 0, crown: false, hp: 100, phase: 1, loop: 0, cores: [], nextCore: 2.5, shots: [], flash: 0, graze: 0, drag: null, bonus: 0, bx: g.W / 2, stream: null, gT: 0, msg: '', msgT: 0 });
      MSG(g, S('Собирай звёздные ядра!', 'Collect the star cores!', 'Yıldız çekirdeklerini topla!'), 2.2);
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data;
      // moving: keys, or a drag that moves you by the finger's way (not to the finger)
      const sp = g.keys.shift ? 70 : 150;
      d.x += ((g.keys.right ? 1 : 0) - (g.keys.left ? 1 : 0)) * sp * dt; d.y += ((g.keys.down ? 1 : 0) - (g.keys.up ? 1 : 0)) * sp * dt;
      if (g.ptr.down) {
        if (!d.drag || g.ptr.clicked) d.drag = { px: g.ptr.x, py: g.ptr.y, x: d.x, y: d.y };
        const tx = d.drag.x + (g.ptr.x - d.drag.px) * 1.2, ty = d.drag.y + (g.ptr.y - d.drag.py) * 1.2;
        d.x += (tx - d.x) * Math.min(1, dt * 25); d.y += (ty - d.y) * Math.min(1, dt * 25);
      } else d.drag = null;
      const cx = clamp(d.x, 6, g.W - 6), cy = clamp(d.y, 64, g.H - 6);
      if (d.drag && (cx !== d.x || cy !== d.y)) { d.drag.x += cx - d.x; d.drag.y += cy - d.y; }
      d.x = cx; d.y = cy;
      d.inv = Math.max(0, d.inv - dt); d.flash = Math.max(0, d.flash - dt); d.msgT = Math.max(0, d.msgT - dt); d.gT = Math.max(0, d.gT - dt);
      const hard = 1 + (d.phase - 1) * 0.16 + d.loop * 0.14;
      d.bx = g.W / 2 + Math.sin(g.t * (0.6 + d.phase * 0.12)) * 130;
      const bx = d.bx, by = 40;
      // the patterns: each phase adds new ones
      d.t -= dt;
      if (d.t <= 0) {
        const pool = d.phase === 1 ? ['ring', 'aimed', 'rain', 'orbs'] : d.phase === 2 ? ['ring', 'aimed', 'spiral', 'orbs', 'rain', 'spiral'] : ['spiral', 'walls', 'aimed', 'ring', 'orbs', 'walls'];
        d.pat = (d.pat + 1) % pool.length;
        const P = pool[d.pat], lvl = g.level, n = Math.floor(10 + lvl * 3 + d.phase * 2);
        if (P === 'ring') { const o = rand(0, 1); for (let i = 0; i < n; i++) { const a = (i + o) / n * Math.PI * 2; shard(d, bx, by, Math.cos(a) * 68 * hard, Math.sin(a) * 68 * hard + 28); } }
        if (P === 'aimed') { const k = d.phase === 1 ? 3 : 5; for (let i = 0; i < k; i++) { const a = Math.atan2(d.y - by, d.x - bx) + (i - (k - 1) / 2) * 0.2; shard(d, bx, by, Math.cos(a) * 125 * hard, Math.sin(a) * 125 * hard); } }
        if (P === 'rain') for (let i = 0; i < n; i++) shard(d, rand(0, g.W), -10 - rand(0, 90), rand(-8, 8), rand(80, 130) * hard);
        if (P === 'orbs') for (let i = 0; i < 2 + d.phase; i++) d.bul.push({ x: bx, y: by, vx: rand(-70, 70), vy: rand(70, 100), r: 8, big: true, a: 0 });
        if (P === 'spiral') d.stream = { t: 1.6, a: rand(0, 6), acc: 0, arms: d.phase === 3 ? 3 : 2 };
        if (P === 'walls') { const gap = rand(30, g.W - 100); for (let x = 6; x < g.W; x += 16) if (x < gap || x > gap + 72) shard(d, x, -8, 0, 58 * hard); }
        d.t = clamp(1.75 - lvl * 0.1 - (d.phase - 1) * 0.12, 0.62, 1.75);
        g.sfx('shoot');
      }
      if (d.stream) {
        d.stream.t -= dt; d.stream.acc += dt; d.stream.a += dt * 2.4;
        while (d.stream.acc > 0.075) { d.stream.acc -= 0.075; for (let k = 0; k < d.stream.arms; k++) { const a = d.stream.a + k * Math.PI * 2 / d.stream.arms; shard(d, bx, by + 6, Math.cos(a) * 95 * hard, Math.sin(a) * 95 * hard + 20); } }
        if (d.stream.t <= 0) d.stream = null;
      }
      // star cores to collect: each strikes the Tyrant
      d.nextCore -= dt;
      if (d.nextCore <= 0 && d.cores.length < 2) { d.cores.push({ x: rand(30, g.W - 30), y: rand(130, g.H - 26), t: 0 }); d.nextCore = rand(3.6, 5.2); }
      for (const k of d.cores) {
        k.t += dt;
        if (Math.hypot(k.x - d.x, k.y - d.y) < 15) { k.got = true; d.shots.push({ x: k.x, y: k.y, t: 0 }); g.sfx('power'); g.burst(k.x, k.y, 12, '#ffd23f', 80); }
      }
      d.cores = d.cores.filter(k => !k.got && k.t < 8);
      for (const s of d.shots) {
        const dx = bx - s.x, dy = by - s.y, r = Math.hypot(dx, dy) || 1;
        s.x += dx / r * 320 * dt; s.y += dy / r * 320 * dt; s.t += dt;
        g.parts.push({ x: s.x, y: s.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, max: 0.3, color: pick(['#ffd23f', '#ff9a3c', '#fff']), size: 2, g: 0 });
        if (r < 18) { s.done = true; hitBoss(g); }
      }
      d.shots = d.shots.filter(s => !s.done);
      // the bullets: hits only the white dot; a near miss is a graze
      for (const b of d.bul) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 5;
        if (b.big && b.y > g.H * 0.55 && !b.split) { b.split = true; b.dead = true; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; shard(d, b.x, b.y, Math.cos(a) * 85 * hard, Math.sin(a) * 85 * hard); } }
        if (b.dead) continue;
        const r = Math.hypot(b.x - d.x, b.y - d.y);
        if (d.inv <= 0 && r < b.r + 2) {
          b.dead = true; g.lives--; d.inv = 1.6; g.sfx('hurt'); g.shake(6, 0.3); g.burst(d.x, d.y, 22, '#ff5470');
          for (const o of d.bul) if (Math.hypot(o.x - d.x, o.y - d.y) < 46) o.dead = true; // a little room to breathe
          if (g.lives <= 0) { g.over(); return; }
        } else if (!b.grazed && r < b.r + 13 && d.inv <= 0) { b.grazed = true; d.graze++; d.bonus++; if (d.gT <= 0) { d.gT = 0.07; g.sfx('tick'); } g.parts.push({ x: d.x + rand(-4, 4), y: d.y + rand(-4, 4), vx: rand(-40, 40), vy: rand(-40, 40), life: 0.25, max: 0.25, color: '#fff59a', size: 1, g: 0 }); }
      }
      d.bul = d.bul.filter(b => !b.dead && b.y < g.H + 20 && b.y > -120 && b.x > -20 && b.x < g.W + 20);
      g.score = Math.floor(g.t) + d.bonus;
      if (!d.crown && g.t >= 120) { d.crown = true; found('x_crown', 'cw1'); g.float(g.W / 2, g.H / 2, S('КОРОНА БЕЗДНЫ!', 'CROWN OF THE ABYSS!', 'BOŞLUK TACI!'), '#d989ff'); g.sfx('secret'); }
    },
    draw(g, c) {
      const d = g.data;
      SKY(c, g.W, g.H, '#05030f', '#1d0a2e'); stars(c, g.W, g.H, g.t, 70, 3);
      const fl = painted('tyrant-void', 480, 64, q => { for (let i = 0; i < 9; i++) q.drawImage(tile('obsidian', 16, 1 + i % 3), i * 53 + (i % 2) * 7, 8 + (i * 29) % 40); });
      c.globalAlpha = 0.35; const fo = -((g.t * 8) % 480); c.drawImage(fl, fo, 150); c.drawImage(fl, fo + 480, 150); c.globalAlpha = 1;
      const bx = d.bx ?? g.W / 2;
      // the boss and its health
      const bob = Math.sin(g.t * 2) * 2;
      if (d.flash > 0) { c.fillStyle = `rgba(255,240,180,${d.flash})`; c.beginPath(); c.arc(bx, 30, 40, 0, 7); c.fill(); }
      drawMob(c, 'void_tyrant', 4, bx - 40, -12 + bob, 80, false, d.flash > 0 && Math.floor(g.t * 20) % 2 ? 0.5 : 1);
      if (d.hp != null) {
        c.fillStyle = '#1b0f2e'; c.fillRect(150, 38, 180, 6); c.fillStyle = d.phase === 3 ? '#ff2b6a' : d.phase === 2 ? '#d989ff' : '#b04dff'; c.fillRect(151, 39, Math.round(178 * d.hp / 100), 4);
      }
      for (const k of d.cores || []) {
        if (k.t > 6 && Math.floor(g.t * 10) % 2) continue;
        const s = 18 + Math.sin(g.t * 6) * 2; c.fillStyle = 'rgba(255,210,63,.22)'; c.beginPath(); c.arc(k.x, k.y, 13, 0, 7); c.fill();
        img(c, icon('star_core'), k.x - s / 2, k.y - s / 2, s);
      }
      for (const s of d.shots || []) img(c, icon('star_core'), s.x - 7, s.y - 7, 14);
      const shardIm = icon('void_shard'), orbIm = icon('gravity_grenade');
      for (const b of d.bul || []) {
        if (b.big) { c.fillStyle = 'rgba(176,77,255,.3)'; c.beginPath(); c.arc(b.x, b.y, b.r + 4, 0, 7); c.fill(); img(c, orbIm, b.x - 10, b.y - 10, 20); continue; }
        c.fillStyle = 'rgba(255,43,106,.28)'; c.fillRect(b.x - 4, b.y - 4, 8, 8);
        c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2); img(c, shardIm, -6, -6, 12); c.restore();
      }
      if (d.x != null && (d.inv <= 0 || Math.floor(g.t * 12) % 2)) {
        img(c, playerHead(), d.x - 7, d.y - 7, 14);
        c.fillStyle = '#ff5470'; c.fillRect(d.x - 2, d.y - 2, 4, 4); c.fillStyle = '#fff'; c.fillRect(d.x - 1, d.y - 1, 2, 2);
      }
      if (d.msgT > 0) { c.globalAlpha = Math.min(1, d.msgT * 2); text(c, d.msg, g.W / 2, 112, { size: 10, align: 'center', color: '#ffd23f' }); c.globalAlpha = 1; }
    },
  }));
  function shard(d, x, y, vx, vy) { d.bul.push({ x, y, vx, vy, r: 3.5, a: 0 }); }
  function hitBoss(g) {
    const d = g.data;
    d.hp -= 20; d.flash = 0.35; d.bonus += 10; g.sfx('hit'); g.shake(4, 0.2); g.burst(d.bx, 34, 20, '#ffd23f', 120); g.float(d.bx, 64, '+10', '#ffd23f');
    if (d.hp > 0) return;
    // the phase falls: the screen is cleared, a heart comes back
    for (const b of d.bul) g.parts.push({ x: b.x, y: b.y, vx: 0, vy: -30, life: 0.4, max: 0.4, color: '#d989ff', size: 2, g: 0 });
    d.bul = []; d.stream = null; d.t = 2.4; d.pat = -1;
    g.lives = Math.min(5, g.lives + 1);
    if (d.phase < 3) { d.phase++; d.hp = 100; d.bonus += 30; MSG(g, S('Фаза ', 'Phase ', 'Evre ') + ROMAN[d.phase - 1] + '! +30 ♥', 2); g.sfx('power'); }
    else { d.loop++; d.phase = 1; d.hp = 100; d.bonus += 100; MSG(g, S('Тиран повержен! +100. Он вернётся злее…', 'The Tyrant falls! +100. He returns angrier…', 'Tiran düştü! +100. Daha öfkeli dönecek…'), 3); g.sfx('win'); g.shake(8, 0.5); g.burst(d.bx, 30, 60, '#d989ff', 160); }
  }
}

// ===================================================================== gravity hook
export function hook(view, meta) {
  fitTitle(view);
  const RANGE = 215, GOO = 22;
  const ZONES = [[0, '#160c34', '#5a2f8a', null], [150, '#0d0a2a', '#2a3f7a', ['Лунные скалы', 'Moon cliffs', 'Ay kayalıkları']], [400, '#020108', '#2a1050', ['Открытый космос', 'Open space', 'Açık uzay']], [800, '#000000', '#4a0d2a', ['Край Бездны', 'Edge of the Void', 'Boşluğun kenarı']]];
  return game(view, meta, goalWatch({
    pointer: false, lives: 0, levelEvery: 60,
    help: ['Держи пробел/касание — крюк цепляется за ближайшее ядро впереди (оно подсвечено); отпусти — летишь. Звёзды +5, кольцо разгоняет, треснувшее ядро ломается через миг. Не упади в жижу. Пунктир — твой рекорд.',
      'Hold space/touch: the hook grabs the nearest core ahead (it is highlighted); let go and you fly. Stars +5, a ring speeds you up, a cracked core breaks in a moment. Don\'t fall into the goo. The dashed line is your record.',
      'Boşluk/dokunuşu basılı tut: kanca öndeki en yakın çekirdeğe takılır (parlar); bırak, uç. Yıldız +5, halka hızlandırır, çatlak çekirdek bir anda kırılır. Balçığa düşme. Kesikli çizgi rekorun.'],
    score: g => g.score,
    hud: g => { const d = g.data; return [S('Счёт', 'Score', 'Skor') + ' ' + g.score, '', Math.floor(d.dist || 0) + S(' м', ' m', ' m')]; },
    start(g) {
      DBG(g);
      const d = g.data;
      Object.assign(d, { x: 40, y: 90, vx: 110, vy: -40, cam: 0, pts: [], items: [], hook: null, dist: 0, stars: 0, zone: 0, best: mem('hook').best || 0, beat: false, n: 0, bub: [], ready: true });
      d.pts.push({ x: 110, y: 70 });
      while (d.pts[d.pts.length - 1].x < 900) nextPoint(g);
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data;
      if (d.ready) { if (!g.keys.jump) return; d.ready = false; } // floats until the first press: no falling before you know the controls
      const target = d.hook ? null : aim(d);
      if (g.keys.jump && !d.hook && target) { d.hook = { p: target, L: Math.max(30, Math.hypot(target.x - d.x, target.y - d.y)), t: 0 }; g.sfx('select'); }
      if (!g.keys.jump && d.hook) { d.hook = null; d.vx *= 1.06; d.vy *= 1.06; }
      if (d.hook && d.hook.p.crack) { d.hook.t += dt; if (d.hook.t > 0.75) { d.hook.p.gone = true; g.burst(d.hook.p.x - d.cam, d.hook.p.y, 16, '#ff9a3c', 90); g.sfx('hit'); d.hook = null; } }
      d.vy += 420 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.hook) {
        d.hook.L = Math.max(28, d.hook.L - 40 * dt); // the gravity hook reels you in: no dead hang under a core
        const p = d.hook.p, dx = d.x - p.x, dy = d.y - p.y, L = Math.hypot(dx, dy) || 1;
        if (L > d.hook.L) { const nx = dx / L, ny = dy / L; d.x = p.x + nx * d.hook.L; d.y = p.y + ny * d.hook.L; const dot = d.vx * nx + d.vy * ny; if (dot > 0) { d.vx -= dot * nx; d.vy -= dot * ny; } }
      }
      d.vx = clamp(d.vx, -260, 420);
      if (d.y < -50) d.vy = Math.abs(d.vy) * 0.3;
      // stars and boost rings
      for (const it of d.items) {
        if (it.got || Math.abs(it.x - d.x) > 20 || Math.abs(it.y - d.y) > 20) continue;
        it.got = true;
        if (it.kind === 'star') { d.stars++; g.sfx('coin'); g.burst(it.x - d.cam, it.y, 8, '#ffd23f', 60); g.float(it.x - d.cam, it.y - 12, '+5', '#ffd23f'); }
        else { d.vx = Math.min(420, Math.max(d.vx, 0) + 150); d.vy = Math.min(d.vy, -60); g.sfx('power'); g.burst(it.x - d.cam, it.y, 16, '#45c4ff', 110); g.float(it.x - d.cam, it.y - 14, S('Разгон!', 'Boost!', 'Hız!'), '#45c4ff'); }
      }
      d.cam = Math.max(d.cam, d.x - 140);
      d.dist = Math.max(d.dist, d.x / 10);
      g.score = Math.floor(d.dist) + d.stars * 5;
      const z = ZONES.reduce((k, zz, i) => (d.dist >= zz[0] ? i : k), 0);
      if (z > d.zone) { d.zone = z; g.float(g.W / 2, 70, S(...ZONES[z][3]), '#ffff55'); g.sfx('select'); }
      if (!d.beat && d.best > 30 && d.dist > d.best) { d.beat = true; g.float(g.W / 2, 90, S('Новый рекорд!', 'New record!', 'Yeni rekor!'), '#aaec54'); g.sfx('win'); }
      while (d.pts[d.pts.length - 1].x < d.cam + g.W + 260) nextPoint(g);
      d.pts = d.pts.filter(p => p.x > d.cam - 120 && !p.gone);
      d.items = d.items.filter(it => !it.got && it.x > d.cam - 60);
      if (Math.random() < dt * 3) d.bub.push({ x: d.cam + rand(0, g.W), y: g.H - 6, t: 0 });
      for (const b of d.bub) b.t += dt;
      d.bub = d.bub.filter(b => b.t < 0.8);
      if (d.y > g.H - GOO + 4) { g.burst(d.x - d.cam, g.H - GOO, 30, '#7df04a', 120); g.sfx('splash'); if (d.dist > (mem('hook').best || 0)) mem('hook', { best: d.dist }); g.over(); }
    },
    draw(g, c) {
      const d = g.data, cam = d.cam || 0, dist = d.dist || 0;
      let z = 0; for (let i = 0; i < ZONES.length; i++) if (dist >= ZONES[i][0]) z = i;
      const z2 = Math.min(ZONES.length - 1, z + 1), k = z2 === z ? 0 : (dist - ZONES[z][0]) / (ZONES[z2][0] - ZONES[z][0]);
      SKY(c, g.W, g.H, mix(ZONES[z][1], ZONES[z2][1], k), mix(ZONES[z][2], ZONES[z2][2], k)); stars(c, g.W, g.H, g.t, 70, 4);
      // far cliffs (parallax), painted once
      const far = painted('hook-far', 960, 120, q => { for (let x = 0; x < 960; x += 8) { const h = 40 + Math.sin(x * 0.013) * 22 + Math.sin(x * 0.037) * 12; for (let y = 120 - h; y < 120; y += 8) q.drawImage(tile('wastes', 8, 1 + (x / 8 + y / 8) % 3), x, Math.round(y)); } q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(10,5,30,.55)'; q.fillRect(0, 0, 960, 120); });
      const fo = -((cam * 0.25) % 960);
      c.drawImage(far, fo, g.H - GOO - 110); c.drawImage(far, fo + 960, g.H - GOO - 110);
      c.save(); c.translate(-cam, 0);
      if (d.best > 30) { const bx = d.best * 10; if (bx > cam - 10 && bx < cam + g.W + 10) { c.fillStyle = d.beat ? '#aaec54' : '#ffff55'; for (let y = 30; y < g.H - GOO; y += 12) c.fillRect(bx, y, 2, 7); text(c, S('рекорд', 'record', 'rekor'), bx + 4, 40, { size: 8, color: d.beat ? '#aaec54' : '#ffff55' }); } }
      const target = d.hook || !d.pts ? null : aim(d);
      for (const it of d.items || []) {
        const b = Math.sin(g.t * 4 + it.x) * 2;
        if (it.kind === 'star') img(c, icon('stardust'), it.x - 8, it.y - 8 + b, 16);
        else { c.strokeStyle = '#45c4ff'; c.lineWidth = 2; c.beginPath(); c.ellipse(it.x, it.y, 8, 16, 0, 0, 7); c.stroke(); c.lineWidth = 1; img(c, icon('speed_pad'), it.x - 7, it.y - 7, 14); }
      }
      for (const p of d.pts || []) {
        const hi = p === target || (d.hook && d.hook.p === p);
        if (hi) { c.strokeStyle = d.hook ? '#aaec54' : `rgba(170,236,84,${0.5 + 0.5 * Math.sin(g.t * 10)})`; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 13, 0, 7); c.stroke(); c.lineWidth = 1; }
        c.fillStyle = 'rgba(170,236,84,.16)'; c.beginPath(); c.arc(p.x, p.y, 11, 0, 7); c.fill();
        const sh = p.crack && d.hook && d.hook.p === p ? rand(-1.5, 1.5) : 0;
        img(c, icon('magnetic_core'), p.x - 9 + sh, p.y - 9, 18);
        if (p.crack) { c.strokeStyle = Math.floor(g.t * 6) % 2 ? '#ff9a3c' : '#ffd23f'; c.beginPath(); c.moveTo(p.x - 6, p.y - 8); c.lineTo(p.x - 1, p.y - 2); c.lineTo(p.x - 4, p.y + 3); c.moveTo(p.x + 5, p.y - 7); c.lineTo(p.x + 2, p.y); c.stroke(); }
      }
      if (d.x != null) {
        if (d.hook) { c.strokeStyle = '#aaec54'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(d.x + 4, d.y - 6); c.lineTo(d.hook.p.x, d.hook.p.y); c.stroke(); c.setLineDash([]); c.lineWidth = 1; }
        c.save(); c.translate(d.x, d.y); c.rotate(clamp(d.vx / 700, -0.35, 0.35)); hero(c, 0, 10, 1, d.vx < -5 ? -1 : 1); img(c, icon('gravity_hook'), 2, -14, 14); c.restore();
      }
      c.restore();
      // the goo
      const goo = painted('hook-goo', 512, GOO, q => { for (let x = 0; x < 512; x += 16) for (let y = 0; y < GOO; y += 16) q.drawImage(tile('goo', 16, 1 + (x / 16) % 3), x, y); q.fillStyle = 'rgba(200,255,150,.6)'; for (let x = 0; x < 512; x += 16) q.fillRect(x, 0, 10, 2); });
      const go = -((cam * 1 + g.t * 12) % 512);
      c.drawImage(goo, go, g.H - GOO); c.drawImage(goo, go + 512, g.H - GOO);
      c.fillStyle = '#c8ff8a'; for (const b of d.bub || []) c.fillRect(Math.round(b.x - cam), Math.round(g.H - GOO + 6 - b.t * 10), 2, 2);
      img(c, icon('stardust'), 6, 30, 12); text(c, String(d.stars || 0), 21, 40, { color: '#ffd23f' });
      if (d.ready && Math.floor(g.t * 2.5) % 2 === 0) text(c, S('Нажми и держи — крюк зацепится!', 'Press and hold: the hook grabs!', 'Bas ve tut: kanca tutunur!'), g.W / 2, 150, { size: 10, align: 'center', color: '#ffff55' });
    },
  }));
  function aim(d) { // the core the hook would grab now: the nearest one ahead in range
    let best = null, bd = 1e9;
    for (const p of d.pts) { if (p.gone || p.x < d.x - 10 || p.x > d.x + RANGE) continue; const r = Math.hypot(p.x - d.x, p.y - d.y); if (r < bd && r < RANGE + 40) { bd = r; best = p; } }
    return best;
  }
  function nextPoint(g) {
    const d = g.data, last = d.pts[d.pts.length - 1], m = last.x / 10;
    const gap = rand(80, 112 + Math.min(70, m / 8));
    const p = { x: last.x + gap, y: clamp(rand(28, 120 + Math.min(20, m / 30)), 24, 150), crack: m > 200 && Math.random() < Math.min(0.3, (m - 200) / 1500) };
    d.pts.push(p); d.n++;
    // a little arc of stars under the swing between two cores; sometimes a boost ring
    if (Math.random() < 0.45) for (let i = 0; i < 3; i++) d.items.push({ kind: 'star', x: last.x + gap * (0.3 + i * 0.2), y: Math.max(last.y, p.y) + 40 + Math.sin(Math.PI * (0.3 + i * 0.2)) * 22 });
    else if (d.n % 7 === 0) d.items.push({ kind: 'ring', x: last.x + gap * 0.5, y: rand(70, 140) });
  }
}

// ===================================================================== moon landing
export function lander(view, meta) {
  fitTitle(view);
  const VY = 32, VX = 20, ANG = 0.3; // a safe landing: falling slower than VY, sideways slower than VX, tilted less than ANG
  let pattern = null;
  const stop = game(view, meta, goalWatch({
    lives: 3, levelEvery: 9999,
    help: ['↑/пробел/касание — двигатель, ← → — поворот. Садись на площадку медленно (↓ меньше 32, → меньше 20) и ровно. ×2 и ×5 — узкие площадки за больше очков. Остаток топлива — в очки, идеальная посадка — вдвое. Ионные батареи — топливо. С 3-й посадки дует ветер.',
      '↑/space/touch: engine, ← →: turn. Land on a pad slowly (↓ under 32, → under 20) and level. ×2 and ×5 are narrow pads worth more. Fuel left turns into points, a perfect landing doubles them. Ion cells are fuel. From the 3rd landing the wind blows.',
      '↑/boşluk/dokunuş: motor, ← →: dön. Piste yavaş (↓ 32\'den az, → 20\'den az) ve düz in. ×2 ve ×5 dar pistler daha çok puan. Kalan yakıt puana döner, kusursuz iniş iki katı. İyon pilleri yakıttır. 3. inişten sonra rüzgâr eser.'],
    pad: [[['⟲', 'left'], ['⟳', 'right']], [['▲', 'up']]],
    score: g => g.score,
    hud: g => { const d = g.data; return [S('Счёт', 'Score', 'Skor') + ' ' + g.score, S('Посадка', 'Landing', 'İniş') + ' ' + (d.n || 1), '♥'.repeat(Math.max(0, g.lives))]; },
    start(g) { DBG(g); g.data.n = 1; g.data.done = 0; level(g); onScreen(view); },
    update(g, dt) {
      const d = g.data;
      d.flash = Math.max(0, (d.flash || 0) - dt);
      if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) { if (d.ok) d.n++; level(g); } return; }
      if (g.keys.left) d.a -= 2.4 * dt; if (g.keys.right) d.a += 2.4 * dt;
      d.a = clamp(d.a, -1.6, 1.6);
      d.thr = (g.keys.up || g.keys.jump || g.ptr.down) && d.fuel > 0;
      if (d.thr) {
        d.vx += Math.sin(d.a) * 88 * dt; d.vy -= Math.cos(d.a) * 88 * dt; d.fuel = Math.max(0, d.fuel - 11 * dt);
        for (let i = 0; i < 2; i++) g.parts.push({ x: d.x - Math.sin(d.a) * 13 + rand(-2, 2), y: d.y + Math.cos(d.a) * 13, vx: rand(-15, 15) - Math.sin(d.a) * 70, vy: Math.cos(d.a) * 70 + rand(-10, 10), life: 0.35, max: 0.35, color: pick(['#ffd23f', '#ff9a3c', '#fff59a']), size: 2, g: 0 });
        d.hum = (d.hum || 0) - dt; if (d.hum <= 0) { d.hum = 0.09; note(38 + Math.floor(Math.random() * 3), 0.08, { type: 'square', vol: 0.025 }); }
      }
      d.vy += d.grav * dt; d.vx += d.wind * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.y < 16) { d.y = 16; d.vy = Math.max(0, d.vy); }
      if (d.x < 10 || d.x > g.W - 10) { d.x = clamp(d.x, 10, g.W - 10); d.vx *= -0.4; }
      // fuel cells
      for (const f of d.cells) if (!f.got && Math.hypot(f.x - d.x, f.y - d.y) < 16) { f.got = true; d.fuel = Math.min(100, d.fuel + 30); g.sfx('pickup'); g.float(f.x, f.y - 10, S('+30 топлива', '+30 fuel', '+30 yakıt'), '#45c4ff'); g.burst(f.x, f.y, 10, '#45c4ff', 70); }
      // touching the ground: any of the two legs or the body
      const legs = [-7, 7].map(o => ({ x: d.x + Math.cos(d.a) * o - Math.sin(d.a) * 12, y: d.y + Math.sin(d.a) * o + Math.cos(d.a) * 12 }));
      if (legs.some(p => p.y >= groundAt(d, p.x)) || d.y + 4 >= groundAt(d, d.x)) {
        const pad = d.pads.find(p => d.x - 6 >= p.x && d.x + 6 <= p.x + p.w);
        const soft = d.vy < VY && Math.abs(d.vx) < VX, lvl = Math.abs(d.a) < ANG;
        if (pad && soft && lvl) {
          const perfect = d.vy < 12 && Math.abs(d.a) < 0.08 && Math.abs(d.vx) < 8;
          let pts = 50 * pad.mult + Math.floor(d.fuel);
          if (perfect) pts *= 2;
          g.score += pts; d.done++; d.ok = true; d.wait = 1.8; d.y = pad.y - 12; d.vx = d.vy = 0; d.a = 0; d.flash = 1;
          g.sfx('win'); g.burst(d.x, d.y + 10, 24, '#aaec54', 90);
          g.float(d.x, d.y - 26, (perfect ? S('ИДЕАЛЬНО! ', 'PERFECT! ', 'KUSURSUZ! ') : S('Посадка! ', 'Landed! ', 'İndi! ')) + '+' + pts, perfect ? '#ffd23f' : '#aaec54');
        } else {
          d.ok = false; g.lives--; d.wait = 1.6; d.boom = d.y; d.vx = d.vy = 0;
          g.sfx('boom'); g.shake(7, 0.45); g.burst(d.x, d.y, 46, '#ff9a3c', 140); g.burst(d.x, d.y, 20, '#9aa6c8', 90);
          g.float(d.x, d.y - 26, !pad ? S('Мимо площадки!', 'Missed the pad!', 'Pisti kaçırdın!') : !lvl ? S('Криво!', 'Tilted!', 'Eğik!') : S('Слишком быстро!', 'Too fast!', 'Çok hızlı!'), '#ff5470');
          if (g.lives <= 0) { d.wait = 0; g.over(); }
        }
      }
    },
    draw(g, c) {
      const d = g.data;
      c.drawImage(painted('lander-sky', g.W, g.H, k => {
        const gr = k.createLinearGradient(0, 0, 0, g.H); gr.addColorStop(0, '#020108'); gr.addColorStop(1, '#141032'); k.fillStyle = gr; k.fillRect(0, 0, g.W, g.H);
        stars(k, g.W, g.H, 1.3, 110, 9);
        // the Earth far away (our own pixel planet)
        for (let y = -22; y <= 22; y++) for (let x = -22; x <= 22; x++) {
          if (x * x + y * y > 22 * 22) continue;
          const n = Math.sin(x * 0.42 + y * 0.2) + Math.cos(y * 0.5 - x * 0.13);
          k.fillStyle = x * x + y * y > 19 * 19 ? '#6ab0ff' : n > 0.7 ? '#4caf50' : n < -1.2 ? '#f2f0fa' : '#2f6ad8';
          k.fillRect(400 + x * 2, 56 + y * 2, 2, 2);
        }
        k.fillStyle = 'rgba(2,1,8,.55)'; for (let y = -22; y <= 22; y++) for (let x = 6; x <= 22; x++) if (x * x + y * y <= 22 * 22) k.fillRect(400 + x * 2, 56 + y * 2, 2, 2);
      }), 0, 0);
      if (!d.ground) return;
      if (d.land) c.drawImage(d.land, 0, 0);
      // pads: plates with blinking lights and the multiplier
      for (const p of d.pads) {
        const on = Math.floor(g.t * 3 + p.x) % 2;
        c.fillStyle = on ? (p.mult === 5 ? '#ff5470' : p.mult === 2 ? '#ffd23f' : '#aaec54') : '#333';
        c.fillRect(p.x, p.y - 3, 3, 3); c.fillRect(p.x + p.w - 3, p.y - 3, 3, 3);
        text(c, '×' + p.mult, p.x + p.w / 2, p.y - 8, { size: 8, align: 'center', color: p.mult === 5 ? '#ff5470' : p.mult === 2 ? '#ffd23f' : '#aaec54' });
      }
      for (const f of d.cells) if (!f.got) { const b = Math.sin(g.t * 3 + f.x) * 2; c.fillStyle = 'rgba(69,196,255,.18)'; c.beginPath(); c.arc(f.x, f.y + b, 11, 0, 7); c.fill(); img(c, icon('ion_cell'), f.x - 8, f.y - 8 + b, 16); }
      // wind
      if (d.wind) { const n = Math.min(3, Math.ceil(Math.abs(d.wind) / 6)); text(c, S('ветер', 'wind', 'rüzgâr'), g.W / 2 - 10, 46, { size: 8, align: 'right', color: '#9ad8ff' }); for (let i = 0; i < n; i++) arrow(c, g.W / 2 + i * 10, 43, d.wind > 0 ? 'right' : 'left', '#9ad8ff'); }
      // the rocket
      if (!(d.wait > 0 && !d.ok)) {
        const r = trim('figurine_rocket');
        c.save(); c.translate(d.x, d.y); c.rotate(d.a);
        if (r) { const h = 28, w = Math.round(h * r.width / r.height); c.drawImage(r, -w / 2, -h / 2 - 1, w, h); } else img(c, icon('figurine_rocket'), -14, -14, 28);
        c.fillStyle = '#c9c6d6'; c.fillRect(-9, 8, 2, 6); c.fillRect(7, 8, 2, 6); c.fillRect(-11, 13, 5, 1); c.fillRect(6, 13, 5, 1);
        c.restore();
      }
      // gauges: green when safe
      const vy = Math.round(d.vy), vx = Math.round(Math.abs(d.vx)), deg = Math.round(Math.abs(d.a) * 57.3);
      c.fillStyle = 'rgba(5,3,15,.6)'; c.fillRect(4, g.H - 46, 112, 42);
      const cy = vy < VY ? '#aaec54' : '#ff5470', cx = vx < VX ? '#aaec54' : '#ff5470', ca = Math.abs(d.a) < ANG ? '#aaec54' : '#ff5470';
      arrow(c, 14, g.H - 38, 'down', cy); text(c, String(vy), 22, g.H - 34, { color: cy });
      arrow(c, 14, g.H - 26, d.vx < 0 ? 'left' : 'right', cx); text(c, String(vx), 22, g.H - 22, { color: cx });
      c.save(); c.translate(14, g.H - 14); c.rotate(d.a); c.fillStyle = ca; c.fillRect(-1, -5, 2, 8); c.fillRect(-4, 3, 8, 1); c.restore(); text(c, deg + '', 22, g.H - 10, { color: ca });
      // fuel bar
      c.fillStyle = '#222'; c.fillRect(64, g.H - 40, 46, 30); c.fillStyle = d.fuel > 25 ? '#45c4ff' : '#ff5470'; c.fillRect(66, g.H - 12 - Math.round(26 * d.fuel / 100), 42, Math.round(26 * d.fuel / 100));
      text(c, Math.floor(d.fuel) + '', 87, g.H - 20, { size: 8, align: 'center' });
    },
  }));
  return stop;
  function groundAt(d, x) { const i = clamp(Math.floor(x / 16), 0, d.ground.length - 2), k = clamp((x - i * 16) / 16, 0, 1); return d.ground[i] + (d.ground[i + 1] - d.ground[i]) * k; }
  function level(g) {
    const d = g.data, n = d.n;
    d.ground = []; let y = g.H - 50;
    const rough = Math.min(26, 12 + n * 2);
    for (let i = 0; i <= g.W / 16 + 1; i++) { y = clamp(y + rand(-rough, rough), g.H - 130, g.H - 22); d.ground.push(y); }
    // pads: ×1 wide, ×2 medium, ×5 narrow (from the 2nd landing), never overlapping
    const want = [[1, Math.max(40, 66 - n * 4)], [2, Math.max(28, 46 - n * 3)]];
    if (n >= 2) want.push([5, Math.max(20, 32 - n * 2)]);
    d.pads = [];
    const used = new Set();
    for (const [mult, w] of want) {
      for (let tries = 0; tries < 40; tries++) {
        const cells = Math.ceil(w / 16), i0 = irand(1, d.ground.length - cells - 2);
        let ok = i0 * 16 > 124 || Math.min(...d.ground.slice(i0, i0 + cells + 1)) < g.H - 56; // not under the gauges
        for (let i = i0 - 1; i <= i0 + cells + 1; i++) if (used.has(i)) ok = false;
        if (!ok) continue;
        const yy = mult === 5 ? Math.min(...d.ground.slice(i0, i0 + cells + 1)) : d.ground[i0];
        for (let i = i0; i <= i0 + cells; i++) { d.ground[i] = yy; used.add(i); }
        d.pads.push({ x: i0 * 16, w: cells * 16, y: yy, mult });
        break;
      }
    }
    d.cells = []; for (let i = 0; i < (n >= 2 ? 2 : 1); i++) d.cells.push({ x: rand(60, g.W - 60), y: rand(70, 140), got: false });
    d.grav = Math.min(44, 24 + n * 2);
    d.wind = n >= 3 ? pick([-1, 1]) * rand(3, Math.min(16, 3 + (n - 2) * 3)) : 0;
    Object.assign(d, { x: rand(60, g.W - 60), y: 30, vx: rand(-20, 20), vy: 0, a: 0, fuel: Math.max(65, 100 - (n - 1) * 4), wait: 0, ok: false });
    // the land, painted once per level: moon tiles under the line, a bright rim, craters, the pads' plates
    const cv = document.createElement('canvas'); cv.width = g.W; cv.height = g.H;
    const k = cv.getContext('2d'); k.imageSmoothingEnabled = false;
    pattern = k.createPattern(tile('moon', 16, 2), 'repeat');
    k.beginPath(); k.moveTo(0, g.H); d.ground.forEach((yy, i) => k.lineTo(i * 16, yy)); k.lineTo(g.W, g.H); k.closePath();
    k.fillStyle = pattern; k.fill();
    k.fillStyle = 'rgba(10,8,30,.25)'; k.fill();
    k.strokeStyle = '#e6eeff'; k.lineWidth = 2; k.beginPath(); d.ground.forEach((yy, i) => (i ? k.lineTo(i * 16, yy) : k.moveTo(0, yy))); k.stroke();
    for (let i = 0; i < 9; i++) { const cx = rand(10, g.W - 10), cy = groundAt(d, cx) + rand(14, 40); k.fillStyle = 'rgba(90,100,140,.55)'; k.beginPath(); k.ellipse(cx, cy, rand(5, 11), rand(2, 4), 0, 0, 7); k.fill(); }
    for (const p of d.pads) { for (let x = p.x; x < p.x + p.w; x += 8) k.drawImage(tile('plate', 8, 1 + (x / 8) % 3), x, p.y - 1); k.fillStyle = '#4a4e62'; k.fillRect(p.x + 3, p.y + 7, 2, 8); k.fillRect(p.x + p.w - 5, p.y + 7, 2, 8); }
    d.land = cv;
  }
}

// ===================================================================== whack a zombie
export function whack(view, meta) {
  fitTitle(view);
  const HOLES = []; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) HOLES.push({ x: 72 + k * 112, y: 116 + r * 62 });
  // who climbs out: points, hits needed, how long it stays (s), from which second
  const KINDS = {
    radioactive_zombie: { pts: 1, hp: 1, stay: 1.05, from: 0 },
    wastes_stalker: { pts: 2, hp: 1, stay: 0.62, from: 8 },
    irradiated_brute: { pts: 3, hp: 2, stay: 1.5, from: 14 },
    little_titan: { pts: -5, hp: 1, stay: 1.2, from: 5, friend: true },
    star: { pts: 5, hp: 1, stay: 0.9, from: 10, bonus: true },
  };
  const T0 = 45, SZ = 64;
  const stop = game(view, meta, goalWatch({
    lives: 0, levelEvery: 10,
    help: ['Бей зомби молотом (клик/касание). Сталкер быстрый (+2), громила в шлеме — два удара (+3). Серия без промахов — множитель до ×4, а серия 20 — лихорадка! Звезда — +3 секунды. Маленького титана не бей!',
      'Whack the zombies with the hammer (click/tap). The stalker is fast (+2), the brute in a helmet takes two hits (+3). A streak without misses gives up to ×4, a streak of 20 starts a frenzy! The star: +3 seconds. Don\'t hit the little titan!',
      'Zombilere çekiçle vur (tıkla/dokun). Avcı hızlı (+2), miğferli kaba iki vuruş ister (+3). Iskasız seri ×4\'e kadar çarpan verir, 20\'lik seri çılgınlık başlatır! Yıldız: +3 saniye. Küçük titana vurma!'],
    score: g => g.score,
    hud: g => { const d = g.data; return [S('Счёт', 'Score', 'Skor') + ' ' + g.score, Math.max(0, Math.ceil(d.left ?? T0)) + ' s', (d.frenzy > 0 ? S('ЛИХОРАДКА ', 'FRENZY ', 'ÇILGINLIK ') : '') + '×' + mult(d)]; },
    start(g) {
      DBG(g);
      Object.assign(g.data, { up: [], next: 0.6, left: T0, combo: 0, frenzy: 0, nextFrenzy: 20, swing: 0, hx: g.W / 2, hy: g.H / 2, sinceStar: 0, miss: 0 });
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data, t = g.t;
      d.left -= dt;
      if (d.left <= 0) { d.left = 0; g.over(true); return; }
      d.swing = Math.max(0, d.swing - dt); d.frenzy = Math.max(0, d.frenzy - dt); d.sinceStar += dt;
      d.hx = g.ptr.x; d.hy = g.ptr.y;
      // spawning: calm for the first seconds, then faster; a frenzy fills the holes with zombies
      d.next -= dt;
      const ramp = clamp(t / 40, 0, 1), maxUp = d.frenzy > 0 ? 7 : 2 + Math.round(ramp * 3);
      if (d.next <= 0 && d.up.length < maxUp) {
        const free = HOLES.filter(h => !d.up.some(u => u.h === h));
        if (free.length) {
          let id = 'radioactive_zombie';
          if (d.frenzy <= 0) {
            const r = Math.random();
            if (d.sinceStar > 9 && t > KINDS.star.from && r < 0.12) { id = 'star'; d.sinceStar = 0; }
            else if (t > KINDS.little_titan.from && r < 0.3) id = 'little_titan';
            else if (t > KINDS.irradiated_brute.from && r < 0.45) id = 'irradiated_brute';
            else if (t > KINDS.wastes_stalker.from && r < 0.62) id = 'wastes_stalker';
          }
          const K = KINDS[id];
          d.up.push({ h: pick(free), id, t: 0, hp: K.hp, stay: K.stay * (1 - ramp * 0.38) * rand(0.9, 1.15), hitT: null, helmet: id === 'irradiated_brute' });
        }
        d.next = d.frenzy > 0 ? 0.16 : rand(0.75, 1.05) - ramp * 0.45;
      }
      // the hammer
      if (g.ptr.clicked) {
        d.swing = 0.14;
        let hitOne = null;
        for (const u of d.up) {
          const k = rise(u);
          if (u.hitT != null || k < 0.2) continue;
          const top = u.h.y - 50 * k - 6;
          if (Math.abs(g.ptr.x - u.h.x) < 27 && g.ptr.y > top - 4 && g.ptr.y < u.h.y + 10) { hitOne = u; break; }
        }
        if (!hitOne) { d.combo = 0; d.miss++; g.burst(g.ptr.x, g.ptr.y, 5, '#8a6a4a', 50, 0.3); g.sfx('tick'); }
        else whackIt(g, hitOne);
      }
      for (const u of d.up) {
        u.t += dt;
        if (u.hitT != null) u.hitT -= dt;
        // a zombie that got away breaks the streak (not the little titan or the star)
        if (u.hitT == null && u.t > u.stay + 0.25 && !KINDS[u.id].friend && !KINDS[u.id].bonus && !u.gone && d.frenzy <= 0) { u.gone = true; if (d.combo > 4) g.float(u.h.x, u.h.y - 50, S('Ушёл!', 'Got away!', 'Kaçtı!'), '#ff9a3c'); d.combo = 0; }
      }
      d.up = d.up.filter(u => (u.hitT == null || u.hitT > 0) && u.t < u.stay + 0.3);
    },
    draw(g, c) {
      const d = g.data;
      c.drawImage(painted('whack-bg', g.W, g.H, k => {
        const gr = k.createLinearGradient(0, 0, 0, 60); gr.addColorStop(0, '#1d0f3c'); gr.addColorStop(1, '#6a3a8a'); k.fillStyle = gr; k.fillRect(0, 0, g.W, 60);
        for (let x = 0; x < g.W; x += 16) { k.drawImage(tile('wastes_grass', 16, 1 + (x / 16) % 3), x, 56); for (let y = 72; y < g.H; y += 16) k.drawImage(tile('dirt', 16, 1 + ((x + y) / 16) % 3), x, y); }
        k.fillStyle = 'rgba(0,0,0,.18)'; k.fillRect(0, 72, g.W, g.H);
        for (const h of HOLES) { // a pit with a rim of stones and goo at the bottom
          k.fillStyle = '#3b2a1a'; k.beginPath(); k.ellipse(h.x, h.y, 33, 12, 0, 0, 7); k.fill();
          k.fillStyle = '#0d0818'; k.beginPath(); k.ellipse(h.x, h.y, 28, 9, 0, 0, 7); k.fill();
          k.fillStyle = '#3f8a24'; k.beginPath(); k.ellipse(h.x, h.y + 3, 18, 4, 0, 0, 7); k.fill();
          k.fillStyle = '#7df04a'; k.fillRect(h.x - 6, h.y + 2, 3, 1); k.fillRect(h.x + 5, h.y + 3, 2, 1);
          k.fillStyle = '#6a6472'; for (let i = 0; i < 7; i++) { const a = Math.PI * (0.05 + i * 0.15); k.fillRect(Math.round(h.x + Math.cos(a) * 31) - 2, Math.round(h.y + Math.sin(a) * 11) - 1, 4, 3); }
        }
      }), 0, 0);
      for (const u of d.up || []) {
        const k = rise(u), top = u.h.y - 50 * k - 6;
        c.save(); c.beginPath(); c.rect(u.h.x - 34, u.h.y - 80, 68, 82); c.clip();
        const shake = u.hitT != null ? rand(-2, 2) : 0;
        if (u.id === 'star') img(c, icon('titan_star'), u.h.x - 16 + shake, top + 4, 32);
        else {
          drawMob(c, u.id, 4, u.h.x - SZ / 2 + shake, top - 3, SZ, false, u.hitT != null ? 0.6 : 1);
          if (u.helmet) img(c, icon('meteor_helmet'), u.h.x - 11, top - 4, 22);
          if (KINDS[u.id].friend && u.hitT == null) { c.fillStyle = '#aaec54'; c.globalAlpha = 0.75 + 0.25 * Math.sin(g.t * 8); text(c, '♥', u.h.x, top - 6, { size: 8, align: 'center', color: '#ff7aa8' }); c.globalAlpha = 1; }
        }
        c.restore();
        // the front lip of the pit hides the feet
        c.fillStyle = '#3b2a1a'; c.beginPath(); c.ellipse(u.h.x, u.h.y + 2, 33, 7, 0, 0, Math.PI); c.fill();
      }
      if (d.frenzy > 0) { c.fillStyle = `rgba(255,80,40,${0.1 + 0.06 * Math.sin(g.t * 14)})`; c.fillRect(0, 0, g.W, g.H); text(c, S('ЛИХОРАДКА!', 'FRENZY!', 'ÇILGINLIK!'), g.W / 2, 50, { size: 10, align: 'center', color: '#ffd23f' }); }
      else if (d.combo >= 3) text(c, S('серия ', 'streak ', 'seri ') + d.combo + (d.combo < d.nextFrenzy ? ' / ' + d.nextFrenzy : ''), g.W / 2, 50, { size: 8, align: 'center', color: d.combo >= 12 ? '#ffd23f' : '#aaec54' });
      // the meteor hammer where the pointer is: it swings when you hit
      if (g.state === 'play' && d.hx != null) {
        const a = d.swing > 0 ? -0.2 + (1 - d.swing / 0.14) * 1.1 : -0.75;
        c.save(); c.translate(d.hx, d.hy); c.rotate(a); img(c, icon('meteor_hammer'), -6, -30, 34); c.restore();
      }
    },
  }));
  const cv = view.querySelector('canvas'); if (cv) cv.style.cursor = 'none';
  return stop;
  function mult(d) { return Math.min(4, 1 + Math.floor((d.combo || 0) / 6)) * (d.frenzy > 0 ? 2 : 1); }
  function rise(u) { // 0..1: how far out of the pit
    if (u.hitT != null) return Math.max(0, u.hitT / 0.25);
    const up = Math.min(1, u.t / 0.12);
    return u.t > u.stay ? up * Math.max(0, 1 - (u.t - u.stay) / 0.3) : up;
  }
  function whackIt(g, u) {
    const d = g.data, K = KINDS[u.id], x = u.h.x, y = u.h.y - 30;
    g.shake(K.friend ? 6 : 3, 0.12);
    if (K.friend) { u.hitT = 0.25; d.combo = 0; g.score = Math.max(0, g.score - 5); g.sfx('error'); g.float(x, y - 20, S('Это малыш! -5', 'That\'s the little one! -5', 'O küçük! -5'), '#ff5470'); return; }
    if (K.bonus) { u.hitT = 0.25; d.left += 3; g.score += 5; g.sfx('power'); g.burst(x, y, 18, '#ffd23f', 110); g.float(x, y - 20, '+3 s', '#ffd23f'); return; }
    u.hp--;
    if (u.hp > 0) { u.helmet = false; u.t = Math.min(u.t, u.stay - 0.35); g.sfx('hit'); g.burst(x, y - 18, 10, '#c9c6d6', 90); g.float(x, y - 24, S('Шлем!', 'Helmet!', 'Miğfer!'), '#c9c6d6'); return; }
    u.hitT = 0.25; d.combo++;
    const p = K.pts * mult(d);
    g.score += p; g.sfx('hit'); g.burst(x, y, 12, '#aaec54', 90); g.float(x, y - 22, '+' + p, p >= 4 ? '#ffd23f' : '#ffff55');
    if (d.combo >= d.nextFrenzy) { d.frenzy = 6; d.nextFrenzy += 25; g.sfx('power'); g.shake(6, 0.3); }
  }
}

// ===================================================================== station rhythm
export function rhythm(view, meta) {
  fitTitle(view);
  const GEMS = [{ id: 'luminite', c: '#aaec54' }, { id: 'moonstone', c: '#9ad8ff' }, { id: 'amber', c: '#ffb43f' }, { id: 'blood_crystal', c: '#ff5470' }];
  const X = l => 72 + l * 86, LW = 80, LINE = 222, PERF = 0.055, GOOD = 0.12;
  const ROOTS = [60, 57, 53, 55]; // C, Am, F, G: the chords the lanes play
  const lane = x => x < X(1) - 3 ? 0 : x < X(2) - 3 ? 1 : x < X(3) - 3 ? 2 : 3;
  return game(view, meta, goalWatch({
    lives: 0, levelEvery: 20,
    help: ['D F J K (или ← ↓ ↑ →, или касания по дорожкам) — когда камень на линии. Попадания играют мелодию. Серия даёт множитель до ×4, серия 30 — лихорадка ×2. Промахи отнимают энергию, лишние нажатия сбрасывают серию.',
      'D F J K (or ← ↓ ↑ →, or taps on the lanes) when a gem is on the line. Your hits play the tune. A streak gives up to ×4, a streak of 30 starts a ×2 fever. Misses drain the energy, extra taps break the streak.',
      'Taş çizgideyken D F J K (ya da ← ↓ ↑ →, ya da şeritlere dokun). Vuruşların melodiyi çalar. Seri ×4\'e kadar çarpan verir, 30\'luk seri ×2 ateş başlatır. Kaçırmak enerjiyi azaltır, fazla basış seriyi bozar.'],
    keys: { KeyD: 'l0', KeyF: 'l1', KeyJ: 'l2', KeyK: 'l3', ArrowLeft: 'l0', ArrowDown: 'l1', ArrowUp: 'l2', ArrowRight: 'l3' },
    score: g => g.score,
    hud: g => { const d = g.data; return [S('Счёт', 'Score', 'Skor') + ' ' + g.score, (d.fever > 0 ? S('ЛИХОРАДКА ', 'FEVER ', 'ATEŞ ') : '') + '×' + mult(d) + '  ' + S('серия ', 'streak ', 'seri ') + (d.combo || 0), S('Энергия', 'Energy', 'Enerji') + ' ' + Math.round(d.hp ?? 100) + '%']; },
    start(g) {
      DBG(g);
      Object.assign(g.data, { st: -1.2, notes: [], beats: [], genT: 0, genBeat: 0, bpm: 96, combo: 0, best: 0, hp: 100, fever: 0, nextFever: 30, flash: [0, 0, 0, 0], judge: [], perfect: 0, hits: 0, missed: 0, lastLane: 1, pulse: 0, lastMiss: [-9, -9, -9, -9] });
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data;
      d.st += dt; d.fever = Math.max(0, d.fever - dt); d.pulse = Math.max(0, d.pulse - dt * 4);
      // write the chart a little ahead: beats with notes on them, later eighths and chords (the tempo grows every 20 s)
      while (d.genT < d.st + 3) {
        const tb = d.genT, b = d.genBeat++, spb = 60 / Math.min(150, 96 + Math.floor(tb / 20) * 6), bar = Math.floor(b / 4), lvl = g.level;
        const sp = 150 + Math.min(110, tb * 1.4);
        d.beats.push({ t: tb, b });
        d.genT += spb;
        if (b < 2) continue;
        const add = (t, ln) => { if (!d.notes.some(n => Math.abs(n.th - t) < 0.01 && n.lane === ln)) d.notes.push({ th: t, lane: ln, sp, bar }); };
        const step = () => { const r = Math.random(); d.lastLane = clamp(d.lastLane + (r < 0.4 ? 1 : r < 0.8 ? -1 : 0) * (Math.random() < 0.3 ? 2 : 1), 0, 3); if (r > 0.92) d.lastLane = irand(0, 3); return d.lastLane; };
        if (Math.random() < Math.min(0.95, 0.62 + lvl * 0.06)) add(tb, step());
        if (lvl > 1.6 && Math.random() < Math.min(0.55, (lvl - 1.6) * 0.22)) add(tb + spb / 2, step());
        if (lvl > 2.4 && b % 4 === 0 && Math.random() < 0.5) { const l1 = step(); add(tb, l1); add(tb, (l1 + 2) % 4); }
      }
      // the band plays the same beats: a kick on each, the bass on each bar
      while (d.beats.length && d.beats[0].t <= d.st) {
        const B = d.beats.shift();
        note(36, 0.09, { type: 'triangle', vol: 0.22 });
        if (B.b % 4 === 0) note(ROOTS[Math.floor(B.b / 4) % 4] - 24, 1, { type: 'triangle', vol: 0.16 });
        d.pulse = 1; d.bpm = Math.round(60 / Math.max(0.2, (d.beats[0] ? d.beats[0].t - B.t : 0.6)));
      }
      // taps
      for (let l = 0; l < 4; l++) {
        let tap = g.pressed['l' + l];
        if (g.ptr.clicked && lane(g.ptr.x) === l) tap = true;
        if (!tap) continue;
        d.flash[l] = 0.14;
        let best = null, bd = 1e9;
        for (const n of d.notes) if (!n.done && n.lane === l) { const e = Math.abs(n.th - d.st); if (e < bd) { bd = e; best = n; } }
        if (!best || bd > GOOD) {
          // a tap far from any gem of this lane (mashing) breaks the streak and costs a little energy; a near miss costs nothing more
          const near = (best && bd < 0.32) || d.st - d.lastMiss[l] < 0.32;
          if (!near) {
            if (d.combo >= 5) d.judge.push({ l, t: 0.4, s: S('мимо такта', 'off beat', 'ritim dışı'), c: '#ff9a3c' });
            d.combo = 0; d.hp -= 2;
            if (d.hp <= 0) { d.hp = 0; g.over(); return; }
          }
          continue;
        }
        best.done = true; d.combo++; d.hits++;
        const perfect = bd <= PERF; if (perfect) d.perfect++;
        const pts = (perfect ? 3 : 1) * mult(d);
        g.score += pts; d.hp = Math.min(100, d.hp + (perfect ? 3 : 2));
        note(ROOTS[best.bar % 4] + [0, 4, 7, 12][l] + 12, 0.14, { type: 'pulse', vol: 0.12 });
        g.burst(X(l) + LW / 2, LINE, perfect ? 12 : 7, perfect ? '#ffff55' : GEMS[l].c, 90, 0.4);
        d.judge.push({ l, t: 0.5, s: perfect ? S('ИДЕАЛЬНО', 'PERFECT', 'KUSURSUZ') : S('ХОРОШО', 'GOOD', 'İYİ'), c: perfect ? '#ffff55' : '#aaec54' });
        if (d.combo >= d.nextFever) { d.fever = 8; d.nextFever += 40; g.sfx('power'); g.shake(4, 0.2); }
      }
      // misses: a gem that went by
      for (const n of d.notes) if (!n.done && d.st - n.th > GOOD) {
        n.done = true; n.miss = true; d.combo = 0; d.missed++; d.hp -= 10; d.lastMiss[n.lane] = d.st;
        g.sfx('error'); d.judge.push({ l: n.lane, t: 0.5, s: S('МИМО', 'MISS', 'ISKA'), c: '#ff5470' });
        if (d.hp <= 0) { d.hp = 0; g.over(); return; }
      }
      d.best = Math.max(d.best, d.combo);
      d.notes = d.notes.filter(n => !n.done);
      d.flash = d.flash.map(f => Math.max(0, f - dt));
      for (const j of d.judge) j.t -= dt;
      d.judge = d.judge.filter(j => j.t > 0);
    },
    draw(g, c) {
      const d = g.data;
      c.drawImage(painted('rhythm-bg', g.W, g.H, k => {
        const gr = k.createLinearGradient(0, 0, 0, g.H); gr.addColorStop(0, '#0a0620'); gr.addColorStop(1, '#1c1040'); k.fillStyle = gr; k.fillRect(0, 0, g.W, g.H);
        stars(k, g.W, g.H, 0.7, 60, 6);
        for (let y = 0; y < g.H; y += 16) { k.drawImage(tile('plate', 16, 1 + (y / 16) % 3), 0, y); k.drawImage(tile('plate', 16, 2 + (y / 16) % 3), 16, y); k.drawImage(tile('plate', 16, 1 + (y / 16) % 3), g.W - 32, y); k.drawImage(tile('plate', 16, 3), g.W - 16, y); }
        k.fillStyle = 'rgba(8,4,24,.45)'; k.fillRect(0, 0, 32, g.H); k.fillRect(g.W - 32, 0, 32, g.H);
      }), 0, 0);
      if (d.fever > 0) { c.fillStyle = `hsla(${(g.t * 240) % 360},90%,60%,.12)`; c.fillRect(0, 0, g.W, g.H); }
      for (let l = 0; l < 4; l++) {
        c.fillStyle = `rgba(122,92,199,${0.14 + (d.flash ? d.flash[l] * 2.5 : 0)})`; c.fillRect(X(l), 0, LW, g.H);
        c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(X(l), 0, 1, g.H); c.fillRect(X(l) + LW - 1, 0, 1, g.H);
      }
      // the line and the receptors
      c.fillStyle = d.pulse > 0 ? `rgba(255,255,85,${0.5 + d.pulse * 0.5})` : 'rgba(255,255,85,.5)'; c.fillRect(X(0) - 6, LINE - 1, X(3) + LW - X(0) + 12, 2);
      for (let l = 0; l < 4; l++) {
        c.globalAlpha = 0.28 + (d.flash ? d.flash[l] * 4 : 0); img(c, icon(GEMS[l].id), X(l) + LW / 2 - 14, LINE - 14, 28); c.globalAlpha = 1;
        text(c, 'DFJK'[l], X(l) + LW / 2, g.H - 12, { align: 'center', color: GEMS[l].c, size: 8 });
      }
      for (const n of d.notes || []) {
        const y = LINE - (n.th - d.st) * n.sp;
        if (y < -20) continue;
        c.fillStyle = GEMS[n.lane].c; c.globalAlpha = 0.22; c.fillRect(X(n.lane) + 10, y - 2, LW - 20, 4); c.globalAlpha = 1;
        img(c, icon(GEMS[n.lane].id), X(n.lane) + LW / 2 - 13, y - 13, 26);
      }
      for (const j of d.judge || []) { c.globalAlpha = Math.min(1, j.t * 3); text(c, j.s, X(j.l) + LW / 2, LINE - 28 - (0.5 - j.t) * 30, { size: 8, align: 'center', color: j.c }); c.globalAlpha = 1; }
      // energy on the left, the fever goal on the right
      if (d.hp != null) {
        c.fillStyle = '#120a26'; c.fillRect(10, 40, 10, 180); const h = Math.round(176 * d.hp / 100);
        c.fillStyle = d.hp > 50 ? '#aaec54' : d.hp > 25 ? '#ffd23f' : '#ff5470'; c.fillRect(12, 218 - h, 6, h);
        img(c, icon('titan_energy'), 4, 222, 22);
        const fk = d.fever > 0 ? d.fever / 8 : clamp(d.combo / d.nextFever, 0, 1);
        c.fillStyle = '#120a26'; c.fillRect(g.W - 20, 40, 10, 180); c.fillStyle = d.fever > 0 ? `hsl(${(g.t * 240) % 360},90%,60%)` : '#d989ff'; c.fillRect(g.W - 18, 218 - Math.round(176 * fk), 6, Math.round(176 * fk));
        img(c, icon('star_core'), g.W - 26, 222, 22);
      }
      if (d.st < 0) text(c, S('Приготовься…', 'Get ready…', 'Hazırlan…'), g.W / 2, 120, { size: 10, align: 'center', color: '#ffff55' });
    },
  }));
  function mult(d) { return Math.min(4, 1 + Math.floor((d.combo || 0) / 10)) * (d.fever > 0 ? 2 : 1); }
}

// ===================================================================== copy the station
export function simon(view, meta) {
  fitTitle(view);
  // the station's lamps are the mod's glowing blocks; from round GROW the panel grows from 4 to 6 lamps
  const LAMPS = [
    { id: 'blood_crystal_block', c: '#ff5470', n: 60 }, { id: 'reactor_block', c: '#45c4ff', n: 64 },
    { id: 'goo_lamp', c: '#62d64a', n: 67 }, { id: 'amber_block', c: '#ffb43f', n: 72 },
    { id: 'grav_lift', c: '#b04dff', n: 69 }, { id: 'star_quartz_block', c: '#f2e8ff', n: 76 },
  ];
  const GROW = 7, CELL = 100, GAP = 10;
  const rects = n => { const cols = n / 2, w = cols * CELL + (cols - 1) * GAP, x0 = (480 - w) / 2; return Array.from({ length: n }, (_, i) => ({ x: x0 + (i % cols) * (CELL + GAP), y: 46 + Math.floor(i / cols) * (CELL + GAP), w: CELL, h: CELL })); };
  const keys = {}; for (let i = 0; i < 6; i++) { keys['Digit' + (i + 1)] = 'k' + i; keys['Numpad' + (i + 1)] = 'k' + i; }
  return game(view, meta, goalWatch({
    lives: 0,
    help: ['Станция мигает лампами — повтори порядок кликами, касаниями или клавишами 1–6. С 7-го раунда ламп становится шесть. Ремкомплект прощает одну ошибку (станция покажет ещё раз); новый — за каждые 5 раундов.',
      'The station blinks its lamps: repeat the order with clicks, taps or keys 1–6. From round 7 there are six lamps. A repair kit forgives one mistake (the station shows it again); a new one every 5 rounds.',
      'İstasyon lambaları yakıp söndürüyor: sırayı tıklayarak, dokunarak ya da 1–6 tuşlarıyla tekrarla. 7. turdan sonra altı lamba olur. Tamir kiti bir hatayı affeder; her 5 turda bir yenisi.'],
    keys,
    score: g => g.score,
    hud: g => [S('Раунд', 'Round', 'Tur') + ' ' + (g.score + 1), g.data.show ? S('Смотри…', 'Watch…', 'İzle…') : S('Повтори!', 'Repeat!', 'Tekrarla!'), S('Рекорд', 'Best', 'Rekor') + ' ' + (g.best() || 0)],
    start(g) {
      DBG(g);
      Object.assign(g.data, { seq: [], pos: 0, show: true, t: 1, lit: -1, litT: 0, i: 0, kits: 1, n: 4, say: S('Смотри на лампы!', 'Watch the lamps!', 'Lambalara bak!'), sayT: 2, glow: 0, wrong: -1, wrongT: 0 });
      g.data.seq.push(irand(0, 3));
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data;
      d.litT = Math.max(0, d.litT - dt); d.sayT = Math.max(0, d.sayT - dt); d.glow = Math.max(0, d.glow - dt); d.wrongT = Math.max(0, d.wrongT - dt);
      const step = Math.max(0.26, 0.62 - d.seq.length * 0.022);
      if (d.show) {
        d.t -= dt;
        if (d.t <= 0) {
          if (d.i < d.seq.length) { d.lit = d.seq[d.i]; d.litT = step * 0.62; note(LAMPS[d.lit].n, step * 0.6, { type: 'triangle', vol: 0.2 }); d.i++; d.t = step; }
          else { d.show = false; d.pos = 0; d.lit = -1; }
        }
        return;
      }
      let k = -1;
      for (let i = 0; i < d.n; i++) if (g.pressed['k' + i]) k = i;
      if (g.ptr.clicked) rects(d.n).forEach((r, i) => { if (g.ptr.x >= r.x - 4 && g.ptr.x <= r.x + r.w + 4 && g.ptr.y >= r.y - 4 && g.ptr.y <= r.y + r.h + 4) k = i; });
      if (k < 0) return;
      d.lit = k; d.litT = 0.22;
      if (k !== d.seq[d.pos]) {
        d.wrong = k; d.wrongT = 0.5; g.shake(5, 0.25); g.sfx('error');
        if (d.kits > 0) { // the repair kit: the station shows the same order again
          d.kits--; d.show = true; d.i = 0; d.t = 1.1; d.lit = -1;
          d.say = S('Ремкомплект! Смотри ещё раз', 'Repair kit! Watch again', 'Tamir kiti! Tekrar izle'); d.sayT = 1.8;
          g.float(240, 150, S('-1 ремкомплект', '-1 repair kit', '-1 tamir kiti'), '#ff9a3c');
          return;
        }
        g.over(); return;
      }
      note(LAMPS[k].n, 0.2, { type: 'triangle', vol: 0.2 });
      const r = rects(d.n)[k]; g.burst(r.x + r.w / 2, r.y + r.h / 2, 6, LAMPS[k].c, 60, 0.4);
      d.pos++;
      if (d.pos >= d.seq.length) {
        g.score = d.seq.length; d.glow = 0.6;
        const best = g.best() || 0;
        if (g.score === best + 1 && best > 2) { d.say = S('Новый рекорд!', 'New record!', 'Yeni rekor!'); d.sayT = 1.5; g.sfx('win'); }
        else if (g.score % 5 === 0) { // every 5 rounds: a jingle and a repair kit (up to 3)
          if (d.kits < 3) { d.kits++; g.float(430, 120, S('+1 ремкомплект', '+1 repair kit', '+1 tamir kiti'), '#aaec54'); }
          [0, 4, 7, 12].forEach((s, j) => setTimeout(() => note(72 + s, 0.12, { type: 'pulse', vol: 0.12 }), j * 90));
          d.say = S('Отлично! Ремкомплект', 'Great! A repair kit', 'Harika! Tamir kiti'); d.sayT = 1.5;
        } else { d.say = pick([S('Верно!', 'Right!', 'Doğru!'), S('Так держать!', 'Keep going!', 'Devam!'), S('Точно!', 'Exactly!', 'Aynen!')]); d.sayT = 1; g.sfx('coin'); }
        if (g.score + 1 === GROW && d.n === 4) { d.n = 6; d.say = S('Новые лампы: 5 и 6!', 'New lamps: 5 and 6!', 'Yeni lambalar: 5 ve 6!'); d.sayT = 2.2; g.sfx('power'); }
        d.seq.push(irand(0, d.n - 1)); d.show = true; d.i = 0; d.t = d.n === 6 && d.seq.length === GROW ? 1.8 : 1.0;
      }
    },
    draw(g, c) {
      const d = g.data;
      tiles(c, 'plate', 0, 0, g.W, g.H, 16, 3);
      c.fillStyle = 'rgba(12,8,30,.72)'; c.fillRect(0, 0, g.W, g.H);
      if (!d.seq) return;
      const R = rects(d.n);
      // the panel's frame
      const fx = R[0].x - 10, fy = R[0].y - 10, fw = R[R.length - 1].x + CELL - R[0].x + 20, fh = 2 * CELL + GAP + 20;
      c.fillStyle = d.glow > 0 ? `rgba(170,236,84,${d.glow * 0.5})` : '#2c2448'; c.fillRect(fx - 3, fy - 3, fw + 6, fh + 6);
      c.fillStyle = '#100a22'; c.fillRect(fx, fy, fw, fh);
      R.forEach((r, i) => {
        const L = LAMPS[i], on = d.lit === i && d.litT > 0, bad = d.wrong === i && d.wrongT > 0 && Math.floor(g.t * 12) % 2;
        if (on) { c.fillStyle = L.c; c.globalAlpha = 0.35; c.fillRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10); c.globalAlpha = 1; }
        c.fillStyle = bad ? '#ff2b4a' : on ? L.c : '#221a3c'; c.fillRect(r.x, r.y, r.w, r.h);
        c.fillStyle = on ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.05)'; c.fillRect(r.x, r.y, r.w, 4); c.fillRect(r.x, r.y, 4, r.h);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(r.x, r.y + r.h - 4, r.w, 4); c.fillRect(r.x + r.w - 4, r.y, 4, r.h);
        const s = on ? 76 : 62;
        c.globalAlpha = on ? 1 : 0.5; img(c, icon(L.id), r.x + (r.w - s) / 2, r.y + (r.h - s) / 2, s); c.globalAlpha = 1;
        text(c, String(i + 1), r.x + 7, r.y + 15, { size: 8, color: on ? '#fff' : L.c });
      });
      // Titanchik, the station's mind, and what it says
      const bob = Math.sin(g.t * 3) * 2;
      img(c, icon('titanchik'), 8, 196 + bob, 56);
      if (d.sayT > 0 && d.say) {
        c.globalAlpha = Math.min(1, d.sayT * 3);
        c.font = '8px "Press Start 2P", monospace';
        const w = Math.min(230, c.measureText(d.say).width + 14);
        c.fillStyle = '#f2f0fa'; c.fillRect(10, 172, w, 18); c.fillRect(24, 190, 6, 5);
        text(c, d.say, 17, 185, { size: 8, color: '#1b1736', shadow: null });
        c.globalAlpha = 1;
      }
      // the repair kits
      for (let i = 0; i < 3; i++) { c.globalAlpha = i < d.kits ? 1 : 0.18; img(c, icon('repair_kit'), 444, 52 + i * 30, 26); }
      c.globalAlpha = 1;
      // progress: the lamps already repeated in this round
      if (!d.show) for (let i = 0; i < d.seq.length; i++) { c.fillStyle = i < d.pos ? '#aaec54' : '#3a3060'; c.fillRect(240 - d.seq.length * 4 + i * 8, 262, 6, 4); }
    },
  }));
}

// ===================================================================== typing defense
export function typing(view, meta) {
  fitTitle(view);
  const norm = w => w.toLowerCase().replace(/ё/g, 'е');
  let POOL = [['Янтарь', 'amber'], ['Антенна', 'antenna'], ['Кабель', 'cable'], ['Дискета', 'floppy_disk'], ['Люминит', 'luminite'], ['Магнит', 'magnet'], ['Монитор', 'monitor'], ['Сирена', 'siren']].map(([t, id]) => ({ t, id }));
  data('items').then(d => {
    const list = Object.values(d.items).filter(x => x.kind !== 'egg' && x.icon !== false).map(x => ({ t: L(x.name), id: x.id })).filter(x => x.t && x.t.length <= 14 && /^[\p{L}\- ]+$/u.test(x.t));
    if (list.length > 20) POOL = list;
  }).catch(() => {});
  const SPECIAL = {
    freeze: { id: 'cryo_grenade', w: () => S('лёд', 'ice', 'buz'), c: '#9ad8ff' },
    bomb: { id: 'mega_dynamite', w: () => S('бум', 'boom', 'bum'), c: '#ff9a3c' },
    heal: { id: 'healing_meteorite_shard', w: () => S('жизнь', 'life', 'can'), c: '#ff7aa8' },
  };
  const FONT = 10, BASE = 270 - 26;
  let G = null, inp = null;
  const stop = game(view, meta, goalWatch({
    lives: 5, typing: true,
    help: ['Печатай названия падающих предметов (регистр не важен, «ё» можно как «е»). Неверная буква не печатается и сбрасывает серию; серия даёт множитель до ×4. «лёд» замораживает всё, «бум» взрывает всё на экране, «жизнь» — +1 сердце. Enter — стереть. На телефоне печатай в поле под игрой.',
      'Type the names of the falling items (case does not matter). A wrong letter is not typed and breaks your streak; a streak gives up to ×4. "ice" freezes everything, "boom" blows up the whole screen, "life" gives +1 heart. Enter clears. On a phone, type in the field under the game.',
      'Düşen eşyaların adlarını yaz (büyük/küçük harf önemsiz). Yanlış harf yazılmaz ve seriyi bozar; seri ×4\'e kadar çarpan verir. "buz" her şeyi dondurur, "bum" ekranı patlatır, "can" +1 kalp. Enter siler. Telefonda oyunun altındaki alana yaz.'],
    score: g => g.score,
    hud: g => { const d = g.data; return [S('Счёт', 'Score', 'Skor') + ' ' + g.score, '×' + mult(d) + '  ' + S('слов ', 'words ', 'kelime ') + (d.words || 0), '♥'.repeat(Math.max(0, g.lives))]; },
    start(g) {
      DBG(g); G = g;
      Object.assign(g.data, { list: [], buf: '', next: 0.6, combo: 0, words: 0, freeze: 0, beams: [], shake: 0, nextSpecial: 14 });
      if (inp) { inp.value = ''; setTimeout(() => inp.focus({ preventScroll: true }), 60); }
      onScreen(view);
    },
    onKey(g, e) {
      if (e.key === 'Backspace') { g.data.buf = g.data.buf.slice(0, -1); return true; }
      if (e.key === 'Enter' || e.key === 'Escape') { g.data.buf = ''; return true; }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { typeChar(g, e.key); return true; }
      return false;
    },
    update(g, dt) {
      const d = g.data;
      d.freeze = Math.max(0, d.freeze - dt); d.shake = Math.max(0, d.shake - dt);
      d.next -= dt; d.nextSpecial -= dt;
      if (d.next <= 0 && d.list.length < 7) {
        const lvl = g.level, maxLen = lvl < 1.5 ? 7 : lvl < 2.2 ? 10 : 14;
        let w = null;
        if (d.nextSpecial <= 0) { const k = pick(g.lives < 3 ? ['heal', 'bomb', 'freeze'] : ['bomb', 'freeze']); w = { t: SPECIAL[k].w(), id: SPECIAL[k].id, kind: k }; d.nextSpecial = rand(13, 20); }
        else {
          const cand = POOL.filter(x => x.t.length <= maxLen && !d.list.some(o => norm(o.t)[0] === norm(x.t)[0]));
          const src = cand.length ? cand : POOL; w = { ...pick(src) };
        }
        const width = w.t.length * FONT + 22;
        w.x = rand(8, Math.max(9, g.W - width - 8)); w.y = 40; w.v = rand(11, 17) * (0.8 + lvl * 0.22); w.n = norm(w.t);
        d.list.push(w);
        d.next = rand(1.7, 2.8) / Math.sqrt(lvl);
      }
      for (const w of d.list) {
        if (d.freeze <= 0) w.y += w.v * dt;
        if (w.y > BASE - 4 && !w.dead) {
          w.dead = true; g.lives--; d.combo = 0; g.sfx('boom'); g.shake(5, 0.3); g.burst(w.x + 20, BASE, 26, '#ff9a3c', 110);
          if (d.buf && w.n.startsWith(d.buf)) setBuf(d, '');
          if (g.lives <= 0) { g.over(); return; }
        }
      }
      d.list = d.list.filter(w => !w.dead);
      for (const b of d.beams) b.t -= dt;
      d.beams = d.beams.filter(b => b.t > 0);
    },
    draw(g, c) {
      const d = g.data;
      c.drawImage(painted('typing-bg', g.W, g.H, k => {
        const gr = k.createLinearGradient(0, 0, 0, g.H); gr.addColorStop(0, '#05030f'); gr.addColorStop(1, '#22124a'); k.fillStyle = gr; k.fillRect(0, 0, g.W, g.H);
        stars(k, g.W, g.H, 0.5, 90, 2);
        for (let x = 0; x < g.W; x += 16) { k.drawImage(tile('plate', 16, 1 + (x / 16) % 3), x, BASE + 2); k.drawImage(tile('plate', 16, 2 + (x / 16) % 3), x, BASE + 18); }
        k.fillStyle = '#aaec54'; for (let x = 4; x < g.W; x += 32) k.fillRect(x, BASE + 4, 2, 2);
      }), 0, 0);
      if (!d.list) return;
      const target = d.buf ? d.list.filter(w => w.n.startsWith(d.buf)).sort((a, b) => b.y - a.y)[0] : null;
      for (const w of d.list) {
        const sp = w.kind ? SPECIAL[w.kind] : null, frozen = d.freeze > 0;
        if (w === target) { c.fillStyle = 'rgba(170,236,84,.16)'; c.fillRect(w.x - 3, w.y - FONT - 4, w.t.length * FONT + 26, FONT + 9); }
        img(c, icon(w.id), w.x, w.y - FONT - 3, 16);
        text(c, w.t, w.x + 20, w.y, { size: FONT, color: frozen ? '#bfe8ff' : sp ? sp.c : '#f2f0fa' });
        if (w === target) text(c, w.t.slice(0, d.buf.length), w.x + 20, w.y, { size: FONT, color: '#aaec54', shadow: null });
      }
      if (d.freeze > 0) { c.fillStyle = `rgba(154,216,255,${0.12 + 0.05 * Math.sin(g.t * 8)})`; c.fillRect(0, 0, g.W, BASE); }
      // the base's cannon and its beams
      const cx = g.W / 2, cy = BASE + 2;
      for (const b of d.beams) { c.strokeStyle = `rgba(170,236,84,${b.t * 5})`; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy - 10); c.lineTo(b.x, b.y); c.stroke(); c.lineWidth = 1; }
      img(c, icon('cannon'), cx - 14, cy - 22, 28);
      // what you type
      const bx = d.shake > 0 ? rand(-3, 3) : 0;
      c.fillStyle = 'rgba(5,3,15,.8)'; c.fillRect(cx - 90 + bx, BASE + 6, 180, 16);
      text(c, '> ' + (d.buf || '') + (Math.floor(g.t * 2) % 2 ? '_' : ''), cx - 84 + bx, BASE + 18, { size: 8, color: d.shake > 0 ? '#ff5470' : '#aaec54' });
      if (inp && g.state === 'play' && document.activeElement !== inp) text(c, S('Коснись, чтобы печатать', 'Tap to type', 'Yazmak için dokun'), g.W / 2, 120, { size: 10, align: 'center', color: '#ffff55' });
    },
  }));
  // phones have no keys: a field under the game opens the on-screen keyboard
  if (matchMedia('(pointer: coarse)').matches) {
    inp = document.createElement('input');
    Object.assign(inp, { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: S('Печатай здесь…', 'Type here…', 'Buraya yaz…') });
    inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off'); inp.setAttribute('enterkeyhint', 'done');
    Object.assign(inp.style, { display: 'block', width: '100%', boxSizing: 'border-box', font: '16px "Press Start 2P", monospace', padding: '10px 12px', margin: '6px 0 10px', borderRadius: '10px', border: '2px solid #7a5cc7', background: '#120c24', color: '#aaec54' });
    const box = view.querySelector('.gbox'); box.after(inp);
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && G) { setBuf(G.data, ''); e.preventDefault(); } });
    inp.addEventListener('input', () => {
      if (!G || G.state !== 'play') { inp.value = ''; return; }
      const v = norm(inp.value), d = G.data;
      if (v.length >= d.buf.length && v.startsWith(d.buf)) { for (const ch of v.slice(d.buf.length)) typeChar(G, ch); }
      else { d.buf = ''; for (const ch of v) if (!typeChar(G, ch, true)) break; } // erased or replaced by the keyboard's suggestion: check it again, quietly
      if (norm(inp.value) !== d.buf) inp.value = d.buf;
    });
    view.querySelector('canvas').addEventListener('pointerdown', () => { if (G && G.state === 'play') inp.focus({ preventScroll: true }); });
  }
  return stop;
  function mult(d) { return Math.min(4, 1 + Math.floor((d.combo || 0) / 5)); }
  function setBuf(d, v) { d.buf = v; if (inp && norm(inp.value) !== v) inp.value = v; }
  function typeChar(g, ch, quiet) {
    const d = g.data, nb = d.buf + norm(ch);
    if (ch === ' ' && !d.buf) return false;
    const hits = d.list.filter(w => w.n.startsWith(nb));
    if (!hits.length) { if (!quiet) { d.combo = 0; d.shake = 0.25; g.sfx('error'); } setBuf(d, d.buf); return false; }
    setBuf(d, nb); if (!quiet) g.sfx('tick');
    const w = hits.find(w => w.n === nb);
    if (!w) return true;
    // a whole word: the cannon fires
    w.dead = true; d.words++; d.combo++;
    const pts = w.t.length * mult(d);
    g.score += pts; setBuf(d, '');
    d.beams.push({ x: w.x + 30, y: w.y - 4, t: 0.2 });
    g.sfx('shoot'); g.burst(w.x + 30, w.y - 4, 20, '#ffd23f', 100); g.float(w.x + 30, w.y - 14, '+' + pts, '#ffff55');
    if (w.kind === 'freeze') { d.freeze = 4; g.sfx('power'); g.float(g.W / 2, 90, S('Заморозка!', 'Freeze!', 'Dondur!'), '#9ad8ff'); }
    if (w.kind === 'bomb') { for (const o of d.list) if (!o.dead) { o.dead = true; d.words++; g.score += o.t.length; g.burst(o.x + 30, o.y - 4, 16, '#ff9a3c', 100); } g.sfx('boom'); g.shake(7, 0.4); }
    if (w.kind === 'heal') { g.lives = Math.min(5, g.lives + 1); g.sfx('power'); g.float(g.W / 2, 90, '+♥', '#ff7aa8'); }
    return true;
  }
}

// ===================================================================== quick draw
export function duel(view, meta) {
  fitTitle(view);
  const RIVALS = ['radioactive_zombie', 'wastes_stalker', 'frost_skeleton', 'meteor_thrower', 'irradiated_brute', 'radioactive_creeper', 'glowhorn', 'temple_guardian'];
  const BOSSES = ['titan_golem', 'void_tyrant'];
  const FAKE = () => S(pick(['ОГУРЕЦ!', 'ОГОНЁК?', 'ОГО!', 'ОГОРОД!', 'ОГРОМНО!', 'ОГОНЬ?']), pick(['FIRM!', 'FINE!', 'FIVE!', 'FIRE?', 'HIRE!', 'FIR!']), pick(['ATEŞLİ?', 'ATA!', 'AŞK!', 'ATLA!', 'ATEŞ?', 'ATEŞÇİ!']));
  return game(view, meta, goalWatch({
    lives: 3,
    help: ['Жди «ОГОНЬ!» и только тогда жми пробел/клик/касание. Раньше — промах. С третьей победы противник хитрит: «ОГУРЕЦ!» — это не «ОГОНЬ!». Каждый пятый — босс (победа даёт сердце). Твоя реакция — в миллисекундах.',
      'Wait for "FIRE!" and only then press space/click/tap. Too early is a miss. From the third win the rival plays tricks: "FIRM!" is not "FIRE!". Every fifth is a boss (beating it gives a heart). Your reaction is shown in milliseconds.',
      '"ATEŞ!" yazısını bekle, sonra boşluk/tıkla/dokun. Erken: ıska. Üçüncü galibiyetten sonra rakip hile yapar: "ATA!" "ATEŞ!" değildir. Her beşinci bir patron (yenince kalp). Tepkin milisaniyeyle.'],
    pointer: false,
    score: g => g.score,
    hud: g => [S('Побед', 'Wins', 'Galibiyet') + ' ' + g.score, g.data.boss ? S('БОСС', 'BOSS', 'PATRON') : '', '♥'.repeat(Math.max(0, g.lives))],
    start(g) { DBG(g); g.data.bestMs = mem('duel').ms || null; next(g); onScreen(view); },
    update(g, dt) {
      const d = g.data;
      d.t -= dt; d.flash = Math.max(0, (d.flash || 0) - dt); d.beam = Math.max(0, (d.beam || 0) - dt);
      const shot = g.pressed.jump || g.pressed.fire;
      if (d.phase === 'walk') { d.rx = Math.max(d.stand, d.rx - 150 * dt); if (d.rx <= d.stand) { d.phase = 'wait'; d.t = rand(1.3, 3.4); } return; }
      if (d.phase === 'wait') {
        if (d.fake) { d.fake.t -= dt; if (d.fake.t <= 0) d.fake = null; }
        else if (d.fakes > 0 && d.t > 0.7 && Math.random() < dt * 0.9) { d.fakes--; d.fake = { s: FAKE(), t: 0.55 }; g.sfx('tick'); }
        if (shot) { lose(g, d.fake ? S('Это был не «ОГОНЬ»!', 'That wasn\'t "FIRE"!', 'O "ATEŞ" değildi!') : S('Рано!', 'Too early!', 'Erken!')); return; }
        if (d.t <= 0) { d.phase = 'fire'; d.fake = null; d.t = d.react; d.t0 = performance.now(); d.flash = 0.12; g.sfx('select'); note(84, 0.25, { type: 'square', vol: 0.12 }); }
      } else if (d.phase === 'fire') {
        if (shot) {
          const ms = Math.round(performance.now() - d.t0);
          d.phase = 'after'; d.t = 1.5; g.score++; d.ms = ms; d.won = true;
          d.msg = S('Попал! ', 'Hit! ', 'Vurdun! ') + ms + S(' мс', ' ms', ' ms');
          if (!d.bestMs || ms < d.bestMs) { d.bestMs = ms; mem('duel', { ms }); if (g.score > 1) d.msg += S(' — рекорд!', ' — record!', ' — rekor!'); }
          g.sfx('shoot'); g.shake(3, 0.15); g.burst(d.rx + 42, 186, 26, '#aaec54', 120); d.beam = 0.15;
          if (d.boss) { g.lives = Math.min(5, g.lives + 1); g.float(g.W / 2, 120, S('Босс повержен! +♥', 'Boss down! +♥', 'Patron düştü! +♥'), '#ff7aa8'); g.sfx('win'); }
          return;
        }
        if (d.t <= 0) { lose(g, S('Не успел… ', 'Too slow… ', 'Yavaş… ') + Math.round(d.react * 1000) + S(' мс', ' ms', ' ms'), true); }
      } else if (d.t <= 0) next(g);
    },
    draw(g, c) {
      const d = g.data;
      c.drawImage(painted('duel-bg', g.W, g.H, k => {
        const gr = k.createLinearGradient(0, 0, 0, 200); gr.addColorStop(0, '#2a1650'); gr.addColorStop(0.6, '#c2456a'); gr.addColorStop(1, '#ffb45a'); k.fillStyle = gr; k.fillRect(0, 0, g.W, 210);
        for (let y = -26; y <= 26; y += 2) for (let x = -26; x <= 26; x += 2) if (x * x + y * y <= 26 * 26) { k.fillStyle = y > 8 ? '#ff9a3c' : '#ffd23f'; k.fillRect(240 + x, 176 + y, 2, 2); }
        for (let x = 0; x < g.W; x += 8) { const h = 26 + Math.sin(x * 0.02) * 14 + Math.sin(x * 0.07) * 6; k.fillStyle = '#4a2350'; k.fillRect(x, 208 - h, 8, h + 4); }
        for (let x = 0; x < g.W; x += 16) { k.drawImage(tile('wastes_grass', 16, 1 + (x / 16) % 3), x, 206); k.drawImage(tile('dirt', 16, 1 + (x / 16) % 3), x, 222); k.drawImage(tile('dirt', 16, 2 + (x / 16) % 3), x, 238); k.drawImage(tile('dirt', 16, 3), x, 254); }
        k.fillStyle = 'rgba(0,0,0,.25)'; k.fillRect(0, 222, g.W, 48);
      }), 0, 0);
      for (const [x, s] of [[34, 22], [420, 18], [300, 14]]) img(c, icon('radiant_short_grass'), x, 206 - s + 4, s);
      if (!d.id) return;
      // you, with the cosmic blaster
      hero(c, 104, 205, 2, 1);
      img(c, icon('cosmic_blaster'), 112, 170, 26);
      if (d.beam > 0) { c.strokeStyle = '#aaec54'; c.lineWidth = 3; c.beginPath(); c.moveTo(136, 180); c.lineTo(d.rx + 40, 180); c.stroke(); c.lineWidth = 1; }
      // the rival walks in, then waits
      const sz = d.boss ? 104 : 84, frame = d.phase === 'walk' ? Math.floor(g.t * 8) % 4 : 4;
      const down = d.phase === 'after' && d.won;
      c.save(); if (down) { c.translate(d.rx + sz / 2, 206); c.rotate(Math.min(1.4, (1.5 - d.t) * 4)); c.translate(-(d.rx + sz / 2), -206); }
      drawMob(c, d.id, frame, d.rx, 206 - sz, sz, d.phase === 'walk', down ? 0.7 : 1);
      c.restore();
      if (d.boss && !down) img(c, icon('abyss_crown'), d.rx + sz / 2 - 10, 206 - sz - 14, 20);
      if (d.flash > 0) { c.fillStyle = `rgba(255,255,255,${d.flash * 3})`; c.fillRect(0, 0, g.W, g.H); }
      // the sign
      if (d.phase === 'fire') text(c, S('ОГОНЬ!', 'FIRE!', 'ATEŞ!'), g.W / 2, 92, { size: 24, align: 'center', color: '#ff2b4a' });
      else if (d.phase === 'wait') text(c, d.fake ? d.fake.s : '…', g.W / 2, 92, { size: 24, align: 'center', color: d.fake ? '#ff2b4a' : '#fff' });
      else if (d.phase === 'after') text(c, d.msg || '', g.W / 2, 92, { size: 12, align: 'center', color: d.won ? '#aaec54' : '#ffff55' });
      else if (d.phase === 'walk') text(c, d.boss ? S('Босс выходит на дуэль!', 'A boss steps up!', 'Patron geliyor!') : S('Новый соперник', 'A new rival', 'Yeni rakip'), g.W / 2, 92, { size: 10, align: 'center', color: '#ffff55' });
      text(c, S('соперник: ', 'rival: ', 'rakip: ') + Math.round(d.react * 1000) + S(' мс', ' ms', ' ms'), g.W - 10, 46, { size: 8, align: 'right', color: '#ffd9a8' });
      if (d.bestMs) text(c, S('твоя лучшая реакция: ', 'your best reaction: ', 'en iyi tepkin: ') + d.bestMs + S(' мс', ' ms', ' ms'), 10, 46, { size: 8, color: '#aaec54' });
    },
  }));
  function lose(g, msg, slow) {
    const d = g.data;
    d.phase = 'after'; d.t = 1.5; d.msg = msg; d.won = false; d.fake = null; g.lives--;
    g.sfx(slow ? 'hurt' : 'error'); g.shake(6, 0.3);
    if (g.lives <= 0) g.over();
  }
  function next(g) {
    const d = g.data, w = g.score, boss = w > 0 && (w + 1) % 5 === 0;
    Object.assign(d, { phase: 'walk', boss, id: boss ? pick(BOSSES) : pick(RIVALS.filter(x => x !== d.id)), react: clamp(0.62 - w * 0.025, 0.3, 0.62) * (boss ? 0.85 : 1), msg: '', fake: null, won: false, beam: 0,
      fakes: w >= 2 ? (Math.random() < Math.min(0.75, 0.3 + w * 0.05) ? 1 + (w >= 8 && Math.random() < 0.4 ? 1 : 0) : 0) : 0, rx: g.W + 10, stand: g.W - 140 - (boss ? 10 : 0) });
  }
}

// ===================================================================== shooting gallery
export function gallery(view, meta) {
  fitTitle(view);
  const T0 = 60, AMMO = 6, RAILS = [{ y: 104, dir: 1, sz: 40 }, { y: 166, dir: -1, sz: 48 }, { y: 228, dir: 1, sz: 56 }];
  const FOES = ['radioactive_zombie', 'wastes_stalker', 'frost_skeleton', 'meteor_thrower', 'radioactive_creeper', 'glowhorn', 'irradiated_brute', 'temple_guardian'];
  const CRATE = { x: 4, y: 270 - 44, w: 40, h: 40 }; // bottom left: the site's toasts pop up at the bottom right
  let GG = null;
  const popTop = o => 246 - o.sz * 0.95 * Math.min(1, o.t / 0.15) * (o.t > o.stay - 0.2 ? Math.max(0, (o.stay - o.t) / 0.2) : 1);
  const stop = game(view, meta, goalWatch({
    lives: 0,
    help: ['Стреляй кликом/касанием. Мобы едут по трём полкам, дальние меньше и дороже. Попадания подряд — множитель до ×5, промах его сбрасывает. 6 патронов: R, правая кнопка, ящик или клик без патронов — перезарядка. Звезда титана — +3 секунды. Маленького титана не трогай!',
      'Shoot with a click/tap. Mobs ride three shelves; far ones are smaller and worth more. Hits in a row give up to ×5, a miss resets it. 6 shots: R, right click, the crate or a click with no ammo reloads. The titan star: +3 seconds. Leave the little titan alone!',
      'Tıkla/dokun ve vur. Yaratıklar üç rafta gider; uzaktakiler küçük ve değerli. Art arda isabet ×5\'e kadar çarpan, ıska sıfırlar. 6 mermi: R, sağ tık, sandık ya da mermisiz tık doldurur. Titan yıldızı: +3 saniye. Küçük titana dokunma!'],
    score: g => g.score,
    hud: g => { const d = g.data; return [S('Счёт', 'Score', 'Skor') + ' ' + g.score, Math.max(0, Math.ceil(d.left ?? T0)) + ' s', '×' + mult(d) + (d.reload > 0 ? S(' перезарядка', ' reloading', ' dolduruluyor') : '')]; },
    start(g) {
      DBG(g); GG = g;
      Object.assign(g.data, { tg: [], ammo: AMMO, reload: 0, next: 0.4, left: T0, combo: 0, holes: [], star: null, sinceStar: 0, shots: 0, hits: 0, flash: 0 });
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data, t = g.t, ramp = clamp(t / 50, 0, 1);
      d.left -= dt; d.flash = Math.max(0, d.flash - dt);
      if (d.left <= 0) { d.left = 0; g.over(true); return; }
      if (d.reload > 0) { d.reload -= dt; if (d.reload <= 0) { d.ammo = AMMO; g.sfx('select'); } }
      if (g.pressed.r && d.reload <= 0 && d.ammo < AMMO) startReload(g);
      // targets enter on the shelves; later more of them, faster, and pop-ups
      d.next -= dt; d.sinceStar += dt;
      if (d.next <= 0) {
        const r = Math.random();
        if (r < 0.18 && t > 6) { // a pop-up behind the counter
          const id = Math.random() < 0.2 ? 'little_titan' : pick(FOES), sz = 50;
          d.tg.push({ id, pop: true, x: rand(56, 410), y: 262, sz, t: 0, stay: rand(1.1, 1.5) - ramp * 0.4, friend: id === 'little_titan' });
        } else {
          const ri = irand(0, 2), R = RAILS[ri], id = Math.random() < 0.13 ? 'little_titan' : pick(FOES);
          d.tg.push({ id, rail: ri, x: R.dir > 0 ? -R.sz : 480, y: R.y, sz: R.sz, vx: R.dir * rand(45, 70) * (1 + ramp * 0.9), t: 0, friend: id === 'little_titan' });
        }
        d.next = rand(0.55, 0.95) - ramp * 0.3;
      }
      if (!d.star && d.sinceStar > 11 && Math.random() < dt * 0.5) { d.star = { x: -20, y: 70, t: 0 }; d.sinceStar = 0; }
      if (d.star) { d.star.t += dt; d.star.x += 190 * dt; d.star.y = 66 + Math.sin(d.star.t * 5) * 14; if (d.star.x > 500) d.star = null; }
      for (const o of d.tg) { o.t += dt; if (o.vx) o.x += o.vx * dt; }
      d.tg = d.tg.filter(o => !o.dead && (o.pop ? o.t < o.stay : o.x > -70 && o.x < 550));
      // shooting
      const right = g.ptr.clicked && g.ptr.button === 2;
      if (g.ptr.clicked) {
        const inCrate = g.ptr.x <= CRATE.x + CRATE.w + 4 && g.ptr.y >= CRATE.y - 4;
        if (inCrate || right) { if (d.reload <= 0 && d.ammo < AMMO) startReload(g); }
        else if (d.reload > 0) g.sfx('tick');
        else if (d.ammo <= 0) startReload(g);
        else shoot(g, g.ptr.x, g.ptr.y);
      }
      for (const h of d.holes) h.t -= dt;
      d.holes = d.holes.filter(h => h.t > 0);
    },
    draw(g, c) {
      const d = g.data;
      c.drawImage(painted('gallery-bg', g.W, g.H, k => {
        for (let y = 0; y < g.H; y += 16) for (let x = 0; x < g.W; x += 16) k.drawImage(tile('wood', 16, 1 + ((x + y) / 16) % 3), x, y);
        for (const R of RAILS) { k.fillStyle = 'rgba(255,236,200,.22)'; k.fillRect(0, R.y - R.sz - 4, g.W, R.sz + 4); }
        for (let x = 0; x < g.W; x += 24) { k.fillStyle = (x / 24) % 2 ? '#3a1a50' : '#8a1a36'; k.fillRect(x, 0, 24, 24); k.beginPath(); k.arc(x + 12, 24, 12, 0, Math.PI); k.fill(); }
        for (const R of RAILS) { for (let x = 0; x < g.W; x += 8) k.drawImage(tile('plate', 8, 1 + (x / 8) % 3), x, R.y); k.fillStyle = 'rgba(0,0,0,.3)'; k.fillRect(0, R.y + 8, g.W, 3); }
        for (let x = 0; x < g.W; x += 16) { k.drawImage(tile('wood', 16, 2), x, 246); k.drawImage(tile('wood', 16, 3), x, 262); }
        k.fillStyle = '#5a3a1a'; k.fillRect(0, 244, g.W, 3);
      }), 0, 0);
      if (!d.tg) return;
      for (const h of d.holes) { c.globalAlpha = Math.min(1, h.t); c.fillStyle = '#1a0c04'; c.fillRect(h.x - 1, h.y - 1, 3, 3); c.globalAlpha = 1; }
      // pop-ups first (behind the counter), then the shelves
      for (const o of d.tg) {
        if (o.pop) { c.save(); c.beginPath(); c.rect(0, 150, g.W, 96); c.clip(); drawMob(c, o.id, 4, o.x, popTop(o), o.sz); c.restore(); }
        else {
          const fr = Math.floor(o.t * 7) % 4;
          drawMob(c, o.id, fr, o.x, o.y - o.sz + 2, o.sz, o.vx < 0);
        }
        if (o.friend) text(c, '♥', o.x + o.sz / 2, (o.pop ? popTop(o) : o.y - o.sz) + 2, { size: 8, align: 'center', color: '#ff7aa8' });
      }
      for (const o of d.tg) if (o.pop) { c.drawImage(painted('gallery-counter', g.W, 24, k => { for (let x = 0; x < g.W; x += 16) { k.drawImage(tile('wood', 16, 2), x, 0); k.drawImage(tile('wood', 16, 3), x, 16); } k.fillStyle = '#5a3a1a'; k.fillRect(0, 0, g.W, 3); }), 0, 244); break; }
      if (d.star) { c.fillStyle = 'rgba(255,210,63,.3)'; c.beginPath(); c.arc(d.star.x, d.star.y, 15, 0, 7); c.fill(); img(c, icon('titan_star'), d.star.x - 12, d.star.y - 12, 24); }
      // ammo and the crate
      for (let i = 0; i < AMMO; i++) { c.globalAlpha = i < d.ammo ? 1 : 0.2; img(c, icon('meteor_arrow'), CRATE.x + CRATE.w + 6 + i * 14, g.H - 22, 16); }
      c.globalAlpha = 1;
      img(c, icon('bunker_chest'), CRATE.x, CRATE.y, CRATE.w);
      if (d.ammo === 0 || d.reload > 0) { const k = d.reload > 0 ? 1 - d.reload / 0.85 : 0; c.fillStyle = '#ffd23f'; c.fillRect(CRATE.x, CRATE.y - 6, Math.round(CRATE.w * k), 3); if (d.reload <= 0 && Math.floor(g.t * 4) % 2) text(c, 'R', CRATE.x + CRATE.w / 2, CRATE.y - 10, { size: 8, align: 'center', color: '#ffd23f' }); }
      if (d.combo >= 3) text(c, S('серия ', 'streak ', 'seri ') + d.combo, g.W / 2, 44, { size: 8, align: 'center', color: d.combo >= 12 ? '#ffd23f' : '#aaec54' });
      // the crosshair where the pointer is
      if (g.state === 'play') {
        const x = Math.round(g.ptr.x), y = Math.round(g.ptr.y);
        c.strokeStyle = d.flash > 0 ? '#ffd23f' : '#ff2b4a'; c.lineWidth = 1;
        c.beginPath(); c.arc(x + 0.5, y + 0.5, 7, 0, 7); c.moveTo(x - 11, y + 0.5); c.lineTo(x - 3, y + 0.5); c.moveTo(x + 4, y + 0.5); c.lineTo(x + 12, y + 0.5); c.moveTo(x + 0.5, y - 11); c.lineTo(x + 0.5, y - 3); c.moveTo(x + 0.5, y + 4); c.lineTo(x + 0.5, y + 12); c.stroke();
        c.fillStyle = '#ff2b4a'; c.fillRect(x, y, 1, 1);
      }
    },
  }));
  const cv = view.querySelector('canvas');
  if (cv) {
    cv.style.cursor = 'none';
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => { if (GG) GG.ptr.button = e.button; });
  }
  return stop;
  function mult(d) { return Math.min(5, 1 + Math.floor((d.combo || 0) / 4)); }
  function startReload(g) { g.data.reload = 0.85; g.sfx('click'); }
  function box(o) { // the mob's real outline in its picture: a shot must land on the mob, not on the empty corner of its frame
    const fr = o.pop ? 4 : Math.floor(o.t * 7) % 4, b = mobBox(o.id, fr), top = o.pop ? popTop(o) : o.y - o.sz + 2;
    let x0 = b[0], x1 = b[2]; if (!o.pop && o.vx < 0) { x0 = 1 - b[2]; x1 = 1 - b[0]; }
    return { x: o.x + x0 * o.sz - 3, y: top + b[1] * o.sz - 3, w: (x1 - x0) * o.sz + 6, h: (b[3] - b[1]) * o.sz + 6 };
  }
  function shoot(g, x, y) {
    const d = g.data;
    d.ammo--; d.shots++; d.flash = 0.08; g.sfx('shoot');
    if (d.star && Math.hypot(x - d.star.x, y - d.star.y) < 16) { d.left += 3; g.score += 25; d.combo++; d.hits++; g.burst(d.star.x, d.star.y, 24, '#ffd23f', 130); g.float(d.star.x, d.star.y - 16, '+3 s +25', '#ffd23f'); g.sfx('power'); d.star = null; return; }
    // the front-most target under the crosshair (pop-ups are in front)
    const hits = d.tg.filter(o => { if (o.dead) return false; const B = box(o); if (o.pop && y > 246) return false; return x >= B.x && x <= B.x + B.w && y >= B.y && y <= B.y + B.h; });
    const o = hits.sort((a, b) => (b.pop ? 1 : 0) - (a.pop ? 1 : 0) || (b.rail ?? 3) - (a.rail ?? 3))[0];
    if (!o) { d.combo = 0; d.holes.push({ x, y, t: 3 }); g.burst(x, y, 4, '#8a6a4a', 40, 0.3); return; }
    o.dead = true;
    const cx = o.x + o.sz / 2, cy = (o.pop ? popTop(o) + o.sz / 2 : o.y - o.sz / 2);
    if (o.friend) { d.combo = 0; g.score = Math.max(0, g.score - 10); g.sfx('error'); g.shake(4, 0.2); g.float(cx, cy - 10, S('Малыш! -10', 'The little one! -10', 'Küçük! -10'), '#ff5470'); return; }
    d.combo++; d.hits++;
    const p = Math.round(480 / o.sz) * mult(d);
    g.score += p; g.burst(cx, cy, 14, '#ffd23f', 100); g.float(cx, cy - 12, '+' + p, p >= 30 ? '#ffd23f' : '#ffff55'); g.sfx('hit');
  }
}

// ===================================================================== odd one out
export function oddone(view, meta) {
  fitTitle(view);
  const BASE = ['meteorite', 'luminite', 'moonstone', 'amber', 'blood_crystal', 'stardust', 'star_core', 'titan_energy', 'void_shard', 'cloud_candy', 'radioactive_apple', 'star_candy', 'geiger_counter', 'communicator', 'floppy_disk', 'gift_box', 'magnet', 'repair_kit', 'cryo_grenade', 'star_grenade', 'titanchik', 'abyss_crown', 'tyrant_heart'];
  const PAIRS = [['bright_cloud', 'dark_cloud'], ['star_helmet', 'meteor_helmet'], ['glowshroom_blue', 'glowshroom_pink'], ['glowshroom_pink', 'glowshroom_gold'], ['blue_sofa', 'cyan_sofa'], ['red_armchair', 'orange_armchair'], ['lime_curtain', 'green_curtain'], ['meteorite_bricks', 'moon_rock_bricks'], ['luminite_ore', 'moonstone_ore'], ['meteor_arrow', 'titan_arrow'], ['iron_titan_armor', 'gold_titan_armor'], ['memory_card', 'memory_card_big'], ['camera', 'camera_night'], ['hazmat_helmet', 'plate_helmet'], ['star_quartz_bricks', 'stardust_bricks'], ['star_boots', 'meteor_boots'], ['meteor_hammer', 'gravity_hammer'], ['star_blade', 'cryo_blade']];
  const TOOLS = ['meteor_hammer', 'gravity_hammer', 'star_blade', 'void_scythe', 'meteor_spear', 'cryo_blade', 'atomic_dagger', 'plasma_drill', 'star_paxel', 'moon_boomerang', 'mega_bow', 'ion_rifle', 'meteor_arrow', 'titan_arrow', 'gravity_hook'];
  const MOBL = ['titan_golem', 'radioactive_zombie', 'irradiated_brute', 'wastes_stalker', 'frost_skeleton', 'radioactive_creeper', 'glowhorn', 'meteor_thrower', 'temple_guardian'];
  const TIP = [null, ['Найди другой предмет', 'Find the other item', 'Farklı eşyayı bul'], ['Найди похожий, но другой', 'Find the look-alike', 'Benzeri bul'], ['Один смотрит в другую сторону', 'One faces the other way', 'Biri öbür yana bakıyor'], ['Один чуть-чуть другой', 'One is just a bit different', 'Biri azıcık farklı']];
  const BTN = { x: 3, y: 270 - 38, w: 34, h: 34 };
  return game(view, meta, goalWatch({
    lives: 3,
    help: ['Найди и кликни/коснись то, что отличается. Сначала другой предмет, потом похожий, потом повёрнутый — поле растёт, время сокращается. Три быстрые находки подряд — сердце. Металлоискатель (H или кнопка слева внизу) подсвечивает столбец; новый — за каждые 8 находок.',
      'Find and click/tap the one that is different. First another item, then a look-alike, then a turned one: the field grows, the time shrinks. Three quick finds in a row give a heart. The metal detector (H or the button at the bottom left) lights up the column; a new one every 8 finds.',
      'Farklı olanı bul ve tıkla/dokun. Önce başka eşya, sonra benzeri, sonra döndürülmüşü: alan büyür, süre kısalır. Art arda üç hızlı bulgu kalp verir. Metal dedektörü (H ya da sol alttaki düğme) sütunu aydınlatır.'],
    keys: { KeyH: 'hint' },
    score: g => g.score,
    hud: g => { const d = g.data; return [S('Найдено', 'Found', 'Bulunan') + ' ' + g.score, Math.max(0, d.left || 0).toFixed(1) + ' s', '♥'.repeat(Math.max(0, g.lives))]; },
    start(g) { DBG(g); Object.assign(g.data, { hints: 1, hintT: 0, fast: 0, reveal: null, wrong: -1, wrongT: 0 }); round(g); onScreen(view); },
    update(g, dt) {
      const d = g.data;
      d.hintT = Math.max(0, d.hintT - dt); d.wrongT = Math.max(0, d.wrongT - dt);
      if (d.reveal) { d.reveal.t -= dt; if (d.reveal.t <= 0) { const ok = d.reveal.ok; d.reveal = null; if (g.lives <= 0) { g.over(); return; } round(g, ok); } return; }
      d.left -= dt; d.took += dt;
      if (d.left <= 0) { g.lives--; d.fast = 0; g.sfx('hurt'); g.shake(4, 0.2); d.reveal = { t: 1.1, ok: false }; return; }
      const hint = g.pressed.hint || (g.ptr.clicked && g.ptr.x >= BTN.x && g.ptr.x <= BTN.x + BTN.w && g.ptr.y >= BTN.y && g.ptr.y <= BTN.y + BTN.h);
      if (hint) { if (d.hints > 0 && d.hintT <= 0) { d.hints--; d.hintT = 1.6; g.sfx('select'); } else g.sfx('tick'); return; }
      if (!g.ptr.clicked) return;
      const cx = Math.floor((g.ptr.x - d.ox) / d.cs), cy = Math.floor((g.ptr.y - d.oy) / d.cs);
      if (cx < 0 || cy < 0 || cx >= d.n || cy >= d.m) return;
      const i = cy * d.n + cx;
      if (i === d.odd) {
        g.score++; g.sfx('coin');
        const x = d.ox + (cx + 0.5) * d.cs, y = d.oy + (cy + 0.5) * d.cs;
        g.burst(x, y, 14, '#aaec54', 90);
        if (d.took < 2) { d.fast++; if (d.fast >= 3) { d.fast = 0; if (g.lives < 3) { g.lives++; g.float(x, y - 16, S('Быстро! +♥', 'Quick! +♥', 'Hızlı! +♥'), '#ff7aa8'); g.sfx('power'); } } } else d.fast = 0;
        if (g.score % 8 === 0 && d.hints < 2) { d.hints++; g.float(40, BTN.y - 6, S('+1 поиск', '+1 scan', '+1 tarama'), '#45c4ff'); }
        d.reveal = { t: 0.35, ok: true };
      } else { g.lives--; d.fast = 0; d.wrong = i; d.wrongT = 0.5; g.sfx('error'); g.shake(4, 0.2); if (g.lives <= 0) d.reveal = { t: 1.1, ok: false }; }
    },
    draw(g, c) {
      const d = g.data;
      c.drawImage(painted('odd-bg', g.W, g.H, k => { for (let y = 0; y < g.H; y += 16) for (let x = 0; x < g.W; x += 16) k.drawImage(tile('plate', 16, 1 + ((x + y) / 16) % 3), x, y); k.fillStyle = 'rgba(14,9,32,.78)'; k.fillRect(0, 0, g.W, g.H); }), 0, 0);
      if (!d.cells) return;
      for (let k = 0; k < d.cells.length; k++) {
        const cx = k % d.n, cy = Math.floor(k / d.n), x = d.ox + cx * d.cs, y = d.oy + cy * d.cs, C = d.cells[k];
        const showOdd = d.reveal && k === d.odd, bad = d.wrong === k && d.wrongT > 0;
        c.fillStyle = bad ? '#7a1a2a' : showOdd ? (d.reveal.ok ? '#2f6a1e' : '#6a5a1e') : (cx + cy) % 2 ? '#1f1840' : '#271f4f';
        c.fillRect(x + 1, y + 1, d.cs - 2, d.cs - 2);
        if (d.hintT > 0 && cx === d.odd % d.n) { c.fillStyle = `rgba(69,196,255,${0.18 + 0.12 * Math.sin(g.t * 12)})`; c.fillRect(x + 1, y + 1, d.cs - 2, d.cs - 2); }
        const s = (d.cs - 8) * (C.scale || 1), mx = x + d.cs / 2, my = y + d.cs / 2;
        if (C.mob) drawMob(c, C.id, C.frame, mx - (d.cs - 4) / 2, my - (d.cs - 4) / 2, d.cs - 4, C.flip);
        else { c.save(); c.translate(mx, my); c.rotate(C.rot || 0); c.scale(C.flip ? -1 : 1, 1); img(c, icon(C.id), -s / 2, -s / 2, s); c.restore(); }
        if (showOdd) { c.strokeStyle = d.reveal.ok ? '#aaec54' : '#ffd23f'; c.lineWidth = 2; c.strokeRect(x + 2, y + 2, d.cs - 4, d.cs - 4); c.lineWidth = 1; }
      }
      // the tip, the time bar and the metal detector
      text(c, S(...TIP[d.tier]), g.W / 2, 42, { size: 8, align: 'center', color: '#c9b8ff' });
      c.fillStyle = '#120a26'; c.fillRect(40, g.H - 6, g.W - 80, 3); c.fillStyle = d.left < 2 ? '#ff5470' : '#aaec54'; c.fillRect(40, g.H - 6, Math.round((g.W - 80) * clamp(d.left / d.total, 0, 1)), 3);
      c.globalAlpha = d.hints > 0 ? 1 : 0.3; c.fillStyle = '#120a26'; c.fillRect(BTN.x, BTN.y, BTN.w, BTN.h); c.strokeStyle = '#45c4ff'; c.strokeRect(BTN.x + 0.5, BTN.y + 0.5, BTN.w - 1, BTN.h - 1); img(c, icon('metal_detector'), BTN.x + 3, BTN.y + 3, 28); c.globalAlpha = 1;
      text(c, String(d.hints), BTN.x + BTN.w - 2, BTN.y + 10, { size: 8, color: '#45c4ff', align: 'right' });
    },
  }));
  function round(g) {
    const d = g.data, s = g.score;
    d.tier = s < 4 ? 1 : s < 9 ? 2 : s < 15 ? 3 : 4;
    d.n = clamp(3 + Math.floor(s / 3), 3, 9); d.m = clamp(Math.round(d.n * 0.56), 2, 5);
    d.cs = Math.min(Math.floor((g.W - 60) / d.n), Math.floor((g.H - 62) / d.m));
    d.ox = Math.round(40 + (g.W - 50 - d.cs * d.n) / 2); d.oy = Math.round(46 + (g.H - 56 - d.cs * d.m) / 2);
    d.odd = irand(0, d.n * d.m - 1);
    const mob = s % 4 === 3;
    let A, B;
    if (mob) {
      const a = pick(MOBL);
      if (d.tier <= 2) { A = { mob: true, id: a, frame: 4 }; B = { mob: true, id: pick(MOBL.filter(x => x !== a)), frame: 4 }; }
      else { A = { mob: true, id: a, frame: 0 }; B = { mob: true, id: a, frame: 0, flip: true }; }
    } else if (d.tier === 1) { const a = pick(BASE); A = { id: a }; B = { id: pick(BASE.filter(x => x !== a)) }; }
    else if (d.tier === 2) { const p = pick(PAIRS), sw = Math.random() < 0.5; A = { id: p[sw ? 1 : 0] }; B = { id: p[sw ? 0 : 1] }; }
    else if (d.tier === 3) { const a = pick(TOOLS); A = { id: a }; B = { id: a, flip: true }; }
    else { const r = Math.random(); if (r < 0.4) { const a = pick(TOOLS); A = { id: a }; B = { id: a, rot: Math.PI }; } else if (r < 0.7) { const a = pick(BASE); A = { id: a }; B = { id: a, scale: 0.72 }; } else { const a = pick(TOOLS); A = { id: a }; B = { id: a, flip: true }; } }
    d.cells = Array.from({ length: d.n * d.m }, (_, i) => (i === d.odd ? B : A));
    d.total = d.left = clamp(9 - s * 0.22, 3.2, 9) + (mob ? 1 : 0);
    d.took = 0; d.wrong = -1;
  }
}
