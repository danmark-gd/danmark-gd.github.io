// What the wish generator (2.17.0, WishGenerator.java) would give you: tick what you carry and see the 3-6 candidates
// the server makes and the chance of each (its own choice, by weight, when the Titanchik brain is not there to choose).
// The rules are candidates() of the mod's code, the random parts counted out exactly (the Armor breaker book: always with
// a spear, otherwise 60 %; the level of the two new books: I 40 %, II 30 %, III 20 %, IV 10 %).
import { el, L, data } from '../core.js';
import { S, nf, prep, ic, toggle, result, src2, slider, roman, bar } from './ui.js';

const HAMMER = [['throwing', 4], ['starfall', 3], ['homing', 3], ['chain_lightning', 3], ['gravity_burst', 4], ['meteor_god', 2]];

export async function tool(view) {
  await prep();
  const w = await data('world');
  const en = id => L((w.enchants[id] || {}).name) || id;
  const inv = { spear: false, weapon: true, hammer: false, armor: true, pickaxe: true, food: 20, low: false, quartz: false, meteors: false };
  const out = el('div.tl-wrap');
  const T = (k, label, icon) => toggle(label, inv[k], v => { inv[k] = v; draw(); }, icon);
  view.append(el('div.tl-card', el('h3', S('Что у тебя в инвентаре', 'What you carry', 'Envanterinde ne var')),
    el('div.row', { style: { gap: '8px' } },
      T('spear', S('копьё', 'a spear', 'mızrak'), 'meteor_spear'), T('weapon', S('другое оружие (меч, топор, лук…)', 'another weapon (sword, axe, bow…)', 'başka silah (kılıç, balta, yay…)'), 'star_blade'),
      T('hammer', S('молот', 'a hammer', 'çekiç'), 'meteor_hammer'), T('armor', S('броня', 'armor', 'zırh'), 'minecraft:diamond_chestplate'),
      T('pickaxe', S('кирка', 'a pickaxe', 'kazma'), 'minecraft:diamond_pickaxe'), T('low', S('здоровья меньше 60 %', 'health below 60 %', 'can %60\'tan az'), 'tyrant_heart'),
      T('quartz', S('звёздный кварц, титан или божественное', 'star quartz, titanium or divine things', 'yıldız kuvarsı, titanyum'), 'star_quartz_shard'),
      T('meteors', S('метеориты', 'meteorites', 'göktaşları'), 'meteorite')),
    slider(S('Еды (штук)', 'Food (pieces)', 'Yiyecek (adet)'), 0, 64, 1, inv.food, v => { inv.food = v; draw(); })), out);

  function candidates(withBreaker) {
    const weapon = inv.spear || inv.weapon || inv.hammer;
    const c = [];
    c.push({ id: 'illusification', w: weapon ? 4 : 1.5, icon: 'minecraft:enchanted_book', name: S('Книга «Иллюзификация» I–IV', 'Book: Illusification I–IV', 'Kitap: İllüzifikasyon I–IV'), lv: true });
    if (withBreaker) c.push({ id: 'armor_breaker', w: inv.spear ? 5 : 1, icon: 'minecraft:enchanted_book', name: S('Книга «Бронелом» I–IV', 'Book: Armor Breaker I–IV', 'Kitap: Zırh Kırıcı I–IV'), lv: true });
    if (inv.hammer) c.push({ id: 'hammer_book', w: 3, icon: 'minecraft:enchanted_book', name: S('Книга для молота: ', 'A hammer book: ', 'Çekiç kitabı: ') + HAMMER.map(([e, m]) => `${en(e)} 1–${m}`).join(', ') });
    if (inv.armor) c.push({ id: 'armor_book', w: 2.5, icon: 'minecraft:enchanted_book', name: S('Книга для брони: Защита IV, Прочность III или Починка', 'An armor book: Protection IV, Unbreaking III or Mending', 'Zırh kitabı: Koruma IV, Kırılmazlık III ya da Tamir') });
    if (inv.pickaxe) c.push({ id: 'pick_book', w: 2, icon: 'minecraft:enchanted_book', name: S('Книга для кирки: Эффективность V или Удача III', 'A pickaxe book: Efficiency V or Fortune III', 'Kazma kitabı: Verimlilik V ya da Servet III') });
    if (inv.food < 12) c.push({ id: 'carrots', w: inv.food === 0 ? 4 : 2.5, icon: 'minecraft:golden_carrot', name: S('16 золотых морковок', '16 golden carrots', '16 altın havuç') });
    if (inv.low) c.push({ id: 'healing', w: 3, icon: 'minecraft:splash_potion', name: S('3 взрывных зелья исцеления II', '3 splash potions of Healing II', '3 fırlatılabilir Şifa II iksiri') });
    if (inv.quartz) c.push({ id: 'drops', w: 3, icon: 'star_quartz_drop', name: S('8 капель звёздного кварца', '8 star quartz drops', '8 yıldız kuvarsı damlası') });
    if (inv.meteors) c.push({ id: 'compressed', w: 1.5, icon: 'compressed_meteorite', name: S('2 сжатых метеорита', '2 compressed meteorites', '2 sıkıştırılmış göktaşı') });
    if (!weapon) c.push({ id: 'sword', w: 2, icon: 'minecraft:diamond_sword', name: S('Алмазный меч', 'A diamond sword', 'Elmas kılıç') });
    if (c.length < 4) c.push({ id: 'xp', w: 1, icon: 'minecraft:experience_bottle', name: S('16 пузырьков опыта', '16 bottles o\' enchanting', '16 büyü şişesi') });
    if (c.length < 4) c.push({ id: 'diamonds', w: 1, icon: 'minecraft:diamond', name: S('4 алмаза', '4 diamonds', '4 elmas') });
    while (c.length > 6) { let low = 2; for (let i = 3; i < c.length; i++) if (c[i].w < c[low].w) low = i; c.splice(low, 1); }
    return c;
  }
  function draw() {
    // the Armor breaker book: always with a spear, else 60 % of the time; both branches, each with its weight
    const branches = inv.spear ? [[1, candidates(true)]] : [[0.6, candidates(true)], [0.4, candidates(false)]];
    const p = new Map(), shown = new Map();
    for (const [bp, c] of branches) {
      const sum = c.reduce((a, x) => a + x.w, 0);
      for (const x of c) { p.set(x.id, (p.get(x.id) || 0) + bp * x.w / sum); shown.set(x.id, { ...x, inList: (shown.get(x.id)?.inList || 0) + bp }); }
    }
    const rows = [...shown.values()].sort((a, b) => p.get(b.id) - p.get(a.id));
    const top = rows[0], ill = p.get('illusification') || 0, br = p.get('armor_breaker') || 0;
    const sentence = [S('Чаще всего выпадает: ', 'Most often it gives: ', 'En sık verdiği: '), el('b', top.name), ` (${nf(p.get(top.id) * 100, 0)} %)`,
      S('. Шанс на «Иллюзификацию» — ', '. The chance of Illusification: ', '. İllüzifikasyon şansı: '), el('b', nf(ill * 100, 0) + ' %'), S(', на «Бронелом» — ', ', of Armor Breaker: ', ', Zırh Kırıcı: '), el('b', nf(br * 100, 0) + ' %'),
      S('; уровень IV — лишь у каждой десятой такой книги.', '; only one such book in ten is level IV.', '; bu kitapların yalnızca onda biri IV. seviye.')];
    const table = el('table.tl-table', el('tr', el('th', ''), el('th', S('Что', 'What', 'Ne')), el('th', S('Шанс', 'Chance', 'Şans'))),
      ...rows.map(x => el('tr', el('td', ic(x.icon, 28, '')), el('td', x.name, x.inList < 1 ? el('small.muted', ' ' + S(`(в списке в ${nf(x.inList * 100)} % случаев)`, `(in the list ${nf(x.inList * 100)} % of the time)`, `(listede %${nf(x.inList * 100)})`)) : ''),
        el('td', { style: { minWidth: '120px' } }, bar(p.get(x.id), nf(p.get(x.id) * 100, 1) + ' %')))));
    const levels = el('div.tl-stats', ...[40, 30, 20, 10].map((v, i) => el('div.tl-stat', el('small', S('Уровень ', 'Level ', 'Seviye ') + roman(i + 1)), el('b', v + ' %'))));
    out.replaceChildren(result('wish_generator', ...sentence),
      el('div.tl-card', el('h3', S('Из чего выбирает генератор', 'What the generator chooses from', 'Üretici neyin arasından seçer')), el('div.tl-scroll', table),
        el('p.small.muted', { style: { marginTop: '8px' } }, S(`Кандидатов: ${[...new Set(branches.map(b => b[1].length))].join(' или ')}. Если у тебя установлен мозг Титанчика, выбирает его скрытая сеть — но только из этих вещей; без него генератор выбирает сам, по этим шансам.`,
          `Candidates: ${[...new Set(branches.map(b => b[1].length))].join(' or ')}. With the Titanchik brain installed, its hidden network chooses, but only among these; without it the generator chooses by these chances.`, 'Titançik beyni varsa onun ağı bunların arasından seçer.'))),
      el('div.tl-card', el('h3', S('Уровень новых книг', 'The level of the new books', 'Yeni kitapların seviyesi')), levels,
        el('p.small.muted', { style: { marginTop: '8px' } }, S('«Иллюзификация» и «Бронелом» бывают только из генератора желаний. Ключ — 1 желание; генератор стоит в каждой 4-й заброшенной лаборатории.', 'Illusification and Armor Breaker come only from the wish generator. One key is one wish; the generator stands in every 4th abandoned lab.', 'Bu iki kitap yalnızca dilek üreticisinden çıkar.'))),
      src2(S('Правила — функция candidates() из WishGenerator.java мода: веса, «не больше шести, две книги остаются», уровни 40/30/20/10 %. Еда считается штуками.', 'The rules are candidates() of the mod\'s WishGenerator.java: the weights, "at most six, the two books stay", the levels 40/30/20/10 %. Food is counted in pieces.', 'Kurallar modun WishGenerator.java dosyasındaki candidates() işlevidir.')));
  }
  draw();
}
