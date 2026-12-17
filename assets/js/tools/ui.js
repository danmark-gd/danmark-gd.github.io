// Shared bits of the mod's tools (17.12.2026): the pictures (the mod's own icons; for the things of 2.17.0 that the site
// has no picture of yet, a near icon of the mod until it has), names (the mod's lang files), numbers, sliders, chips,
// the one-sentence result, a chain of crafting steps with icons, a Minecraft-like tooltip, and the tools' own styles.
import { el, lang, data, L } from '../core.js';

export const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const loc = () => ({ en: 'en-US', tr: 'tr-TR' })[lang()] || 'ru-RU';
/** A number in the reader's language (spaces or commas between thousands, at most d decimals). */
export const nf = (n, d = 0) => (+n).toLocaleString(loc(), { maximumFractionDigits: d });
export const roman = n => ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || String(n);
/** Russian plural: ruN(5, 'блок', 'блока', 'блоков'). */
export const ruN = (n, a, b, c) => { const x = Math.abs(Math.round(n)) % 10, y = Math.abs(Math.round(n)) % 100; return x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 10 || y >= 20) ? b : c; };
/** "5 блоков" / "5 blocks" / "5 blok". */
export const nWord = (n, ru, en, tr) => `${nf(n)} ${S(ruN(n, ...ru), n === 1 ? en[0] : en[1], tr)}`;

