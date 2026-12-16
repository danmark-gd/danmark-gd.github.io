// pack.mcmeta handling for resource packs and data packs (Java Edition 1.6+ / 1.13+).
// The 26.4 numbers come from the "pack_version" block of the 26.4 client's version.json.

export const CURRENT = {
  version: '26.4',
  drop: 'Deep Freeze',
  resource: 104,
  data: 129,
};

/** Versions per format number, for display. Only numbers we are sure about are listed. */
const RESOURCE_FORMATS = {
  1: '1.6.1–1.8.9', 2: '1.9–1.10.2', 3: '1.11–1.12.2', 4: '1.13–1.14.4', 5: '1.15–1.16.1',
  6: '1.16.2–1.16.5', 7: '1.17.x', 8: '1.18.x', 9: '1.19–1.19.2', 12: '1.19.3', 13: '1.19.4',
  15: '1.20–1.20.1', 18: '1.20.2', 22: '1.20.3–1.20.4', 32: '1.20.5–1.20.6', 34: '1.21–1.21.1',
  104: '26.4',
};
const DATA_FORMATS = {
  4: '1.13–1.14.4', 5: '1.15–1.16.1', 6: '1.16.2–1.16.5', 7: '1.17.x', 8: '1.18–1.18.1', 9: '1.18.2',
  10: '1.19–1.19.3', 12: '1.19.4', 15: '1.20–1.20.1', 18: '1.20.2', 26: '1.20.3–1.20.4',
  41: '1.20.5–1.20.6', 48: '1.21–1.21.1', 57: '1.21.2–1.21.3', 61: '1.21.4', 71: '1.21.5',
  80: '1.21.6', 81: '1.21.7–1.21.8', 88: '1.21.9–1.21.10', 94: '1.21.11', 101: '26.1–26.1.2',
  107: '26.2', 121: '26.3', 129: '26.4',
};

export function formatLabel(kind, n) {
  const table = kind === 'data' ? DATA_FORMATS : RESOURCE_FORMATS;
  return table[n] ? `для ${table[n]}` : `формат ${n}`;
}

function major(v) {
  if (Array.isArray(v)) return Number(v[0]);
  if (typeof v === 'number') return Math.trunc(v);
  if (typeof v === 'string' && v.trim() !== '') return Math.trunc(Number(v));
  return NaN;
}

function rangeOf(supported) {
  if (supported == null) return null;
  if (typeof supported === 'number') return [supported, supported];
  if (Array.isArray(supported) && supported.length === 2) return [major(supported[0]), major(supported[1])];
  if (typeof supported === 'object') {
    const lo = major(supported.min_inclusive);
    const hi = major(supported.max_inclusive);
    if (Number.isFinite(lo) && Number.isFinite(hi)) return [lo, hi];
  }
  return null;
}

function descriptionText(d) {
  if (d == null) return '';
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) return d.map(descriptionText).join('');
  if (typeof d === 'object') return (d.text ?? d.translate ?? '') + descriptionText(d.extra);
  return String(d);
}

/**
 * Reads pack.mcmeta in any of its historical shapes:
 * "pack_format" (1.6+), "supported_formats" (1.20.2+), "min_format"/"max_format" (25w31a+).
 * @returns {{description: string, min: number, max: number} | null}
 */
export function parsePackMeta(text) {
  let json;
  try {
    json = typeof text === 'string' ? JSON.parse(text.replace(/^﻿/, '')) : text;
  } catch {
    return null;
  }
  const pack = json?.pack;
  if (!pack || typeof pack !== 'object') return null;
  let min = major(pack.min_format);
  let max = major(pack.max_format);
  const legacy = major(pack.pack_format);
  const supported = rangeOf(pack.supported_formats);
  if (!Number.isFinite(min) && !Number.isFinite(max)) {
    if (supported) [min, max] = supported;
    else if (Number.isFinite(legacy)) [min, max] = [legacy, legacy];
  } else {
    if (!Number.isFinite(min)) min = max;
    if (!Number.isFinite(max)) max = min;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return { description: descriptionText(pack.description), min: Math.min(min, max), max: Math.max(min, max) };
}

export function supportsFormat(meta, format) {
  return !!meta && format >= meta.min && format <= meta.max;
}

/**
 * pack.mcmeta for a pack made for the current release.
 * Uses min_format/max_format exactly like Mojang's own built-in packs in 26.4.
 */
export function makePackMeta(kind, description) {
  const n = kind === 'data' ? CURRENT.data : CURRENT.resource;
  return JSON.stringify({ pack: { description, min_format: n, max_format: n } }, null, 2) + '\n';
}
