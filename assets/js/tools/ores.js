// Where to dig for an ore: the mod's ore table (CaveOres.java, as data/world.json has it: blocks of the ore in one
// 16 x 16 x 16 section of a biome, and the heights it lies at). Pick an ore and your height: the biomes ranked, each
// with its height band; or pick a biome and see what lies at your height.
import { el, data, L } from '../core.js';
import { S, nf, prep, ic, chips, slider, result, src2, bar } from './ui.js';

// the game's ores: names and the picture of what they give (the site has no ore pictures of the game)
const GAME = {
  'minecraft:coal_ore': [['Угольная руда', 'Coal Ore', 'Kömür Cevheri'], 'vanilla:tag_coals'], 'minecraft:iron_ore': [['Железная руда', 'Iron Ore', 'Demir Cevheri'], 'minecraft:iron_ingot'],
  'minecraft:copper_ore': [['Медная руда', 'Copper Ore', 'Bakır Cevheri'], 'minecraft:copper_ingot'], 'minecraft:gold_ore': [['Золотая руда', 'Gold Ore', 'Altın Cevheri'], 'minecraft:gold_ingot'],
  'minecraft:redstone_ore': [['Редстоуновая руда', 'Redstone Ore', 'Kızıltaş Cevheri'], 'minecraft:redstone'], 'minecraft:lapis_ore': [['Лазуритовая руда', 'Lapis Lazuli Ore', 'Lacivert Taşı Cevheri'], 'minecraft:lapis_lazuli'],
  'minecraft:diamond_ore': [['Алмазная руда', 'Diamond Ore', 'Elmas Cevheri'], 'minecraft:diamond'], 'minecraft:emerald_ore': [['Изумрудная руда', 'Emerald Ore', 'Zümrüt Cevheri'], 'minecraft:emerald'],
  'minecraft:raw_iron_block': [['Блок рудного железа', 'Block of Raw Iron', 'Ham Demir Bloğu'], 'minecraft:iron_block'],
};
const LO = -64, HI = 160;
const mn = v => String(v).replace('-', '−');
const q = s => S(`«${s}»`, `“${s}”`, `"${s}"`);

