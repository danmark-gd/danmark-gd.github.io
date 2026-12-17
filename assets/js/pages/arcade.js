// The old arcade, reworked on 16→17.12.2026: the cannon, the luminite glove and the starfall now run on the site's game
// kit and look like the mod (its item icons, its mobs, block tiles, the visitor's own head). The owner asked to keep what
// he liked and only change the looks, and to give every game something that makes you want one more try. So the cannon
// still aims by dragging from the barrel and its shell still flies like an arrow (gravity 0.05, drag 0.99), the glove
// still charges 8..32 blocks and reels in, the sword still bats the meteorites back; and on top: waves that march on the
// cannon with a titan every fifth wave and one new mode per wave; the glove's combo and enchanted books to catch; the
// meteor thrower on its cloud that a perfect bat sends its meteorite back into. Ticks are the game's (20 a second, drawn
// smoothly between them); distances are blocks.
import { el, store, count, achieve } from '../core.js';
import { game, S, rand, pick, clamp, text, img } from '../kit.js';
import { icon, drawMob, tile, playerHead } from '../sprites.js';
import { gameById } from '../gamelist.js';

export function best(id) { return store.get('best', {})[id]; }
export function setBest(id, v, lower = false) {
  const b = store.get('best', {});
  if (b[id] == null || (lower ? v < b[id] : v > b[id])) { b[id] = v; store.set('best', b); return true; }
  return false;
}

// ------------------------------------------------------------------ shared bits
const lerp = (a, b, k) => a + (b - a) * k;
/** Runs the game's 20 ticks a second inside the kit's frames; returns the fraction of the next tick (for smooth drawing). */
function ticks(d, dt, tick) {
  d.acc = (d.acc || 0) + dt * 20;
  let n = 0;
  while (d.acc >= 1 && n < 6) { tick(); d.acc -= 1; n++; }
  if (d.acc > 1) d.acc = 0;
  return d.acc;
}
/** Remembers where everything was at the start of a tick. */
const mark = list => { for (const o of list) { o.ox = o.x; o.oy = o.y; } };
const ix = (o, k) => lerp(o.ox ?? o.x, o.x, k), iy = (o, k) => lerp(o.oy ?? o.y, o.y, k);
function skyGrad(c, H, top, bottom) { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, bottom); return gr; }
function starfield(c, W, H, t, n, seed) {
  for (let i = 0; i < n; i++) {
    const x = ((i * 9301 + seed * 49297) % 233280) / 233280 * W, y = ((i * 49297 + seed * 9301) % 233280) / 233280 * H;
    c.globalAlpha = 0.35 + 0.35 * Math.sin(t * 2 + i);
    c.fillStyle = i % 7 === 0 ? '#b18cff' : '#fff';
    c.fillRect(Math.round(x), Math.round(y), i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
  }
  c.globalAlpha = 1;
}
/** A pixel moon with craters. */
function moon(c, x, y, r) {
  c.fillStyle = '#e8ecff';
  for (let yy = -r; yy <= r; yy++) { const w = Math.round(Math.sqrt(r * r - yy * yy)); c.fillRect(x - w, y + yy, w * 2, 1); }
  c.fillStyle = '#c3c9ea'; c.fillRect(x - r / 2, y - r / 3, 3, 3); c.fillRect(x + r / 4, y + r / 4, 4, 3); c.fillRect(x - 2, y + r / 2, 2, 2);
}
/** A row of block tiles: the wastes' purple grass on dirt, down to the bottom. */
function groundRow(c, W, H, top, kind = 'wastes_grass') {
  const g = tile(kind, 16), dirt = tile('dirt', 16), deep = tile('dirt', 16, 3);
  for (let x = 0; x < W; x += 16) {
    c.drawImage(g, x, top);
    for (let y = top + 16, k = 0; y < H; y += 16, k++) c.drawImage(k % 2 ? deep : dirt, x, y);
  }
}
/** The explorer: our cosmonaut's suit with the visitor's head (their skin by nickname). x: middle, y: feet; s: pixel size. */
function hero(c, x, y, s, { step = 0, tint = null, arm = 0 } = {}) {
  x = Math.round(x); y = Math.round(y);
  const leg = Math.round(Math.sin(step) * 2) * s;
  c.fillStyle = '#2b2350';
  c.fillRect(x - 4 * s, y - 7 * s - Math.max(0, leg), 3 * s, 7 * s);
  c.fillRect(x + 1 * s, y - 7 * s - Math.max(0, -leg), 3 * s, 7 * s);
  c.fillStyle = tint || '#e4e0f4'; c.fillRect(x - 5 * s, y - 15 * s, 10 * s, 8 * s);
  c.fillStyle = '#7a5cc7'; c.fillRect(x - 5 * s, y - 12 * s, 10 * s, 2 * s);
  c.fillStyle = '#aaec54'; c.fillRect(x + 2 * s, y - 14 * s, 2 * s, 1 * s);
  c.fillStyle = tint || '#cfc9e6'; c.fillRect(x - 7 * s, y - 15 * s + arm * s, 2 * s, 6 * s); c.fillRect(x + 5 * s, y - 15 * s - arm * s, 2 * s, 6 * s);
  c.drawImage(playerHead(), x - 5 * s, y - 25 * s, 10 * s, 10 * s);
}
/** A dashed pixel circle (ranges and rings). */
function pxCircle(c, x, y, r, color, step = 6, ry = r) {
  c.fillStyle = color;
  const n = Math.max(12, Math.round(2 * Math.PI * r / step));
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; c.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * ry) - 1, 2, 2); }
}
/** A short banner over the middle of the screen. */
function banner(c, W, b) {
  if (!b || b.t <= 0) return;
  c.globalAlpha = Math.min(1, b.t / 20);
  c.fillStyle = 'rgba(8,6,24,0.6)'; c.fillRect(0, b.y - 16, W, b.sub ? 34 : 24);
  text(c, b.text, W / 2, b.y, { size: 10, color: b.color || '#ffff55', align: 'center' });
  if (b.sub) text(c, b.sub, W / 2, b.y + 13, { size: 7, color: '#fff', align: 'center' });
  c.globalAlpha = 1;
}
const hearts = n => '♥'.repeat(Math.max(0, Math.min(10, n)));
/**
 * Three upgrade cards over the game box (the cannon after every third wave, the starfall after each thrower): opts
 * [{icon, name: [ru, en, tr], what: [ru, en, tr], lvl}], a tap, a click or the keys 1-3 (the game calls onChoose). Returns
 * the element, to be removed by the game.
 */
function pickCards(view, title, opts, onChoose) {
  const box = view.querySelector('.gbox');
  const node = el('div', { style: { position: 'absolute', inset: '0', display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 'clamp(4px, 1.4cqw, 10px)', padding: '8px',
    background: 'rgba(11,8,32,.84)', color: '#fff', font: '400 clamp(8px, 2.3cqw, 13px)/1.5 "Press Start 2P", monospace', textAlign: 'center', zIndex: 3 } },
    el('div', { style: { color: '#ffd23f' } }, title),
    ...opts.map((u, i) => el('button', { type: 'button', style: { display: 'flex', alignItems: 'center', gap: '10px', width: 'min(94%, 560px)', padding: 'clamp(4px, 1.2cqw, 9px) 10px',
      background: '#1d1240', color: '#fff', border: '2px solid #4a3f7a', borderRadius: '6px', font: 'inherit', textAlign: 'left', cursor: 'pointer', touchAction: 'manipulation' },
      onclick: e => { e.stopPropagation(); onChoose(i); } },
      el('img', { src: `img/icon/${u.icon}.png`, alt: '', style: { width: 'clamp(18px, 5cqw, 32px)', height: 'clamp(18px, 5cqw, 32px)', imageRendering: 'pixelated', flex: 'none' } }),
      el('span', el('span', { style: { color: '#aaec54' } }, `${i + 1}. ${S(...u.name)}`), u.lvl ? ` ${'I'.repeat(u.lvl + 1)}` : '', el('br'), el('span', { style: { color: '#d4cdf6', fontSize: '0.85em' } }, S(...u.what))))));
  if (box) box.append(node);
  return node;
}
/** Brings the game box (and the touch pad under it) into the window when a round starts: on a phone or a laptop the canvas may be half below the fold. */
function onScreen(view) {
  const b = view.querySelector('.gbox');
  if (!b || !b.getBoundingClientRect) return;
  const r = b.getBoundingClientRect(), pad = view.querySelector('.gpad'), ph = pad && getComputedStyle(pad).display !== 'none' ? pad.getBoundingClientRect().height + 8 : 0;
  if (r.top >= 0 && r.bottom + ph <= innerHeight) return;
  const want = Math.max(6, (innerHeight - r.height - ph) / 2);
  scrollBy({ top: r.top - want, behavior: 'smooth' });
}

