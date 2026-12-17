// The titan god armor planner (2.17.0): which pieces, what you already have -> everything to gather, the whole chain as
// steps with pictures, and what the chosen pieces give. The numbers are the mod's recipes (data/cosmiccannon/recipe:
// star_quartz_drop_from_smelting, molten_titanium_block_from_smelting, divine_titanium_block, divine_titanium_ingot,
// titanium_block, armor_plate, compressed_armor_plate, titan_god_*_smithing, titan_god_upgrade_smithing_template_copy)
// and Content217.java (10 levels in the anvil, up to 64 ingots for one core); the stats are the spec of 2.17.0.
import { el } from '../core.js';
import { S, nf, prep, ic, slot, need, chips, stepper, toggle, result, chain, mcTip, src2, nm, ruN } from './ui.js';

const PIECES = [
  { id: 'helmet', ru: 'Шлем', en: 'Helmet', tr: 'Miğfer', armor: 4, net: 3, dur: 726, netDur: 407, dia: 5,
    bonus: ['Ночное зрение, подводное дыхание', 'Night vision, water breathing', 'Gece görüşü, su altında nefes'] },
  { id: 'chestplate', ru: 'Нагрудник', en: 'Chestplate', tr: 'Göğüslük', armor: 9, net: 8, dur: 1056, netDur: 592, dia: 8,
    bonus: ['Регенерация I и крылья (планирует как элитры, ускорение фейерверком)', 'Regeneration I and wings (glides like an elytra, fireworks boost)', 'Yenilenme I ve kanatlar (elitra gibi süzülür)'] },
  { id: 'leggings', ru: 'Поножи', en: 'Leggings', tr: 'Pantolon', armor: 7, net: 6, dur: 990, netDur: 555, dia: 7,
    bonus: ['Скорость II, спешка II', 'Speed II, Haste II', 'Hız II, Acele II'] },
  { id: 'boots', ru: 'Ботинки', en: 'Boots', tr: 'Botlar', armor: 4, net: 3, dur: 858, netDur: 481, dia: 4,
    bonus: ['Нет урона от падения, прыгучесть II', 'No fall damage, Jump Boost II', 'Düşme hasarı yok, Zıplama II'] },
];