// The things of 2.17.0 (names from the mod's lang files, ru/en/tr) and a near icon of the mod to show until the site has theirs.
export const NEW = {
  wish_key: [['Ключ желаний', 'Wish Key', 'Dilek Anahtarı'], 'reactor_key'],
  wish_generator: [['Генератор желаний', 'Wish Generator', 'Dilek Üreticisi'], 'shield_generator'],
  compressed_meteorite: [['Сжатый метеорит', 'Compressed Meteorite', 'Sıkıştırılmış Göktaşı'], 'meteorite', 'brightness(0.8) contrast(1.3) drop-shadow(0 0 2px #ff9a3c)'],
  star_quartz_drop: [['Капля звёздного кварца', 'Star Quartz Drop', 'Yıldız Kuvarsı Damlası'], 'star_quartz_shard', 'hue-rotate(40deg) saturate(1.6) brightness(1.15)'],
  molten_titanium_block: [['Раскалённый титановый блок', 'Molten Titanium Block', 'Kızgın Titanyum Blok'], 'titanium_block', 'sepia(1) saturate(5) hue-rotate(-25deg) brightness(1.05)'],
  divine_titanium_block: [['Божественный титановый блок', 'Divine Titanium Block', 'İlahi Titanyum Blok'], 'titanium_block', 'brightness(1.35) drop-shadow(0 0 3px #d9b8ff)'],
  divine_titanium_ingot: [['Божественный титановый слиток', 'Divine Titanium Ingot', 'İlahi Titanyum Külçesi'], 'titanium_shard', 'brightness(1.4) drop-shadow(0 0 3px #d9b8ff)'],
  awakened_divine_ingot: [['Пробуждённый божественный слиток', 'Awakened Divine Ingot', 'Uyanmış İlahi Külçe'], 'titan_energy', 'drop-shadow(0 0 4px #b18cff) saturate(1.4)'],
  titan_gods_core: [['Ядро богов титанов', 'Core of the Titan Gods', 'Titan Tanrıları Çekirdeği'], 'ancient_titan_core'],
  titan_god_upgrade_smithing_template: [['Улучшение: бог титанов', 'Upgrade: Titan God', 'Yükseltme: Titan Tanrısı'], 'star_quartz_upgrade_template'],
  titan_god_helmet: [['Шлем бога титанов', 'Titan God Helmet', 'Titan Tanrısı Miğferi'], 'plate_helmet'],
  titan_god_chestplate: [['Нагрудник бога титанов', 'Titan God Chestplate', 'Titan Tanrısı Göğüslüğü'], 'plate_chestplate'],
  titan_god_leggings: [['Поножи бога титанов', 'Titan God Leggings', 'Titan Tanrısı Pantolonu'], 'plate_leggings'],
  titan_god_boots: [['Ботинки бога титанов', 'Titan God Boots', 'Titan Tanrısı Botları'], 'plate_boots'],
  totem_core_extractor: [['Извлекатель ядра тотема', 'Totem Core Extractor', 'Totem Çekirdeği Çıkarıcı'], 'core_extractor'],
  empty_totem: [['Пустой тотем', 'Empty Totem', 'Boş Totem'], '@totem_empty', 'grayscale(0.6) brightness(1.1)'],
  totem_core: [['Ядро тотема', 'Totem Core', 'Totem Çekirdeği'], 'magnetic_core'],
  totem_module_pocket: [['Модуль кармана', 'Pocket Module', 'Cep Modülü'], 'ram_module'],
  totem_module_keeper: [['Модуль сохранения', 'Keeper Module', 'Koruma Modülü'], 'ram_module'],
  totem_module_blast: [['Модуль отбрасывания', 'Blast Module', 'Savurma Modülü'], 'ram_module'],
  totem_module_home: [['Модуль возвращения', 'Home Module', 'Eve Dönüş Modülü'], 'ram_module'],
};
// Things of the game that the site has no picture of: drawn here (our own pixel art), with their names.
const GAME = {
  'minecraft:totem_of_undying': [['Тотем бессмертия', 'Totem of Undying', 'Ölümsüzlük Totemi'], '@totem'],
  'minecraft:enchanted_book': [['Зачарованная книга', 'Enchanted Book', 'Büyülü Kitap'], '@book'],
  'minecraft:potion': [['Зелье', 'Potion', 'İksir'], '@potion:#e8463a'],
  'minecraft:honey_bottle': [['Бутылочка мёда', 'Honey Bottle', 'Bal Şişesi'], '@potion:#f6b331'],
  'minecraft:wind_charge': [['Заряд ветра', 'Wind Charge', 'Rüzgâr Yükü'], '@orb:#bcd8ff'],
  'minecraft:ender_eye': [['Око Края', 'Eye of Ender', 'Ender Gözü'], '@orb:#3fae8a'],
  'minecraft:experience_bottle': [['Пузырёк опыта', 'Bottle o\' Enchanting', 'Büyü Şişesi'], '@potion:#9cff3a'],
  'minecraft:golden_carrot': [['Золотая морковь', 'Golden Carrot', 'Altın Havuç'], '@carrot'],
  'minecraft:splash_potion': [['Взрывное зелье', 'Splash Potion', 'Fırlatılabilir İksir'], '@potion:#f4475a'],
  'minecraft:furnace': [['Печь', 'Furnace', 'Ocak'], 'vanilla:blast_furnace'],
  'minecraft:anvil': [['Наковальня', 'Anvil', 'Örs'], 'vanilla:iron_block'],
  'minecraft:smithing_table': [['Кузнечный стол', 'Smithing Table', 'Demirci Masası'], 'vanilla:iron_block'],
  'minecraft:crafting_table': [['Верстак', 'Crafting Table', 'Çalışma Masası'], 'vanilla:spruce_log'],
};
let ITEMS = {}, VAN = {};
// the pictures the site has in img/vanilla (some are not in items.json's list)
const VFILES = new Set('amethyst_shard arrow big_dripleaf birch_fence birch_slab black_carpet black_concrete black_dye black_wool blast_furnace blaze_rod blue_dye blue_wool book bookshelf bowl bread brewing_stand brown_dye brown_wool bucket cactus carved_pumpkin cauldron chainmail_boots chainmail_chestplate chainmail_helmet chainmail_leggings chest chiseled_deepslate clay_ball clock cobbled_deepslate cocoa_beans compass cooked_beef copper_boots copper_chestplate copper_helmet copper_ingot copper_leggings crying_obsidian cyan_wool dark_oak_fence dark_oak_slab diamond diamond_axe diamond_boots diamond_chestplate diamond_helmet diamond_leggings diamond_pickaxe diamond_shovel diamond_sword dirt dried_kelp emerald ender_pearl feather firework_rocket flint flower_pot glass glass_bottle glass_pane glow_berries glowstone glowstone_dust gold_ingot gold_nugget golden_boots golden_chestplate golden_helmet golden_leggings gray_wool green_dye green_wool gunpowder honeycomb iron_block iron_boots iron_chestplate iron_helmet iron_ingot iron_leggings iron_nugget jungle_sapling lapis_lazuli leather leather_boots leather_chestplate leather_helmet leather_leggings lever light_blue_wool light_gray_wool lightning_rod lime_carpet lime_wool magenta_dye magenta_wool netherite_boots netherite_chestplate netherite_helmet netherite_ingot netherite_leggings netherite_upgrade_smithing_template note_block oak_fence oak_slab observer obsidian orange_wool packed_ice paper pink_wool poppy purple_wool quartz quartz_block red_carpet red_dye red_wool redstone redstone_block redstone_torch slime_ball smoker smooth_stone_slab snow_block snowball spruce_fence spruce_leaves spruce_log spruce_slab stick stone_button stone_pressure_plate string sugar tag_coals tag_netherite_tool_materials tag_planks tag_saplings tinted_glass tnt torch tripwire_hook turtle_helmet white_carpet white_concrete white_wool yellow_concrete yellow_dye yellow_wool'.split(' '));
/** Loads the site's item data (names and which pictures exist). Call once before ic() / nm(). */
export async function prep() {
  css();
  try { const d = await data('items'); ITEMS = d.items || {}; VAN = d.vanilla || {}; } catch (e) { /* the names fall back to the ids */ }
}
const bare = id => id.replace(/^cosmiccannon:/, '');
/** The picture of a thing: 'x' (the mod), 'minecraft:x' (the game: the site's pictures), '@book' and so on (drawn here). */
export function src(id) {
  if (id.startsWith('@')) return drawn(id);
  if (id.startsWith('vanilla:')) return `img/vanilla/${id.slice(8)}.png`;
  if (id.startsWith('minecraft:')) {
    if (VAN[id]) return `img/vanilla/${VAN[id].img}.png`;
    if (VFILES.has(id.slice(10))) return `img/vanilla/${id.slice(10)}.png`;
    const g = GAME[id];
    return g ? src(g[1]) : drawn('@book');
  }
  const b = bare(id);
  if (ITEMS['cosmiccannon:' + b]) return `img/icon/${b}.png`;     // the site has it (2.17.0's will once its data comes)
  if (NEW[b]) return src(NEW[b][1]);
  return `img/icon/${b}.png`;
}
/** The name of a thing in the reader's language. */
export function nm(id) {
  if (id.startsWith('@')) return '';
  if (id.startsWith('minecraft:')) {
    if (VAN[id]) return L(VAN[id].name);
    return GAME[id] ? S(...GAME[id][0]) : id.slice(10).replace(/_/g, ' ');
  }
  const b = bare(id);
  if (NEW[b]) return S(...NEW[b][0]);
  const it = ITEMS['cosmiccannon:' + b];
  return it ? L(it.name) : b.replace(/_/g, ' ');
}
/** True when the site still shows a near icon for this new thing. */
export const isNear = id => !!NEW[bare(id)] && !ITEMS['cosmiccannon:' + bare(id)];
export function ic(id, size = 32, title) {
  const near = isNear(id), tint = near && NEW[bare(id)][2];
  return el('img.tl-ic', { src: src(id), alt: '', title: title ?? nm(id), style: { width: size + 'px', height: size + 'px', filter: tint || null }, class: 'tl-ic' + (near ? ' near' : '') });
}
/** An inventory slot with a count. */
export function slot(id, n = 0, { size = 'md', title } = {}) {
  return el('div.slot.tl-slot' + (size === 'sm' ? '.sm' : ''), { title: title ?? nm(id) }, ic(id, size === 'sm' ? 28 : 40, ''), n > 1 || n === '∞' ? el('span.n', typeof n === 'number' ? nf(n) : n) : null);
}
/** A slot with the name beside: "×12 Star Quartz Shard". */
export function need(id, n, note) {
  return el('div.tl-need' + (n === 0 ? '.have' : ''), slot(id, n), el('span', el('b', n === 0 ? '✓ ' + S('есть', 'have it', 'var') : '×' + nf(n)), ' ', nm(id), note ? el('small', note) : null));
}