// ===================================================================== the cannon
// Modes as the mod has them (their colours are CannonMode.java's); here each lands as a shell on the wastes.
const MODES = [
  { id: 'planet', color: '#FF8A3D', r: 5, shells: 1, dmg: 2, icon: 'figurine_planet', name: ['Падение планеты', 'Planet Fall', 'Gezegen Düşüşü'] },
  { id: 'stars', color: '#FFD36B', r: 2.6, shells: 3, spread: 0.07, dmg: 1, icon: 'titan_star', name: ['Десять звёзд', 'Ten Stars', 'On Yıldız'] },
  { id: 'fire', color: '#FF4A1C', r: 3.2, shells: 1, burn: 80, dmg: 1, icon: 'heart_of_fire', name: ['Огненная сингулярность', 'Fire Singularity', 'Ateş Tekilliği'] },
  { id: 'black_hole', color: '#9C6BFF', r: 2.5, shells: 1, pull: 12, dmg: 2, icon: 'void_shard', name: ['Чёрная дыра', 'Black Hole', 'Kara Delik'] },
  { id: 'meteors', color: '#FF7A3C', r: 2.2, shells: 5, spread: 0.1, dmg: 1, icon: 'meteorite', name: ['Метеоритный дождь', 'Meteor Shower', 'Meteor Yağmuru'] },
  { id: 'cryo', color: '#8FE3FF', r: 3.5, shells: 1, freeze: 6, dmg: 1, icon: 'frost_core', name: ['Крио-нова', 'Cryo Nova', 'Kriyo Nova'] },
  { id: 'storm', color: '#7FA8FF', r: 2.5, shells: 1, chain: 18, dmg: 1, icon: 'ion_cell', name: ['Ионная буря', 'Ion Storm', 'İyon Fırtınası'] },
];
// The walkers: the mod's mobs. w: half the width that a blast must reach (blocks); harm: hearts of the cannon a mob takes.
const WALKERS = {
  zombie: { mob: 'radioactive_zombie', hp: 1, speed: 1, size: 30, w: 0.7, harm: 1 },
  rat: { mob: 'radioactive_rat', hp: 1, speed: 1.9, size: 30, w: 1.2, harm: 1 },
  spider: { mob: 'radioactive_spider', hp: 2, speed: 1.4, size: 32, w: 1.4, harm: 1 },
  creeper: { mob: 'radioactive_creeper', hp: 1, speed: 0.9, size: 30, w: 0.7, harm: 2, boom: true },
  brute: { mob: 'irradiated_brute', hp: 3, speed: 0.6, size: 34, w: 0.9, harm: 2 },
  stalker: { mob: 'wastes_stalker', hp: 2, speed: 1.25, size: 32, w: 0.7, harm: 1, sneaky: true },
  titan: { mob: 'titan_golem', hp: 10, speed: 0.38, size: 56, w: 1.6, harm: 3, boss: true },
};
// Between waves (after every third) the gunner picks one of three upgrades: the «изюминка» that makes each run different.
const UPGRADES = [
  { id: 'blast', max: 3, icon: 'mega_dynamite', name: ['Шире взрыв', 'Wider blast', 'Geniş patlama'], what: ['радиус взрыва +25 %', 'blast radius +25 %', 'patlama yarıçapı +%25'] },
  { id: 'heart', max: 2, icon: 'tyrant_heart', name: ['Крепкий барьер', 'Sturdy barrier', 'Sağlam bariyer'], what: ['+1 ♥ и запас сердец больше', '+1 ♥ and room for one more', '+1 ♥ ve bir kalp yeri'] },
  { id: 'core', max: 2, icon: 'star_core', name: ['Звёздный реактор', 'Star reactor', 'Yıldız reaktörü'], what: ['каждый 4-й выстрел — сверхзаряд', 'every 4th shot is overcharged', 'her 4. atış aşırı şarjlı'] },
  { id: 'vane', max: 1, icon: 'antenna_tower', name: ['Флюгер', 'Wind vane', 'Rüzgâr gülü'], what: ['прицел длиннее и учитывает ветер', 'a longer aim line that knows the wind', 'rüzgârı bilen uzun nişan'] },
  { id: 'twin', max: 2, icon: 'cannon', name: ['Двойной ствол', 'Twin barrel', 'Çift namlu'], what: ['+1 снаряд в одиночных режимах', '+1 shell in single-shell modes', 'tek mermili modlara +1 mermi'] },
  { id: 'goo', max: 2, icon: 'radioactive_goo_bucket', name: ['Липкая жижа', 'Sticky goo', 'Yapışkan balçık'], what: ['мобы идут на 12 % медленнее', 'mobs walk 12 % slower', 'yaratıklar %12 yavaş'] },
];
export function cannon(view, meta = gameById('cannon')) {
  const W = 480, H = 270, PX = 4, G = 0.05, GUN = 6, FENCE = 15, END = 119, COLS = 60;
  // the wastes: columns two blocks wide, the hills of the old game
  const heights = Array.from({ length: COLS }, (_, i) => { const x = i * 2 + 1; return Math.max(2, Math.round(7 + 2.5 * Math.sin(x / 9) + (x > 50 ? 5 * Math.sin((x - 50) / 15) : 0))); });
  const ground = x => heights[clamp(Math.floor(x / 2), 0, COLS - 1)];
  const sx = x => x * PX, sy = y => H - y * PX;
  const gun = { x: GUN, y: ground(GUN) + 2.4 };
  let terrain = null, sky = null;
  function makeTerrain() {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    const grass = tile('wastes_grass', 16), dirt = tile('dirt', 16), stone = tile('stone', 16, 2);
    for (let i = 0; i < COLS; i++) {
      const top = sy(heights[i]), sx0 = (i * 8) % 16;
      x.drawImage(grass, sx0, 0, 8, 16, i * 8, top, 8, 16);
      for (let y = top + 16, k = 0; y < H; y += 16, k++) x.drawImage(k > 1 ? stone : dirt, sx0, 0, 8, 16, i * 8, y, 8, 16);
      // a step down to the next column shows the side of the block
      if (i < COLS - 1 && heights[i + 1] < heights[i]) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(i * 8 + 7, top + 2, 1, (heights[i] - heights[i + 1]) * PX); }
      if (i % 3 === 1) { x.fillStyle = '#b18cff'; x.fillRect(i * 8 + 2, top - 2, 1, 2); x.fillRect(i * 8 + 5, top - 3, 1, 3); }
    }
    return cv;
  }
  const chips = el('div.chips.cc-modes', { role: 'toolbar', 'aria-label': S('Режимы пушки', 'Cannon modes', 'Top modları') });
  const angleIn = el('input', { type: 'range', min: 5, max: 85, step: 1, value: 42, 'aria-label': S('Угол', 'Angle', 'Açı') });
  const powerIn = el('input', { type: 'range', min: 0.8, max: 3.4, step: 0.05, value: 2.4, 'aria-label': S('Сила', 'Power', 'Güç') });
  const angleOut = el('output', '42°'), powerOut = el('output', '2.40');
  let G0 = null;
  const syncSliders = d => { angleIn.value = d.angle; powerIn.value = d.power; angleOut.textContent = d.angle + '°'; powerOut.textContent = d.power.toFixed(2); };
  function drawChips(d) {
    // on a phone the chips are icons with a number (the chosen one keeps its name), so the game stays on the screen
    const narrow = matchMedia('(max-width: 700px)').matches;
    chips.replaceChildren(...MODES.map((m, i) => {
      const locked = !d || i >= d.unlocked, on = !!d && d.mode === m;
      return el('button.chip', { type: 'button', disabled: locked && d ? true : null, 'aria-pressed': String(on), 'aria-label': S(...m.name), title: locked ? S(`Откроется на волне ${i + 1}`, `Unlocks at wave ${i + 1}`, `${i + 1}. dalgada açılır`) : `${i + 1}`,
        style: narrow ? { padding: '4px 9px' } : null,
        onclick: () => { if (G0 && G0.data.mode && !locked) { G0.data.mode = m; drawChips(G0.data); G0.sfx('select'); } } },
      el('img', { src: `img/icon/${m.icon}.png`, alt: '', style: { width: '20px', height: '20px', imageRendering: 'pixelated', verticalAlign: 'middle', marginRight: narrow && !on ? '2px' : '6px', opacity: locked ? 0.35 : 1 } }),
      locked && d ? '🔒' + (narrow ? '' : ' ') + (i + 1) : narrow && !on ? String(i + 1) : S(...m.name));
    }));
  }
  function aimAt(g, p) {
    const d = g.data, dx = p.x / PX - gun.x, dy = (H - p.y) / PX - gun.y;
    d.angle = clamp(Math.round(Math.atan2(dy, dx) * 180 / Math.PI), 5, 85);
    d.power = clamp(Math.hypot(dx, dy) / 18, 0.8, 3.4);
    syncSliders(d);
  }
  function fire(g) {
    const d = g.data;
    if (g.state !== 'play' || d.shells.length) return;
    const m = d.mode, n = m.shells === 1 ? 1 + d.up.twin : m.shells, spread = m.shells === 1 ? 0.045 : m.spread;
    d.volley = { kills: 0 };
    if (d.up.core && (d.shots + 1) % (5 - d.up.core) === 0) d.sup = true;     // the star reactor: every 4th (3rd) shot
    for (let i = 0; i < n; i++) {
      const a = d.angle * Math.PI / 180 + (n === 1 ? 0 : (i - (n - 1) / 2) * spread);
      const v = d.power * (n === 1 ? 1 : 1 - Math.abs(i - (n - 1) / 2) * 0.03);
      const x = gun.x + Math.cos(a) * 2.4, y = gun.y + Math.sin(a) * 2.4;
      d.shells.push({ x, y, ox: x, oy: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, trail: [], mode: m, sup: d.sup });
    }
    d.sup = false; d.shots++; d.recoil = 5;
    g.sfx('shoot'); g.shake(2, 0.12);
    g.burst(sx(gun.x + Math.cos(d.angle * Math.PI / 180) * 3), sy(gun.y + Math.sin(d.angle * Math.PI / 180) * 3), 8, m.color, 60, 0.4);
  }
  function damage(g, mob, n) {
    if (mob.dead) return;
    mob.hp -= n; mob.hurt = 6;
    if (mob.hp <= 0) kill(g, mob);
    else g.float(sx(mob.x), sy(ground(mob.x)) - mob.k.size, '-' + n, '#ff9a3c');
  }
  function kill(g, mob) {
    const d = g.data;
    mob.dead = true;
    const x = sx(mob.x), y = sy(ground(mob.x)) - mob.k.size * 0.4;
    let pts = mob.k.boss ? 5 : 1;
    if (d.volley) { d.volley.kills++; d.bestVolley = Math.max(d.bestVolley || 0, d.volley.kills); if (d.volley.kills > 1) { pts += d.volley.kills - 1; g.float(x, y - 22, ['', '', S('ДВОЙНОЙ!', 'DOUBLE!', 'ÇİFT!'), S('ТРОЙНОЙ!', 'TRIPLE!', 'ÜÇLÜ!')][d.volley.kills] || S(`×${d.volley.kills} КОМБО!`, `×${d.volley.kills} COMBO!`, `×${d.volley.kills} KOMBO!`), '#ffd23f'); } }
    g.add(pts); d.kills++;
    g.float(x, y - 10, '+' + pts, '#aaec54');
    g.burst(x, y, mob.k.boss ? 40 : 16, '#aaec54', 90, 0.7, 2);
    g.burst(x, y, 8, '#3f8f5a', 60, 0.5, 3);
    g.sfx(mob.k.boss ? 'boom' : 'hit');
    if (mob.k.boss) { g.shake(6, 0.4); d.banner = { text: S('ТИТАН ПОВЕРЖЕН!', 'TITAN DOWN!', 'TİTAN DÜŞTÜ!'), sub: '+5', t: 70, y: 90 }; }
    if (count('gunner') >= 5) achieve('gunner');
    if (mob.k.boom) {     // a radioactive creeper goes off where it falls: everyone near goes with it
      d.fx.push({ x: mob.x, y: ground(mob.x), t: 0, r: 4, color: '#9cff3a' });
      g.sfx('boom'); g.shake(4, 0.25);
      for (const o of d.mobs) if (!o.dead && Math.abs(o.x - mob.x) <= 4 + o.k.w) damage(g, o, 2);
    }
    // what a mob drops: sometimes a star core (the next shot is overcharged) or a heart for the cannon
    const r = Math.random();
    if (r < 0.1) d.drops.push({ kind: 'star_core', x: mob.x, y: ground(mob.x) + 2, t: 0 });
    else if (r < 0.17 && g.lives < 5 + d.up.heart) d.drops.push({ kind: 'tyrant_heart', x: mob.x, y: ground(mob.x) + 2, t: 0 });
  }
  function explode(g, x, y, s) {
    const d = g.data, m = s.mode, k = (s.sup ? 1.7 : 1) * (1 + 0.25 * d.up.blast), r = m.r * k;
    d.fx.push({ x, y, t: 0, r, color: m.color });
    g.burst(sx(x), sy(y), 18, m.color, 110, 0.6, 2);
    g.burst(sx(x), sy(y), 10, '#6b4a2a', 70, 0.5, 2);
    g.sfx('boom'); g.shake(s.sup ? 5 : 3, 0.2);
    let first = null;
    for (const mob of d.mobs) {
      if (mob.dead || mob.waiting) continue;
      const dd = Math.abs(mob.x - x);
      if (m.pull && dd <= m.pull * k) { if (!mob.k.boss) mob.pull = { x, t: 0 }; else if (dd <= r + mob.k.w) damage(g, mob, m.dmg); }
      else if (dd <= r + mob.k.w) { if (!first) first = mob; damage(g, mob, Math.round(m.dmg * (s.sup ? 2 : 1))); }
      if (m.freeze && dd <= r + m.freeze) mob.frozen = 120;
    }
    if (m.burn) d.fires.push({ x0: x - r, x1: x + r, t: m.burn });
    if (m.chain && first) {     // the ion storm jumps on to the nearest ones
      let from = first;
      for (let j = 0; j < 3; j++) {
        const next = d.mobs.filter(o => !o.dead && !o.waiting && o !== from && Math.abs(o.x - from.x) <= m.chain).sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x))[0];
        if (!next) break;
        d.fx.push({ x: from.x, y: ground(from.x) + 2, x2: next.x, y2: ground(next.x) + 2, t: 0, bolt: true, color: m.color });
        damage(g, next, 1);
        from = next;
      }
    }
  }
  function waveList(n) {
    const pool = ['zombie'];
    if (n >= 2) pool.push('rat'); if (n >= 3) pool.push('spider'); if (n >= 4) pool.push('creeper'); if (n >= 6) pool.push('brute'); if (n >= 7) pool.push('stalker');
    const list = Array.from({ length: Math.min(14, 2 + n) }, (_, i) => (i === 0 ? 'zombie' : pick(pool)));
    if (n % 5 === 0) list.splice(1, 0, 'titan');
    return list;
  }
  function nextWave(g) {
    const d = g.data;
    d.wave++;
    d.wind = d.wave === 1 ? 0 : rand(-1, 1) * Math.min(0.006, 0.0012 * d.wave);
    d.queue = waveList(d.wave); d.spawnT = 20;
    let sub = d.wave % 5 === 0 ? S('Идёт титан-голем!', 'A titan golem is coming!', 'Bir titan golem geliyor!') : '';
    if (d.unlocked < MODES.length && d.wave > d.unlocked) {
      d.unlocked = Math.min(MODES.length, d.wave);
      d.mode = MODES[d.unlocked - 1];
      sub = S('Новый режим: ', 'New mode: ', 'Yeni mod: ') + S(...d.mode.name) + ` (${d.unlocked})`;
      g.sfx('power');
    }
    d.banner = { text: S('ВОЛНА ', 'WAVE ', 'DALGA ') + d.wave, sub, t: 90, y: 70 };
    drawChips(d);
  }
  function tick(g) {
    const d = g.data;
    d.tick++;
    mark(d.shells); mark(d.mobs); mark(d.drops);
    // the wave: mobs come out one by one at the far end
    if (d.queue.length && --d.spawnT <= 0) {
      const kind = d.queue.shift(), k = WALKERS[kind];
      const hp = k.boss ? 6 + d.wave : k.hp;
      d.mobs.push({ kind, k, x: END, ox: END, y: 0, hp, max: hp, frozen: 0, pull: null, hurt: 0, step: rand(0, 4), burn: 0, sneak: 0 });
      d.spawnT = Math.round(rand(30, 80) / (1 + d.wave * 0.06));
    }
    for (const s of d.shells) {
      s.trail.push(sx(s.x), sy(s.y)); if (s.trail.length > 40) s.trail.splice(0, 2);
      s.x += s.vx; s.y += s.vy;
      s.vx = s.vx * 0.99 + d.wind; s.vy = s.vy * 0.99 - G;
      if (s.x < -4 || s.x > 124) s.dead = true;
      else if (s.y <= ground(s.x)) { s.dead = true; explode(g, s.x, ground(s.x), s); }
    }
    d.shells = d.shells.filter(s => !s.dead);
    const sp = 0.085 * (1 + 0.075 * (d.wave - 1)) * (1 - 0.12 * d.up.goo);
    for (const mob of d.mobs) {
      if (mob.dead) continue;
      if (mob.hurt > 0) mob.hurt--;
      if (mob.pull) {
        mob.x += (mob.pull.x - mob.x) * 0.15;
        if (++mob.pull.t > 18) { const px = mob.pull.x; mob.pull = null; damage(g, mob, 2); d.fx.push({ x: px, y: ground(px), t: 0, r: 2, color: '#9C6BFF' }); }
        continue;
      }
      if (d.fires.some(f => mob.x >= f.x0 && mob.x <= f.x1) && ++mob.burn % 15 === 0) damage(g, mob, 1);
      if (mob.frozen > 0) { mob.frozen--; continue; }
      mob.x -= sp * mob.k.speed; mob.step += sp * mob.k.speed * 2.2;
      if (mob.k.sneaky) mob.sneak = (mob.sneak + 1) % 60;
      if (mob.x <= FENCE) {      // it reached the barrier: the cannon takes the blow
        mob.dead = true; mob.reached = true;
        g.lives -= mob.k.harm; d.hit = 12;
        g.shake(6, 0.35); g.sfx('hurt');
        g.burst(sx(FENCE), sy(ground(FENCE)) - 10, 20, mob.k.boom ? '#9cff3a' : '#ff5c7a', 90, 0.6);
        g.float(sx(FENCE) + 10, sy(ground(FENCE)) - 30, '-' + mob.k.harm + ' ♥', '#ff5c7a');
        if (g.lives <= 0) { g.lives = 0; g.over(); return; }
      }
    }
    d.mobs = d.mobs.filter(m => !m.dead);
    for (const f of d.fires) f.t--;
    d.fires = d.fires.filter(f => f.t > 0);
    for (const f of d.fx) f.t++;
    d.fx = d.fx.filter(f => f.t < 26);
    for (const p of d.drops) {      // drops fly to the cannon
      p.t++;
      const k = Math.min(1, p.t / 30);
      p.x = lerp(p.x, gun.x, k * 0.2); p.y = lerp(p.y, gun.y + 3, k * 0.2) + (1 - k) * 0.15;
      if (Math.hypot(p.x - gun.x, p.y - gun.y - 3) < 1.5) {
        p.done = true;
        if (p.kind === 'star_core') { d.sup = true; g.float(sx(gun.x) + 10, sy(gun.y) - 26, S('СВЕРХЗАРЯД!', 'OVERCHARGED!', 'AŞIRI ŞARJ!'), '#ffd23f'); g.sfx('power'); }
        else { g.lives = Math.min(5 + d.up.heart, g.lives + 1); g.float(sx(gun.x) + 10, sy(gun.y) - 26, '+1 ♥', '#ff7fb3'); g.sfx('pickup'); }
      }
    }
    d.drops = d.drops.filter(p => !p.done);
    if (d.recoil > 0) d.recoil--;
    if (d.hit > 0) d.hit--;
    if (d.banner && d.banner.t > 0) d.banner.t--;
    if (!d.queue.length && !d.mobs.length && !d.shells.length && --d.pause <= 0) {
      d.pause = 60;
      if (d.wave % 3 === 0 && d.offered !== d.wave) { d.offered = d.wave; offer(g); } else nextWave(g);
    }
  }
  const def = {
    w: W, h: H, lives: 5, bg: '#120d29',
    help: ['Тяни от пушки и отпусти — выстрел (точки показывают начало полёта). Или ползунки и пробел; стрелки меняют угол и силу, цифры 1–7 и Z — режим. Мобы идут к барьеру: каждый дошедший бьёт по пушке. Каждая волна открывает новый режим, каждая пятая — титан, после каждой третьей — улучшение на выбор. Звёздное ядро из моба — сверхзаряд, сердце — +1 ♥.',
      'Drag from the cannon and let go to fire (the dots show the start of the flight). Or the sliders and Space; the arrow keys change the angle and power, 1–7 and Z the mode. The mobs march on the barrier: each one that gets there hits the cannon. Every wave opens a new mode, every fifth brings a titan, after every third you pick an upgrade. A star core from a mob overcharges the next shot, a heart gives +1 ♥.',
      'Toptan sürükle ve bırak: ateş (noktalar uçuşun başını gösterir). Ya da kaydırıcılar ve boşluk; oklar açıyı ve gücü, 1–7 ve Z modu değiştirir. Yaratıklar bariyere yürür: ulaşan her biri topa vurur. Her dalga yeni bir mod açar, her beşincisi bir titan getirir, her üçüncüden sonra bir geliştirme seçersin.'],
    pad: [[['⤴', 'left'], ['⤵', 'right']], [['⟳', 'alt'], ['💥', 'jump']]],
    keys: { Digit1: 'm1', Digit2: 'm2', Digit3: 'm3', Digit4: 'm4', Digit5: 'm5', Digit6: 'm6', Digit7: 'm7' },
    start(g) {
      G0 = g; g.c.canvas.__g = g;
      Object.assign(g.data, { angle: +angleIn.value || 42, power: +powerIn.value || 2.4, wind: 0, shells: [], fx: [], fires: [], mobs: [], drops: [], queue: [], wave: 0, unlocked: 1,
        mode: MODES[0], kills: 0, shots: 0, tick: 0, spawnT: 0, pause: 1, recoil: 0, hit: 0, sup: false, volley: null, aiming: false, hold: 0, banner: null,
        up: { blast: 0, heart: 0, core: 0, vane: 0, twin: 0, goo: 0 }, picks: null, offered: 0 });
      closePicks();
      terrain = terrain || makeTerrain();
      nextWave(g);
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data;
      if (d.picks) { for (let i = 1; i <= 3; i++) if (g.pressed['m' + i] && d.picks[i - 1]) choose(g, i - 1); d.aiming = false; return; }
      // aiming: press anywhere, drag, let go
      if (g.ptr.clicked) { d.aiming = true; aimAt(g, g.ptr); }
      if (d.aiming && g.ptr.down) aimAt(g, g.ptr);
      if (d.aiming && g.ptr.released) { d.aiming = false; fire(g); }
      // keys: held arrows turn the barrel and change the power
      d.hold += dt;
      if (d.hold > 0.05) {
        d.hold = 0;
        let ch = false;
        if (g.keys.left) { d.angle = Math.min(85, d.angle + 1); ch = true; }
        if (g.keys.right) { d.angle = Math.max(5, d.angle - 1); ch = true; }
        if (g.keys.up) { d.power = Math.min(3.4, +(d.power + 0.05).toFixed(2)); ch = true; }
        if (g.keys.down) { d.power = Math.max(0.8, +(d.power - 0.05).toFixed(2)); ch = true; }
        if (ch) syncSliders(d);
      }
      if (g.pressed.jump || g.pressed.fire) fire(g);
      if (g.pressed.alt) { const i = (MODES.indexOf(d.mode) + 1) % d.unlocked; d.mode = MODES[i]; drawChips(d); g.sfx('select'); }
      for (let i = 1; i <= 7; i++) if (g.pressed['m' + i] && i <= d.unlocked) { d.mode = MODES[i - 1]; drawChips(d); g.sfx('select'); }
      d.k = ticks(d, dt, () => { if (g.state === 'play' && !d.picks) tick(g); });
    },
    draw(g, c) {
      const d = g.data, k = d.k || 0, t = g.t;
      c.fillStyle = sky || (sky = skyGrad(c, H, '#140d33', '#3b2470')); c.fillRect(0, 0, W, H);
      starfield(c, W, H * 0.7, t, 70, 3);
      moon(c, 410, 40, 13);
      // far hills
      c.fillStyle = '#2a1d5a';
      for (let i = 0; i < 9; i++) c.fillRect(i * 60 - 10, H - 70 - (i * 37 % 5) * 6, 64, 80);
      c.drawImage(terrain || (terrain = makeTerrain()), 0, 0);
      // the barrier the mobs must not pass
      const fy = sy(ground(FENCE));
      img(c, icon('hazard_block'), sx(FENCE) - 6, fy - 12, 12); img(c, icon('hazard_block'), sx(FENCE) - 6, fy - 24, 12);
      if (!d.mobs) { drawGun(c, 42, 2.4, MODES[0], 0, false); return; }
      for (const f of d.fires) {
        for (let x = f.x0; x < f.x1; x += 0.7) { const h = 3 + ((x * 7 + g.t * 30) % 5); c.fillStyle = (Math.floor(x * 3 + g.t * 12) % 2) ? '#ff5a1c' : '#ffb347'; c.fillRect(sx(x), sy(ground(x)) - h, 2, h); }
      }
      // the aim: where the first ticks go (no wind in the hint; the whole way in the first wave)
      if (!d.shells.length && g.state === 'play') {
        let x = gun.x, y = gun.y, a = d.angle * Math.PI / 180, vx = Math.cos(a) * d.power, vy = Math.sin(a) * d.power;
        const n = d.wave <= 1 ? 120 : d.up.vane ? 70 : 16, wind = d.up.vane ? d.wind : 0;
        c.fillStyle = d.up.vane && d.wave > 1 ? 'rgba(255,211,63,0.8)' : 'rgba(255,255,255,0.75)';
        for (let i = 0; i < n; i++) { x += vx; y += vy; vx = vx * 0.99 + wind; vy = vy * 0.99 - G; if (y < ground(x) || x > 124) break; if (i % 2) c.fillRect(Math.round(sx(x)) - 1, Math.round(sy(y)) - 1, 2, 2); }
      }
      for (const mob of d.mobs) {
        const x = sx(ix(mob, k)), gy = sy(ground(ix(mob, k))), s = mob.k.size;
        const alpha = mob.k.sneaky ? (mob.sneak < 30 ? 0.35 : 0.9) : 1;
        drawMob(c, mob.k.mob, mob.pull || mob.frozen ? 4 : Math.floor(mob.step) % 4, x - s / 2, gy - s, s, true, alpha);
        if (mob.frozen) { c.globalAlpha = 0.45; c.fillStyle = '#bfefff'; c.fillRect(x - s * 0.22, gy - s * 0.9, s * 0.44, s * 0.9); c.globalAlpha = 1; }
        if (mob.hurt) { c.globalAlpha = 0.5; c.fillStyle = '#ff3b3b'; c.fillRect(x - s * 0.2, gy - s * 0.85, s * 0.4, s * 0.85); c.globalAlpha = 1; }
        if (mob.max > 1) { c.fillStyle = '#000'; c.fillRect(x - 10, gy - s - 4, 20, 3); c.fillStyle = mob.k.boss ? '#ff5c7a' : '#aaec54'; c.fillRect(x - 10, gy - s - 4, 20 * mob.hp / mob.max, 3); }
      }
      drawGun(c, d.angle, d.power, d.mode, d.recoil, d.sup);
      for (const s of d.shells) {
        c.fillStyle = s.mode.color; c.globalAlpha = 0.5;
        for (let i = 0; i < s.trail.length; i += 2) c.fillRect(s.trail[i] - 1, s.trail[i + 1] - 1, 2, 2);
        c.globalAlpha = 1;
        const x = sx(ix(s, k)), y = sy(iy(s, k));
        if (y < 4) { c.fillStyle = s.mode.color; c.fillRect(x - 3, 2, 6, 2); c.fillRect(x - 1, 4, 2, 2); }      // above the screen: a mark at the top
        else img(c, icon(s.mode.icon), x - (s.sup ? 8 : 6), y - (s.sup ? 8 : 6), s.sup ? 16 : 12);
      }
      for (const f of d.fx) {
        const q = f.t / 26;
        c.globalAlpha = 1 - q;
        if (f.bolt) {
          c.fillStyle = '#fff';
          let px = sx(f.x), py = sy(f.y);
          for (let i = 1; i <= 6; i++) { const nx = sx(f.x + (f.x2 - f.x) * i / 6) + (i < 6 ? rand(-6, 6) : 0), ny = sy(f.y + (f.y2 - f.y) * i / 6 + 6 * Math.sin(i / 2)) + (i < 6 ? rand(-6, 6) : 0); line(c, px, py, nx, ny, '#ffffff'); px = nx; py = ny; }
        } else pxCircle(c, sx(f.x), sy(f.y), (0.3 + 0.7 * q) * f.r * PX * 1.3, f.color, 5);
        c.globalAlpha = 1;
      }
      for (const p of d.drops) img(c, icon(p.kind), sx(ix(p, k)) - 6, sy(iy(p, k)) - 6, 12);
      // the wind: a sock and a number (under the score of the HUD)
      const wx = 8, wy = 34;
      text(c, S('ВЕТЕР', 'WIND', 'RÜZGÂR'), wx, wy, { size: 7, color: '#d4cdf6' });
      if (d.wind === 0) text(c, '0', wx + 52, wy, { size: 7 });
      else { const n = Math.round(Math.abs(d.wind) * 1000), dir = Math.sign(d.wind); c.fillStyle = '#ffd23f'; for (let i = 0; i < n; i++) c.fillRect(wx + 30 + (dir > 0 ? i * 5 : (n - i) * 5), wy - 5, 4, 3); text(c, dir > 0 ? '→' : '←', wx + 30 + (dir > 0 ? n * 5 + 2 : -8), wy, { size: 7, color: '#ffd23f' }); }
      if (d.sup) text(c, S('СВЕРХЗАРЯД', 'OVERCHARGED', 'AŞIRI ŞARJ'), 8, H - 8, { size: 7, color: '#ffd23f' });
      if (d.up) { let ux = W - 20; for (const u of UPGRADES) if (d.up[u.id]) { img(c, icon(u.icon), ux, H - 20, 14); if (d.up[u.id] > 1) text(c, String(d.up[u.id]), ux + 10, H - 6, { size: 6, color: '#ffd23f' }); ux -= 18; } }
      if (d.hit) { c.globalAlpha = d.hit / 24; c.fillStyle = '#ff2a4a'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      banner(c, W, d.banner);
    },
    hud(g) {
      const d = g.data;
      return [S('Очки ', 'Score ', 'Puan ') + g.score, d.wave ? S('Волна ', 'Wave ', 'Dalga ') + d.wave : '', hearts(g.lives)];
    },
    overExtra(g) {
      const d = g.data;
      return el('div', { style: { fontSize: '0.85em', color: '#d4cdf6' } }, S(`Волна ${d.wave} · мобов ${d.kills} · лучший залп ×${d.bestVolley || 0}`, `Wave ${d.wave} · mobs ${d.kills} · best volley ×${d.bestVolley || 0}`, `Dalga ${d.wave} · yaratık ${d.kills} · en iyi salvo ×${d.bestVolley || 0}`));
    },
    stop() { G0 = null; closePicks(); },
  };
  // the pick of an upgrade: three cards over the canvas (tap, click or keys 1-3)
  let pickBox = null;
  function closePicks() { if (pickBox) { pickBox.remove(); pickBox = null; } }
  function offer(g) {
    const d = g.data, pool = UPGRADES.filter(u => d.up[u.id] < u.max), three = [];
    while (three.length < 3 && pool.length) three.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    if (!three.length) { nextWave(g); return; }
    d.picks = three;
    g.sfx('power');
    closePicks();
    pickBox = pickCards(view, S(`Волна ${d.wave} отбита! Выбери улучшение`, `Wave ${d.wave} held! Pick an upgrade`, `Dalga ${d.wave} durduruldu! Bir geliştirme seç`),
      three.map(u => ({ ...u, lvl: d.up[u.id] })), i => choose(g, i));
  }
  function choose(g, i) {
    const d = g.data, u = d.picks && d.picks[i];
    if (!u) return;
    d.up[u.id]++;
    if (u.id === 'heart') { g.lives = Math.min(5 + d.up.heart, g.lives + 1); }
    d.picks = null;
    closePicks();
    g.sfx('coin');
    g.burst(sx(gun.x), sy(gun.y) - 10, 24, '#ffd23f', 100, 0.7);
    nextWave(g);
    if (d.banner) d.banner.sub = S(...u.name) + ' · ' + (d.banner.sub || '');
  }
  function drawGun(c, angle, power, mode, recoil, sup) {
    const x = sx(gun.x), y = sy(gun.y);
    c.save(); c.translate(x, y - 2); c.rotate(-angle * Math.PI / 180);
    const back = recoil ? -recoil / 2 : 0;
    c.fillStyle = '#2b2350'; c.fillRect(back - 4, -5, 22, 10);
    c.fillStyle = '#5a4f8a'; c.fillRect(back - 3, -4, 20, 3);
    c.fillStyle = sup ? '#ffd23f' : mode.color; c.fillRect(back + 16, -6, 6, 12);
    c.restore();
    img(c, icon('cannon'), x - 12, y - 14, 24);
  }
  function line(c, x0, y0, x1, y1, color) {
    c.fillStyle = color;
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2));
    for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (x1 - x0) * i / n) - 1, Math.round(y0 + (y1 - y0) * i / n) - 1, 2, 2);
  }
  const stop = game(view, meta, def);
  // the old controls under the picture: the modes, the angle and power sliders and a fire button
  const box = view.querySelector('.gbox');
  box.before(chips);
  drawChips(null);
  angleIn.addEventListener('input', () => { if (G0 && G0.data.mode) { G0.data.angle = +angleIn.value; syncSliders(G0.data); } else angleOut.textContent = angleIn.value + '°'; });
  powerIn.addEventListener('input', () => { if (G0 && G0.data.mode) { G0.data.power = +powerIn.value; syncSliders(G0.data); } else powerOut.textContent = (+powerIn.value).toFixed(2); });
  box.after(el('div.row.sliders', el('label.slider', el('span', S('Угол', 'Angle', 'Açı')), angleIn, angleOut), el('label.slider', el('span', S('Сила', 'Power', 'Güç')), powerIn, powerOut),
    el('button.btn.lum', { type: 'button', onclick: () => G0 && fire(G0) }, S('Огонь', 'Fire', 'Ateş'))));
  view.append(el('p.small.muted', S('Цвета режимов — из кода мода (CannonMode.java), полёт снаряда — как у стрелы в игре (притяжение 0,05, сопротивление 0,99). Настоящая пушка мода бьёт по точке на карте с орбиты, радиусом от 4 до 3000 блоков.',
    'The mode colours come from the mod\'s code (CannonMode.java); the shell flies like an arrow in the game (gravity 0.05, drag 0.99). The mod\'s real cannon strikes a point on the map from orbit, with a radius of 4 to 3000 blocks.',
    'Mod renkleri modun kodundan (CannonMode.java); mermi oyundaki ok gibi uçar (yerçekimi 0,05, sürtünme 0,99).')));
  return stop;
}

