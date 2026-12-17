// Which of the mod's enchantments go on what, and which of them can be together: the mod's enchantment files
// (data/cosmiccannon/enchantment: max_level, supported_items, exclusive_set) with its item tags and the game's
// enchantable tags. Pick a thing, tick enchantments, see the conflicts.
import { el, data, L } from '../core.js';
import { S, prep, ic, chips, result, src2, roman } from './ui.js';

// what each thing is in the game's tags (enchantable/...) and the mod's (hammers, glove, meteor_hammer, heavy)
const KINDS = [
  ['sword', 'Меч', 'Sword', 'Kılıç', 'star_blade', ['melee', 'sharp', 'weapon', 'dur']],
  ['axe', 'Топор', 'Axe', 'Balta', 'minecraft:diamond_axe', ['sharp', 'weapon', 'mining', 'loot', 'dur', 'axe']],
  ['spear', 'Копьё', 'Spear', 'Mızrak', 'meteor_spear', ['melee', 'sharp', 'weapon', 'dur', 'spear']],
  ['mace', 'Булава', 'Mace', 'Topuz', 'gravity_hammer', ['weapon', 'mace']],
  ['trident', 'Трезубец', 'Trident', 'Trident', null, ['trident', 'dur']],
  ['hammer', 'Метеоритный молот', 'Meteor hammer', 'Meteor çekici', 'meteor_hammer', ['hammer', 'mhammer']],
  ['pickaxe', 'Кирка', 'Pickaxe', 'Kazma', 'minecraft:diamond_pickaxe', ['mining', 'loot', 'dur', 'pick']],
  ['shovel', 'Лопата', 'Shovel', 'Kürek', 'minecraft:diamond_shovel', ['mining', 'loot', 'dur', 'shovel']],
  ['bow', 'Лук', 'Bow', 'Yay', 'mega_bow', ['bow', 'dur']],
  ['crossbow', 'Арбалет', 'Crossbow', 'Arbalet', 'ion_rifle', ['crossbow', 'dur']],
  ['glove', 'Люминитовая перчатка', 'Luminite glove', 'Luminit eldiven', 'luminite_glove', ['glove']],
  ['helmet', 'Шлем', 'Helmet', 'Miğfer', 'minecraft:diamond_helmet', ['armor', 'head', 'dur']],
  ['chest', 'Нагрудник', 'Chestplate', 'Göğüslük', 'minecraft:diamond_chestplate', ['armor', 'chest', 'dur']],
  ['legs', 'Поножи', 'Leggings', 'Pantolon', 'minecraft:diamond_leggings', ['armor', 'legs', 'dur']],
  ['boots', 'Ботинки', 'Boots', 'Botlar', 'minecraft:diamond_boots', ['armor', 'feet', 'dur']],
];
// the mod's enchantments: max level and the tags of the things they go on (from the files)
const ENCH = {
  anchor: [4, ['legs', 'feet']], armor_breaker: [4, ['spear']], black_hole: [3, ['hammer', 'mace', 'axe']], chain_lightning: [3, ['melee']],
  comet_run: [2, ['feet']], explosive_arrows: [2, ['bow']], frostbite: [2, ['melee']], gravity_burst: [5, ['melee', 'trident', 'hammer']],
  greed: [3, ['loot']], homing: [2, ['bow', 'crossbow']], illusification: [4, ['weapon', 'bow', 'crossbow', 'trident', 'hammer', 'glove', 'spear']],
  irradiate: [3, ['sharp']], leech: [3, ['melee']], lifesteal: [3, ['melee']], long_reach: [2, ['mining']], lunar_sight: [1, ['head']],
  magnetism: [3, ['legs']], meteor_god: [3, ['melee', 'trident', 'hammer', 'mace', 'axe']], moon_step: [2, ['feet']], multi_line: [3, ['glove']],
  quick_pull: [3, ['glove']], radiation_proof: [4, ['armor']], smelting: [1, ['loot']], solar_charge: [3, ['dur']], sonar: [3, ['head']],
  springy: [3, ['feet']], star_ward: [3, ['chest']], starfall: [3, ['mhammer']], supernova: [3, ['chest']], throwing: [3, ['mhammer']],
  tunneler: [2, ['pick', 'shovel']], vein_miner: [3, ['pick']], zero_gravity: [3, ['hammer', 'mace', 'axe']],
};
// pairs that cannot be together (exclusive_set), and the game's enchantments a mod one shuts out
const CLASH = [['black_hole', 'zero_gravity'], ['tunneler', 'vein_miner']];
const SHUTS = { greed: ['Шёлковое касание', 'Silk Touch', 'İpeksi Dokunuş'], smelting: ['Шёлковое касание', 'Silk Touch', 'İpeksi Dokunuş'], solar_charge: ['Починка', 'Mending', 'Tamir'],
  armor_breaker: ['всё, кроме Выпада, Остроты и Прочности', 'everything but Lunge, Sharpness and Unbreaking', 'Atılım, Keskinlik ve Kırılmazlık dışında her şey'] };
const WISH = new Set(['illusification', 'armor_breaker']);
const q = s => S(`«${s}»`, `“${s}”`, `"${s}"`);

