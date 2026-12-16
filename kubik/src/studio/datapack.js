// Data packs for Java Edition 26.4 «Deep Freeze» (data pack format 129).
// JSON shapes follow the 26.4 game's own built-in data (recipe, advancement, pack.mcmeta).
import { makePackMeta } from '../core/packformat.js';
import { writeZip } from '../core/zip.js';

export const COLORS = ['light_purple', 'red', 'gold', 'aqua', 'green', 'white', 'yellow', 'blue'];

export const RECIPE_PRESETS = [
  { id: 'snow_to_ice', label: 'Лёд из 4 блоков снега', ingredients: Array(4).fill('minecraft:snow_block'), result: 'minecraft:ice', count: 1 },
  { id: 'unpack_blue_ice', label: 'Голубой лёд → 9 плотного льда', ingredients: ['minecraft:blue_ice'], result: 'minecraft:packed_ice', count: 9 },
  { id: 'sandstone_to_sand', label: 'Песчаник → 4 песка', ingredients: ['minecraft:sandstone'], result: 'minecraft:sand', count: 4 },
  { id: 'wool_to_string', label: 'Белая шерсть → 4 нити', ingredients: ['minecraft:white_wool'], result: 'minecraft:string', count: 4 },
];

export const DEFAULT_KIT = 'minecraft:stone_pickaxe 1\nminecraft:stone_sword 1\nminecraft:bread 16\nminecraft:torch 32';

const NS = /^[a-z0-9_.-]+$/;
const ID = /^[a-z0-9_.-]+:[a-z0-9_./-]+$/;

export function normalizeId(id) {
  const s = String(id ?? '').trim().toLowerCase();
  return s.includes(':') ? s : `minecraft:${s}`;
}

export function isValidId(id) {
  return ID.test(id);
}

/** "minecraft:bread 16" per line → [{id, count}] */
export function parseItemLines(text) {
  const items = [];
  const errors = [];
  String(text ?? '').split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const [rawId, rawCount = '1'] = t.split(/\s+/);
    const id = normalizeId(rawId);
    const count = Number.parseInt(rawCount, 10);
    if (!isValidId(id)) errors.push(`Строка ${i + 1}: «${rawId}» — неверный ID предмета`);
    else if (!(count >= 1 && count <= 6400)) errors.push(`Строка ${i + 1}: количество от 1 до 6400`);
    else items.push({ id, count });
  });
  return { items, errors };
}

/** "minecraft:a, minecraft:b -> minecraft:c x4" per line → recipe objects. */
export function parseRecipeLines(text) {
  const recipes = [];
  const errors = [];
  String(text ?? '').split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const m = /^(.+?)\s*->\s*([^\s]+)(?:\s*[x×*]\s*(\d+))?$/i.exec(t);
    if (!m) { errors.push(`Строка ${i + 1}: формат «ингредиенты -> результат x4»`); return; }
    const ingredients = m[1].split(',').map(normalizeId).filter(Boolean);
    const result = normalizeId(m[2]);
    const count = m[3] ? Number(m[3]) : 1;
    if (!ingredients.length || ingredients.length > 9) errors.push(`Строка ${i + 1}: от 1 до 9 ингредиентов`);
    else if (![...ingredients, result].every(isValidId)) errors.push(`Строка ${i + 1}: неверный ID предмета`);
    else if (!(count >= 1 && count <= 99)) errors.push(`Строка ${i + 1}: количество от 1 до 99`);
    else recipes.push({ id: `custom_${recipes.length + 1}`, ingredients, result, count });
  });
  return { recipes, errors };
}

const json = (v) => `${JSON.stringify(v, null, 2)}\n`;
const text = (s, color) => JSON.stringify({ text: s, color });

export function shapelessRecipe(r) {
  const result = { id: r.result };
  if (r.count > 1) result.count = r.count;
  return { type: 'minecraft:crafting_shapeless', category: 'misc', ingredients: r.ingredients, result };
}

/**
 * @param {{
 *   description?: string, namespace: string,
 *   welcome?: {enabled: boolean, text: string, color?: string},
 *   kit?: {enabled: boolean, items: {id: string, count: number}[]},
 *   recipes?: {id: string, ingredients: string[], result: string, count: number}[],
 *   advancement?: {enabled: boolean, title: string, description: string, item: string},
 * }} o
 */
export function datapackFiles(o) {
  const ns = String(o.namespace ?? '').trim();
  if (!NS.test(ns) || ns === 'minecraft') throw new Error('Пространство имён: только a-z, 0-9, _ . - (и не «minecraft»)');
  const files = { 'pack.mcmeta': makePackMeta('data', o.description || 'Kubik data pack') };
  const name = o.description || ns;

  files[`data/${ns}/function/load.mcfunction`] = `# Runs on world load and /reload\ntellraw @a ${text(`Дата-пак «${name}» загружен`, 'gray')}\n`;
  files['data/minecraft/tags/function/load.json'] = json({ values: [`${ns}:load`] });

  if (o.welcome?.enabled) {
    const color = COLORS.includes(o.welcome.color) ? o.welcome.color : 'light_purple';
    files[`data/${ns}/function/welcome.mcfunction`] = [
      '# Shown once to every player who joins the world',
      `tellraw @s ${text(o.welcome.text || 'Добро пожаловать!', color)}`,
      'playsound minecraft:entity.player.levelup master @s',
      '',
    ].join('\n');
    // No "display": a hidden advancement, used only to run the welcome once per player.
    files[`data/${ns}/advancement/welcome.json`] = json({
      criteria: { joined: { trigger: 'minecraft:location' } },
      rewards: { function: `${ns}:welcome` },
    });
  }
  if (o.kit?.enabled && o.kit.items?.length) {
    files[`data/${ns}/function/kit.mcfunction`] = [
      `# Run in game: /function ${ns}:kit`,
      ...o.kit.items.map((it) => `give @s ${it.id} ${it.count}`),
      `tellraw @s ${text('Стартовый набор выдан!', 'gold')}`,
      '',
    ].join('\n');
  }
  for (const r of o.recipes ?? []) {
    files[`data/${ns}/recipe/${r.id}.json`] = json(shapelessRecipe(r));
  }
  if (o.advancement?.enabled) {
    const item = normalizeId(o.advancement.item || 'minecraft:diamond');
    files[`data/${ns}/advancement/first_find.json`] = json({
      parent: 'minecraft:story/root',
      display: {
        icon: { id: item },
        title: o.advancement.title || 'DanMarkGD 2050',
        description: o.advancement.description || 'Найдите особый предмет',
        frame: 'task',
        show_toast: true,
        announce_to_chat: true,
      },
      criteria: { found: { trigger: 'minecraft:inventory_changed', conditions: { items: [{ items: item }] } } },
    });
  }
  return files;
}

export function datapackZip(o) {
  return writeZip(datapackFiles(o));
}
