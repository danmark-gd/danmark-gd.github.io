// Thin wrapper around fflate (MIT, vendored in /vendor) for reading and writing zip/jar files.
import { zipSync, unzipSync, strToU8, strFromU8 } from '../../vendor/fflate.mjs';
import { toBytes } from './util.js';

/** Returns the names of all entries, without decompressing anything. */
export function listZip(bytes) {
  const names = [];
  unzipSync(toBytes(bytes), {
    filter(file) {
      names.push(file.name);
      return false;
    },
  });
  return names;
}

/** Decompresses entries. `want` is an optional predicate on the entry name. */
export function readZip(bytes, want) {
  return unzipSync(toBytes(bytes), want ? { filter: (f) => want(f.name) } : undefined);
}

export function readZipText(bytes, name) {
  const out = readZip(bytes, (n) => n === name);
  return out[name] ? strFromU8(out[name]) : null;
}

/**
 * Builds a zip. `files` maps paths to Uint8Array or string.
 * Entries are written in insertion order; directories are implied by paths.
 */
export function writeZip(files, { level = 6, mtime } = {}) {
  const input = {};
  for (const [path, data] of Object.entries(files)) {
    if (data == null) continue;
    const bytes = typeof data === 'string' ? strToU8(data) : toBytes(data);
    // Already-compressed formats are stored without recompression.
    const store = /\.(png|jar|zip|ogg|so|wasm)$/i.test(path);
    input[path] = [bytes, { level: store ? 0 : level, mtime: mtime ?? new Date('2026-01-01T00:00:00Z') }];
  }
  return zipSync(input);
}

export { strToU8, strFromU8 };
