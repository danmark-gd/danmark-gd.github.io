// A tiny RGBA pixel canvas that works the same in the browser and in Node.
// All of Kubik's pictures (loading screen, pack icons, texture-pack art) are drawn with it,
// so every image is original and generated from code.
import { drawText, measureText } from './font.js';

export function hex(value, alpha = 255) {
  const s = value.replace('#', '');
  const n = parseInt(s.length === 3 ? s.replace(/./g, (c) => c + c) : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha];
}

export function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [0, 1, 2, 3].map((i) => Math.round(a[i] + (b[i] - a[i]) * k));
}

/** Multi-stop gradient: stops = [[t, color], ...] sorted by t. */
export function ramp(stops, t) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1];
      const [t1, c1] = stops[i];
      return mix(c0, c1, (t - t0) / (t1 - t0 || 1));
    }
  }
  return stops[stops.length - 1][1];
}

/** Deterministic PRNG so generated art is identical on every build. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 2D value noise in [0, 1], tileable with the given period. */
export function valueNoise(seed, period) {
  const r = rng(seed);
  const grid = Array.from({ length: period * period }, () => r());
  const at = (x, y) => grid[((y % period) + period) % period * period + (((x % period) + period) % period)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return a + (b - a) * fy;
  };
}

export class Raster {
  constructor(w, h, fill) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
    if (fill) this.fill(fill);
  }

  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    const i = (y * this.w + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  set(x, y, c) {
    if (!this.inside(x, y)) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = c[3] ?? 255;
  }

  /** Source-over blending. */
  blend(x, y, c) {
    if (!this.inside(x, y)) return;
    const a = (c[3] ?? 255) / 255;
    if (a >= 1) return this.set(x, y, c);
    if (a <= 0) return;
    const i = (y * this.w + x) * 4;
    const da = this.data[i + 3] / 255;
    const oa = a + da * (1 - a);
    for (let k = 0; k < 3; k++) {
      this.data[i + k] = Math.round((c[k] * a + this.data[i + k] * da * (1 - a)) / (oa || 1));
    }
    this.data[i + 3] = Math.round(oa * 255);
  }

  fill(c) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, c);
    return this;
  }

  map(fn) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = fn(x, y, this.get(x, y));
      if (c) this.set(x, y, c);
    }
    return this;
  }

  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.blend(i, j, c);
    return this;
  }

  /** Filled polygon (pixel centres, even-odd rule). */
  poly(points, c) {
    const ys = points.map((p) => p[1]);
    const y0 = Math.max(0, Math.floor(Math.min(...ys)));
    const y1 = Math.min(this.h - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5;
      const xs = [];
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[(i + 1) % points.length];
        if ((ay <= py && by > py) || (by <= py && ay > py)) xs.push(ax + ((py - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) this.blend(x, y, c);
      }
    }
    return this;
  }

  line(x0, y0, x1, y1, c) {
    let dx = Math.abs(x1 - x0);
    let dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.blend(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  }

  text(str, x, y, opts = {}) {
    drawText(this, str, x, y, opts);
    return this;
  }

  textWidth(str, scale = 1) {
    return measureText(str, scale);
  }

  /** Paste another raster with blending. */
  draw(src, ox, oy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) this.blend(ox + x, oy + y, src.get(x, y));
    return this;
  }

  scaled(factor) {
    const out = new Raster(this.w * factor, this.h * factor);
    for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
      out.set(x, y, this.get(Math.floor(x / factor), Math.floor(y / factor)));
    }
    return out;
  }

  /** Browser only: ImageData for drawing previews on a <canvas>. */
  toImageData() {
    return new ImageData(new Uint8ClampedArray(this.data), this.w, this.h);
  }
}