// ------------------------------------------------------------------ inputs
export function slider(label, min, max, step, value, on, fmt = v => v) {
  const out = el('output', fmt(value));
  const input = el('input', { type: 'range', min, max, step, value, 'aria-label': label, oninput: e => { out.textContent = fmt(+e.target.value); on(+e.target.value); } });
  const node = el('label.slider.tl-slider', el('span', label), input, out);
  node.set = v => { input.value = v; out.textContent = fmt(+v); };
  return node;
}
/** A row of chips, one pressed: opts [[value, label, icon?]]. */
export function chips(opts, value, on, label) {
  const box = el('div.chips.tl-chips', { role: 'group', 'aria-label': label || null });
  const draw = () => box.replaceChildren(...(label ? [el('span.tl-lbl', label)] : []), ...opts.map(([v, text, icon]) => el('button.chip', { type: 'button', 'aria-pressed': String(v === value),
    onclick: () => { value = v; draw(); on(v); } }, icon ? ic(icon, 20, '') : null, text)));
  draw();
  box.set = v => { value = v; draw(); };
  return box;
}
/** A number box with − and + (for phones: big buttons). */
export function stepper(label, min, max, value, on) {
  const out = el('output', String(value));
  const set = v => { value = Math.max(min, Math.min(max, v)); out.textContent = String(value); on(value); };
  return el('div.tl-step', el('span', label), el('button', { type: 'button', 'aria-label': '−', onclick: () => set(value - 1) }, '−'), out, el('button', { type: 'button', 'aria-label': '+', onclick: () => set(value + 1) }, '+'));
}
export function toggle(label, on0, on, icon) {
  const input = el('input', { type: 'checkbox', checked: on0 || null, onchange: e => on(e.target.checked) });
  return el('label.tl-toggle', input, icon ? ic(icon, 24, '') : null, el('span', label));
}