export async function tool(view) {
  await prep();
  const [w, items] = await Promise.all([data('world'), data('items')]);
  const it = items.items;
  const biomes = Object.values(w.biomes).filter(b => (b.ores || []).length);
  const oreIds = [...new Set(biomes.flatMap(b => b.ores.map(o => o.ore)))];
  const oreName = id => GAME[id] ? S(...GAME[id][0]) : L((it[id] || {}).name) || id;
  const oreIcon = id => GAME[id] ? GAME[id][1] : id.replace('cosmiccannon:', '');
  const total = id => biomes.reduce((a, b) => a + (b.ores.find(o => o.ore === id)?.amount || 0), 0);
  oreIds.sort((a, b) => (a.startsWith('minecraft:') - b.startsWith('minecraft:')) || total(b) - total(a));
  let mode = 'ore', ore = 'cosmiccannon:moonstone_ore', biome = biomes[0].id, y = 12;
  const out = el('div.tl-wrap');
  const oreGrid = el('div.tl-pills');
  const drawOres = () => oreGrid.replaceChildren(...oreIds.map(id => el('button.chip', { type: 'button', 'aria-pressed': String(id === ore), style: { display: 'inline-flex', alignItems: 'center', gap: '6px' },
    onclick: () => { ore = id; drawOres(); draw(); } }, ic(oreIcon(id), 22, ''), oreName(id))));
  const biomeChips = chips(biomes.map(b => [b.id, L(b.name)]), biome, v => { biome = v; draw(); });
  const pickBox = el('div');
  const modeChips = chips([['ore', S('Ищу руду', 'Looking for an ore', 'Cevher arıyorum')], ['biome', S('Я в биоме', 'I am in a biome', 'Bir biyomdayım')]], mode, v => { mode = v; pickBox.replaceChildren(mode === 'ore' ? oreGrid : biomeChips); draw(); });
  drawOres(); pickBox.append(oreGrid);
  view.append(el('div.tl-card', modeChips, pickBox,
    slider(S('Моя высота (Y)', 'My height (Y)', 'Yüksekliğim (Y)'), LO, HI, 1, y, v => { y = v; draw(); })), out);

  // a height band -64..160 with the ore's range and your Y
  function band(lo, hi) {
    const f = v => (v - LO) / (HI - LO) * 100;
    return el('div', { style: { position: 'relative', height: '14px', minWidth: '120px', background: 'var(--slot)', borderRadius: '4px' }, title: `${lo}…${hi}` },
      el('i', { style: { position: 'absolute', left: f(lo) + '%', width: (f(hi) - f(lo)) + '%', top: 0, bottom: 0, background: 'color-mix(in srgb, var(--violet) 70%, transparent)', borderRadius: '4px' } }),
      el('i', { style: { position: 'absolute', left: `calc(${f(y)}% - 1px)`, width: '3px', top: '-3px', bottom: '-3px', background: y >= lo && y <= hi ? 'var(--lum)' : 'var(--red)' } }));
  }
  function draw() {
    if (mode === 'ore') {
      const rows = biomes.map(b => ({ b, o: b.ores.find(o => o.ore === ore) })).filter(r => r.o).sort((a, b) => b.o.amount - a.o.amount);
      const max = Math.max(...rows.map(r => r.o.amount));
      const here = rows.filter(r => y >= r.o.lo && y <= r.o.hi);
      const best = rows[0];
      const bestHere = here[0];
      const sentence = rows.length ? [el('b', q(oreName(ore))), S(': больше всего — в биоме ', ': most of it is in the ', ': en çok '), el('b', q(L(best.b.name))),
        S(` (около ${nf(best.o.amount, 1)} блока на кусок 16×16×16, высоты ${mn(best.o.lo)}…${mn(best.o.hi)}). `, ` (about ${nf(best.o.amount, 1)} blocks per 16×16×16 section, heights ${mn(best.o.lo)} to ${mn(best.o.hi)}). `, ` biyomunda (16×16×16 bölümde yaklaşık ${nf(best.o.amount, 1)} blok, ${mn(best.o.lo)}…${mn(best.o.hi)}). `),
        bestHere ? (bestHere === best ? S(`На Y = ${y} ты как раз на нужной высоте.`, `At Y = ${y} you are at the right height.`, `Y = ${y} tam doğru yükseklik.`)
          : [S(`На Y = ${y} лучше всего — `, `At Y = ${y} the best is the `, `Y = ${y} için en iyisi: `), el('b', L(bestHere.b.name)), ` (${nf(bestHere.o.amount, 1)}).`])
          : el('b', S(`На Y = ${y} этой руды нет нигде — копай ${y > best.o.hi ? 'ниже' : 'выше'}.`, `At Y = ${y} there is none anywhere: dig ${y > best.o.hi ? 'lower' : 'higher'}.`, `Y = ${y} hiçbir yerde yok: daha ${y > best.o.hi ? 'aşağı' : 'yukarı'} kaz.`))]
        : [S('Этой руды нет в таблице биомов.', 'This ore is not in the biome table.', 'Bu cevher tabloda yok.')];
      out.replaceChildren(result(oreIcon(ore), ...sentence), el('div.tl-card', el('div.tl-scroll', el('table.tl-table',
        el('tr', el('th', S('Биом', 'Biome', 'Biyom')), el('th', S('Блоков на кусок', 'Blocks per section', 'Bölüm başına blok')), el('th', S('Высоты', 'Heights', 'Yükseklikler'))),
        ...rows.map(r => el('tr' + (y >= r.o.lo && y <= r.o.hi ? '.on' : ''), el('td', L(r.b.name), el('small.muted', { style: { display: 'block' } }, r.b.cave ? S('пещерный биом под пустошами', 'a cave biome under the wastes', 'çorakların altında mağara biyomu') : S('поверхность', 'the surface', 'yüzey'))),
          el('td', { style: { minWidth: '120px' } }, bar(r.o.amount / max, nf(r.o.amount, 1))), el('td', { style: { minWidth: '150px' } }, el('small', `${mn(r.o.lo)} … ${mn(r.o.hi)}`), band(r.o.lo, r.o.hi))))))));
    } else {
      const b = biomes.find(x => x.id === biome);
      const rows = b.ores.slice().sort((p, q) => q.amount - p.amount);
      const here = rows.filter(o => y >= o.lo && o.hi >= y);
      const sum = here.reduce((a, o) => a + o.amount, 0);
      out.replaceChildren(result(here[0] ? oreIcon(here[0].ore) : 'metal_detector', S(`В биоме «${L(b.name)}» на Y = ${mn(y)} лежат `, `In the ${L(b.name)} at Y = ${mn(y)} you find `, `${L(b.name)} biyomunda Y = ${mn(y)}: `),
        el('b', here.length + ' ' + S(here.length === 1 ? 'руда' : here.length < 5 ? 'руды' : 'руд', here.length === 1 ? 'ore' : 'ores', 'cevher')),
        S(` — около ${nf(sum, 0)} блоков руды на кусок 16×16×16; больше всего: `, `: about ${nf(sum, 0)} ore blocks per 16×16×16 section; most of all: `, `: bölüm başına yaklaşık ${nf(sum, 0)} blok; en çok: `), here[0] ? el('b', q(oreName(here[0].ore))) : '—', '.'),
        el('div.tl-card', el('div.tl-scroll', el('table.tl-table', el('tr', el('th', ''), el('th', S('Руда', 'Ore', 'Cevher')), el('th', S('Блоков на кусок', 'Blocks per section', 'Bölüm başına')), el('th', S('Высоты', 'Heights', 'Yükseklik'))),
          ...rows.map(o => el('tr' + (y >= o.lo && y <= o.hi ? '.on' : ''), el('td', ic(oreIcon(o.ore), 26, '')), el('td', oreName(o.ore)), el('td', { style: { minWidth: '110px' } }, bar(o.amount / rows[0].amount, nf(o.amount, 1))),
            el('td', { style: { minWidth: '150px' } }, el('small', `${mn(o.lo)} … ${mn(o.hi)}`), band(o.lo, o.hi))))))));
    }
    out.append(src2(S('Числа — таблица руд мода (CaveOres.java): сколько блоков руды в среднем в куске 16×16×16 этого биома, если все высоты подходят. Пещерные биомы начинаются примерно в 25 блоках под поверхностью Сияющих пустошей. Руды космического измерения сюда не входят.',
      'The numbers are the mod\'s ore table (CaveOres.java): how many ore blocks a 16×16×16 section of the biome has on average when all heights fit. The cave biomes begin about 25 blocks below the surface of the Radiant Wastes. The cosmic dimension\'s ores are not here.',
      'Sayılar modun cevher tablosundan (CaveOres.java).')));
  }
  draw();
}
