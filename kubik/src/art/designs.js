// Kubik's original artwork, generated from code: the emblem (a pixel cube with a spark),
// the startup screen (red–violet, "DanMarkGD 2050" on the left), pack icons and texture-pack art.
import { Raster, hex, mix, ramp, rng, valueNoise } from './raster.js';
import { measureText } from './font.js';

export const PALETTES = {
  brand: {
    name: 'Crimson Violet',
    left: hex('#e3245c'), mid: hex('#a8237f'), right: hex('#6a2bb5'), deep: hex('#1c0727'),
    top: hex('#ff9bc4'), faceL: hex('#e3245c'), faceR: hex('#6a2bb5'), edge: hex('#2a0838'),
    ink: hex('#fff2f8'), accent: hex('#ffd36b'),
  },
  frost: {
    name: 'Deep Freeze',
    left: hex('#7fd8ff'), mid: hex('#3d8fe0'), right: hex('#4a3fb8'), deep: hex('#0a1630'),
    top: hex('#effbff'), faceL: hex('#8fdcff'), faceR: hex('#3f6fd8'), edge: hex('#0b2147'),
    ink: hex('#ffffff'), accent: hex('#c9f2ff'),
  },
  cosmic: {
    name: 'Cosmic',
    left: hex('#c2185b'), mid: hex('#5b1a8c'), right: hex('#1f1660'), deep: hex('#07040f'),
    top: hex('#ffd36b'), faceL: hex('#c2185b'), faceR: hex('#3b1a8c'), edge: hex('#07040f'),
    ink: hex('#fff7e0'), accent: hex('#ffd36b'),
  },
};

export function palette(name) {
  return PALETTES[name] ?? PALETTES.brand;
}

/** The Kubik emblem: an isometric cube with a four-point spark. */
export function drawEmblem(r, x, y, s, pal) {
  const cx = x + s / 2;
  const w = s * 0.82;
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const q = w / 4;
  const h = s * 0.88;
  const yt = y + (s - h) / 2;
  const side = h - 2 * q;
  const P = (px, py) => [Math.round(px), Math.round(py)];
  const topFace = [P(cx, yt), P(x1, yt + q), P(cx, yt + 2 * q), P(x0, yt + q)];
  const leftFace = [P(x0, yt + q), P(cx, yt + 2 * q), P(cx, yt + 2 * q + side), P(x0, yt + q + side)];
  const rightFace = [P(cx, yt + 2 * q), P(x1, yt + q), P(x1, yt + q + side), P(cx, yt + 2 * q + side)];

  r.poly(leftFace, pal.faceL);
  r.poly(rightFace, pal.faceR);
  r.poly(topFace, pal.top);

  // Facet stripes give the faces a crafted, pixel look.
  const stripe = Math.max(1, Math.round(s / 24));
  for (let i = 1; i <= 2; i++) {
    const t = i / 3;
    const ly = yt + q + side * t;
    r.line(Math.round(x0 + stripe), Math.round(ly + q * 0.0), Math.round(cx - stripe), Math.round(ly + q), mix(pal.faceL, pal.edge, 0.25));
    r.line(Math.round(cx + stripe), Math.round(ly + q), Math.round(x1 - stripe), Math.round(ly), mix(pal.faceR, pal.edge, 0.3));
  }
  const edge = (pts) => {
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      r.line(ax, ay, bx, by, pal.edge);
    }
  };
  edge(leftFace);
  edge(rightFace);
  edge(topFace);
  // Highlight along the top-left edge.
  r.line(P(x0, yt + q)[0] + 1, P(x0, yt + q)[1], P(cx, yt)[0], P(cx, yt)[1] + 1, mix(pal.top, hex('#ffffff'), 0.6));

  // Spark.
  const sx = Math.round(x1 - s * 0.02);
  const sy = Math.round(yt + s * 0.02);
  const arm = Math.max(2, Math.round(s / 9));
  const glow = mix(pal.accent, hex('#ffffff'), 0.4);
  for (let i = -arm; i <= arm; i++) {
    const a = 255 - Math.round((Math.abs(i) / (arm + 1)) * 200);
    r.blend(sx + i, sy, [...glow.slice(0, 3), a]);
    r.blend(sx, sy + i, [...glow.slice(0, 3), a]);
  }
  r.rect(sx - 1, sy - 1, 3, 3, [...pal.accent.slice(0, 3), 200]);
  r.set(sx, sy, hex('#ffffff'));
  return r;
}

/** Red–violet background that fades to the edge colour (edge must equal pixel 0,0). */
export function paintBackground(r, pal, seed = 7) {
  const noise = rng(seed);
  const jitter = Array.from({ length: Math.ceil(r.w / 2) * Math.ceil(r.h / 2) }, () => (noise() - 0.5) * 10);
  return r.map((x, y) => {
    const u = x / (r.w - 1);
    const v = y / (r.h - 1);
    const base = ramp([[0, pal.left], [0.5, pal.mid], [1, pal.right]], u * 0.8 + v * 0.2);
    const ex = Math.abs(u - 0.5) * 2;
    const ey = Math.abs(v - 0.45) / 0.55;
    const e = Math.max(ex, ey);
    const vignette = e <= 0.62 ? 0 : Math.min(1, ((e - 0.62) / 0.38) ** 1.6);
    const j = jitter[(y >> 1) * Math.ceil(r.w / 2) + (x >> 1)];
    const lit = base.map((c, i) => (i < 3 ? Math.max(0, Math.min(255, c + j)) : 255));
    const border = x === 0 || y === 0 || x === r.w - 1 || y === r.h - 1;
    return border ? pal.deep : mix(lit, pal.deep, vignette);
  });
}