// ------------------------------------------------------------------ results
/** The one plain sentence that says what the result means, with a picture. */
export function result(icon, ...parts) {
  return el('div.tl-result', { 'aria-live': 'polite' }, icon ? ic(icon, 40, '') : null, el('p', ...parts));
}
/** A chain of steps: [{icons: [[id, n]...], to: [id, n], how: 'text', where: 'text'}]. */
export function chain(steps) {
  return el('ol.tl-chain', steps.map((s, i) => el('li',
    el('span.tl-no', String(i + 1)),
    el('div.tl-row', ...s.from.map(([id, n]) => slot(id, n, { size: 'sm' })), s.from.length ? el('i.tl-arrow', { 'aria-hidden': 'true' }) : null, s.to ? slot(s.to[0], s.to[1], { size: 'sm' }) : null),
    el('div.tl-how', el('b', s.title), s.how ? el('span', s.how) : null))));
}
/** A Minecraft-like tooltip: the name in a colour, then lines (strings or [text, colour]). */
export function mcTip(title, color, lines) {
  return el('div.tl-mc', el('b', { style: { color } }, title), ...lines.map(l => Array.isArray(l) ? el('span', { style: { color: l[1] } }, l[0]) : el('span', l)));
}
export function src2(text) { return el('p.small.muted.tl-src', text); }
/** A horizontal bar 0..1 with a label. */
export function bar(frac, label, color) {
  return el('div.tl-bar', el('i', { style: { width: Math.max(0, Math.min(100, frac * 100)) + '%', background: color || null } }), label ? el('span', label) : null);
}

