// The titan god armor's crafting-table upgrades (2.17.0, Gear217.GodInfuseRecipe): a piece + enchanted books (all their
// enchantments, the higher level wins, no levels paid and no limits at all), luminite (hostile mobs within 8 blocks per
// worn piece with it glow), a hazmat piece (radiation kept off like hazmat, poison and wither washed off), a star core
// (+4 max health = +2 hearts). Luminite, hazmat and star core once a piece. Build each piece and see its tooltip and the set.
import { el, data, L } from '../core.js';
import { S, nf, prep, ic, chips, result, mcTip, src2, roman, toggle, nm } from './ui.js';

const PIECES = [['helmet', 'Шлем', 'Helmet', 'Miğfer'], ['chestplate', 'Нагрудник', 'Chestplate', 'Göğüslük'], ['leggings', 'Поножи', 'Leggings', 'Pantolon'], ['boots', 'Ботинки', 'Boots', 'Botlar']];
// the game's armor enchantments (name, max) and the mod's (names from its data)
const GAME_ENCH = [
  ['protection', 'Защита', 'Protection', 'Koruma', 4], ['fire_protection', 'Огнеупорность', 'Fire Protection', 'Ateş Koruması', 4], ['blast_protection', 'Взрывоустойчивость', 'Blast Protection', 'Patlama Koruması', 4],
  ['projectile_protection', 'Защита от снарядов', 'Projectile Protection', 'Mermi Koruması', 4], ['thorns', 'Шипы', 'Thorns', 'Diken', 3], ['unbreaking', 'Прочность', 'Unbreaking', 'Kırılmazlık', 3],
  ['mending', 'Починка', 'Mending', 'Tamir', 1], ['respiration', 'Подводное дыхание', 'Respiration', 'Solunum', 3], ['aqua_affinity', 'Подводник', 'Aqua Affinity', 'Su Yakınlığı', 1],
  ['swift_sneak', 'Проворство', 'Swift Sneak', 'Çevik Sinsilik', 3], ['feather_falling', 'Невесомость', 'Feather Falling', 'Tüy Düşüşü', 4], ['depth_strider', 'Подводная ходьба', 'Depth Strider', 'Derinlik Gezgini', 3],
  ['frost_walker', 'Ледоход', 'Frost Walker', 'Buz Yürüyüşü', 2], ['soul_speed', 'Скорость души', 'Soul Speed', 'Ruh Hızı', 3],
];
const MOD_ENCH = [['anchor', 4], ['comet_run', 2], ['lunar_sight', 1], ['magnetism', 3], ['moon_step', 2], ['radiation_proof', 4], ['solar_charge', 3], ['sonar', 3], ['springy', 3], ['star_ward', 3], ['supernova', 3]];
const PROT = ['protection', 'fire_protection', 'blast_protection', 'projectile_protection'];

