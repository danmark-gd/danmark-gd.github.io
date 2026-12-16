// Resource packs for Java Edition 26.4 «Deep Freeze» (resource pack format 104):
// your own splash lines, renamed texts (language overrides) and a pack icon.
import { encodePNG } from '../art/png.js';
import { palette, packIcon } from '../art/designs.js';
import { makePackMeta } from '../core/packformat.js';
import { writeZip } from '../core/zip.js';
import { SPLASHES } from '../brand/credits.js';

export const DEFAULT_SPLASHES = [...SPLASHES];

export const LANG_PRESETS = {
  danmark: {
    label: 'Главное меню с подписью DanMarkGD 2050',
    ru_ru: {
      'menu.singleplayer': 'Одиночная игра · DanMarkGD 2050',
      'menu.multiplayer': 'Сетевая игра · Cosmic Cannon',
      'menu.quit': 'Выйти (возвращайтесь!)',
    },
    en_us: {
      'menu.singleplayer': 'Singleplayer · DanMarkGD 2050',
      'menu.multiplayer': 'Multiplayer · Cosmic Cannon',
      'menu.quit': 'Quit Game (come back!)',
    },
  },
};

const KEY = /^[A-Za-z0-9_.-]+$/;

/** "key = value" per line → object. Lines starting with # are comments. */
export function parseLangLines(text) {
  const out = {};
  const errors = [];
  String(text ?? '').split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const eq = t.indexOf('=');
    const key = eq > 0 ? t.slice(0, eq).trim() : '';
    if (!KEY.test(key)) {
      errors.push(`Строка ${i + 1}: нужен формат ключ = текст`);
      return;
    }
    out[key] = t.slice(eq + 1).trim();
  });
  return { entries: out, errors };
}

export function langToText(entries) {
  return Object.entries(entries).map(([k, v]) => `${k} = ${v}`).join('\n');
}

/**
 * @param {{description?: string, theme?: string, splashes?: string[], lang?: Record<string, Record<string, string>>}} o
 */
export function resourcePackFiles(o) {
  const files = {
    'pack.mcmeta': makePackMeta('resource', o.description || 'Kubik resource pack'),
    'pack.png': encodePNG(packIcon(palette(o.theme), 128)),
  };
  const splashes = (o.splashes ?? []).map((s) => s.trim()).filter(Boolean);
  if (splashes.length) files['assets/minecraft/texts/splashes.txt'] = `${splashes.join('\n')}\n`;
  for (const [code, entries] of Object.entries(o.lang ?? {})) {
    if (entries && Object.keys(entries).length) {
      files[`assets/minecraft/lang/${code}.json`] = `${JSON.stringify(entries, null, 2)}\n`;
    }
  }
  return files;
}

export function resourcePackZip(o) {
  return writeZip(resourcePackFiles(o));
}