export async function tool(view) {
  await prep();
  const w = await data('world');
  const name = id => L((w.enchants[id] || {}).name) || ({ illusification: S('Иллюзификация', 'Illusification', 'İllüzifikasyon'), armor_breaker: S('Бронелом', 'Armor Breaker', 'Zırh Kırıcı') })[id] || id;
  const desc = id => L((w.enchants[id] || {}).desc) || ({ illusification: S('Другие видят твои копии; мобы теряют тебя из виду.', 'The others see copies of you; mobs lose you.', 'Diğerleri kopyalarını görür.'),
    armor_breaker: S('Удар копья изнашивает броню, а не здоровье.', 'The spear\'s hit wears armor instead of health.', 'Mızrak darbesi zırhı aşındırır.') })[id] || '';
  let kind = 'hammer', on = new Set();
  const out = el('div.tl-wrap');
  view.append(el('div.tl-card', chips(KINDS.map(([id, ru, en, tr, icon]) => [id, S(ru, en, tr), icon]), kind, v => { kind = v; on = new Set(); draw(); }, S('Предмет:', 'Item:', 'Eşya:'))), out);
  function draw() {
    const k = KINDS.find(x => x[0] === kind), tags = new Set(k[5]);
    const fits = Object.entries(ENCH).filter(([, [, t]]) => t.some(x => tags.has(x))).map(([id, [max]]) => ({ id, max }));
    const clashes = CLASH.filter(([a, b]) => on.has(a) && on.has(b));
    const shut = [...on].filter(id => SHUTS[id]);
    const kname = S(k[1], k[2], k[3]).toLowerCase();
    const sentence = !fits.length ? [S(`На ${kname} чары мода не ложатся.`, `No mod enchantment goes on a ${kname}.`, `${kname}: mod büyüsü yok.`)]
      : [S(`На ${kname} ложатся `, `A ${kname} takes `, `${kname}: `), el('b', fits.length + ' ' + S(fits.length === 1 ? 'чара мода' : fits.length < 5 ? 'чары мода' : 'чар мода', fits.length === 1 ? 'mod enchantment' : 'mod enchantments', 'mod büyüsü')), '. ',
        on.size ? (clashes.length ? [el('b', { style: { color: 'var(--red)' } }, S('Не вместе: ', 'Not together: ', 'Birlikte olmaz: ')), clashes.map(([a, b]) => `${q(name(a))} + ${q(name(b))}`).join(', '), '. ']
          : [el('b', S(`Выбранные ${on.size} — совместимы`, `The ${on.size} you picked go together`, `Seçtiğin ${on.size} büyü uyumlu`)), '. ']) : S('Отметь нужные — проверю, можно ли их вместе. ', 'Tick the ones you want: I check they can be together. ', 'İstediklerini işaretle. '),
        shut.length ? shut.map(id => S(`${q(name(id))} не даст положить: ${S(...SHUTS[id])}. `, `${name(id)} shuts out: ${S(...SHUTS[id])}. `, `${name(id)} şunu engeller: ${S(...SHUTS[id])}. `)) : ''];
    const cards = fits.map(f => {
      const bad = CLASH.some(([a, b]) => (a === f.id && on.has(b)) || (b === f.id && on.has(a)));
      return el('label.tl-card', { style: { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 10px', alignItems: 'start', cursor: 'pointer', padding: '12px 14px',
        borderColor: on.has(f.id) ? 'var(--lum)' : bad ? 'var(--red)' : null, opacity: bad && !on.has(f.id) ? '.6' : '1' } },
        el('input', { type: 'checkbox', checked: on.has(f.id) || null, style: { width: '18px', height: '18px', accentColor: 'var(--lum)', marginTop: '3px' }, onchange: e => { e.target.checked ? on.add(f.id) : on.delete(f.id); draw(); } }),
        el('div', el('b', `${name(f.id)} ${f.max > 1 ? 'I–' + roman(f.max) : 'I'}`), WISH.has(f.id) ? el('span.badge.gold', { style: { marginLeft: '6px' } }, S('только из генератора желаний', 'only from the wish generator', 'yalnızca dilek üreticisinden')) : null,
          el('div.small.muted', desc(f.id)),
          CLASH.filter(p => p.includes(f.id)).map(p => el('div.small', { style: { color: 'var(--red)' } }, S('нельзя вместе с ', 'not with ', 'şununla olmaz: ') + q(name(p[0] === f.id ? p[1] : p[0])))),
          SHUTS[f.id] ? el('div.small', { style: { color: 'var(--red)' } }, S('нельзя вместе с: ', 'not with: ', 'şununla olmaz: ') + S(...SHUTS[f.id])) : null));
    });
    out.replaceChildren(result(k[4], ...sentence), el('div', { style: { display: 'grid', gap: '10px', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))' } }, ...cards),
      src2(S('Из файлов чар мода (data/cosmiccannon/enchantment): максимальный уровень, на что ложится и с чем несовместимо; теги предметов — мода и игры 26.4. Броня бога титанов принимает с книг любые чары без ограничений.',
        'From the mod\'s enchantment files (data/cosmiccannon/enchantment): the max level, what it goes on and what it excludes; item tags of the mod and the game 26.4. Titan god armor takes any enchantment from books with no limits.',
        'Modun büyü dosyalarından (data/cosmiccannon/enchantment).')));
  }
  draw();
}