// ===================================================================== the boomerang hammer: since 16.12.2026 in games/g1.js
export async function hammer(view, meta = gameById('hammer')) {
  const m = await import('../games/g1.js');
  return m.hammer(view, meta);
}

// ===================================================================== the luminite glove
// Glove215.java: charge 0..30 ticks -> range 8..32 blocks (at least 15 %), the line flies 2.4 blocks a tick, holds 200 ticks,
// pulls at 0.95 + 0.35 per Quick Pull level, Multi-Line: 1 + level lines fanned 9 degrees apart, a cooldown of 10 ticks.
const LOOT = [
  { id: 'stardust', p: 45, pts: 1 }, { id: 'meteor_fragment', p: 25, pts: 2 }, { id: 'star_core', p: 12, pts: 5 },
  { id: 'reactor_matrix', p: 4, pts: 10 }, { id: 'creeper', p: 14, pts: -5 },
];
const BOOK = { quick: { color: '#aaec54', name: ['Быстрое притягивание', 'Quick Pull', 'Hızlı Çekiş'] }, multi: { color: '#6fe3ff', name: ['Множество линий', 'Multi-Line', 'Çoklu Hat'] } };
function book(c, x, y, s, color, t) {
  // an enchanted book drawn here: a cover in the enchantment's colour, pages, and the glint running over it
  x = Math.round(x - 6 * s); y = Math.round(y - 7 * s);
  c.fillStyle = '#2b1d4f'; c.fillRect(x, y, 12 * s, 14 * s);
  c.fillStyle = color; c.fillRect(x + s, y + s, 10 * s, 12 * s);
  c.fillStyle = '#f2eee0'; c.fillRect(x + 10 * s, y + 2 * s, 2 * s, 10 * s);
  c.fillStyle = '#2b1d4f'; c.fillRect(x + 4 * s, y + 4 * s, 4 * s, 4 * s);
  const gl = Math.floor((t * 12) % 18) - 3;
  if (gl >= 0 && gl < 12) { c.globalAlpha = 0.7; c.fillStyle = '#e6d4ff'; c.fillRect(x + gl * s, y + s, 2 * s, 12 * s); c.globalAlpha = 1; }
}
export function glove(view, meta = gameById('glove')) {
  const W = 480, H = 270, PX = 8, GY = 4;          // 60 × 34 blocks; the ground's top is 4 blocks up
  const me = { x: 5, y: 5.6 };                      // the glove hand
  let sky = null;
  const toW = p => ({ x: p.x / PX, y: (H - p.y) / PX });
  function spawn(g, onlyGood = false) {
    const d = g.data;
    let kind = LOOT[0];
    const r = Math.random() * 100;
    let acc = 0;
    for (const k of LOOT) { acc += k.p; if (r < acc) { kind = k; break; } }
    if (onlyGood && kind.pts < 0) kind = LOOT[0];
    if (d.creepers > 0 && Math.random() < 0.5) kind = LOOT[4];
    // things float in from the right through the glove's reach (a quarter circle of 32 blocks around the hand) and drift down slowly
    const ramp = 1 + Math.min(0.8, d.elapsed / 1500);
    const it = { ...kind, x: 62, y: rand(9, 30), vx: -rand(0.1, 0.2) * ramp, vy: rand(-0.035, 0.02), spin: rand(0, 6) };
    it.ox = it.x; it.oy = it.y;
    // now and then something special: an enchanted book or a clock (+5 s)
    if (!onlyGood && Math.random() < 0.06) {
      const opts = [];
      if (d.quick < 3) opts.push('quick');
      if (d.multi < 3) opts.push('multi');
      opts.push('clock');
      const sp = pick(opts);
      Object.assign(it, sp === 'clock' ? { id: 'wall_clock', pts: 0, clock: true } : { id: 'book', pts: 0, book: sp });
    }
    d.items.push(it);
  }
  function fire(g) {
    const d = g.data;
    if (d.cool > 0) return;
    const f = clamp(d.charge / 30, 0.15, 1);
    const range = 8 + 24 * f, n = 1 + d.multi;
    const base = Math.atan2(d.aim.y - me.y, d.aim.x - me.x);
    for (let i = 0; i < n; i++) {
      const a = base + (n === 1 ? 0 : (i - (n - 1) / 2) * 9 * Math.PI / 180);
      d.lines.push({ x: me.x, y: me.y, ox: me.x, oy: me.y, dx: Math.cos(a), dy: Math.sin(a), went: 0, range, held: null, hold: 0, reel: 0 });
    }
    d.cool = 10; d.charge = 0;
    g.sfx('shoot');
  }
  function pull(g) {
    const d = g.data;
    const holding = d.lines.filter(l => l.held && !l.reel);
    if (!holding.length) return false;
    const speed = 0.95 + 0.35 * d.quick;
    holding.forEach(l => (l.reel = speed));
    g.sfx('jump');
    return true;
  }
  function got(g, it) {
    const d = g.data, hx = me.x * PX, hy = H - me.y * PX;
    if (it.book) {
      d[it.book] = Math.min(3, d[it.book] + 1);
      d.banner = { text: S(...BOOK[it.book].name).toUpperCase() + ' ' + ['', 'I', 'II', 'III'][d[it.book]], sub: it.book === 'quick' ? S('Тянет быстрее', 'Pulls faster', 'Daha hızlı çeker') : S('Ещё одна линия', 'One more line', 'Bir hat daha'), t: 70, y: 60, color: BOOK[it.book].color };
      g.sfx('power'); g.burst(hx, hy, 20, BOOK[it.book].color, 90, 0.7);
      return;
    }
    if (it.clock) { d.time += 100; g.float(hx + 20, hy - 30, '+5 ' + S('с', 's', 'sn'), '#9ad8ff'); g.sfx('coin'); return; }
    if (it.pts < 0) {
      g.add(it.pts); d.combo = 0;
      g.float(hx + 16, hy - 30, String(it.pts), '#ff5c7a');
      g.sfx('boom'); g.shake(6, 0.35); g.burst(hx, hy, 30, '#9cff3a', 120, 0.7, 3);
      return;
    }
    d.combo++;
    const mult = Math.min(5, 1 + Math.floor(d.combo / 4));
    g.add(it.pts * mult); d.caught++;
    g.float(hx + 16, hy - 30, '+' + it.pts * mult + (mult > 1 ? ` ×${mult}` : ''), mult > 1 ? '#ffd23f' : '#aaec54');
    g.sfx(it.pts >= 5 ? 'coin' : 'pickup');
    g.burst(hx, hy - 6, 8 + it.pts, '#aaec54', 60, 0.5);
    if (mult > d.bestMult) { d.bestMult = mult; if (mult > 1) d.banner = { text: S('КОМБО ×', 'COMBO ×', 'KOMBO ×') + mult, t: 45, y: 60 }; }
  }
  function tick(g) {
    const d = g.data;
    mark(d.items); mark(d.lines);
    d.elapsed++;
    if (--d.time <= 0) { d.time = 0; g.over(); return; }
    if (d.charging) d.charge = Math.min(30, d.charge + 1);
    if (d.cool > 0) d.cool--;
    // events: a starfall of good loot, then a creeper raid
    if (d.elapsed === 400) { d.rush = 100; d.banner = { text: S('ЗВЕЗДОПАД!', 'STARFALL!', 'YILDIZ YAĞMURU!'), sub: S('Лови всё!', 'Catch it all!', 'Hepsini yakala!'), t: 60, y: 60 }; g.sfx('power'); }
    if (d.elapsed === 800) { d.creepers = 80; d.banner = { text: S('КРИПЕРЫ!', 'CREEPERS!', 'CREEPERLAR!'), sub: S('Тяни с умом', 'Pull with care', 'Dikkatli çek'), t: 60, y: 60, color: '#9cff3a' }; g.sfx('error'); }
    if (d.rush > 0) d.rush--;
    if (d.creepers > 0) d.creepers--;
    const chance = 0.045 * (1 + Math.min(0.6, d.elapsed / 2000)) * (d.rush > 0 ? 3 : 1);
    if (Math.random() < chance) spawn(g, d.rush > 0);
    for (const it of d.items) {
      if (it.held) continue;
      it.x += it.vx; it.y += it.vy; it.vy -= 0.0002; it.spin += 0.1;
      if (it.x < -3 || it.y < GY - 1) it.gone = true;
    }
    for (const l of d.lines) {
      if (l.reel) {
        const it = l.held;
        const dx = me.x - it.x, dy = me.y - it.y, dd = Math.hypot(dx, dy);
        if (dd < 1) { it.gone = true; l.gone = true; got(g, it); continue; }
        it.x += dx / dd * Math.min(l.reel, dd); it.y += dy / dd * Math.min(l.reel, dd);
        l.x = it.x; l.y = it.y;
        continue;
      }
      if (l.held) { l.x = l.held.x; l.y = l.held.y; if (++l.hold > 200) { l.held.held = null; l.gone = true; } continue; }
      const step = 2.4 / 4;
      for (let s = 0; s < 4 && !l.held; s++) {
        l.x += l.dx * step; l.y += l.dy * step; l.went += step;
        const it = d.items.find(o => !o.held && !o.gone && Math.hypot(o.x - l.x, o.y - l.y) < 0.9);
        if (it) { l.held = it; it.held = l; g.sfx('tick'); }
        if (!l.held && (l.went >= l.range || l.y < GY)) {
          l.gone = true;
          // a line that caught nothing breaks the combo (only when no other line of the throw caught something)
          if (d.combo > 0 && !d.lines.some(o => o !== l && o.held)) { d.combo = 0; d.bestMult = 1; g.float(l.x * PX, H - l.y * PX, S('мимо', 'miss', 'ıska'), '#a79fd0'); }
          break;
        }
      }
    }
    d.items = d.items.filter(i => !i.gone);
    d.lines = d.lines.filter(l => !l.gone);
    if (d.banner && d.banner.t > 0) d.banner.t--;
  }
  const def = {
    w: W, h: H, lives: 0, bg: '#0e0a22',
    help: ['Зажми — перчатка заряжается (8…32 блока), отпусти — линия летит туда, куда указываешь. Поймала — нажми ещё раз, и притянешь. Подряд без промаха — комбо до ×5. Лови книги: «Быстрое притягивание» и «Множество линий» усиливают перчатку, часы дают +5 с. Крипер: −5 и конец комбо. Пробел тоже работает.',
      'Hold to charge the glove (8 to 32 blocks), let go and the line flies where you point. Once it holds something, press again to pull it in. Catch in a row without a miss for a combo up to ×5. Catch the books: Quick Pull and Multi-Line power up the glove; a clock gives +5 s. A creeper: −5 and the combo is gone. Space works too.',
      'Basılı tut: eldiven dolar (8–32 blok), bırak: hat gösterdiğin yere uçar. Bir şey tutunca tekrar bas ve çek. Iskalamadan art arda yakala: ×5\'e kadar kombo. Kitapları yakala; saat +5 sn verir. Creeper: −5 ve kombo biter.'],
    pad: [[['⚡', 'jump']]],
    start(g) {
      g.c.canvas.__g = g;
      Object.assign(g.data, { time: 1200, elapsed: 0, items: [], lines: [], charging: false, charge: 0, cool: 0, quick: 0, multi: 0, combo: 0, bestMult: 1, caught: 0,
        aim: { x: 40, y: 16 }, rush: 0, creepers: 0, banner: { text: S('60 СЕКУНД', '60 SECONDS', '60 SANİYE'), sub: S('Зажми, наведи, отпусти', 'Hold, aim, let go', 'Basılı tut, nişan al, bırak'), t: 60, y: 60 } });
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data;
      d.aim = toW(g.ptr);
      const down = g.ptr.clicked || g.pressed.jump || g.pressed.fire;
      const up = (g.ptr.released || (!g.keys.jump && !g.keys.fire && d.keyHeld));
      if (down) {
        d.keyHeld = g.pressed.jump || g.pressed.fire;
        if (!pull(g) && d.cool <= 0) { d.charging = true; d.charge = 0; }
      }
      if (up) { d.keyHeld = false; if (d.charging) { d.charging = false; fire(g); } }
      d.k = ticks(d, dt, () => { if (g.state === 'play') tick(g); });
    },
    draw(g, c) {
      const d = g.data, k = d.k || 0, t = g.t;
      c.fillStyle = sky || (sky = skyGrad(c, H, '#0e0a22', '#2c1f5a')); c.fillRect(0, 0, W, H);
      starfield(c, W, H - 40, t, 80, 5);
      moon(c, 60, 46, 15);
      groundRow(c, W, H, H - GY * PX);
      const hx = me.x * PX, hy = H - me.y * PX;
      if (!d.items) { hero(c, hx - 4, H - GY * PX, 2); img(c, icon('luminite_glove'), hx + 4, hy - 8, 16); return; }
      if (d.charging) {
        const f = clamp(d.charge / 30, 0.15, 1), r = (8 + 24 * f) * PX;
        pxCircle(c, hx, hy, r, 'rgba(170,236,84,0.7)', 10);
        text(c, `${Math.round(8 + 24 * f)} ${S('бл.', 'bl.', 'bl.')}`, hx + 18, hy - 46, { size: 7, color: '#aaec54' });
        // where it will fly
        const a = Math.atan2(d.aim.y - me.y, d.aim.x - me.x);
        c.fillStyle = 'rgba(170,236,84,0.5)';
        for (let i = 2; i < (8 + 24 * f); i += 2) c.fillRect(Math.round(hx + Math.cos(a) * i * PX) - 1, Math.round(hy - Math.sin(a) * i * PX) - 1, 2, 2);
      }
      for (const it of d.items) {
        const x = ix(it, k) * PX, y = H - iy(it, k) * PX;
        if (it.id === 'creeper') drawMob(c, 'radioactive_creeper', 4, x - 14, y - 18, 28);
        else if (it.book) book(c, x, y, 1, BOOK[it.book].color, t);
        else { const s = it.pts >= 10 ? 22 : it.pts >= 5 ? 20 : 16; img(c, icon(it.id), x - s / 2, y - s / 2 + Math.sin(it.spin) * 1.5, s); }
      }
      for (const l of d.lines) {
        const ex = ix(l, k) * PX, ey = H - iy(l, k) * PX;
        const n = Math.max(1, Math.round(Math.hypot(ex - hx, ey - hy) / 3));
        c.fillStyle = 'rgba(170,236,84,0.35)';
        for (let i = 0; i <= n; i++) c.fillRect(Math.round(hx + (ex - hx) * i / n) - 2, Math.round(hy + (ey - hy) * i / n) - 2, 4, 4);
        c.fillStyle = '#d8ff9a';
        for (let i = 0; i <= n; i++) c.fillRect(Math.round(hx + (ex - hx) * i / n) - 1, Math.round(hy + (ey - hy) * i / n) - 1, 2, 2);
      }
      hero(c, hx - 4, H - GY * PX, 2, { arm: d.charging ? 1 : 0 });
      img(c, icon('luminite_glove'), hx + 2, hy - 8, 14);
      if (d.charging && d.charge >= 30 && Math.floor(t * 10) % 2) { c.fillStyle = '#d8ff9a'; c.fillRect(hx + 4, hy - 12, 10, 2); }
      // the glove's enchantments and the combo
      const q = ['—', 'I', 'II', 'III'];
      book(c, 14, H - 12, 0.75, BOOK.quick.color, t); text(c, q[d.quick], 24, H - 8, { size: 7 });
      book(c, 52, H - 12, 0.75, BOOK.multi.color, t); text(c, q[d.multi], 62, H - 8, { size: 7 });
      if (d.combo > 0) text(c, S('КОМБО ', 'COMBO ', 'KOMBO ') + d.combo + ' ×' + Math.min(5, 1 + Math.floor(d.combo / 4)), W - 8, H - 8, { size: 7, color: '#ffd23f', align: 'right' });
      banner(c, W, d.banner);
    },
    hud(g) {
      const d = g.data;
      return [S('Очки ', 'Score ', 'Puan ') + g.score, d.time != null ? Math.ceil(d.time / 20) + ' ' + S('с', 's', 'sn') : '', ''];
    },
    overExtra(g) {
      const d = g.data;
      return el('div', { style: { fontSize: '0.85em', color: '#d4cdf6' } }, S(`Поймано ${d.caught} · лучшее комбо ×${d.bestMult} · книги ${d.quick + d.multi}`, `Caught ${d.caught} · best combo ×${d.bestMult} · books ${d.quick + d.multi}`, `Yakalanan ${d.caught} · en iyi kombo ×${d.bestMult} · kitap ${d.quick + d.multi}`));
    },
  };
  const stop = game(view, meta, def);
  view.append(el('div.legend', LOOT.map(k => el('span', k.id === 'creeper' ? el('img', { src: 'img/icon/radioactive_creeper_spawn_egg.png', alt: '' }) : el('img', { src: `img/icon/${k.id}.png`, alt: '' }), (k.pts > 0 ? '+' : '') + k.pts)),
    el('span', el('img', { src: 'img/icon/wall_clock.png', alt: '' }), '+5 ' + S('с', 's', 'sn'))),
  el('p.small.muted', S('Цифры — из кода мода (Glove215): заряд 1,5 с, дальность 8 + 24 × заряд, линия летит 2,4 блока за тик и держит 10 с, тянет 0,95 + 0,35 за уровень «Быстрого притягивания», «Множество линий» добавляет линии веером через 9°.',
    'The numbers are the mod\'s code (Glove215): a 1.5 s charge, range 8 + 24 × charge, the line flies 2.4 blocks a tick and holds 10 s, pulls at 0.95 + 0.35 per Quick Pull level, Multi-Line adds lines fanned 9° apart.',
    'Sayılar modun kodundan (Glove215): 1,5 sn şarj, menzil 8 + 24 × şarj, hat tik başına 2,4 blok uçar.')));
  return stop;
}

