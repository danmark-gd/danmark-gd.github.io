// Pictures for the games: the mod's item icons, its mobs (sprite sheets rendered from their real 3D models, see
// img/sprites/README.txt), the mobs' faces, block tiles drawn here, and the player's head: the visitor's own skin by
// their Minecraft nickname (loaded by their browser from mc-heads.net), or our cosmonaut when there is none.
import { store } from './core.js';

const cache = new Map();
function load(src) {
  if (!cache.has(src)) {
    const im = new Image();
    im.decoding = 'async';
    im.src = src;
    cache.set(src, im);
  }
  return cache.get(src);
}
export const ready = im => im && im.complete && im.naturalWidth > 0;
export const icon = name => load(`img/icon/${name}.png`);
export const sheet = id => load(`img/sprites/${id}.png`);
/** Frames in a mob sheet: 4 walking (side, facing right), then 1 standing face-on; each SPR x SPR. */
export const SPR = 96, FRAMES = 5;
export function drawMob(g, id, frame, x, y, size, flip = false, alpha = 1) {
  const im = sheet(id);
  if (!ready(im)) return false;
  g.save();
  g.globalAlpha = alpha;
  g.imageSmoothingEnabled = false;
  if (flip) { g.translate(x + size, y); g.scale(-1, 1); g.drawImage(im, (frame % FRAMES) * SPR, 0, SPR, SPR, 0, 0, size, size); }
  else g.drawImage(im, (frame % FRAMES) * SPR, 0, SPR, SPR, x, y, size, size);
  g.restore();
  return true;
}
/** A mob sheet's standing frame as a data URL (for an <img>). */
export async function mobSprite(id) {
  const im = sheet(id);
  if (!ready(im)) await new Promise(r => { im.onload = r; im.onerror = r; setTimeout(r, 3000); });
  if (!ready(im)) return null;
  const c = document.createElement('canvas'); c.width = c.height = SPR;
  c.getContext('2d').drawImage(im, 4 * SPR, 0, SPR, SPR, 0, 0, SPR, SPR);
  return c.toDataURL();
}
export const MOBS = ['titan_golem', 'little_titan', 'meteor_thrower', 'radioactive_zombie', 'irradiated_brute', 'wastes_stalker', 'frost_skeleton',
  'radioactive_spider', 'radioactive_creeper', 'radioactive_rat', 'glowhorn', 'temple_guardian', 'void_tyrant'];
const FACE = { titan_golem: 'titan', radioactive_zombie: 'rad_zombie', irradiated_brute: 'brute', wastes_stalker: 'stalker', frost_skeleton: 'frost_skeleton',
  radioactive_spider: 'spider', radioactive_creeper: 'creeper', glowhorn: 'glowhorn', meteor_thrower: 'meteor_thrower', temple_guardian: 'guard_golem' };
/** A mob's face (mood 0..9), as a 64 px canvas; null if the mob has no face atlas. */
export function face(id, mood = 0) {
  const a = FACE[id] || id;
  const key = 'face:' + a + ':' + mood;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const im = load(`img/faces/${a}.png`);
  const paint = () => { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; const w = im.width / 10, h = im.height / 2; g.drawImage(im, (mood % 10) * w, 0, w, h, 0, 0, 64, 64); };
  if (ready(im)) paint(); else im.addEventListener('load', paint);
  cache.set(key, c);
  return c;
}

// ------------------------------------------------------------------ blocks drawn here (no game textures)
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const PAL = {
  dirt: [[96, 64, 40], [140, 98, 64], [122, 84, 54]],
  stone: [[104, 104, 112], [140, 140, 148], [124, 124, 132]],
  wastes: [[120, 70, 200], [146, 96, 228], [132, 82, 214]],
  moon: [[180, 200, 230], [214, 230, 250], [196, 214, 240]],
  goo: [[90, 200, 60], [150, 240, 90], [120, 220, 70]],
  plate: [[70, 74, 92], [100, 106, 128], [86, 90, 110]],
  amber: [[200, 120, 30], [250, 180, 60], [226, 150, 44]],
  wood: [[110, 78, 44], [150, 110, 64], [132, 94, 54]],
  leaves: [[52, 128, 40], [84, 160, 52], [66, 144, 46]],
  snow: [[222, 232, 244], [250, 252, 255], [238, 244, 252]],
  obsidian: [[22, 14, 38], [48, 30, 80], [34, 22, 58]],
};
/** A 16 x 16 block, scaled to size; 'grass' and 'wastes_grass' have a lip on top. */
export function tile(kind, size = 16, seed = 1) {
  const key = 'tile:' + kind + ':' + size + ':' + seed;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const k = size / 16;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const r = hash(x, y, seed);
    let pal = PAL[kind] || PAL.stone;
    if (kind === 'grass' || kind === 'wastes_grass') {
      const lip = y < 3 + (hash(x, 99, seed) < 0.5 ? 1 : 0);
      pal = lip ? (kind === 'grass' ? [[86, 150, 44], [104, 176, 52], [96, 164, 48]] : PAL.wastes) : PAL.dirt;
    }
    const col = pal[r < 0.18 ? 0 : r < 0.36 ? 1 : 2];
    g.fillStyle = `rgb(${col})`;
    g.fillRect(Math.floor(x * k), Math.floor(y * k), Math.ceil(k), Math.ceil(k));
  }
  if (kind === 'plate') { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, size, k); g.fillRect(0, 0, k, size); g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(0, size - k, size, k); }
  cache.set(key, c);
  return c;
}

// ------------------------------------------------------------------ the player's head
export function nick() { return store.get('nick', ''); }
export function setNick(n) {
  n = String(n || '').trim().replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);
  store.set('nick', n);
  cache.delete('player');
  return n;
}
/** The player's head, 64 px: the skin of their nickname, or the cosmonaut. */
export function playerHead() {
  if (cache.has('player')) return cache.get('player');
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  cosmonaut(g);
  const n = nick();
  if (n) {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => { g.clearRect(0, 0, 64, 64); g.drawImage(im, 0, 0, 64, 64); };
    im.src = `https://mc-heads.net/avatar/${encodeURIComponent(n)}/64`;
  }
  cache.set('player', c);
  return c;
}
function cosmonaut(g) {
  // our own explorer of the wastes: a white helmet, a dark visor with a lime glint, a violet stripe
  const P = ['wwwwwwww', 'wWWWWWWw', 'wvvvvvvW', 'wvlvvvvW', 'wvvvvvvW', 'wWWWWWWw', 'wppppppw', 'wwwwwwww'];
  const C = { w: '#c9c6d6', W: '#f2f0fa', v: '#1b1736', l: '#aaec54', p: '#7a5cc7' };
  P.forEach((row, y) => [...row].forEach((ch, x) => { g.fillStyle = C[ch]; g.fillRect(x * 8, y * 8, 8, 8); }));
}