// ------------------------------------------------------------------ pictures drawn here (no game textures)
const ART = {
  book: ['................', '...kkkkkkkkkk...', '..kPPPPPPPPPPkw.', '..kPpPPPPPPpPkw.', '..kPPPgPPPPPPkw.', '..kPPPPPPPgPPkw.', '..kPPgPPPPPPPkw.', '..kPPPPPPPPPPkw.',
    '..kPPPPPgPPPPkw.', '..kPPPPPPPPgPkw.', '..kPgPPPPPPPPkw.', '..kPPPPPPPPPPkw.', '..kkkkkkkkkkkkw.', '...wwwwwwwwwwww.', '................', '................'],
  potion: ['................', '......cccc......', '......kwwk......', '.......kk.......', '......k..k......', '.....k.LL.k.....', '....k.LLLLhk....', '...kLLLLLLLhk...',
    '...kLLLLLLLLk...', '...kLLLLLLLLk...', '...kDLLLLLLLk...', '....kDLLLLLk....', '.....kkkkkk.....', '................', '................', '................'],
  totem: ['.....kkkkkk.....', '....kyyyyyyk....', '....kyekkeyk....', '....kyyyyyyk....', '.....kyGGyk.....', '..kkkyyyyyykkk..', '.kyyyyyGGyyyyyk.', '..kkkyyyyyykkk..',
    '.....kyyyyk.....', '.....kyGGyk.....', '.....kyyyyk.....', '......kyyk......', '.......kk.......', '................', '................', '................'],
  totem_empty: ['.....kkkkkk.....', '....kyyyyyyk....', '....kyekkeyk....', '....kyyyyyyk....', '.....ky..yk.....', '..kkkyk..kykkk..', '.kyyyyk..kyyyyk.', '..kkkyk..kykkk..',
    '.....ky..yk.....', '.....kyyyyk.....', '.....kyyyyk.....', '......kyyk......', '.......kk.......', '................', '................', '................'],
  orb: ['................', '................', '.....kkkkkk.....', '....kLLLLhhk....', '...kLLLLLLhhk...', '...kLLLLLLLhk...', '...kLLLDDLLLk...', '...kLLDkkDLLk...',
    '...kLLLDDLLLk...', '...kDLLLLLLLk...', '....kDDLLLLk....', '.....kkkkkk.....', '................', '................', '................', '................'],
  carrot: ['...........gg...', '..........gGg...', '.........ggG....', '........yyy.....', '.......yyyyy....', '......yYyyy.....', '.....yyyyYy.....', '....yyYyyy......',
    '...yyyyyy.......', '..yYyyy.........', '..yyyy..........', '.yyy............', '.y..............', '................', '................', '................'],
};
const drawnCache = new Map();
function drawn(key) {
  if (drawnCache.has(key)) return drawnCache.get(key);
  const [kind, color = '#b18cff'] = key.slice(1).split(':');
  const rows = ART[kind] || ART.book;
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d');
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255; const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(r)},${f(gg)},${f(b)})`; };
  const PAL = { k: '#241a3d', P: '#6a3fc0', p: '#8d63e0', g: '#f2e2ff', w: '#efe9d8', c: '#8a6a4a', L: color, D: shade(color, 0.7), h: '#ffffff', y: '#f2c23a', Y: '#d99a1c', G: '#3fbf6a', e: '#241a3d' };
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.' && PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x, y, 1, 1); } }));
  const url = c.toDataURL();
  drawnCache.set(key, url);
  return url;
}

// ------------------------------------------------------------------ styles of the tools (only .tl-* classes)
let styled = false;
function css() {
  if (styled || document.getElementById('tl-css')) { styled = true; return; }
  styled = true;
  document.head.append(el('style', { id: 'tl-css' }, `
.tl-ic { image-rendering: pixelated; vertical-align: middle; flex: none; }
.tl-ic.near { filter: drop-shadow(0 0 3px #e6d4ff) saturate(1.2); }
.tl-wrap { display: grid; gap: 16px; max-width: 980px; }
.tl-card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 16px 18px; min-width: 0; }
.tl-card > h2, .tl-card > h3 { margin: 0 0 10px; font-size: 18px; }
.tl-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 16px; }
.tl-result { display: flex; gap: 14px; align-items: center; padding: 14px 16px; border-radius: var(--radius); border: 2px solid color-mix(in srgb, var(--lum) 55%, var(--line));
  background: color-mix(in srgb, var(--lum) 10%, var(--surface)); }