export async function tool(view) {
  await prep();
  let on = new Set(PIECES.map(p => p.id)), base = 'diamond', templates = 1, cores = 1, haveBase = true;
  const out = el('div.tl-wrap');
  const pieceChips = el('div.tl-pills');
  function drawPieces() {
    pieceChips.replaceChildren(...PIECES.map(p => el('button.chip', { type: 'button', 'aria-pressed': String(on.has(p.id)), style: { display: 'inline-flex', alignItems: 'center', gap: '6px' },
      onclick: () => { on.has(p.id) ? on.delete(p.id) : on.add(p.id); drawPieces(); draw(); } }, ic('titan_god_' + p.id, 24, ''), S(p.ru, p.en, p.tr))));
  }
  drawPieces();
  view.append(el('div.tl-card',
    el('h3', S('Какие части', 'Which pieces', 'Hangi parçalar')), pieceChips,
    chips([['diamond', S('Из алмазной', 'From diamond', 'Elmastan'), 'minecraft:diamond_chestplate'], ['netherite', S('Из незеритовой', 'From netherite', 'Netheritten'), 'minecraft:netherite_chestplate']], base,
      v => { base = v; draw(); }, S('Основа:', 'Base:', 'Temel:')),
    el('div.row', { style: { gap: '10px 22px', marginTop: '6px' } },
      stepper(S('Шаблонов уже есть', 'Templates you have', 'Elindeki şablon'), 0, 4, templates, v => { templates = v; draw(); }),
      stepper(S('Ядер уже есть', 'Cores you have', 'Elindeki çekirdek'), 0, 4, cores, v => { cores = v; draw(); }),
      toggle(S('Основа уже надета', 'I have the base armor', 'Temel zırh bende'), haveBase, v => { haveBase = v; draw(); }))), out);

  function draw() {
    const P = PIECES.filter(p => on.has(p.id)), n = P.length;
    if (!n) { out.replaceChildren(result('titan_god_chestplate', S('Выбери хотя бы одну часть брони.', 'Pick at least one piece.', 'En az bir parça seç.'))); return; }
    const drops = 8 * n, quartzShards = 8 * n, divBlocks = 4 * n, tiBlocks = 4 * n, tiShards = 16 * n;
    const plates = 9 * n, plateCrafts = Math.ceil(plates / 8), obsidian = 4 * plateCrafts, iron = 4 * plateCrafts;
    const copies = Math.max(0, n - templates), copyDiamonds = 7 * copies, copyQuartzBlocks = copies;
    const baseDiamonds = haveBase ? 0 : P.reduce((a, p) => a + p.dia, 0);
    const smelts = drops + tiBlocks, coal = Math.ceil(smelts / 8);
    const needCore = cores > 0 ? 0 : 1;
    const allShards = quartzShards + 4 * copyQuartzBlocks, diamonds = copyDiamonds + baseDiamonds;
    // the sentence
    const pieceWord = n === 4 ? S('весь комплект', 'the whole set', 'tüm takım') : S(`${n} ${n === 1 ? 'часть' : 'части'}`, `${n} piece${n > 1 ? 's' : ''}`, `${n} parça`);
    const sent = result('titan_god_chestplate',
      S('На ', 'For ', ''), el('b', pieceWord), S(' брони бога титанов собери ', ' of the titan god armor gather ', ' titan tanrısı zırhı için topla: '),
      el('b', nf(allShards) + ' ' + S(ruN(allShards, 'осколок', 'осколка', 'осколков') + ' звёздного кварца', 'star quartz shards', 'yıldız kuvarsı parçası')), ', ',
      el('b', nf(tiShards) + ' ' + S(ruN(tiShards, 'осколок', 'осколка', 'осколков') + ' титана', 'titanium shards', 'titanyum parçası')), ', ',
      el('b', nf(obsidian) + ' ' + S('обсидиана и ', 'obsidian and ', 'obsidyen ve ') + nf(iron) + ' ' + S('железа', 'iron', 'demir')),
      diamonds ? [', ', el('b', nf(diamonds) + ' ' + S(ruN(diamonds, 'алмаз', 'алмаза', 'алмазов'), 'diamonds', 'elmas'))] : '',
      S(' — и ', ', and ', ' — ve '), el('b', needCore ? S('найди ядро богов титанов', 'find a core of the titan gods', 'bir titan tanrıları çekirdeği bul') : S('возьми своё ядро', 'take your core', 'çekirdeğini al')),
      templates ? '' : [S(' и ', ' and ', ' ve '), el('b', S('шаблон улучшения', 'the upgrade template', 'yükseltme şablonu'))],
      S(`. В печь пойдёт ${nf(smelts)} вещей (≈ ${nf(coal)} угля).`, `. The furnace takes ${nf(smelts)} things (≈ ${nf(coal)} coal).`, `. Ocağa ${nf(smelts)} şey girer (≈ ${nf(coal)} kömür).`));
    // what to gather
    const gather = el('div.tl-needs',
      need('star_quartz_shard', allShards, copies ? S(`${nf(quartzShards)} на слитки + ${nf(4 * copies)} на блоки кварца для копий шаблона`, `${nf(quartzShards)} for the ingots + ${nf(4 * copies)} for quartz blocks to copy the template`, '') : S('кластеры звёздного кварца, сундуки', 'star quartz clusters, chests', 'kuvars kümeleri, sandıklar')),
      need('titanium_shard', tiShards, S('титановые кластеры (почкующийся титан)', 'titanium clusters (budding titanium)', 'titanyum kümeleri')),
      need('minecraft:obsidian', obsidian), need('minecraft:iron_ingot', iron),
      diamonds ? need('minecraft:diamond', diamonds, [copyDiamonds ? S(`${copyDiamonds} на копии шаблона`, `${copyDiamonds} to copy the template`, '') : '', baseDiamonds ? S(` ${baseDiamonds} на алмазную броню`, ` ${baseDiamonds} for the diamond armor`, '') : ''].join(' ').trim()) : null,
      base === 'netherite' && !haveBase ? need('minecraft:netherite_ingot', n, S('и шаблон незеритового улучшения на каждую часть', 'and a netherite upgrade template for each piece', '')) : null,
      need('titan_gods_core', needCore ? 1 : 0, S('облачные тайники 6 %, сундуки храма титанов 4 %, Тиран Бездны — всегда', 'sky caches 6 %, titan temple chests 4 %, the Void Tyrant: always', 'gökyüzü sandıkları %6, titan tapınağı %4, Boşluk Tiranı: her zaman')),
      need('titan_god_upgrade_smithing_template', templates ? 0 : 1, S('сундуки на облаках космического измерения, 20 %', 'chests on the clouds of the cosmic dimension, 20 %', 'kozmik boyutun bulutlarındaki sandıklar, %20')),
      el('div.tl-need', el('div.slot', el('b', { style: { font: '700 15px var(--f-display)', color: 'var(--lum)' } }, '10')), el('span', el('b', S('10 уровней опыта', '10 experience levels', '10 deneyim seviyesi')), el('small', S('за пробуждение в наковальне', 'for the awakening in the anvil', 'örste uyandırma için')))));
    gather.querySelectorAll('.slot .n').forEach(x => x.textContent === '0' && x.remove());
    // the chain
    const steps = [
      { from: [['star_quartz_shard', drops]], to: ['star_quartz_drop', drops], title: S('Переплавь осколки кварца', 'Smelt the quartz shards', 'Kuvars parçalarını erit'), how: S('печь или плавильная печь; 8 капель на слиток', 'furnace or blast furnace; 8 drops per ingot', 'ocak ya da yüksek fırın') },
      { from: [['titanium_shard', 4]], to: ['titanium_block', tiBlocks], title: S(`Скрафти титановые блоки ×${tiBlocks}`, `Craft titanium blocks ×${tiBlocks}`, `Titanyum blok üret ×${tiBlocks}`), how: S('4 осколка титана в любом порядке', '4 titanium shards, any order', '4 titanyum parçası') },
      { from: [['titanium_block', tiBlocks]], to: ['molten_titanium_block', tiBlocks], title: S('Раскали титановые блоки', 'Heat the titanium blocks', 'Titanyum blokları kızdır'), how: S('переплавка в печи', 'smelting in a furnace', 'ocakta eritme') },
      { from: [['molten_titanium_block', 1], ['star_quartz_drop', 1]], to: ['divine_titanium_block', divBlocks], title: S(`Божественные блоки ×${divBlocks}`, `Divine blocks ×${divBlocks}`, `İlahi bloklar ×${divBlocks}`), how: S('раскалённый блок + капля кварца, в любом порядке', 'a molten block + a quartz drop, any order', 'kızgın blok + kuvars damlası') },
      { from: [['minecraft:obsidian', 4], ['minecraft:iron_ingot', 4]], to: ['armor_plate', plateCrafts * 8], title: S(`Бронеплиты: ${plateCrafts} ${plateCrafts === 1 ? 'крафт' : 'крафта'} по 8`, `Armor plates: ${plateCrafts} craft${plateCrafts > 1 ? 's' : ''} of 8`, `Zırh plakaları: ${plateCrafts} üretim`), how: S('обсидиан по углам, железо крестом', 'obsidian in the corners, iron in a cross', 'köşelerde obsidyen, artı şeklinde demir') },
      { from: [['armor_plate', 9]], to: ['compressed_armor_plate', n], title: S(`Сверхсжатый бронеплитный блок ×${n}`, `Super-compressed armor plate ×${n}`, `Süper sıkıştırılmış plaka ×${n}`), how: S('9 бронеплит', '9 armor plates', '9 zırh plakası') },
      { from: [['star_quartz_drop', 4], ['divine_titanium_block', 4], ['compressed_armor_plate', 1]], to: ['divine_titanium_ingot', n], title: S(`Божественный слиток ×${n}`, `Divine ingot ×${n}`, `İlahi külçe ×${n}`), how: S('капли по углам, божественные блоки по бокам, плита в середине', 'drops in the corners, divine blocks on the sides, the plate in the middle', 'damlalar köşelerde, ilahi bloklar yanlarda, plaka ortada'), grid: true },
      { from: [['divine_titanium_ingot', n], ['titan_gods_core', 1]], to: ['awakened_divine_ingot', n], title: S('Пробуди слитки в наковальне', 'Awaken the ingots in an anvil', 'Külçeleri örste uyandır'), how: S('слева до 64 слитков, справа ядро богов титанов; 10 уровней, ядро тратится', 'left: up to 64 ingots, right: the core of the titan gods; 10 levels, the core is used up', 'solda 64\'e kadar külçe, sağda çekirdek; 10 seviye') },
      copies ? { from: [['titan_god_upgrade_smithing_template', 1], ['minecraft:diamond', 7], ['star_quartz_block', 1]], to: ['titan_god_upgrade_smithing_template', 2], title: S(`Скопируй шаблон ×${copies}`, `Copy the template ×${copies}`, `Şablonu kopyala ×${copies}`), how: S('шаблон + 7 алмазов + блок звёздного кварца → 2 шаблона', 'a template + 7 diamonds + a block of star quartz → 2 templates', 'şablon + 7 elmas + kuvars bloğu → 2 şablon') } : null,
      { from: [['titan_god_upgrade_smithing_template', 1], ['minecraft:' + base + '_chestplate', 1], ['awakened_divine_ingot', 1]], to: ['titan_god_chestplate', 1], title: S(`Кузнечный стол ×${n}`, `Smithing table ×${n}`, `Demirci masası ×${n}`), how: S('шаблон + часть брони + пробуждённый слиток; чары, отделка и имя остаются', 'template + armor piece + awakened ingot; enchantments, trims and names stay', 'şablon + zırh + uyanmış külçe; büyüler kalır') },
    ].filter(Boolean);
    const ch = chain(steps);
    // the ingot's 3x3 grid, as the crafting table shows it
    const gi = steps.findIndex(s => s.grid);
    if (gi >= 0) {
      const G = [['star_quartz_drop', 'divine_titanium_block', 'star_quartz_drop'], ['divine_titanium_block', 'compressed_armor_plate', 'divine_titanium_block'], ['star_quartz_drop', 'divine_titanium_block', 'star_quartz_drop']];
      ch.children[gi].querySelector('.tl-row').replaceChildren(el('div.craft', { style: { padding: '6px', gap: '8px', border: 0, background: 'none' } },
        el('div.grid', G.flat().map(id => slot(id, 0, { size: 'sm' }))), el('div.arrow'), slot('divine_titanium_ingot', n, { size: 'sm' })));
    }
    // what they give
    const arm = P.reduce((a, p) => a + p.armor, 0), netArm = P.reduce((a, p) => a + p.net, 0);
    const stats = el('div.tl-stats',
      el('div.tl-stat', el('small', S('Броня', 'Armor', 'Zırh')), el('b', `${arm}`), el('small', S(`незерит: ${netArm}`, `netherite: ${netArm}`, `netherit: ${netArm}`))),
      el('div.tl-stat', el('small', S('Прочность брони', 'Toughness', 'Zırh sertliği')), el('b', `${4 * n}`), el('small', S(`незерит: ${3 * n}`, `netherite: ${3 * n}`, `netherit: ${3 * n}`))),
      el('div.tl-stat', el('small', S('Сопр. отбрасыванию', 'Knockback resistance', 'Geri tepme direnci')), el('b', `${Math.round(15 * n)} %`), el('small', S(`незерит: ${10 * n} %`, `netherite: ${10 * n} %`, `netherit: %${10 * n}`))),
      el('div.tl-stat', el('small', S('Починка', 'Self-repair', 'Kendini onarma')), el('b', S('1 / 5 с', '1 / 5 s', '1 / 5 sn')), el('small', S('пока надета; не горит в лаве', 'while worn; lava-proof', 'giyiliyken; lavda yanmaz'))));
    const tips = el('div.tl-cols', ...P.map(p => mcTip(nm('titan_god_' + p.id), '#d9b8ff', [
      [S(...p.bonus), '#c9a7ff'], ' ', [S(`+${p.armor} брони (незерит ${p.net})`, `+${p.armor} armor (netherite ${p.net})`, `+${p.armor} zırh`), '#5555ff'],
      [S('+4 прочности брони', '+4 armor toughness', '+4 zırh sertliği'), '#5555ff'], [S('+0,15 сопр. отбрасыванию', '+0.15 knockback resistance', '+0,15 geri tepme direnci'), '#5555ff'],
      [S(`Прочность: ${p.dur} (незерит ${p.netDur})`, `Durability: ${p.dur} (netherite ${p.netDur})`, `Dayanıklılık: ${p.dur}`), '#aaaaaa']])));
    const set = n === 4 ? el('div.tl-result', { style: { borderColor: '#b18cff' } }, ic('titan_gods_core', 40, ''), el('p', el('b', S('Весь комплект: ', 'The full set: ', 'Tam takım: ')),
      S('сопротивление II, сила II, огнестойкость, медленное насыщение, свободный полёт (двойной прыжок, как в творческом), защита от радиации мода и бело-фиолетовая аура.',
        'Resistance II, Strength II, Fire Resistance, slow saturation, free flight (double jump, as in creative), immunity to the mod\'s radiation and a white-purple aura.',
        'Direnç II, Güç II, ateş direnci, yavaş doygunluk, serbest uçuş (çift zıplama), modun radyasyonuna bağışıklık ve beyaz-mor aura.')))
      : el('p.small.muted', S(`Надень все четыре части — получишь ещё бонус комплекта (полёт, сила II, сопротивление II, защита от радиации).`, 'Wear all four pieces for the set bonus too (flight, Strength II, Resistance II, radiation immunity).', 'Takım bonusu için dört parçayı da giy.'));
    out.replaceChildren(sent,
      el('div.tl-card', el('h3', S('Что собрать', 'What to gather', 'Toplanacaklar')), gather),
      el('div.tl-card', el('h3', S('Шаг за шагом', 'Step by step', 'Adım adım')), ch),
      el('div.tl-card', el('h3', S('Что это даст', 'What it gives', 'Ne kazandırır')), stats, el('div', { style: { height: '12px' } }), tips, el('div', { style: { height: '12px' } }), set),
      src2(S('Числа — из рецептов мода 2.17.0 (data/cosmiccannon/recipe) и Content217.java. Остатки от лишних крафтов бронеплит не учтены. Улучшения на верстаке (книги, люминит, химзащита, звёздное ядро) — в инструменте «Улучшения брони бога титанов».',
        'The numbers are the mod\'s 2.17.0 recipes (data/cosmiccannon/recipe) and Content217.java. Leftover armor plates are not counted. Crafting-table upgrades (books, luminite, hazmat, star core): see the "Titan god armor upgrades" tool.',
        'Sayılar modun 2.17.0 tariflerinden ve Content217.java\'dan.')));
  }
  draw();
}