function centredText(r, text, cx, y, scale, color, shadow) {
  const w = measureText(text, scale);
  r.text(text, Math.round(cx - w / 2), y, { scale, color, shadow });
}

/**
 * Startup screen shown by the game while it loads (replaces the game's startup logo locally,
 * through the built-in decorative mod). Left: the author's name, right: the launcher's name.
 * @param {256|128} size  Beta 1.8+ and releases use 256, older Alpha/Beta use 128.
 */
export function startupScreen(size = 256, pal = PALETTES.brand) {
  const r = new Raster(size, size);
  paintBackground(r, pal);
  const k = size / 256;
  const emblem = Math.round(92 * k);
  drawEmblem(r, Math.round(size / 2 - emblem / 2), Math.round(20 * k), emblem, pal);
  const shadow = [20, 4, 30, 170];
  const small = Math.max(1, Math.round(2 * k));
  const big = Math.max(2, Math.round(3 * k));
  const y1 = Math.round(142 * k);
  const y2 = y1 + 7 * small + Math.round(8 * k);
  // Left column: the author.
  centredText(r, 'DanMarkGD', size * 0.27, y1, small, pal.ink, shadow);
  centredText(r, '2050', size * 0.27, y2, big, pal.accent, shadow);
  // Right column: the launcher.
  centredText(r, 'KUBIK', size * 0.73, y1 - Math.round(2 * k), big, pal.ink, shadow);
  centredText(r, 'LAUNCHER', size * 0.73, y1 + 7 * big + Math.round(6 * k), small, pal.top, shadow);
  // Divider between the columns.
  for (let y = y1 - Math.round(6 * k); y < y2 + 7 * big + Math.round(4 * k); y++) {
    r.blend(Math.round(size / 2), y, [255, 255, 255, 70]);
  }
  return r;
}

/** Square icon for packs (pack.png) and the launcher. */
export function packIcon(pal = PALETTES.brand, size = 128) {
  const r = new Raster(size, size);
  paintBackground(r, pal, 11);
  const s = Math.round(size * 0.74);
  drawEmblem(r, Math.round((size - s) / 2), Math.round((size - s) / 2), s, pal);
  return r;
}

/** 16×16 menu background tile (gui/background.png in old versions). */
export function menuTile(pal = PALETTES.brand, seed = 3) {
  const r = new Raster(16, 16);
  const n = valueNoise(seed, 4);
  const rand = rng(seed + 1);
  r.map((x, y) => {
    const t = n(x / 4, y / 4);
    const base = ramp([[0, pal.deep], [0.5, pal.mid], [1, pal.left]], 0.25 + t * 0.6);
    return mix(base, [255, 255, 255, 255], 0.18);
  });
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(rand() * 16);
    const y = Math.floor(rand() * 16);
    r.set(x, y, mix(pal.top, [255, 255, 255, 255], 0.4));
  }
  return r;
}

/** Sun texture: drawn on black, because old versions add it to the sky. */
export function sun(pal = PALETTES.brand) {
  const r = new Raster(32, 32, [0, 0, 0, 255]);
  const core = mix(pal.accent, hex('#ffffff'), 0.35);
  r.map((x, y) => {
    const d = Math.hypot(x - 15.5, y - 15.5);
    if (d < 7) return core;
    if (d < 9) return mix(core, pal.left, 0.35);
    if (d < 14) return mix([0, 0, 0, 255], pal.left, Math.max(0, 0.55 - (d - 9) / 10));
    return null;
  });
  return r;
}

function moonDisc(r, ox, oy, phase, pal) {
  // phase 0 = full, 4 = new; lit part shrinks from one side and grows from the other.
  const lit = mix(pal.top, hex('#ffffff'), 0.5);
  const shade = mix(pal.right, [0, 0, 0, 255], 0.55);
  const k = [1, 0.5, 0, -0.5, -1, -0.5, 0, 0.5][phase];
  const waxing = phase > 4;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dx = (x - 15.5) / 10;
    const dy = (y - 15.5) / 10;
    if (dx * dx + dy * dy > 1) continue;
    const limit = Math.sqrt(Math.max(0, 1 - dy * dy));
    const term = limit * k;
    const isLit = phase === 0 ? true : phase === 4 ? false
      : waxing ? dx > -term : dx < term;
    r.set(ox + x, oy + y, isLit ? lit : shade);
  }
}

export function moonPhases(pal = PALETTES.brand) {
  const r = new Raster(128, 64, [0, 0, 0, 255]);
  for (let p = 0; p < 8; p++) moonDisc(r, (p % 4) * 32, Math.floor(p / 4) * 32, p, pal);
  return r;
}

export function moon(pal = PALETTES.brand) {
  const r = new Raster(32, 32, [0, 0, 0, 255]);
  moonDisc(r, 0, 0, 0, pal);
  return r;
}

/** Cloud map: opaque where there is a cloud, transparent elsewhere. */
export function clouds(seed = 5, tint = [255, 255, 255, 255]) {
  const r = new Raster(256, 256);
  const big = valueNoise(seed, 16);
  const small = valueNoise(seed + 9, 64);
  return r.map((x, y) => {
    const v = big(x / 16, y / 16) * 0.75 + small(x / 4, y / 4) * 0.25;
    return v > 0.62 ? tint : [0, 0, 0, 0];
  });
}