export async function tool(view) {
  await prep();
  const w = await data('world');
  const ENCH = [...GAME_ENCH.map(([id, ru, en, tr, max]) => ({ id, name: S(ru, en, tr), max })), ...MOD_ENCH.map(([id, max]) => ({ id, name: L((w.enchants[id] || {}).name) || id, max, mod: true }))];
  const byId = id => ENCH.find(e => e.id === id);
  const state = Object.fromEntries(PIECES.map(([p]) => [p, { books: new Map(), luminite: false, hazmat: false, star: false }]));
  let cur = 'chestplate', pick = 'protection', lvl = 4;
  // an example to start with: the chestplate with all four protections (the game never allows that), Unbreaking, Mending and a star core
  for (const p of PROT) state.chestplate.books.set(p, 4);
  state.chestplate.books.set('unbreaking', 3); state.chestplate.books.set('mending', 1); state.chestplate.star = true;
  const out = el('div.tl-wrap');
  const sel = el('select.tl-sel', { 'aria-label': S('Чара', 'Enchantment', 'Büyü'), onchange: e => { pick = e.target.value; lvl = byId(pick).max; drawLv(); } },
    el('optgroup', { label: S('Игры', 'The game\'s', 'Oyunun') }, ...ENCH.filter(e => !e.mod).map(e => el('option', { value: e.id }, `${e.name} (${roman(e.max)})`))),
    el('optgroup', { label: S('Мода', 'The mod\'s', 'Modun') }, ...ENCH.filter(e => e.mod).map(e => el('option', { value: e.id }, `${e.name} (${roman(e.max)})`))));
  const lvBox = el('span');
  function drawLv() { lvBox.replaceChildren(chips(Array.from({ length: byId(pick).max }, (_, i) => [i + 1, roman(i + 1)]), lvl, v => { lvl = v; })); }
  drawLv();
  const pieceChips = chips(PIECES.map(([id, ru, en, tr]) => [id, S(ru, en, tr), 'titan_god_' + id]), cur, v => { cur = v; draw(); });
  const togBox = el('div.row', { style: { gap: '8px' } });
  view.append(el('div.tl-card', pieceChips,
    el('h3', { style: { margin: '8px 0 6px', fontSize: '16px' } }, S('Зачарованная книга', 'An enchanted book', 'Büyülü kitap')),
    el('div.row', { style: { gap: '8px' } }, ic('minecraft:enchanted_book', 28, ''), sel, lvBox,
      el('button.btn.small.lum', { type: 'button', onclick: () => { const m = state[cur].books; m.set(pick, Math.max(m.get(pick) || 0, lvl)); draw(); } }, S('Положить книгу', 'Add the book', 'Kitabı ekle')),
      el('button.btn.small.ghost', { type: 'button', onclick: () => { for (const p of PROT) state[cur].books.set(p, 4); draw(); } }, S('Все 4 защиты IV', 'All 4 protections IV', 'Dört koruma IV'))),
    el('h3', { style: { margin: '12px 0 6px', fontSize: '16px' } }, S('Что ещё положить (по одному на часть)', 'What else to add (one each per piece)', 'Başka ne eklenir (parça başına bir)')), togBox), out);

  function draw() {
    const st = state[cur];
    togBox.replaceChildren(
      toggle(S('Люминит', 'Luminite', 'Luminit'), st.luminite, v => { st.luminite = v; draw(); }, 'luminite'),
      toggle(S('Часть химзащиты', 'A hazmat piece', 'Bir hazmat parçası'), st.hazmat, v => { st.hazmat = v; draw(); }, 'hazmat_' + cur),
      toggle(S('Звёздное ядро', 'Star core', 'Yıldız çekirdeği'), st.star, v => { st.star = v; draw(); }, 'star_core'),
      el('button.btn.small.ghost', { type: 'button', onclick: () => { state[cur] = { books: new Map(), luminite: false, hazmat: false, star: false }; draw(); } }, S('Очистить', 'Clear', 'Temizle')));
    const tipOf = p => {
      const s = state[p], lines = [];
      for (const [id, l] of s.books) { const e = byId(id); lines.push([`${e.name}${e.max > 1 || l > 1 ? ' ' + roman(l) : ''}`, '#aaaaaa']); }
      if (s.luminite) lines.push([S('Люминит: враги рядом светятся', 'Luminite: enemies near you glow', 'Luminit: yakındaki düşmanlar parlar'), '#55ffff']);
      if (s.hazmat) lines.push([S('Хазмат: защита от радиации, яда и иссушения', 'Hazmat: keeps radiation, poison and wither off', 'Hazmat: radyasyon, zehir ve solmaya karşı'), '#55ffff']);
      if (s.star) lines.push([S('Звёздное ядро: +2 сердца', 'Star core: +2 hearts', 'Yıldız çekirdeği: +2 kalp'), '#55ffff']);
      if (!lines.length) lines.push([S('(без улучшений)', '(no upgrades)', '(yükseltme yok)'), '#555555']);
      return mcTip(nm('titan_god_' + p), '#ff55ff', lines);
    };
    const n = k => PIECES.filter(([p]) => state[p][k]).length;
    const lum = n('luminite'), haz = n('hazmat'), star = n('star');
    const prot = PROT.filter(p => (state[cur].books.get(p) || 0) > 0).length;
    const books = state[cur].books.size;
    const pieceName = S(...PIECES.find(x => x[0] === cur).slice(1)).toLowerCase();
    const sentence = [S(`На ${pieceName} `, `Your ${pieceName}: `, `${pieceName}: `), books ? [S('ляжет ', '', ''), el('b', books + ' ' + S(books === 1 ? 'чара' : books < 5 ? 'чары' : 'чар', books === 1 ? 'enchantment' : 'enchantments', 'büyü'))] : S('пока без чар', 'no enchantments yet', 'henüz büyüsüz'),
      prot > 1 ? S(` — и ${prot} защиты сразу, чего в игре не бывает`, `, ${prot} protections at once, which the game never allows`, `, aynı anda ${prot} koruma`) : '', '. ',
      lum || haz || star ? [S('Весь комплект: ', 'The whole set: ', 'Tüm takım: '), [
        lum ? [S('враги светятся в ', 'enemies glow within ', 'düşmanlar parlar: '), el('b', nf(8 * lum) + ' ' + S('блоках', 'blocks', 'blok'))] : null,
        haz ? [S('от радиации защищено ', 'radiation kept off by ', 'radyasyon koruması '), el('b', `${haz}/4`)] : null,
        star ? [S('здоровье ', 'health ', 'can '), el('b', `+${2 * star} ♥`)] : null].filter(Boolean).flatMap((x, i) => i ? [', ', x] : [x]), '.']
        : S('Люминит, химзащита и звёздное ядро добавят комплекту подсветку врагов, защиту от радиации и сердца.', 'Luminite, hazmat and a star core add enemy glow, radiation protection and hearts to the set.', 'Luminit, hazmat ve yıldız çekirdeği takıma parlama, radyasyon koruması ve kalp ekler.')];
    out.replaceChildren(result('titan_god_' + cur, ...sentence),
      el('div.tl-cols', ...PIECES.map(([p]) => el('div', { style: { display: 'grid', gap: '6px', alignContent: 'start' } }, el('div.row', ic('titan_god_' + p, 32, ''), el('b', nm('titan_god_' + p))), tipOf(p)))),
      el('div.tl-card', el('h3', S('Что даёт весь комплект', 'What the whole set gets', 'Tüm takımın kazandıkları')), el('div.tl-stats',
        el('div.tl-stat', el('small', S('Подсветка врагов', 'Enemies glow within', 'Düşman parlaması')), el('b', lum ? nf(8 * lum) + ' ' + S('бл.', 'bl.', 'bl.') : '—'), el('small', S('8 блоков на часть с люминитом', '8 blocks per piece with luminite', 'luminitli parça başına 8 blok'))),
        el('div.tl-stat', el('small', S('Защита от радиации', 'Radiation protection', 'Radyasyon koruması')), el('b', `${haz} / 4`), el('small', S('как у химзащиты; полный комплект бога титанов и так защищает', 'like hazmat; the full titan god set protects anyway', 'hazmat gibi'))),
        el('div.tl-stat', el('small', S('Яд и иссушение', 'Poison and wither', 'Zehir ve solma')), el('b', haz ? S('смываются', 'washed off', 'temizlenir') : '—')),
        el('div.tl-stat', el('small', S('Здоровье', 'Health', 'Can')), el('b', `+${2 * star} ♥`), el('small', S('+2 сердца за звёздное ядро', '+2 hearts per star core', 'yıldız çekirdeği başına +2 kalp'))))),
      src2(S('По коду мода (Gear217.java, GodInfuseRecipe): книги кладутся на верстаке вместе с частью, у одинаковых чар остаётся высший уровень, уровни опыта не нужны и ограничений нет. Люминит, химзащита и звёздное ядро — по одному на часть.',
        'From the mod\'s code (Gear217.java, GodInfuseRecipe): books go on a crafting table with the piece, the same enchantments keep the higher level, no experience is paid and there are no limits. Luminite, hazmat and a star core: one each per piece.',
        'Modun kodundan (Gear217.java): kitaplar çalışma masasında, aynı büyülerde yüksek seviye kalır, sınır yok.')));
  }
  draw();
}
