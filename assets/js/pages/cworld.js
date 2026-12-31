// «Космический мир» (Cosmic World): the site's own block-world engine in the spirit of Minecraft, with the mod's things.
// The owner, 16.12.2026: «найди такой способ, чтобы симулировать настоящий Майнкрафт с модом. Только чтобы никого из нас
// не засудили. Прямо в браузере, как, например, eaglercraft». Eaglercraft is the real game's code and pictures put on the
// web; that is what gets people sued. So this is a clean-room engine written here from scratch: no code, textures, sounds
// or data of Minecraft. The world generator, the physics, the lighting and every vanilla-like block picture (grass, dirt,
// stone, logs…) are drawn by this file's code at 16×16. The mod's blocks (img/blocks), items (img/icon) and mobs
// (data/models) are the Cosmic Cannon mod's own art, and its ores, recipes and numbers come from data/*.json.
import { el, lang, data } from '../core.js';
import { audio } from '../audio.js';
import { THREE, loadModel, buildCreature, POSES, move } from '../mc3d.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const N = (ru, en, tr) => ({ ru, en, tr: tr ?? en });
const nm = o => (o ? (o[lang()] ?? o.en ?? o.ru) : '');
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ===================================================================== numbers of the world
const CS = 16, CH = 128, SEA = 62;                 // chunk size, world height, sea level
const CV = CS * CS * CH;                           // cells in a chunk
const idx = (x, y, z) => (y << 8) | (z << 4) | x;
const ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const mcY = y => clamp(Math.round((y + 64) / 2), 1, CH - 2);   // the game's height (−64…160) on our 128-high world

// ===================================================================== random and noise (our own)
function rng(a) {
  a = a >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash(a, b, c) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function perlin(seed) {
  const r = rng(seed), p = new Uint8Array(512), perm = new Uint8Array(256);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const g3 = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  const g2 = (h, x, y) => { switch (h & 7) { case 0: return x + y; case 1: return y - x; case 2: return x - y; case 3: return -x - y; case 4: return x * 1.4; case 5: return -x * 1.4; case 6: return y * 1.4; default: return -y * 1.4; } };
  function n3(x, y, z) {
    let X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z; X &= 255; Y &= 255; Z &= 255;
    const u = fade(x), v = fade(y), w = fade(z);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    const x1 = g3(p[AA], x, y, z) + u * (g3(p[BA], x - 1, y, z) - g3(p[AA], x, y, z));
    const x2 = g3(p[AB], x, y - 1, z) + u * (g3(p[BB], x - 1, y - 1, z) - g3(p[AB], x, y - 1, z));
    const x3 = g3(p[AA + 1], x, y, z - 1) + u * (g3(p[BA + 1], x - 1, y, z - 1) - g3(p[AA + 1], x, y, z - 1));
    const x4 = g3(p[AB + 1], x, y - 1, z - 1) + u * (g3(p[BB + 1], x - 1, y - 1, z - 1) - g3(p[AB + 1], x, y - 1, z - 1));
    const y1 = x1 + v * (x2 - x1), y2 = x3 + v * (x4 - x3);
    return y1 + w * (y2 - y1);
  }
  function n2(x, y) {
    let X = Math.floor(x), Y = Math.floor(y);
    x -= X; y -= Y; X &= 255; Y &= 255;
    const u = fade(x), v = fade(y);
    const a = g2(p[p[X] + Y], x, y), b = g2(p[p[X + 1] + Y], x - 1, y), c = g2(p[p[X] + Y + 1], x, y - 1), d = g2(p[p[X + 1] + Y + 1], x - 1, y - 1);
    const k1 = a + u * (b - a), k2 = c + u * (d - c);
    return (k1 + v * (k2 - k1)) * 0.7;
  }
  function f2(x, y, oct) { let s = 0, a = 1, t = 0, f = 1; for (let i = 0; i < oct; i++) { s += n2(x * f + i * 17.3, y * f - i * 9.1) * a; t += a; a *= 0.5; f *= 2; } return s / t; }
  return { n2, n3, f2 };
}

// ===================================================================== pictures: our own 16×16 drawings
// Every vanilla-like block is painted here by rules (noise, specks, stripes, rings), not copied from anywhere.
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function put(d, x, y, c, a = 255) { if (x < 0 || y < 0 || x > 15 || y > 15) return; const i = (y * 16 + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; }
function shade(c, k) { return [clamp(c[0] + k, 0, 255), clamp(c[1] + k, 0, 255), clamp(c[2] + k, 0, 255)]; }
function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function noiseFill(d, R, c, v, a = 255) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, shade(c, (R() - 0.5) * 2 * v), a); }
function specks(d, R, n, c, v = 8) { for (let i = 0; i < n; i++) put(d, R() * 16 | 0, R() * 16 | 0, shade(c, (R() - 0.5) * v)); }
function blob(d, R, x, y, c, n) { for (let i = 0; i < n; i++) { put(d, x, y, shade(c, (R() - 0.5) * 30)); const k = R() * 4 | 0; x += k === 0 ? 1 : k === 1 ? -1 : 0; y += k === 2 ? 1 : k === 3 ? -1 : 0; x = clamp(x, 0, 15); y = clamp(y, 0, 15); } }
function voronoi(d, R, n, colors, edge) {
  const pts = []; for (let i = 0; i < n; i++) pts.push([R() * 16, R() * 16, colors[i % colors.length], (R() - 0.5) * 24]);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let b1 = 1e9, b2 = 1e9, best = null;
    for (const p of pts) for (let ox = -16; ox <= 16; ox += 16) for (let oy = -16; oy <= 16; oy += 16) {
      const dd = Math.hypot(p[0] + ox - x, p[1] + oy - y);
      if (dd < b1) { b2 = b1; b1 = dd; best = p; } else if (dd < b2) b2 = dd;
    }
    const c = shade(best[2], best[3] + (R() - 0.5) * 10 - b1 * 2.2);
    put(d, x, y, b2 - b1 < 1.1 && edge ? edge : c);
  }
}
const PAINT = {
  dirt(d, R) { noiseFill(d, R, [134, 96, 67], 16); specks(d, R, 18, [104, 72, 50]); specks(d, R, 10, [165, 124, 90]); specks(d, R, 4, [120, 120, 120]); },
  grass_top(d, R) { noiseFill(d, R, [98, 158, 56], 20); specks(d, R, 34, [74, 126, 40]); specks(d, R, 14, [128, 186, 78]); },
  grass_side(d, R) {
    PAINT.dirt(d, R);
    for (let x = 0; x < 16; x++) { const h = 2 + (R() * 3 | 0) + (x % 5 === 2 ? 2 : 0); for (let y = 0; y < h; y++) put(d, x, y, shade([98, 158, 56], (R() - 0.5) * 34 - y * 4)); }
  },
  snowy_side(d, R) { PAINT.dirt(d, R); for (let x = 0; x < 16; x++) { const h = 3 + (R() * 2 | 0) + (x % 4 === 1 ? 1 : 0); for (let y = 0; y < h; y++) put(d, x, y, shade([236, 242, 250], (R() - 0.5) * 12)); } },
  stone(d, R) {
    noiseFill(d, R, [126, 126, 128], 12);
    for (let i = 0; i < 7; i++) { const x = R() * 16 | 0, y = R() * 16 | 0, l = 2 + (R() * 4 | 0); for (let k = 0; k < l; k++) put(d, x + k, y, shade([104, 104, 106], (R() - 0.5) * 10)); }
    specks(d, R, 10, [150, 150, 152]);
  },
  cobblestone(d, R) { voronoi(d, R, 9, [[128, 128, 128], [112, 112, 112], [142, 142, 142], [100, 100, 100]], [66, 66, 68]); },
  bedrock(d, R) { noiseFill(d, R, [62, 62, 64], 46); specks(d, R, 20, [20, 20, 22]); },
  sand(d, R) { noiseFill(d, R, [220, 208, 160], 9); specks(d, R, 22, [196, 182, 132]); specks(d, R, 8, [238, 228, 190]); },
  gravel(d, R) { voronoi(d, R, 14, [[130, 124, 120], [108, 100, 96], [150, 146, 142], [92, 86, 84]], null); },
  sandstone(d, R) { noiseFill(d, R, [216, 202, 152], 7); for (const yy of [3, 9, 13]) for (let x = 0; x < 16; x++) put(d, x, yy, shade([190, 172, 120], (R() - 0.5) * 10)); },
  sandstone_top(d, R) { noiseFill(d, R, [222, 210, 162], 6); },
  water(d, R) { noiseFill(d, R, [52, 98, 210], 10, 175); for (let i = 0; i < 6; i++) { const y = R() * 16 | 0, x = R() * 16 | 0; for (let k = 0; k < 4; k++) put(d, x + k, y, [110, 160, 240], 175); } },
  lava(d, R) { noiseFill(d, R, [214, 90, 18], 18); for (let i = 0; i < 9; i++) blob(d, R, R() * 16 | 0, R() * 16 | 0, [255, 186, 44], 5); specks(d, R, 12, [150, 40, 10]); },
  lava_glow(d, R) { PAINT.lava(d, R); },
  log_side(d, R) {
    for (let x = 0; x < 16; x++) { const dark = x % 4 === 0 || (x % 7 === 3); for (let y = 0; y < 16; y++) put(d, x, y, shade(dark ? [78, 60, 36] : [106, 82, 50], (R() - 0.5) * 16)); }
    for (let i = 0; i < 5; i++) { const x = R() * 16 | 0, y = R() * 16 | 0; put(d, x, y, [60, 46, 28]); put(d, x, y + 1, [60, 46, 28]); }
  },
  log_top(d, R) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      const c = r > 6.6 ? [96, 74, 44] : (Math.round(r) % 2 === 0 ? [160, 128, 80] : [182, 148, 94]);
      put(d, x, y, shade(c, (R() - 0.5) * 12));
    }
  },
  leaves(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const hole = R() < 0.2; put(d, x, y, shade([62, 124, 42], (R() - 0.5) * 50), hole ? 0 : 255); } },
  planks(d, R) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, shade([164, 132, 80], (R() - 0.5) * 12 + (y % 4 === 1 ? 6 : 0)));
    for (let y = 3; y < 16; y += 4) for (let x = 0; x < 16; x++) put(d, x, y, [118, 92, 54]);
    for (let r = 0; r < 4; r++) { const x = (r % 2 ? 4 : 11); for (let y = r * 4; y < r * 4 + 3; y++) put(d, x, y, [126, 98, 58]); }
    for (let i = 0; i < 6; i++) { const y = R() * 16 | 0, x = R() * 13 | 0; if (y % 4 !== 3) for (let k = 0; k < 3; k++) put(d, x + k, y, [146, 114, 68]); }
  },
  spruce_side(d, R) { for (let x = 0; x < 16; x++) { const dark = x % 3 === 0; for (let y = 0; y < 16; y++) put(d, x, y, shade(dark ? [50, 36, 22] : [74, 54, 32], (R() - 0.5) * 12)); } },
  spruce_top(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); put(d, x, y, shade(r > 6.6 ? [60, 42, 26] : Math.round(r) % 2 ? [120, 92, 58] : [104, 78, 48], (R() - 0.5) * 10)); } },
  spruce_leaves(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, shade([44, 84, 56], (R() - 0.5) * 36), R() < 0.18 ? 0 : 255); },
  glass(d, R) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, [0, 0, 0], 0);
    for (let k = 0; k < 16; k++) { put(d, k, 0, [214, 236, 246]); put(d, k, 15, [180, 210, 226]); put(d, 0, k, [214, 236, 246]); put(d, 15, k, [180, 210, 226]); }
    for (let k = 0; k < 4; k++) { put(d, 3 + k, 6 - k, [240, 250, 255], 200); put(d, 9 + k, 12 - k, [240, 250, 255], 160); }
  },
  table_top(d, R) { PAINT.planks(d, R); for (let k = 0; k < 16; k++) { put(d, k, 0, [92, 66, 38]); put(d, k, 15, [92, 66, 38]); put(d, 0, k, [92, 66, 38]); put(d, 15, k, [92, 66, 38]); } for (let k = 3; k < 13; k++) { put(d, k, 7, [110, 80, 46]); put(d, 7, k, [110, 80, 46]); } },
  table_side(d, R) {
    PAINT.planks(d, R);
    for (let x = 0; x < 16; x++) for (let y = 0; y < 3; y++) put(d, x, y, shade([120, 88, 50], (R() - 0.5) * 10));
    for (let k = 0; k < 5; k++) put(d, 3, 5 + k, [80, 80, 84]); for (let k = 0; k < 3; k++) put(d, 2 + k, 5, [150, 150, 156]);
    for (let k = 0; k < 6; k++) put(d, 10 + (k >> 1), 5 + k, [96, 70, 40]); put(d, 12, 5, [170, 170, 176]); put(d, 13, 5, [170, 170, 176]);
  },
  furnace_side(d, R) { noiseFill(d, R, [112, 112, 114], 8); for (let k = 0; k < 16; k++) { put(d, k, 0, [86, 86, 88]); put(d, k, 15, [80, 80, 82]); put(d, 0, k, [92, 92, 94]); put(d, 15, k, [80, 80, 82]); } },
  furnace_top(d, R) { noiseFill(d, R, [118, 118, 120], 6); for (let k = 2; k < 14; k++) { put(d, k, 2, [92, 92, 94]); put(d, k, 13, [92, 92, 94]); put(d, 2, k, [92, 92, 94]); put(d, 13, k, [92, 92, 94]); } },
  furnace_front(d, R) { PAINT.furnace_side(d, R); for (let y = 8; y < 14; y++) for (let x = 4; x < 12; x++) put(d, x, y, y > 11 ? [40, 30, 26] : [22, 20, 20]); for (let x = 3; x < 13; x++) put(d, x, 7, [70, 70, 72]); for (let x = 4; x < 12; x += 2) put(d, x, 3, [60, 60, 62]); },
  furnace_lit(d, R) { PAINT.furnace_front(d, R); for (let y = 10; y < 14; y++) for (let x = 5; x < 11; x++) put(d, x, y, R() < 0.5 ? [255, 170, 40] : [230, 90, 20]); },
  furnace_lit_glow(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, [0, 0, 0], 0); for (let y = 10; y < 14; y++) for (let x = 5; x < 11; x++) put(d, x, y, R() < 0.5 ? [255, 170, 40] : [230, 100, 30]); },
  torch(d, R) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, [0, 0, 0], 0);
    for (let y = 6; y < 16; y++) { put(d, 7, y, [110, 82, 46]); put(d, 8, y, [88, 64, 36]); }
    put(d, 7, 5, [255, 220, 90]); put(d, 8, 5, [255, 200, 60]); put(d, 7, 4, [255, 246, 170]); put(d, 8, 4, [255, 230, 120]); put(d, 7, 3, [255, 160, 40]); put(d, 8, 6, [200, 90, 20]); put(d, 7, 6, [230, 120, 30]);
  },
  torch_glow(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, [0, 0, 0], 0); put(d, 7, 5, [255, 220, 90]); put(d, 8, 5, [255, 200, 60]); put(d, 7, 4, [255, 246, 170]); put(d, 8, 4, [255, 230, 120]); put(d, 7, 3, [255, 160, 40]); },
  deep_stone(d, R) { noiseFill(d, R, [74, 74, 82], 9); for (let i = 0; i < 9; i++) { const x = R() * 16 | 0, y = R() * 16 | 0, l = 3 + (R() * 5 | 0); for (let k = 0; k < l; k++) put(d, x + k, y, [56, 56, 64]); } },
  snow(d, R) { noiseFill(d, R, [238, 244, 250], 5); specks(d, R, 10, [210, 224, 240]); },
  cactus_side(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, shade(x % 4 === 1 ? [52, 110, 38] : [78, 146, 52], (R() - 0.5) * 10)); for (let i = 0; i < 10; i++) put(d, (R() * 4 | 0) * 4 + 3, R() * 16 | 0, [226, 226, 190]); },
  cactus_top(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); put(d, x, y, shade(r > 6 ? [52, 110, 38] : [96, 160, 64], (R() - 0.5) * 10)); } },
  short_grass(d, R) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, [0, 0, 0], 0);
    for (let i = 0; i < 8; i++) { let x = 1 + R() * 14, h = 6 + R() * 8 | 0, lean = (R() - 0.5) * 0.5; const c = shade([90, 154, 50], (R() - 0.5) * 40); for (let y = 15; y > 15 - h; y--) { put(d, Math.round(x), y, shade(c, (15 - y) * 2)); x += lean; } }
  },
  flower_red(d, R) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, [0, 0, 0], 0);
    for (let y = 7; y < 16; y++) put(d, 7, y, [60, 130, 40]); put(d, 6, 11, [70, 150, 46]); put(d, 5, 10, [70, 150, 46]); put(d, 8, 12, [70, 150, 46]); put(d, 9, 11, [70, 150, 46]);
    for (const [x, y] of [[6, 4], [7, 3], [8, 4], [7, 5], [6, 5], [8, 5], [6, 6], [8, 6], [7, 6], [5, 5], [9, 5]]) put(d, x, y, [214, 34, 40]); put(d, 7, 4, [40, 20, 20]);
  },
  flower_yellow(d, R) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, [0, 0, 0], 0);
    for (let y = 8; y < 16; y++) put(d, 8, y, [60, 130, 40]); put(d, 9, 12, [70, 150, 46]); put(d, 7, 11, [70, 150, 46]);
    for (const [x, y] of [[7, 5], [8, 4], [9, 5], [8, 6], [7, 6], [9, 6], [8, 7], [7, 4], [9, 4]]) put(d, x, y, [250, 214, 40]); put(d, 8, 5, [230, 150, 20]);
  },
  chest_side(d, R) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, shade([156, 108, 52], (R() - 0.5) * 12));
    for (let k = 0; k < 16; k++) { put(d, k, 0, [86, 56, 26]); put(d, k, 15, [86, 56, 26]); put(d, 0, k, [86, 56, 26]); put(d, 15, k, [86, 56, 26]); put(d, k, 5, [96, 62, 30]); }
  },
  chest_front(d, R) { PAINT.chest_side(d, R); for (let y = 4; y < 8; y++) { put(d, 7, y, [190, 190, 196]); put(d, 8, y, [150, 150, 156]); } },
  chest_top(d, R) { PAINT.chest_side(d, R); for (let k = 0; k < 16; k++) put(d, k, 5, shade([156, 108, 52], -6)); },
  stone_bricks(d, R) {
    noiseFill(d, R, [124, 124, 126], 8);
    for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) put(d, x, y + 3, [84, 84, 86]);
    for (let r = 0; r < 4; r++) { const o = r % 2 ? 4 : 12; for (let y = r * 4; y < r * 4 + 3; y++) put(d, o, y, [84, 84, 86]); }
  },
  smooth_stone(d, R) { noiseFill(d, R, [162, 162, 164], 4); for (let k = 0; k < 16; k++) { put(d, k, 0, [140, 140, 142]); put(d, k, 15, [132, 132, 134]); put(d, 0, k, [140, 140, 142]); put(d, 15, k, [132, 132, 134]); } },
  blast_front(d, R) { noiseFill(d, R, [76, 76, 82], 6); for (let y = 2; y < 14; y += 3) for (let x = 2; x < 14; x++) put(d, x, y, [50, 50, 56]); for (let y = 9; y < 14; y++) for (let x = 5; x < 11; x++) put(d, x, y, [26, 22, 22]); },
  blast_side(d, R) { noiseFill(d, R, [96, 96, 102], 6); for (let k = 0; k < 16; k++) { put(d, k, 7, [66, 66, 72]); put(d, 7, k, [70, 70, 76]); } specks(d, R, 6, [140, 140, 146]); },
  obsidian(d, R) { noiseFill(d, R, [22, 16, 34], 8); for (let i = 0; i < 7; i++) blob(d, R, R() * 16 | 0, R() * 16 | 0, [62, 40, 96], 4); },
  metal_block(d, R, c) {
    noiseFill(d, R, c, 6);
    for (let k = 0; k < 16; k++) { put(d, k, 0, shade(c, 30)); put(d, 0, k, shade(c, 24)); put(d, k, 15, shade(c, -40)); put(d, 15, k, shade(c, -34)); }
    for (let k = 3; k < 13; k++) { put(d, k, 3, shade(c, -18)); put(d, 3, k, shade(c, -18)); }
  },
  crack(d, R, stage) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, [0, 0, 0], 0);
    const r = rng(777);
    for (let s = 0; s <= stage; s++) for (let line = 0; line < 2; line++) {
      let x = 2 + r() * 12, y = 2 + r() * 12; const dx = (r() - 0.5) * 2, dy = (r() - 0.5) * 2;
      for (let k = 0; k < 3 + s; k++) { put(d, Math.round(x), Math.round(y), [20, 20, 20], 210); x += dx + (r() - 0.5); y += dy + (r() - 0.5); }
    }
  },
  wish_side(d, R) {
    noiseFill(d, R, [44, 38, 70], 6);
    for (let k = 0; k < 16; k++) { put(d, k, 0, [90, 80, 130]); put(d, k, 15, [26, 22, 44]); put(d, 0, k, [90, 80, 130]); put(d, 15, k, [26, 22, 44]); }
    for (let y = 3; y < 13; y++) for (let x = 4; x < 12; x++) { const t = Math.hypot(x - 7.5, y - 7.5) / 6; put(d, x, y, mix3([250, 230, 255], [130, 60, 220], t)); }
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) put(d, x, y, [180, 170, 210]);
  },
  wish_side_glow(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const t = Math.hypot(x - 7.5, y - 7.5) / 6; const inside = y >= 3 && y < 13 && x >= 4 && x < 12; put(d, x, y, inside ? mix3([250, 230, 255], [150, 70, 240], t) : [0, 0, 0], inside ? 255 : 0); } },
  wish_top(d, R) {
    noiseFill(d, R, [40, 34, 66], 6);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const ax = Math.abs(x - 7.5), ay = Math.abs(y - 7.5); if (ax + ay < 4 || (ax < 0.8 && ay < 7) || (ay < 0.8 && ax < 7)) put(d, x, y, ax + ay < 2 ? [255, 255, 255] : [200, 150, 255]); }
  },
  wish_top_glow(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const ax = Math.abs(x - 7.5), ay = Math.abs(y - 7.5); const on = ax + ay < 4 || (ax < 0.8 && ay < 7) || (ay < 0.8 && ax < 7); put(d, x, y, on ? (ax + ay < 2 ? [255, 255, 255] : [200, 150, 255]) : [0, 0, 0], on ? 255 : 0); } },
  molten_ti(d, R) { noiseFill(d, R, [255, 150, 40], 20); for (let k = 0; k < 16; k += 5) for (let x = 0; x < 16; x++) { put(d, x, k, [255, 220, 120]); put(d, k, x, [255, 220, 120]); } specks(d, R, 14, [200, 60, 10]); },
  divine_ti(d, R) { noiseFill(d, R, [242, 238, 255], 6); for (let k = 0; k < 16; k += 5) for (let x = 0; x < 16; x++) { put(d, x, k, [214, 196, 255]); put(d, k, x, [214, 196, 255]); } specks(d, R, 10, [176, 110, 255]); },
  divine_ti_glow(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(d, x, y, [0, 0, 0], 0); specks(d, R, 12, [190, 120, 255]); },
  anvil_top(d, R) { noiseFill(d, R, [62, 62, 66], 6); for (let y = 3; y < 13; y++) for (let x = 2; x < 14; x++) put(d, x, y, shade([92, 92, 98], (R() - 0.5) * 8)); },
  anvil_side(d, R) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const w = y < 5 ? 0 : y < 11 ? 5 : 2; put(d, x, y, x >= w && x < 16 - w ? shade([74, 74, 80], (R() - 0.5) * 8) : [0, 0, 0], x >= w && x < 16 - w ? 255 : 0); } },
  smith_top(d, R) { noiseFill(d, R, [52, 46, 60], 6); for (let k = 1; k < 15; k++) { put(d, k, 1, [150, 150, 160]); put(d, k, 14, [150, 150, 160]); put(d, 1, k, [150, 150, 160]); put(d, 14, k, [150, 150, 160]); } for (let k = 5; k < 11; k++) put(d, k, k, [200, 160, 255]); },
  smith_side(d, R) { PAINT.planks(d, R); for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) put(d, x, y, shade([60, 56, 66], (R() - 0.5) * 8)); },
  moon_dust(d, R) { noiseFill(d, R, [176, 176, 182], 10); specks(d, R, 20, [140, 140, 148]); specks(d, R, 6, [210, 210, 216]); },
  clouds(d, R) { noiseFill(d, R, [255, 255, 255], 0); },
};
// ores of the game's kind, ours: our stone with clusters of the ore's colour
const ORE_COL = { coal: [[38, 38, 40], [66, 66, 70]], iron: [[216, 170, 130], [236, 204, 170]], copper: [[200, 110, 60], [90, 170, 130]], gold: [[250, 214, 50], [255, 240, 140]],
  redstone: [[210, 20, 20], [255, 80, 70]], lapis: [[30, 70, 190], [80, 120, 230]], diamond: [[70, 220, 220], [190, 255, 250]], emerald: [[30, 190, 80], [120, 240, 150]] };
function paintOre(d, R, base, cols) {
  base(d, R);
  for (let i = 0; i < 5; i++) {
    const x = 1 + (R() * 13 | 0), y = 1 + (R() * 13 | 0);
    put(d, x, y, cols[0]); put(d, x + 1, y, cols[0]); put(d, x, y + 1, cols[0]); if (R() < 0.6) put(d, x + 1, y + 1, cols[1]); else put(d, x - 1, y, cols[0]);
  }
}

// ===================================================================== textures: name -> layer of a texture array
const TEX = [];             // {name, paint|file, glow, frame}
const TEXI = {};
function T(name, src, glow) { if (TEXI[name] != null) return; TEXI[name] = TEX.length; TEX.push({ name, src, glow }); }
for (const k of ['dirt', 'grass_top', 'grass_side', 'snowy_side', 'stone', 'cobblestone', 'bedrock', 'sand', 'gravel', 'sandstone', 'sandstone_top', 'water', 'log_side', 'log_top', 'leaves', 'planks',
  'spruce_side', 'spruce_top', 'spruce_leaves', 'glass', 'table_top', 'table_side', 'furnace_side', 'furnace_top', 'furnace_front', 'deep_stone', 'snow', 'cactus_side', 'cactus_top', 'short_grass',
  'flower_red', 'flower_yellow', 'chest_side', 'chest_front', 'chest_top', 'stone_bricks', 'smooth_stone', 'blast_front', 'blast_side', 'obsidian', 'anvil_top', 'anvil_side', 'smith_top', 'smith_side', 'molten_ti', 'moon_dust']) T(k, { paint: k });
T('lava', { paint: 'lava' }, { paint: 'lava_glow' });
T('torch', { paint: 'torch' }, { paint: 'torch_glow' });
T('furnace_lit', { paint: 'furnace_lit' }, { paint: 'furnace_lit_glow' });
T('wish_side', { paint: 'wish_side' }, { paint: 'wish_side_glow' });
T('wish_top', { paint: 'wish_top' }, { paint: 'wish_top_glow' });
T('divine_ti', { paint: 'divine_ti' }, { paint: 'divine_ti_glow' });
for (const [k, c] of [['iron_block', [214, 214, 218]], ['gold_block', [246, 206, 58]], ['diamond_block', [96, 222, 214]], ['coal_block', [40, 40, 44]]]) T(k, { paint: 'metal_block', arg: c });
for (const o of Object.keys(ORE_COL)) { T(o + '_ore', { ore: o, base: 'stone' }); T('deep_' + o + '_ore', { ore: o, base: 'deep_stone' }); }
for (let s = 0; s < 10; s++) T('crack' + s, { paint: 'crack', arg: s });
// the mod's own block pictures (img/blocks, copied from the mod); a few are overlays we put on our stone
const MODTEX = ['luminite_ore', 'deepslate_luminite_ore', 'meteorite_ore', 'moonstone_ore', 'amber_deposit', 'fossil_amber', 'neutronium', 'plate_ore', 'radiant_grass_block_top', 'radiant_grass_block_side',
  'radiant_log', 'radiant_log_top', 'radiant_leaves', 'radiant_planks', 'infected_dirt', 'infected_stone', 'infected_deepslate', 'radioactive_goo_still', 'radioactive_rock', 'radiant_short_grass',
  'radiant_mushroom', 'glowshroom_blue', 'star_flower', 'luminite_shale', 'titanium_basalt_side', 'titanium_basalt_top', 'purple_slate', 'moon_rock', 'acid_tuff', 'magnetite', 'magnetite_lode',
  'ember_rock', 'cavern_moss', 'titanium_cluster', 'star_quartz_cluster', 'luminite_block', 'moonstone_block', 'stardust_block', 'star_core_block', 'reactor_block', 'titanium_block', 'star_quartz_block',
  'meteorite_stone', 'meteorite_bricks', 'polished_meteorite', 'luminite_bricks', 'amber_block', 'compressed_armor_plate', 'radiation_block', 'cosmic_glass', 'star_glass', 'hazard_block', 'metal_grate',
  'lab_panel', 'bunker_chest_side', 'bunker_chest_top', 'moon_rock_bricks', 'rift_stone', 'crumbling_moonstone', 'geyserite', 'armor_plate',
  'wish_generator_side', 'wish_generator_side_on', 'wish_generator_top', 'wish_generator_top_on', 'wish_generator_bottom', 'divine_titanium_block', 'molten_titanium_block'];
const MODGLOW = new Set(['luminite_ore', 'deepslate_luminite_ore', 'meteorite_ore', 'moonstone_ore', 'amber_deposit', 'fossil_amber', 'neutronium', 'plate_ore', 'radioactive_rock', 'magnetite_lode', 'ember_rock', 'moonstone_block']);
for (const f of MODTEX) T(f, { file: f }, MODGLOW.has(f) ? { file: f + '_glow' } : ['radioactive_goo_still', 'radiation_block', 'star_core_block', 'glowshroom_blue', 'star_flower', 'luminite_block', 'wish_generator_side_on', 'wish_generator_top_on', 'molten_titanium_block'].includes(f) ? { same: true } : null);
for (const o of ['star_ore_overlay', 'stardust_ore_overlay', 'reactor_ore_overlay']) T(o.replace('_overlay', ''), { overlay: o, base: 'stone' }, { overlayGlow: o });

// ===================================================================== blocks
// shape: 0 cube, 1 cross (plants), 2 liquid, 3 torch, 4 model (drawn apart), 5 none
const BLOCKS = [];
const BI = {};
function B(key, name, tex, o = {}) {
  const t = typeof tex === 'string' ? [tex, tex, tex] : tex;
  const b = { id: BLOCKS.length, key, name, top: TEXI[t[0]], side: TEXI[t[1]], bottom: TEXI[t[2] ?? t[1]], front: t[3] != null ? TEXI[t[3]] : null,
    shape: o.shape ?? 0, solid: o.solid ?? !(o.shape === 1 || o.shape === 2 || o.shape === 3), opaque: o.opaque ?? (!(o.shape >= 1 && o.shape <= 3) && !o.cut && !o.glass),
    cut: !!o.cut, glass: !!o.glass, fluid: o.fluid || null, light: o.light || 0, hard: o.hard ?? 1, tool: o.tool || null, tier: o.tier ?? -1, drop: o.drop, item: o.item ?? key,
    opac: o.opac ?? (o.shape === 2 ? 2 : o.cut ? 1 : (o.shape >= 1 && o.shape <= 3) || o.glass ? 0 : 15), mod: !!o.mod, use: o.use || null, dmg: o.dmg || 0, rad: o.rad || 0, snd: o.snd || 'stone' };
  for (const k of ['top', 'side', 'bottom']) if (b[k] == null) throw new Error('texture of ' + key + ' ' + k);
  BLOCKS.push(b); BI[key] = b.id;
  return b;
}
B('air', N('Воздух', 'Air', 'Hava'), 'glass', { shape: 5, solid: false, opaque: false, opac: 0, hard: 0 });
B('grass', N('Блок травы', 'Grass block', 'Çimen bloğu'), ['grass_top', 'grass_side', 'dirt'], { hard: 0.6, tool: 'shovel', drop: 'dirt', snd: 'grass' });
B('dirt', N('Земля', 'Dirt', 'Toprak'), 'dirt', { hard: 0.5, tool: 'shovel', snd: 'grass' });
B('stone', N('Камень', 'Stone', 'Taş'), 'stone', { hard: 1.5, tool: 'pickaxe', tier: 0, drop: 'cobblestone' });
B('cobblestone', N('Булыжник', 'Cobblestone', 'Kırık taş'), 'cobblestone', { hard: 2, tool: 'pickaxe', tier: 0 });
B('bedrock', N('Коренная порода', 'Bedrock', 'Ana kaya'), 'bedrock', { hard: -1 });
B('sand', N('Песок', 'Sand', 'Kum'), 'sand', { hard: 0.5, tool: 'shovel', snd: 'sand' });
B('gravel', N('Гравий', 'Gravel', 'Çakıl'), 'gravel', { hard: 0.6, tool: 'shovel', snd: 'sand' });
B('water', N('Вода', 'Water', 'Su'), 'water', { shape: 2, fluid: 'water', hard: -1 });
B('lava', N('Лава', 'Lava', 'Lav'), 'lava', { shape: 2, fluid: 'lava', light: 15, hard: -1, opac: 15 });
B('log', N('Бревно', 'Log', 'Kütük'), ['log_top', 'log_side', 'log_top'], { hard: 2, tool: 'axe', snd: 'wood' });
B('leaves', N('Листва', 'Leaves', 'Yapraklar'), 'leaves', { cut: true, hard: 0.2, drop: 'leaves_drop', snd: 'grass', tool: 'hoe' });
B('planks', N('Доски', 'Planks', 'Tahta'), 'planks', { hard: 2, tool: 'axe', snd: 'wood' });
B('glass', N('Стекло', 'Glass', 'Cam'), 'glass', { glass: true, hard: 0.3, drop: null, snd: 'glass' });
B('crafting_table', N('Верстак', 'Crafting table', 'Çalışma masası'), ['table_top', 'table_side', 'planks'], { hard: 2.5, tool: 'axe', use: 'craft', snd: 'wood' });
B('furnace', N('Печь', 'Furnace', 'Fırın'), ['furnace_top', 'furnace_side', 'furnace_top', 'furnace_front'], { hard: 3.5, tool: 'pickaxe', tier: 0, use: 'furnace' });
B('furnace_on', N('Печь', 'Furnace', 'Fırın'), ['furnace_top', 'furnace_side', 'furnace_top', 'furnace_lit'], { hard: 3.5, tool: 'pickaxe', tier: 0, use: 'furnace', light: 13, item: 'furnace' });
B('torch', N('Факел', 'Torch', 'Meşale'), 'torch', { shape: 3, light: 14, hard: 0, snd: 'wood' });
for (const [o, ru, en, tr, tier, drop] of [['coal', 'Угольная руда', 'Coal ore', 'Kömür cevheri', 0, 'coal'], ['iron', 'Железная руда', 'Iron ore', 'Demir cevheri', 1, null], ['copper', 'Медная руда', 'Copper ore', 'Bakır cevheri', 1, null],
  ['gold', 'Золотая руда', 'Gold ore', 'Altın cevheri', 2, null], ['redstone', 'Красная руда', 'Redstone ore', 'Kızıltaş cevheri', 2, ['redstone', 4, 5]], ['lapis', 'Лазуритовая руда', 'Lapis ore', 'Lapis cevheri', 1, ['lapis_lazuli', 4, 8]],
  ['diamond', 'Алмазная руда', 'Diamond ore', 'Elmas cevheri', 2, 'diamond'], ['emerald', 'Изумрудная руда', 'Emerald ore', 'Zümrüt cevheri', 2, 'emerald']]) {
  B(o + '_ore', N(ru, en, tr), o + '_ore', { hard: 3, tool: 'pickaxe', tier, drop: drop ?? undefined });
  B('deep_' + o + '_ore', N(ru + ' (глубинная)', 'Deep ' + en.toLowerCase(), tr), 'deep_' + o + '_ore', { hard: 4.5, tool: 'pickaxe', tier, drop: drop ?? (o + '_ore') });
}
B('deep_stone', N('Глубинный камень', 'Deep stone', 'Derin taş'), 'deep_stone', { hard: 3, tool: 'pickaxe', tier: 0 });
B('snow', N('Снег', 'Snow', 'Kar'), 'snow', { hard: 0.2, tool: 'shovel', snd: 'sand' });
B('snowy_grass', N('Заснеженная трава', 'Snowy grass', 'Karlı çimen'), ['snow', 'snowy_side', 'dirt'], { hard: 0.6, tool: 'shovel', drop: 'dirt', snd: 'grass' });
B('sandstone', N('Песчаник', 'Sandstone', 'Kumtaşı'), ['sandstone_top', 'sandstone', 'sandstone_top'], { hard: 0.8, tool: 'pickaxe', tier: 0 });
B('spruce_log', N('Еловое бревно', 'Spruce log', 'Ladin kütüğü'), ['spruce_top', 'spruce_side', 'spruce_top'], { hard: 2, tool: 'axe', snd: 'wood' });
B('spruce_leaves', N('Еловая хвоя', 'Spruce needles', 'Ladin yaprakları'), 'spruce_leaves', { cut: true, hard: 0.2, drop: 'leaves_drop', snd: 'grass', tool: 'hoe' });
B('cactus', N('Кактус', 'Cactus', 'Kaktüs'), ['cactus_top', 'cactus_side', 'cactus_top'], { hard: 0.4, dmg: 1, snd: 'grass' });
B('short_grass', N('Трава', 'Grass', 'Ot'), 'short_grass', { shape: 1, hard: 0, drop: null, snd: 'grass' });
B('flower_red', N('Красный цветок', 'Red flower', 'Kırmızı çiçek'), 'flower_red', { shape: 1, hard: 0, snd: 'grass' });
B('flower_yellow', N('Жёлтый цветок', 'Yellow flower', 'Sarı çiçek'), 'flower_yellow', { shape: 1, hard: 0, snd: 'grass' });
B('chest', N('Сундук', 'Chest', 'Sandık'), ['chest_top', 'chest_side', 'chest_top', 'chest_front'], { hard: 2.5, tool: 'axe', use: 'chest', snd: 'wood' });
B('stone_bricks', N('Каменные кирпичи', 'Stone bricks', 'Taş tuğla'), 'stone_bricks', { hard: 1.5, tool: 'pickaxe', tier: 0 });
B('smooth_stone', N('Гладкий камень', 'Smooth stone', 'Düz taş'), 'smooth_stone', { hard: 2, tool: 'pickaxe', tier: 0 });
B('blast_furnace', N('Плавильная печь', 'Blast furnace', 'Yüksek fırın'), ['furnace_top', 'blast_side', 'furnace_top', 'blast_front'], { hard: 3.5, tool: 'pickaxe', tier: 0, use: 'furnace' });
B('obsidian', N('Обсидиан', 'Obsidian', 'Obsidyen'), 'obsidian', { hard: 15, tool: 'pickaxe', tier: 3 });
B('iron_block', N('Железный блок', 'Block of iron', 'Demir blok'), 'iron_block', { hard: 5, tool: 'pickaxe', tier: 1 });
B('gold_block', N('Золотой блок', 'Block of gold', 'Altın blok'), 'gold_block', { hard: 3, tool: 'pickaxe', tier: 2 });
B('diamond_block', N('Алмазный блок', 'Block of diamond', 'Elmas blok'), 'diamond_block', { hard: 5, tool: 'pickaxe', tier: 2 });
B('coal_block', N('Угольный блок', 'Block of coal', 'Kömür bloğu'), 'coal_block', { hard: 5, tool: 'pickaxe', tier: 0 });
B('anvil', N('Наковальня', 'Anvil', 'Örs'), ['anvil_top', 'anvil_side', 'anvil_top'], { hard: 5, tool: 'pickaxe', tier: 0, use: 'anvil', cut: true, opac: 0 });
B('smithing_table', N('Кузнечный стол', 'Smithing table', 'Demirci masası'), ['smith_top', 'smith_side', 'planks'], { hard: 2.5, tool: 'axe', use: 'smith', snd: 'wood' });
B('moon_dust', N('Лунная пыль', 'Moon dust', 'Ay tozu'), 'moon_dust', { hard: 0.5, tool: 'shovel', snd: 'sand' });
// the mod's blocks (their own pictures); item = the mod's item id
const M = (key, name, tex, o = {}) => B(key, name, tex, { mod: true, item: 'cc:' + (o.as || key), ...o });
M('radiant_grass', N('Сияющая трава', 'Radiant grass block', 'Işıyan çimen'), ['radiant_grass_block_top', 'radiant_grass_block_side', 'infected_dirt'], { hard: 0.6, tool: 'shovel', drop: 'cc:infected_dirt', snd: 'grass', as: 'radiant_grass_block' });
M('infected_dirt', N('Заражённая земля', 'Infected dirt', 'Enfekte toprak'), 'infected_dirt', { hard: 0.5, tool: 'shovel', snd: 'grass' });
M('infected_stone', N('Заражённый камень', 'Infected stone', 'Enfekte taş'), 'infected_stone', { hard: 1.5, tool: 'pickaxe', tier: 0 });
M('infected_deepslate', N('Заражённый сланец', 'Infected deepslate', 'Enfekte kayrak'), 'infected_deepslate', { hard: 3, tool: 'pickaxe', tier: 0 });
M('radiant_log', N('Сияющее бревно', 'Radiant log', 'Işıyan kütük'), ['radiant_log_top', 'radiant_log', 'radiant_log_top'], { hard: 2, tool: 'axe', snd: 'wood' });
M('radiant_leaves', N('Сияющая листва', 'Radiant leaves', 'Işıyan yapraklar'), 'radiant_leaves', { cut: true, hard: 0.2, drop: 'leaves_drop', snd: 'grass', tool: 'hoe' });
M('radiant_planks', N('Сияющие доски', 'Radiant planks', 'Işıyan tahta'), 'radiant_planks', { hard: 2, tool: 'axe', snd: 'wood' });
M('goo', N('Радиоактивная жижа', 'Radioactive goo', 'Radyoaktif sıvı'), 'radioactive_goo_still', { shape: 2, fluid: 'goo', light: 9, hard: -1, as: 'radioactive_goo_bucket', rad: 1 });
M('radioactive_rock', N('Радиоактивная порода', 'Radioactive rock', 'Radyoaktif kaya'), 'radioactive_rock', { hard: 2, tool: 'pickaxe', tier: 0, light: 4 });
M('radiant_short_grass', N('Сияющая трава', 'Radiant grass', 'Işıyan ot'), 'radiant_short_grass', { shape: 1, hard: 0, drop: null, snd: 'grass' });
M('radiant_mushroom', N('Сияющий гриб', 'Radiant mushroom', 'Işıyan mantar'), 'radiant_mushroom', { shape: 1, hard: 0, light: 3, snd: 'grass' });
M('glowshroom_blue', N('Синий светогриб', 'Blue glowshroom', 'Mavi ışık mantarı'), 'glowshroom_blue', { shape: 1, hard: 0, light: 9, snd: 'grass' });
M('star_flower', N('Звёздный цветок', 'Star flower', 'Yıldız çiçeği'), 'star_flower', { shape: 1, hard: 0, light: 6, snd: 'grass' });
M('luminite_ore', N('Люминитовая руда', 'Luminite ore', 'Luminit cevheri'), 'luminite_ore', { hard: 3, tool: 'pickaxe', tier: 1, drop: ['cc:luminite', 1, 2], light: 5 });
M('deepslate_luminite_ore', N('Глубинная люминитовая руда', 'Deepslate luminite ore', 'Derin luminit cevheri'), 'deepslate_luminite_ore', { hard: 4.5, tool: 'pickaxe', tier: 1, drop: ['cc:luminite', 1, 3], light: 5 });
M('meteorite_ore', N('Метеоритная руда', 'Meteorite ore', 'Göktaşı cevheri'), 'meteorite_ore', { hard: 3, tool: 'pickaxe', tier: 1, drop: ['cc:stardust', 2, 5], light: 3 });
M('moonstone_ore', N('Лунная руда', 'Moonstone ore', 'Ay taşı cevheri'), 'moonstone_ore', { hard: 3, tool: 'pickaxe', tier: 2, drop: 'cc:moonstone', light: 4 });
M('amber_deposit', N('Залежь янтаря', 'Amber deposit', 'Kehribar yatağı'), 'amber_deposit', { hard: 2, tool: 'pickaxe', tier: 0, drop: 'cc:amber', light: 3 });
M('fossil_amber', N('Ископаемый янтарь', 'Fossil amber', 'Fosil kehribar'), 'fossil_amber', { hard: 3, tool: 'pickaxe', tier: 1, light: 4 });
M('neutronium', N('Нейтроний', 'Neutronium', 'Nötronyum'), 'neutronium', { hard: 25, tool: 'pickaxe', tier: 3, light: 5 });
M('plate_ore', N('Бронеплитная руда', 'Plate ore', 'Plaka cevheri'), 'plate_ore', { hard: 4, tool: 'pickaxe', tier: 2, drop: ['cc:plate_nugget', 1, 3], light: 3 });
M('star_ore', N('Звёздная руда', 'Star ore', 'Yıldız cevheri'), 'star_ore', { hard: 4, tool: 'pickaxe', tier: 2, drop: 'cc:star_core', light: 6 });
M('stardust_ore', N('Руда звёздной пыли', 'Stardust ore', 'Yıldız tozu cevheri'), 'stardust_ore', { hard: 3, tool: 'pickaxe', tier: 1, drop: ['cc:stardust', 2, 4], light: 4 });
M('reactor_wreck', N('Обломки реактора', 'Reactor wreck', 'Reaktör enkazı'), 'reactor_ore', { hard: 4, tool: 'pickaxe', tier: 2, drop: 'cc:reactor_matrix', light: 6, rad: 0.5 });
M('magnetite_lode', N('Магнетитовая жила', 'Magnetite lode', 'Manyetit damarı'), 'magnetite_lode', { hard: 3, tool: 'pickaxe', tier: 1, light: 3 });
M('luminite_shale', N('Люминитовый сланец', 'Luminite shale', 'Luminit şeyli'), 'luminite_shale', { hard: 1.5, tool: 'pickaxe', tier: 0 });
M('titanium_basalt', N('Титановый базальт', 'Titanium basalt', 'Titanyum bazalt'), ['titanium_basalt_top', 'titanium_basalt_side', 'titanium_basalt_top'], { hard: 2, tool: 'pickaxe', tier: 0 });
M('purple_slate', N('Пурпурный сланец', 'Purple slate', 'Mor kayrak'), 'purple_slate', { hard: 1.5, tool: 'pickaxe', tier: 0 });
M('moon_rock', N('Лунная порода', 'Moon rock', 'Ay kayası'), 'moon_rock', { hard: 1.5, tool: 'pickaxe', tier: 0 });
M('acid_tuff', N('Кислотный туф', 'Acid tuff', 'Asit tüfü'), 'acid_tuff', { hard: 1.5, tool: 'pickaxe', tier: 0 });
M('magnetite', N('Магнетит', 'Magnetite', 'Manyetit'), 'magnetite', { hard: 2, tool: 'pickaxe', tier: 0 });
M('ember_rock', N('Огненная порода', 'Ember rock', 'Kor kayası'), 'ember_rock', { hard: 2, tool: 'pickaxe', tier: 0, light: 5 });
M('cavern_moss', N('Пещерный мох', 'Cavern moss', 'Mağara yosunu'), 'cavern_moss', { hard: 0.4, tool: 'hoe', snd: 'grass' });
M('titanium_cluster', N('Титановый кластер', 'Titanium cluster', 'Titanyum kümesi'), 'titanium_cluster', { shape: 1, hard: 1.5, tool: 'pickaxe', tier: 0, drop: ['cc:titanium_shard', 1, 3], light: 3 });
M('star_quartz_cluster', N('Кластер звёздного кварца', 'Star quartz cluster', 'Yıldız kuvarsı kümesi'), 'star_quartz_cluster', { shape: 1, hard: 1.5, tool: 'pickaxe', tier: 0, drop: ['cc:star_quartz_shard', 2, 4], light: 5 });
for (const [k, ru, en, l] of [['luminite_block', 'Люминитовый блок', 'Luminite block', 12], ['moonstone_block', 'Блок лунного камня', 'Moonstone block', 8], ['stardust_block', 'Блок звёздной пыли', 'Stardust block', 6],
  ['star_core_block', 'Блок звёздного ядра', 'Star core block', 14], ['reactor_block', 'Блок реактора', 'Reactor block', 10], ['titanium_block', 'Титановый блок', 'Titanium block', 0],
  ['star_quartz_block', 'Блок звёздного кварца', 'Star quartz block', 0], ['meteorite_stone', 'Метеоритный камень', 'Meteorite stone', 0], ['meteorite_bricks', 'Метеоритные кирпичи', 'Meteorite bricks', 0],
  ['polished_meteorite', 'Полированный метеорит', 'Polished meteorite', 0], ['luminite_bricks', 'Люминитовые кирпичи', 'Luminite bricks', 6], ['amber_block', 'Янтарный блок', 'Amber block', 4],
  ['compressed_armor_plate', 'Сверхсжатый бронеплитный блок', 'Compressed armor plate', 0], ['radiation_block', 'Блок радиации', 'Radiation block', 9], ['hazard_block', 'Блок опасности', 'Hazard block', 0],
  ['metal_grate', 'Металлическая решётка', 'Metal grate', 0], ['lab_panel', 'Лабораторная панель', 'Lab panel', 0], ['moon_rock_bricks', 'Кирпичи из лунной породы', 'Moon rock bricks', 0],
  ['rift_stone', 'Камень разлома', 'Rift stone', 3], ['crumbling_moonstone', 'Крошащийся лунный камень', 'Crumbling moonstone', 2], ['geyserite', 'Гейзерит', 'Geyserite', 0]]) M(k, N(ru, en), k, { hard: 3, tool: 'pickaxe', tier: 0, light: l, rad: k === 'radiation_block' ? 1 : 0 });
M('cosmic_glass', N('Космическое стекло', 'Cosmic glass', 'Kozmik cam'), 'cosmic_glass', { glass: true, hard: 0.3, snd: 'glass' });
M('star_glass', N('Звёздное стекло', 'Star glass', 'Yıldız camı'), 'star_glass', { glass: true, hard: 0.3, snd: 'glass' });
M('bunker_chest', N('Сундук бункера', 'Bunker chest', 'Sığınak sandığı'), ['bunker_chest_top', 'bunker_chest_side', 'bunker_chest_top'], { hard: 5, tool: 'pickaxe', tier: 0, use: 'chest' });
M('cannon', N('Космическая пушка', 'Cosmic Cannon', 'Kozmik Top'), 'metal_grate', { shape: 4, hard: 5, tool: 'pickaxe', tier: 0, use: 'cannon', opaque: false, opac: 0 });
M('wish_generator', N('Генератор желаний', 'Wish generator', 'Dilek jeneratörü'), ['wish_generator_top', 'wish_generator_side', 'wish_generator_bottom'], { hard: -1, light: 7, use: 'wish' });
M('wish_generator_on', N('Генератор желаний', 'Wish generator', 'Dilek jeneratörü'), ['wish_generator_top_on', 'wish_generator_side_on', 'wish_generator_bottom'], { hard: -1, light: 15, use: 'wish', as: 'wish_generator' });
M('molten_titanium_block', N('Раскалённый титановый блок', 'Molten titanium block', 'Erimiş titanyum blok'), 'molten_titanium_block', { hard: 3, tool: 'pickaxe', tier: 0, light: 12 });
M('divine_titanium_block', N('Божественный титановый блок', 'Divine titanium block', 'İlahi titanyum blok'), 'divine_titanium_block', { hard: 3, tool: 'pickaxe', tier: 0, light: 7 });
M('armor_plate', N('Бронеплита', 'Armor plate', 'Zırh plakası'), 'armor_plate', { hard: 8, tool: 'pickaxe', tier: 3 });
// more of the mod's building blocks (their own pictures; their names come from data/items.json when the page opens)
const EXTRA_STONE = ['acid_tuff_bricks', 'amber_bricks', 'ancient_amber_block', 'ancient_amber_bricks', 'blood_crystal_block', 'chiseled_meteorite', 'chiseled_moonstone', 'chiseled_star_quartz',
  'clouded_amber_block', 'clouded_amber_bricks', 'cracked_meteorite_bricks', 'crimson_stone', 'darkened_amber_block', 'darkened_amber_bricks', 'dead_radioactive_coral_block', 'ember_rock_bricks',
  'geyserite_bricks', 'infected_andesite', 'infected_diorite', 'infected_granite', 'infected_tuff', 'luminite_shale_bricks', 'magnetite_bricks', 'meteorite_tiles', 'moonstone_bricks',
  'polished_acid_tuff', 'polished_ember_rock', 'polished_geyserite', 'polished_luminite_shale', 'polished_magnetite', 'polished_moon_rock', 'polished_purple_slate', 'polished_titanium_basalt',
  'purified_shard_block', 'purple_slate_bricks', 'radioactive_coral_block', 'reactor_tiles', 'smooth_star_quartz', 'star_quartz_bricks', 'stardust_bricks', 'titanium_basalt_bricks', 'void_block'];
for (const k of EXTRA_STONE) { T(k, { file: k }); M(k, null, k, { hard: 2, tool: 'pickaxe', tier: 0 }); }
for (const [k, o] of [['crimson_soil', { hard: 0.5, tool: 'shovel', snd: 'grass' }], ['infected_gravel', { hard: 0.6, tool: 'shovel', snd: 'sand' }], ['lime_moss_block', { hard: 0.4, tool: 'hoe', snd: 'grass' }],
  ['bright_cloud', { hard: 0.3, snd: 'grass' }], ['dark_cloud', { hard: 0.3, snd: 'grass' }], ['storm_cloud', { hard: 0.3, snd: 'grass', light: 4 }], ['lime_leaves', { cut: true, hard: 0.2, snd: 'grass', tool: 'hoe' }],
  ['armor_glass', { glass: true, hard: 3, snd: 'glass' }], ['goo_lamp', { hard: 0.3, light: 15, snd: 'glass' }], ['star_lamp', { hard: 0.3, light: 15, snd: 'glass' }], ['molten_rock', { hard: 2, tool: 'pickaxe', tier: 0, light: 12 }]]) {
  T(k, { file: k }, o.light ? { same: true } : null); M(k, null, k, o);
}
const NB = BLOCKS.length;
// fast tables for the hot loops
const OPQ = new Uint8Array(256), SOLID = new Uint8Array(256), SHAPE = new Uint8Array(256), OPAC = new Uint8Array(256), LIGHT = new Uint8Array(256), FLUID = new Uint8Array(256), CUT = new Uint8Array(256), GLASS = new Uint8Array(256);
const TTOP = new Uint8Array(256), TSIDE = new Uint8Array(256), TBOT = new Uint8Array(256), TFRONT = new Int16Array(256).fill(-1);
for (const b of BLOCKS) {
  OPQ[b.id] = b.opaque && b.shape === 0 ? 1 : 0; SOLID[b.id] = b.solid ? 1 : 0; SHAPE[b.id] = b.shape; OPAC[b.id] = b.opac; LIGHT[b.id] = b.light;
  FLUID[b.id] = b.fluid === 'water' ? 1 : b.fluid === 'lava' ? 2 : b.fluid === 'goo' ? 3 : 0; CUT[b.id] = b.cut ? 1 : 0; GLASS[b.id] = b.glass ? 1 : 0;
  TTOP[b.id] = b.top; TSIDE[b.id] = b.side; TBOT[b.id] = b.bottom; if (b.front != null) TFRONT[b.id] = b.front;
}
const A = BI;   // short: A.stone

// ===================================================================== items
// key -> {key, name, icon: {block}|{img}|{paint}, stack, tool, food, armor, block, weapon, use}
const ITEMS = {};
const IT = (key, name, o = {}) => (ITEMS[key] = { key, name, stack: 64, ...o });
for (const b of BLOCKS) {
  if (b.id === 0 || b.fluid || ITEMS[b.item]) continue;
  if (['furnace_on', 'wish_generator_on'].includes(b.key)) continue;
  IT(b.item, b.name, { block: b.id, icon: { block: b.id } });
}
ITEMS.leaves_drop = null; delete ITEMS.leaves_drop;
// the game's ordinary things, drawn by our own code (see paintItem)
const MATS = { wood: { ru: 'Деревянн', en: 'Wooden', tr: 'Tahta', c: [150, 116, 66], tier: 0, speed: 2, dur: 59, dmg: 0 },
  stone: { ru: 'Каменн', en: 'Stone', tr: 'Taş', c: [128, 128, 132], tier: 1, speed: 4, dur: 131, dmg: 1 },
  iron: { ru: 'Железн', en: 'Iron', tr: 'Demir', c: [222, 222, 226], tier: 2, speed: 6, dur: 250, dmg: 2 },
  gold: { ru: 'Золот', en: 'Golden', tr: 'Altın', c: [250, 214, 60], tier: 0, speed: 12, dur: 32, dmg: 0 },
  diamond: { ru: 'Алмазн', en: 'Diamond', tr: 'Elmas', c: [90, 226, 216], tier: 3, speed: 8, dur: 1561, dmg: 3 } };
const TOOLKIND = { pickaxe: ['ая кирка', 'pickaxe', 'kazma', 2], axe: ['ый топор', 'axe', 'balta', 3], shovel: ['ая лопата', 'shovel', 'kürek', 1.5], sword: ['ый меч', 'sword', 'kılıç', 4] };
for (const [m, M_] of Object.entries(MATS)) for (const [k, [ru, en, tr, base]] of Object.entries(TOOLKIND)) {
  const ruName = M_.ru + (ru.startsWith('ая') ? 'ая' + ru.slice(2) : (m === 'gold' ? 'ой' : 'ый') + ru.slice(2));
  IT(`${m}_${k}`, N(ruName, `${M_.en} ${en}`, `${M_.tr} ${tr}`), { stack: 1, icon: { paint: k, c: M_.c }, tool: { type: k === 'sword' ? 'sword' : k, tier: M_.tier, speed: M_.speed, dur: M_.dur },
    dmg: k === 'sword' ? 4 + M_.dmg : k === 'axe' ? 3 + M_.dmg : 1 + M_.dmg * 0.5 + (k === 'pickaxe' ? 1 : 0) });
}
const ARMOR = { helmet: ['Шлем', 'Helmet', 'Miğfer', 0], chestplate: ['Нагрудник', 'Chestplate', 'Göğüslük', 1], leggings: ['Поножи', 'Leggings', 'Dizlik', 2], boots: ['Ботинки', 'Boots', 'Botlar', 3] };
const ARMOR_DEF = { iron: [2, 6, 5, 2, 0, 165], diamond: [3, 8, 6, 3, 2, 363], titan_god: [4, 9, 7, 4, 4, 990] };
for (const m of ['iron', 'diamond']) for (const [k, [ru, en, tr, slot]] of Object.entries(ARMOR)) {
  const d = ARMOR_DEF[m];
  IT(`${m}_${k}`, N(`${ru} (${m === 'iron' ? 'железо' : 'алмаз'})`, `${MATS[m].en} ${en.toLowerCase()}`, `${MATS[m].tr} ${tr.toLowerCase()}`), { stack: 1, icon: { paint: k, c: MATS[m].c }, armor: { slot, def: d[slot], tough: d[4], dur: d[5] * [0.69, 1, 0.94, 0.81][slot] | 0, mat: m } });
}
// titan god armor (Cosmic Cannon 2.17.0, spec_2170): the mod's own item pictures
const TG_DUR = [726, 1056, 990, 858];
for (const [k, [ru, en, tr, slot]] of Object.entries(ARMOR)) {
  const ruN = { helmet: 'Шлем бога титанов', chestplate: 'Нагрудник бога титанов', leggings: 'Поножи бога титанов', boots: 'Ботинки бога титанов' }[k];
  IT('cc:titan_god_' + k, N(ruN, `Titan god ${en.toLowerCase()}`, `Titan tanrısı ${tr.toLowerCase()}`), { stack: 1, icon: { img: `img/blocks/item/titan_god_${k}.png` }, armor: { slot, def: ARMOR_DEF.titan_god[slot], tough: 4, dur: TG_DUR[slot], mat: 'titan_god', kb: 0.15 } });
}
const V = (key, ru, en, tr, paint, o = {}) => IT(key, N(ru, en, tr), { icon: { paint, ...(o.pc || {}) }, ...o });
V('stick', 'Палка', 'Stick', 'Çubuk', 'stick');
V('coal', 'Уголь', 'Coal', 'Kömür', 'lump', { pc: { c: [44, 44, 48] }, fuel: 80 });
V('charcoal', 'Древесный уголь', 'Charcoal', 'Odun kömürü', 'lump', { pc: { c: [70, 56, 44] }, fuel: 80 });
V('raw_iron', 'Сырое железо', 'Raw iron', 'Ham demir', 'raw', { pc: { c: [200, 162, 130] } });
V('raw_gold', 'Сырое золото', 'Raw gold', 'Ham altın', 'raw', { pc: { c: [240, 200, 60] } });
V('raw_copper', 'Сырая медь', 'Raw copper', 'Ham bakır', 'raw', { pc: { c: [210, 120, 70] } });
V('iron_ingot', 'Железный слиток', 'Iron ingot', 'Demir külçe', 'ingot', { pc: { c: [222, 222, 226] } });
V('gold_ingot', 'Золотой слиток', 'Gold ingot', 'Altın külçe', 'ingot', { pc: { c: [250, 214, 60] } });
V('copper_ingot', 'Медный слиток', 'Copper ingot', 'Bakır külçe', 'ingot', { pc: { c: [214, 124, 76] } });
V('diamond', 'Алмаз', 'Diamond', 'Elmas', 'gem', { pc: { c: [90, 226, 216] } });
V('emerald', 'Изумруд', 'Emerald', 'Zümrüt', 'gem', { pc: { c: [40, 200, 90] } });
V('lapis_lazuli', 'Лазурит', 'Lapis lazuli', 'Lapis', 'gem', { pc: { c: [40, 80, 200] } });
V('redstone', 'Красная пыль', 'Redstone dust', 'Kızıltaş tozu', 'dust', { pc: { c: [210, 30, 30] } });
V('gunpowder', 'Порох', 'Gunpowder', 'Barut', 'dust', { pc: { c: [96, 96, 100] } });
V('string', 'Нить', 'String', 'İp', 'string');
V('bone', 'Кость', 'Bone', 'Kemik', 'bone');
V('apple', 'Яблоко', 'Apple', 'Elma', 'apple', { pc: { c: [214, 40, 40] }, food: [4, 2.4] });
V('golden_apple', 'Золотое яблоко', 'Golden apple', 'Altın elma', 'apple', { pc: { c: [250, 210, 60] }, food: [4, 9.6], regen: 5 });
V('rotten_flesh', 'Гнилая плоть', 'Rotten flesh', 'Çürük et', 'flesh', { food: [4, 0.8] });
V('cooked_flesh', 'Жареная плоть', 'Cooked flesh', 'Pişmiş et', 'flesh', { pc: { cooked: 1 }, food: [6, 6] });
V('bucket', 'Ведро', 'Bucket', 'Kova', 'bucket', { stack: 16 });
V('water_bucket', 'Ведро воды', 'Water bucket', 'Su kovası', 'bucket', { pc: { fill: [52, 98, 210] }, stack: 1, place: 'water' });
V('lava_bucket', 'Ведро лавы', 'Lava bucket', 'Lav kovası', 'bucket', { pc: { fill: [240, 110, 20] }, stack: 1, place: 'lava', fuel: 1000 });
V('firework_rocket', 'Фейерверк', 'Firework rocket', 'Havai fişek', 'rocket');
V('enchanted_book', 'Зачарованная книга', 'Enchanted book', 'Büyülü kitap', 'book', { stack: 1 });
// the mod's things (their own pictures from img/icon), with what they do here
const MI = (id, o = {}) => IT('cc:' + id, null, { icon: { img: o.img || `img/icon/${id}.png` }, mod: id, ...o });
for (const id of ['luminite', 'stardust', 'moonstone', 'amber', 'star_core', 'reactor_matrix', 'plate_nugget', 'titanium_shard', 'star_quartz_shard', 'meteorite', 'atomic_shard', 'magnetic_core',
  'purified_shard', 'frost_core', 'rift_crystal', 'titan_energy', 'titan_star']) MI(id);
MI('star_quartz_drop', { img: 'img/blocks/item/star_quartz_drop.png' });
MI('divine_titanium_ingot', { img: 'img/blocks/item/divine_titanium_ingot.png' });
MI('awakened_divine_ingot', { img: 'img/blocks/item/awakened_divine_ingot.png' });
MI('titan_gods_core', { img: 'img/blocks/item/titan_gods_core.png' });
MI('titan_god_upgrade_smithing_template', { img: 'img/blocks/item/titan_god_upgrade_smithing_template.png' });
MI('compressed_meteorite', { img: 'img/blocks/item/compressed_meteorite.png' });
MI('wish_key', { img: 'img/blocks/item/wish_key.png', stack: 16 });
MI('astronaut_ration', { food: [8, 10] });
MI('star_candy', { food: [3, 6], speed: 20 });
MI('radioactive_apple', { food: [4, 0.8], radFood: 1 });
MI('radiant_mushroom', { food: [5, 3], roulette: 1, block: BI.radiant_mushroom });
MI('meteor_hammer', { stack: 1, dmg: 9, weapon: 'hammer', tool: { type: 'sword', tier: 0, speed: 1, dur: 900 } });
MI('moon_boomerang', { stack: 1, dmg: 7, weapon: 'boomerang' });
MI('gravity_hammer', { stack: 1, dmg: 8, weapon: 'slam', tool: { type: 'sword', tier: 0, speed: 1, dur: 600 } });
MI('meteor_spear', { stack: 1, dmg: 8, weapon: 'spear', tool: { type: 'sword', tier: 0, speed: 1, dur: 2400 } });
MI('star_blade', { stack: 1, dmg: 8, weapon: 'blade', tool: { type: 'sword', tier: 0, speed: 1, dur: 1200 } });
MI('void_scythe', { stack: 1, dmg: 7, weapon: 'scythe', tool: { type: 'sword', tier: 0, speed: 1, dur: 1500 } });
MI('atomic_dagger', { stack: 1, dmg: 5, weapon: 'dagger', tool: { type: 'sword', tier: 0, speed: 1, dur: 500 } });
MI('throwing_meteorite', { stack: 16, weapon: 'meteor' });
MI('throwing_star', { stack: 16, weapon: 'star' });
MI('star_paxel', { stack: 1, dmg: 6, tool: { type: 'paxel', tier: 4, speed: 12, dur: 3000 } });
MI('plasma_drill', { stack: 1, dmg: 3, tool: { type: 'pickaxe', tier: 4, speed: 9, dur: 2000, area: 1 } });
MI('gravity_hook', { stack: 1, weapon: 'hook' });
MI('titan_whistle', { stack: 1, weapon: 'whistle' });
MI('recall_beacon', { stack: 1, weapon: 'recall' });
MI('geiger_counter', { stack: 1 });
MI('little_titan_spawn_egg', { stack: 16, egg: 'little_titan' });
MI('titan_golem_spawn_egg', { stack: 16, egg: 'titan_golem' });
for (const m of ['radioactive_zombie', 'radioactive_spider', 'radioactive_creeper', 'radioactive_rat', 'irradiated_brute', 'meteor_thrower', 'wastes_stalker', 'glowhorn', 'frost_skeleton', 'temple_guardian', 'void_tyrant']) MI(m + '_spawn_egg', { stack: 16, egg: m });
for (const [k, slot] of [['hazmat_helmet', 0], ['hazmat_chestplate', 1], ['hazmat_leggings', 2], ['hazmat_boots', 3]]) MI(k, { stack: 1, armor: { slot, def: [1, 3, 2, 1][slot], tough: 0, dur: 200, mat: 'hazmat' } });
MI('moon_boots', { stack: 1, armor: { slot: 3, def: 2, tough: 0, dur: 400, mat: 'moon' } });
MI('cannon', { block: BI.cannon });
// everything else of the mod's 624 things comes from data/items.json at start (names, pictures) as plain items
const ITEM_BLOCK = {};
for (const it of Object.values(ITEMS)) if (it.block != null) ITEM_BLOCK[it.key] = it.block;
ITEM_BLOCK.water_bucket = BI.water; ITEM_BLOCK.lava_bucket = BI.lava; ITEM_BLOCK['cc:radioactive_goo_bucket'] = BI.goo;
const ench = { illusification: N('Иллюзификация', 'Illusification', 'İllüzyonlaştırma'), armor_breaker: N('Бронелом', 'Armor breaker', 'Zırh kıran') };
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

// ------------------------------------------------------------------ item pictures: our own pixel art, 16×16
function paintItem(kind, o) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const g = cv.getContext('2d'), img = g.createImageData(16, 16), d = img.data, R = rng(kind.length * 977 + (o.c ? o.c[0] : 7));
  const P = (x, y, c, a = 255) => put(d, x, y, c, a);
  const line = (x0, y0, x1, y1, c, c2) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); P(x, y, c); if (c2) P(x + 1, y, c2); } };
  const wood = [120, 86, 46], woodD = [84, 58, 30], c = o.c || [200, 200, 200], hi = shade(c, 40), lo = shade(c, -50);
  const handle = (x0, y0, x1, y1) => line(x0, y0, x1, y1, wood, woodD);
  switch (kind) {
    case 'stick': handle(3, 13, 12, 4); break;
    case 'pickaxe': handle(3, 13, 10, 6);
      for (const [x, y] of [[4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 3], [10, 3], [11, 4], [12, 5], [12, 6], [13, 7], [13, 8], [13, 9], [13, 10]]) { P(x, y, c); P(x, y + 1, lo); }
      P(4, 2, hi); P(5, 2, hi); P(13, 10, hi); P(9, 5, c); P(10, 5, lo); break;
    case 'axe': handle(3, 13, 11, 5);
      for (let y = 2; y < 9; y++) for (let x = 8; x < 14; x++) { const inside = (x - 8) + (8 - y) * 0.2 < 4.6 && x + y > 11 && x + y < 21; if (inside) P(x, y, x === 13 || y === 2 ? hi : (x + y) % 5 === 0 ? lo : c); }
      break;
    case 'shovel': handle(2, 14, 9, 7);
      for (let y = 2; y < 8; y++) for (let x = 8; x < 14; x++) { const dx = x - 11, dy = y - 4.5; if (dx * dx + dy * dy < 7.5) P(x, y, dx + dy < -2 ? hi : dx + dy > 2 ? lo : c); }
      break;
    case 'sword': line(5, 10, 13, 2, c); line(6, 10, 13, 3, lo); line(5, 9, 12, 2, hi);
      line(3, 9, 7, 13, [70, 60, 50]); handle(2, 14, 4, 12); P(1, 15, [60, 50, 40]); break;
    case 'lump': for (let y = 4; y < 13; y++) for (let x = 3; x < 13; x++) { const r = Math.hypot(x - 7.8, y - 8.2) + (R() - 0.5) * 1.6; if (r < 4.6) P(x, y, shade(c, (R() - 0.5) * 30 + (x + y < 13 ? 20 : 0))); } break;
    case 'raw': for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) { const r = Math.hypot(x - 8, y - 8) + Math.sin(x * 1.7 + y) * 0.8; if (r < 4.8) P(x, y, shade(c, (R() - 0.5) * 36 + (x + y < 14 ? 18 : -10))); } break;
    case 'ingot': for (let y = 6; y < 12; y++) for (let x = 2; x < 14; x++) { const top = y < 8, sl = (y - 6) + 2; if (x >= 2 + (top ? sl : 2) - 2 && x < 14 - (top ? 0 : 0)) P(x, y, top ? hi : y === 11 ? lo : c); } break;
    case 'gem': for (let y = 2; y < 15; y++) for (let x = 2; x < 15; x++) { const r = Math.abs(x - 8) + Math.abs(y - 8) * 0.9; if (r < 6) P(x, y, r < 2 ? shade(c, 70) : x < 8 ? hi : y > 9 ? lo : c); } break;
    case 'dust': for (let y = 7; y < 14; y++) for (let x = 3; x < 14; x++) { const r = Math.hypot((x - 8.5) * 0.7, (y - 13) * 1.3); if (r < 4.5 && R() < 0.85) P(x, y, shade(c, (R() - 0.5) * 50)); } break;
    case 'string': for (let i = 0; i < 14; i++) P(1 + i, 8 + Math.round(Math.sin(i * 0.8) * 3), [236, 236, 236]); break;
    case 'bone': line(4, 12, 11, 5, [236, 232, 214], [200, 196, 176]); for (const [x, y] of [[3, 12], [4, 13], [3, 13], [11, 4], [12, 5], [12, 4]]) P(x, y, [246, 244, 230]); break;
    case 'apple': for (let y = 4; y < 14; y++) for (let x = 3; x < 13; x++) { const r = Math.hypot(x - 8, (y - 9) * 1.1); if (r < 4.8) P(x, y, x < 7 && y < 8 ? hi : x > 9 ? lo : c); } line(8, 2, 8, 4, [90, 60, 30]); P(9, 3, [60, 150, 40]); P(10, 2, [60, 150, 40]); break;
    case 'flesh': { const base = o.cooked ? [150, 80, 50] : [140, 110, 80]; for (let y = 4; y < 13; y++) for (let x = 2; x < 14; x++) { const r = Math.hypot(x - 8, (y - 8) * 1.5) + Math.sin(x * 2) * 0.7; if (r < 5.6) P(x, y, shade(R() < 0.25 ? (o.cooked ? [110, 60, 30] : [100, 120, 70]) : base, (R() - 0.5) * 20)); } break; }
    case 'bucket': for (let y = 5; y < 14; y++) for (let x = 3; x < 13; x++) { const w = 5 - (y - 5) * 0.25; if (Math.abs(x - 7.5) < w) P(x, y, x < 6 ? [214, 214, 220] : [170, 170, 176]); }
      for (let x = 3; x < 13; x++) P(x, 5, o.fill || [90, 90, 96]); for (let x = 4; x < 12; x++) P(x, 6, o.fill ? shade(o.fill, -20) : [70, 70, 76]); line(3, 4, 7, 1, [120, 120, 126]); line(8, 1, 12, 4, [120, 120, 126]); break;
    case 'rocket': for (let y = 2; y < 10; y++) for (let x = 6; x < 10; x++) P(x, y, y < 4 ? [240, 240, 240] : x < 8 ? [220, 40, 40] : [170, 20, 20]); handle(7, 10, 7, 15); P(7, 1, [250, 220, 80]); P(8, 1, [250, 220, 80]); break;
    case 'book': for (let y = 2; y < 14; y++) for (let x = 3; x < 13; x++) P(x, y, x === 3 ? [70, 30, 90] : y === 2 || y === 13 ? [150, 90, 190] : [120, 60, 160]); for (let y = 3; y < 13; y++) P(12, y, [236, 230, 210]); for (let i = 0; i < 6; i++) P(5 + (R() * 6 | 0), 4 + (R() * 8 | 0), [230, 200, 255]); break;
    case 'flint': line(4, 11, 10, 5, [70, 70, 74]); for (let y = 3; y < 8; y++) for (let x = 9; x < 13; x++) P(x, y, [190, 190, 196]); P(5, 12, [250, 200, 60]); break;
    case 'helmet': for (let y = 3; y < 11; y++) for (let x = 2; x < 14; x++) { const inside = y < 6 || x < 5 || x > 10; if (inside && !(y === 3 && (x < 4 || x > 11))) P(x, y, y === 3 ? hi : x < 4 || x > 11 ? lo : c); } break;
    case 'chestplate': for (let y = 2; y < 15; y++) for (let x = 1; x < 15; x++) { const arm = y < 7 && (x < 4 || x > 11), body = x >= 4 && x <= 11 && !(y < 4 && x > 6 && x < 9); if (arm || body) P(x, y, y === 2 ? hi : x === 4 || x === 11 ? lo : c); } break;
    case 'leggings': for (let y = 2; y < 15; y++) for (let x = 3; x < 13; x++) { const top = y < 5, leg = x < 7 || x > 8; if (top || leg) P(x, y, y === 2 ? hi : x === 3 || x === 12 ? lo : c); } break;
    case 'boots': for (let y = 7; y < 14; y++) for (let x = 1; x < 15; x++) { const l = x < 7 && (y > 10 || x > 2), r = x > 8 && (y > 10 || x < 13); if (l || r) P(x, y, y === 7 ? hi : y === 13 ? lo : c); } break;
    default: for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) P(x, y, c);
  }
  g.putImageData(img, 0, 0);
  return cv;
}

// ===================================================================== recipes
const TAGS = { '#planks': ['planks', 'cc:radiant_planks'], '#logs': ['log', 'spruce_log', 'cc:radiant_log'], '#coals': ['coal', 'charcoal'], '#stones': ['cobblestone', 'deep_stone'] };
const RECIPES = [];
function trimGrid(g) {
  let x0 = 9, y0 = 9, x1 = -1, y1 = -1;
  g.forEach((row, y) => row.forEach((c, x) => { if (c) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }));
  if (x1 < 0) return null;
  const out = [];
  for (let y = y0; y <= y1; y++) { const r = []; for (let x = x0; x <= x1; x++) r.push((g[y] && g[y][x]) || null); out.push(r); }
  return out;
}
function R3(out, n, rows, key) { const grid = trimGrid(rows.map(r => [...r].map(ch => (ch === ' ' ? null : key[ch])))); RECIPES.push({ type: 'shaped', grid, w: grid[0].length, h: grid.length, out, n }); }
function RS(out, n, list) { RECIPES.push({ type: 'shapeless', list, out, n }); }
RS('planks', 4, ['log']); RS('planks', 4, ['spruce_log']); RS('cc:radiant_planks', 4, ['cc:radiant_log']);
R3('stick', 4, ['P', 'P'], { P: '#planks' });
R3('crafting_table', 1, ['PP', 'PP'], { P: '#planks' });
R3('furnace', 1, ['CCC', 'C C', 'CCC'], { C: '#stones' });
R3('chest', 1, ['PPP', 'P P', 'PPP'], { P: '#planks' });
R3('torch', 4, ['C', 'S'], { C: '#coals', S: 'stick' });
for (const [m, mat] of [['wood', '#planks'], ['stone', '#stones'], ['iron', 'iron_ingot'], ['gold', 'gold_ingot'], ['diamond', 'diamond']]) {
  R3(m + '_pickaxe', 1, ['MMM', ' S ', ' S '], { M: mat, S: 'stick' });
  R3(m + '_axe', 1, ['MM', 'MS', ' S'], { M: mat, S: 'stick' });
  R3(m + '_shovel', 1, ['M', 'S', 'S'], { M: mat, S: 'stick' });
  R3(m + '_sword', 1, ['M', 'M', 'S'], { M: mat, S: 'stick' });
}
for (const [m, mat] of [['iron', 'iron_ingot'], ['diamond', 'diamond']]) {
  R3(m + '_helmet', 1, ['MMM', 'M M'], { M: mat }); R3(m + '_chestplate', 1, ['M M', 'MMM', 'MMM'], { M: mat });
  R3(m + '_leggings', 1, ['MMM', 'M M', 'M M'], { M: mat }); R3(m + '_boots', 1, ['M M', 'M M'], { M: mat });
}
for (const [b, i] of [['iron_block', 'iron_ingot'], ['gold_block', 'gold_ingot'], ['diamond_block', 'diamond'], ['coal_block', 'coal']]) { R3(b, 1, ['MMM', 'MMM', 'MMM'], { M: i }); RS(i, 9, [b]); }
R3('sandstone', 1, ['SS', 'SS'], { S: 'sand' }); R3('stone_bricks', 4, ['SS', 'SS'], { S: 'stone' });
R3('anvil', 1, ['BBB', ' I ', 'III'], { B: 'iron_block', I: 'iron_ingot' });
R3('smithing_table', 1, ['II', 'PP', 'PP'], { I: 'iron_ingot', P: '#planks' });
R3('blast_furnace', 1, ['III', 'IFI', 'SSS'], { I: 'iron_ingot', F: 'furnace', S: 'smooth_stone' });
R3('bucket', 1, ['I I', ' I '], { I: 'iron_ingot' });
R3('glass', 1, ['G'], { G: 'glass' }); RECIPES.pop();
RS('firework_rocket', 3, ['gunpowder', 'string']);
R3('golden_apple', 1, ['GGG', 'GAG', 'GGG'], { G: 'gold_ingot', A: 'apple' });
// Cosmic Cannon 2.17.0 (spec_2170): the titan god chain, the wish key copy, compressed meteorite
RS('cc:divine_titanium_block', 1, ['cc:molten_titanium_block', 'cc:star_quartz_drop']);
R3('cc:divine_titanium_ingot', 1, ['DBD', 'BCB', 'DBD'], { D: 'cc:star_quartz_drop', B: 'cc:divine_titanium_block', C: 'cc:compressed_armor_plate' });
RS('cc:titan_god_upgrade_smithing_template', 2, ['cc:titan_god_upgrade_smithing_template', 'diamond', 'diamond', 'diamond', 'diamond', 'diamond', 'diamond', 'diamond', 'cc:star_quartz_block']);
RS('cc:wish_key', 2, ['cc:wish_key', 'cc:compressed_meteorite', 'cc:compressed_meteorite', 'cc:compressed_meteorite', 'cc:compressed_meteorite', 'cc:compressed_meteorite', 'cc:compressed_meteorite', 'cc:compressed_meteorite', 'cc:compressed_meteorite']);
R3('cc:compressed_meteorite', 1, ['MMM', 'MMM', 'MMM'], { M: 'cc:meteorite' }); RS('cc:meteorite', 9, ['cc:compressed_meteorite']);
// a few of our own small rules so the mod's things can be reached in this world
RS('cc:wish_generator', 1, ['cc:wish_key', 'cc:star_core_block', 'cc:lab_panel', 'cc:luminite_block']);
// smelting: input -> [output, xp]
const SMELT = { sand: ['glass', 0.1], cobblestone: ['stone', 0.1], stone: ['smooth_stone', 0.1], raw_iron: ['iron_ingot', 0.7], raw_gold: ['gold_ingot', 1], raw_copper: ['copper_ingot', 0.7],
  iron_ore: ['iron_ingot', 0.7], gold_ore: ['gold_ingot', 1], copper_ore: ['copper_ingot', 0.7], deep_iron_ore: ['iron_ingot', 0.7], deep_gold_ore: ['gold_ingot', 1], deep_copper_ore: ['copper_ingot', 0.7],
  log: ['charcoal', 0.15], spruce_log: ['charcoal', 0.15], 'cc:radiant_log': ['charcoal', 0.15], rotten_flesh: ['cooked_flesh', 0.35], deep_stone: ['stone', 0.1],
  'cc:star_quartz_shard': ['cc:star_quartz_drop', 1], 'cc:titanium_block': ['cc:molten_titanium_block', 1], 'cc:atomic_shard': ['cc:purified_shard', 0.5] };
const FUEL = { coal: 80, charcoal: 80, coal_block: 800, planks: 15, 'cc:radiant_planks': 15, log: 15, spruce_log: 15, 'cc:radiant_log': 15, stick: 5, crafting_table: 15, chest: 15, lava_bucket: 1000, 'cc:moonstone': 120, 'cc:star_core': 400 };
// the mod's own recipes (data/recipes.json) whose every thing exists in this world
const VMAP = { oak_planks: 'planks', spruce_planks: 'planks', birch_planks: 'planks', oak_log: 'log', spruce_log: 'spruce_log', oak_leaves: 'leaves', wooden_pickaxe: 'wood_pickaxe', wooden_axe: 'wood_axe', wooden_shovel: 'wood_shovel', wooden_sword: 'wood_sword',
  golden_pickaxe: 'gold_pickaxe', golden_axe: 'gold_axe', golden_shovel: 'gold_shovel', golden_sword: 'gold_sword', deepslate: 'deep_stone', cobbled_deepslate: 'deep_stone', snow_block: 'snow', grass_block: 'grass' };
const vmap = id => {
  if (!id) return null;
  if (id.startsWith('#minecraft:')) { const t = '#' + id.slice(11); return TAGS[t] ? t : undefined; }
  if (id.startsWith('cosmiccannon:')) { const k = 'cc:' + id.slice(13); return ITEMS[k] ? k : undefined; }
  if (id.startsWith('minecraft:')) { const k = VMAP[id.slice(10)] || id.slice(10); return ITEMS[k] ? k : undefined; }
  return undefined;
};
function addModRecipes(list) {
  let n = 0;
  for (const r of list) {
    if (!r.out) continue;
    const out = vmap(r.out);
    if (!out) continue;
    if (r.type === 'crafting_shaped' && r.grid) {
      const g = r.grid.map(row => row.map(vmap));
      if (g.some(row => row.some(c => c === undefined))) continue;
      const grid = trimGrid(g); if (!grid) continue;
      if (RECIPES.some(x => x.out === out && x.type === 'shaped' && JSON.stringify(x.grid) === JSON.stringify(grid))) continue;
      RECIPES.push({ type: 'shaped', grid, w: grid[0].length, h: grid.length, out, n: r.n || 1, mod: 1 }); n++;
    } else if (r.type === 'crafting_shapeless' && r.list) {
      const l = r.list.map(vmap);
      if (l.some(c => !c)) continue;
      RECIPES.push({ type: 'shapeless', list: l, out, n: r.n || 1, mod: 1 }); n++;
    } else if ((r.type === 'smelting' || r.type === 'blasting') && r.list) {
      const i = vmap(r.list[0]);
      if (i && !SMELT[i]) { SMELT[i] = [out, 0.5]; n++; }
    }
  }
  return n;
}
const fits = (ing, key) => (ing == null ? key == null : key != null && (ing === key || (TAGS[ing] && TAGS[ing].includes(key))));
/** grid: flat array of item keys (null for empty), w×w. Returns the recipe or null. */
function findRecipe(flat, w) {
  const rows = []; for (let y = 0; y < w; y++) rows.push(flat.slice(y * w, y * w + w));
  const g = trimGrid(rows);
  if (!g) return null;
  const keys = flat.filter(Boolean);
  for (const r of RECIPES) {
    if (r.type === 'shapeless') {
      if (r.list.length !== keys.length) continue;
      const left = keys.slice(); let ok = true;
      for (const ing of r.list) { const i = left.findIndex(k => fits(ing, k)); if (i < 0) { ok = false; break; } left.splice(i, 1); }
      if (ok) return r;
    } else {
      if (r.w !== g[0].length || r.h !== g.length) continue;
      for (const mirror of [false, true]) {
        let ok = true;
        for (let y = 0; y < r.h && ok; y++) for (let x = 0; x < r.w; x++) { const ing = r.grid[y][mirror ? r.w - 1 - x : x]; if (!fits(ing, g[y][x])) { ok = false; break; } }
        if (ok) return r;
      }
    }
  }
  return null;
}

// ===================================================================== the world generator (our own)
const BIOMES = [
  { key: 'plains', name: N('Равнины', 'Plains', 'Ovalar'), top: 'grass', fill: 'dirt', tree: 0.004, plant: 0.18, sky: [120, 170, 255] },
  { key: 'forest', name: N('Лес', 'Forest', 'Orman'), top: 'grass', fill: 'dirt', tree: 0.06, plant: 0.1, sky: [120, 170, 255] },
  { key: 'desert', name: N('Пустыня', 'Desert', 'Çöl'), top: 'sand', fill: 'sand', tree: 0.006, plant: 0, sky: [150, 190, 255] },
  { key: 'snowy', name: N('Снежная равнина', 'Snowy plains', 'Karlı ovalar'), top: 'snowy_grass', fill: 'dirt', tree: 0.008, plant: 0, sky: [160, 190, 240] },
  { key: 'taiga', name: N('Тайга', 'Taiga', 'Tayga'), top: 'grass', fill: 'dirt', tree: 0.05, plant: 0.06, sky: [120, 160, 240] },
  { key: 'wastes', name: N('Сияющие пустоши', 'Radiant Wastes', 'Işıyan Çorak'), top: 'radiant_grass', fill: 'infected_dirt', tree: 0.02, plant: 0.12, sky: [170, 120, 230], mod: 1 },
  { key: 'mountains', name: N('Горы', 'Mountains', 'Dağlar'), top: 'grass', fill: 'dirt', tree: 0.01, plant: 0.05, sky: [130, 170, 250] },
  { key: 'ocean', name: N('Океан', 'Ocean', 'Okyanus'), top: 'sand', fill: 'sand', tree: 0, plant: 0, sky: [120, 170, 255] },
  { key: 'beach', name: N('Пляж', 'Beach', 'Sahil'), top: 'sand', fill: 'sand', tree: 0, plant: 0, sky: [120, 170, 255] },
];
const BIO = {}; BIOMES.forEach((b, i) => (BIO[b.key] = i));
// the mod's cave biomes under the radiant wastes (data/world.json): stone, floor, ores
const CAVE_BIOMES = [
  { key: 'growth_caverns', stone: 'stone', floor: 'cavern_moss', deco: 'glowshroom_blue' },
  { key: 'titanium_depths', stone: 'titanium_basalt', floor: 'titanium_basalt', deco: 'titanium_cluster' },
  { key: 'purple_hollows', stone: 'purple_slate', floor: 'purple_slate', deco: 'star_quartz_cluster' },
  { key: 'moonstone_veins', stone: 'moon_rock', floor: 'crumbling_moonstone', deco: null },
  { key: 'amber_grottoes', stone: 'geyserite', floor: 'acid_tuff', deco: null },
  { key: 'magnet_caverns', stone: 'magnetite', floor: 'magnetite', deco: null },
  { key: 'ember_tubes', stone: 'ember_rock', floor: 'ember_rock', deco: null },
];
const ORE_VEIN = { coal: 10, iron: 7, copper: 8, gold: 6, redstone: 6, lapis: 5, diamond: 4, emerald: 2, luminite_ore: 7, stardust_ore: 6, amber_deposit: 5, meteorite_ore: 4, star_ore: 4, moonstone_ore: 4,
  reactor_wreck: 3, fossil_amber: 3, neutronium: 2, plate_ore: 5, magnetite_lode: 5, luminite_block: 3 };
const VANILLA_ORES = [['coal', 7, 0, 160], ['iron', 5, -64, 160], ['copper', 4, -16, 112], ['gold', 2, -64, 32], ['redstone', 2.5, -64, 16], ['lapis', 1, -64, 64], ['diamond', 1.2, -64, -16]];
let ORES_WASTES = [], ORES_CAVE = {};
function oreBlock(id) {      // 'cosmiccannon:x' or 'minecraft:x_ore' -> our block key
  const k = id.split(':')[1];
  if (id.startsWith('minecraft:')) return BI[k] != null ? k : null;
  return BI[k] != null ? k : null;
}

function makeGen(seed, dim) {
  const nH = perlin(seed), nT = perlin(seed + 11), nM = perlin(seed + 23), nC = perlin(seed + 37), nW = perlin(seed + 41), nR = perlin(seed + 53), nB = perlin(seed + 67);
  const colCache = new Map();
  function columnEarth(x, z) {
    const k = x * 65536 + z;
    let c = colCache.get(k);
    if (c) return c;
    const cont = nH.f2(x / 700, z / 700, 4), hills = nH.f2(x / 170 + 100, z / 170 - 40, 4), detail = nH.f2(x / 40, z / 40, 2);
    const mount = smooth(0.12, 0.42, nR.f2(x / 520 + 7, z / 520 - 3, 3));
    let h = SEA + 3 + cont * 46 + hills * 12 + detail * 2.5 + mount * (26 + nR.f2(x / 70, z / 70, 3) * 30);
    const t = nT.f2(x / 460, z / 460, 3), hum = nM.f2(x / 400 + 50, z / 400 - 20, 3), w = nW.f2(x / 330 - 70, z / 330 + 33, 2);
    let b;
    if (h < SEA - 1.5) b = BIO.ocean;
    else if (w > 0.2 && mount < 0.5) { b = BIO.wastes; h = SEA + 2 + (h - SEA - 2) * 0.55 + nW.f2(x / 30, z / 30, 2) * 4; }
    else if (h < SEA + 1.6 && t > -0.25) b = BIO.beach;
    else if (mount > 0.55 && h > SEA + 30) b = BIO.mountains;
    else if (t > 0.22 && hum < 0.05) b = BIO.desert;
    else if (t < -0.27) b = BIO.snowy;
    else if (t < -0.1) b = BIO.taiga;
    else if (hum > 0.06) b = BIO.forest;
    else b = BIO.plains;
    h = clamp(Math.round(h), 6, CH - 10);
    c = { h, b, w };
    if (colCache.size > 20000) colCache.clear();
    colCache.set(k, c);
    return c;
  }
  function columnMoon(x, z) {
    const k = x * 65536 + z;
    let c = colCache.get(k);
    if (c) return c;
    let h = 52 + nH.f2(x / 160, z / 160, 4) * 14 + nH.f2(x / 30, z / 30, 2) * 2;
    // craters: one maybe in each 48×48 cell around
    const gx = Math.floor(x / 48), gz = Math.floor(z / 48);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const cx = gx + dx, cz = gz + dz;
      if (hash(cx, cz, seed + 5) > 0.55) continue;
      const r = 6 + hash(cx, cz, seed + 6) * 16, px = cx * 48 + 8 + hash(cx, cz, seed + 7) * 32, pz = cz * 48 + 8 + hash(cx, cz, seed + 8) * 32;
      const d = Math.hypot(x - px, z - pz) / r;
      if (d < 1) h -= (1 - d * d) * r * 0.45; else if (d < 1.35) h += Math.sin((d - 1) / 0.35 * Math.PI) * r * 0.09;
    }
    h = clamp(Math.round(h), 8, CH - 10);
    c = { h, b: -1 };
    colCache.set(k, c);
    return c;
  }
  const column = dim === 'moon' ? columnMoon : columnEarth;
  // caves: a field sampled every 4 blocks and blended in between (fast)
  function caveField(ch, wx, wz) {
    const NX = 5, NY = CH / 4 + 1, f = new Float32Array(NX * NY * NX);
    for (let ix = 0; ix < NX; ix++) for (let iz = 0; iz < NX; iz++) for (let iy = 0; iy < NY; iy++) {
      const x = wx + ix * 4, y = iy * 4, z = wz + iz * 4;
      const a = nC.n3(x / 34, y / 20, z / 34), b = nC.n3(x / 34 + 71, y / 20 + 13, z / 34 - 37);
      const cheese = nB.n3(x / 70, y / 36, z / 70);
      const deep = y < 40 ? 0.06 : 0;
      f[(ix * NX + iz) * NY + iy] = Math.min(a * a + b * b - 0.012 - deep * 0.15, 0.47 - deep - cheese);
    }
    return (x, y, z) => {          // x, z local 0..15
      const fx = x / 4, fy = y / 4, fz = z / 4, ix = fx | 0, iy = fy | 0, iz = fz | 0, tx = fx - ix, ty = fy - iy, tz = fz - iz;
      const I = (a, b, c) => f[(a * NX + c) * NY + b];
      const c00 = I(ix, iy, iz) * (1 - tx) + I(ix + 1, iy, iz) * tx, c10 = I(ix, iy + 1, iz) * (1 - tx) + I(ix + 1, iy + 1, iz) * tx;
      const c01 = I(ix, iy, iz + 1) * (1 - tx) + I(ix + 1, iy, iz + 1) * tx, c11 = I(ix, iy + 1, iz + 1) * (1 - tx) + I(ix + 1, iy + 1, iz + 1) * tx;
      return (c00 * (1 - ty) + c10 * ty) * (1 - tz) + (c01 * (1 - ty) + c11 * ty) * tz;
    };
  }
  function generate(ch) {
    const b = ch.b, wx = ch.cx * CS, wz = ch.cz * CS;
    const R = rng(hash(ch.cx, ch.cz, seed) * 4294967296);
    const cols = [];
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) cols.push(column(wx + x, wz + z));
    ch.biomes = new Uint8Array(256); for (let i = 0; i < 256; i++) ch.biomes[i] = cols[i].b < 0 ? 255 : cols[i].b;
    if (dim === 'moon') return genMoonChunk(ch, cols, R);
    const cave = caveField(ch, wx, wz);
    const S = BI;
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const c = cols[z * 16 + x], h = c.h, bio = BIOMES[c.b];
      const wastes = c.b === BIO.wastes;
      const cb = wastes ? CAVE_BIOMES[Math.floor((nB.n2((wx + x) / 90, (wz + z) / 90) * 0.5 + 0.5) * 7.99) % 7] : null;
      const topB = h > 104 && c.b === BIO.mountains ? S.snow : h > 92 && c.b === BIO.mountains ? S.stone : S[bio.top];
      const fillB = h > 92 && c.b === BIO.mountains ? S.stone : S[bio.fill];
      const underwater = h < SEA;
      for (let y = 0; y <= Math.max(h, SEA); y++) {
        let id;
        if (y === 0 || (y < 4 && hash(wx + x, y, wz + z) < 0.5 - y * 0.12)) id = S.bedrock;
        else if (y > h) id = y <= SEA ? (wastes ? S.goo : S.water) : 0;
        else if (y === h) id = underwater ? (c.b === BIO.ocean && hash(wx + x, 7, wz + z) < 0.3 ? S.gravel : S.sand) : topB;
        else if (y > h - 4) id = underwater ? S.sand : (c.b === BIO.desert && y < h - 2 ? S.sandstone : fillB);
        else if (wastes && y > h - 9) id = S.infected_stone;
        else if (wastes && y < h - 25 && cb) id = cb.stone === 'stone' ? (y < 20 ? S.infected_deepslate : S.stone) : S[cb.stone];
        else id = y < 20 ? S.deep_stone : S.stone;
        // caves
        if (id !== S.bedrock && y < h + 1 && !(underwater && y > h - 6) && y > 1) {
          if (cave(x, y, z) < 0) id = y <= 8 ? S.lava : 0;
        }
        b[idx(x, y, z)] = id;
      }
      // cave floors of the mod's cave biomes
      if (cb && cb.floor) for (let y = 2; y < h - 25; y++) {
        const i = idx(x, y, z);
        if (b[i] !== 0 && b[i] !== S.lava && b[i + 256] === 0) { b[i] = S[cb.floor]; if (cb.deco && R() < 0.12) b[i + 256] = S[cb.deco]; }
        else if (b[i] === 0 && b[i + 256] !== 0 && b[i + 256] !== S.lava && cb.deco === 'glowshroom_blue' && R() < 0.02) b[i] = S.glowshroom_blue;
      }
    }
    // ores: veins of the game's ores everywhere, the mod's under the radiant wastes (heights and amounts from data/world.json)
    const vein = (key, size, lo, hi, okFn) => {
      let x = R() * 16 | 0, z = R() * 16 | 0, y = lo + (R() * (hi - lo + 1) | 0);
      for (let k = 0; k < size; k++) {
        if (x >= 0 && x < 16 && z >= 0 && z < 16 && y > 0 && y < CH) {
          const i = idx(x, y, z), cur = b[i];
          const rep = okFn(cur);
          if (rep != null) b[i] = rep;
        }
        const d = R() * 6 | 0; x += d === 0 ? 1 : d === 1 ? -1 : 0; y += d === 2 ? 1 : d === 3 ? -1 : 0; z += d === 4 ? 1 : d === 5 ? -1 : 0;
      }
    };
    const stoneLike = cur => cur === S.stone || cur === S.deep_stone || cur === S.infected_stone || cur === S.infected_deepslate || (BLOCKS[cur].mod && BLOCKS[cur].tool === 'pickaxe' && !BLOCKS[cur].key.includes('ore') && BLOCKS[cur].light === 0 && cur !== S.radiant_grass);
    for (const [o, amount, lo, hi] of VANILLA_ORES) {
      let n = amount * (0.7 + R() * 0.6);
      while (n > 0) { if (n >= 1 || R() < n) vein(o, ORE_VEIN[o], mcY(lo), mcY(hi), cur => (cur === S.stone ? S[o + '_ore'] : cur === S.deep_stone ? S['deep_' + o + '_ore'] : null)); n--; }
    }
    const center = cols[8 * 16 + 8];
    if (center.b === BIO.mountains && R() < 0.5) vein('emerald', 2, mcY(40), mcY(160), cur => (cur === S.stone ? S.emerald_ore : null));
    if (center.b === BIO.wastes) {
      for (const o of ORES_WASTES) {
        let n = o.amount * 0.6;
        while (n > 0) { if (n >= 1 || R() < n) vein(o.key, ORE_VEIN[o.key] || 4, mcY(o.lo), mcY(o.hi), cur => (stoneLike(cur) ? (o.key === 'luminite_ore' && cur === S.deep_stone ? S.deepslate_luminite_ore : S[o.key]) : null)); n--; }
      }
      const cbk = CAVE_BIOMES[Math.floor((nB.n2((wx + 8) / 90, (wz + 8) / 90) * 0.5 + 0.5) * 7.99) % 7].key;
      for (const o of ORES_CAVE[cbk] || []) {
        let n = o.amount * 0.25;
        while (n > 0) { if (n >= 1 || R() < n) vein(o.key, ORE_VEIN[o.key] || 4, mcY(o.lo), Math.min(mcY(o.hi), center.h - 26), cur => (stoneLike(cur) ? S[o.key] : null)); n--; }
      }
      // a titanium geode (the mod: titanium shards grow in geodes under the wastes)
      if (R() < 0.12) {
        const gx = 6 + (R() * 4 | 0), gz = 6 + (R() * 4 | 0), gy = 14 + (R() * 22 | 0), r = 4 + R() * 1.5;
        for (let y = gy - 6; y <= gy + 6; y++) for (let z = gz - 6; z <= gz + 6; z++) for (let x = gx - 6; x <= gx + 6; x++) {
          if (x < 0 || x > 15 || z < 0 || z > 15 || y < 2) continue;
          const d = Math.hypot(x - gx, y - gy, z - gz);
          const i = idx(x, y, z);
          if (d < r - 1.2) b[i] = 0; else if (d < r - 0.4) b[i] = R() < 0.15 ? S.star_quartz_block : S.titanium_basalt; else if (d < r + 0.6 && b[i] !== 0) b[i] = S.purple_slate;
        }
        for (let y = gy - 5; y <= gy + 5; y++) for (let z = gz - 5; z <= gz + 5; z++) for (let x = gx - 5; x <= gx + 5; x++) {
          if (x < 0 || x > 15 || z < 0 || z > 15 || y < 3) continue;
          const i = idx(x, y, z);
          if (b[i] === 0 && b[i - 256] !== 0 && b[i - 256] !== S.titanium_cluster && b[i - 256] !== S.star_quartz_cluster && R() < 0.45) b[i] = R() < 0.35 ? S.star_quartz_cluster : S.titanium_cluster;
        }
      }
    }
    // surface plants, goo pools, rocks
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const c = cols[z * 16 + x], i = idx(x, c.h + 1, z), top = b[idx(x, c.h, z)];
      if (c.h + 1 >= CH || b[i] !== 0) continue;
      const bio = BIOMES[c.b], r = R();
      if (top === S.grass && r < bio.plant) b[i] = R() < 0.12 ? (R() < 0.5 ? S.flower_red : S.flower_yellow) : S.short_grass;
      else if (top === S.radiant_grass) { if (r < 0.1) b[i] = S.radiant_short_grass; else if (r < 0.118) b[i] = S.radiant_mushroom; else if (r < 0.128) b[i] = S.star_flower; else if (r < 0.133) b[i] = S.glowshroom_blue; else if (r < 0.16) b[idx(x, c.h, z)] = S.radioactive_rock; }
      else if (top === S.sand && c.b === BIO.desert && r < 0.004) { const hh = 1 + (R() * 3 | 0); for (let k = 0; k < hh && c.h + 1 + k < CH; k++) b[idx(x, c.h + 1 + k, z)] = S.cactus; }
    }
    if (center.b === BIO.wastes && R() < 0.35) {          // a goo pool
      const px = 5 + (R() * 6 | 0), pz = 5 + (R() * 6 | 0), r = 2 + R() * 2.4, hh = center.h;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - px, z - pz); if (d > r) continue;
        const depth = Math.round((1 - d / r) * 3) + 1, c = cols[z * 16 + x];
        for (let y = c.h + 3; y > hh - depth; y--) if (y > 1 && y < CH) b[idx(x, y, z)] = y <= hh ? S.goo : 0;
        if (hh - depth > 1) b[idx(x, hh - depth, z)] = S.radioactive_rock;
      }
    }
    // trees: we look a little beyond our edges so crowns cross chunk borders
    for (let tz = -3; tz < 19; tz++) for (let tx = -3; tx < 19; tx++) {
      const X = wx + tx, Z = wz + tz;
      const hr = hash(X, Z, seed + 99);
      const c = (tx >= 0 && tx < 16 && tz >= 0 && tz < 16) ? cols[tz * 16 + tx] : column(X, Z);
      const bio = BIOMES[c.b];
      if (hr > bio.tree || c.h < SEA + 1 || c.h > CH - 14) continue;
      if (tx >= 0 && tx < 16 && tz >= 0 && tz < 16) { const g = b[idx(tx, c.h, tz)]; if (g !== S.grass && g !== S.snowy_grass && g !== S.radiant_grass && g !== S.sand) continue; if (b[idx(tx, c.h + 1, tz)] !== 0 && !SHAPE[b[idx(tx, c.h + 1, tz)]]) continue; }
      tree(b, tx, c.h + 1, tz, c.b, hash(X, Z, seed + 7));
    }
    // an abandoned laboratory now and then (Cosmic Cannon 2.17.0: 25 % have a wish generator)
    if (center.h > SEA && center.h < CH - 14 && (labAt(ch.cx, ch.cz))) buildLab(ch, cols, R);
  }
  function tree(b, x, y, z, bio, r) {
    const set = (xx, yy, zz, id, soft) => { if (xx < 0 || xx > 15 || zz < 0 || zz > 15 || yy < 1 || yy >= CH) return; const i = idx(xx, yy, zz); if (soft && b[i] !== 0 && !SHAPE[b[i]]) return; b[i] = id; };
    const S = BI;
    if (bio === BIO.desert) { const h = 1 + (r * 3 | 0); for (let k = 0; k < h; k++) set(x, y + k, z, S.cactus); return; }
    if (bio === BIO.taiga || bio === BIO.snowy || (bio === BIO.mountains && r < 0.5)) {
      const h = 6 + (r * 4 | 0);
      for (let k = 0; k < h; k++) set(x, y + k, z, S.spruce_log);
      for (let k = 2; k <= h; k++) { const rr = k === h ? 0 : Math.max(1, Math.round((h - k) * 0.45 * (k % 2 ? 1 : 0.7))); for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) if (Math.abs(dx) + Math.abs(dz) <= rr + 0.5 && (dx || dz)) set(x + dx, y + k, z + dz, S.spruce_leaves, true); }
      set(x, y + h, z, S.spruce_leaves); set(x, y + h + 1, z, S.spruce_leaves);
      return;
    }
    if (bio === BIO.wastes) {        // a radiant tree: tall and bent, a wide glowing crown
      const h = 5 + (r * 4 | 0);
      const lean = r < 0.5 ? 1 : -1;
      let cx = x;
      for (let k = 0; k < h; k++) { if (k === h - 2 && r > 0.3) cx += lean; set(cx, y + k, z, S.radiant_log); }
      for (let dy = -2; dy <= 1; dy++) { const rr = dy === 1 ? 1 : dy === -2 ? 2 : 3; for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) if (dx * dx + dz * dz <= rr * rr + 0.5 && hash(x + dx, y + dy, z + dz) < 0.92) set(cx + dx, y + h + dy, z + dz, S.radiant_leaves, true); }
      return;
    }
    const h = 4 + (r * 3 | 0);
    for (let k = 0; k < h; k++) set(x, y + k, z, S.log);
    for (let dy = -2; dy <= 1; dy++) { const rr = dy >= 0 ? 1 : 2; for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.abs(dx) === rr && Math.abs(dz) === rr && (dy >= 0 || hash(x + dx, y + dy, z + dz) < 0.5)) continue; set(x + dx, y + h + dy, z + dz, S.leaves, true); } }
  }
  const labAt = (cx, cz) => { const L = G && G.labChunk; if (L && L[0] === cx && L[1] === cz && dim === 'earth') return true; return dim === 'earth' && hash(cx, cz, seed + 404) < 0.012; };
  function buildLab(ch, cols, R) {
    const b = ch.b, S = BI;
    const x0 = 3, z0 = 3, W = 10, D = 9, H = 5;
    let floor = 0; for (let z = z0; z < z0 + D; z++) for (let x = x0; x < x0 + W; x++) floor += cols[z * 16 + x].h; floor = Math.round(floor / (W * D));
    const wish = hash(ch.cx, ch.cz, seed + 405) < 0.25 || (G && G.labChunk && G.labChunk[0] === ch.cx && G.labChunk[1] === ch.cz);
    for (let z = z0 - 1; z <= z0 + D; z++) for (let x = x0 - 1; x <= x0 + W; x++) {
      for (let y = floor - 4; y < floor + H + 3; y++) {
        if (y < 1 || y >= CH) continue;
        const i = idx(x, y, z), edge = x === x0 - 1 || x === x0 + W || z === z0 - 1 || z === z0 + D;
        if (edge) { if (y > floor && b[i] !== 0 && y > cols[z * 16 + x].h) b[i] = 0; if (y <= floor && b[i] === 0) b[i] = S.dirt; continue; }
        const wall = x === x0 || x === x0 + W - 1 || z === z0 || z === z0 + D - 1;
        if (y < floor) b[i] = S.stone;
        else if (y === floor) b[i] = (x + z) % 3 === 0 ? S.hazard_block : S.metal_grate;
        else if (y === floor + H) b[i] = hash(x, z, ch.cx) < 0.12 ? 0 : S.lab_panel;          // the roof, with holes
        else if (y < floor + H && wall) {
          const door = z === z0 && (x === x0 + 4 || x === x0 + 5) && y <= floor + 2;
          const win = y === floor + 2 && ((x - x0) % 3 === 1) && (z === z0 || z === z0 + D - 1) && !door;
          const broken = hash(x, y * 7, z + ch.cz) < 0.08;
          b[i] = door || broken ? 0 : win ? S.cosmic_glass : y === floor + 1 ? S.hazard_block : S.lab_panel;
        } else b[i] = 0;
      }
    }
    const fy = floor + 1;
    b[idx(x0 + 2, fy, z0 + D - 2)] = S.bunker_chest;
    b[idx(x0 + W - 3, fy, z0 + D - 2)] = S.bunker_chest;
    b[idx(x0 + 1, fy, z0 + 1)] = S.crafting_table;
    b[idx(x0 + W - 2, fy, z0 + 1)] = S.furnace;
    b[idx(x0 + 1, fy + 1, z0 + D - 2)] = S.torch;
    b[idx(x0 + W - 2, fy + 1, z0 + D - 2)] = S.torch;
    b[idx(x0 + 4, fy, z0 + D - 2)] = S.luminite_block;
    if (wish) b[idx(x0 + 5, fy, z0 + 4)] = S.wish_generator;
    else b[idx(x0 + 5, fy, z0 + 4)] = S.reactor_block;
    for (let k = 0; k < 3; k++) { const x = x0 + 1 + (R() * (W - 2) | 0), z = z0 + 2 + (R() * (D - 4) | 0); if (b[idx(x, fy, z)] === 0) b[idx(x, fy, z)] = R() < 0.5 ? S.radiation_block : S.metal_grate; }
    ch.lab = true;
  }
  function genMoonChunk(ch, cols, R) {
    const b = ch.b, S = BI, wx = ch.cx * CS, wz = ch.cz * CS;
    const cave = caveField(ch, wx, wz);
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const h = cols[z * 16 + x].h;
      for (let y = 0; y <= h; y++) {
        let id = y === 0 ? S.bedrock : y > h - 2 ? S.moon_dust : S.moon_rock;
        if (y > 2 && y < h - 3 && cave(x, y, z) < -0.02) id = 0;
        b[idx(x, y, z)] = id;
      }
    }
    for (let k = 0; k < 7; k++) {
      let x = R() * 16 | 0, z = R() * 16 | 0, y = 4 + (R() * 40 | 0); const key = R() < 0.7 ? S.moonstone_ore : R() < 0.5 ? S.crumbling_moonstone : S.star_quartz_cluster;
      for (let s = 0; s < 5; s++) { if (x >= 0 && x < 16 && z >= 0 && z < 16 && y > 0) { const i = idx(x, y, z); if (b[i] === S.moon_rock) b[i] = key === S.star_quartz_cluster ? S.moonstone_ore : key; } x += (R() * 3 | 0) - 1; y += (R() * 3 | 0) - 1; z += (R() * 3 | 0) - 1; }
    }
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) { const h = cols[z * 16 + x].h; if (R() < 0.004 && h + 1 < CH) b[idx(x, h + 1, z)] = S.star_quartz_cluster; }
  }
  return { generate, column, colCache };
}

// ===================================================================== chunks, light, edits
let G = null;                       // the running game (one at a time)
class Chunk {
  constructor(cx, cz) { this.cx = cx; this.cz = cz; this.b = new Uint8Array(CV); this.l = new Uint8Array(CV); this.lit = false; this.meshes = new Array(8).fill(null); this.dirty = 0; this.nb = [null, null, null, null]; this.rot = null; this.models = null; }
}
const QM = (1 << 19) - 1;
const aC = new Array(QM + 1), aI = new Int32Array(QM + 1); let aH = 0, aT = 0;
const rC = new Array(QM + 1), rI = new Int32Array(QM + 1), rL = new Uint8Array(QM + 1); let rH = 0, rT = 0;
let NCH = null, NI = 0;
function step(ch, i, d) {           // the neighbour cell in direction d: sets NCH / NI, false when outside
  const x = i & 15, z = (i >> 4) & 15;
  switch (d) {
    case 0: if (x < 15) { NCH = ch; NI = i + 1; return true; } NCH = ch.nb[0]; NI = i - 15; return !!NCH;
    case 1: if (x > 0) { NCH = ch; NI = i - 1; return true; } NCH = ch.nb[1]; NI = i + 15; return !!NCH;
    case 2: if (i < CV - 256) { NCH = ch; NI = i + 256; return true; } return false;
    case 3: if (i >= 256) { NCH = ch; NI = i - 256; return true; } return false;
    case 4: if (z < 15) { NCH = ch; NI = i + 16; return true; } NCH = ch.nb[2]; NI = i - 240; return !!NCH;
    default: if (z > 0) { NCH = ch; NI = i - 16; return true; } NCH = ch.nb[3]; NI = i + 240; return !!NCH;
  }
}
const pushA = (ch, i) => { aC[aT] = ch; aI[aT] = i; aT = (aT + 1) & QM; };
const pushR = (ch, i, l) => { rC[rT] = ch; rI[rT] = i; rL[rT] = l; rT = (rT + 1) & QM; };
function touch(ch, i) {             // a cell changed: its section and the ones that see it must be meshed again
  const y = i >> 8, s = y >> 4, x = i & 15, z = (i >> 4) & 15;
  let m = 1 << s; if ((y & 15) === 0 && s > 0) m |= 1 << (s - 1); if ((y & 15) === 15 && s < 7) m |= 1 << (s + 1);
  ch.dirty |= m;
  if (x === 0 && ch.nb[1]) ch.nb[1].dirty |= m; if (x === 15 && ch.nb[0]) ch.nb[0].dirty |= m;
  if (z === 0 && ch.nb[3]) ch.nb[3].dirty |= m; if (z === 15 && ch.nb[2]) ch.nb[2].dirty |= m;
  if ((x === 0 || x === 15) && (z === 0 || z === 15) && G) { const o = G.world.ch(ch.cx + (x ? 1 : -1), ch.cz + (z ? 1 : -1)); if (o) o.dirty |= m; }
}
function lightAdd(sky) {
  while (aH !== aT) {
    const ch = aC[aH], i = aI[aH]; aC[aH] = null; aH = (aH + 1) & QM;
    const L = sky ? ch.l[i] >> 4 : ch.l[i] & 15;
    if (L <= 1) continue;
    for (let d = 0; d < 6; d++) {
      if (!step(ch, i, d)) continue;
      const op = OPAC[NCH.b[NI]];
      if (op >= 15) continue;
      let nl = L - 1 - op;
      if (sky && d === 3 && L === 15 && op === 0) nl = 15;
      const v = NCH.l[NI], cur = sky ? v >> 4 : v & 15;
      if (cur >= nl) continue;
      NCH.l[NI] = sky ? (v & 15) | (nl << 4) : (v & 240) | nl;
      if (NCH.lit) touch(NCH, NI);
      pushA(NCH, NI);
    }
  }
}
function lightRemove(sky) {
  while (rH !== rT) {
    const ch = rC[rH], i = rI[rH], L = rL[rH]; rC[rH] = null; rH = (rH + 1) & QM;
    for (let d = 0; d < 6; d++) {
      if (!step(ch, i, d)) continue;
      const v = NCH.l[NI], cur = sky ? v >> 4 : v & 15;
      if (cur === 0) continue;
      if (cur < L || (sky && d === 3 && L === 15 && cur === 15)) {
        NCH.l[NI] = sky ? v & 15 : v & 240;
        if (NCH.lit) touch(NCH, NI);
        if (!sky && LIGHT[NCH.b[NI]]) { NCH.l[NI] = (NCH.l[NI] & 240) | LIGHT[NCH.b[NI]]; pushA(NCH, NI); }
        pushR(NCH, NI, cur);
      } else pushA(NCH, NI);
    }
  }
}
function lightChunk(w, ch) {
  const b = ch.b, l = ch.l;
  l.fill(0);
  const hm = new Uint8Array(256);
  for (let c = 0; c < 256; c++) {
    let L = 15, y = CH - 1;
    for (; y >= 0; y--) {
      const i = (y << 8) | c, op = OPAC[b[i]];
      if (op >= 15) break;
      if (op > 0) L = Math.max(0, L - op - 1);
      if (L <= 0) break;
      l[i] = L << 4;
      if (L === 15) hm[c] = y;
    }
  }
  ch.hm = hm;
  // spread sideways where neighbours are lower (overhangs, cave mouths, valleys)
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const c = z * 16 + x, h = hm[c];
    let top = h;
    if (x > 0) top = Math.max(top, hm[c - 1]); if (x < 15) top = Math.max(top, hm[c + 1]);
    if (z > 0) top = Math.max(top, hm[c - 16]); if (z < 15) top = Math.max(top, hm[c + 16]);
    if (x === 0 || x === 15 || z === 0 || z === 15) top = Math.min(CH - 1, top + 8);
    for (let y = h; y <= top; y++) { const i = (y << 8) | c; if (l[i] >> 4) pushA(ch, i); }
  }
  // the neighbours' light flows in over the borders
  for (let d = 0; d < 4; d++) {
    const n = ch.nb[d]; if (!n || !n.lit) continue;
    for (let y = 0; y < CH; y++) for (let k = 0; k < 16; k++) {
      const i = d === 0 ? (y << 8) | (k << 4) : d === 1 ? (y << 8) | (k << 4) | 15 : d === 2 ? (y << 8) | k : (y << 8) | (15 << 4) | k;
      if (n.l[i] >> 4 > 1) pushA(n, i);
    }
  }
  lightAdd(true);
  for (let i = 0; i < CV; i++) { const e = LIGHT[b[i]]; if (e) { l[i] = (l[i] & 240) | e; pushA(ch, i); } }
  for (let d = 0; d < 4; d++) {
    const n = ch.nb[d]; if (!n || !n.lit) continue;
    for (let y = 0; y < CH; y++) for (let k = 0; k < 16; k++) {
      const i = d === 0 ? (y << 8) | (k << 4) : d === 1 ? (y << 8) | (k << 4) | 15 : d === 2 ? (y << 8) | k : (y << 8) | (15 << 4) | k;
      if ((n.l[i] & 15) > 1) pushA(n, i);
    }
  }
  lightAdd(false);
  ch.lit = true;
  ch.dirty = 0xff;
}

class World {
  constructor(dim, seed, save) {
    this.dim = dim; this.seed = seed; this.gen = makeGen(seed, dim); this.chunks = new Map();
    this.edits = new Map();           // ckey -> Map(index -> block)
    this.rots = new Map();            // ckey -> Map(index -> dir)
    this.tiles = {};                  // 'x,y,z' -> chest / furnace contents
    if (save) this.load(save);
  }
  ch(cx, cz) { return this.chunks.get(ckey(cx, cz)); }
  get(x, y, z) { if (y < 0 || y >= CH) return 0; const c = this.chunks.get(ckey(x >> 4, z >> 4)); return c ? c.b[((y << 8) | ((z & 15) << 4) | (x & 15))] : 0; }
  loaded(x, z) { const c = this.chunks.get(ckey(x >> 4, z >> 4)); return !!(c && c.lit); }
  light(x, y, z) { if (y >= CH) return 240; if (y < 0) return 0; const c = this.chunks.get(ckey(x >> 4, z >> 4)); return c ? c.l[((y << 8) | ((z & 15) << 4) | (x & 15))] : 240; }
  height(x, z) { const c = this.chunks.get(ckey(x >> 4, z >> 4)); if (!c) return this.gen.column(x, z).h; const lx = x & 15, lz = z & 15; for (let y = CH - 1; y > 0; y--) if (SOLID[c.b[(y << 8) | (lz << 4) | lx]]) return y; return 0; }
  rot(x, y, z) { const c = this.chunks.get(ckey(x >> 4, z >> 4)); return c && c.rot ? c.rot.get((y << 8) | ((z & 15) << 4) | (x & 15)) : undefined; }
  create(cx, cz) {
    const ch = new Chunk(cx, cz);
    this.gen.generate(ch);
    const e = this.edits.get(ckey(cx, cz));
    if (e) for (const [i, id] of e) ch.b[i] = id;
    const r = this.rots.get(ckey(cx, cz));
    if (r) ch.rot = new Map(r);
    const k = ckey(cx, cz);
    this.chunks.set(k, ch);
    const n = [this.ch(cx + 1, cz), this.ch(cx - 1, cz), this.ch(cx, cz + 1), this.ch(cx, cz - 1)];
    ch.nb = n;
    if (n[0]) n[0].nb[1] = ch; if (n[1]) n[1].nb[0] = ch; if (n[2]) n[2].nb[3] = ch; if (n[3]) n[3].nb[2] = ch;
    return ch;
  }
  drop(ch) {
    for (const n of ch.nb) if (n) for (let d = 0; d < 4; d++) if (n.nb[d] === ch) n.nb[d] = null;
    this.chunks.delete(ckey(ch.cx, ch.cz));
  }
  /** Changes one block, with light, meshes and the save. */
  set(x, y, z, id, rot) {
    if (y < 0 || y >= CH) return false;
    const ch = this.ch(x >> 4, z >> 4);
    if (!ch) return false;
    const i = (y << 8) | ((z & 15) << 4) | (x & 15), old = ch.b[i];
    if (rot != null) { if (!ch.rot) ch.rot = new Map(); ch.rot.set(i, rot); const k = ckey(ch.cx, ch.cz); if (!this.rots.has(k)) this.rots.set(k, new Map()); this.rots.get(k).set(i, rot); }
    if (old === id) return false;
    ch.b[i] = id;
    const k = ckey(ch.cx, ch.cz);
    if (!this.edits.has(k)) this.edits.set(k, new Map());
    this.edits.get(k).set(i, id);
    touch(ch, i);
    if (ch.lit) {
      // block light
      const bl = ch.l[i] & 15;
      if (bl) { ch.l[i] &= 240; pushR(ch, i, bl); lightRemove(false); }
      if (LIGHT[id]) { ch.l[i] = (ch.l[i] & 240) | LIGHT[id]; pushA(ch, i); }
      for (let d = 0; d < 6; d++) if (step(ch, i, d)) pushA(NCH, NI);
      lightAdd(false);
      // sky light
      const sl = ch.l[i] >> 4;
      if (OPAC[id] > OPAC[old] && sl) { ch.l[i] &= 15; pushR(ch, i, sl); lightRemove(true); }
      for (let d = 0; d < 6; d++) if (step(ch, i, d)) pushA(NCH, NI);
      lightAdd(true);
    }
    if (SHAPE[old] === 4 || SHAPE[id] === 4) G && G.models && G.models.refresh(this, ch);
    return true;
  }
  save() {
    const ed = {};
    for (const [k, m] of this.edits) { if (!m.size) continue; const a = new Uint8Array(m.size * 3); let o = 0; for (const [i, id] of m) { a[o++] = i & 255; a[o++] = i >> 8; a[o++] = id; } ed[k] = b64(a); }
    const ro = {};
    for (const [k, m] of this.rots) { if (!m.size) continue; ro[k] = [...m].flat(); }
    return { edits: ed, rots: ro, tiles: this.tiles };
  }
  load(s) {
    for (const [k, v] of Object.entries(s.edits || {})) { const a = unb64(v), m = new Map(); for (let o = 0; o + 2 < a.length; o += 3) m.set(a[o] | (a[o + 1] << 8), a[o + 2]); this.edits.set(+k, m); }
    for (const [k, v] of Object.entries(s.rots || {})) { const m = new Map(); for (let o = 0; o + 1 < v.length; o += 2) m.set(v[o], v[o + 1]); this.rots.set(+k, m); }
    this.tiles = s.tiles || {};
  }
}
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
function unb64(s) { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; }

// ===================================================================== meshing: faces only where you can see them, smooth light and corner shade
const PS = 18, PSY = PS * PS;
const PB = new Uint8Array(PS * PS * PS), PL = new Uint8Array(PS * PS * PS);
const FACES = [
  { n: [1, 0, 0], o: [1, 0, 1], u: [0, 0, -1], v: [0, 1, 0], shade: 0.62 },
  { n: [-1, 0, 0], o: [0, 0, 0], u: [0, 0, 1], v: [0, 1, 0], shade: 0.62 },
  { n: [0, 1, 0], o: [0, 1, 1], u: [1, 0, 0], v: [0, 0, -1], shade: 1 },
  { n: [0, -1, 0], o: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1], shade: 0.5 },
  { n: [0, 0, 1], o: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], shade: 0.8 },
  { n: [0, 0, -1], o: [1, 0, 0], u: [-1, 0, 0], v: [0, 1, 0], shade: 0.8 },
];
const pd = v => v[0] + v[2] * PS + v[1] * PSY;
for (const f of FACES) {
  f.dn = pd(f.n);
  f.vs = [0, 1, 2, 3].map(k => {
    const su = k === 0 || k === 3 ? -1 : 1, sv = k < 2 ? -1 : 1;
    const pos = [0, 1, 2].map(a => f.o[a] + (k === 1 || k === 2 ? f.u[a] : 0) + (k >= 2 ? f.v[a] : 0));
    return { pos, s1: pd(f.u.map(c => c * su)), s2: pd(f.v.map(c => c * sv)) };
  });
}
const AOF = [1, 0.78, 0.62, 0.48];
const MAXV = 1 << 17;
const sPos = new Uint16Array(MAXV * 3), sAt = new Uint8Array(MAXV * 4), sLt = new Uint8Array(MAXV * 2), sIdx = new Uint32Array(MAXV / 4 * 6);
const wPos = new Uint16Array(MAXV * 3), wAt = new Uint8Array(MAXV * 4), wLt = new Uint8Array(MAXV * 2), wIdx = new Uint32Array(MAXV / 4 * 6);
function fillPad(w, ch, sy) {
  const y0 = sy * 16 - 1;
  const chs = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) chs.push(dx === 0 && dz === 0 ? ch : w.ch(ch.cx + dx, ch.cz + dz));
  let p = 0;
  for (let py = 0; py < PS; py++) {
    const y = y0 + py;
    for (let pz = 0; pz < PS; pz++) {
      const z = pz - 1, cz = z < 0 ? 0 : z > 15 ? 2 : 1, lz = z & 15;
      for (let px = 0; px < PS; px++, p++) {
        const x = px - 1, cx = x < 0 ? 0 : x > 15 ? 2 : 1;
        const c = chs[cz * 3 + cx];
        if (y < 0) { PB[p] = BI.bedrock; PL[p] = 0; continue; }
        if (y >= CH) { PB[p] = 0; PL[p] = 240; continue; }
        if (!c) { PB[p] = 0; PL[p] = 240; continue; }
        const i = (y << 8) | (lz << 4) | (x & 15);
        PB[p] = c.b[i]; PL[p] = c.l[i];
      }
    }
  }
}
function meshSection(w, ch, sy) {
  // quick test: nothing but air?
  const base = sy * 4096, b = ch.b;
  let any = false; for (let i = base; i < base + 4096; i++) if (b[i]) { any = true; break; }
  if (!any) return null;
  fillPad(w, ch, sy);
  let sv = 0, si = 0, wv = 0, wi = 0;
  const quad = (water, px, py, pz, f, tile, corners, lights, shades, flip) => {
    const P = water ? wPos : sPos, A = water ? wAt : sAt, Lt = water ? wLt : sLt, I = water ? wIdx : sIdx;
    let v = water ? wv : sv, ii = water ? wi : si;
    if (v + 4 >= MAXV) return;
    for (let k = 0; k < 4; k++) {
      const c = corners[k];
      P[(v + k) * 3] = px * 16 + c[0]; P[(v + k) * 3 + 1] = (sy * 16 + py) * 16 + c[1]; P[(v + k) * 3 + 2] = pz * 16 + c[2];
      A[(v + k) * 4] = tile & 255; A[(v + k) * 4 + 1] = (tile >> 8) | (k << 2); A[(v + k) * 4 + 2] = shades[k]; A[(v + k) * 4 + 3] = 0;
      Lt[(v + k) * 2] = lights[k * 2]; Lt[(v + k) * 2 + 1] = lights[k * 2 + 1];
    }
    if (flip) { I[ii] = v + 1; I[ii + 1] = v + 2; I[ii + 2] = v + 3; I[ii + 3] = v + 1; I[ii + 4] = v + 3; I[ii + 5] = v; }
    else { I[ii] = v; I[ii + 1] = v + 1; I[ii + 2] = v + 2; I[ii + 3] = v; I[ii + 4] = v + 2; I[ii + 5] = v + 3; }
    if (water) { wv += 4; wi += 6; } else { sv += 4; si += 6; }
  };
  const corners = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], lights = new Uint8Array(8), shades = new Uint8Array(4), bright = [0, 0, 0, 0];
  for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const p = (x + 1) + (z + 1) * PS + (y + 1) * PSY, id = PB[p];
    if (!id) continue;
    const shape = SHAPE[id];
    if (shape === 0) {
      const glass = GLASS[id];
      for (let d = 0; d < 6; d++) {
        const f = FACES[d], q = p + f.dn, nb = PB[q];
        if (OPQ[nb] || (glass && nb === id) || (CUT[id] && nb === id && (d & 1))) continue;
        let tile = d === 2 ? TTOP[id] : d === 3 ? TBOT[id] : TSIDE[id];
        if (TFRONT[id] >= 0 && d !== 2 && d !== 3) { const r = ch.rot ? ch.rot.get(((sy * 16 + y) << 8) | (z << 4) | x) : undefined; if (d === (r ?? 4)) tile = TFRONT[id]; }
        for (let k = 0; k < 4; k++) {
          const vv = f.vs[k];
          const a = q + vv.s1, c2 = q + vv.s2, cc = a + vv.s2;
          const o1 = OPQ[PB[a]], o2 = OPQ[PB[c2]], oc = OPQ[PB[cc]];
          const ao = o1 && o2 ? 3 : o1 + o2 + oc;
          let ls = PL[q] >> 4, lb = PL[q] & 15, n = 1;
          if (!o1) { ls += PL[a] >> 4; lb += PL[a] & 15; n++; }
          if (!o2) { ls += PL[c2] >> 4; lb += PL[c2] & 15; n++; }
          if (!oc && !(o1 && o2)) { ls += PL[cc] >> 4; lb += PL[cc] & 15; n++; }
          lights[k * 2] = (ls * 16 / n) | 0; lights[k * 2 + 1] = (lb * 16 / n) | 0;
          shades[k] = (f.shade * AOF[ao] * 255) | 0;
          bright[k] = shades[k] * (1 + Math.max(ls, lb) / n);
          const pos = vv.pos; corners[k][0] = pos[0] * 16; corners[k][1] = pos[1] * 16; corners[k][2] = pos[2] * 16;
        }
        quad(false, x, y, z, f, tile, corners, lights, shades, bright[0] + bright[2] < bright[1] + bright[3]);
      }
    } else if (shape === 1 || shape === 3) {
      const tile = TSIDE[id], L = PL[p];
      lights[0] = lights[2] = lights[4] = lights[6] = (L >> 4) * 16; lights[1] = lights[3] = lights[5] = lights[7] = (L & 15) * 16;
      shades[0] = shades[1] = shades[2] = shades[3] = 230;
      const s = shape === 3 ? 4 : 1.5, e = 16 - s, top = shape === 3 ? 12 : 16;
      for (const [ax, az, bx, bz] of [[s, s, e, e], [s, e, e, s]]) {
        corners[0] = [ax, 0, az]; corners[1] = [bx, 0, bz]; corners[2] = [bx, top, bz]; corners[3] = [ax, top, az];
        quad(false, x, y, z, null, tile, corners, lights, shades, false);
        corners[0] = [bx, 0, bz]; corners[1] = [ax, 0, az]; corners[2] = [ax, top, az]; corners[3] = [bx, top, bz];
        quad(false, x, y, z, null, tile, corners, lights, shades, false);
      }
      corners[0] = [0, 0, 0]; corners[1] = [0, 0, 0]; corners[2] = [0, 0, 0]; corners[3] = [0, 0, 0];
    } else if (shape === 2) {
      const fl = FLUID[id], above = PB[p + PSY], full = FLUID[above] === fl;
      const water = fl !== 2;
      const tile = TSIDE[id];
      const hTop = full ? 16 : 14;
      for (let d = 0; d < 6; d++) {
        const f = FACES[d], q = p + f.dn, nb = PB[q];
        if (OPQ[nb] || FLUID[nb] === fl) continue;
        if (d === 2 && full) continue;
        const L = PL[q] || PL[p];
        for (let k = 0; k < 4; k++) {
          const pos = f.vs[k].pos;
          corners[k][0] = pos[0] * 16; corners[k][1] = pos[1] ? hTop : 0; corners[k][2] = pos[2] * 16;
          lights[k * 2] = (L >> 4) * 16; lights[k * 2 + 1] = (L & 15) * 16; shades[k] = (f.shade * 255) | 0;
        }
        quad(water, x, y, z, f, tile, corners, lights, shades, false);
      }
    }
  }
  const out = {};
  if (si) out.solid = { pos: sPos.slice(0, sv * 3), at: sAt.slice(0, sv * 4), lt: sLt.slice(0, sv * 2), idx: sIdx.slice(0, si), nv: sv };
  if (wi) out.water = { pos: wPos.slice(0, wv * 3), at: wAt.slice(0, wv * 4), lt: wLt.slice(0, wv * 2), idx: wIdx.slice(0, wi), nv: wv };
  return out;
}

// ===================================================================== pictures into one atlas (32 × 32 tiles of 16 px)
const ATL = 32;
const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
const TILECV = [];                  // every tile as a 16×16 canvas (for icons)
async function buildAtlas(THREE) {
  const files = new Set();
  for (const t of TEX) { if (t.src.file) files.add(t.src.file); if (t.src.overlay) files.add(t.src.overlay); if (t.glow && t.glow.file) files.add(t.glow.file); }
  const imgs = {};
  await Promise.all([...files].map(async f => { imgs[f] = await loadImg(`img/blocks/${f}.png`); }));
  const cv = document.createElement('canvas'); cv.width = cv.height = ATL * 16;
  const gl = document.createElement('canvas'); gl.width = gl.height = ATL * 16;
  const g = cv.getContext('2d'), gg = gl.getContext('2d');
  g.imageSmoothingEnabled = gg.imageSmoothingEnabled = false;
  const paintTile = src => {
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const x = c.getContext('2d');
    if (src.paint || src.ore) {
      const img = x.createImageData(16, 16), R = rng((src.paint || src.ore).length * 131 + (src.arg != null ? (Array.isArray(src.arg) ? src.arg[0] : src.arg) : 0) * 7 + 3);
      if (src.ore) paintOre(img.data, R, PAINT[src.base], ORE_COL[src.ore]);
      else PAINT[src.paint](img.data, R, src.arg);
      x.putImageData(img, 0, 0);
    } else if (src.file) { const im = imgs[src.file]; if (im) x.drawImage(im, 0, 0, 16, 16, 0, 0, 16, 16); else { x.fillStyle = '#f0f'; x.fillRect(0, 0, 16, 16); } }
    else if (src.overlay) {
      const img = x.createImageData(16, 16); PAINT[src.base](img.data, rng(91)); x.putImageData(img, 0, 0);
      const im = imgs[src.overlay]; if (im) x.drawImage(im, 0, 0, 16, 16, 0, 0, 16, 16);
    }
    return c;
  };
  TEX.forEach((t, i) => {
    const c = paintTile(t.src);
    TILECV[i] = c;
    const X = (i % ATL) * 16, Y = Math.floor(i / ATL) * 16;
    g.drawImage(c, X, Y);
    if (t.glow) {
      if (t.glow.same) gg.drawImage(c, X, Y);
      else if (t.glow.overlayGlow) { const im = imgs[t.glow.overlayGlow]; if (im) gg.drawImage(im, 0, 0, 16, 16, X, Y, 16, 16); }
      else gg.drawImage(paintTile(t.glow), X, Y);
    }
  });
  const mk = c => { const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; return t; };
  // the mod's animated pictures (strips of frames): the goo bubbles, the reactor and the star core pulse
  const anim = [];
  TEX.forEach((t, i) => { const im = t.src.file && imgs[t.src.file]; if (im && im.height > im.width && im.height % 16 === 0) anim.push({ i, im, n: im.height / 16, glow: !!(t.glow && t.glow.same) }); });
  return { atlas: mk(cv), glow: mk(gl), canvas: cv, gcanvas: gl, imgs, anim };
}
// block pictures for the inventory: a small cube in three-quarter view
const ICONS = {};
function blockIcon(id) {
  const b = BLOCKS[id];
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  if (b.shape === 1 || b.shape === 3) { g.drawImage(TILECV[b.side], 0, 0, 32, 32); return c; }
  const dark = (tile, k) => { const t = document.createElement('canvas'); t.width = t.height = 16; const x = t.getContext('2d'); x.drawImage(TILECV[tile], 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(0,0,0,${k})`; x.fillRect(0, 0, 16, 16); return t; };
  g.setTransform(1, 0.5, -1, 0.5, 16, 0); g.drawImage(TILECV[b.top], 0, 0);
  g.setTransform(1, 0.5, 0, 1, 0, 8); g.drawImage(dark(b.front != null ? b.front : b.side, 0.2), 0, 0);
  g.setTransform(1, -0.5, 0, 1, 16, 16); g.drawImage(dark(b.side, 0.38), 0, 0);
  return c;
}
function iconURL(key) {
  if (ICONS[key]) return ICONS[key];
  const it = ITEMS[key];
  let url = '';
  if (!it) url = '';
  else if (it.icon.img) url = it.icon.img;
  else if (it.icon.block != null) url = blockIcon(it.icon.block).toDataURL();
  else if (it.icon.paint) url = paintItem(it.icon.paint, it.icon).toDataURL();
  ICONS[key] = url;
  return url;
}
const itemName = key => { const it = ITEMS[key]; return it ? nm(it.name) : key; };

// ===================================================================== the shader of the blocks: atlas, sky light × day, block light, glow, fog
function animateAtlas(now) {
  const g = G, t = g.tex;
  if (!t.anim.length || now - (g.animAt || 0) < (PHONE() ? 260 : 140)) return;
  g.animAt = now;
  const x = t.canvas.getContext('2d'), gx = t.gcanvas.getContext('2d');
  let glow = false;
  for (const a of t.anim) {
    const fr = Math.floor(now / 140) % a.n, X = (a.i % ATL) * 16, Y = Math.floor(a.i / ATL) * 16;
    x.clearRect(X, Y, 16, 16); x.drawImage(a.im, 0, fr * 16, 16, 16, X, Y, 16, 16);
    if (a.glow) { gx.clearRect(X, Y, 16, 16); gx.drawImage(a.im, 0, fr * 16, 16, 16, X, Y, 16, 16); glow = true; }
  }
  t.atlas.needsUpdate = true; if (glow) t.glow.needsUpdate = true;
}
function blockMaterial(THREE, tex, water) {
  return new THREE.ShaderMaterial({
    uniforms: { uAtlas: { value: tex.atlas }, uGlow: { value: tex.glow }, uDay: { value: 1 }, uSkyTint: { value: new THREE.Color(1, 1, 1) }, uFog: { value: new THREE.Color(0.6, 0.75, 1) },
      uFogNear: { value: 60 }, uFogFar: { value: 90 }, uAlpha: { value: water ? 0.78 : 1 }, uNV: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `
      attribute vec4 a; attribute vec2 lt;
      uniform float uDay; uniform vec3 uSkyTint; uniform float uNV; uniform float uTime;
      varying vec2 vUv; varying vec2 vTile; varying vec3 vLight; varying float vDist;
      void main() {
        float tile = a.x + mod(a.y, 4.0) * 256.0;
        float corner = floor(a.y / 4.0 + 0.01);
        vUv = vec2((corner > 0.5 && corner < 2.5) ? 1.0 : 0.0, corner > 1.5 ? 1.0 : 0.0);
        vTile = vec2(mod(tile, ${ATL}.0), floor(tile / ${ATL}.0 + 0.001));
        float sky = lt.x / 240.0, blk = lt.y / 240.0;
        float sb = sky / (4.0 - 3.0 * sky), bb = blk / (4.0 - 3.0 * blk);
        vec3 l = max(uSkyTint * sb * uDay, vec3(1.0, 0.86, 0.66) * bb * 1.1);
        l = max(l, vec3(0.05 + uNV));
        vLight = l * (a.z / 255.0);
        vec3 p = position / 16.0;
        ${water ? 'p.y -= 0.03 + sin(uTime * 1.7 + p.x * 0.9 + p.z * 0.7) * 0.025;' : ''}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uAtlas; uniform sampler2D uGlow; uniform vec3 uFog; uniform float uFogNear; uniform float uFogFar; uniform float uAlpha;
      varying vec2 vUv; varying vec2 vTile; varying vec3 vLight; varying float vDist;
      void main() {
        vec2 uv = (vTile + vec2(clamp(vUv.x, 0.03, 0.97), 1.0 - clamp(vUv.y, 0.03, 0.97))) / ${ATL}.0;
        vec4 c = texture2D(uAtlas, uv);
        ${water ? '' : 'if (c.a < 0.5) discard;'}
        vec4 g = texture2D(uGlow, uv);
        vec3 col = c.rgb * vLight + g.rgb * g.a * 0.9;
        float f = smoothstep(uFogNear, uFogFar, vDist);
        gl_FragColor = vec4(mix(col, uFog, f), ${water ? 'max(c.a, 0.55) * uAlpha' : '1.0'});
      }`,
    transparent: !!water, depthWrite: !water, side: water ? THREE.DoubleSide : THREE.FrontSide,
  });
}

// ===================================================================== small sounds of our own (WebAudio), only when the site's sounds are on
let AC = null;
function snd(kind, vol = 1) {
  if (!audio.sound) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume().catch(() => {});
    const t = AC.currentTime, g = AC.createGain(); g.connect(AC.destination);
    const noise = (dur, f, q, v) => {
      const n = AC.createBuffer(1, Math.max(1, AC.sampleRate * dur | 0), AC.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = AC.createBufferSource(); s.buffer = n; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const gg = AC.createGain(); gg.gain.value = v * vol * 0.5; s.connect(bp).connect(gg).connect(g); s.start(t); s.stop(t + dur);
    };
    const tone = (f, f2, dur, type, v) => { const o = AC.createOscillator(), gg = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur); gg.gain.setValueAtTime(v * vol * 0.4, t); gg.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(gg).connect(g); o.start(t); o.stop(t + dur + 0.02); };
    switch (kind) {
      case 'stone': noise(0.09, 900, 1.2, 0.5); break;
      case 'wood': noise(0.08, 500, 2, 0.5); tone(220, 160, 0.06, 'triangle', 0.3); break;
      case 'grass': noise(0.08, 2600, 0.8, 0.35); break;
      case 'sand': noise(0.1, 4200, 0.6, 0.3); break;
      case 'glass': tone(2400, 1800, 0.18, 'square', 0.12); noise(0.12, 6000, 1, 0.3); break;
      case 'step': noise(0.05, 700, 1.5, 0.18); break;
      case 'pop': tone(600, 1200, 0.07, 'sine', 0.35); break;
      case 'hurt': tone(300, 120, 0.2, 'square', 0.25); break;
      case 'mob': tone(140 + Math.random() * 80, 90, 0.3, 'sawtooth', 0.15); break;
      case 'boom': noise(0.7, 120, 0.4, 1.4); tone(90, 30, 0.6, 'sine', 0.6); break;
      case 'whoosh': noise(0.5, 1500, 0.3, 0.5); break;
      case 'eat': noise(0.12, 1800, 2, 0.4); break;
      case 'xp': tone(1300 + Math.random() * 400, 1800, 0.12, 'sine', 0.2); break;
      case 'launch': noise(1.4, 300, 0.3, 1.5); tone(60, 400, 1.2, 'sawtooth', 0.4); break;
      case 'wish': [0, 4, 7, 11, 14].forEach((s, i) => { const o = AC.createOscillator(), gg = AC.createGain(); o.type = 'triangle'; o.frequency.value = 523 * Math.pow(2, s / 12); gg.gain.setValueAtTime(0, t + i * 0.09); gg.gain.linearRampToValueAtTime(0.12 * vol, t + i * 0.09 + 0.02); gg.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.5); o.connect(gg).connect(g); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.55); }); break;
      case 'scan': tone(400, 1600, 0.25, 'sine', 0.12); break;
      default: noise(0.06, 1000, 1, 0.3);
    }
  } catch (e) { /* sound is a nicety */ }
}

// ===================================================================== physics of boxes in the block grid (player, mobs, items)
const isSolid = (x, y, z) => SOLID[G.world.get(x, y, z)] === 1;
function boxFree(e, x, y, z) {
  const w = e.w;
  for (let by = Math.floor(y); by <= Math.floor(y + e.h - 1e-4); by++) for (let bz = Math.floor(z - w); bz <= Math.floor(z + w - 1e-4); bz++) for (let bx = Math.floor(x - w); bx <= Math.floor(x + w - 1e-4); bx++) if (isSolid(bx, by, bz)) return false;
  return true;
}
/** Moves e by (dx, dy, dz) with collisions, axis by axis; sets e.ground, e.hitH. */
function moveBox(e, dx, dy, dz) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / 0.4));
  dx /= steps; dy /= steps; dz /= steps;
  e.ground = false; e.hitH = false;
  for (let s = 0; s < steps; s++) {
    if (dy) { if (boxFree(e, e.x, e.y + dy, e.z)) e.y += dy; else { if (dy < 0) { e.ground = true; e.y = Math.floor(e.y + dy) + 1 + 1e-4; if (!boxFree(e, e.x, e.y, e.z)) e.y -= 1e-4; } else { e.y = Math.ceil(e.y + e.h + dy) - 1 - e.h - 1e-4; } e.vy = 0; dy = 0; } }
    if (dx) { if (boxFree(e, e.x + dx, e.y, e.z)) e.x += dx; else { e.hitH = true; e.vx = 0; dx = 0; } }
    if (dz) { if (boxFree(e, e.x, e.y, e.z + dz)) e.z += dz; else { e.hitH = true; e.vz = 0; dz = 0; } }
  }
  if (!e.ground && e.vy <= 0 && !boxFree(e, e.x, e.y - 0.02, e.z)) e.ground = true;
}
function fluidAt(x, y, z) { return FLUID[G.world.get(Math.floor(x), Math.floor(y), Math.floor(z))]; }

// ===================================================================== looking at blocks: a voxel walk
function raycast(ox, oy, oz, dx, dy, dz, maxD, fluids) {
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const tdx = Math.abs(1 / (dx || 1e-9)), tdy = Math.abs(1 / (dy || 1e-9)), tdz = Math.abs(1 / (dz || 1e-9));
  let tmx = (sx > 0 ? x + 1 - ox : ox - x) * tdx, tmy = (sy > 0 ? y + 1 - oy : oy - y) * tdy, tmz = (sz > 0 ? z + 1 - oz : oz - z) * tdz;
  let face = -1, t = 0;
  for (let n = 0; n < 200 && t <= maxD; n++) {
    const id = G.world.get(x, y, z);
    if (id && SHAPE[id] !== 5 && (SHAPE[id] !== 2 || fluids)) return { x, y, z, id, face, t };
    if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; face = sx > 0 ? 1 : 0; }
    else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; face = sy > 0 ? 3 : 2; }
    else { z += sz; t = tmz; tmz += tdz; face = sz > 0 ? 5 : 4; }
  }
  return null;
}
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// ===================================================================== inventory stacks
const mkStack = (k, n = 1, extra) => ({ k, n, ...(extra || {}) });
const maxStack = s => (ITEMS[s.k] ? (s.e || s.d ? 1 : ITEMS[s.k].stack) : 64);
const same = (a, b) => a && b && a.k === b.k && !a.e && !b.e && !a.d && !b.d && !a.up && !b.up;
function give(k, n = 1, extra) {      // into the inventory; what does not fit falls on the ground
  const inv = G.inv.slots;
  const st = mkStack(k, n, extra);
  const mx = maxStack(st);
  if (mx > 1) for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 36 && st.n > 0; i++) {
    const s = inv[pass === 0 ? i : i];
    if (s && same(s, st) && s.n < mx) { const m = Math.min(mx - s.n, st.n); s.n += m; st.n -= m; }
  }
  for (let i = 0; i < 36 && st.n > 0; i++) if (!inv[i]) { const m = Math.min(mx, st.n); inv[i] = { ...st, n: m }; st.n -= m; }
  if (st.n > 0) dropItem(st, G.p.x, G.p.y + 1.2, G.p.z, true);
  G.hudDirty = true;
  return st.n <= 0;
}
function countItem(k) { let n = 0; for (const s of G.inv.slots) if (s && s.k === k) n += s.n; return n; }
function takeItem(k, n = 1) {
  for (let i = 35; i >= 0 && n > 0; i--) { const s = G.inv.slots[i]; if (s && s.k === k) { const m = Math.min(s.n, n); s.n -= m; n -= m; if (s.n <= 0) G.inv.slots[i] = null; } }
  G.hudDirty = true;
  return n <= 0;
}
const held = () => G.inv.slots[G.inv.sel];
function useUp(slot = G.inv.sel) { if (G.mode === 'creative') return; const s = G.inv.slots[slot]; if (!s) return; s.n--; if (s.n <= 0) G.inv.slots[slot] = null; G.hudDirty = true; }
function wear(slot = G.inv.sel, n = 1) {
  if (G.mode === 'creative') return;
  const s = G.inv.slots[slot]; if (!s) return;
  const it = ITEMS[s.k], dur = it && it.tool ? it.tool.dur : 0;
  if (!dur) return;
  s.d = (s.d || 0) + n;
  if (s.d >= dur) { G.inv.slots[slot] = null; snd('glass', 0.6); msg(S('Сломалось: ', 'Broke: ', 'Kırıldı: ') + itemName(s.k)); }
  G.hudDirty = true;
}

// ===================================================================== chunk meshes in the scene
function mergeParts(parts, kind) {
  let nv = 0, ni = 0;
  for (const p of parts) if (p && p[kind]) { nv += p[kind].nv; ni += p[kind].idx.length; }
  if (!nv) return null;
  const pos = new Uint16Array(nv * 3), at = new Uint8Array(nv * 4), lt = new Uint8Array(nv * 2), idx = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  let v = 0, i = 0, y0 = 1e9, y1 = -1e9;
  for (const p of parts) {
    const q = p && p[kind]; if (!q) continue;
    pos.set(q.pos, v * 3); at.set(q.at, v * 4); lt.set(q.lt, v * 2);
    for (let k = 0; k < q.idx.length; k++) idx[i + k] = q.idx[k] + v;
    for (let k = 1; k < q.pos.length; k += 3) { const y = q.pos[k]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    v += q.nv; i += q.idx.length;
  }
  const T = THREE, g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('a', new T.BufferAttribute(at, 4));
  g.setAttribute('lt', new T.BufferAttribute(lt, 2));
  g.setIndex(new T.BufferAttribute(idx, 1));
  const ya = y0 / 16, yb = y1 / 16;
  g.boundingBox = new T.Box3(new T.Vector3(0, ya, 0), new T.Vector3(16, yb, 16));
  g.boundingSphere = new T.Sphere(new T.Vector3(8, (ya + yb) / 2, 8), Math.hypot(8, 8, (yb - ya) / 2) + 0.5);
  return g;
}
function remesh(ch) {
  if (!ch.sec) ch.sec = new Array(8).fill(null);
  for (let s = 0; s < 8; s++) if (ch.dirty & (1 << s)) ch.sec[s] = meshSection(G.world, ch, s);
  ch.dirty = 0;
  for (const kind of ['solid', 'water']) {
    const old = ch.mesh && ch.mesh[kind];
    const g = mergeParts(ch.sec, kind);
    if (old) { G.scene.remove(old); old.geometry.dispose(); }
    if (!ch.mesh) ch.mesh = {};
    ch.mesh[kind] = null;
    if (g) {
      const m = new THREE.Mesh(g, kind === 'solid' ? G.mat.solid : G.mat.water);
      m.position.set(ch.cx * 16, 0, ch.cz * 16); m.matrixAutoUpdate = false; m.updateMatrix();
      if (kind === 'water') m.renderOrder = 1;
      G.scene.add(m); ch.mesh[kind] = m;
    }
  }
  ch.meshed = true;
}
function unloadChunk(ch) {
  if (ch.mesh) for (const m of Object.values(ch.mesh)) if (m) { G.scene.remove(m); m.geometry.dispose(); }
  G.models.drop(ch);
  G.world.drop(ch);
}
const SPIRAL = [];
for (let dz = -18; dz <= 18; dz++) for (let dx = -18; dx <= 18; dx++) SPIRAL.push([dx, dz, Math.hypot(dx, dz)]);
SPIRAL.sort((a, b) => a[2] - b[2]);
/** Loads, lights and meshes chunks around the player within a time budget (ms). */
function stream(budget) {
  const t0 = performance.now(), w = G.world, R = G.rd;
  const pcx = Math.floor(G.p.x / 16), pcz = Math.floor(G.p.z / 16);
  // forget far chunks
  if ((G.frame & 31) === 0) for (const ch of [...w.chunks.values()]) if (Math.max(Math.abs(ch.cx - pcx), Math.abs(ch.cz - pcz)) > R + 3) unloadChunk(ch);
  let work = 0;
  for (const [dx, dz, d] of SPIRAL) {
    if (d > R + 2.5) break;
    if (performance.now() - t0 > budget) return work;
    const cx = pcx + dx, cz = pcz + dz;
    let ch = w.ch(cx, cz);
    if (!ch) { ch = w.create(cx, cz); work++; continue; }
    if (d > R + 1.5) continue;
    if (!ch.lit) {
      if (ch.nb.every(Boolean)) { lightChunk(w, ch); G.models.refresh(w, ch); work++; }
      continue;
    }
    if (d > R + 0.5) continue;
    if (ch.dirty) {
      let ok = true;
      for (let k = -1; k <= 1 && ok; k++) for (let j = -1; j <= 1; j++) { const n = w.ch(cx + k, cz + j); if (!n || !n.lit) { ok = false; break; } }
      if (ok) { remesh(ch); work++; }
    }
  }
  return work;
}

// ===================================================================== the page
const SAVE_KEY = 'cc.cworld.v1', SET_KEY = 'cc.cworld.set';
const readJSON = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const PHONE = () => matchMedia('(pointer: coarse)').matches;

export async function world(view) {
  view.classList.add('wide');
  injectStyle();
  const stage = el('div.cw-stage', { tabindex: '0' });
  const canvas = el('canvas.cw-canvas');
  const hud = el('div.cw-hud');
  const screen = el('div.cw-screen');
  const touchLayer = el('div.cw-touch');
  stage.append(canvas, hud, touchLayer, screen);
  view.append(
    el('h1', S('Космический мир', 'Cosmic World', 'Kozmik Dünya')),
    el('p.lead', S('Песочница в духе Майнкрафта с модом Cosmic Cannon — прямо в браузере. Это собственный движок сайта, написанный с нуля: это не Minecraft и не его код. Обычные блоки (трава, камень, брёвна…) нарисованы нашим кодом, а блоки, предметы, мобы, руды и рецепты мода — настоящие, из самого мода. Ничего из Minecraft сюда не копировали.',
      'A Minecraft-style sandbox with the Cosmic Cannon mod, right in the browser. It is the site\'s own engine written from scratch: not Minecraft and not its code. The ordinary blocks (grass, stone, logs…) are drawn by our code; the mod\'s blocks, items, mobs, ores and recipes are the real ones from the mod. Nothing was copied from Minecraft.',
      'Cosmic Cannon moduyla Minecraft tarzı bir kum havuzu, doğrudan tarayıcıda. Sitenin sıfırdan yazılmış kendi motoru: Minecraft ya da onun kodu değil. Sıradan bloklar kodumuzla çizildi; modun blokları, eşyaları, yaratıkları ve tarifleri moddan.')),
    stage,
    el('p.small.muted', S('ПК: WASD — ходить, мышь — смотреть, ЛКМ — ломать/бить, ПКМ — ставить/использовать, Пробел — прыжок (двойной в творческом — полёт), Shift — красться, Ctrl — бег, E — инвентарь (там же 📖 рецепты), Q — выбросить, 1–9 и колёсико — слот, F5 или V — вид от третьего лица, F3 — отладка, Esc — пауза. В воздухе с нагрудником бога титанов Пробел — планировать. Телефон: джойстик слева, смотреть — вести пальцем, кнопки справа; тап по блоку — поставить/открыть, долгое нажатие — ломать.',
      'PC: WASD to walk, mouse to look, left click to break/hit, right click to place/use, Space to jump (double in creative: fly), Shift to sneak, Ctrl to run, E inventory (with 📖 recipes), Q drop, 1–9 and the wheel pick a slot, F5 or V third person, F3 debug, Esc pause. In the air with the titan god chestplate, Space glides. Phone: the stick on the left, drag to look, buttons on the right; tap a block to place/open, hold to break.',
      'PC: WASD yürü, fare bak, sol tık kır/vur, sağ tık koy/kullan, Boşluk zıpla, Shift eğil, Ctrl koş, E envanter. Telefon: solda çubuk, bakmak için sürükle, sağda düğmeler.')));
  const settings = Object.assign({ rd: PHONE() ? 4 : 6, sens: 1, fov: 72, autojump: PHONE(), shadows: true, debug: false }, readJSON(SET_KEY) || {});
  G = { stage, canvas, hud, screen, touchLayer, view, settings, rd: settings.rd, frame: 0, state: 'menu', keys: {}, hudDirty: true, msgs: [], entities: [], mobs: [], drops: [], fx: [], dead: false,
    atkCd: 0, useCd: 0, breakCd: 0, slamCd: 0, shake: 0, hurtFlash: 0 };
  const g = G;
  screen.replaceChildren(el('div.cw-panel', el('h2', S('Загрузка…', 'Loading…', 'Yükleniyor…'))));
  // three.js, the site's copy
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
  catch (e) {
    screen.replaceChildren(el('div.cw-panel', el('h2', S('Нужна 3D-графика (WebGL)', 'WebGL is needed', 'WebGL gerekli')), el('p', S('Этот браузер не дал странице 3D-графику. Попробуй другой браузер или включи аппаратное ускорение.', 'This browser did not give the page 3D graphics. Try another browser or turn on hardware acceleration.', 'Bu tarayıcı 3D grafik vermedi.'))));
    screen.style.display = 'flex';
    G = null;
    return () => {};
  }
  renderer.setPixelRatio(Math.min(PHONE() ? 1.25 : 1.5, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(settings.fov, 16 / 9, 0.05, 1000);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 1.2), sunL = new THREE.DirectionalLight(0xffffff, 1.2);
  sunL.position.set(30, 80, 20); scene.add(hemi, sunL);
  Object.assign(g, { renderer, scene, camera, hemi, sunL });
  // data of the mod: names and pictures of all its things, its recipes, its ores
  const [itemsJ, recipesJ, worldJ] = await Promise.all([data('items').catch(() => null), data('recipes').catch(() => []), data('world').catch(() => null)]);
  if (G !== g) return () => {};
  if (itemsJ) {
    for (const [id, v] of Object.entries(itemsJ.items)) {
      const k = 'cc:' + v.id;
      if (ITEMS[k]) { if (!ITEMS[k].name) ITEMS[k].name = v.name; if (v.icon && ITEMS[k].icon.block != null && BLOCKS[ITEMS[k].icon.block].mod) ITEMS[k].icon = { img: `img/icon/${v.id}.png` }; ITEMS[k].tip = v.tip; continue; }
      IT(k, v.name, { icon: { img: `img/icon/${v.id}.png` }, mod: v.id, stack: ['weapon', 'tool', 'armor'].includes(v.kind) ? 1 : 64, tip: v.tip, plain: true });
    }
  }
  for (const it of Object.values(ITEMS)) if (!it.name) it.name = N(it.key, it.key);
  for (const b of BLOCKS) if (!b.name && ITEMS[b.item]) b.name = ITEMS[b.item].name;
  for (const b of BLOCKS) if (b.mod && ITEMS[b.item] && !ITEMS[b.item].name) ITEMS[b.item].name = b.name;
  g.modRecipes = addModRecipes(recipesJ || []);
  if (worldJ) {
    const wl = worldJ.biomes.radiant_wastes;
    ORES_WASTES = (wl ? wl.ores : []).map(o => ({ key: oreBlock(o.ore), amount: o.amount, lo: o.lo, hi: o.hi })).filter(o => o.key);
    for (const cb of CAVE_BIOMES) { const b = worldJ.biomes[cb.key]; ORES_CAVE[cb.key] = b ? b.ores.map(o => ({ key: oreBlock(o.ore), amount: o.amount, lo: o.lo, hi: o.hi })).filter(o => o.key && !['coal_ore', 'iron_ore', 'copper_ore', 'gold_ore', 'redstone_ore', 'lapis_ore', 'diamond_ore', 'emerald_ore'].includes(o.key)) : []; }
    g.mobInfo = worldJ.mobs;
  }
  BLOCKS[BI.iron_ore].drop = 'raw_iron'; BLOCKS[BI.deep_iron_ore].drop = 'raw_iron';
  BLOCKS[BI.gold_ore].drop = 'raw_gold'; BLOCKS[BI.deep_gold_ore].drop = 'raw_gold';
  BLOCKS[BI.copper_ore].drop = ['raw_copper', 2, 4]; BLOCKS[BI.deep_copper_ore].drop = ['raw_copper', 2, 4];
  BLOCKS[BI.coal_ore].drop = 'coal'; BLOCKS[BI.deep_coal_ore].drop = 'coal';
  BLOCKS[BI.diamond_ore].drop = 'diamond'; BLOCKS[BI.deep_diamond_ore].drop = 'diamond';
  BLOCKS[BI.emerald_ore].drop = 'emerald'; BLOCKS[BI.deep_emerald_ore].drop = 'emerald';
  BLOCKS[BI.redstone_ore].drop = ['redstone', 4, 5]; BLOCKS[BI.deep_redstone_ore].drop = ['redstone', 4, 5];
  BLOCKS[BI.lapis_ore].drop = ['lapis_lazuli', 4, 8]; BLOCKS[BI.deep_lapis_ore].drop = ['lapis_lazuli', 4, 8];
  g.tex = await buildAtlas(THREE);
  if (G !== g) return () => {};
  g.mat = { solid: blockMaterial(THREE, g.tex, false), water: blockMaterial(THREE, g.tex, true) };
  g.models = blockModels();
  buildSky();
  buildHighlight();
  setupInput();
  setupTouch();
  const ro = new ResizeObserver(() => resize()); ro.observe(stage); resize();
  g.last = performance.now();
  g.raf = requestAnimationFrame(frame);
  startMenu();
  try { if (localStorage.getItem('cc.cworld.debug')) window.__cw = { get G() { return G; }, give, spawnMob, travel, breakBlock, openInventory, astar, saveGame, loadGame, use, target, explode, newGame, begin, ITEMS, BI, RECIPES, findRecipe, wishStart, openCannon, setDim, damageMob, craftResult, anvilResult, openAnvil, openSmithing, GOALS }; } catch (e) { /* fine */ }
  const onUnload = () => { if (G === g && g.state !== 'menu') saveGame(true); };
  addEventListener('pagehide', onUnload);
  const onVis = () => { if (document.hidden && G === g && g.state === 'play') { saveGame(true); pause(true); } };
  document.addEventListener('visibilitychange', onVis);
  return () => {
    try { if (g.state !== 'menu') saveGame(true); } catch (e) { /* fine */ }
    g.dead = true; cancelAnimationFrame(g.raf); ro.disconnect();
    removeEventListener('pagehide', onUnload); document.removeEventListener('visibilitychange', onVis);
    teardownInput();
    try { for (const ch of [...g.world ? g.world.chunks.values() : []]) if (ch.mesh) for (const m of Object.values(ch.mesh)) if (m) m.geometry.dispose(); } catch (e) { /* fine */ }
    try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { /* fine */ }
    if (document.pointerLockElement) document.exitPointerLock();
    document.body.classList.remove('cw-noscroll');
    if (g.stage.parentNode === document.body) g.stage.remove();
    if (g.home && g.home.parentNode) g.home.remove();
    if (G === g) G = null;
  };
}
function resize() {
  const g = G; if (!g) return;
  const r = g.stage.getBoundingClientRect();
  const w = Math.max(50, r.width), h = Math.max(50, r.height);
  g.renderer.setSize(w, h, false);
  g.camera.aspect = w / h; g.camera.updateProjectionMatrix();
  if (g.partMat) g.partMat.uniforms.uScale.value = h * g.renderer.getPixelRatio() / (2 * Math.tan(g.camera.fov * Math.PI / 360));
  g.small = w < 600;
  g.hudDirty = true;
}

// ===================================================================== new world, saving and loading
function findSpawn(gen, seed) {
  // a meadow next to the radiant wastes, so the mod is close from the first minute
  let best = null;
  for (let r = 0; r < 2400; r += 24) {
    const n = Math.max(1, Math.round(r / 12));
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + seed % 7, x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r);
      const c = gen.column(x, z);
      if (c.b !== BIO.plains && (c.b !== BIO.forest || r < 600)) continue;
      if (c.h < SEA + 2 || c.h > SEA + 22) continue;
      for (const [dx, dz] of [[40, 0], [-40, 0], [0, 40], [0, -40], [28, 28], [-28, 28], [28, -28], [-28, -28], [60, 0], [-60, 0], [0, 60], [0, -60]]) {
        const c2 = gen.column(x + dx, z + dz);
        if (c2.b === BIO.wastes) return { x, z, wx: x + dx, wz: z + dz };
      }
      if (!best) best = { x, z, wx: x + 40, wz: z };
    }
  }
  return best || { x: 0, z: 0, wx: 40, wz: 0 };
}
function newGame(mode, seedText) {
  const g = G;
  let seed = 0;
  if (seedText && seedText.trim()) { const t = seedText.trim(); seed = /^-?\d+$/.test(t) ? (+t | 0) : [...t].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7); }
  else seed = (Math.random() * 2147483647) | 0;
  g.seed = seed; g.mode = mode;
  g.worlds = { earth: new World('earth', seed), moon: new World('moon', seed + 1000) };
  const sp = findSpawn(g.worlds.earth.gen, seed);
  g.spawn = { x: sp.x + 0.5, z: sp.z + 0.5 };
  g.labChunk = [Math.floor(sp.wx / 16), Math.floor(sp.wz / 16)];
  g.time = 0.28; g.day = 1;
  g.inv = { slots: new Array(36).fill(null), armor: [null, null, null, null], sel: 0, cursor: null };
  g.p = newPlayer(g.spawn.x, 100, g.spawn.z);
  g.p.fresh = true;
  g.back = null; g.titanSaved = null; g.bossDown = 0; g.stats = { mined: 0, killed: 0, launches: 0, wishes: 0, tables: 0 }; g.goals = {};
  forgetDrops(); g.arena = null;
  setDim('earth');
  g.needPad = true;
  if (mode === 'creative') { give('cc:cannon', 1); give('cc:meteor_hammer'); give('cc:titan_god_chestplate'); give('cc:little_titan_spawn_egg', 4); give('cc:wish_key', 8); give('torch', 64); give('cc:luminite_block', 64); give('glass', 64); give('firework_rocket', 64); }
}
function newPlayer(x, y, z) {
  return { x, y, z, vx: 0, vy: 0, vz: 0, w: 0.3, h: 1.8, yaw: Math.PI * 0.75, pitch: -0.1, ground: false, fly: false, hp: 20, food: 20, sat: 5, exh: 0, xp: 0, lvl: 0, air: 10,
    rad: 0, fallY: y, hurtT: 0, regenT: 0, swing: 0, sprint: false, sneak: false, inWater: 0, glide: false, fire: 0, eating: 0 };
}
/** Nothing lies on the ground any more, in either world: a new or a loaded game starts clean (1.0.0). */
function forgetDrops() {
  const g = G;
  for (const d of [...g.drops, ...Object.values(g.dropsBy || {}).flat()]) { if (g.scene) g.scene.remove(d.obj); d.obj.material.dispose(); }
  g.drops = []; g.dropsBy = {}; g.dim = null;
}
function setDim(dim) {
  const g = G;
  if (g.world) for (const ch of [...g.world.chunks.values()]) unloadChunk(ch);
  for (const m of g.mobs) removeMob(m, true);
  g.mobs = [];
  // 1.0.0: what lies on the ground waits in its own world. It was wiped with every change of world, so whoever died on
  // the Moon was reborn on Earth with the things he had dropped ("10 minutes") already gone
  g.dropsBy = g.dropsBy || {};
  for (const d of g.drops) g.scene.remove(d.obj);
  if (g.dim) g.dropsBy[g.dim] = g.drops;
  g.drops = g.dropsBy[dim] || []; delete g.dropsBy[dim];
  for (const d of g.drops) g.scene.add(d.obj);
  for (const f of g.fx) { if (f.obj) g.scene.remove(f.obj); if (f.st) f.st.away = false; } g.fx = [];
  if (g.inv) for (const st of g.inv.slots) if (st && st.away) st.away = false;
  g.dim = dim; g.world = g.worlds[dim];
  g.gravity = dim === 'moon' ? GRAV / 6 : GRAV;
  g.skyMode = dim;
  if (g.titan) { g.titanSaved = g.titanSaved || { hp: g.titan.hp }; g.titan = null; }
}
function saveGame(quiet) {
  const g = G; if (!g || !g.worlds) return false;
  const p = g.p;
  const s = { v: 1, seed: g.seed, mode: g.mode, dim: g.dim, time: g.time, day: g.day, spawn: g.spawn, labChunk: g.labChunk, back: g.back, bossDown: g.bossDown, stats: g.stats, goals: g.goals,
    p: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, hp: p.hp, food: p.food, sat: p.sat, xp: p.xp, lvl: p.lvl, fly: p.fly },
    inv: { slots: g.inv.slots, armor: g.inv.armor, sel: g.inv.sel },
    titan: g.titan ? { kind: g.titan.kind, hp: g.titan.hp, x: g.titan.x, y: g.titan.y, z: g.titan.z, dim: g.dim } : g.titanSaved,
    earth: g.worlds.earth.save(), moon: g.worlds.moon.save() };
  const ok = writeJSON(SAVE_KEY, s);
  if (!quiet) msg(ok ? S('Мир сохранён', 'World saved', 'Dünya kaydedildi') : S('Не удалось сохранить: память браузера закрыта или полна', 'Could not save: the browser storage is blocked or full', 'Kaydedilemedi'));
  return ok;
}
function loadGame() {
  const s = readJSON(SAVE_KEY);
  if (!s || s.v !== 1) return false;
  const g = G;
  try {
    g.seed = s.seed; g.mode = s.mode || 'survival'; g.time = s.time ?? 0.3; g.day = s.day || 1; g.spawn = s.spawn; g.labChunk = s.labChunk; g.back = s.back; g.bossDown = s.bossDown || 0;
    g.stats = Object.assign({ mined: 0, killed: 0, launches: 0, wishes: 0, tables: 0 }, s.stats || {}); g.goals = s.goals || {};
    g.worlds = { earth: new World('earth', s.seed, s.earth), moon: new World('moon', s.seed + 1000, s.moon) };
    g.inv = { slots: (s.inv && s.inv.slots) || new Array(36).fill(null), armor: (s.inv && s.inv.armor) || [null, null, null, null], sel: (s.inv && s.inv.sel) || 0, cursor: null };
    while (g.inv.slots.length < 36) g.inv.slots.push(null);
    for (const st of g.inv.slots) if (st && st.away) delete st.away;
    g.p = Object.assign(newPlayer(s.p.x, s.p.y, s.p.z), s.p);
    g.p.fallY = g.p.y; g.p.vx = g.p.vy = g.p.vz = 0;
    forgetDrops();
    setDim(s.dim || 'earth');
    // 1.0.0: the Void Tyrant's ring is remembered with the Moon, but only a flight there looked it up: after "Continue"
    // on the Moon the Tyrant never woke until the cannon was fired again
    g.arena = g.worlds.moon.tiles.__arena || null;
    g.titanSaved = s.titan || null;
    g.needPad = false;
    return true;
  } catch (e) { console.warn(e); return false; }
}

// ===================================================================== the loop
const GRAV = 28, JUMP = 8.7, DAY = 600;
function frame(now) {
  const g = G;
  if (!g || g.dead) return;
  const tStart = performance.now();
  g.raf = requestAnimationFrame(frame);
  const raw = Math.max(0.001, (now - g.last) / 1000), dt = Math.min(0.1, raw); g.last = now;
  g.fps = g.fps ? g.fps * 0.93 + (1 / raw) * 0.07 : 60;
  g.frame++;
  if (g.world) {
    const t0 = performance.now();
    if (g.state === 'play' && !g.paused && !g.dying && !g.loading) {
      g.acc = (g.acc || 0) + dt;
      let n = 0;
      while (g.acc >= 1 / 60 && n < 6) { tick(1 / 60); g.acc -= 1 / 60; n++; }
      if (n === 6) g.acc = 0;
      frameUpdate(dt);
    }
    if (g.state === 'play' && g.uiOpen && g.uiTick) g.uiTick(dt);
    const busy = g.loading ? 40 : g.state === 'play' ? 7 : 12;
    stream(busy);
    if (g.loading) loadingCheck();
    updateSky(dt);
    updateCamera(dt);
    if (g.state === 'play') animateAtlas(now);
    g.tStream = performance.now() - t0;
  }
  const tr = performance.now();
  g.renderer.render(g.scene, g.camera);
  const te = performance.now();
  g.msJs = (g.msJs || 0) * 0.9 + (tr - tStart) * 0.1; g.msGl = (g.msGl || 0) * 0.9 + (te - tr) * 0.1;
  if (g.world && (g.frame % 6 === 0 || g.hudDirty)) drawHud();
}
function loadingCheck() {
  const g = G, p = g.p;
  const ch = g.world.ch(Math.floor(p.x / 16), Math.floor(p.z / 16));
  g.loadT = (g.loadT || 0) + 1;
  let ready = ch && ch.meshed;
  if (ready) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const c = g.world.ch(Math.floor(p.x / 16) + dx, Math.floor(p.z / 16) + dz); if (!c || !c.meshed) ready = false; }
  if (!ready && g.loadT < 900) { const el2 = g.screen.querySelector('.cw-load b'); if (el2) el2.textContent = String(g.world.chunks.size); return; }
  g.loading = false; g.loadT = 0;
  if (p.fresh || p.y < 1 || !boxFree(p, p.x, p.y, p.z)) {
    // stand on the ground of the spawn column (not on a tree crown, not inside a trunk)
    const tree = id => id === BI.leaves || id === BI.log || id === BI.spruce_leaves || id === BI.spruce_log || id === BI.radiant_leaves || id === BI.radiant_log || id === BI.cactus;
    const ground = (x, z) => { let y = CH - 2; while (y > 1 && ((!SOLID[g.world.get(x, y, z)] && !FLUID[g.world.get(x, y, z)]) || tree(g.world.get(x, y, z)))) y--; return y; };
    let best = null;
    for (let r = 0; r < 6 && !best; r++) for (let dx = -r; dx <= r && !best; dx++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const x = Math.floor(p.x) + dx, z = Math.floor(p.z) + dz, y = ground(x, z);
      if (boxFree(p, x + 0.5, y + 1.01, z + 0.5)) { best = [x + 0.5, y + 1.01, z + 0.5]; break; }
    }
    if (!best) { const x = Math.floor(p.x), z = Math.floor(p.z); let y = CH - 2; while (y > 1 && !SOLID[g.world.get(x, y, z)]) y--; best = [p.x, y + 1.01, p.z]; }
    [p.x, p.y, p.z] = best; p.fallY = p.y; p.fresh = false;
  }
  if (g.needPad) { g.needPad = false; buildStarter(); }
  if (g.arrive) { const a = g.arrive; g.arrive = null; a(); }
  closeScreen();
  if (g.titanSaved && !g.titan && g.titanSaved.kind) spawnTitan(g.titanSaved.kind, g.titanSaved.hp);
}
function buildStarter() {
  // the launch pad by the spawn: the Cosmic Cannon and a chest with a few of the mod's things
  const g = G, w = g.world, p = g.p;
  const bx = Math.floor(p.x) + 3, bz = Math.floor(p.z) + 3;
  const hs = []; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { let y = w.height(bx + dx, bz + dz); while (y > 1 && [BI.leaves, BI.log, BI.spruce_leaves, BI.spruce_log, BI.radiant_leaves, BI.radiant_log].includes(w.get(bx + dx, y, bz + dz))) y--; hs.push(y); }
  hs.sort((a, b) => a - b);
  const by = hs[12];
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    for (let y = by + 1; y < by + 7; y++) w.set(bx + dx, y, bz + dz, 0);
    w.set(bx + dx, by, bz + dz, (Math.abs(dx) === 2 || Math.abs(dz) === 2) ? BI.polished_meteorite : BI.meteorite_bricks);
    for (let y = by - 1; y > by - 8 && !SOLID[w.get(bx + dx, y, bz + dz)]; y--) w.set(bx + dx, y, bz + dz, BI.meteorite_bricks);
  }
  w.set(bx, by + 1, bz, BI.cannon);
  w.set(bx + 2, by + 1, bz - 2, BI.chest, 0);
  w.set(bx - 2, by + 1, bz - 2, BI.torch); w.set(bx - 2, by + 1, bz + 2, BI.torch); w.set(bx + 2, by + 1, bz + 2, BI.torch);
  w.tiles[`${bx + 2},${by + 1},${bz - 2}`] = { slots: [mkStack('cc:moonstone', 4), mkStack('apple', 6), mkStack('torch', 12), mkStack('cc:little_titan_spawn_egg', 1), mkStack('cc:meteor_hammer', 1), mkStack('cc:titan_whistle', 1), mkStack('wood_pickaxe', 1), null, null, ...new Array(18).fill(null)] };
  g.padAt = { x: bx, y: by + 1, z: bz };
  msg(S('Рядом с тобой — Космическая пушка и сундук. Пушкой можно улететь на Луну (топливо — лунный камень).', 'Next to you: the Cosmic Cannon and a chest. The cannon can shoot you to the Moon (fuel: moonstone).', 'Yanında Kozmik Top ve bir sandık var. Top seni Ay\'a fırlatabilir.'), 9);
  if (g.labChunk) { const dx = g.labChunk[0] * 16 + 8 - p.x, dz = g.labChunk[1] * 16 + 8 - p.z, dir = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? S('на восток', 'east', 'doğuya') : S('на запад', 'west', 'batıya')) : (dz > 0 ? S('на юг', 'south', 'güneye') : S('на север', 'north', 'kuzeye')); msg(S(`В Сияющих пустошах, ~${Math.round(Math.hypot(dx, dz))} блоков ${dir}, — заброшенная лаборатория с Генератором желаний.`, `In the Radiant Wastes, ~${Math.round(Math.hypot(dx, dz))} blocks ${dir}: an abandoned laboratory with a Wish Generator.`, `Işıyan Çorak'ta terk edilmiş bir laboratuvar var.`), 12); }
}

// ===================================================================== the player
function armorBonus() {
  const a = G.inv.armor, tg = a.map(s => s && s.k.startsWith('cc:titan_god_'));
  return { helmet: tg[0], chest: tg[1], legs: tg[2], boots: tg[3], full: tg.every(Boolean), hazmat: a.filter(s => s && (s.k.startsWith('cc:hazmat_') || (s.up && s.up.hazmat))).length, moon: a[3] && a[3].k === 'cc:moon_boots' };
}
function tick(dt) {
  const g = G, p = g.p, w = g.world;
  const pcx = Math.floor(p.x / 16), pcz = Math.floor(p.z / 16);
  const here = w.ch(pcx, pcz);
  if (!here || !here.meshed) { p.vx = p.vz = 0; p.vy = 0; return; }
  const k = g.keys, ab = armorBonus(), creative = g.mode === 'creative';
  g.ab = ab; g.lumR = 8 * g.inv.armor.filter(a => a && a.up && a.up.lum).length;
  // input
  let fx = 0, fz = 0;
  if (k.KeyW || k.ArrowUp) fz += 1; if (k.KeyS || k.ArrowDown) fz -= 1;
  if (k.KeyA || k.ArrowLeft) fx -= 1; if (k.KeyD || k.ArrowRight) fx += 1;
  if (g.stick) { fx += g.stick.x; fz += g.stick.y; }
  const fl = Math.hypot(fx, fz); if (fl > 1) { fx /= fl; fz /= fl; }
  const jumpHeld = !!(k.Space || g.tJump), sneak = !!(k.ShiftLeft || k.ShiftRight || g.tSneak);
  p.sneak = sneak && !p.fly;
  if ((k.ControlLeft || k.ControlRight || g.tSprint || (g.wTap && fz > 0)) && fz > 0.5 && (p.food > 6 || creative)) p.sprint = true;
  if (fz <= 0.3 || p.sneak || p.hitH) p.sprint = false;
  const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
  // forward is -z in camera space: direction (−sin yaw, −cos yaw)
  const mx = -sin * fz + cos * fx, mz = -cos * fz - sin * fx;
  const canFly = creative || ab.full;
  if (!canFly) p.fly = false;
  p.inWater = fluidAt(p.x, p.y + 0.3, p.z); const headIn = fluidAt(p.x, p.y + 1.6, p.z);
  const grav = g.gravity * (ab.moon && g.dim !== 'moon' ? 0.35 : 1);
  if (p.fly) {
    const sp = (p.sprint || k.ControlLeft ? 21 : 10.9);
    p.vx += (mx * sp - p.vx) * Math.min(1, dt * 10); p.vz += (mz * sp - p.vz) * Math.min(1, dt * 10);
    const vy = (jumpHeld ? 8 : 0) - (sneak ? 8 : 0);
    p.vy += (vy - p.vy) * Math.min(1, dt * 10);
    p.glide = false;
  } else if (p.glide) {
    glideTick(dt, jumpHeld);
  } else if (p.inWater) {
    const sp = (p.inWater === 2 ? 1.5 : 2.6) * (ab.legs ? 1.3 : 1);
    p.vx += (mx * sp - p.vx) * Math.min(1, dt * 6); p.vz += (mz * sp - p.vz) * Math.min(1, dt * 6);
    p.vy -= grav * 0.25 * dt; p.vy *= Math.pow(0.15, dt);
    if (jumpHeld) p.vy = Math.min(p.vy + 22 * dt, 3.6);
    if (p.vy < -3) p.vy = -3;
  } else {
    let sp = p.sneak ? 1.35 : p.sprint ? 5.7 : 4.3;
    if (ab.legs) sp *= 1.4;
    if (g.p.speedT > 0) sp *= 1.25;
    const acc = p.ground ? 14 : 3.2;
    p.vx += (mx * sp - p.vx) * Math.min(1, dt * acc); p.vz += (mz * sp - p.vz) * Math.min(1, dt * acc);
    p.vy -= grav * dt;
    if (p.vy < -60) p.vy = -60;
    if (jumpHeld && p.ground && p.jumpCd <= 0) {
      p.vy = JUMP * (ab.boots ? 1.32 : 1) * (g.dim === 'moon' ? 0.85 : 1);
      if (p.sprint) { p.vx += -sin * 2; p.vz += -cos * 2; p.exh += 0.2; } else p.exh += 0.05;
      p.jumpCd = 0.25;
    }
  }
  p.jumpCd = Math.max(0, (p.jumpCd || 0) - dt);
  // auto-jump (phones): a step of one block in front
  if (g.settings.autojump && p.ground && !p.fly && fl > 0.3 && !p.sneak) {
    const ax = p.x + mx / Math.max(0.01, Math.hypot(mx, mz)) * 0.55, az = p.z + mz / Math.max(0.01, Math.hypot(mx, mz)) * 0.55;
    const fy = Math.floor(p.y + 0.01);
    if (isSolid(Math.floor(ax), fy, Math.floor(az)) && !isSolid(Math.floor(ax), fy + 1, Math.floor(az)) && !isSolid(Math.floor(ax), fy + 2, Math.floor(az)) && !isSolid(Math.floor(p.x), fy + 2, Math.floor(p.z)) && p.jumpCd <= 0) { p.vy = JUMP * (g.dim === 'moon' ? 0.6 : 1); p.jumpCd = 0.3; }
  }
  const wasGround = p.ground, vyBefore = p.vy;
  let dx = p.vx * dt, dz = p.vz * dt;
  // sneaking keeps you on the edge
  if (p.sneak && p.ground && !p.fly) {
    const sup = (x, z) => !boxFree({ w: p.w - 0.02, h: 0.1 }, x, p.y - 0.15, z);
    if (!sup(p.x + dx, p.z)) dx = 0; if (!sup(p.x, p.z + dz)) dz = 0; if (!sup(p.x + dx, p.z + dz)) { dx = 0; dz = 0; }
  }
  moveBox(p, dx, p.vy * dt, dz);
  if (p.ground && !creative && p.fly) p.fly = false;
  if (p.ground && p.fly && creative) p.fly = false;
  // falling and landing
  if (!p.ground && !p.fly && !p.glide && !p.inWater) { if (wasGround) p.fallY = p.y; p.fallY = Math.max(p.fallY, p.y); p.fallV = Math.min(p.fallV || 0, vyBefore); }
  else {
    if (!wasGround && p.ground && !creative && !p.inWater) {
      const v = -(p.fallV || 0), he = v * v / (2 * GRAV);
      const dmg = Math.floor(he - 3.2);
      if (dmg > 0 && !ab.boots) hurt(dmg, 'fall');
      if (he > 1.2) snd('step', 1.4);
    }
    p.fallY = p.y; p.fallV = 0;
    if (p.ground || p.inWater) p.glide = false;
  }
  if (p.y < -20) { if (g.dim === 'moon' || creative) { p.y = CH + 10; } else hurt(4, 'void'); }
  // steps
  if (p.ground && Math.hypot(p.vx, p.vz) > 1) { p.walk = (p.walk || 0) + Math.hypot(dx, dz); if (p.walk > (p.sprint ? 2.2 : 1.8)) { p.walk = 0; snd('step', 0.7); } p.exh += p.sprint ? 0.1 * Math.hypot(dx, dz) : 0; }
  survivalTick(dt, ab, headIn);
  // breaking / using
  interactTick(dt);
}
function glideTick(dt, jumpHeld) {
  const g = G, p = g.p;
  // a glider like a wing suit: looking down speeds you up, looking up trades speed for height
  g.glideAcc = (g.glideAcc || 0) + dt;
  while (g.glideAcc >= 0.05) {
    g.glideAcc -= 0.05;
    let vx = p.vx / 20, vy = p.vy / 20, vz = p.vz / 20;
    const pitch = -p.pitch;          // positive: looking down
    const lx = -Math.sin(p.yaw) * Math.cos(p.pitch), ly = Math.sin(p.pitch), lz = -Math.cos(p.yaw) * Math.cos(p.pitch);
    const hl = Math.hypot(lx, lz), hv = Math.hypot(vx, vz), c2 = Math.cos(pitch) ** 2;
    vy += -0.08 * (g.dim === 'moon' ? 0.3 : 1) + c2 * 0.06;
    if (vy < 0 && hl > 0) { const lift = vy * -0.1 * c2; vy += lift; vx += lx / hl * lift; vz += lz / hl * lift; }
    if (pitch < 0 && hl > 0) { const climb = hv * -Math.sin(pitch) * 0.04; vy += climb * 3.2; vx -= lx / hl * climb; vz -= lz / hl * climb; }
    if (hl > 0) { vx += (lx / hl * hv - vx) * 0.1; vz += (lz / hl * hv - vz) * 0.1; }
    if (p.boost > 0) { vx += lx * 0.1 + (lx * 1.5 - vx) * 0.5; vy += ly * 0.1 + (ly * 1.5 - vy) * 0.5; vz += lz * 0.1 + (lz * 1.5 - vz) * 0.5; }
    vx *= 0.99; vy *= 0.98; vz *= 0.99;
    p.vx = vx * 20; p.vy = vy * 20; p.vz = vz * 20;
  }
  if (p.boost > 0) p.boost -= dt;
  p.fallV = 0;
}
function survivalTick(dt, ab, headIn) {
  const g = G, p = g.p, creative = g.mode === 'creative';
  p.hurtT = Math.max(0, p.hurtT - dt);
  if (p.speedT > 0) p.speedT -= dt;
  // radiation of the mod: goo, radioactive rock and blocks near you; titan god set: immune
  let rad = 0;
  const fx = Math.floor(p.x), fy = Math.floor(p.y), fz = Math.floor(p.z);
  if (g.frame % 10 === 0) {
    let near = 0;
    for (let dy = -1; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const b = BLOCKS[g.world.get(fx + dx, fy + dy, fz + dz)]; if (b && b.rad) near += b.rad; }
    const inGoo = fluidAt(p.x, p.y + 0.3, p.z) === 3;
    rad = (inGoo ? 6 : 0) + near * 0.25;
    if (p.radItem) rad += 0.5;
    if (ab.full) rad = 0; else rad *= 1 - Math.min(4, ab.hazmat) / 4;
    p.radIn = rad;
  }
  if (!creative) {
    p.rad = Math.max(0, Math.min(100, p.rad + (p.radIn || 0) * dt * 4 - dt * 1.5));
    if (p.rad > 30) { p.radT = (p.radT || 0) + dt * (p.rad / 50); if (p.radT > 2) { p.radT = 0; hurt(1, 'rad'); } }
  } else p.rad = 0;
  // a cactus pricks
  if ((g.frame & 7) === 0 && !creative) { const b = g.world; for (const [ox, oz] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) if (b.get(Math.floor(p.x + ox), Math.floor(p.y + 0.5), Math.floor(p.z + oz)) === BI.cactus) { hurt(1, 'cactus'); break; } }
  // fire and lava
  if (fluidAt(p.x, p.y + 0.3, p.z) === 2) { p.fire = 6; if (!creative && !(ab.full)) { p.lavaT = (p.lavaT || 0) + dt; if (p.lavaT > 0.5) { p.lavaT = 0; hurt(4, 'lava'); } } }
  if (p.fire > 0) { p.fire -= dt; if (p.inWater === 1) p.fire = 0; if (!creative && !ab.full) { p.fireT = (p.fireT || 0) + dt; if (p.fireT > 1) { p.fireT = 0; hurt(1, 'fire'); } } }
  if (creative) { p.hp = 20; p.food = 20; p.air = 10; return; }
  // air under water
  if (headIn === 1 || headIn === 3) { if (!ab.helmet) { p.airT = (p.airT || 0) + dt; if (p.airT > 1.5) { p.airT = 0; p.air--; if (p.air < 0) { p.air = 0; hurt(2, 'drown'); } } } }
  else { p.air = Math.min(10, p.air + dt * 5); p.airT = 0; }
  // hunger
  while (p.exh >= 4) { p.exh -= 4; if (p.sat > 0) p.sat = Math.max(0, p.sat - 1); else p.food = Math.max(0, p.food - 1); }
  p.regenT = (p.regenT || 0) + dt;
  const regenEvery = ab.chest ? 2.5 : 4;
  if (p.regenT > regenEvery) {
    p.regenT = 0;
    if (p.hp < maxHp() && (p.food >= 18 || ab.chest)) { p.hp = Math.min(maxHp(), p.hp + 1); if (!ab.chest) p.exh += 6; else p.exh += 1; }
    else if (p.food <= 0 && p.hp > 1) hurt(1, 'starve');
    if (ab.full && p.sat < 5) p.sat += 0.5;
  }
  if (p.hp <= 0) die();
}
const maxHp = () => 20 + G.inv.armor.reduce((s, a) => s + (a && a.up && a.up.core ? 4 : 0), 0);
function armorPoints() {
  let def = 0, tough = 0;
  for (const s of G.inv.armor) { if (!s) continue; const it = ITEMS[s.k]; if (it && it.armor) { def += it.armor.def; tough += it.armor.tough; } }
  return { def, tough };
}
function hurt(amount, why, from) {
  const g = G, p = g.p;
  if (g.mode === 'creative' || g.dying || amount <= 0) return;
  if (p.hurtT > 0 && why !== 'rad' && why !== 'starve' && why !== 'fire' && why !== 'drown') return;
  const ab = g.ab || armorBonus();
  let dmg = amount;
  if (!['fall', 'starve', 'drown', 'rad', 'void'].includes(why)) {
    const { def, tough } = armorPoints();
    dmg = dmg * (1 - Math.min(20, Math.max(def / 5, def - 4 * dmg / (tough + 8))) / 25);
    // armor wears down
    for (let i = 0; i < 4; i++) { const s = g.inv.armor[i]; if (!s) continue; const it = ITEMS[s.k]; if (!it || !it.armor) continue; s.d = (s.d || 0) + Math.max(1, amount / 4 | 0); if (s.d >= it.armor.dur) { g.inv.armor[i] = null; snd('glass'); } }
  }
  if (ab.full) dmg *= 0.6;            // Resistance II
  p.hp -= dmg; p.hurtT = 0.5; p.exh += 0.1;
  g.hurtFlash = 0.35;
  if (from) { const d = Math.hypot(p.x - from.x, p.z - from.z) || 1; p.vx += (p.x - from.x) / d * 6 * (1 - (ab.full ? 0.6 : 0)); p.vz += (p.z - from.z) / d * 6; p.vy = Math.max(p.vy, 4); }
  snd('hurt');
  g.hudDirty = true;
  if (p.hp <= 0) die(why);
}
function die(why) {
  const g = G, p = g.p;
  if (g.dying) return;
  g.dying = true; p.hp = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  // everything you carried falls where you died
  for (let i = 0; i < 36; i++) if (g.inv.slots[i]) { dropItem(g.inv.slots[i], p.x, p.y + 1, p.z, false, 600); g.inv.slots[i] = null; }
  for (let i = 0; i < 4; i++) if (g.inv.armor[i]) { dropItem(g.inv.armor[i], p.x, p.y + 1, p.z, false, 600); g.inv.armor[i] = null; }
  p.xp = 0; p.lvl = 0;
  snd('boom', 0.3);
  const why2 = { fall: S('Разбился при падении', 'Fell from a high place', 'Yüksekten düştü'), rad: S('Радиация мода не прощает', 'The mod\'s radiation got you', 'Radyasyon'), lava: S('Лава горячая', 'Lava is hot', 'Lav sıcak'),
    drown: S('Утонул', 'Drowned', 'Boğuldu'), starve: S('Умер от голода', 'Starved', 'Açlıktan öldü'), void: S('Упал в пустоту', 'Fell into the void', 'Boşluğa düştü'), mob: S('Тебя победили', 'You were slain', 'Yenildin'), boom: S('Взрыв', 'Blown up', 'Patladı') }[why] || S('Ты погиб', 'You died', 'Öldün');
  openScreen(el('div.cw-panel.cw-death', el('h2', S('Ты погиб!', 'You died!', 'Öldün!')), el('p', why2),
    el('p.small', S('Вещи лежат там, где ты упал (10 минут).', 'Your things lie where you fell (10 minutes).', 'Eşyaların düştüğün yerde (10 dakika).')),
    el('button.cw-btn', { onclick: respawn }, S('Возродиться', 'Respawn', 'Yeniden doğ'))), true);
}
function respawn() {
  const g = G, p = g.p;
  g.dying = false;
  const fromMoon = g.dim !== 'earth';
  if (fromMoon) setDim('earth');
  Object.assign(p, newPlayer(g.spawn.x, 100, g.spawn.z), { yaw: p.yaw });
  p.fresh = true; g.loading = true;
  closeScreen();
  showLoading();
  g.hudDirty = true;
}

// ===================================================================== breaking, placing, using
function lookDir() { const p = G.p; return [-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)]; }
function eye() { const p = G.p; return [p.x, p.y + (p.sneak ? 1.32 : 1.62), p.z]; }
function target(dirOverride) {
  const [ex, ey, ez] = eye(), [dx, dy, dz] = dirOverride || lookDir();
  const reach = G.mode === 'creative' ? 6 : 4.6;
  const hit = raycast(ex, ey, ez, dx, dy, dz, reach, false);
  const mob = mobRay(ex, ey, ez, dx, dy, dz, Math.min(reach, hit ? hit.t : reach));
  return { hit, mob };
}
function canHarvest(b, st) {
  if (b.tool !== 'pickaxe' || b.tier < 0) return true;
  const it = st && ITEMS[st.k], t = it && it.tool;
  return !!(t && (t.type === 'pickaxe' || t.type === 'paxel') && t.tier >= b.tier);
}
function breakTime(b, st) {
  if (b.hard < 0) return Infinity;
  if (b.hard === 0) return 0.05;
  const it = st && ITEMS[st.k], t = it && it.tool;
  let speed = 1;
  if (t && (t.type === b.tool || (t.type === 'paxel' && ['pickaxe', 'axe', 'shovel'].includes(b.tool)) || (t.type === 'sword' && b.cut))) speed = t.speed;
  if (G.ab && G.ab.legs) speed *= 1.4;
  let time = b.hard * (canHarvest(b, st) ? 1.5 : 5) / speed;
  if (G.p.inWater && !(G.ab && G.ab.helmet)) time *= 2;
  return Math.max(0.05, time);
}
function blockDrops(b, st, x, y, z) {
  if (!canHarvest(b, st)) return;
  let d = b.drop;
  if (b.key === 'leaves' && Math.random() < 0.06) dropItem(mkStack('apple'), x + 0.5, y + 0.5, z + 0.5);
  if (b.key === 'radiant_leaves' && Math.random() < 0.07) dropItem(mkStack('cc:radioactive_apple'), x + 0.5, y + 0.5, z + 0.5);
  if (b.key === 'leaves' || b.key === 'spruce_leaves' || b.key === 'radiant_leaves') { if (Math.random() < 0.05) dropItem(mkStack('stick', 1 + (Math.random() * 2 | 0)), x + 0.5, y + 0.5, z + 0.5); return; }
  if (d === null) return;
  let key = b.item, n = 1;
  if (typeof d === 'string') key = d;
  else if (Array.isArray(d)) { key = d[0]; n = d[1] + Math.floor(Math.random() * (d[2] - d[1] + 1)); }
  if (key.startsWith('cc:') && !ITEMS[key]) key = b.item;
  if (!ITEMS[key]) return;
  dropItem(mkStack(key, n), x + 0.5, y + 0.4, z + 0.5);
  const xp = { coal: 1, diamond: 5, emerald: 5, redstone: 2, lapis_lazuli: 3, 'cc:luminite': 2, 'cc:stardust': 2, 'cc:moonstone': 4, 'cc:star_core': 6, 'cc:reactor_matrix': 6, 'cc:amber': 2, 'cc:plate_nugget': 3, 'cc:titanium_shard': 2, 'cc:star_quartz_shard': 3 }[key];
  if (xp) addXp(xp);
}
function breakBlock(x, y, z, byPlayer = true) {
  const g = G, w = g.world, id = w.get(x, y, z), b = BLOCKS[id];
  if (!id || b.shape === 5) return false;
  const st = held();
  if (byPlayer && g.mode !== 'creative') { blockDrops(b, st, x, y, z); g.p.exh += 0.005; if (st && ITEMS[st.k] && ITEMS[st.k].tool) wear(); }
  // what was inside a chest falls out
  const tk = `${x},${y},${z}`, tile = w.tiles[tk];
  if (tile) { for (const s of [...(tile.slots || []), tile.in, tile.fuel, tile.out]) if (s) dropItem(s, x + 0.5, y + 0.5, z + 0.5); delete w.tiles[tk]; }
  w.set(x, y, z, 0);
  // plants on top fall too
  const up = w.get(x, y + 1, z);
  if (SHAPE[up] === 1 || SHAPE[up] === 3 || up === BI.cactus) breakBlock(x, y + 1, z, byPlayer);
  snd(b.snd);
  particles(x + 0.5, y + 0.5, z + 0.5, b.side, 10);
  g.stats.mined++;
  remeshNow(x, z);
  return true;
}
function remeshNow(x, z) {
  // the player's changes are drawn in the same frame (the chunks around the change; the rest by the stream)
  const g = G;
  if (x == null) { const p = g.p; x = p.x; z = p.z; }
  const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const ch = g.world.ch(cx + dx, cz + dz); if (ch && ch.dirty && ch.meshed) remesh(ch); }
}
function placeBlock(hit, st) {
  const g = G, w = g.world, p = g.p;
  const it = ITEMS[st.k];
  let bid = ITEM_BLOCK[st.k];
  if (bid == null) return false;
  let tx = hit.x, ty = hit.y, tz = hit.z;
  const cur = BLOCKS[hit.id];
  const replaceable = id => id === 0 || FLUID[id] || ((SHAPE[id] === 1) && BLOCKS[id].hard === 0 && !BLOCKS[id].light);
  if (!replaceable(hit.id)) { const d = DIRS[hit.face] || [0, 1, 0]; tx += d[0]; ty += d[1]; tz += d[2]; }
  if (ty < 1 || ty >= CH) return false;
  if (!replaceable(w.get(tx, ty, tz))) return false;
  const nb = BLOCKS[bid];
  if (nb.solid) {
    const inBox = e => tx + 1 > e.x - e.w && tx < e.x + e.w && tz + 1 > e.z - e.w && tz < e.z + e.w && ty + 1 > e.y && ty < e.y + e.h;
    if (inBox(p)) return false;
    for (const m of g.mobs) if (!m.dead && inBox(m)) return false;
  }
  if (nb.shape === 1 && !SOLID[w.get(tx, ty - 1, tz)]) return false;
  if (nb.shape === 3 && !DIRS.some(d => SOLID[w.get(tx + d[0], ty + d[1], tz + d[2])])) return false;
  const [lx, , lz] = lookDir();
  const rot = nb.front != null ? (Math.abs(lx) > Math.abs(lz) ? (lx > 0 ? 1 : 0) : (lz > 0 ? 5 : 4)) : undefined;
  w.set(tx, ty, tz, bid, rot);
  if (nb.key === 'chest' || nb.key === 'bunker_chest') w.tiles[`${tx},${ty},${tz}`] = { slots: new Array(27).fill(null), placed: 1 };
  snd(nb.snd);
  if (st.k.endsWith('_bucket') && FLUID[bid]) { if (g.mode !== 'creative') { st.k = 'bucket'; } }
  else useUp();
  g.p.swing = 1;
  remeshNow(tx, tz);
  return true;
}
let breakState = null;
function interactTick(dt) {
  const g = G, p = g.p;
  if (g.useCd > 0) g.useCd -= dt;
  if (g.atkCd > 0) g.atkCd -= dt;
  const t = target(g.touchDir);
  g.aim = t;
  const st = held();
  if (g.mouseL) {
    if (t.mob && (!t.hit || t.mob.t <= t.hit.t)) { if (g.atkCd <= 0 && g.mouseLPress) attack(t.mob.m); breakState = null; }
    else if (t.hit) {
      const b = BLOCKS[t.hit.id];
      if (g.mode === 'creative') {
        if (g.mouseLPress || (g.breakCd || 0) <= 0) { breakBlock(t.hit.x, t.hit.y, t.hit.z); g.breakCd = 0.22; area(t.hit); }
      } else {
        if (!breakState || breakState.x !== t.hit.x || breakState.y !== t.hit.y || breakState.z !== t.hit.z) breakState = { x: t.hit.x, y: t.hit.y, z: t.hit.z, t: 0, need: breakTime(b, st) };
        breakState.t += dt;
        p.swing = Math.max(p.swing, 0.6);
        if ((g.frame & 15) === 0) snd(b.snd, 0.5);
        if (breakState.t >= breakState.need) { breakBlock(t.hit.x, t.hit.y, t.hit.z); area(t.hit); breakState = null; }
      }
    } else breakState = null;
    if (g.mouseLPress && !t.hit && !t.mob) p.swing = 1;
    g.mouseLPress = false;
  } else breakState = null;
  if (g.breakCd > 0) g.breakCd -= dt;
  if (g.mouseR && g.useCd <= 0) { use(t); g.useCd = g.mouseRPress ? 0.25 : 0.22; g.mouseRPress = false; }
  g.breakStage = breakState && breakState.need < Infinity ? Math.min(9, Math.floor(breakState.t / breakState.need * 10)) : -1;
  g.breakAt = breakState;
}
function area(hit) {          // the plasma drill digs 3 × 3
  const st = held(), it = st && ITEMS[st.k];
  if (!it || !it.tool || !it.tool.area || G.p.sneak) return;
  const d = DIRS[hit.face] || [0, 1, 0];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (!a && !b) continue;
    const x = hit.x + (d[0] ? 0 : a), y = hit.y + (d[1] ? 0 : d[0] ? a : b), z = hit.z + (d[2] ? 0 : b);
    const id = G.world.get(x, y, z);
    if (id && BLOCKS[id].hard >= 0 && BLOCKS[id].hard < 10 && !FLUID[id]) breakBlock(x, y, z);
  }
}
function use(t) {
  const g = G, p = g.p, st = held(), it = st && ITEMS[st.k];
  // blocks that open something
  if (t.hit && !p.sneak) {
    const b = BLOCKS[t.hit.id];
    if (b.use) { openBlockUI(b.use, t.hit); return; }
  }
  if (t.mob && st && st.k === 'cc:titan_whistle') { callTitan(); return; }
  if (!st) return;
  if (it && it.food) { eat(st, it); return; }
  if (it && it.armor) { const s = it.armor.slot; const old = g.inv.armor[s]; g.inv.armor[s] = st; g.inv.slots[g.inv.sel] = old; snd('pop'); g.hudDirty = true; return; }
  if (it && it.egg) { spawnFromEgg(it.egg, t); return; }
  if (it && it.weapon) { if (weaponUse(it.weapon, st, t)) return; }
  if (st.k === 'firework_rocket') { if (p.glide) { p.boost = 1.6; useUp(); snd('whoosh'); } else { firework(); useUp(); } return; }
  if (st.k === 'bucket') {
    const [ex, ey, ez] = eye(), [dx, dy, dz] = lookDir();
    const h = raycast(ex, ey, ez, dx, dy, dz, 5, true);
    if (h && FLUID[h.id]) {
      const nk = FLUID[h.id] === 1 ? 'water_bucket' : FLUID[h.id] === 2 ? 'lava_bucket' : 'cc:radioactive_goo_bucket';
      G.world.set(h.x, h.y, h.z, 0); remeshNow(); snd('grass');
      if (g.mode === 'creative') give(nk); else { st.n--; if (st.n <= 0) g.inv.slots[g.inv.sel] = { k: nk, n: 1 }; else give(nk); }
      g.hudDirty = true;
    }
    return;
  }
  if (t.hit && ITEM_BLOCK[st.k] != null) placeBlock(t.hit, st);
}
function eat(st, it) {
  const g = G, p = g.p;
  if (p.food >= 20 && !it.regen && g.mode !== 'creative') return;
  if (g.useCd > 0) return;
  p.food = Math.min(20, p.food + it.food[0]); p.sat = Math.min(p.food, p.sat + it.food[1]);
  if (it.regen) { p.hp = Math.min(maxHp(), p.hp + it.regen); }
  if (it.speed) p.speedT = it.speed;
  if (it.radFood) p.rad = Math.min(100, p.rad + 25);
  if (it.roulette) { const r = Math.random(); if (r < 0.25) p.rad = Math.min(100, p.rad + 45); else if (r < 0.4) hurt(6, 'rad'); else if (r < 0.6) p.food = Math.min(20, p.food + 4); }
  useUp(); snd('eat'); particles(p.x, p.y + 1.5, p.z, null, 6, [200, 160, 90]);
  g.useCd = 0.8;
}
function addXp(n) {
  const p = G.p;
  p.xp += n;
  for (;;) { const need = p.lvl < 16 ? 2 * p.lvl + 7 : 5 * p.lvl - 38; if (p.xp < need) break; p.xp -= need; p.lvl++; snd('wish', 0.4); }
  snd('xp', 0.5); G.hudDirty = true;
}

// ===================================================================== particles (one buffer for all)
const PN = 900;
function particleSystem() {
  const g = G, geo = new THREE.BufferGeometry();
  const pos = new Float32Array(PN * 3).fill(-9999), col = new Float32Array(PN * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  // our own tiny shader: the size shrinks with distance but never grows past 14 px (a point at the eye would fill the screen)
  const mat = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 1 } }, vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: 'uniform float uScale; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(uScale * 0.13 / max(0.05, -mv.z), 1.0, 14.0); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }' });
  g.partMat = mat;
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3;
  g.scene.add(pts);
  const P = { pos, col, vel: new Float32Array(PN * 3), life: new Float32Array(PN), grav: new Float32Array(PN), next: 0, geo };
  g.parts = P;
}
const tileColor = {};
function avgTileColor(tile) {
  if (tileColor[tile]) return tileColor[tile];
  const c = TILECV[tile]; if (!c) return [0.5, 0.5, 0.5];
  const d = c.getContext('2d').getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
  return (tileColor[tile] = n ? [r / n / 255, gg / n / 255, b / n / 255] : [0.5, 0.5, 0.5]);
}
function particles(x, y, z, tile, n, rgb, o = {}) {
  const P = G.parts; if (!P) return;
  const base = rgb ? [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255] : tile != null ? avgTileColor(tile) : [1, 1, 1];
  for (let k = 0; k < n; k++) {
    const i = P.next; P.next = (P.next + 1) % PN;
    P.pos[i * 3] = x + (Math.random() - 0.5) * (o.spread ?? 0.6); P.pos[i * 3 + 1] = y + (Math.random() - 0.5) * (o.spread ?? 0.6); P.pos[i * 3 + 2] = z + (Math.random() - 0.5) * (o.spread ?? 0.6);
    const sp = o.speed ?? 2.5;
    P.vel[i * 3] = (Math.random() - 0.5) * sp; P.vel[i * 3 + 1] = Math.random() * sp * (o.up ?? 1); P.vel[i * 3 + 2] = (Math.random() - 0.5) * sp;
    const j = 0.8 + Math.random() * 0.3;
    P.col[i * 3] = Math.min(1, base[0] * j); P.col[i * 3 + 1] = Math.min(1, base[1] * j); P.col[i * 3 + 2] = Math.min(1, base[2] * j);
    P.life[i] = (o.life ?? 0.8) * (0.6 + Math.random() * 0.6); P.grav[i] = o.grav ?? 12;
  }
}
function updateParticles(dt) {
  const P = G.parts; if (!P) return;
  for (let i = 0; i < PN; i++) {
    if (P.life[i] <= 0) continue;
    P.life[i] -= dt;
    if (P.life[i] <= 0) { P.pos[i * 3 + 1] = -9999; continue; }
    P.vel[i * 3 + 1] -= P.grav[i] * dt;
    P.pos[i * 3] += P.vel[i * 3] * dt; P.pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt; P.pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
  }
  P.geo.attributes.position.needsUpdate = true; P.geo.attributes.color.needsUpdate = true;
}

// ===================================================================== things lying on the ground
const spriteTex = {};
function itemTexture(key) {
  if (spriteTex[key]) return spriteTex[key];
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  spriteTex[key] = t;
  const url = iconURL(key);
  if (url) { const im = new Image(); im.onload = () => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; const fw = im.width, fh = Math.min(im.height, im.width); x.drawImage(im, 0, 0, fw, fh, 0, 0, 32, 32); t.needsUpdate = true; }; im.src = url; }
  return t;
}
function dropItem(st, x, y, z, thrown, life = 300) {
  const g = G;
  if (!st || !st.n) return;
  const mat = new THREE.SpriteMaterial({ map: itemTexture(st.k), transparent: true, alphaTest: 0.3 });
  const obj = new THREE.Sprite(mat); obj.scale.set(0.32, 0.32, 0.32);
  g.scene.add(obj);
  const d = { st: { ...st }, x, y, z, vx: (Math.random() - 0.5) * 2, vy: 3, vz: (Math.random() - 0.5) * 2, w: 0.12, h: 0.25, age: 0, life, obj, pick: thrown ? 1.5 : 0.4 };
  if (thrown) { const [lx, ly, lz] = lookDir(); d.vx = lx * 6; d.vy = ly * 6 + 2; d.vz = lz * 6; }
  g.drops.push(d);
  if (g.drops.length > 220) { const o = g.drops.shift(); g.scene.remove(o.obj); o.obj.material.dispose(); }
}
function updateDrops(dt) {
  const g = G, p = g.p;
  for (let i = g.drops.length - 1; i >= 0; i--) {
    const d = g.drops[i];
    d.age += dt;
    const dx = p.x - d.x, dy = p.y + 0.9 - d.y, dz = p.z - d.z, dist = Math.hypot(dx, dy, dz);
    if (d.age > d.pick && dist < 2.6 && !g.dying) { d.vx += dx / dist * 30 * dt; d.vy += dy / dist * 30 * dt; d.vz += dz / dist * 30 * dt; }
    if (d.age > d.pick && dist < 1.1 && !g.dying) {
      const before = d.st.n;
      give(d.st.k, d.st.n, d.st.e || d.st.d || d.st.up ? { e: d.st.e, d: d.st.d, up: d.st.up } : null);
      snd('pop', 0.6);
      g.scene.remove(d.obj); d.obj.material.dispose(); g.drops.splice(i, 1); g.hudDirty = true; void before;
      continue;
    }
    if (!g.world.loaded(Math.floor(d.x), Math.floor(d.z))) continue;
    d.vy -= g.gravity * dt;
    d.vx *= Math.pow(d.ground ? 0.02 : 0.6, dt); d.vz *= Math.pow(d.ground ? 0.02 : 0.6, dt);
    moveBox(d, d.vx * dt, d.vy * dt, d.vz * dt);
    if (!boxFree(d, d.x, d.y, d.z)) d.y += 3 * dt;
    d.obj.position.set(d.x, d.y + 0.2 + Math.sin(d.age * 3) * 0.06, d.z);
    if ((g.frame + i) % 10 === 0) { const L = g.world.light(Math.floor(d.x), Math.floor(d.y + 0.3), Math.floor(d.z)); const b = Math.max((L >> 4) / 15 * g.dayK, (L & 15) / 15, 0.15); d.obj.material.color.setScalar(b); }
    if (d.age > d.life || d.y < -30) { g.scene.remove(d.obj); d.obj.material.dispose(); g.drops.splice(i, 1); }
  }
}

// ===================================================================== the mod's creatures
const MOBDEF = {
  radioactive_zombie: { hp: 20, dmg: 3, speed: 2.5, hostile: 1, drops: [['rotten_flesh', 0, 2], ['cc:atomic_shard', 0, 1, 0.2], ['cc:stardust', 0, 1, 0.3]], xp: 5 },
  radioactive_spider: { hp: 16, dmg: 2, speed: 3.5, hostile: 1, drops: [['string', 0, 2], ['cc:stardust', 0, 1, 0.3]], xp: 5 },
  radioactive_creeper: { hp: 20, dmg: 0, speed: 2.4, hostile: 1, boom: 3, drops: [['gunpowder', 0, 2], ['cc:atomic_shard', 0, 1, 0.25]], xp: 5 },
  radioactive_rat: { hp: 6, dmg: 1, speed: 4.1, hostile: 1, drops: [['cc:stardust', 0, 1, 0.3]], xp: 2 },
  irradiated_brute: { hp: 40, dmg: 7, speed: 2.1, hostile: 1, armor: 8, drops: [['rotten_flesh', 1, 2], ['cc:atomic_shard', 0, 1, 0.5], ['cc:titanium_shard', 0, 2, 0.5]], xp: 10 },
  wastes_stalker: { hp: 24, dmg: 4, speed: 3.1, hostile: 1, invisible: 1, drops: [['cc:purified_shard', 0, 1, 0.4], ['cc:stardust', 0, 2]], xp: 8 },
  meteor_thrower: { hp: 24, dmg: 3, speed: 2.3, hostile: 1, ranged: 'meteor', drops: [['cc:throwing_meteorite', 0, 1, 0.35], ['cc:meteorite', 0, 2]], xp: 8 },
  frost_skeleton: { hp: 20, dmg: 2, speed: 2.4, hostile: 1, ranged: 'arrow', drops: [['bone', 0, 2], ['cc:frost_core', 0, 1, 0.1]], xp: 5 },
  glowhorn: { hp: 20, dmg: 4, speed: 1.9, neutral: 1, drops: [['cc:radiant_mushroom', 0, 2]], xp: 3 },
  temple_guardian: { hp: 60, dmg: 6, speed: 2.4, hostile: 1, armor: 10, drops: [['cc:luminite', 1, 3], ['cc:star_quartz_shard', 1, 2]], xp: 15 },
  void_tyrant: { hp: 300, dmg: 9, speed: 2.7, hostile: 1, boss: 1, armor: 12, drops: [['cc:titan_gods_core', 1, 1], ['cc:star_core', 1, 3]], xp: 100 },
  little_titan: { hp: 60, dmg: 6, speed: 4.6, pet: 1, armor: 6 },
  titan_golem: { hp: 120, dmg: 12, speed: 4.2, pet: 1, armor: 12 },
};
const modelCache = {};
function mobModel(kind) {
  if (!modelCache[kind]) modelCache[kind] = loadModel(kind).catch(() => null);
  return modelCache[kind];
}
/** Fewer draw calls: the boxes of one body part that share a material become one mesh (they never move apart). */
function compactCreature(root) {
  const parts = [];
  root.traverse(n => { if (n.isGroup || n.type === 'Object3D') parts.push(n); });
  for (const node of parts) {
    const by = new Map();
    for (const ch of node.children) if (ch.isMesh && ch.geometry && ch.geometry.index && ch.position.lengthSq() === 0 && ch.rotation.x === 0 && ch.rotation.y === 0 && ch.rotation.z === 0 && ch.scale.x === 1) {
      if (!by.has(ch.material)) by.set(ch.material, []);
      by.get(ch.material).push(ch);
    }
    for (const [mat, list] of by) {
      if (list.length < 2) continue;
      let nv = 0, ni = 0;
      for (const m of list) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
      const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni);
      let v = 0, i = 0;
      for (const m of list) {
        const g = m.geometry, n = g.attributes.position.count;
        pos.set(g.attributes.position.array, v * 3); uv.set(g.attributes.uv.array, v * 2); nor.set(g.attributes.normal.array, v * 3);
        const ia = g.index.array; for (let k = 0; k < ia.length; k++) idx[i + k] = ia[k] + v;
        v += n; i += ia.length;
        node.remove(m); g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = list[0].renderOrder;
      node.add(mesh);
    }
  }
}
function spawnMob(kind, x, y, z, o = {}) {
  const g = G, def = MOBDEF[kind];
  if (!def) return null;
  const m = { kind, def, x, y, z, vx: 0, vy: 0, vz: 0, w: 0.3, h: 1.8, yaw: Math.random() * 6.28, hp: def.hp, max: def.hp, armor: def.armor || 0, atkCd: 0, hurtT: 0, path: null, pi: 0, repath: 0,
    stuck: 0, best: 1e9, fails: 0, t: Math.random() * 10, state: 'idle', wanderT: 0, dim: g.dim, fire: 0, ...o };
  g.mobs.push(m);
  mobModel(kind).then(async model => {
    if (!model || m.dead || !G || G !== g) return;
    try {
      const api = await buildCreature(model);
      if (m.dead || G !== g) { api.dispose(); return; }
      try { compactCreature(api.root); } catch (e) { /* the creature still works unmerged */ }
      m.api = api; m.obj = api.root; m.plan = model.poses || 'humanoid';
      const h = Math.min(3.6, Math.max(0.5, api.height())), box = new THREE.Box3().setFromObject(api.root);
      m.h = h * 0.95; m.w = Math.min(0.42, Math.max(0.25, Math.min(box.max.x - box.min.x, box.max.z - box.min.z) / 2 * 0.8));
      if (kind === 'radioactive_spider') m.h = Math.min(m.h, 0.95);
      m.mats = []; api.root.traverse(o2 => { if (o2.material && !o2.material.userData.glow && !m.mats.includes(o2.material)) m.mats.push(o2.material); });
      if (def.invisible) api.root.traverse(o2 => { if (o2.material) { o2.material = o2.material.clone(); o2.material.transparent = true; o2.material.opacity = 0.08; } });
      if (def.invisible) { m.mats = []; api.root.traverse(o2 => { if (o2.material && !m.mats.includes(o2.material)) m.mats.push(o2.material); }); }
      g.scene.add(api.root);
      if (!boxFree(m, m.x, m.y, m.z)) m.y = Math.floor(m.y) + 1;
    } catch (e) { console.warn(e); }
  });
  return m;
}
function removeMob(m, quiet) {
  m.dead = true;
  if (m.obj && G) { G.scene.remove(m.obj); m.api.dispose(); }
  if (m.label && m.label.parentNode) m.label.remove();
  void quiet;
}
function mobRay(ox, oy, oz, dx, dy, dz, maxD) {
  let best = null;
  for (const m of G.mobs) {
    if (m.dead || m.dying) continue;
    // ray against the box
    const x0 = m.x - m.w - 0.1, x1 = m.x + m.w + 0.1, y0 = m.y, y1 = m.y + m.h, z0 = m.z - m.w - 0.1, z1 = m.z + m.w + 0.1;
    let tmin = 0, tmax = maxD;
    for (const [o, d, a, b] of [[ox, dx, x0, x1], [oy, dy, y0, y1], [oz, dz, z0, z1]]) {
      if (Math.abs(d) < 1e-9) { if (o < a || o > b) { tmin = 1e9; break; } continue; }
      let t1 = (a - o) / d, t2 = (b - o) / d; if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) break;
    }
    if (tmin <= tmax && tmin < maxD && (!best || tmin < best.t)) best = { m, t: tmin, hy: oy + dy * tmin };
  }
  return best;
}
function damageMob(m, dmg, from, o = {}) {
  const g = G;
  if (m.dead || m.dying) return;
  let d = dmg;
  if (m.armor > 0 && !o.pierce) d = d * (1 - Math.min(20, m.armor) / 30);
  m.hp -= d; m.hurtT = 0.35; m.seenT = 2;
  if (from) { const dx = m.x - from.x, dz = m.z - from.z, l = Math.hypot(dx, dz) || 1, kb = (o.kb ?? 1) * (m.def.boss ? 0.2 : 1); m.vx += dx / l * 7 * kb; m.vz += dz / l * 7 * kb; m.vy = Math.max(m.vy, 4.5 * kb); }
  if (o.up) m.vy = o.up;
  if (o.fire) m.fire = Math.max(m.fire, o.fire);
  if (m.def.neutral && from === g.p) { m.angry = 20; }
  if (!m.def.pet && from === g.p && !m.def.boss) m.target = 'player';
  floatText(m.x, m.y + m.h + 0.3, m.z, '-' + (Math.round(d * 10) / 10), '#ff6b6b');
  snd('mob', 0.6);
  if (m.hp <= 0) killMob(m, from);
}
function killMob(m, from) {
  const g = G;
  m.dying = 1; m.hp = 0;
  if (!m.def.pet) {
    for (const [k, a, b, ch] of m.def.drops || []) { if (ch != null && Math.random() > ch) continue; const n = a + Math.floor(Math.random() * (b - a + 1)); if (n > 0 && ITEMS[k]) dropItem(mkStack(k, n), m.x, m.y + 0.6, m.z); }
    if (from === g.p) { addXp(m.def.xp || 3); g.stats.killed++; }
  } else { msg(S('Твой титан пал. Новый — из яйца призыва.', 'Your titan fell. Hatch a new one from a spawn egg.', 'Titanın düştü.')); g.titan = null; g.titanSaved = null; }
  if (m.def.boss) { g.bossDown = Date.now(); msg(S('Тиран Бездны повержен! Он оставил Ядро богов титанов.', 'The Void Tyrant has fallen! It left the Titan Gods\' Core.', 'Boşluk Tiranı yenildi!'), 8); snd('wish'); }
  particles(m.x, m.y + m.h / 2, m.z, null, 18, [220, 220, 220], { speed: 3 });
}

// ===================================================================== A* over blocks: where a creature can stand, step up one, or drop down three
const AN = 2400;
const aPX = new Int16Array(AN), aPY = new Int16Array(AN), aPZ = new Int16Array(AN), aG = new Float32Array(AN), aF = new Float32Array(AN), aPar = new Int32Array(AN), heap = new Int32Array(AN * 9);
function standable(x, y, z, hh) {
  const w = G.world;
  if (y < 1 || y >= CH - 2) return false;
  const below = w.get(x, y - 1, z);
  if (!SOLID[below] && FLUID[below] !== 1) return false;
  if (below === BI.cactus || FLUID[below] === 2 || FLUID[below] === 3) return false;
  for (let k = 0; k < hh; k++) { const id = w.get(x, y + k, z); if (SOLID[id] || FLUID[id] === 2 || FLUID[id] === 3) return false; }
  return true;
}
function passable(x, y, z, hh) { const w = G.world; for (let k = 0; k < hh; k++) { const id = w.get(x, y + k, z); if (SOLID[id] || FLUID[id] === 2 || FLUID[id] === 3) return false; } return true; }
function astar(m, gx, gy, gz, maxNodes = 1400, near = 1) {
  const sx = Math.floor(m.x), sy = Math.floor(m.y + 0.05), sz = Math.floor(m.z), hh = Math.max(1, Math.ceil(m.h - 0.05));
  const map = new Map();
  let n = 0, hn = 0;
  const hfun = (x, y, z) => Math.hypot(x - gx, (y - gy) * 1.2, z - gz);
  const push = i => { let k = hn++; heap[k] = i; while (k > 0) { const p = (k - 1) >> 1; if (aF[heap[p]] <= aF[heap[k]]) break; const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } };
  const pop = () => { const top = heap[0]; heap[0] = heap[--hn]; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let s = k; if (l < hn && aF[heap[l]] < aF[heap[s]]) s = l; if (r < hn && aF[heap[r]] < aF[heap[s]]) s = r; if (s === k) break; const t = heap[s]; heap[s] = heap[k]; heap[k] = t; k = s; } return top; };
  const key = (x, y, z) => ((x - sx + 128) * 256 + (z - sz + 128)) * 256 + y;
  const add = (x, y, z, gcost, par) => {
    const k = key(x, y, z), old = map.get(k);
    if (old != null) { if (aG[old] <= gcost) return; aG[old] = gcost; aF[old] = gcost + hfun(x, y, z); aPar[old] = par; if (hn < heap.length - 1) push(old); return; }
    if (n >= AN || n >= maxNodes) return;
    aPX[n] = x; aPY[n] = y; aPZ[n] = z; aG[n] = gcost; aF[n] = gcost + hfun(x, y, z); aPar[n] = par;
    map.set(k, n); if (hn < heap.length - 1) push(n); n++;
  };
  add(sx, sy, sz, 0, -1);
  let best = 0, bestH = hfun(sx, sy, sz), found = -1;
  const closed = new Set();
  while (hn > 0) {
    const i = pop();
    const ck = key(aPX[i], aPY[i], aPZ[i]);
    if (closed.has(ck)) continue;
    closed.add(ck);
    const x = aPX[i], y = aPY[i], z = aPZ[i];
    const hh2 = hfun(x, y, z);
    if (hh2 < bestH) { bestH = hh2; best = i; }
    if (Math.abs(x - gx) <= near && Math.abs(z - gz) <= near && Math.abs(y - gy) <= 1) { found = i; break; }
    if (n >= maxNodes) continue;
    for (let d = 0; d < 8; d++) {
      const dx = [1, -1, 0, 0, 1, 1, -1, -1][d], dz = [0, 0, 1, -1, 1, -1, 1, -1][d];
      const nx = x + dx, nz = z + dz, diag = d >= 4;
      if (diag && (!passable(x + dx, y, z, hh) || !passable(x, y, z + dz, hh))) continue;
      const c = aG[i] + (diag ? 1.414 : 1);
      if (standable(nx, y, nz, hh)) { add(nx, y, nz, c, i); continue; }
      if (!diag && standable(nx, y + 1, nz, hh) && passable(x, y + hh, z, 1)) { add(nx, y + 1, nz, c + 1, i); continue; }
      if (passable(nx, y, nz, hh)) for (let dd = 1; dd <= 3; dd++) { if (standable(nx, y - dd, nz, hh)) { add(nx, y - dd, nz, c + dd * 0.4, i); break; } if (!passable(nx, y - dd, nz, 1)) break; }
    }
  }
  const end = found >= 0 ? found : best;
  const path = [];
  for (let i = end; i > 0 && aPar[i] >= 0; i = aPar[i]) path.push([aPX[i], aPY[i], aPZ[i]]);
  path.reverse();
  return { path, found: found >= 0 };
}

// ===================================================================== creatures thinking and moving
let pathBudget = 0;
function canSee(m, x, y, z) {
  const ox = m.x, oy = m.y + m.h * 0.85, oz = m.z, dx = x - ox, dy = y - oy, dz = z - oz, d = Math.hypot(dx, dy, dz);
  if (d < 0.5) return true;
  const h = raycast(ox, oy, oz, dx / d, dy / d, dz / d, d, false);
  return !h || !SOLID[h.id];
}
function updateMobs(dt) {
  const g = G, p = g.p;
  pathBudget = 2;
  const illu = illusionLevel();
  for (let i = g.mobs.length - 1; i >= 0; i--) {
    const m = g.mobs[i];
    if (m.dead) { g.mobs.splice(i, 1); continue; }
    m.t += dt;
    if (m.dying) { m.dying += dt; if (m.obj) { m.obj.rotation.z = Math.min(Math.PI / 2, m.dying * 4); m.obj.position.y = m.y + 0.1; } if (m.dying > 1.1) { removeMob(m); g.mobs.splice(i, 1); } continue; }
    const dist = Math.hypot(m.x - p.x, m.z - p.z);
    if (!m.def.pet && !m.def.boss && dist > 80) { removeMob(m); g.mobs.splice(i, 1); continue; }
    if (!g.world.loaded(Math.floor(m.x), Math.floor(m.z)) || !g.world.loaded(Math.floor(m.x) + 2, Math.floor(m.z)) || !g.world.loaded(Math.floor(m.x) - 2, Math.floor(m.z))) { if (m.def.pet && dist > 40) teleportNear(m); continue; }
    mobThink(m, dt, dist, illu);
    mobMove(m, dt);
    // fire, goo
    if (m.fire > 0) { m.fire -= dt; m.fireT = (m.fireT || 0) + dt; if (m.fireT > 1) { m.fireT = 0; damageMob(m, 1, null); } if ((g.frame & 3) === 0) particles(m.x, m.y + m.h * 0.6, m.z, null, 1, [255, 150, 40], { speed: 0.6, grav: -2, life: 0.5 }); }
    if (m.rad > 0) { m.rad -= dt; m.radT = (m.radT || 0) + dt; if (m.radT > 1) { m.radT = 0; damageMob(m, 1, null, { kb: 0 }); } }
    if (m.y < -10) { removeMob(m); g.mobs.splice(i, 1); continue; }
    drawMob(m, dt);
  }
  // creatures push each other apart a little
  for (let i = 0; i < g.mobs.length; i++) for (let j = i + 1; j < g.mobs.length; j++) {
    const a = g.mobs[i], b = g.mobs[j]; if (a.dying || b.dying) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = a.w + b.w;
    if (d < min && d > 0.001 && Math.abs(a.y - b.y) < 1.5) { const f = (min - d) * 2 * dt * 5; a.vx -= dx / d * f; a.vz -= dz / d * f; b.vx += dx / d * f; b.vz += dz / d * f; }
  }
}
function illusionLevel() {
  const st = held();
  if (!st || !st.e) return 0;
  const e = st.e.find(x => x.id === 'illusification');
  return e ? e.l : 0;
}
function mobThink(m, dt, dist, illu) {
  const g = G, p = g.p, def = m.def;
  m.atkCd -= dt; m.repath -= dt; m.hurtT = Math.max(0, m.hurtT - dt);
  if (m.angry > 0) m.angry -= dt;
  let goal = null, chase = null;
  if (def.pet) {
    // a titan friend: fights what threatens you, otherwise stays near
    let foe = m.foe && !m.foe.dead && !m.foe.dying && Math.hypot(m.foe.x - p.x, m.foe.z - p.z) < 20 ? m.foe : null;
    if (!foe && (g.frame + (m.t * 7 | 0)) % 20 === 0) {
      let bd = 14;
      for (const o of g.mobs) if (!o.dead && !o.dying && (o.def.hostile || o.angry > 0) && !o.def.pet) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; foe = o; } }
    }
    m.foe = foe;
    if (foe) { goal = foe; chase = foe; }
    else if (dist > 5) goal = { x: p.x, y: p.y, z: p.z };
    if (dist > 36) teleportNear(m);
    if (m.hp < m.max) m.hp = Math.min(m.max, m.hp + dt * 0.5);
  } else if (def.hostile || m.angry > 0) {
    const creative = g.mode === 'creative';
    if (m.target === 'player' && (creative || g.dying || dist > 40)) m.target = null;
    if (!m.target && !creative && !g.dying && dist < (def.boss ? 30 : 20) && (g.frame + (m.t * 13 | 0)) % 10 === 0 && canSee(m, p.x, p.y + 1.5, p.z)) m.target = 'player';
    // a titan nearby draws them
    if (!m.target && g.titan && !g.titan.dying && Math.hypot(g.titan.x - m.x, g.titan.z - m.z) < 10) m.target = 'titan';
    // Illusification: the creature loses you (10 % × level every 2 s) and runs to a copy
    if (m.target === 'player' && illu) { m.illuT = (m.illuT || 0) + dt; if (m.illuT > 2) { m.illuT = 0; if (Math.random() < 0.1 * illu) { m.target = null; m.lost = 3 + illu; const c = g.illus && g.illus[(Math.random() * g.illus.length) | 0]; if (c) m.decoy = { x: c.x, y: p.y, z: c.z }; floatText(m.x, m.y + m.h + 0.4, m.z, '?', '#9ad1ff'); } } }
    if (m.lost > 0) { m.lost -= dt; if (m.target === 'player') m.target = null; }
    if (m.target === 'player') { goal = p; chase = p; }
    else if (m.target === 'titan' && g.titan && !g.titan.dying) { goal = g.titan; chase = g.titan; }
    else if (m.decoy && m.lost > 0) goal = m.decoy;
  }
  if (!goal) {
    m.wanderT -= dt;
    if (m.wanderT <= 0 || !m.wander) {
      m.wanderT = 4 + Math.random() * 6;
      if (Math.random() < 0.6) {
        // pets stroll near you, the others anywhere around
        const a = Math.random() * 6.28, r = def.pet ? 1.5 + Math.random() * 2.5 : 4 + Math.random() * 8, cx = def.pet ? p.x : m.x, cz = def.pet ? p.z : m.z;
        m.wander = { x: cx + Math.cos(a) * r, y: def.pet ? p.y : m.y, z: cz + Math.sin(a) * r }; m.path = null; m.repath = 0;
      } else m.wander = null;
    }
    goal = m.wander;
  }
  // a new kind of goal (a stroll became a chase): think again at once
  const kind = !goal ? 0 : goal === m.wander ? 1 : goal === p ? 2 : goal === m.decoy ? 3 : 4;
  if (kind !== m.goalKind) { m.goalKind = kind; m.repath = 0; m.path = null; }
  m.goal = goal;
  // ranged: keep a distance and shoot
  if (chase && def.ranged) {
    const d = Math.hypot(chase.x - m.x, chase.z - m.z);
    if (d < 6) { const a = Math.atan2(m.x - chase.x, m.z - chase.z); goal = { x: m.x + Math.sin(a) * 4, y: m.y, z: m.z + Math.cos(a) * 4 }; m.goal = goal; }
    else if (d < 15) { m.goal = null; m.path = null; m.face = chase; }
    if (d < 16 && m.atkCd <= 0 && canSee(m, chase.x, (chase.y || 0) + 1.2, chase.z)) { m.atkCd = def.ranged === 'meteor' ? 3.2 : 2.2; shootAt(m, chase, def.ranged); m.anim = 'attack'; m.animT = 0.4; }
  }
  // melee and the creeper's fuse
  if (chase && !def.ranged) {
    const d = Math.hypot(chase.x - m.x, chase.z - m.z), dy = (chase.y || 0) - m.y;
    const reach = m.w + (chase.w || 0.3) + 0.9;
    if (def.boom) {
      if (d < 2.6 && Math.abs(dy) < 2.5) { m.fuse = (m.fuse || 0) + dt; if (m.fuse > 1.5) { explode(m.x, m.y + 0.8, m.z, def.boom, m); m.hp = 0; m.dying = 1; removeMob(m); return; } }
      else m.fuse = Math.max(0, (m.fuse || 0) - dt);
    } else if (d < reach && dy > -2.2 && dy < m.h && m.atkCd <= 0) {
      m.atkCd = def.boss ? 1.4 : 1.0; m.anim = 'attack'; m.animT = 0.45; m.seenT = 1.5;
      if (chase === p) { hurt(def.dmg * (g.dim === 'moon' && def.boss ? 1 : 1), 'mob', m); if (m.kind === 'radioactive_zombie' || m.kind === 'radioactive_rat') p.rad = Math.min(100, p.rad + 6); }
      else damageMob(chase, def.dmg, m);
    }
    if (def.boss && m.atkCd <= 0.2 && (m.slamCd = (m.slamCd || 6) - dt) <= 0) { m.slamCd = 7; tyrantSlam(m); }
  }
  // the path
  if (m.goal) {
    const gx = Math.floor(m.goal.x), gy = Math.floor((m.goal.y ?? m.y) + 0.05), gz = Math.floor(m.goal.z);
    const moved = !m.pg || Math.abs(m.pg[0] - gx) + Math.abs(m.pg[2] - gz) > (chase ? 1 : 0) || Math.abs(m.pg[1] - gy) > 1;
    if ((m.repath <= 0 || (moved && m.repath < 0.6) || !m.path) && pathBudget > 0) {
      pathBudget--;
      const r = astar(m, gx, gy, gz, chase ? 1400 : 500, chase ? 1 : 0);
      m.path = r.path; m.pi = 0; m.pg = [gx, gy, gz]; m.repath = chase ? 0.8 + Math.random() * 0.4 : 3;
      m.best = 1e9; m.stuck = 0;
      if (!r.found && !chase) m.wanderT = Math.min(m.wanderT, 0.5);
      if (!r.path.length && chase) m.fails++;
    }
  }
}
function mobMove(m, dt) {
  const g = G, def = m.def;
  let tx = 0, tz = 0, want = false, jump = false;
  const sp = def.speed * (m.def.pet ? (Math.hypot(G.p.x - m.x, G.p.z - m.z) > 10 ? 1.3 : 1) : 1) * (m.goal === m.wander ? 0.55 : 1);
  if (m.path && m.pi < m.path.length) {
    const [wx, wy, wz] = m.path[m.pi];
    const dx = wx + 0.5 - m.x, dz = wz + 0.5 - m.z, d = Math.hypot(dx, dz);
    if (d < 0.35 && Math.abs(wy - m.y) < 1.1) { m.pi++; m.best = 1e9; m.stuck = 0; }
    else {
      tx = dx / (d || 1); tz = dz / (d || 1); want = true;
      if (wy > m.y + 0.4 && m.ground && (d < 1.4 || m.hitH)) jump = true;
      // stuck? no progress for a while: jump, then think again, then give up this way
      if (d < m.best - 0.05) { m.best = d; m.stuck = 0; } else m.stuck += dt;
      if (m.stuck > 0.7 && m.ground) jump = true;
      if (m.stuck > 1.5) { m.repath = 0; m.path = null; m.stuck = 0; m.fails++; if (m.fails > 3) { m.wander = null; m.wanderT = 0; m.fails = 0; if (!def.pet) { m.target = null; m.lost = 2; } } }
    }
  } else if (m.goal && m.goal !== m.wander) {
    const dx = m.goal.x - m.x, dz = m.goal.z - m.z, d = Math.hypot(dx, dz);
    if (d > m.w + 0.6 && d < 3) { tx = dx / d; tz = dz / d; want = true; }
  }
  if (m.face) { m.yaw = Math.atan2(m.face.x - m.x, m.face.z - m.z); m.face = null; }
  else if (want) { const ty = Math.atan2(tx, tz); let dy = ty - m.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; m.yaw += dy * Math.min(1, dt * 10); }
  const inW = fluidAt(m.x, m.y + 0.4, m.z);
  const acc = m.ground ? 10 : 2.5;
  m.vx += ((want ? tx * sp : 0) - m.vx) * Math.min(1, dt * acc); m.vz += ((want ? tz * sp : 0) - m.vz) * Math.min(1, dt * acc);
  if (inW) { m.vy -= g.gravity * 0.3 * dt; m.vy *= Math.pow(0.2, dt); if (fluidAt(m.x, m.y + m.h * 0.7, m.z)) m.vy += 14 * dt; }
  else m.vy -= g.gravity * dt;
  if (jump && m.ground) m.vy = JUMP * (g.dim === 'moon' ? 0.6 : 1);
  const wasG = m.ground, vyb = m.vy;
  if (!boxFree(m, m.x, m.y, m.z)) { m.y = Math.floor(m.y) + 1.001; m.vy = 0; }      // never stay inside a block
  moveBox(m, m.vx * dt, m.vy * dt, m.vz * dt);
  if (!wasG && m.ground && vyb < -16 && !m.def.boss) damageMob(m, Math.floor(vyb * vyb / (2 * GRAV) - 3), null, { kb: 0 });
  m.walkA = (m.walkA || 0) + Math.hypot(m.vx, m.vz) * dt;
}
function drawMob(m, dt) {
  const g = G;
  if (!m.obj) return;
  const far = Math.hypot(m.x - g.p.x, m.z - g.p.z) > g.rd * 16 - 4;
  m.obj.visible = !far;
  if (far) return;
  m.obj.position.set(m.x, m.y, m.z);
  m.obj.rotation.y = m.yaw;
  const sp = Math.hypot(m.vx, m.vz);
  m.animT = Math.max(0, (m.animT || 0) - dt);
  const api = m.api;
  api.rest();
  const P = (POSES[m.plan] || POSES.humanoid);
  if (m.kind === 'radioactive_zombie' && P.zombie) api.pose(P.zombie);
  if (m.animT > 0 && m.anim === 'attack') api.pose(move('attack', m.plan, 0.45 - m.animT));
  else if (sp > 0.3) api.pose(move(sp > 3 ? 'run' : 'walk', m.plan, m.walkA * 0.55));
  else api.pose(move('idle', m.plan, m.t));
  if (m.fuse > 0) { const s = 1 + Math.sin(m.fuse * 20) * 0.05 + m.fuse * 0.06; m.obj.scale.set(s, s, s); } else m.obj.scale.set(1, 1, 1);
  if ((g.frame + (m.t * 10 | 0)) % 8 === 0 || m.hurtT > 0) {
    const L = g.world.light(Math.floor(m.x), Math.floor(m.y + m.h * 0.6), Math.floor(m.z));
    const b = Math.max((L >> 4) / 15 * g.dayK, (L & 15) / 15 * 0.95, 0.12);
    const lum = g.lumR && !m.def.pet && Math.hypot(m.x - g.p.x, m.z - g.p.z) < g.lumR;
    for (const mat of m.mats || []) { if (m.hurtT > 0) mat.color.setRGB(1, 0.35, 0.35); else mat.color.setScalar(Math.min(1, b * 1.1)); if (mat.emissive) mat.emissive.setRGB(lum ? 0.45 : 0, lum ? 0.42 : 0, lum ? 0.15 : 0); }
    if (m.def.invisible) { const vis = m.seenT > 0 || m.hurtT > 0 || m.animT > 0; for (const mat of m.mats || []) mat.opacity = vis ? 0.9 : 0.06 + Math.random() * 0.05; }
  }
  if (m.seenT > 0) m.seenT -= dt;
  if (m.def.invisible && (g.frame & 7) === 0) particles(m.x, m.y + Math.random() * m.h, m.z, null, 1, [120, 120, 130], { speed: 0.3, grav: -0.5, life: 0.7 });
}
function teleportNear(m) {
  const p = G.p;
  for (let k = 0; k < 12; k++) {
    const a = Math.random() * 6.28, x = Math.floor(p.x + Math.cos(a) * 3), z = Math.floor(p.z + Math.sin(a) * 3);
    for (let y = Math.floor(p.y) + 3; y > Math.floor(p.y) - 4; y--) if (standable(x, y, z, Math.ceil(m.h))) { m.x = x + 0.5; m.y = y; m.z = z + 0.5; m.vx = m.vy = m.vz = 0; m.path = null; particles(m.x, m.y + 1, m.z, null, 14, [200, 160, 255]); return; }
  }
}
// creatures appear in the dark, and in the radiant wastes at any hour
function spawnTick(dt) {
  const g = G, p = g.p;
  g.spawnT = (g.spawnT || 0) - dt;
  if (g.spawnT > 0) return;
  g.spawnT = 1.2;
  if (g.settings.peaceful) return;
  if (g.dim === 'moon') { tyrantTick(); return; }
  let hostile = 0; for (const m of g.mobs) if (!m.dead && !m.def.pet) hostile++;
  if (hostile >= 12) return;
  const a = Math.random() * 6.28, r = 22 + Math.random() * 22;
  const x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
  if (!g.world.loaded(x, z)) return;
  const ch = g.world.ch(x >> 4, z >> 4), bio = ch.biomes ? ch.biomes[(z & 15) * 16 + (x & 15)] : 0;
  // a standing place: the surface or a cave floor
  const top = g.world.height(x, z);
  let y = Math.random() < 0.55 ? top + 1 : 4 + Math.floor(Math.random() * Math.max(1, top - 8));
  let found = false;
  for (let k = 0; k < 12; k++, y--) if (standable(x, y, z, 2)) { found = true; break; }
  if (!found) return;
  const L = g.world.light(x, y, z), lit = Math.max((L >> 4) * g.dayK, L & 15);
  const wastes = bio === BIO.wastes, snowy = bio === BIO.snowy || bio === BIO.taiga;
  let kind = null;
  if (lit <= 7) kind = wastes ? ['radioactive_zombie', 'irradiated_brute', 'wastes_stalker', 'radioactive_rat', 'radioactive_creeper'][Math.random() * 5 | 0]
    : snowy ? ['frost_skeleton', 'radioactive_zombie', 'radioactive_spider'][Math.random() * 3 | 0]
    : ['radioactive_zombie', 'radioactive_zombie', 'radioactive_spider', 'radioactive_creeper', 'meteor_thrower'][Math.random() * 5 | 0];
  else if (wastes && Math.random() < 0.35) kind = ['radioactive_rat', 'glowhorn', 'glowhorn', 'wastes_stalker'][Math.random() * 4 | 0];
  if (!kind) return;
  spawnMob(kind, x + 0.5, y, z + 0.5);
}
function spawnFromEgg(kind, t) {
  const g = G;
  const h = t.hit; if (!h) return;
  const d = DIRS[h.face] || [0, 1, 0];
  const x = h.x + d[0] + 0.5, y = h.y + d[1], z = h.z + d[2] + 0.5;
  if (MOBDEF[kind].pet) { if (g.titan && !g.titan.dead) { removeMob(g.titan); } g.titan = spawnMob(kind, x, y, z); g.titan.isTitan = true; g.titanSaved = { kind, hp: g.titan.hp }; msg(S('Твой титан с тобой! Он идёт следом и защищает тебя. Свисток титана зовёт его.', 'Your titan is with you! It follows and protects you. The titan whistle calls it.', 'Titanın seninle!'), 6); }
  else spawnMob(kind, x, y, z);
  useUp(); snd('pop');
}
function spawnTitan(kind, hp) {
  const g = G, p = g.p;
  g.titan = spawnMob(kind, p.x + 1.5, p.y + 0.5, p.z + 1.5, { hp: hp || MOBDEF[kind].hp });
  g.titan.isTitan = true;
}
function callTitan() {
  const g = G;
  if (g.titan && !g.titan.dead && !g.titan.dying) { teleportNear(g.titan); snd('wish', 0.5); msg(S('Титан, ко мне!', 'Titan, to me!', 'Titan, bana!')); }
  else msg(S('У тебя нет титана. Его даёт яйцо призыва маленького титана.', 'You have no titan. A little titan spawn egg gives one.', 'Titanın yok.'));
}

// ===================================================================== things that fly: the meteor hammer, the moon boomerang, meteorites, stars, arrows
function projectile(o) { const g = G; const obj = new THREE.Sprite(new THREE.SpriteMaterial({ map: itemTexture(o.icon), transparent: true, alphaTest: 0.2 })); obj.scale.setScalar(o.size || 0.6); g.scene.add(obj); const pr = { ...o, obj, age: 0, hit: new Set() }; g.fx.push(pr); return pr; }
function weaponUse(kind, st, t) {
  const g = G, p = g.p, [ex, ey, ez] = eye(), [lx, ly, lz] = lookDir();
  if (kind === 'hammer' || kind === 'boomerang') {
    if (st.away) return true;
    st.away = true; g.hudDirty = true;
    projectile({ kind, icon: st.k, x: ex + lx * 0.6, y: ey - 0.2 + ly * 0.6, z: ez + lz * 0.6, vx: lx * 24, vy: ly * 24, vz: lz * 24, out: kind === 'hammer' ? 0.62 : 0.7, dmg: ITEMS[st.k].dmg, st, size: 0.8, spin: 1 });
    snd('whoosh'); p.swing = 1; g.useCd = 0.3; return true;
  }
  if (kind === 'meteor' || kind === 'star') {
    projectile({ kind, icon: st.k, x: ex + lx * 0.5, y: ey + ly * 0.5, z: ez + lz * 0.5, vx: lx * (kind === 'star' ? 30 : 22), vy: ly * (kind === 'star' ? 30 : 22) + 1.5, vz: lz * (kind === 'star' ? 30 : 22), grav: kind === 'star' ? 4 : 14, dmg: kind === 'star' ? 5 : 6, size: kind === 'star' ? 0.4 : 0.55 });
    useUp(); snd('shoot'); p.swing = 1; g.useCd = 0.35; return true;
  }
  if (kind === 'slam') {
    if ((g.slamCd || 0) > 0) { msg(S('Молот отдыхает…', 'The hammer is resting…', 'Çekiç dinleniyor…')); return true; }
    g.slamCd = 5; p.swing = 1;
    for (const m of g.mobs) { if (m.dead || m.dying || m.def.pet) continue; const d = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z); if (d < 6) damageMob(m, Math.max(2, 8 * (1 - d / 6)), p, { up: 11, kb: 1.4 }); }
    for (let k = 0; k < 40; k++) { const a = k / 40 * 6.28; particles(p.x + Math.cos(a) * 2.5, p.y + 0.2, p.z + Math.sin(a) * 2.5, null, 1, [190, 150, 255], { speed: 3, up: 1.5 }); }
    snd('boom', 0.6); g.shake = 0.4; wear(g.inv.sel, 3); return true;
  }
  if (kind === 'hook') {
    const h = raycast(ex, ey, ez, lx, ly, lz, 40, false);
    if (!h) { snd('click'); return true; }
    g.hook = { x: h.x + 0.5, y: h.y + 0.5, z: h.z + 0.5, t: 2 }; snd('whoosh'); p.fly = false; p.glide = false; return true;
  }
  if (kind === 'whistle') { callTitan(); return true; }
  if (kind === 'recall') { msg(S('Маяк возврата: домой!', 'Recall beacon: home!', 'Eve dönüş!')); goHome(); return true; }
  return false;
}
function goHome() {
  const g = G, p = g.p;
  particles(p.x, p.y + 1, p.z, null, 30, [170, 120, 255], { speed: 3 });
  if (g.dim !== 'earth') { travel('earth', null); return; }
  p.x = g.spawn.x; p.z = g.spawn.z; p.y = CH - 2; p.fresh = true; p.vx = p.vy = p.vz = 0; g.loading = true; showLoading();
}
function shootAt(m, tgt, kind) {
  const sx = m.x, sy = m.y + m.h * 0.8, sz = m.z;
  const tx = tgt.x, ty = (tgt.y || 0) + 1.2, tz = tgt.z, d = Math.hypot(tx - sx, tz - sz), sp = kind === 'meteor' ? 14 : 22, t = d / sp, gr = kind === 'meteor' ? 14 : 6;
  projectile({ kind: kind === 'meteor' ? 'mmeteor' : 'arrow', icon: kind === 'meteor' ? 'cc:throwing_meteorite' : 'cc:titan_arrow', x: sx, y: sy, z: sz, vx: (tx - sx) / t, vy: (ty - sy) / t + gr * t / 2, vz: (tz - sz) / t, grav: gr, dmg: kind === 'meteor' ? 4 : 3, from: m, size: 0.5 });
  snd('shoot', 0.5);
}
function updateFx(dt) {
  const g = G, p = g.p;
  for (let i = g.fx.length - 1; i >= 0; i--) {
    const f = g.fx[i];
    f.age += dt;
    let done = false;
    if (f.kind === 'hammer' || f.kind === 'boomerang') {
      if (f.age > f.out || f.back) {
        f.back = true;
        const [ex, ey, ez] = eye(); const dx = ex - f.x, dy = ey - 0.3 - f.y, dz = ez - f.z, d = Math.hypot(dx, dy, dz);
        const sp = 26 + f.age * 4; f.vx = dx / d * sp; f.vy = dy / d * sp; f.vz = dz / d * sp;
        if (d < 1 || f.age > 6) { done = true; f.st.away = false; g.hudDirty = true; snd('pop'); }
      }
      const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt, nz = f.z + f.vz * dt;
      if (f.kind === 'hammer' && !f.back && isSolid(Math.floor(nx), Math.floor(ny), Math.floor(nz))) { f.back = true; particles(nx, ny, nz, null, 8, [255, 160, 60]); snd('stone'); }
      else { f.x = nx; f.y = ny; f.z = nz; }
      for (const m of g.mobs) if (!m.dead && !m.dying && !m.def.pet && !f.hit.has(m) && Math.abs(m.x - f.x) < m.w + 0.5 && f.y > m.y - 0.3 && f.y < m.y + m.h + 0.3 && Math.abs(m.z - f.z) < m.w + 0.5) {
        f.hit.add(m);
        damageMob(m, f.dmg * (g.ab && g.ab.full ? 1.5 : 1), p, f.kind === 'hammer' ? { up: 10, fire: 4 } : {});
        if (f.kind === 'hammer') { particles(f.x, f.y, f.z, null, 14, [255, 140, 40], { speed: 4 }); g.shake = 0.15; }
      }
      if (f.kind === 'boomerang') for (const d of g.drops) if (Math.abs(d.x - f.x) < 0.8 && Math.abs(d.y - f.y) < 0.8 && Math.abs(d.z - f.z) < 0.8) { d.x = f.x; d.y = f.y; d.z = f.z; d.carried = f; }
      f.obj.material.rotation = f.age * 18;
    } else {
      f.vy -= (f.grav || 0) * dt;
      const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt, nz = f.z + f.vz * dt;
      let hitBlock = isSolid(Math.floor(nx), Math.floor(ny), Math.floor(nz));
      let hitMob = null;
      if (!f.from) { for (const m of g.mobs) if (!m.dead && !m.dying && !m.def.pet && Math.abs(m.x - nx) < m.w + 0.3 && ny > m.y && ny < m.y + m.h && Math.abs(m.z - nz) < m.w + 0.3) { hitMob = m; break; } }
      else if (Math.abs(p.x - nx) < 0.6 && ny > p.y && ny < p.y + 1.9 && Math.abs(p.z - nz) < 0.6) hitMob = p;
      else if (g.titan && !g.titan.dying && Math.abs(g.titan.x - nx) < g.titan.w + 0.3 && ny > g.titan.y && ny < g.titan.y + g.titan.h && Math.abs(g.titan.z - nz) < g.titan.w + 0.3) hitMob = g.titan;
      f.x = nx; f.y = ny; f.z = nz;
      if (f.kind === 'skymeteor') { hitBlock = false; hitMob = null; particles(f.x, f.y, f.z, null, 3, [255, 170, 60], { speed: 1, grav: -1, life: 0.8, spread: 0.5 }); if (f.age >= 2.4) { done = true; meteorLand(f); } }
      if (f.kind === 'rocket') { hitBlock = false; hitMob = null; if (f.age > f.fuse) { done = true; for (const c of [[255, 80, 120], [120, 200, 255], [255, 230, 90], [190, 120, 255]]) particles(f.x, f.y, f.z, null, 18, c, { speed: 9, grav: 3, life: 1.1, spread: 0.3 }); snd('boom', 0.25); } else particles(f.x, f.y - 0.3, f.z, null, 1, [255, 220, 150], { speed: 0.4, grav: 2, life: 0.4, spread: 0.1 }); }
      if (hitBlock || hitMob || f.age > 8) {
        done = true;
        if (f.kind === 'meteor') explode(f.x, f.y, f.z, 3, p);
        else if (f.kind === 'mmeteor') explode(f.x, f.y, f.z, 1.6, f.from, true);
        else if (hitMob) { if (hitMob === p) hurt(f.dmg, 'mob', f.from); else damageMob(hitMob, f.dmg, f.from ? f.from : p); }
        if (f.kind === 'star' && hitBlock && Math.random() < 0.75) dropItem(mkStack('cc:throwing_star'), f.x - f.vx * dt, f.y - f.vy * dt, f.z - f.vz * dt);
        if (f.kind === 'arrow' && hitBlock) particles(f.x, f.y, f.z, null, 4, [200, 230, 255]);
      }
      if (f.kind === 'meteor' || f.kind === 'mmeteor') particles(f.x, f.y, f.z, null, 1, [255, 140, 40], { speed: 0.5, grav: -1, life: 0.4, spread: 0.2 });
      f.obj.material.rotation = f.age * 8;
    }
    f.obj.position.set(f.x, f.y, f.z);
    if (done) { g.scene.remove(f.obj); f.obj.material.dispose(); g.fx.splice(i, 1); }
  }
  // the gravity hook pulls you
  if (g.hook) {
    g.hook.t -= dt;
    const dx = g.hook.x - p.x, dy = g.hook.y - (p.y + 1), dz = g.hook.z - p.z, d = Math.hypot(dx, dy, dz);
    if (d < 1.5 || g.hook.t <= 0) g.hook = null; else { p.vx = dx / d * 20; p.vy = dy / d * 20; p.vz = dz / d * 20; p.fallV = 0; }
  }
  if (g.slamCd > 0) g.slamCd -= dt;
}
function explode(x, y, z, power, from, small) {
  const g = G, w = g.world, r = power * (small ? 0.7 : 1.05);
  snd('boom', small ? 0.6 : 1); g.shake = Math.max(g.shake || 0, small ? 0.25 : 0.6);
  particles(x, y, z, null, small ? 20 : 50, [255, 170, 60], { speed: 7, life: 0.7 });
  particles(x, y, z, null, small ? 10 : 30, [90, 90, 90], { speed: 3, grav: -1, life: 1.4 });
  const changes = [];
  for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
    const d = Math.hypot(dx, dy, dz); if (d > r + (Math.random() - 0.5) * 0.8) continue;
    const bx = Math.floor(x) + dx, by = Math.floor(y) + dy, bz = Math.floor(z) + dz, id = w.get(bx, by, bz), b = BLOCKS[id];
    if (!id || b.hard < 0 || b.hard >= 15 || FLUID[id] || b.shape === 4 || b.use === 'wish') continue;
    changes.push([bx, by, bz, b]);
  }
  for (const [bx, by, bz, b] of changes) { if (g.mode !== 'creative' && Math.random() < 0.3) blockDrops(b, null, bx, by, bz); w.set(bx, by, bz, 0); }
  remeshNow(x, z);
  const hitR = r * 2;
  const p = g.p, dp = Math.hypot(p.x - x, p.y + 1 - y, p.z - z);
  if (dp < hitR && from !== p) hurt(Math.ceil((1 - dp / hitR) * power * 4.5), 'boom', { x, z });
  else if (dp < hitR && from === p) { const k = (1 - dp / hitR) * 8; p.vx += (p.x - x) / (dp || 1) * k; p.vy += 5 * (1 - dp / hitR); p.vz += (p.z - z) / (dp || 1) * k; }
  for (const m of g.mobs) { if (m.dead || m.dying || m === from) continue; const d = Math.hypot(m.x - x, m.y + m.h / 2 - y, m.z - z); if (d < hitR) damageMob(m, (1 - d / hitR) * power * 5, { x, y, z }, { kb: 1.5 }); }
}
function meteorTick(dt) {
  const g = G, p = g.p;
  if (g.dim !== 'earth') return;
  const night = g.dayK < 0.45;
  g.meteorT = (g.meteorT ?? 40) - dt * (night ? 1 : 0.15);
  if (g.meteorT > 0) return;
  g.meteorT = 70 + Math.random() * 90;
  const a = Math.random() * 6.28, r = 24 + Math.random() * 30;
  const tx = Math.floor(p.x + Math.cos(a) * r), tz = Math.floor(p.z + Math.sin(a) * r);
  if (!g.world.loaded(tx, tz)) return;
  const ty = g.world.height(tx, tz) + 1;
  const from = { x: tx - 60, y: CH + 40, z: tz + 20 }, T = 2.4;
  const pr = projectile({ kind: 'skymeteor', icon: 'cc:meteorite', x: from.x, y: from.y, z: from.z, vx: (tx - from.x) / T, vy: (ty - from.y) / T, vz: (tz - from.z) / T, grav: 0, dmg: 0, size: 1.6 });
  pr.target = { x: tx, y: ty, z: tz };
  msg(S('☄ Метеорит падает неподалёку! Там будут метеоритная руда и метеориты.', '☄ A meteorite is falling nearby! It leaves meteorite ore and meteorites.', '☄ Yakına bir göktaşı düşüyor!'), 6);
  snd('whoosh');
}
function meteorLand(f) {
  const g = G, w = g.world, { x, y, z } = f.target;
  explode(x + 0.5, y, z + 0.5, 2.2, null, false);
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (dx * dx + dz * dz > 5) continue;
    const h = w.height(x + dx, z + dz);
    if (h < 2) continue;
    w.set(x + dx, h, z + dz, Math.random() < 0.3 ? BI.meteorite_ore : BI.meteorite_stone);
  }
  remeshNow(x, z);
  dropItem(mkStack('cc:meteorite', 2 + (Math.random() * 4 | 0)), x + 0.5, y + 1, z + 0.5, false, 900);
  particles(x + 0.5, y + 1, z + 0.5, null, 40, [255, 120, 40], { speed: 8, life: 1 });
}
function tyrantSlam(m) {
  const g = G, p = g.p;
  for (let k = 0; k < 50; k++) { const a = k / 50 * 6.28; particles(m.x + Math.cos(a) * 3, m.y + 0.3, m.z + Math.sin(a) * 3, null, 1, [140, 60, 220], { speed: 5, up: 1 }); }
  snd('boom', 0.8); g.shake = 0.5;
  const d = Math.hypot(p.x - m.x, p.z - m.z);
  if (d < 7) { hurt(5, 'mob', m); p.vy = 12; }
}
function tyrantTick() {
  // the Void Tyrant waits in its ring on the Moon; it comes back ten minutes after it falls
  const g = G, p = g.p, A = g.arena;
  if (!A) return;
  if (g.mobs.some(m => m.def.boss && !m.dead)) return;
  if (g.bossDown && Date.now() - g.bossDown < 600000) return;
  if (Math.hypot(p.x - A.x, p.z - A.z) < 26 && g.world.loaded(A.x, A.z)) {
    const y = g.world.height(A.x, A.z) + 1;
    const m = spawnMob('void_tyrant', A.x + 0.5, y, A.z + 0.5); m.target = 'player';
    msg(S('Тиран Бездны пробудился!', 'The Void Tyrant has awakened!', 'Boşluk Tiranı uyandı!'), 6); snd('boom');
  }
}
function attack(m) {
  const g = G, p = g.p, st = held(), it = st && ITEMS[st.k];
  let dmg = it && it.dmg ? it.dmg : 1;
  if (g.ab && g.ab.full) dmg += 6;            // Strength II
  if (!p.ground && p.vy < 0 && !p.fly) dmg *= 1.5;   // a critical hit when falling
  const o = {};
  if (it && it.weapon === 'hammer') { o.up = 9; o.fire = 4; particles(m.x, m.y + m.h / 2, m.z, null, 12, [255, 140, 40], { speed: 4 }); }
  if (it && it.weapon === 'spear') o.fire = 4;
  if (it && it.weapon === 'dagger') m.rad = 6;
  if (it && it.weapon === 'scythe') p.hp = Math.min(maxHp(), p.hp + 1);
  if (it && it.weapon === 'blade') { g.bladeN = (g.bladeT > 0 ? (g.bladeN || 0) : 0) + 1; g.bladeT = 3; if (g.bladeN >= 3) { g.bladeN = 0; for (const o2 of g.mobs) if (!o2.dead && !o2.dying && !o2.def.pet && Math.hypot(o2.x - p.x, o2.z - p.z) < 3.5) damageMob(o2, 6, p, { kb: 1.6 }); particles(p.x, p.y + 1, p.z, null, 30, [255, 240, 140], { speed: 6, up: 0.4 }); } }
  // Armor breaker (Бронелом): half the damage to health, the rest wears the armor where you hit
  const ab = st && st.e && st.e.find(e => e.id === 'armor_breaker');
  if (ab && it && it.weapon === 'spear') {
    const wearN = dmg * 2 * 12 * [1, 2, 4, 8][ab.l - 1];
    const hy = g.aim && g.aim.mob ? (g.aim.mob.hy - m.y) / m.h : 0.6;
    const part = hy > 0.8 ? S('шлем', 'helmet', 'miğfer') : hy > 0.45 ? S('нагрудник', 'chestplate', 'göğüslük') : hy > 0.2 ? S('поножи', 'leggings', 'dizlik') : S('ботинки', 'boots', 'botlar');
    if (m.armor > 0) { m.armor = Math.max(0, m.armor - wearN / 60); floatText(m.x, m.y + m.h + 0.6, m.z, `${part} −${Math.round(wearN)}`, '#9ad1ff'); }
    dmg *= 0.5;
  }
  damageMob(m, dmg, p, o);
  p.swing = 1; p.exh += 0.1; g.atkCd = 0.28;
  if (it && it.tool) wear(g.inv.sel, it.tool.type === 'sword' ? 1 : 2);
}
function firework() {
  const g = G, p = g.p;
  const x = p.x, z = p.z; let y = p.y + 2;
  projectile({ kind: 'rocket', icon: 'firework_rocket', x, y, z, vx: 0, vy: 16, vz: 0, grav: -2, dmg: 0, size: 0.4, fuse: 1.1 });
}

// ===================================================================== the cannon: a model of its own, from the mod's cannon pictures
function blockModels() {
  const objs = new Map();
  const texs = {};
  const T = n => { if (!texs[n]) { const t = new THREE.TextureLoader().load(`img/blocks/${n}.png`); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; texs[n] = t; } return texs[n]; };
  function cannon() {
    const grp = new THREE.Group();
    const steel = new THREE.MeshLambertMaterial({ map: T('cannon_steel') }), panel = new THREE.MeshLambertMaterial({ map: T('cannon_panel') }), barrel = new THREE.MeshLambertMaterial({ map: T('cannon_barrel') }),
      gold = new THREE.MeshLambertMaterial({ map: T('cannon_gold') }), glow = new THREE.MeshBasicMaterial({ map: T('cannon_glow'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1, 0.42, 1), [panel, panel, steel, steel, panel, panel]); base.position.y = 0.21; grp.add(base);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.18, 16), gold); ring.position.y = 0.5; grp.add(ring);
    const tilt = new THREE.Group(); tilt.position.y = 0.58; tilt.rotation.x = -0.5; grp.add(tilt);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.5, 14), barrel); tube.position.y = 0.72; tilt.add(tube);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.2, 14), gold); muzzle.position.y = 1.45; tilt.add(muzzle);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 14), glow); core.position.y = 1.56; tilt.add(core);
    grp.userData.tilt = tilt; grp.userData.mats = [steel, panel, barrel, gold];
    return grp;
  }
  return {
    refresh(w, ch) {
      if (w !== G.world) return;
      for (const [k, o] of objs) if (o.ch === ch) { G.scene.remove(o.obj); objs.delete(k); }
      for (let i = 0; i < CV; i++) if (SHAPE[ch.b[i]] === 4) {
        const x = ch.cx * 16 + (i & 15), y = i >> 8, z = ch.cz * 16 + ((i >> 4) & 15);
        const obj = cannon(); obj.position.set(x + 0.5, y, z + 0.5); obj.rotation.y = ((x * 7 + z * 3) % 4) * Math.PI / 2;
        G.scene.add(obj); objs.set(`${x},${y},${z}`, { obj, ch });
      }
    },
    drop(ch) { for (const [k, o] of objs) if (o.ch === ch) { G.scene.remove(o.obj); objs.delete(k); } },
    at(x, y, z) { const o = objs.get(`${x},${y},${z}`); return o && o.obj; },
    clear() { for (const o of objs.values()) G.scene.remove(o.obj); objs.clear(); },
    each(f) { for (const o of objs.values()) f(o.obj); },
  };
}

// ===================================================================== to the Moon and back
function travel(dim, cargo, from) {
  const g = G, p = g.p;
  if (g.launching) return;
  g.launching = { t: 0, dim, cargo, from };
  closeScreen();
  snd('launch'); g.shake = 1;
  p.vx = p.vz = 0; p.fly = false; p.glide = false;
  g.stats.launches++;
  if (dim === 'moon') g.back = { x: p.x, y: p.y + 1, z: p.z };
}
function launchTick(dt) {
  const g = G, p = g.p, L = g.launching;
  L.t += dt;
  p.vy = Math.min(80, 10 + L.t * 40); p.y += p.vy * dt; p.fallV = 0;
  particles(p.x, p.y - 1, p.z, null, 6, [255, 190, 90], { speed: 3, grav: 2, life: 0.6 });
  g.space = Math.min(1, L.t / 2.2);
  if (L.t > 2.6) {
    const dim = L.dim, cargo = L.cargo;
    g.launching = null; g.space = 0;
    setDim(dim);
    if (dim === 'moon') {
      p.x = 0.5; p.z = 6.5; p.y = CH - 4; p.vy = 0; p.fresh = false; p.capsule = true; p.fallV = 0;
      g.arrive = () => { moonBase(); const cg = g.world.tiles.__cargo; if (cg && cg.length) { const y = g.world.height(3, 3) + 1; for (const s2 of cg) dropItem(s2, 3.5, y + 4, 3.5, false, 3000); g.world.tiles.__cargo = []; msg(S('У базы лежит груз, который ты отправил пушкой.', 'The cargo you shot from Earth lies by the base.', 'Gönderdiğin yük üssün yanında.'), 6); } if (cargo) { const w = g.world; const y = w.height(3, 3) + 1; dropItem(cargo, 3.5, y + 6, 3.5); msg(S('Твой груз прилетел на Луну и лежит у базы.', 'Your cargo landed on the Moon by the base.', 'Yükün Ay\'a indi.')); } msg(S('Луна! Тяжесть здесь в 6 раз меньше. Пушка базы вернёт тебя домой.', 'The Moon! Gravity is 6 times weaker here. The base cannon takes you home.', 'Ay! Yerçekimi 6 kat zayıf.'), 7); };
    } else {
      const b = g.back || { x: g.spawn.x, y: 100, z: g.spawn.z };
      p.x = b.x; p.z = b.z; p.y = CH - 4; p.vy = 0; p.capsule = true; p.fresh = false; p.fallV = 0;
      g.arrive = () => msg(S('С возвращением на Землю!', 'Welcome back to Earth!', 'Dünya\'ya hoş geldin!'), 5);
    }
    g.loading = true; showLoading();
  }
}
function moonBase() {
  const g = G, w = g.world;
  if (w.tiles.__base) { g.arena = w.tiles.__arena; return; }
  const by = w.height(0, 0);
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
    for (let y = by + 1; y < by + 5; y++) w.set(dx, y, dz, 0);
    for (let y = by; y > by - 3; y--) w.set(dx, y, dz, (Math.abs(dx) === 3 || Math.abs(dz) === 3) ? BI.moon_rock_bricks : BI.polished_meteorite);
  }
  w.set(0, by + 1, 0, BI.cannon);
  w.set(-3, by + 1, -3, BI.luminite_block); w.set(3, by + 1, -3, BI.luminite_block); w.set(-3, by + 1, 3, BI.luminite_block); w.set(3, by + 1, 3, BI.luminite_block);
  w.set(2, by + 1, -2, BI.bunker_chest, 4);
  const R = Math.random;
  w.tiles[`2,${by + 1},-2`] = { slots: [mkStack('cc:moonstone', 6), mkStack('cc:star_candy', 4), R() < 0.2 ? mkStack('cc:titan_god_upgrade_smithing_template') : mkStack('cc:star_quartz_shard', 3), R() < 0.06 ? mkStack('cc:titan_gods_core') : null, mkStack('cc:moon_boots'), ...new Array(22).fill(null)].map(s => (s && ITEMS[s.k] ? s : null)) };
  // the Void Tyrant's ring, 70 blocks east, with a glowing pillar you can see from the base
  const ax = 70, az = 0, ay = w.gen.column(ax, az).h;
  g.arena = w.tiles.__arena = { x: ax, z: az, y: ay };
  w.tiles.__base = 1;
  w.tiles.__ring = 0;
  remeshNow();
}
function moonArena() {
  // built when its chunks are loaded
  const g = G, w = g.world, A = g.arena;
  if (!A || w.tiles.__ring || !w.loaded(A.x + 9, A.z + 9) || !w.loaded(A.x - 9, A.z - 9) || !w.loaded(A.x + 9, A.z - 9) || !w.loaded(A.x - 9, A.z + 9)) return;
  const by = w.height(A.x, A.z);
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2, x = Math.round(A.x + Math.cos(a) * 8), z = Math.round(A.z + Math.sin(a) * 8), h = w.height(x, z);
    for (let y = h + 1; y < by + 5 + (k % 2) * 2; y++) w.set(x, y, z, k % 2 ? BI.moon_rock_bricks : BI.meteorite_bricks);
  }
  for (let y = by + 1; y < by + 14; y++) w.set(A.x, y, A.z + 12, y % 3 ? BI.luminite_block : BI.star_core_block);
  w.tiles.__ring = 1;
  remeshNow();
}

// ===================================================================== the wish generator (Cosmic Cannon 2.17.0)
const LEVEL_P = [0.4, 0.3, 0.2, 0.1];
const rollLevel = () => { let r = Math.random(); for (let i = 0; i < 4; i++) { if (r < LEVEL_P[i]) return i + 1; r -= LEVEL_P[i]; } return 1; };
function wishCandidates() {
  const g = G, inv = g.inv.slots.filter(Boolean), keys = inv.map(s => s.k);
  const has = k => keys.includes(k), any = f => inv.some(s => f(s, ITEMS[s.k] || {}));
  const c = [];
  const weapon = any((s, it) => it.tool && it.tool.type === 'sword') || any((s, it) => !!it.weapon && ['hammer', 'blade', 'scythe', 'dagger', 'slam', 'boomerang'].includes(it.weapon));
  if (weapon) c.push({ score: 7, st: mkStack('enchanted_book', 1, { e: [{ id: 'illusification', l: rollLevel() }] }), why: S('у тебя есть оружие', 'you carry a weapon', 'silahın var') });
  if (has('cc:meteor_spear')) c.push({ score: 8, st: mkStack('enchanted_book', 1, { e: [{ id: 'armor_breaker', l: rollLevel() }] }), why: S('у тебя есть копьё', 'you carry a spear', 'mızrağın var') });
  if (!weapon) c.push({ score: 6, st: mkStack(has('diamond') ? 'diamond_sword' : 'iron_sword'), why: S('тебе нечем защищаться', 'you have nothing to fight with', 'savunacak bir şeyin yok') });
  const food = inv.filter(s => ITEMS[s.k] && ITEMS[s.k].food).reduce((n, s) => n + s.n, 0);
  if (food < 6 || g.p.food < 12) c.push({ score: 6 + (20 - g.p.food) / 3, st: mkStack('cc:astronaut_ration', 8), why: S('ты голоден', 'you are hungry', 'açsın') });
  if (!any((s, it) => it.tool && (it.tool.type === 'pickaxe' || it.tool.type === 'paxel') && it.tool.tier >= 3)) c.push({ score: 5, st: mkStack(any((s, it) => it.tool && it.tool.type === 'pickaxe' && it.tool.tier >= 2) ? 'cc:star_paxel' : 'diamond_pickaxe'), why: S('кирка послабее, чем хочется', 'your pickaxe is weak', 'kazman zayıf') });
  if (countItem('cc:moonstone') < 2) c.push({ score: 4, st: mkStack('cc:moonstone', 6), why: S('пушке нужно топливо', 'the cannon needs fuel', 'topun yakıtı yok') });
  const dia = g.inv.armor.filter(s => s && s.k.startsWith('diamond_')).length + inv.filter(s => s.k.startsWith('diamond_') && ITEMS[s.k] && ITEMS[s.k].armor).length;
  if (dia) c.push({ score: 5 + dia, st: mkStack(has('cc:divine_titanium_ingot') ? 'cc:titan_gods_core' : 'cc:titan_god_upgrade_smithing_template'), why: S('алмазную броню можно сделать божественной', 'diamond armor can become divine', 'elmas zırh ilahi olabilir') });
  if (has('cc:divine_titanium_ingot') && !has('cc:titan_gods_core')) c.push({ score: 9, st: mkStack('cc:titan_gods_core'), why: S('слиткам нужно ядро богов титанов', 'your ingots need the titan gods\' core', 'külçelerin çekirdeğe ihtiyaç duyuyor') });
  if (!g.titan) c.push({ score: 4, st: mkStack('cc:little_titan_spawn_egg'), why: S('тебе не хватает друга', 'you need a friend', 'bir arkadaşa ihtiyacın var') });
  const counts = {}; for (const s of inv) if (ITEM_BLOCK[s.k] != null) counts[s.k] = (counts[s.k] || 0) + s.n;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 16) c.push({ score: 3, st: mkStack(top[0], 64), why: S('ты много строишь', 'you build a lot', 'çok inşa ediyorsun') });
  c.push({ score: 2, st: mkStack('golden_apple', 2), why: S('на всякий случай', 'just in case', 'her ihtimale karşı') });
  c.push({ score: 2.5, st: mkStack('firework_rocket', 16), why: S('чтобы летать', 'to fly', 'uçmak için') });
  c.sort((a, b) => b.score - a.score);
  return c.slice(0, Math.max(3, Math.min(6, c.length)));
}
function wishStart(hit) {
  const g = G, st = held();
  if (!st || st.k !== 'cc:wish_key') { msg(S('Генератору желаний нужен Ключ желаний в руке. Ключи лежат в сундуках заброшенных лабораторий.', 'The wish generator needs a Wish Key in your hand. Keys lie in the chests of abandoned laboratories.', 'Dilek jeneratörü elinde bir Dilek Anahtarı ister.'), 6); snd('error'); return; }
  if (g.wishing) return;
  useUp();
  g.world.set(hit.x, hit.y, hit.z, BI.wish_generator_on); remeshNow();
  const cands = wishCandidates();
  g.wishing = { t: 0, hit, cands };
  openWishUI();
  snd('scan');
}

// ===================================================================== goals: a path through the world and the mod (shown at the top in survival)
const has = k => countItem(k) > 0;
const GOALS = [
  ['wood', N('Добудь дерево: зажми ЛКМ на бревне', 'Get wood: hold the left button on a log', 'Odun topla'), () => has('log') || has('spruce_log') || has('cc:radiant_log') || has('planks')],
  ['table', N('Сделай верстак (E → 4 доски)', 'Make a crafting table (E → 4 planks)', 'Çalışma masası yap'), () => has('crafting_table') || G.stats.tables > 0],
  ['pick', N('Сделай кирку на верстаке', 'Make a pickaxe on the crafting table', 'Kazma yap'), () => G.inv.slots.some(s => s && /_pickaxe$|paxel|plasma_drill/.test(s.k))],
  ['iron', N('Выплавь железный слиток в печи', 'Smelt an iron ingot in a furnace', 'Demir külçe erit'), () => has('iron_ingot')],
  ['ore', N('Добудь руду мода под Сияющими пустошами', 'Mine an ore of the mod under the Radiant Wastes', 'Modun cevherini kaz'), () => ['cc:luminite', 'cc:stardust', 'cc:amber', 'cc:moonstone', 'cc:star_core', 'cc:titanium_shard', 'cc:star_quartz_shard'].some(has)],
  ['wish', N('Найди лабораторию и используй Генератор желаний', 'Find a laboratory and use the Wish Generator', 'Dilek jeneratörünü kullan'), () => G.stats.wishes > 0],
  ['titan', N('Призови титана-друга (яйцо из сундука у пушки)', 'Hatch a titan friend (the egg in the chest by the cannon)', 'Titan arkadaş çağır'), () => !!G.titan],
  ['moon', N('Улети на Луну Космической пушкой', 'Fly to the Moon with the Cosmic Cannon', 'Ay\'a uç'), () => G.dim === 'moon'],
  ['tyrant', N('Победи Тирана Бездны (на Луне, к востоку от базы)', 'Defeat the Void Tyrant (on the Moon, east of the base)', 'Boşluk Tiranı\'nı yen'), () => G.bossDown > 0],
  ['god', N('Надень полную броню бога титанов', 'Wear the full titan god armor', 'Titan tanrısı zırhını giy'), () => G.inv.armor.every(a => a && a.k.startsWith('cc:titan_god_'))],
];
function goalsTick() {
  const g = G;
  if (!g.goals) g.goals = {};
  if ((g.frame % 30) !== 0) return;
  for (const [id, name, ok] of GOALS) if (!g.goals[id] && ok()) { g.goals[id] = 1; if (g.mode !== 'creative') { msg('★ ' + S('Цель выполнена: ', 'Goal done: ', 'Hedef tamam: ') + nm(name), 6); snd('wish', 0.7); particles(g.p.x, g.p.y + 1.2, g.p.z, null, 24, [255, 226, 120], { speed: 3, grav: 2 }); } g.hudDirty = true; }
}
const nextGoal = () => GOALS.find(([id]) => !(G.goals || {})[id]);

// ===================================================================== every frame: creatures, things, the sky, the hand
function frameUpdate(dt) {
  const g = G, p = g.p;
  g.time = (g.time + dt / DAY) % 1;
  if (g.time < dt / DAY) g.day++;
  if (g.launching) launchTick(dt);
  if (p.capsule) { if (p.vy < -7) p.vy = -7; if (p.ground || p.inWater) p.capsule = false; p.fallV = 0; }
  updateMobs(dt);
  spawnTick(dt);
  updateDrops(dt);
  updateFx(dt);
  updateParticles(dt);
  updateFurnaces(dt);
  updateIllusions(dt);
  if (g.dim === 'moon' && (g.frame % 30) === 0) moonArena();
  if (g.bladeT > 0) g.bladeT -= dt;
  if (g.wishing) wishTick(dt);
  goalsTick();
  meteorTick(dt);
  if (g.titan) g.titanSaved = { kind: g.titan.kind, hp: g.titan.hp };
  // the titan god aura and its slow repair
  if (g.ab && g.ab.full && (g.frame % 4) === 0) particles(p.x + (Math.random() - 0.5) * 1.6, p.y + Math.random() * 2, p.z + (Math.random() - 0.5) * 1.6, null, 1, Math.random() < 0.5 ? [255, 255, 255] : [190, 120, 255], { speed: 0.3, grav: -1, life: 0.8, spread: 0.1 });
  g.repairT = (g.repairT || 0) + dt;
  if (g.repairT > 5) { g.repairT = 0; for (const s of g.inv.armor) if (s && s.k.startsWith('cc:titan_god_') && s.d > 0) s.d--; }
  // radiation from what you hold
  const st = held(); p.radItem = st && st.k === 'cc:atomic_shard';
  g.autosave = (g.autosave || 0) + dt;
  if (g.autosave > 45) {
    g.autosave = 0;
    // (1.0.0: a save that no longer fits in the browser's storage failed in silence, every 45 seconds, until the page was closed)
    if (!saveGame(true) && !g.saveWarned) { g.saveWarned = true; msg(S('Мир не сохраняется: память браузера закрыта или полна', 'The world is not being saved: the browser storage is closed or full', 'Dünya kaydedilemiyor: tarayıcı belleği kapalı ya da dolu'), 8); }
  }
  if (g.hurtFlash > 0) g.hurtFlash -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 1.5);
  p.swing = Math.max(0, p.swing - dt * 3.5);
  for (const mm of g.msgs) mm.t -= dt;
}
function updateCamera(dt) {
  const g = G, p = g.p, cam = g.camera;
  if (!p) return;
  const eyeH = p.sneak ? 1.32 : 1.62;
  const sp = Math.hypot(p.vx, p.vz);
  g.bob = (g.bob || 0) + (p.ground ? sp * dt * 1.9 : 0);
  const bobA = p.ground && !p.fly ? Math.min(1, sp / 4.3) : 0;
  const sh = g.shake || 0;
  cam.position.set(p.x + (Math.random() - 0.5) * sh * 0.3, p.y + eyeH + Math.abs(Math.sin(g.bob * Math.PI)) * 0.06 * bobA + (Math.random() - 0.5) * sh * 0.3, p.z + (Math.random() - 0.5) * sh * 0.3);
  cam.rotation.set(p.pitch, p.yaw, (g.hurtFlash > 0 ? Math.sin(g.hurtFlash * 20) * 0.04 : 0) + Math.sin(g.bob * Math.PI) * 0.006 * bobA);
  const fov = g.settings.fov + (p.sprint ? 8 : 0) + (p.glide ? 10 : 0) + (g.launching ? 25 : 0);
  if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 8); cam.updateProjectionMatrix(); }
  // the selection box and cracks
  const a = g.aim && g.aim.hit;
  if (a && g.state === 'play' && !g.paused && !g.touchDir) { g.sel.visible = true; g.sel.position.set(a.x + 0.5, a.y + 0.5, a.z + 0.5); } else g.sel.visible = false;
  if (g.breakStage >= 0 && g.breakAt) { g.crack.visible = true; g.crack.position.set(g.breakAt.x + 0.5, g.breakAt.y + 0.5, g.breakAt.z + 0.5); g.crackTex.offset.x = g.breakStage / 10; } else g.crack.visible = false;
  updateHand(dt);
  // the third-person view (F5): the camera behind (or in front of) you, never inside a wall
  if (g.view3 && g.state === 'play') {
    const back = g.view3 === 1 ? 1 : -1, [lx, ly, lz] = lookDir();
    const ex = cam.position.x, ey = cam.position.y, ez = cam.position.z;
    const h = raycast(ex, ey, ez, -lx * back, -ly * back, -lz * back, 4.2, false);
    const d = h ? Math.max(0.6, h.t - 0.35) : 4;
    cam.position.set(ex - lx * d * back, ey - ly * d * back, ez - lz * d * back);
    if (back < 0) cam.rotation.set(-p.pitch, p.yaw + Math.PI, 0);
    if (!g.body) { g.body = playerBody(); g.scene.add(g.body.grp); }
    const b = g.body; b.grp.visible = true;
    if (!b.dressed) { dressBody(b); b.dressed = 1; }
    b.grp.position.set(p.x, p.y + (p.sneak ? -0.2 : 0), p.z); b.grp.rotation.y = p.yaw;
    const sw = Math.sin(g.bob * Math.PI) * 0.7 * bobA, swing = p.swing ? -Math.sin(p.swing * Math.PI) * 1.4 : 0;
    b.parts.legL.rotation.x = sw; b.parts.legR.rotation.x = -sw; b.parts.armL.rotation.x = -sw * 0.8; b.parts.armR.rotation.x = sw * 0.8 + swing;
    b.parts.head.rotation.x = -p.pitch * 0.8;
    const spread = p.glide ? 1 : 0.25; b.parts.wingL.rotation.y = -0.9 + spread * 0.8; b.parts.wingR.rotation.y = 0.9 - spread * 0.8;
    if ((g.frame & 15) === 0) { const L = g.world.light(Math.floor(p.x), Math.floor(p.y + 1), Math.floor(p.z)), br = Math.max((L >> 4) / 15 * g.dayK, (L & 15) / 15, 0.18); dressBody(b); for (const m of Object.values(b.M)) if (m.isMeshLambertMaterial) m.color.multiplyScalar(Math.min(1, br * 1.2)); }
  } else if (g.body) g.body.grp.visible = false;
  g.hand.visible = g.hand.visible && !g.view3;
  // the cannons aim at the sky and their glow breathes
  g.models.each(o => { o.userData.tilt.rotation.x = -0.45 - Math.sin(performance.now() / 900) * 0.05; });
}
function buildHighlight() {
  const g = G;
  const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.6 }));
  box.visible = false; g.scene.add(box); g.sel = box;
  const cv = document.createElement('canvas'); cv.width = 160; cv.height = 16;
  const x = cv.getContext('2d');
  for (let s = 0; s < 10; s++) { const img = x.createImageData(16, 16); PAINT.crack(img.data, rng(5), s); x.putImageData(img, s * 16, 0); }
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.repeat.x = 0.1; t.generateMipmaps = false;
  const crack = new THREE.Mesh(new THREE.BoxGeometry(1.006, 1.006, 1.006), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  crack.visible = false; g.scene.add(crack); g.crack = crack; g.crackTex = t;
  particleSystem();
  resize();
  // the hand: what you hold, bottom right
  const hand = new THREE.Group(); g.camera.add(hand); g.hand = hand;
  hand.position.set(0.42, -0.42, -0.7);
}
const handCache = {};
function handMesh(key) {
  if (handCache[key]) return handCache[key];
  const it = ITEMS[key];
  let obj;
  if (it && it.icon.block != null && BLOCKS[it.icon.block].shape === 0) {
    const b = BLOCKS[it.icon.block];
    const mt = tile => { const t = new THREE.CanvasTexture(TILECV[tile]); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.4 }); };
    const side = mt(b.side), top = mt(b.top), bot = mt(b.bottom);
    obj = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), [side, side, top, bot, b.front != null ? mt(b.front) : side, side]);
    obj.rotation.set(0.15, 0.75, 0);
  } else {
    obj = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: itemTexture(key), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
    obj.rotation.set(0, -0.5, 0.25); obj.position.set(0.02, 0.06, 0.04);
  }
  obj.renderOrder = 10;
  obj.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.depthTest = false; }); } });
  handCache[key] = obj;
  return obj;
}
function updateHand(dt) {
  const g = G, p = g.p, st = held();
  const key = st && !st.away ? st.k : null;
  if (g.handKey !== key) { g.hand.clear(); if (key) g.hand.add(handMesh(key)); g.handKey = key; }
  const sw = p.swing, bob = g.bob || 0, sp = Math.min(1, Math.hypot(p.vx, p.vz) / 4.3) * (p.ground ? 1 : 0);
  g.hand.position.set(0.42 + Math.sin(bob * Math.PI) * 0.02 * sp - sw * 0.12, -0.42 - Math.abs(Math.cos(bob * Math.PI)) * 0.02 * sp - Math.sin(sw * Math.PI) * 0.1, -0.7 + sw * 0.1);
  g.hand.rotation.set(-Math.sin(sw * Math.PI) * 0.9, 0, 0);
  g.hand.visible = g.state === 'play' && !g.launching;
  if ((g.frame & 7) === 0 && g.hand.children[0]) {
    const L = g.world.light(Math.floor(p.x), Math.floor(p.y + 1.6), Math.floor(p.z));
    const b = Math.max((L >> 4) / 15 * g.dayK, (L & 15) / 15, 0.2);
    g.hand.children[0].traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.color.setScalar(b)); });
  }
}

// ===================================================================== the sky: our own sun, moon, stars, clouds and (from the Moon) the Earth
function skyCanvas(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  if (kind === 'sun') {
    const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.35, 'rgba(255,230,140,0.9)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); x.fillStyle = '#fffbe6'; x.fillRect(22, 22, 20, 20);
  } else if (kind === 'moon') {
    const R = rng(4242);
    x.fillStyle = '#d9dbe4'; x.fillRect(20, 20, 24, 24);
    for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(120,125,140,${0.4 + R() * 0.3})`; const s = 2 + (R() * 4 | 0); x.fillRect(21 + (R() * (22 - s) | 0), 21 + (R() * (22 - s) | 0), s, s); }
    x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(20, 20, 24, 2);
  } else if (kind === 'earth') {
    const R = rng(77), n = perlin(9);
    const img = x.createImageData(64, 64);
    for (let y = 0; y < 64; y++) for (let xx = 0; xx < 64; xx++) {
      const dx = (xx - 31.5) / 30, dy = (y - 31.5) / 30, r = dx * dx + dy * dy, i = (y * 64 + xx) * 4;
      if (r > 1) continue;
      const land = n.f2(xx / 14, y / 14, 3) > 0.08, cloud = n.f2(xx / 9 + 40, y / 9, 2) > 0.18;
      const shadeK = 1 - Math.max(0, dx * 0.7 + dy * 0.3) * 0.6;
      const c = cloud ? [240, 244, 250] : land ? [80, 150, 70] : [40, 90, 200];
      img.data[i] = c[0] * shadeK; img.data[i + 1] = c[1] * shadeK; img.data[i + 2] = c[2] * shadeK; img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0); void R;
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildSky() {
  const g = G;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 24, 12), new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 glow; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.6 + 0.05, 0.0, 1.0); vec3 c = mix(bottom, top, h); float s = max(0.0, dot(vP, sunDir)); c += glow * pow(s, 6.0) * (1.0 - h * 0.7); gl_FragColor = vec4(c, 1.0); }',
    side: THREE.BackSide, depthWrite: false }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  g.scene.add(sky); g.sky = sky;
  const quad = (tex, size, add) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false })); m.renderOrder = -9; m.frustumCulled = false; g.scene.add(m); return m; };
  g.sunM = quad(skyCanvas('sun'), 90, true); g.moonM = quad(skyCanvas('moon'), 60, false); g.earthM = quad(skyCanvas('earth'), 110, false);
  const sg = new THREE.BufferGeometry(), sp = [], R = rng(99);
  for (let i = 0; i < 1400; i++) { const u = R() * 2 - 1, a = R() * 6.283, r = Math.sqrt(1 - u * u); sp.push(Math.cos(a) * r * 430, u * 430, Math.sin(a) * r * 430); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  g.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
  g.stars.renderOrder = -9; g.stars.frustumCulled = false; g.scene.add(g.stars);
  // clouds: a moving layer of blocky puffs, fading away with distance
  const cc = document.createElement('canvas'); cc.width = cc.height = 64; const cx = cc.getContext('2d'), n = perlin(1234);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = n.f2(x / 7, y / 7, 2); if (v > 0.12) { cx.fillStyle = '#fff'; cx.fillRect(x, y, 1, 1); } }
  const ct = new THREE.CanvasTexture(cc); ct.magFilter = THREE.NearestFilter; ct.minFilter = THREE.NearestFilter; ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { map: { value: ct }, off: { value: new THREE.Vector2() }, col: { value: new THREE.Color(1, 1, 1) }, rad: { value: 200 }, cam: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform sampler2D map; uniform vec2 off; uniform vec3 col; uniform float rad; uniform vec2 cam; varying vec2 vW; void main(){ vec4 t = texture2D(map, (vW + off) / 768.0); float d = length(vW - cam); float a = t.r * 0.82 * (1.0 - smoothstep(rad * 0.55, rad, d)); if (a < 0.02) discard; gl_FragColor = vec4(col, a); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  clouds.rotation.x = -Math.PI / 2; clouds.scale.set(1200, 1200, 1); clouds.frustumCulled = false; clouds.renderOrder = 2;
  g.scene.add(clouds); g.clouds = clouds;
}
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function updateSky(dt) {
  const g = G, p = g.p, cam = g.camera;
  if (!p) return;
  const moon = g.dim === 'moon';
  const t = g.time, ang = t * Math.PI * 2, elev = Math.sin(ang);
  let day = clamp(smooth(-0.18, 0.22, elev), 0, 1);
  if (moon) day = 1;
  g.dayK = 0.16 + day * 0.84;
  const sunset = moon ? 0 : Math.max(0, 1 - Math.abs(elev) / 0.25) * (Math.cos(ang) > 0 ? 1 : 0.85);
  let top = lerp3([8, 10, 26], [92, 146, 245], day), bottom = lerp3([18, 22, 44], [176, 208, 255], day);
  const ch = g.world.ch(Math.floor(p.x / 16), Math.floor(p.z / 16));
  const bio = ch && ch.biomes ? ch.biomes[(Math.floor(p.z) & 15) * 16 + (Math.floor(p.x) & 15)] : 0;
  if (bio === BIO.wastes && !moon) { top = lerp3(top, [day * 140 + 20, day * 70 + 14, day * 200 + 40], 0.45); bottom = lerp3(bottom, [day * 190 + 30, day * 140 + 20, day * 230 + 40], 0.35); }
  bottom = lerp3(bottom, [250, 150, 90], sunset * 0.55);
  if (moon) { top = [2, 2, 6]; bottom = [8, 8, 14]; }
  if (g.space > 0) { top = lerp3(top, [0, 0, 4], g.space); bottom = lerp3(bottom, [4, 4, 10], g.space); }
  const under = fluidAt(p.x, p.y + 1.62, p.z);
  const u = g.sky.material.uniforms;
  u.top.value.setRGB(top[0] / 255, top[1] / 255, top[2] / 255); u.bottom.value.setRGB(bottom[0] / 255, bottom[1] / 255, bottom[2] / 255);
  const sd = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.25).normalize();
  u.sunDir.value.copy(sd); u.glow.value.setRGB(0.9 * sunset + 0.25 * day, 0.5 * sunset + 0.22 * day, 0.25 * sunset + 0.15 * day);
  g.sky.position.copy(cam.position);
  g.sunM.position.copy(cam.position).addScaledVector(sd, 400); g.sunM.lookAt(cam.position);
  g.moonM.position.copy(cam.position).addScaledVector(sd, -400); g.moonM.lookAt(cam.position);
  g.moonM.visible = !moon; g.sunM.visible = true;
  g.earthM.visible = moon; if (moon) { g.earthM.position.set(cam.position.x - 150, cam.position.y + 260, cam.position.z - 250); g.earthM.lookAt(cam.position); }
  g.stars.position.copy(cam.position); g.stars.rotation.z = ang;
  g.stars.material.opacity = moon ? 1 : Math.max(g.space || 0, clamp(1 - day * 1.6, 0, 1));
  g.stars.visible = g.stars.material.opacity > 0.02;
  const cl = g.clouds; cl.visible = !moon && !g.space;
  cl.position.set(cam.position.x, 118, cam.position.z);
  g.cloudOff = (g.cloudOff || 0) + dt * 1.2;
  cl.material.uniforms.off.value.set(g.cloudOff, 0); cl.material.uniforms.cam.value.set(cam.position.x, cam.position.z); cl.material.uniforms.rad.value = Math.max(140, g.rd * 16 * 1.6);
  cl.material.uniforms.col.value.setScalar(0.3 + day * 0.7);
  // fog and the blocks' light
  let fog = bottom;
  let near = g.rd * 16 * 0.55, far = g.rd * 16 - 6;
  if (under === 1) { fog = [30, 60, 140]; near = 2; far = 22; } else if (under === 3) { fog = [70, 190, 60]; near = 1; far = 10; } else if (under === 2) { fog = [200, 70, 10]; near = 0; far = 3; }
  if (g.ab && g.ab.helmet && under) { near *= 2; far *= 2.5; }
  for (const m of [g.mat.solid, g.mat.water]) {
    const U = m.uniforms;
    U.uDay.value = g.dayK; U.uFog.value.setRGB(fog[0] / 255, fog[1] / 255, fog[2] / 255); U.uFogNear.value = near; U.uFogFar.value = far;
    U.uSkyTint.value.setRGB(1 - (1 - day) * 0.25, 1 - (1 - day) * 0.15, 1);
    U.uNV.value = g.ab && g.ab.helmet ? 0.35 : 0;
    U.uTime.value = performance.now() / 1000;
  }
  g.hemi.intensity = 0.35 + g.dayK * 1.0; g.sunL.intensity = 0.2 + day * 1.2;
  g.sunL.position.copy(sd).multiplyScalar(100);
}

// ===================================================================== heads-up: hotbar, hearts, hunger, armor, experience, messages
const HUDPIC = {};
function hudPic(kind) {
  if (HUDPIC[kind]) return HUDPIC[kind];
  const c = document.createElement('canvas'); c.width = c.height = 9; const x = c.getContext('2d');
  const shapes = {
    heart: ['.##...##.', '#########', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....', '.........'],
    food: ['......##.', '.....####', '....####.', '...####..', '..####...', '.####....', '#.##.....', '##.......', '.#.......'],
    armor: ['.##...##.', '#########', '#########', '.#######.', '.#######.', '.#######.', '.#######.', '..#####..', '.........'],
    bubble: ['..####...', '.#....#..', '#..#...#.', '#.#....#.', '#......#.', '#......#.', '.#....#..', '..####...', '.........'],
  };
  const [shape, col, dark] = { heart: ['heart', '#e5262b', '#5a1214'], heartE: ['heart', '#2a1515', '#120808'], heartG: ['heart', '#e8c339', '#6a5212'], heartR: ['heart', '#4bd04b', '#14501a'],
    food: ['food', '#c9824a', '#5b3415'], foodE: ['food', '#2b2118', '#110c08'], armor: ['armor', '#d7dbe3', '#5d6370'], armorE: ['armor', '#24262b', '#101114'], bubble: ['bubble', '#8fd3ff', '#2b6fa8'] }[kind];
  const rows = shapes[shape];
  rows.forEach((r, y) => [...r].forEach((ch, xx) => { if (ch === '#') { x.fillStyle = (y < 2 || xx < 2) ? col : (y > 5 ? dark : col); x.fillRect(xx, y, 1, 1); } }));
  if (shape === 'heart' && kind === 'heart') { x.fillStyle = '#ff9a9e'; x.fillRect(2, 1, 1, 1); x.fillRect(1, 2, 1, 1); }
  return (HUDPIC[kind] = c.toDataURL());
}
function slotEl(st, o = {}) {
  const d = el('div.cw-slot' + (o.cls ? '.' + o.cls : ''));
  if (st) {
    const url = iconURL(st.k);
    if (url) d.append(el('img', { src: url, alt: '', draggable: 'false', loading: o.lazy ? 'lazy' : null }));
    else d.append(el('span.cw-noimg', itemName(st.k).slice(0, 3)));
    if (st.n > 1) d.append(el('b.cw-n', st.n));
    const it = ITEMS[st.k], dur = it && (it.tool ? it.tool.dur : it.armor ? it.armor.dur : 0);
    if (dur && st.d) { const f = 1 - st.d / dur; d.append(el('i.cw-dur', { style: { width: Math.max(0, f * 80) + '%', background: `hsl(${f * 120},90%,50%)` } })); }
    if (st.e && st.e.length) d.classList.add('cw-ench');
    if (st.away) d.classList.add('cw-away');
    d.title = stackTitle(st);
  }
  return d;
}
function stackTitle(st) {
  let t = itemName(st.k);
  if (st.e) t += '\n' + st.e.map(e => `${nm(ench[e.id]) || e.id} ${ROMAN[e.l] || e.l}`).join('\n');
  if (st.up) t += '\n' + [st.up.lum ? S('+ люминит: подсветка мобов', '+ luminite: glowing mobs', '+ luminit') : '', st.up.hazmat ? S('+ химзащита', '+ hazmat', '+ kimyasal koruma') : '', st.up.core ? S('+ звёздное ядро: +2 сердца', '+ star core: +2 hearts', '+ yıldız çekirdeği') : ''].filter(Boolean).join('\n');
  const it = ITEMS[st.k];
  if (it && it.tip) t += '\n' + nm(it.tip);
  return t;
}
function buildHud() {
  const g = G, h = g.hud;
  h.replaceChildren();
  g.hudEl = {
    cross: el('div.cw-cross'), msgs: el('div.cw-msgs'), boss: el('div.cw-boss'), debug: el('pre.cw-debug'), flash: el('div.cw-flash'), name: el('div.cw-name'),
    hearts: el('div.cw-row.cw-hearts'), food: el('div.cw-row.cw-food'), armor: el('div.cw-row.cw-armor'), air: el('div.cw-row.cw-air'), xp: el('div.cw-xp', el('i'), el('b')), hot: el('div.cw-hotbar'),
    rad: el('div.cw-rad'), floats: el('div.cw-floats'), mode: el('div.cw-mode'), goal: el('div.cw-goal'),
  };
  const E = g.hudEl;
  h.append(E.flash, E.cross, E.floats, E.boss, E.msgs, E.debug, E.goal, E.name, E.rad, E.mode, el('div.cw-bottom', el('div.cw-bars', el('div.cw-left', E.armor, E.hearts), el('div.cw-right', E.air, E.food)), E.xp, E.hot));
  E.hot.addEventListener('pointerdown', e => { const s = e.target.closest('.cw-slot'); if (!s) return; e.preventDefault(); e.stopPropagation(); G.inv.sel = +s.dataset.i; G.hudDirty = true; });
  g.hudSig = {};
}
function drawHud() {
  const g = G, p = g.p, E = g.hudEl;
  if (!E || !p) return;
  const sig = g.hudSig, creative = g.mode === 'creative';
  const show = g.state === 'play';
  g.hud.style.display = show ? '' : 'none';
  if (!show) return;
  if (g.hudDirty || sig.sel !== g.inv.sel) {
    E.hot.replaceChildren(...g.inv.slots.slice(0, 9).map((s, i) => { const d = slotEl(s); d.dataset.i = i; if (i === g.inv.sel) d.classList.add('cw-sel'); return d; }));
    if (sig.sel !== g.inv.sel || sig.selKey !== (held() && held().k)) { const st = held(); E.name.textContent = st ? itemName(st.k) : ''; E.name.style.opacity = st ? 1 : 0; g.nameT = 2.5; }
    sig.sel = g.inv.sel; sig.selKey = held() && held().k;
  }
  g.nameT = (g.nameT || 0) - 0.1; if (g.nameT <= 0) E.name.style.opacity = 0;
  const hp = Math.ceil(p.hp), mh = maxHp(), food = Math.ceil(p.food), arm = armorPoints().def, rad = p.rad > 30;
  const s1 = `${hp},${mh},${rad},${creative}`;
  if (sig.h !== s1) {
    sig.h = s1;
    E.hearts.replaceChildren(); E.food.replaceChildren(); E.armor.replaceChildren();
    if (!creative) for (let i = 0; i < mh / 2; i++) { const v = hp - i * 2; E.hearts.append(el('img', { src: hudPic(v >= 2 ? (rad ? 'heartR' : 'heart') : 'heartE'), class: v === 1 ? 'half' : '', alt: '' })); }
  }
  const s2 = `${food},${arm},${creative},${Math.ceil(p.air)}`;
  if (sig.f !== s2) {
    sig.f = s2;
    E.food.replaceChildren(); E.armor.replaceChildren(); E.air.replaceChildren();
    if (!creative) {
      for (let i = 0; i < 10; i++) { const v = food - (9 - i) * 2; E.food.append(el('img', { src: hudPic(v >= 1 ? 'food' : 'foodE'), alt: '', class: v === 1 ? 'half' : '' })); }
      if (arm > 0) for (let i = 0; i < 10; i++) E.armor.append(el('img', { src: hudPic(arm - i * 2 >= 1 ? 'armor' : 'armorE'), alt: '' }));
      if (p.air < 10) for (let i = 0; i < Math.ceil(p.air); i++) E.air.append(el('img', { src: hudPic('bubble'), alt: '' }));
    }
  }
  if (!creative) { const need = p.lvl < 16 ? 2 * p.lvl + 7 : 5 * p.lvl - 38; E.xp.firstChild.style.width = (p.xp / need * 100) + '%'; E.xp.lastChild.textContent = p.lvl > 0 ? p.lvl : ''; E.xp.style.visibility = ''; } else E.xp.style.visibility = 'hidden';
  const ng = !creative && nextGoal();
  E.goal.textContent = ng ? '★ ' + nm(ng[1]) : '';
  E.goal.style.display = ng && !g.settings.debug ? '' : 'none';
  E.mode.textContent = creative ? S('Творческий', 'Creative', 'Yaratıcı') + (p.fly ? ' · ' + S('полёт', 'flying', 'uçuş') : '') : p.glide ? S('Планирование', 'Gliding', 'Süzülme') : '';
  E.rad.style.opacity = creative ? 0 : Math.min(1, p.rad / 60);
  E.rad.textContent = p.rad > 5 ? '☢ ' + Math.round(p.rad) : '';
  let flash = '';
  if (g.hurtFlash > 0) flash = `rgba(255,0,0,${g.hurtFlash * 0.6})`;
  else if (p.rad > 30) flash = `rgba(80,255,60,${Math.min(0.22, (p.rad - 30) / 200)})`;
  else if (fluidAt(p.x, p.y + 1.62, p.z) === 1) flash = 'rgba(30,70,200,0.25)';
  else if (fluidAt(p.x, p.y + 1.62, p.z) === 3) flash = 'rgba(60,220,40,0.35)';
  else if (p.fire > 0) flash = 'rgba(255,120,0,0.18)';
  if (g.illuFlash > 0) flash = `rgba(120,180,255,${g.illuFlash})`;
  E.flash.style.background = flash;
  // messages
  const live = g.msgs.filter(m => m.t > 0);
  if (live.length !== g.msgs.length || g.msgDirty) { g.msgs = live; E.msgs.replaceChildren(...live.slice(-5).map(m => el('div', m.text))); g.msgDirty = false; }
  [...E.msgs.children].forEach((d, i) => { const m = g.msgs.slice(-5)[i]; if (m) d.style.opacity = Math.min(1, m.t); });
  // the boss
  const boss = g.mobs.find(m => m.def.boss && !m.dead && !m.dying && Math.hypot(m.x - p.x, m.z - p.z) < 60);
  if (boss) { E.boss.style.display = ''; E.boss.innerHTML = ''; E.boss.append(el('b', S('Тиран Бездны', 'Void Tyrant', 'Boşluk Tiranı')), el('div.cw-bossbar', el('i', { style: { width: (boss.hp / boss.max * 100) + '%' } }))); } else E.boss.style.display = 'none';
  // floating numbers
  updateFloats();
  if (g.settings.debug) {
    const ch = g.world.ch(Math.floor(p.x / 16), Math.floor(p.z / 16)), bio = ch && ch.biomes ? BIOMES[ch.biomes[(Math.floor(p.z) & 15) * 16 + (Math.floor(p.x) & 15)]] : null;
    const L = g.world.light(Math.floor(p.x), Math.floor(p.y + 0.5), Math.floor(p.z));
    const info = g.renderer.info;
    E.debug.textContent = `Космический мир · ${Math.round(g.fps)} fps · ${g.dim}\nXYZ ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}\n${S('биом', 'biome', 'biyom')}: ${bio ? nm(bio.name) : '—'} · ${S('свет', 'light', 'ışık')} ${L >> 4}/${L & 15}\nchunks ${g.world.chunks.size} · draw ${info.render.calls} · tris ${(info.render.triangles / 1000).toFixed(0)}k\nmobs ${g.mobs.length} · items ${g.drops.length} · ${S('день', 'day', 'gün')} ${g.day} ${(((g.time * 24 + 6) % 24) | 0)}:00\nseed ${g.seed} · js ${(g.msJs || 0).toFixed(1)} ms · draw ${(g.msGl || 0).toFixed(1)} ms`;
    E.debug.style.display = '';
  } else E.debug.style.display = 'none';
  g.hudDirty = false;
}
function msg(text, secs = 4) { if (!G) return; G.msgs.push({ text, t: secs }); if (G.msgs.length > 8) G.msgs.shift(); G.msgDirty = true; }
function floatText(x, y, z, text, color) { const g = G; if (!g.hudEl) return; const d = el('div.cw-float', { style: { color } }, text); g.hudEl.floats.append(d); (g.floats = g.floats || []).push({ x, y, z, d, t: 1 }); }
function updateFloats() {
  const g = G; if (!g.floats) return;
  const v = new THREE.Vector3(), r = g.stage.getBoundingClientRect();
  for (let i = g.floats.length - 1; i >= 0; i--) {
    const f = g.floats[i]; f.t -= 0.1; f.y += 0.05;
    if (f.t <= 0) { f.d.remove(); g.floats.splice(i, 1); continue; }
    v.set(f.x, f.y, f.z).project(g.camera);
    if (v.z > 1) { f.d.style.display = 'none'; continue; }
    f.d.style.display = ''; f.d.style.left = ((v.x + 1) / 2 * r.width) + 'px'; f.d.style.top = ((1 - v.y) / 2 * r.height) + 'px'; f.d.style.opacity = Math.min(1, f.t * 2);
  }
}

// ===================================================================== screens: inventory, crafting, furnace, chest, anvil, smithing, cannon, wish
function openScreen(node, modal) {
  const g = G;
  g.screen.replaceChildren(node);
  g.screen.style.display = 'flex';
  g.uiOpen = true; g.uiModal = !!modal;
  g.mouseL = g.mouseR = false; g.keys = {}; g.stick = null; g.tJump = g.tSneak = false;
  g.touchLayer.style.visibility = 'hidden';
  if (document.pointerLockElement) document.exitPointerLock();
}
function closeScreen() {
  const g = G;
  if (!g) return;
  if (g.closeHook) { const f = g.closeHook; g.closeHook = null; f(); }
  if (g.inv && g.inv.cursor) { give(g.inv.cursor.k, g.inv.cursor.n, g.inv.cursor); g.inv.cursor = null; }
  g.screen.replaceChildren(); g.screen.style.display = 'none';
  g.uiOpen = false; g.uiModal = false; g.uiTick = null; g.paused = false;
  g.hudDirty = true;
  g.touchLayer.style.visibility = g.state === 'play' ? '' : 'hidden';
  if (g.cursorEl) { g.cursorEl.remove(); g.cursorEl = null; }
}
function showLoading() {
  openScreen(el('div.cw-panel.cw-load', el('h2', S('Строю мир…', 'Building the world…', 'Dünya kuruluyor…')), el('p', S('Кусков мира готово: ', 'Chunks ready: ', 'Hazır parçalar: '), el('b', '0'))), true);
}
// a container is {get(i), set(i, st), n, accept(i, st)}
function arrC(arr, accept) { return { get: i => arr[i], set: (i, s) => { arr[i] = s; }, n: arr.length, accept: accept || (() => true) }; }
function slotClick(c, i, btn, shift, after) {
  const g = G, inv = g.inv;
  let cur = inv.cursor, s = c.get(i);
  if (c.output) {
    if (!s) return;
    if (c.can && !c.can()) return;      // (1.0.0: the anvil handed its result out and only then found there were too few levels)
    if (shift) { let n = 0; while (c.get(i) && n < 64) { const st = c.get(i); give(st.k, st.n, st); c.take(); n++; if (!c.repeat) break; } after(); return; }
    if (!cur) { inv.cursor = { ...s }; c.take(); }
    else if (same(cur, s) && cur.n + s.n <= maxStack(cur)) { cur.n += s.n; c.take(); }
    after(); return;
  }
  if (shift && s) {
    // quick move: between the container and the inventory, or hotbar <-> backpack
    if (c.quick) { c.quick(i); after(); return; }
    return;
  }
  if (btn === 2) {
    if (!cur && s) { const h = Math.ceil(s.n / 2); inv.cursor = { ...s, n: h }; s.n -= h; if (s.n <= 0) c.set(i, null); }
    else if (cur && (!s || same(s, cur)) && c.accept(i, cur)) { if (!s) c.set(i, { ...cur, n: 1 }); else if (s.n < maxStack(s)) s.n++; else return; cur.n--; if (cur.n <= 0) inv.cursor = null; }
  } else {
    if (!cur && s) { inv.cursor = s; c.set(i, null); }
    else if (cur && !s) { if (!c.accept(i, cur)) return; const mx = c.max ? Math.min(c.max, maxStack(cur)) : maxStack(cur); if (cur.n > mx) { c.set(i, { ...cur, n: mx }); cur.n -= mx; } else { c.set(i, cur); inv.cursor = null; } }
    else if (cur && s) {
      if (same(cur, s)) { const m = Math.min(maxStack(s) - s.n, cur.n); s.n += m; cur.n -= m; if (cur.n <= 0) inv.cursor = null; }
      else if (c.accept(i, cur)) { c.set(i, cur); inv.cursor = s; }
    }
  }
  after();
}
function slotGrid(c, cols, cls, after) {
  const box = el('div.cw-grid' + (cls ? '.' + cls : ''), { style: { gridTemplateColumns: `repeat(${cols}, var(--cw-slot))` } });
  const draw = () => {
    box.replaceChildren(...Array.from({ length: c.n }, (_, i) => {
      const d = slotEl(c.get(i), { cls: c.hint && !c.get(i) ? 'cw-hint' : '' });
      if (c.hint && !c.get(i) && c.hint(i)) d.append(el('img.cw-ghost', { src: c.hint(i), alt: '' }));
      d.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); slotClick(c, i, G.touchSplit ? 2 : e.button, e.shiftKey || G.touchMove, after); });
      d.addEventListener('contextmenu', e => e.preventDefault());
      return d;
    }));
  };
  box.draw = draw; draw();
  return box;
}
function cursorFollow(root) {
  const g = G;
  const cur = el('div.cw-cursor'); root.append(cur); g.cursorEl = cur;
  const upd = () => { cur.replaceChildren(); if (g.inv.cursor) cur.append(slotEl(g.inv.cursor)); };
  root.addEventListener('pointermove', e => { const r = root.getBoundingClientRect(); cur.style.left = (e.clientX - r.left) + 'px'; cur.style.top = (e.clientY - r.top) + 'px'; });
  return upd;
}
function invScreen(extra, title) {
  // extra: {node, draw()} of the block's own part; then the inventory
  const g = G, inv = g.inv;
  const panel = el('div.cw-panel.cw-inv');
  let redrawAll;
  const after = () => redrawAll();
  const main = { ...arrC(inv.slots), n: 36 };
  main.quick = i => {
    const s = inv.slots[i]; if (!s) return;
    if (extra && extra.quickIn && extra.quickIn(s)) { if (s.n <= 0) inv.slots[i] = null; return; }
    const it = ITEMS[s.k];
    if (!extra && it && it.armor && !inv.armor[it.armor.slot]) { inv.armor[it.armor.slot] = s; inv.slots[i] = null; return; }
    const range = i < 9 ? [9, 36] : [0, 9];
    for (let j = range[0]; j < range[1] && s.n > 0; j++) { const t = inv.slots[j]; if (t && same(t, s) && t.n < maxStack(t)) { const m = Math.min(maxStack(t) - t.n, s.n); t.n += m; s.n -= m; } }
    for (let j = range[0]; j < range[1] && s.n > 0; j++) if (!inv.slots[j]) { inv.slots[j] = { ...s }; s.n = 0; }
    if (s.n <= 0) inv.slots[i] = null;
  };
  const backpack = { get: i => inv.slots[i + 9], set: (i, s) => { inv.slots[i + 9] = s; }, n: 27, accept: () => true, quick: i => main.quick(i + 9) };
  const hot = { get: i => inv.slots[i], set: (i, s) => { inv.slots[i] = s; }, n: 9, accept: () => true, quick: i => main.quick(i) };
  const gBack = slotGrid(backpack, 9, '', after), gHot = slotGrid(hot, 9, 'cw-hotgrid', after);
  const parts = [];
  if (title) parts.push(el('h3', title));
  if (extra) parts.push(extra.node);
  parts.push(el('div.cw-invlabel', S('Инвентарь', 'Inventory', 'Envanter')), gBack, gHot);
  const updCur = cursorFollow(panel);
  const tools = el('div.cw-invtools');
  if (PHONE()) {
    const half = el('button.cw-btn.small', { onclick: () => { g.touchSplit = !g.touchSplit; g.touchMove = false; half.classList.toggle('on', g.touchSplit); mv.classList.remove('on'); } }, S('½ по одному', '½ one by one', '½ tek tek'));
    const mv = el('button.cw-btn.small', { onclick: () => { g.touchMove = !g.touchMove; g.touchSplit = false; mv.classList.toggle('on', g.touchMove); half.classList.remove('on'); } }, S('⇄ быстро переложить', '⇄ quick move', '⇄ hızlı taşı'));
    tools.append(half, mv);
  }
  tools.append(el('button.cw-btn.small', { onclick: () => closeScreen() }, S('Закрыть', 'Close', 'Kapat')));
  panel.append(...parts, tools);
  redrawAll = () => { gBack.draw(); gHot.draw(); if (extra && extra.draw) extra.draw(); updCur(); G.hudDirty = true; };
  g.touchSplit = false; g.touchMove = false;
  return { panel, redraw: () => redrawAll(), after };
}
// --- crafting
function craftResult(grid) {
  const keys = grid.filter(Boolean);
  // titan god armor upgrades on a crafting table (spec, 23:00): one piece + books / luminite / hazmat / star core
  const pieces = keys.filter(s => s.k.startsWith('cc:titan_god_') && ITEMS[s.k] && ITEMS[s.k].armor);
  if (pieces.length === 1 && keys.length > 1) {
    const add = keys.filter(s => s !== pieces[0]);
    if (add.every(s => s.k === 'enchanted_book' || s.k === 'cc:luminite' || s.k === 'cc:star_core' || s.k.startsWith('cc:hazmat_'))) {
      const out = JSON.parse(JSON.stringify(pieces[0])); out.n = 1; out.up = out.up || {};
      let changed = false;
      for (const s of add) {
        if (s.k === 'enchanted_book') { out.e = out.e || []; for (const e of s.e || []) { const o = out.e.find(x => x.id === e.id); if (!o) out.e.push({ ...e }); else o.l = Math.max(o.l, e.l); changed = true; } }
        else if (s.k === 'cc:luminite' && !out.up.lum) { out.up.lum = 1; changed = true; } else if (s.k === 'cc:star_core' && !out.up.core) { out.up.core = 1; changed = true; } else if (s.k.startsWith('cc:hazmat_') && !out.up.hazmat) { out.up.hazmat = 1; changed = true; }
        else return null;
      }
      return changed ? { st: out, special: true } : null;
    }
  }
  const r = findRecipe(grid.map(s => (s ? s.k : null)), Math.sqrt(grid.length));
  return r ? { st: mkStack(r.out, r.n), r } : null;
}
// a recipe book: what you can make now from what you carry; a click lays it out on the grid
function recipeCells(r, size) {
  const cells = [];
  if (r.type === 'shaped') { if (r.w > size || r.h > size) return null; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.grid[y][x]) cells.push([y * size + x, r.grid[y][x]]); }
  else { if (r.list.length > size * size) return null; r.list.forEach((ing, i) => cells.push([i, ing])); }
  return cells;
}
function canCraft(r, size) {
  const cells = recipeCells(r, size); if (!cells) return false;
  const left = new Map(); for (const st of G.inv.slots) if (st && !st.e && !st.up) left.set(st.k, (left.get(st.k) || 0) + st.n);
  for (const [, ing] of cells) { const k = [...left.keys()].find(key => left.get(key) > 0 && fits(ing, key)); if (!k) return false; left.set(k, left.get(k) - 1); }
  return true;
}
function layRecipe(r, grid, size) {
  for (let i = 0; i < grid.length; i++) if (grid[i]) { give(grid[i].k, grid[i].n, grid[i]); grid[i] = null; }
  for (const [gi, ing] of recipeCells(r, size)) {
    const si = G.inv.slots.findIndex(st => st && !st.e && !st.up && fits(ing, st.k));
    if (si < 0) return;
    const st = G.inv.slots[si]; grid[gi] = { k: st.k, n: 1 }; st.n--; if (st.n <= 0) G.inv.slots[si] = null;
  }
}
function craftPart(size) {
  const g = G, grid = new Array(size * size).fill(null);
  g.craftGrid = grid;
  const gc = arrC(grid);
  let result = null;
  const out = { get: () => result && result.st, set: () => {}, n: 1, accept: () => false, output: true, repeat: true,
    take: () => { if (!result) return; if (result.st && result.st.k === 'crafting_table') G.stats.tables = (G.stats.tables || 0) + 1; for (let i = 0; i < grid.length; i++) if (grid[i]) { const k = grid[i].k; grid[i].n--; if (grid[i].n <= 0) grid[i] = null; if (k.endsWith('_bucket') && k !== 'bucket' && result && !result.special) grid[i] = grid[i] || mkStack('bucket'); } snd('wood', 0.5); compute(); } };
  const compute = () => { result = craftResult(grid); };
  let gGrid, gOut;
  const book = el('div.cw-book');
  let bookOpen = false;
  const fillBook = () => {
    book.replaceChildren();
    if (!bookOpen) return;
    const seen = new Set(), list = [];
    for (const r of RECIPES) { if (seen.has(r.out) || !ITEMS[r.out]) continue; if (canCraft(r, size)) { seen.add(r.out); list.push(r); } }
    if (!list.length) { book.append(el('div.cw-small', S('Пока ничего: добудь брёвна, камень, руду…', 'Nothing yet: get logs, stone, ore…', 'Henüz yok.'))); return; }
    for (const r of list.slice(0, 80)) { const d = slotEl(mkStack(r.out, r.n)); d.title = itemName(r.out); d.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); layRecipe(r, grid, size); compute(); G.redraw(); }); book.append(d); }
  };
  const bookBtn = el('button.cw-btn.small', { type: 'button', onclick: () => { bookOpen = !bookOpen; bookBtn.classList.toggle('on', bookOpen); fillBook(); } }, S('📖 Рецепты', '📖 Recipes', '📖 Tarifler'));
  const node = el('div.cw-craft', el('div.cw-invlabel', S('Создание', 'Crafting', 'Üretim'), ' ', bookBtn), el('div.cw-craftrow', gGrid = slotGrid(gc, size, '', () => { compute(); G.redraw(); }), el('div.cw-arrow', '➜'), gOut = slotGrid(out, 1, 'cw-out', () => { compute(); G.redraw(); })), book);
  g.closeHook = () => { for (let i = 0; i < grid.length; i++) if (grid[i]) { give(grid[i].k, grid[i].n, grid[i]); grid[i] = null; } };
  compute();
  return { node, draw: () => { compute(); gGrid.draw(); gOut.draw(); fillBook(); }, quickIn: null };
}
function armorPart() {
  const g = G, inv = g.inv;
  const pics = ['helmet', 'chestplate', 'leggings', 'boots'].map(k => paintItem(k, { c: [90, 90, 100] }).toDataURL());
  const c = { ...arrC(inv.armor, (i, st) => { const it = ITEMS[st.k]; return !!(it && it.armor && it.armor.slot === i); }), hint: i => pics[i], max: 1 };
  c.quick = i => { const s = inv.armor[i]; if (s) { inv.armor[i] = null; give(s.k, s.n, s); } };
  const grid = slotGrid(c, 1, 'cw-armorgrid', () => G.redraw());
  return { node: grid, draw: () => grid.draw() };
}
function openInventory(size = 2) {
  const g = G;
  if (g.mode === 'creative' && size === 2) return openCreative();
  const cp = craftPart(size), ap = size === 2 ? armorPart() : null;
  const stats = el('div.cw-stats', `♥ ${Math.ceil(g.p.hp)}/${maxHp()} · 🛡 ${armorPoints().def} · ${S('ур.', 'lvl', 'sv')} ${g.p.lvl}`);
  const node = el('div.cw-top', ap ? ap.node : null, cp.node, ap ? stats : null);
  const ui = invScreen({ node, draw: () => { cp.draw(); ap && ap.draw(); stats.textContent = `♥ ${Math.ceil(g.p.hp)}/${maxHp()} · 🛡 ${armorPoints().def} · ${S('ур.', 'lvl', 'sv')} ${g.p.lvl}`; } }, size === 3 ? S('Верстак', 'Crafting table', 'Çalışma masası') : null);
  G.redraw = ui.redraw;
  openScreen(ui.panel);
  ui.redraw();
}
function openCreative() {
  const g = G;
  const all = Object.values(ITEMS).filter(it => it && it.name);
  const cats = [
    ['blocks', S('Блоки', 'Blocks', 'Bloklar'), it => it.block != null && !BLOCKS[it.block].mod],
    ['mod', S('Блоки мода', 'Mod blocks', 'Mod blokları'), it => it.block != null && BLOCKS[it.block].mod],
    ['tools', S('Инструменты и оружие', 'Tools and weapons', 'Aletler ve silahlar'), it => !!(it.tool || it.weapon || it.armor || it.egg)],
    ['items', S('Предметы', 'Items', 'Eşyalar'), it => it.block == null && !it.tool && !it.weapon && !it.armor && !it.egg && !it.plain],
    ['all', S('Всё из мода (624)', 'Everything of the mod (624)', 'Modun her şeyi'), it => !!it.mod],
  ];
  let cat = g.creativeCat || 'blocks', q = '';
  const list = el('div.cw-catalog');
  const tabs = el('div.cw-tabs');
  const search = el('input.cw-search', { placeholder: S('Поиск…', 'Search…', 'Ara…'), oninput: e => { q = e.target.value.toLowerCase(); fill(); } });
  const fill = () => {
    const f = cats.find(c => c[0] === cat)[2];
    const items = all.filter(it => (q ? (nm(it.name) + ' ' + (it.name.en || '') + ' ' + it.key).toLowerCase().includes(q) : f(it))).slice(0, 700);
    list.replaceChildren(...items.map(it => { const d = slotEl(mkStack(it.key), { lazy: true }); d.addEventListener('pointerdown', e => { e.preventDefault(); const n = e.shiftKey || e.button === 2 ? (ITEMS[it.key].stack) : 1; if (G.inv.cursor && !G.touchMove) { G.inv.cursor = null; } else { G.inv.cursor = mkStack(it.key, n); if (G.touchMove || PHONE()) { give(it.key, ITEMS[it.key].stack > 1 ? ITEMS[it.key].stack : 1); G.inv.cursor = null; msg('+ ' + itemName(it.key), 1.5); } } G.redraw(); }); d.addEventListener('contextmenu', e => e.preventDefault()); return d; }));
    tabs.replaceChildren(...cats.map(c => el('button.cw-tab' + (c[0] === cat ? '.on' : ''), { onclick: () => { cat = g.creativeCat = c[0]; q = ''; search.value = ''; fill(); } }, c[1])));
  };
  const trash = { get: () => null, set: () => {}, n: 1, accept: () => true };
  const trashG = slotGrid({ ...trash, set: () => {} }, 1, 'cw-trash', () => G.redraw());
  trashG.addEventListener('pointerdown', () => { G.inv.cursor = null; G.redraw(); }, true);
  const ap = armorPart();
  const node = el('div.cw-creative', el('div.cw-ctop', tabs, search), list, el('div.cw-crow', ap.node, el('div.cw-small', S('Нажми на предмет — он в руке курсора (Shift — целая стопка). На телефоне — сразу в инвентарь. Положи в корзину, чтобы выбросить.', 'Click a thing to hold it (Shift: a full stack). On a phone it goes straight to the inventory. The bin deletes.', 'Bir şeye tıkla.')), el('div.cw-trashbox', S('Корзина', 'Bin', 'Çöp'), trashG)));
  const ui = invScreen({ node, draw: () => ap.draw() }, S('Творческий режим: всё сразу', 'Creative: everything at hand', 'Yaratıcı mod'));
  G.redraw = ui.redraw;
  openScreen(ui.panel);
  fill(); ui.redraw();
}
// --- chests and furnaces keep their things in world.tiles
function tileAt(hit, kind) {
  const w = G.world, k = `${hit.x},${hit.y},${hit.z}`;
  let t = w.tiles[k];
  if (!t) {
    if (kind === 'chest') t = { slots: lootFor(hit) };
    else t = { f: 1, in: null, fuel: null, out: null, burn: 0, burnMax: 0, cook: 0, blast: hit.id === BI.blast_furnace ? 1 : 0 };
    w.tiles[k] = t;
  }
  return t;
}
function lootFor(hit) {
  // what lies in a chest the world made: an abandoned laboratory's bunker chest, or an ordinary one
  const R = rng(hash(hit.x, hit.y, hit.z) * 4294967296 + G.seed), slots = new Array(27).fill(null);
  const put = st => { if (!ITEMS[st.k]) return; let i = (R() * 27) | 0; while (slots[i]) i = (i + 1) % 27; slots[i] = st; };
  if (hit.id === BI.bunker_chest) {
    // the spec: 25 % per chest, 1–3 keys; the laboratory by your spawn always has one, so the generator can be tried at once
    const home = G.labChunk && G.dim === 'earth' && Math.floor(hit.x / 16) === G.labChunk[0] && Math.floor(hit.z / 16) === G.labChunk[1];
    if (home || R() < 0.25) put(mkStack('cc:wish_key', 1 + (R() * 3 | 0)));
    put(mkStack('cc:astronaut_ration', 2 + (R() * 4 | 0)));
    if (R() < 0.6) put(mkStack('cc:luminite', 2 + (R() * 6 | 0)));
    if (R() < 0.5) put(mkStack('cc:stardust', 3 + (R() * 8 | 0)));
    if (R() < 0.4) put(mkStack('iron_ingot', 2 + (R() * 5 | 0)));
    if (R() < 0.3) put(mkStack('cc:moonstone', 1 + (R() * 3 | 0)));
    if (R() < 0.25) put(mkStack('cc:meteorite', 4 + (R() * 9 | 0)));
    if (R() < 0.2) put(mkStack('cc:star_quartz_shard', 1 + (R() * 3 | 0)));
    if (R() < 0.15) put(mkStack('cc:hazmat_helmet'));
    if (R() < 0.12) put(mkStack(['cc:meteor_spear', 'cc:gravity_hammer', 'cc:moon_boomerang', 'cc:star_blade', 'cc:gravity_hook', 'cc:plasma_drill'][R() * 6 | 0]));
    if (R() < 0.15) put(mkStack('cc:titanium_shard', 2 + (R() * 4 | 0)));
    if (R() < 0.1) put(mkStack('diamond', 1 + (R() * 2 | 0)));
  } else { put(mkStack('apple', 2)); put(mkStack('stick', 4)); }
  return slots;
}
function openChest(hit) {
  const t = tileAt(hit, 'chest');
  const c = { ...arrC(t.slots) };
  c.quick = i => { const s = t.slots[i]; if (s) { t.slots[i] = null; give(s.k, s.n, s); } };
  let grid;
  const part = { node: grid = slotGrid(c, 9, '', () => G.redraw()), draw: () => grid.draw(), quickIn: s => { for (let i = 0; i < 27 && s.n > 0; i++) { const o = t.slots[i]; if (o && same(o, s) && o.n < maxStack(o)) { const m = Math.min(maxStack(o) - o.n, s.n); o.n += m; s.n -= m; } } for (let i = 0; i < 27 && s.n > 0; i++) if (!t.slots[i]) { t.slots[i] = { ...s }; s.n = 0; } return true; } };
  const ui = invScreen(part, hit.id === BI.bunker_chest ? S('Сундук бункера', 'Bunker chest', 'Sığınak sandığı') : S('Сундук', 'Chest', 'Sandık'));
  G.redraw = ui.redraw; openScreen(ui.panel); ui.redraw(); snd('wood');
}
function openFurnace(hit) {
  const t = tileAt(hit, 'furnace');
  const mk = k => ({ get: () => t[k], set: (i, s) => { t[k] = s; }, n: 1, accept: (i, s) => k === 'fuel' ? !!(FUEL[s.k] || (ITEMS[s.k] && /planks|log/.test(s.k))) : k === 'in', quick: () => { const s = t[k]; if (s) { t[k] = null; give(s.k, s.n, s); } } });
  const gi = slotGrid(mk('in'), 1, '', () => G.redraw()), gf = slotGrid(mk('fuel'), 1, '', () => G.redraw()), go = slotGrid({ ...mk('out'), output: true, take: () => { t.out = null; } }, 1, 'cw-out', () => G.redraw());
  const flame = el('div.cw-flame'), arrow = el('div.cw-progress', el('i'));
  const node = el('div.cw-furnace', el('div.cw-fcol', gi, flame, gf), arrow, go, el('div.cw-small', S('Сверху — что плавить, снизу — топливо (уголь, доски, лунный камень…).', 'Top: what to smelt; bottom: fuel (coal, planks, moonstone…).', 'Üst: eritilecek; alt: yakıt.')));
  const part = { node, draw: () => { gi.draw(); gf.draw(); go.draw(); }, quickIn: s => { if (SMELT[s.k] && (!t.in || same(t.in, s))) { if (!t.in) { t.in = { ...s }; s.n = 0; } else { const m = Math.min(64 - t.in.n, s.n); t.in.n += m; s.n -= m; } return true; } if (FUEL[s.k] && (!t.fuel || same(t.fuel, s))) { if (!t.fuel) { t.fuel = { ...s }; s.n = 0; } else { const m = Math.min(64 - t.fuel.n, s.n); t.fuel.n += m; s.n -= m; } return true; } return false; } };
  const ui = invScreen(part, hit.id === BI.blast_furnace ? S('Плавильная печь', 'Blast furnace', 'Yüksek fırın') : S('Печь', 'Furnace', 'Fırın'));
  G.redraw = ui.redraw; openScreen(ui.panel); ui.redraw();
  let last = '';
  G.uiTick = () => { flame.style.opacity = t.burn > 0 ? 1 : 0.2; flame.style.transform = `scaleY(${t.burnMax ? t.burn / t.burnMax : 0})`; arrow.firstChild.style.width = (t.cook / (t.blast ? 5 : 10) * 100) + '%'; const sig = JSON.stringify([t.in, t.fuel, t.out]); if (sig !== last) { last = sig; part.draw(); } };
}
function updateFurnaces(dt) {
  const g = G, w = g.world;
  for (const [k, t] of Object.entries(w.tiles)) {
    if (!t || !t.f) continue;
    const [x, y, z] = k.split(',').map(Number);
    if (!w.loaded(x, z)) continue;
    const recipe = t.in && SMELT[t.in.k];
    const canOut = recipe && (!t.out || (t.out.k === recipe[0] && t.out.n < maxStack(t.out)));
    if (t.burn <= 0 && canOut && t.fuel) { const f = FUEL[t.fuel.k] || (/planks|log/.test(t.fuel.k) ? 15 : 0); if (f) { t.burn = t.burnMax = f * (t.blast ? 0.5 : 1); if (t.fuel.k === 'lava_bucket') t.fuel = mkStack('bucket'); else { t.fuel.n--; if (t.fuel.n <= 0) t.fuel = null; } } }
    if (t.burn > 0) { t.burn -= dt; if (canOut) { t.cook += dt; if (t.cook >= (t.blast ? 5 : 10)) { t.cook = 0; t.in.n--; if (t.in.n <= 0) t.in = null; if (t.out) t.out.n++; else t.out = mkStack(recipe[0]); if (g.uiTick) addXp(Math.ceil(recipe[1])); } } else t.cook = 0; }
    else t.cook = Math.max(0, t.cook - dt * 2);
    const id = w.get(x, y, z), on = t.burn > 0;
    if (id === BI.furnace && on) { w.set(x, y, z, BI.furnace_on); remeshNow(); }
    else if (id === BI.furnace_on && !on) { w.set(x, y, z, BI.furnace); remeshNow(); }
  }
}
// --- the anvil: the titan gods' core awakens divine ingots; books go onto things; two worn tools become one
function anvilResult(a, b) {
  if (!a || !b) return null;
  if (a.k === 'cc:divine_titanium_ingot' && b.k === 'cc:titan_gods_core') return { st: mkStack('cc:awakened_divine_ingot', a.n), cost: 10, useA: a.n, useB: 1 };
  if (b.k === 'enchanted_book' && b.e && a.k !== 'enchanted_book') {
    const it = ITEMS[a.k];
    const isWeapon = it && ((it.tool && it.tool.type === 'sword') || it.weapon || /_axe$/.test(a.k));
    const ok = b.e.every(e => (e.id === 'illusification' && isWeapon) || (e.id === 'armor_breaker' && it && it.weapon === 'spear') || (a.k.startsWith('cc:titan_god_')));
    if (!ok) return { bad: S('Эти чары сюда не подходят (Иллюзификация — на оружие, Бронелом — только на копьё).', 'These enchantments do not fit (Illusification: weapons; Armor breaker: spears only).', 'Bu büyüler uymuyor.') };
    const out = JSON.parse(JSON.stringify(a)); out.e = out.e || [];
    if (b.e.some(e => e.id === 'armor_breaker')) out.e = out.e.filter(e => ['armor_breaker'].includes(e.id));
    for (const e of b.e) { const o = out.e.find(x => x.id === e.id); if (!o) out.e.push({ ...e }); else o.l = o.l === e.l ? Math.min(4, o.l + 1) : Math.max(o.l, e.l); }
    return { st: out, cost: 3, useA: 1, useB: 1 };
  }
  if (a.k === b.k && ITEMS[a.k] && ITEMS[a.k].tool && (a.d || b.d)) { const dur = ITEMS[a.k].tool.dur; const out = { ...a, d: Math.max(0, (a.d || 0) + (b.d || 0) - dur - Math.floor(dur * 0.12)) }; return { st: out, cost: 2, useA: 1, useB: 1 }; }
  return null;
}
function openAnvil() {
  const g = G, t = { a: null, b: null };
  g.closeHook = () => { for (const k of ['a', 'b']) if (t[k]) give(t[k].k, t[k].n, t[k]); };
  const res = () => anvilResult(t.a, t.b);
  const mk = k => ({ get: () => t[k], set: (i, s) => { t[k] = s; }, n: 1, accept: () => true, quick: () => { if (t[k]) { give(t[k].k, t[k].n, t[k]); t[k] = null; } } });
  const out = { get: () => { const r = res(); return r && r.st; }, n: 1, accept: () => false, output: true, set: () => {},
    take: () => { const r = res(); if (!r || !r.st) return; if (G.mode !== 'creative') { if (G.p.lvl < r.cost) { msg(S(`Нужно ${r.cost} уровней опыта`, `You need ${r.cost} experience levels`, `${r.cost} seviye gerekli`)); throw new Error('lvl'); } G.p.lvl -= r.cost; } t.a.n -= r.useA; if (t.a.n <= 0) t.a = null; t.b.n -= r.useB; if (t.b.n <= 0) t.b = null; snd('stone'); snd('wish', 0.5); } };
  const ga = slotGrid(mk('a'), 1, '', () => G.redraw()), gb = slotGrid(mk('b'), 1, '', () => G.redraw());
  const can = () => { const r = res(); if (r && r.st && G.mode !== 'creative' && G.p.lvl < r.cost) { msg(S(`Нужно ${r.cost} уровней опыта`, `You need ${r.cost} experience levels`, `${r.cost} seviye gerekli`)); return false; } return true; };
  const outWrap = { ...out, can, take: () => { try { out.take(); } catch (e) { /* not enough levels */ } } };
  const go = slotGrid(outWrap, 1, 'cw-out', () => G.redraw());
  const note = el('div.cw-small');
  const node = el('div', el('div.cw-craftrow', ga, el('div.cw-arrow', '+'), gb, el('div.cw-arrow', '➜'), go), note,
    el('div.cw-small', S('Божественные слитки (до 64) + Ядро богов титанов → пробуждённые слитки, 10 уровней. Вещь + зачарованная книга → чары. Две изношенные вещи → одна.', 'Divine ingots (up to 64) + the Titan Gods\' Core → awakened ingots, 10 levels. A thing + an enchanted book → enchantments. Two worn things → one.', 'İlahi külçeler + Titan Tanrıları Çekirdeği → uyanmış külçeler.')));
  const part = { node, draw: () => { ga.draw(); gb.draw(); go.draw(); const r = res(); note.textContent = r ? (r.bad || S(`Цена: ${r.cost} ур. (у тебя ${G.p.lvl})`, `Cost: ${r.cost} levels (you have ${G.p.lvl})`, `Bedel: ${r.cost}`)) : ''; } };
  const ui = invScreen(part, S('Наковальня', 'Anvil', 'Örs'));
  G.redraw = ui.redraw; openScreen(ui.panel); ui.redraw();
}
function openSmithing() {
  const g = G, t = { t: null, b: null, a: null };
  g.closeHook = () => { for (const k of ['t', 'b', 'a']) if (t[k]) give(t[k].k, t[k].n, t[k]); };
  const res = () => {
    if (!t.t || !t.b || !t.a || t.t.k !== 'cc:titan_god_upgrade_smithing_template' || t.a.k !== 'cc:awakened_divine_ingot') return null;
    const m = t.b.k.match(/^(diamond|netherite)_(helmet|chestplate|leggings|boots)$/);
    if (!m) return null;
    const out = JSON.parse(JSON.stringify(t.b)); out.k = 'cc:titan_god_' + m[2]; out.d = 0; out.n = 1;
    return out;
  };
  const mk = k => ({ get: () => t[k], set: (i, s) => { t[k] = s; }, n: 1, accept: () => true, quick: () => { if (t[k]) { give(t[k].k, t[k].n, t[k]); t[k] = null; } } });
  const out = { get: () => res(), n: 1, accept: () => false, output: true, set: () => {}, take: () => { if (!res()) return; for (const k of ['t', 'b', 'a']) { t[k].n--; if (t[k].n <= 0) t[k] = null; } snd('stone'); snd('wish', 0.6); } };
  const gt = slotGrid(mk('t'), 1, '', () => G.redraw()), gb = slotGrid(mk('b'), 1, '', () => G.redraw()), ga = slotGrid(mk('a'), 1, '', () => G.redraw()), go = slotGrid(out, 1, 'cw-out', () => G.redraw());
  const node = el('div', el('div.cw-craftrow', gt, gb, ga, el('div.cw-arrow', '➜'), go),
    el('div.cw-small', S('Улучшение «бог титанов» + алмазная броня + пробуждённый божественный слиток → броня бога титанов (чары остаются).', 'The titan god upgrade + a diamond armor piece + an awakened divine ingot → the titan god piece (enchantments stay).', 'Titan tanrısı yükseltmesi + elmas zırh + uyanmış külçe.')));
  const ui = invScreen({ node, draw: () => { gt.draw(); gb.draw(); ga.draw(); go.draw(); } }, S('Кузнечный стол', 'Smithing table', 'Demirci masası'));
  G.redraw = ui.redraw; openScreen(ui.panel); ui.redraw();
}
// --- the cannon
function openCannon(hit) {
  const g = G, moon = g.dim === 'moon';
  const cargo = { s: null };
  g.closeHook = () => { if (cargo.s) give(cargo.s.k, cargo.s.n, cargo.s); };
  const fuelOk = () => g.mode === 'creative' || countItem('cc:moonstone') > 0;
  const c = { get: () => cargo.s, set: (i, s) => { cargo.s = s; }, n: 1, accept: () => !moon, quick: () => { if (cargo.s) { give(cargo.s.k, cargo.s.n, cargo.s); cargo.s = null; } } };
  const gc = slotGrid(c, 1, '', () => G.redraw());
  const fuel = el('div.cw-small');
  const go = el('button.cw-btn.big', { onclick: () => {
    if (!fuelOk()) { msg(S('Нужен лунный камень — топливо пушки. Он в лунной руде (глубоко под Сияющими пустошами) и в сундуке у пушки.', 'You need moonstone, the cannon\'s fuel. It is in moonstone ore (deep under the Radiant Wastes) and in the chest by the cannon.', 'Ay taşı gerekli.'), 7); snd('error'); return; }
    if (g.mode !== 'creative') takeItem('cc:moonstone', 1);
    if (cargo.s && !moon) { const s = cargo.s; cargo.s = null; g.closeHook = null; flyCargo(hit, s); closeScreen(); msg(S('Груз улетел на Луну!', 'The cargo flew to the Moon!', 'Yük Ay\'a uçtu!')); return; }
    g.closeHook = null; travel(moon ? 'earth' : 'moon', null, hit);
  } }, moon ? S('🚀 Домой, на Землю', '🚀 Home to Earth', '🚀 Dünya\'ya') : S('🚀 Выстрелить собой на Луну', '🚀 Shoot yourself to the Moon', '🚀 Kendini Ay\'a fırlat'));
  const node = el('div.cw-cannon', el('img', { src: 'img/icon/cannon.png', alt: '' }),
    el('p', moon ? S('Пушка лунной базы. Один лунный камень — и ты дома, у той пушки, откуда улетел.', 'The Moon base cannon. One moonstone and you are home, by the cannon you left from.', 'Ay üssünün topu.') : S('Космическая пушка мода. Положи блок или вещь в слот — и она улетит на Луну (будет ждать у лунной базы). Пустой слот — летишь ты сам. Топливо: 1 лунный камень.', 'The mod\'s Cosmic Cannon. Put a block or a thing in the slot and it flies to the Moon (it waits by the Moon base). Empty slot: you fly yourself. Fuel: 1 moonstone.', 'Modun Kozmik Topu.')),
    moon ? null : el('div.cw-craftrow', el('span', S('Груз:', 'Cargo:', 'Yük:')), gc), fuel, go);
  const ui = invScreen({ node, draw: () => { gc.draw(); fuel.textContent = g.mode === 'creative' ? S('Творческий режим: топливо не нужно', 'Creative: no fuel needed', 'Yakıt gerekmez') : S(`Лунный камень в инвентаре: ${countItem('cc:moonstone')}`, `Moonstone in your inventory: ${countItem('cc:moonstone')}`, `Ay taşı: ${countItem('cc:moonstone')}`); } }, S('Космическая пушка', 'Cosmic Cannon', 'Kozmik Top'));
  G.redraw = ui.redraw; openScreen(ui.panel); ui.redraw();
}
function flyCargo(hit, st) {
  const g = G;
  snd('launch', 0.7); g.shake = 0.4;
  const pr = projectile({ kind: 'cargo', icon: st.k, x: hit.x + 0.5, y: hit.y + 1.5, z: hit.z + 0.5, vx: 0, vy: 30, vz: 0, grav: -20, dmg: 0, size: 0.6 });
  pr.age = -10;
  const moon = g.worlds.moon;
  // the thing waits at the Moon base
  moon.cargo = moon.cargo || [];
  moon.tiles.__cargo = (moon.tiles.__cargo || []).concat([st]);
  setTimeout(() => { if (G && pr.obj) { G.scene.remove(pr.obj); const i = G.fx.indexOf(pr); if (i >= 0) G.fx.splice(i, 1); } }, 2500);
}
// --- the wish generator's screen: it scans your inventory, then gives
function openWishUI() {
  const g = G, w = g.wishing;
  const cells = g.inv.slots.map(s => slotEl(s));
  const grid = el('div.cw-grid.cw-scan', { style: { gridTemplateColumns: 'repeat(9, var(--cw-slot))' } }, ...cells.slice(9), ...cells.slice(0, 9));
  const beam = el('div.cw-beam');
  const title = el('h3', S('Генератор желаний сканирует инвентарь…', 'The wish generator scans your inventory…', 'Dilek jeneratörü envanteri tarıyor…'));
  const out = el('div.cw-wishout');
  const node = el('div.cw-panel.cw-wish', title, el('div.cw-scanbox', grid, beam), out);
  openScreen(node);
  g.closeHook = () => { if (g.wishing && !g.wishing.done) finishWish(); };
  g.wishUI = { title, out, beam, grid };
}
function wishTick(dt) {
  const g = G, w = g.wishing;
  if (!w || w.done) return;
  w.t += dt;
  const ui = g.wishUI;
  if (ui) ui.beam.style.top = (Math.abs(Math.sin(w.t * 2.1)) * 100) + '%';
  if ((g.frame % 12) === 0) snd('scan', 0.4);
  if (w.t >= 3) finishWish();
}
function finishWish() {
  const g = G, w = g.wishing;
  if (!w || w.done) return;
  w.done = true;
  // without the Titanchik brain addon the generator chooses by the same rules itself: the best of the candidates, with a little luck
  const c = w.cands;
  let pick = c[0];
  const r = Math.random();
  if (c.length > 1 && r < 0.3) pick = c[1]; else if (c.length > 2 && r < 0.4) pick = c[2];
  give(pick.st.k, pick.st.n, pick.st.e ? { e: pick.st.e } : null);
  g.stats.wishes = (g.stats.wishes || 0) + 1;
  g.world.set(w.hit.x, w.hit.y, w.hit.z, BI.wish_generator); remeshNow();
  snd('wish'); particles(w.hit.x + 0.5, w.hit.y + 1.2, w.hit.z + 0.5, null, 40, [220, 180, 255], { speed: 4, grav: 1 });
  const name = itemName(pick.st.k) + (pick.st.e ? ' — ' + pick.st.e.map(e => nm(ench[e.id]) + ' ' + ROMAN[e.l]).join(', ') : '') + (pick.st.n > 1 ? ' ×' + pick.st.n : '');
  const ui = g.wishUI;
  if (ui && g.uiOpen) {
    ui.title.textContent = S('Генератор желаний выбрал:', 'The wish generator chose:', 'Dilek jeneratörü seçti:');
    ui.beam.remove();
    ui.out.replaceChildren(slotEl(pick.st), el('b', name), el('div.cw-small', S('Почему: ', 'Why: ', 'Neden: ') + pick.why + '. ' + S(`Кандидатов было ${c.length}: `, `There were ${c.length} candidates: `, `${c.length} aday: `) + c.map(x => itemName(x.st.k)).join(', ') + '.'),
      el('div.cw-small', S('В игре мод берёт решение у скрытой сети Титанчика, если стоит дополнение «мозг»; здесь генератор выбирает сам по тем же правилам.', 'In the game the mod asks the hidden Titanchik network when the brain addon is installed; here the generator chooses by the same rules itself.', 'Burada jeneratör aynı kurallarla kendisi seçer.')),
      el('button.cw-btn', { onclick: () => closeScreen() }, S('Спасибо!', 'Thanks!', 'Teşekkürler!')));
  } else msg(S('Генератор желаний дал: ', 'The wish generator gave: ', 'Dilek jeneratörü verdi: ') + name, 6);
  g.wishing = null; g.uiTick = null;
}
function openBlockUI(kind, hit) {
  if (kind === 'craft') return openInventory(3);
  if (kind === 'furnace') return openFurnace(hit);
  if (kind === 'chest') return openChest(hit);
  if (kind === 'anvil') return openAnvil();
  if (kind === 'smith') return openSmithing();
  if (kind === 'cannon') return openCannon(hit);
  if (kind === 'wish') return wishStart(hit);
}

// ===================================================================== Illusification: blue copies of you that glitch
const ARMOR_COL = { none: [0xdfe4ee, 0xcdd3df], iron: [0xd8d8dc, 0xb7b7bd], diamond: [0x63e0d8, 0x3fb7b0], titan_god: [0xf7f5ff, 0xd9c15a], hazmat: [0xf2d23c, 0x8a8a8a], moon: [0xbfc3cf, 0x8d93a3] };
function playerBody() {
  const grp = new THREE.Group(), parts = {};
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const M = { head: mat(0xdfe4ee), visor: new THREE.MeshBasicMaterial({ color: 0x5b2fb8 }), body: mat(0xdfe4ee), arm: mat(0xcdd3df), leg: mat(0xcdd3df), boot: mat(0x8d93a3), gold: mat(0xd9c15a), gem: new THREE.MeshBasicMaterial({ color: 0xb46bff }), wing: new THREE.MeshLambertMaterial({ color: 0xf4f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }) };
  const pivot = (name, x, y, z) => { const n = new THREE.Group(); n.position.set(x, y, z); grp.add(n); parts[name] = n; return n; };
  const box = (parent, w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b; };
  const head = pivot('head', 0, 1.42, 0); box(head, 0.5, 0.5, 0.5, 0, 0.25, 0, M.head); box(head, 0.38, 0.24, 0.04, 0, 0.27, -0.26, M.visor);
  const band = box(head, 0.52, 0.06, 0.52, 0, 0.42, 0, M.gold), core = box(head, 0.1, 0.1, 0.04, 0, 0.42, -0.27, M.gem);
  const body = pivot('body', 0, 0.72, 0); box(body, 0.5, 0.7, 0.28, 0, 0.35, 0, M.body); const chestGem = box(body, 0.12, 0.12, 0.04, 0, 0.5, -0.15, M.gem);
  const armL = pivot('armL', -0.36, 1.36, 0), armR = pivot('armR', 0.36, 1.36, 0);
  box(armL, 0.2, 0.68, 0.22, 0, -0.32, 0, M.arm); box(armR, 0.2, 0.68, 0.22, 0, -0.32, 0, M.arm);
  const legL = pivot('legL', -0.13, 0.72, 0), legR = pivot('legR', 0.13, 0.72, 0);
  box(legL, 0.23, 0.56, 0.25, 0, -0.28, 0, M.leg); box(legR, 0.23, 0.56, 0.25, 0, -0.28, 0, M.leg);
  box(legL, 0.25, 0.16, 0.28, 0, -0.64, -0.01, M.boot); box(legR, 0.25, 0.16, 0.28, 0, -0.64, -0.01, M.boot);
  // wings of the titan god chestplate: two feathered planes on the back
  const wings = new THREE.Group(); wings.position.set(0, 1.25, 0.16); grp.add(wings);
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.1, 0.25, 0.05, 0.95, -0.35, 0.05, 0, 0, 0, 0.95, -0.35, 0.05, 0.45, -0.85, 0.02], 3)); wingGeo.computeVertexNormals();
  const wl = new THREE.Mesh(wingGeo, M.wing), wr = new THREE.Mesh(wingGeo, M.wing); wr.scale.x = -1; wl.position.x = 0.12; wr.position.x = -0.12;
  wings.add(wl, wr); parts.wingL = wl; parts.wingR = wr;
  return { grp, parts, M, band, core, chestGem, wings };
}
function dressBody(b) {
  const a = G.inv.armor, mat = i => { const s = a[i]; if (!s) return 'none'; const it = ITEMS[s.k]; return (it && it.armor && it.armor.mat) || 'none'; };
  const set = (m, k, i) => m.color.setHex(ARMOR_COL[k][i]);
  const h = mat(0), c = mat(1), l = mat(2), f = mat(3);
  set(b.M.head, h, 0); set(b.M.body, c, 0); set(b.M.arm, c, 1); set(b.M.leg, l, 0); set(b.M.boot, f === 'none' ? 'moon' : f, f === 'none' ? 1 : 1);
  b.band.visible = b.core.visible = h === 'titan_god'; b.chestGem.visible = c === 'titan_god'; b.wings.visible = c === 'titan_god';
}
function figure() {
  const grp = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.55, depthWrite: false });
  const v = new THREE.MeshBasicMaterial({ color: 0x5b2fb8, transparent: true, opacity: 0.7, depthWrite: false });
  const box = (w, h, d, x, y, z, mat = m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); grp.add(b); return b; };
  box(0.5, 0.5, 0.5, 0, 1.55, 0); box(0.36, 0.22, 0.05, 0, 1.58, -0.27, v);
  box(0.5, 0.7, 0.28, 0, 0.98, 0); box(0.2, 0.7, 0.22, -0.36, 0.98, 0); box(0.2, 0.7, 0.22, 0.36, 0.98, 0);
  box(0.22, 0.65, 0.24, -0.13, 0.32, 0); box(0.22, 0.65, 0.24, 0.13, 0.32, 0);
  return grp;
}
function updateIllusions(dt) {
  const g = G, p = g.p, lvl = illusionLevel();
  const want = [0, 1, 2, 6, 8][lvl] || 0, range = [0, 1.5, 2.5, 5, 7][lvl] || 0;
  g.illus = g.illus || [];
  while (g.illus.length > want) { const c = g.illus.pop(); g.scene.remove(c.obj); }
  while (g.illus.length < want) { const obj = figure(); g.scene.add(obj); const a = Math.random() * 6.28, r = 0.8 + Math.random() * (range - 0.8); g.illus.push({ obj, x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, a, r, dir: lvl >= 2 && Math.random() < 0.3 ? -1 : 1, t: Math.random() * 10 }); }
  for (const c of g.illus) {
    c.t += dt;
    // copies follow you, now and then one walks the other way; they glitch
    const tx = p.x + Math.cos(c.a) * c.r, tz = p.z + Math.sin(c.a) * c.r;
    if (c.dir < 0) { c.x -= p.vx * dt * 0.8; c.z -= p.vz * dt * 0.8; if (Math.hypot(c.x - p.x, c.z - p.z) > range + 1) { c.x = tx; c.z = tz; } }
    else { c.x += (tx - c.x) * Math.min(1, dt * 3); c.z += (tz - c.z) * Math.min(1, dt * 3); }
    if (Math.random() < dt * 0.4) { c.a += (Math.random() - 0.5) * 2; }
    const gl = Math.random() < 0.04;
    c.obj.position.set(c.x + (gl ? (Math.random() - 0.5) * 0.4 : 0), p.y + (gl ? (Math.random() - 0.5) * 0.2 : 0), c.z);
    c.obj.rotation.y = p.yaw + Math.PI;
    c.obj.visible = !(gl && Math.random() < 0.5);
  }
  g.illuFlash = lvl && Math.random() < dt * 0.6 * lvl ? 0.12 : Math.max(0, (g.illuFlash || 0) - dt);
}

// ===================================================================== menus
function startMenu() {
  const g = G;
  g.state = 'menu';
  g.stage.classList.add('cw-menu');
  const save = readJSON(SAVE_KEY);
  let seedIn;
  const panel = el('div.cw-panel.cw-start',
    el('img.cw-logo', { src: 'img/icon/cannon.png', alt: '' }),
    el('h2', S('Космический мир', 'Cosmic World', 'Kozmik Dünya')),
    el('p.cw-small', S('Собственный движок сайта в духе Майнкрафта — не сам Minecraft. Блоки, мобы, руды и рецепты мода Cosmic Cannon — настоящие.', 'The site\'s own engine in the spirit of Minecraft — not Minecraft itself. The Cosmic Cannon mod\'s blocks, mobs, ores and recipes are the real ones.', 'Minecraft ruhunda sitenin kendi motoru — Minecraft\'ın kendisi değil.')),
    save ? el('button.cw-btn.big', { onclick: e => { if (loadGame()) begin(); else { const b = e.currentTarget; b.disabled = true; b.textContent = S('Сохранение не читается. Начни новый мир', 'The save cannot be read. Start a new world', 'Kayıt okunamıyor. Yeni bir dünya başlat'); } } }, S('▶ Продолжить мир', '▶ Continue the world', '▶ Dünyaya devam et'), el('small', ` (${save.mode === 'creative' ? S('творческий', 'creative', 'yaratıcı') : S('выживание', 'survival', 'hayatta kalma')})`)) : null,
    el('div.cw-row2',
      el('button.cw-btn', { onclick: () => { newGame('survival', seedIn.value); begin(); } }, S('Новый мир: выживание', 'New world: survival', 'Yeni dünya: hayatta kalma')),
      el('button.cw-btn', { onclick: () => { newGame('creative', seedIn.value); begin(); } }, S('Новый мир: творческий', 'New world: creative', 'Yeni dünya: yaratıcı'))),
    el('label.cw-small', S('Зерно мира (можно пусто): ', 'World seed (may be empty): ', 'Dünya tohumu: '), seedIn = el('input.cw-search', { maxlength: 24, style: { width: '9em' } })),
    el('button.cw-btn.small', { onclick: () => settingsMenu(startMenu) }, S('Настройки', 'Settings', 'Ayarlar')),
    PHONE() ? el('p.cw-small', S('Поверни телефон боком — так удобнее.', 'Turn your phone sideways — it is easier.', 'Telefonu yan çevir.')) : null,
    save ? el('p.cw-small.muted', S('Новый мир заменит сохранённый.', 'A new world replaces the saved one.', 'Yeni dünya kayıtlı olanın yerine geçer.')) : null);
  openScreen(panel, true);
  g.hud.style.display = 'none';
}
function begin() {
  const g = G;
  g.state = 'play'; g.loading = true; g.paused = false;
  g.stage.classList.remove('cw-menu');
  buildHud();
  goFull(true);
  showLoading();
  g.hudDirty = true;
  saveGame(true);
  if (!PHONE()) setTimeout(() => lock(), 50);
}
function goFull(on) {
  const g = G;
  if (on) {
    if (!g.home) { g.home = document.createComment('cw'); g.stage.before(g.home); }
    document.body.append(g.stage);
    g.stage.classList.add('cw-full'); document.body.classList.add('cw-noscroll');
  } else {
    g.stage.classList.remove('cw-full'); document.body.classList.remove('cw-noscroll');
    if (g.home && g.home.parentNode) { g.home.replaceWith(g.stage); g.home = null; }
  }
  resize();
}
function pause(quiet) {
  const g = G;
  if (g.state !== 'play' || g.uiOpen) return;
  g.paused = true;
  const panel = el('div.cw-panel.cw-pause', el('h2', S('Пауза', 'Paused', 'Duraklatıldı')),
    el('button.cw-btn.big', { onclick: () => { closeScreen(); if (!PHONE()) lock(); } }, S('Вернуться в игру', 'Back to the game', 'Oyuna dön')),
    el('div.cw-row2',
      el('button.cw-btn', { onclick: () => { g.mode = g.mode === 'creative' ? 'survival' : 'creative'; g.p.fly = false; g.hudDirty = true; closeScreen(); pause(); msg(g.mode === 'creative' ? S('Творческий режим', 'Creative mode', 'Yaratıcı mod') : S('Режим выживания', 'Survival mode', 'Hayatta kalma')); } }, g.mode === 'creative' ? S('Режим: творческий → выживание', 'Mode: creative → survival', 'Mod: yaratıcı → hayatta kalma') : S('Режим: выживание → творческий', 'Mode: survival → creative', 'Mod: hayatta kalma → yaratıcı')),
      el('button.cw-btn', { onclick: () => saveGame() }, S('Сохранить', 'Save', 'Kaydet'))),
    el('div.cw-row2',
      el('button.cw-btn', { onclick: () => settingsMenu(() => { closeScreen(); pause(); }) }, S('Настройки', 'Settings', 'Ayarlar')),
      el('button.cw-btn', { onclick: () => { closeScreen(); goHome(); } }, S('На точку появления', 'To the spawn point', 'Doğma noktasına'))),
    el('button.cw-btn', { onclick: () => { saveGame(true); closeScreen(); goFull(false); for (const ch of [...g.world.chunks.values()]) unloadChunk(ch); for (const m of g.mobs) removeMob(m); g.mobs = []; g.titan = null; g.world = null; g.worlds = null; startMenu(); } }, S('Сохранить и выйти в меню', 'Save and quit to the menu', 'Kaydet ve menüye çık')),
    el('p.cw-small', S(`День ${g.day} · добыто блоков: ${g.stats.mined} · побеждено мобов: ${g.stats.killed} · полётов пушкой: ${g.stats.launches}`, `Day ${g.day} · blocks mined: ${g.stats.mined} · mobs beaten: ${g.stats.killed} · cannon flights: ${g.stats.launches}`, `Gün ${g.day}`)));
  openScreen(panel, true);
  g.paused = true;
  void quiet;
}
function settingsMenu(back) {
  const g = G, s = g.settings;
  const save = () => { writeJSON(SET_KEY, s); g.rd = s.rd; g.camera.fov = s.fov; g.camera.updateProjectionMatrix(); };
  const range = (label, key, min, max, stepv, fmt) => { const out = el('b', fmt(s[key])); const inp = el('input', { type: 'range', min, max, step: stepv, value: s[key], oninput: e => { s[key] = +e.target.value; out.textContent = fmt(s[key]); save(); } }); return el('label.cw-set', el('span', label), inp, out); };
  const check = (label, key) => el('label.cw-set', el('input', { type: 'checkbox', checked: s[key] ? true : null, onchange: e => { s[key] = e.target.checked; save(); } }), el('span', label));
  let delBtn;
  const panel = el('div.cw-panel.cw-settings', el('h2', S('Настройки', 'Settings', 'Ayarlar')),
    range(S('Дальность прорисовки (чанки)', 'Render distance (chunks)', 'Görüş mesafesi'), 'rd', 2, 12, 1, v => v),
    range(S('Чувствительность мыши', 'Mouse sensitivity', 'Fare hassasiyeti'), 'sens', 0.2, 3, 0.1, v => v.toFixed(1)),
    range(S('Поле зрения', 'Field of view', 'Görüş alanı'), 'fov', 50, 100, 1, v => v + '°'),
    check(S('Автопрыжок на ступеньку', 'Auto-jump up steps', 'Otomatik zıplama'), 'autojump'),
    check(S('Мирный режим (без мобов)', 'Peaceful (no mobs)', 'Barışçıl'), 'peaceful'),
    check(S('Отладка (F3): FPS, координаты', 'Debug (F3): FPS, coordinates', 'Hata ayıklama (F3)'), 'debug'),
    el('div.cw-row2', delBtn = el('button.cw-btn.small', { onclick: () => { if (delBtn.dataset.sure) { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* fine */ } delBtn.textContent = S('Сохранение удалено', 'Save deleted', 'Kayıt silindi'); delete delBtn.dataset.sure; } else { delBtn.dataset.sure = '1'; delBtn.textContent = S('Точно удалить? Нажми ещё раз', 'Really delete? Press again', 'Emin misin? Tekrar bas'); } } }, S('Удалить сохранённый мир', 'Delete the saved world', 'Kayıtlı dünyayı sil')),
      el('button.cw-btn', { onclick: () => back() }, S('Готово', 'Done', 'Tamam'))));
  openScreen(panel, true);
}

// ===================================================================== input: keyboard, mouse with pointer lock, touch
function lock() { const g = G; if (!g || PHONE() || g.uiOpen || g.state !== 'play') return; try { const r = g.canvas.requestPointerLock && g.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not allowed here */ } }
let inputOff = null;
function setupInput() {
  const g = G, c = g.canvas;
  const isTyping = e => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  const kd = e => {
    if (!G || G !== g || g.state !== 'play' || isTyping(e)) return;
    if (!g.stage.classList.contains('cw-full') && !document.pointerLockElement && !g.stage.contains(document.activeElement)) return;
    const k = e.code;
    if (g.uiOpen) {
      if ((k === 'KeyE' || k === 'Escape') && !g.uiModal) { e.preventDefault(); closeScreen(); if (!PHONE()) lock(); }
      else if (k === 'Escape' && g.paused) { e.preventDefault(); closeScreen(); lock(); }
      return;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F3', 'F5'].includes(k) || (k.startsWith('Key') && !e.ctrlKey && !e.metaKey)) e.preventDefault();
    if (e.repeat) { g.keys[k] = true; return; }
    g.keys[k] = true;
    const p = g.p;
    if (k === 'Space') {
      const now = performance.now();
      const canFly = g.mode === 'creative' || (g.ab && g.ab.full);
      if (canFly && now - (g.lastSpace || 0) < 300) { p.fly = !p.fly; p.glide = false; g.lastSpace = 0; }
      else { g.lastSpace = now; if (!p.ground && !p.fly && !p.inWater && g.ab && g.ab.chest && !p.glide && p.vy < 2) { p.glide = true; snd('whoosh', 0.5); } else if (p.glide) p.glide = false; }
    }
    if (k === 'KeyW') { const now = performance.now(); g.wTap = now - (g.lastW || 0) < 280; g.lastW = now; }
    if (k === 'KeyE') openInventory(2);
    if (k === 'Escape') pause();
    if (k === 'KeyQ') dropHeld(e.ctrlKey);
    if (k === 'F3') { g.settings.debug = !g.settings.debug; writeJSON(SET_KEY, g.settings); }
    if (k === 'F5' || k === 'KeyV') { e.preventDefault(); g.view3 = ((g.view3 || 0) + 1) % 3; }
    if (k.startsWith('Digit')) { const n = +k.slice(5); if (n >= 1 && n <= 9) { g.inv.sel = n - 1; g.hudDirty = true; } }
  };
  const ku = e => { if (!G || G !== g) return; g.keys[e.code] = false; if (e.code === 'KeyW') g.wTap = false; };
  const md = e => {
    if (g.state !== 'play' || g.uiOpen) return;
    if (!document.pointerLockElement) { if (!PHONE()) lock(); return; }
    e.preventDefault();
    if (e.button === 0) { g.mouseL = true; g.mouseLPress = true; }
    if (e.button === 2) { g.mouseR = true; g.mouseRPress = true; g.useCd = 0; }
    if (e.button === 1) { const t = g.aim && g.aim.hit; if (t && g.mode === 'creative') { const b = BLOCKS[t.id]; const k = b.item; if (ITEMS[k]) { g.inv.slots[g.inv.sel] = mkStack(k, ITEMS[k].stack); g.hudDirty = true; } } }
  };
  const mu = e => { if (e.button === 0) g.mouseL = false; if (e.button === 2) g.mouseR = false; };
  const mm = e => {
    if (document.pointerLockElement !== c || g.state !== 'play' || g.uiOpen) return;
    const s = 0.0022 * g.settings.sens;
    g.p.yaw -= e.movementX * s; g.p.pitch = clamp(g.p.pitch - e.movementY * s, -1.55, 1.55);
  };
  const wh = e => { if (g.state !== 'play' || g.uiOpen || !document.pointerLockElement) return; e.preventDefault(); g.inv.sel = (g.inv.sel + (e.deltaY > 0 ? 1 : 8)) % 9; g.hudDirty = true; };
  const plc = () => { if (!G || G !== g) return; if (document.pointerLockElement !== c && g.state === 'play' && !g.uiOpen && !g.dying && !PHONE()) pause(); g.mouseL = g.mouseR = false; };
  const ctx = e => { if (g.stage.contains(e.target)) e.preventDefault(); };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  c.addEventListener('mousedown', md); addEventListener('mouseup', mu); addEventListener('mousemove', mm);
  c.addEventListener('wheel', wh, { passive: false });
  document.addEventListener('pointerlockchange', plc);
  addEventListener('contextmenu', ctx);
  const blur = () => { g.keys = {}; g.mouseL = g.mouseR = false; };
  addEventListener('blur', blur);
  inputOff = () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('mouseup', mu); removeEventListener('mousemove', mm); document.removeEventListener('pointerlockchange', plc); removeEventListener('contextmenu', ctx); removeEventListener('blur', blur); };
}
function teardownInput() { if (inputOff) inputOff(); inputOff = null; }
function dropHeld(all) {
  const g = G, st = held(); if (!st || st.away) return;
  const n = all ? st.n : 1;
  dropItem({ ...st, n }, g.p.x, g.p.y + 1.4, g.p.z, true);
  st.n -= n; if (st.n <= 0) g.inv.slots[g.inv.sel] = null; g.hudDirty = true;
}
function setupTouch() {
  const g = G, L = g.touchLayer;
  const btn = (cls, label, down, up) => { const b = el('button.cw-tb.' + cls, { type: 'button' }, label); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); down(e); }); const end = e => { e.preventDefault(); b.classList.remove('on'); up && up(e); }; b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('pointerleave', end); return b; };
  const stick = el('div.cw-stick', el('i'));
  const jump = btn('jump', '⤒', () => { g.tJump = true; const now = performance.now(); const p = g.p; const canFly = g.mode === 'creative' || (g.ab && g.ab.full); if (canFly && now - (g.lastTJ || 0) < 320) { p.fly = !p.fly; g.lastTJ = 0; } else { g.lastTJ = now; if (!p.ground && !p.fly && g.ab && g.ab.chest && !p.glide && p.vy < 2) p.glide = true; else if (p.glide) p.glide = false; } }, () => { g.tJump = false; });
  const sneak = btn('sneak', '⤓', () => { g.tSneak = true; }, () => { g.tSneak = false; });
  const brk = btn('brk', '⛏', () => { g.touchDir = null; g.mouseL = true; g.mouseLPress = true; }, () => { g.mouseL = false; });
  const plc = btn('plc', '▣', () => { g.touchDir = null; g.mouseR = true; g.mouseRPress = true; g.useCd = 0; }, () => { g.mouseR = false; });
  const inv = btn('inv', '🎒', () => openInventory(2));
  const menu = btn('menu', '❚❚', () => pause());
  const run = btn('run', '»', () => { g.tSprint = !g.tSprint; run.classList.toggle('lit', g.tSprint); });
  const drop = btn('drop', '⇣', () => dropHeld(false));
  const view = btn('view', '👁', () => { g.view3 = ((g.view3 || 0) + 1) % 3; });
  L.append(stick, jump, sneak, brk, plc, inv, menu, run, drop, view);
  // the stick: where the left thumb lands
  let sid = null, sx = 0, sy = 0;
  const look = new Map();
  const canvas = g.canvas;
  const P = e => { const r = g.stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r]; };
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || g.state !== 'play' || g.uiOpen) return;
    e.preventDefault();
    const [x, y, r] = P(e);
    if (x < r.width * 0.38 && y > r.height * 0.35 && sid == null) { sid = e.pointerId; sx = x; sy = y; stick.style.left = (x - 55) + 'px'; stick.style.top = (y - 55) + 'px'; stick.classList.add('on'); g.stick = { x: 0, y: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* a synthetic touch */ } return; }
    look.set(e.pointerId, { x, y, x0: x, y0: y, t: performance.now(), moved: 0, hold: null });
    try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* a synthetic touch */ }
    const L2 = look.get(e.pointerId);
    L2.hold = setTimeout(() => { if (L2.moved < 12) { L2.breaking = true; g.touchDir = rayAt(L2.x, L2.y); g.mouseL = true; g.mouseLPress = true; } }, 330);
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') return;
    const [x, y] = P(e);
    if (e.pointerId === sid) { let dx = x - sx, dy = y - sy; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx = dx / d * m; dy = dy / d * m; } stick.firstChild.style.transform = `translate(${dx}px, ${dy}px)`; g.stick = { x: dx / m, y: -dy / m }; if (-dy / m > 0.95) g.tSprintStick = true; return; }
    const L2 = look.get(e.pointerId); if (!L2) return;
    const dx = x - L2.x, dy = y - L2.y; L2.x = x; L2.y = y; L2.moved += Math.abs(dx) + Math.abs(dy);
    if (L2.breaking) { g.touchDir = rayAt(x, y); return; }
    if (L2.moved > 12) { clearTimeout(L2.hold); const s = 0.0055 * g.settings.sens; g.p.yaw -= dx * s; g.p.pitch = clamp(g.p.pitch - dy * s, -1.55, 1.55); }
  });
  const end = e => {
    if (e.pointerType === 'mouse') return;
    if (e.pointerId === sid) { sid = null; g.stick = null; stick.classList.remove('on'); stick.firstChild.style.transform = ''; return; }
    const L2 = look.get(e.pointerId); if (!L2) return;
    clearTimeout(L2.hold); look.delete(e.pointerId);
    if (L2.breaking) { g.mouseL = false; g.touchDir = null; return; }
    if (L2.moved < 12 && performance.now() - L2.t < 330 && e.type === 'pointerup') {
      // a tap: hit the creature there, or use / place at the finger
      g.touchDir = rayAt(L2.x, L2.y);
      const t = target(g.touchDir);
      if (t.mob && (!t.hit || t.mob.t <= t.hit.t)) attack(t.mob.m);
      else use(t);
      g.touchDir = null;
    }
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
}
function rayAt(x, y) {
  const g = G, r = g.stage.getBoundingClientRect();
  const v = new THREE.Vector3((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1, 0.5).unproject(g.camera).sub(g.camera.position).normalize();
  return [v.x, v.y, v.z];
}

// ===================================================================== the look of the page (scoped to .cw-)
function injectStyle() {
  if (document.getElementById('cw-style')) return;
  const css = `
.cw-stage{position:relative;width:100%;height:min(72vh,720px);min-height:320px;background:#0b0d16;border-radius:10px;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none;outline:none;--cw-slot:clamp(30px,4.4vw,44px)}
.cw-stage.cw-full{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;border-radius:0;z-index:9999;min-height:0}
body.cw-noscroll{overflow:hidden}
.cw-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.cw-stage.cw-menu{background:radial-gradient(ellipse at 50% 120%,#3b2a6e 0%,#141633 55%,#05060f 100%)}
.cw-stage.cw-menu .cw-canvas{visibility:hidden}
.cw-stage.cw-menu:before{content:'';position:absolute;inset:0;background-image:radial-gradient(1px 1px at 12% 20%,#fff,transparent),radial-gradient(1px 1px at 72% 12%,#fff,transparent),radial-gradient(1.5px 1.5px at 40% 35%,#cfc8ff,transparent),radial-gradient(1px 1px at 85% 45%,#fff,transparent),radial-gradient(1px 1px at 25% 60%,#fff,transparent),radial-gradient(1.5px 1.5px at 60% 70%,#fff,transparent),radial-gradient(1px 1px at 90% 80%,#cfc8ff,transparent),radial-gradient(1px 1px at 8% 85%,#fff,transparent);opacity:.8}
.cw-hud,.cw-touch{position:absolute;inset:0;pointer-events:none;font-family:'Press Start 2P',ui-monospace,monospace;color:#fff}
.cw-screen{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(6,8,18,.55);z-index:5;overflow:auto;padding:10px;box-sizing:border-box}
.cw-panel{background:#1d1f2e;border:3px solid #4a4f6e;box-shadow:0 0 0 3px #0c0d14,0 10px 40px rgba(0,0,0,.6);color:#eef;padding:14px 16px;border-radius:6px;max-width:min(96%,760px);max-height:calc(100% - 8px);overflow:auto;box-sizing:border-box;font:14px/1.4 'Golos Text',system-ui,sans-serif}
.cw-panel h2{font-family:'Press Start 2P',monospace;font-size:16px;margin:4px 0 10px;color:#ffe28a;text-align:center}
.cw-panel h3{font-size:13px;margin:0 0 8px;color:#cfd3ff}
.cw-start{text-align:center;display:flex;flex-direction:column;gap:8px;align-items:center}
.cw-logo{width:64px;height:64px;image-rendering:pixelated}
.cw-btn{font:inherit;font-weight:600;background:#3b3f5c;color:#fff;border:2px solid #6c71a0;border-bottom-color:#23253a;border-right-color:#23253a;padding:8px 14px;border-radius:4px;cursor:pointer;min-height:38px}
.cw-btn:hover{background:#4c5280}.cw-btn.big{font-size:16px;padding:10px 22px;background:#5b3fb0}.cw-btn.big:hover{background:#6d50c8}
.cw-btn.small{font-size:12px;padding:5px 10px;min-height:30px}.cw-btn.on{background:#7a5bd6}
.cw-row2{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.cw-small{font-size:12px;color:#b9bdd8}.cw-panel .muted{opacity:.7}
.cw-search{font:inherit;background:#0f1020;color:#fff;border:2px solid #4a4f6e;border-radius:4px;padding:5px 8px}
.cw-set{display:flex;align-items:center;gap:8px;margin:6px 0;font-size:13px}.cw-set span{flex:1}.cw-set input[type=range]{flex:1.2}
.cw-slot{width:var(--cw-slot);height:var(--cw-slot);background:#8b8b8b;border:2px solid;border-color:#373737 #fff #fff #373737;position:relative;box-sizing:border-box;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer}
.cw-slot img{width:78%;height:78%;image-rendering:pixelated;object-fit:cover;object-position:top;pointer-events:none}
.cw-slot .cw-n{position:absolute;right:2px;bottom:0;font:10px 'Press Start 2P',monospace;color:#fff;text-shadow:2px 2px 0 #3f3f3f;pointer-events:none}
.cw-slot .cw-dur{position:absolute;left:10%;bottom:3px;height:3px;pointer-events:none}
.cw-slot.cw-ench img{filter:drop-shadow(0 0 3px #c77dff) brightness(1.15)}
.cw-slot.cw-away img{opacity:.25}
.cw-slot .cw-ghost{position:absolute;inset:15%;width:70%;height:70%;opacity:.35}
.cw-noimg{font-size:9px;color:#222}
.cw-grid{display:grid;gap:0;margin:4px 0}
.cw-hotgrid{margin-top:8px}
.cw-out .cw-slot{width:calc(var(--cw-slot)*1.25);height:calc(var(--cw-slot)*1.25)}
.cw-inv{display:flex;flex-direction:column;align-items:center}
.cw-invlabel{font-size:12px;color:#cfd3ff;align-self:flex-start;margin-top:4px}
.cw-invtools{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;justify-content:center}
.cw-top{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;justify-content:center}
.cw-craftrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cw-arrow{font-size:22px;color:#cfd3ff}
.cw-stats{font-size:12px;color:#dfe;align-self:center}
.cw-book{display:flex;flex-wrap:wrap;max-width:calc(var(--cw-slot)*9);max-height:calc(var(--cw-slot)*2.2);overflow:auto;margin-top:4px}
.cw-book .cw-slot{background:#6f7a63}
.cw-cursor{position:absolute;pointer-events:none;transform:translate(-50%,-50%);z-index:9}
.cw-cursor .cw-slot{background:none;border:none}
.cw-creative{width:min(100%,680px)}
.cw-ctop{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px}
.cw-tabs{display:flex;gap:4px;flex-wrap:wrap}.cw-tab{font:12px inherit;background:#2c2f47;color:#fff;border:1px solid #555a80;border-radius:4px;padding:4px 8px;cursor:pointer}.cw-tab.on{background:#6d50c8}
.cw-catalog{display:grid;grid-template-columns:repeat(auto-fill,var(--cw-slot));max-height:34vh;overflow:auto;background:#141523;padding:4px;border-radius:4px}
.cw-crow{display:flex;gap:10px;align-items:center;margin-top:6px}.cw-trashbox{display:flex;flex-direction:column;align-items:center;font-size:11px}
.cw-furnace{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.cw-fcol{display:flex;flex-direction:column;align-items:center;gap:4px}
.cw-flame{width:16px;height:16px;background:linear-gradient(#ffe066,#ff6a00);border-radius:50% 50% 30% 30%;transform-origin:bottom}
.cw-progress{width:70px;height:10px;background:#333;border:2px solid #555}.cw-progress i{display:block;height:100%;background:#fff;width:0}
.cw-cannon{text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px}.cw-cannon img{width:56px;image-rendering:pixelated}
.cw-wish{text-align:center;min-width:min(90%,420px)}.cw-scanbox{position:relative;display:inline-block}
.cw-beam{position:absolute;left:-4px;right:-4px;height:4px;background:linear-gradient(90deg,transparent,#d9b3ff,#fff,#d9b3ff,transparent);box-shadow:0 0 14px #b57cff;top:0}
.cw-scan .cw-slot{filter:saturate(.7)}
.cw-wishout{display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:8px}
.cw-hud .cw-cross{position:absolute;left:50%;top:50%;width:18px;height:18px;transform:translate(-50%,-50%);mix-blend-mode:difference}
.cw-cross:before,.cw-cross:after{content:'';position:absolute;background:#fff}.cw-cross:before{left:8px;top:0;width:2px;height:18px}.cw-cross:after{top:8px;left:0;height:2px;width:18px}
.cw-bottom{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center}
.cw-hotbar{display:flex;pointer-events:auto;background:rgba(0,0,0,.35)}
.cw-hotbar .cw-slot{background:rgba(60,60,60,.55);border:2px solid #222}
.cw-hotbar .cw-slot.cw-sel{border:3px solid #fff;box-shadow:0 0 0 2px #000}
.cw-bars{display:flex;justify-content:space-between;width:calc(var(--cw-slot)*9);gap:4px}
.cw-left,.cw-right{display:flex;flex-direction:column;gap:1px}.cw-right{align-items:flex-end}
.cw-row{display:flex;height:calc(var(--cw-slot)*.36);gap:1px}.cw-row img{height:100%;image-rendering:pixelated}
.cw-row img.half{clip-path:inset(0 50% 0 0)}.cw-food img.half{clip-path:inset(0 0 0 50%)}
.cw-food{flex-direction:row}
.cw-xp{width:calc(var(--cw-slot)*9);height:6px;background:#111;border:1px solid #000;margin:2px 0;position:relative}.cw-xp i{display:block;height:100%;background:#7dff3a;width:0}.cw-xp b{position:absolute;left:50%;top:-14px;transform:translateX(-50%);font-size:10px;color:#7dff3a;text-shadow:1px 1px 0 #000}
.cw-msgs{position:absolute;left:8px;bottom:calc(var(--cw-slot)*2.4);max-width:60%;font:12px/1.5 'Golos Text',system-ui,sans-serif}
.cw-msgs div{background:rgba(0,0,0,.45);padding:2px 8px;margin-top:2px;border-radius:3px}
.cw-name{position:absolute;left:50%;bottom:calc(var(--cw-slot)*2.3);transform:translateX(-50%);font:12px 'Golos Text',system-ui,sans-serif;text-shadow:1px 1px 0 #000;transition:opacity .5s}
.cw-debug{position:absolute;left:6px;top:6px;margin:0;font:11px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.45);padding:4px 6px;white-space:pre}
.cw-flash{position:absolute;inset:0}
.cw-rad{position:absolute;right:10px;top:40%;font-size:13px;color:#7dff3a;text-shadow:0 0 6px #3f0}
.cw-goal{position:absolute;left:8px;top:8px;max-width:min(60%,420px);font:12px/1.4 'Golos Text',system-ui,sans-serif;background:rgba(0,0,0,.4);padding:4px 8px;border-radius:4px;color:#ffe9a8;text-shadow:1px 1px 0 #000}
.cw-mode{position:absolute;right:8px;top:8px;font-size:10px;color:#ffe28a;text-shadow:1px 1px 0 #000}
.cw-boss{position:absolute;left:50%;top:40px;transform:translateX(-50%);text-align:center;font-size:11px}.cw-bossbar{width:min(60vw,360px);height:8px;background:#311;border:1px solid #000}.cw-bossbar i{display:block;height:100%;background:#b145ff}
.cw-floats{position:absolute;inset:0}.cw-float{position:absolute;transform:translate(-50%,-50%);font:bold 13px 'Golos Text',system-ui,sans-serif;text-shadow:1px 1px 0 #000;white-space:nowrap}
.cw-touch{display:none}
@media (pointer:coarse){.cw-touch{display:block}.cw-stage{--cw-slot:clamp(30px,8.4vmin,46px)}}
.cw-tb{position:absolute;pointer-events:auto;width:58px;height:58px;border-radius:50%;border:2px solid rgba(255,255,255,.45);background:rgba(20,20,40,.35);color:#fff;font-size:22px;display:flex;align-items:center;justify-content:center;touch-action:none;-webkit-tap-highlight-color:transparent;padding:0}
.cw-tb.on,.cw-tb.lit{background:rgba(160,120,255,.55)}
.cw-tb.jump{right:18px;bottom:calc(var(--cw-slot)*1.9 + 18px);width:72px;height:72px}
.cw-tb.sneak{right:96px;bottom:calc(var(--cw-slot)*1.9 + 8px);width:48px;height:48px;font-size:18px}
.cw-tb.brk{right:18px;bottom:calc(var(--cw-slot)*1.9 + 100px)}
.cw-tb.plc{right:84px;bottom:calc(var(--cw-slot)*1.9 + 78px)}
.cw-tb.inv{right:12px;top:40px;width:46px;height:46px;font-size:18px;border-radius:8px}
.cw-tb.menu{right:12px;top:-6px;width:40px;height:40px;font-size:13px;border-radius:8px;top:2px}
.cw-tb.run{left:16px;top:42%;width:44px;height:44px;font-size:18px}
.cw-tb.drop{right:64px;top:40px;width:40px;height:40px;font-size:16px;border-radius:8px}
.cw-tb.view{right:108px;top:40px;width:40px;height:40px;font-size:16px;border-radius:8px}
.cw-stick{position:absolute;width:110px;height:110px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);display:none}
.cw-stick.on{display:block}.cw-stick i{position:absolute;left:35px;top:35px;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.5)}
.cw-load b{color:#ffe28a}
body.cw-noscroll .show-offer{display:none!important}
.cw-death h2{color:#ff6b6b}
@media (max-width:520px){.cw-panel{padding:10px;font-size:13px}.cw-panel h2{font-size:13px}}
`;
  document.head.append(el('style#cw-style', css));
}