// ===================================================================== the starfall
// Meteorites215.java: 4 in 5 plain, 1 in 5 special (speed, strength, dynamite, hollow, frost, storm, healing), the kinds'
// colours, ranges (boosts 5, frost and healing 4.5, storm 4), heal 6, speed 600 ticks, strength 400 ticks; a flying
// meteorite can be hit back. Here the meteor thrower (MeteorThrower.java's mob) throws them from its cloud.
const KINDS = {
  normal: { color: '#C9A27A', icon: 'meteorite', name: ['обычный', 'plain', 'sıradan'] },
  speed: { color: '#6FE3FF', icon: 'speed_throwing_meteorite', name: ['скорости', 'speed', 'hız'] },
  strength: { color: '#E8463A', icon: 'strength_throwing_meteorite', name: ['силы', 'strength', 'güç'] },
  dynamite: { color: '#FF8A1F', icon: 'dynamite_throwing_meteorite', name: ['динамитный', 'dynamite', 'dinamit'] },
  hollow: { color: '#B98CFF', icon: 'hollow_throwing_meteorite', name: ['полый', 'hollow', 'oyuk'] },
  frost: { color: '#BFEFFF', icon: 'frost_throwing_meteorite', name: ['ледяной', 'frost', 'buz'] },
  storm: { color: '#FFE14A', icon: 'storm_throwing_meteorite', name: ['грозовой', 'storm', 'fırtına'] },
  healing: { color: '#FF7FB3', icon: 'healing_throwing_meteorite', name: ['целебный', 'healing', 'şifa'] },
};
const SPECIAL = ['speed', 'strength', 'dynamite', 'hollow', 'frost', 'storm', 'healing'];
// After each thrower that falls: one of three upgrades (the «изюминка»: every run grows differently).
const BLESS = [
  { id: 'reach', max: 2, icon: 'star_blade', name: ['Длинный клинок', 'Long blade', 'Uzun kılıç'], what: ['меч достаёт на 0,6 блока дальше', 'the sword reaches 0.6 blocks farther', 'kılıç 0,6 blok uzağa yetişir'] },
  { id: 'heal', max: 9, icon: 'healing_throwing_meteorite', name: ['Лечение', 'Healing', 'İyileşme'], what: ['+4 ♥ сразу', '+4 ♥ at once', 'hemen +4 ♥'] },
  { id: 'boots', max: 2, icon: 'speed_throwing_meteorite', name: ['Лунные ботинки', 'Moon boots', 'Ay botları'], what: ['ходишь на 25 % быстрее', 'you walk 25 % faster', '%25 daha hızlı yürürsün'] },
  { id: 'shield', max: 2, icon: 'frost_core', name: ['Звёздный щит', 'Star shield', 'Yıldız kalkanı'], what: ['урон по тебе −25 %', 'damage to you −25 %', 'sana gelen hasar −%25'] },
  { id: 'aim', max: 2, icon: 'meteorite', name: ['Точный удар', 'Sharp eye', 'Keskin göz'], what: ['«идеально» ловится выше от земли', 'a "perfect" counts higher above the ground', '"mükemmel" daha yüksekte sayılır'] },
];
export function starfall(view, meta = gameById('meteors')) {
  const W = 480, H = 270, PX = 10, GROUND = 2, TOP = 21;     // 48 × 27 blocks; the thrower's cloud below the HUD
  let sky = null;
  const sy = y => H - y * PX;
  function newThrower(lvl) { return { x: 24, ox: 24, dir: 1, hp: 4 + 3 * lvl, max: 4 + 3 * lvl, lvl, hurt: 0, throwT: 30, fall: 0, step: 0 }; }
  function spawn(g) {
    const d = g.data, thr = d.thr;
    const kind = Math.random() < 0.2 ? pick(SPECIAL) : 'normal';
    const lvl = Math.min(1, d.t / 3600);
    const vy = -rand(0.14, 0.24) - lvl * 0.14;
    let m;
    if (thr && !thr.fall && Math.random() < 0.55) {      // thrown from the cloud, at where you are (more or less)
      const tx = clamp(d.me + rand(-9, 9), 1, 47), T = (TOP - GROUND) / -vy;
      m = { kind, x: thr.x, y: TOP, vx: (tx - thr.x) / T, vy };
      thr.throwT = 8;
    } else m = { kind, x: rand(2, 46), y: 28, vx: rand(-0.06, 0.06), vy };
    Object.assign(m, { ox: m.x, oy: m.y, batted: false, trail: [], spin: rand(0, 6) });
    d.ms.push(m);
  }
  function swing(g) {
    const d = g.data;
    if (d.cool > 0 || d.frozen > 0) return;
    d.swing = 8; d.cool = 10; d.swingHit = false;
    g.sfx('tick');
  }
  function bat(g, m) {
    const d = g.data, cx = d.me, cy = GROUND + 1.2;
    m.batted = true;
    const perfect = m.y <= GROUND + 2.2 + 0.7 * d.up.aim && d.thr && !d.thr.fall;
    if (perfect) {     // a perfect bat goes straight back into the thrower
      const thr = d.thr, T = (TOP + 0.8 - m.y) / 0.7;
      let at = thr.x + thr.dir * (0.05 + 0.012 * thr.lvl) * T;
      if (at > 42) at = 84 - at; if (at < 6) at = 12 - at;
      m.vy = 0.7; m.vx = (at - m.x) / T; m.homing = true;
    } else { m.vy = 0.65; m.vx = (m.x - cx) * 0.08 + rand(-0.08, 0.08); }
    d.combo++;
    const mult = Math.min(4, 1 + Math.floor(d.combo / 5));
    const pts = ((m.kind === 'normal' ? 1 : 2) + (perfect ? 1 : 0)) * (d.strength > 0 ? 2 : 1) * mult;
    g.add(pts); d.bats++;
    const x = m.x * PX, y = sy(m.y);
    g.float(x, y - 10, (perfect ? S('ИДЕАЛЬНО +', 'PERFECT +', 'MÜKEMMEL +') : '+') + pts + (mult > 1 ? ` ×${mult}` : ''), perfect ? '#ffd23f' : '#aaec54');
    g.burst(x, y, perfect ? 16 : 8, KINDS[m.kind].color, 90, 0.5);
    g.sfx(perfect ? 'coin' : 'bounce');
  }
  function land(g, m) {
    const d = g.data, dd = Math.abs(m.x - d.me);
    let kind = m.kind;
    if (kind === 'hollow') kind = pick(['speed', 'strength', 'healing', 'frost']);   // its potion: here a random one
    d.fx.push({ x: m.x, t: 0, ring: { normal: 2.5, dynamite: 4, storm: 4, frost: 4.5, healing: 4.5, speed: 5, strength: 5 }[kind], color: KINDS[m.kind].color });
    g.burst(m.x * PX, sy(GROUND), 10, KINDS[m.kind].color, 80, 0.5);
    if (kind === 'normal' && dd <= 2.5) hurt(g, 2);
    if (kind === 'dynamite') { g.shake(4, 0.25); if (dd <= 4) hurt(g, 5); }
    if (kind === 'storm') { d.fx.push({ x: m.x, t: 0, bolt: true }); if (dd <= 4) hurt(g, 3); }
    if (kind === 'frost' && dd <= 4.5) d.frozen = 40;
    if (kind === 'speed' && dd <= 5) { d.speed = 600; g.float(d.me * PX, sy(GROUND + 3), S('СКОРОСТЬ', 'SPEED', 'HIZ'), '#6FE3FF'); }
    if (kind === 'strength' && dd <= 5) { d.strength = 400; g.float(d.me * PX, sy(GROUND + 3), S('СИЛА ×2', 'STRENGTH ×2', 'GÜÇ ×2'), '#E8463A'); }
    if (kind === 'healing' && dd <= 4.5) { d.hp = Math.min(20, d.hp + 6); g.float(d.me * PX, sy(GROUND + 3), '+3 ♥', '#FF7FB3'); g.sfx('pickup'); }
    if (kind === 'dynamite' || kind === 'storm' || dd <= 3) g.sfx('hit');
  }
  function hurt(g, n) {
    const d = g.data;
    n = n * (1 - 0.25 * d.up.shield);
    d.hp -= n; d.combo = 0; d.red = 10;
    g.float(d.me * PX, sy(GROUND + 3), '-' + Math.round(n * 5) / 10 + ' ♥', '#ff5c7a');
    g.shake(4, 0.2); g.sfx('hurt');
    if (d.hp <= 0) { d.hp = 0; g.over(); }
  }
  function tick(g) {
    const d = g.data;
    mark(d.ms);
    d.t++; d.oldMe = d.me;
    const every = Math.max(9, 34 - Math.floor(d.t / 150) - (d.thr ? d.thr.lvl * 2 : 0));
    if (d.t % every === 0) spawn(g);
    for (const key of ['speed', 'strength', 'frozen', 'cool', 'red']) if (d[key] > 0) d[key]--;
    if (d.frozen <= 0) {
      const sp = 0.25 * (d.speed > 0 ? 1.4 : 1) * (1 + 0.25 * d.up.boots);
      d.me += clamp(d.target - d.me, -sp, sp);
      if (Math.abs(d.target - d.me) > 0.05) d.step += 0.5;
    }
    // the swing: eight ticks; the first meteorite in reach during them is batted
    if (d.swing > 0) {
      d.swing--;
      if (!d.swingHit) {
        const cx = d.me, cy = GROUND + 1.2;
        const reach = 3.4 + 0.6 * d.up.reach;
        const m = d.ms.filter(o => !o.batted && Math.hypot(o.x - cx, o.y - cy) < reach).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0];
        if (m) { d.swingHit = true; bat(g, m); }
      }
    }
    const thr = d.thr;
    if (thr) {
      thr.ox = thr.x;
      if (thr.fall) { thr.fall++; if (thr.fall > 60) { d.thr = null; d.nextThr = 60; offerBless(g); } }
      else {
        thr.x += thr.dir * (0.05 + 0.012 * thr.lvl); thr.step += 0.2;
        if (thr.x < 6 || thr.x > 42) thr.dir *= -1;
        if (thr.hurt > 0) thr.hurt--;
        if (thr.throwT > 0) thr.throwT--;
      }
    } else if (--d.nextThr <= 0) {
      d.lvl++;
      d.thr = newThrower(d.lvl);
      d.banner = { text: S('МЕТАТЕЛЬ ', 'THROWER ', 'ATICI ') + d.lvl, sub: S('Отбей метеорит у самой земли — он полетит в него', 'Bat a meteorite right at the ground: it flies into him', 'Göktaşını yere çok yakınken vur: ona uçar'), t: 90, y: 110 };
      g.sfx('power');
    }
    for (const m of d.ms) {
      m.trail.push(m.x, m.y); if (m.trail.length > 16) m.trail.splice(0, 2);
      m.x += m.vx; m.y += m.vy; m.spin += 0.15;
      if (m.batted) {
        if (!m.homing) m.vy += 0.01;
        const t2 = d.thr;
        if (t2 && !t2.fall && Math.abs(m.x - t2.x) < 1.9 && Math.abs(m.y - (TOP + 0.8)) < 1.6) {
          m.gone = true;
          const dmg = m.kind === 'normal' ? 1 : 2;
          t2.hp -= dmg; t2.hurt = 8;
          g.burst(t2.x * PX, sy(TOP + 1), 18, KINDS[m.kind].color, 110, 0.6);
          g.float(t2.x * PX, sy(TOP + 3), '-' + dmg, '#ff9a3c');
          g.sfx('hit'); g.shake(3, 0.15);
          if (t2.hp <= 0) {
            t2.fall = 1; d.downs = (d.downs || 0) + 1;
            const pts = 10 * t2.lvl;
            g.add(pts);
            d.banner = { text: S('МЕТАТЕЛЬ ПОВЕРЖЕН!', 'THROWER DOWN!', 'ATICI DÜŞTÜ!'), sub: '+' + pts, t: 80, y: 110 };
            g.sfx('win'); g.shake(6, 0.4);
            g.burst(t2.x * PX, sy(TOP + 1), 40, '#ffd23f', 140, 0.9, 3);
          }
        }
        if (m.y > 30) m.gone = true;
      } else if (m.y <= GROUND) { m.gone = true; land(g, m); }
    }
    d.ms = d.ms.filter(m => !m.gone);
    for (const f of d.fx) f.t++;
    d.fx = d.fx.filter(f => f.t < 26);
    if (d.banner && d.banner.t > 0) d.banner.t--;
  }
  // the upgrade after a thrower falls
  let blessBox = null;
  function closeBless() { if (blessBox) { blessBox.remove(); blessBox = null; } }
  function offerBless(g) {
    const d = g.data, pool = BLESS.filter(u => d.up[u.id] < u.max), three = [];
    while (three.length < 3 && pool.length) three.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    if (!three.length) return;
    d.picks = three;
    g.sfx('power');
    closeBless();
    blessBox = pickCards(view, S(`Метатель ${d.lvl} повержен! Выбери награду`, `Thrower ${d.lvl} is down! Pick a reward`, `Atıcı ${d.lvl} düştü! Bir ödül seç`),
      three.map(u => ({ ...u, lvl: u.id === 'heal' ? 0 : d.up[u.id] })), i => chooseBless(g, i));
  }
  function chooseBless(g, i) {
    const d = g.data, u = d.picks && d.picks[i];
    if (!u) return;
    d.up[u.id]++;
    if (u.id === 'heal') { d.hp = Math.min(20, d.hp + 8); g.float(d.me * PX, sy(GROUND + 3), '+4 ♥', '#FF7FB3'); }
    d.picks = null;
    closeBless();
    g.sfx('coin');
    g.burst(d.me * PX, sy(GROUND + 2), 24, '#ffd23f', 100, 0.7);
  }
  const def = {
    w: W, h: H, lives: 0, bg: '#0b0820',
    keys: { Digit1: 'm1', Digit2: 'm2', Digit3: 'm3' },
    stop() { closeBless(); },
    help: ['Мышь или ← → — идти, клик, пробел или ⚔ — взмах меча. Отбивай метеориты (особый — 2 очка). Обычный, упавший рядом, ранит; скорости, силы и целебный — помогают, если упадут рядом. Отбей у самой земли — «идеально»: метеорит полетит прямо в метателя на облаке. Повергнешь метателя — выберешь награду. Подряд без ран — множитель до ×4.',
      'Mouse or ← →: walk; click, Space or ⚔: swing the sword. Bat the meteorites back (a special one: 2 points). A plain one landing near you hurts; speed, strength and healing ones help when they land near you. Bat one right at the ground for a "perfect": it flies straight into the thrower on the cloud. Bring the thrower down and pick a reward. In a row without getting hurt: a multiplier up to ×4.',
      'Fare ya da ← →: yürü; tıkla, boşluk ya da ⚔: kılıcı savur. Göktaşlarını geri vur (özel olan: 2 puan). Yere çok yakınken vur: "mükemmel", göktaşı buluttaki atıcıya uçar.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['⚔', 'jump']]],
    start(g) {
      g.c.canvas.__g = g;
      Object.assign(g.data, { t: 0, hp: 20, ms: [], fx: [], swing: 0, cool: 0, swingHit: false, me: 24, oldMe: 24, target: 24, step: 0, speed: 0, strength: 0, frozen: 0, red: 0,
        combo: 0, bats: 0, lvl: 1, thr: newThrower(1), nextThr: 0, lastPx: null, up: { reach: 0, heal: 0, boots: 0, shield: 0, aim: 0 }, picks: null,
        banner: { text: S('ЗВЕЗДОПАД', 'STARFALL', 'YILDIZ YAĞMURU'), sub: S('Отбивай метеориты мечом', 'Bat the meteorites back', 'Göktaşlarını kılıçla geri vur'), t: 70, y: 110 } });
      closeBless();
      onScreen(view);
    },
    update(g, dt) {
      const d = g.data;
      if (d.picks) { for (let i = 1; i <= 3; i++) if (g.pressed['m' + i] && d.picks[i - 1]) chooseBless(g, i - 1); return; }
      // the pointer leads when it moves; the keys lead while held
      if (d.lastPx == null || Math.abs(g.ptr.x - d.lastPx) > 0.5 || g.ptr.clicked) { if (d.lastPx != null || g.ptr.clicked) d.target = clamp(g.ptr.x / PX, 1, 47); d.lastPx = g.ptr.x; }
      if (g.keys.left) d.target = Math.max(1, d.me - 1);
      if (g.keys.right) d.target = Math.min(47, d.me + 1);
      if (g.ptr.clicked || g.pressed.jump || g.pressed.fire || g.pressed.up) swing(g);
      d.k = ticks(d, dt, () => { if (g.state === 'play') tick(g); });
    },
    draw(g, c) {
      const d = g.data, k = d.k || 0, t = g.t;
      c.fillStyle = sky || (sky = skyGrad(c, H, '#0b0820', '#2a1f55')); c.fillRect(0, 0, W, H);
      starfield(c, W, H - 30, t, 90, 9);
      moon(c, 420, 70, 12);
      groundRow(c, W, H, sy(GROUND));
      if (!d.ms) { hero(c, 240, sy(GROUND), 2); img(c, icon('star_blade'), 248, sy(GROUND) - 40, 18); drawMob(c, 'meteor_thrower', 4, 220, 16, 40); return; }
      // the thrower on its cloud
      const thr = d.thr;
      if (thr) {
        const tx = lerp(thr.ox, thr.x, k) * PX, ty = sy(TOP) + (thr.fall ? thr.fall * thr.fall * 0.08 : 0);
        for (let i = -2; i <= 1; i++) img(c, icon('bright_cloud'), tx + i * 14 - 2, ty + 2 + (i % 2) * 2, 16);
        drawMob(c, 'meteor_thrower', thr.fall ? 4 : thr.throwT > 0 ? 1 : 4, tx - 20, ty - 34, 40, thr.dir < 0, thr.hurt % 2 ? 0.5 : 1);
        if (!thr.fall) { c.fillStyle = '#000'; c.fillRect(tx - 15, ty - 38, 30, 4); c.fillStyle = '#ff5c7a'; c.fillRect(tx - 15, ty - 38, 30 * thr.hp / thr.max, 4); }
      }
      for (const m of d.ms) {
        const col = KINDS[m.kind].color;
        c.fillStyle = col;
        for (let i = 0; i < m.trail.length; i += 2) { c.globalAlpha = 0.15 + 0.4 * i / m.trail.length; c.fillRect(Math.round(m.trail[i] * PX) - 2, Math.round(sy(m.trail[i + 1])) - 2, 4, 4); }
        c.globalAlpha = 1;
        const x = ix(m, k) * PX, y = sy(iy(m, k));
        c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(Math.round(m.spin * 2) / 2);
        img(c, icon(KINDS[m.kind].icon), -9, -9, 18);
        c.restore();
      }
      // the player and the sword
      const px = lerp(d.oldMe, d.me, k) * PX, py = sy(GROUND);
      hero(c, px, py, 2, { step: d.step, tint: d.frozen > 0 ? '#bfefff' : d.strength > 0 ? '#ffb0a8' : d.speed > 0 ? '#bff4ff' : null, arm: d.swing > 0 ? 2 : 0 });
      c.save(); c.translate(Math.round(px + 10), Math.round(py - 26));
      c.rotate(d.swing > 0 ? -2.2 + (8 - d.swing) * 0.45 : -0.5);
      img(c, icon('star_blade'), -2, -18, 20);
      c.restore();
      if (d.swing > 0) pxCircle(c, px, py - 12, (3.4 + 0.6 * (d.up ? d.up.reach : 0)) * PX, 'rgba(255,255,255,0.35)', 8);
      for (const f of d.fx) {
        const q = f.t / 26;
        c.globalAlpha = 1 - q;
        if (f.ring) pxCircle(c, f.x * PX, sy(GROUND), f.ring * PX * (0.4 + 0.6 * q), f.color, 5, f.ring * PX * 0.3 * (0.4 + 0.6 * q));
        if (f.bolt) { c.fillStyle = '#fff6a0'; let x0 = f.x * PX + rand(-20, 20), y0 = 0; for (let i = 1; i <= 7; i++) { const x1 = f.x * PX + (i < 7 ? rand(-12, 12) : 0), y1 = sy(GROUND) * i / 7; const n = 10; for (let j = 0; j <= n; j++) c.fillRect(Math.round(x0 + (x1 - x0) * j / n), Math.round(y0 + (y1 - y0) * j / n), 2, 2); x0 = x1; y0 = y1; } }
        c.globalAlpha = 1;
      }
      if (d.red) { c.globalAlpha = d.red / 25; c.fillStyle = '#ff2a4a'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      const b = [];
      if (d.speed > 0) b.push([S('СКОР ', 'SPD ', 'HIZ ') + Math.ceil(d.speed / 20), '#6FE3FF']);
      if (d.strength > 0) b.push([S('СИЛА ', 'STR ', 'GÜÇ ') + Math.ceil(d.strength / 20), '#E8463A']);
      if (d.frozen > 0) b.push([S('ЛЁД', 'ICE', 'BUZ'), '#BFEFFF']);
      if (d.combo >= 5) b.push(['×' + Math.min(4, 1 + Math.floor(d.combo / 5)), '#ffd23f']);
      b.forEach(([s, col], i) => text(c, s, 8 + i * 64, H - 6, { size: 7, color: col }));
      banner(c, W, d.banner);
    },
    hud(g) {
      const d = g.data;
      return [S('Очки ', 'Score ', 'Puan ') + g.score, d.thr ? S('Метатель ', 'Thrower ', 'Atıcı ') + d.thr.lvl : '', d.hp != null ? hearts(Math.ceil(d.hp / 2)) : ''];
    },
    overExtra(g) {
      const d = g.data;
      return el('div', { style: { fontSize: '0.85em', color: '#d4cdf6' } }, S(`Отбито ${d.bats} · метателей повержено ${d.downs || 0} · продержался ${Math.round(d.t / 20)} с`, `Batted ${d.bats} · throwers down ${d.downs || 0} · lasted ${Math.round(d.t / 20)} s`, `Vurulan ${d.bats} · düşen atıcı ${d.downs || 0} · ${Math.round(d.t / 20)} sn`));
    },
  };
  const stop = game(view, meta, def);
  view.append(el('div.legend', Object.entries(KINDS).map(([, v]) => el('span', el('img', { src: `img/icon/${v.icon}.png`, alt: '' }), S(...v.name)))),
    el('p.small.muted', S('Цвета, виды и радиусы — из кода мода (Meteorites215): обычный ранит в 2,5 блока, динамитный и грозовой — в 4, ледяной замораживает, скорость действует 30 с, сила — 20 с, целебный лечит 3 ♥; полый здесь даёт случайное зелье.',
      'The colours, kinds and ranges are the mod\'s code (Meteorites215): a plain one hurts within 2.5 blocks, dynamite and storm ones within 4, a frost one freezes, speed lasts 30 s, strength 20 s, a healing one heals 3 ♥; the hollow one gives a random potion here.',
      'Renkler, türler ve menziller modun kodundan (Meteorites215).')));
  return stop;
}