.tl-result p { margin: 0; font-size: 17px; line-height: 1.45; color: var(--ink); }
.tl-result b { color: var(--ink); }
.tl-chips { margin: 6px 0 10px; align-items: center; }
.tl-chips .chip { display: inline-flex; align-items: center; gap: 6px; }
.tl-lbl { font-size: 14px; color: var(--muted); margin-right: 4px; }
.tl-slider { max-width: 720px; }
@media (max-width: 560px) { .tl-slider { grid-template-columns: 1fr 64px; } .tl-slider span { grid-column: 1 / -1; } }
.tl-need { display: flex; align-items: center; gap: 10px; min-width: 0; }
.tl-need span { font-size: 15px; line-height: 1.3; min-width: 0; }
.tl-need small { display: block; color: var(--muted); font-size: 13px; }
.tl-needs { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap: 10px 16px; }
.tl-slot { flex: none; }
.tl-chain { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
.tl-chain li { display: grid; grid-template-columns: 30px auto 1fr; gap: 12px; align-items: center; padding: 10px 12px; background: var(--surface-2); border-radius: 12px; }
.tl-no { width: 28px; height: 28px; border-radius: 8px; background: var(--ink); color: var(--bg); display: grid; place-items: center; font: 700 14px var(--f-display); }
.tl-row { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.tl-arrow { width: 22px; height: 12px; position: relative; margin: 0 4px; }
.tl-arrow::before { content: ""; position: absolute; left: 0; right: 7px; top: 4px; height: 4px; background: var(--muted); border-radius: 2px; }
.tl-arrow::after { content: ""; position: absolute; right: 0; top: -1px; border: 7px solid transparent; border-left: 8px solid var(--muted); border-right: 0; }
.tl-how b { display: block; font-size: 15px; }
.tl-how span { display: block; font-size: 13px; color: var(--muted); line-height: 1.35; }
@media (max-width: 600px) { .tl-chain li { grid-template-columns: 30px 1fr; } .tl-how { grid-column: 1 / -1; } }
.tl-mc { display: inline-grid; gap: 2px; padding: 8px 10px; background: #100a1c; border: 2px solid #2a0d5e; box-shadow: inset 0 0 0 1px #5a22b8; border-radius: 3px; color: #aaa;
  font: 400 11px/1.75 var(--f-pixel); max-width: 100%; }
.tl-mc b { font-weight: 400; color: #fff; }
.tl-step { display: inline-flex; align-items: center; gap: 6px; font-size: 15px; }
.tl-step span { color: var(--ink-2); margin-right: 4px; }
.tl-step button { width: 38px; height: 38px; border-radius: 10px; border: 1px solid var(--line-strong); background: var(--surface); font: 700 18px var(--f-text); color: var(--ink); }
.tl-step output { min-width: 34px; text-align: center; font: 700 17px var(--f-display); }
.tl-toggle { display: inline-flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); font-size: 14px; cursor: pointer; }
.tl-toggle input { width: 18px; height: 18px; accent-color: var(--lum); }
.tl-bar { position: relative; height: 22px; border-radius: 6px; background: var(--slot); overflow: hidden; min-width: 60px; }
.tl-bar i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, var(--lum), var(--gold-bright)); border-radius: 6px; }
.tl-bar span { position: relative; z-index: 1; padding: 0 8px; font: 600 13px/22px var(--f-text); color: var(--ink); white-space: nowrap; }
.tl-big { font: 700 28px/1.1 var(--f-display); color: var(--ink); }
.tl-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; }
.tl-stat { background: var(--surface-2); border-radius: 12px; padding: 10px 12px; }
.tl-stat small { display: block; color: var(--muted); font-size: 13px; }
.tl-stat b { font: 700 20px/1.3 var(--f-display); }
.tl-canvas { width: 100%; height: auto; display: block; image-rendering: pixelated; border-radius: 12px; background: #0b0820; touch-action: none; }
.tl-src { margin-top: 4px; }
.tl-table { width: 100%; border-collapse: collapse; font-size: 15px; }
.tl-table th { text-align: left; font-weight: 600; color: var(--muted); font-size: 13px; padding: 6px 8px; border-bottom: 1px solid var(--line-strong); }
.tl-table td { padding: 7px 8px; border-bottom: 1px solid var(--line); vertical-align: middle; }
.tl-table tr.on td { background: color-mix(in srgb, var(--lum) 12%, transparent); }
.tl-scroll { overflow-x: auto; }
.tl-pills { display: flex; flex-wrap: wrap; gap: 6px; }
.tl-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: var(--surface-2); border: 1px solid var(--line); font-size: 14px; }
.tl-x { border: 0; background: none; color: var(--muted); font-size: 16px; padding: 0 2px; cursor: pointer; }
select.tl-sel { max-width: 100%; }
`));
}
