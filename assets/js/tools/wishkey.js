// Wish keys (2.17.0): how many to copy and what it costs (wish_key_copy: 1 key + 8 compressed meteorites -> 2 keys;
// compressed_meteorite: 9 meteorites), and how many abandoned-lab chests you open on average to find them (a chest has
// keys 25 % of the time, 1-3 of them).
import { el } from '../core.js';
import { S, nf, prep, ic, slot, need, stepper, result, chain, src2, bar, ruN } from './ui.js';

export async function tool(view) {
  await prep();
  let have = 1, want = 5;
  const out = el('div.tl-wrap');
  view.append(el('div.tl-card', el('div.row', { style: { gap: '12px 26px' } },
    stepper(S('Ключей есть', 'Keys you have', 'Elindeki anahtar'), 0, 64, have, v => { have = v; draw(); }),
    stepper(S('Ключей нужно', 'Keys you want', 'İstediğin anahtar'), 1, 64, want, v => { want = v; draw(); }))), out);
  function draw() {
    const copies = have >= 1 ? Math.max(0, want - have) : Math.max(0, want - 1);
    const comp = 8 * copies, met = 9 * comp;
    // chests: each has keys 25 % of the time, 1-3 (2 on average): half a key per chest
    const missing = have >= 1 ? 0 : 1;
    const pAny = n => 1 - Math.pow(0.75, n);
    const sentence = want <= have
      ? [S('Ключей уже хватает: ', 'You already have enough keys: ', 'Yeterince anahtarın var: '), el('b', nf(have)), S(' — это столько же желаний.', ', as many wishes.', ' dilek.')]
      : missing && copies === 0      // (1.0.0: with no key and one wanted it went on: "then make 0 copies, that is 0 meteorites")
      ? [S('Найди один ключ в сундуке заброшенной лаборатории (в среднем 4 сундука): первый ключ не сделать, его можно только найти.', 'Find one key in a chest of an abandoned lab (4 chests on average): the first key cannot be made, only found.', 'Terk edilmiş laboratuvarın sandığında bir anahtar bul (ortalama 4 sandık): ilk anahtar yapılamaz, yalnızca bulunur.')]
      : [missing ? [S('Сначала найди один ключ в сундуке заброшенной лаборатории (в среднем 4 сундука). Потом сделай ', 'First find one key in a chest of an abandoned lab (4 chests on average). Then make ', 'Önce terk edilmiş laboratuvarda bir anahtar bul. Sonra yap: ')] : S('Сделай ', 'Make ', 'Yap: '), el('b', nf(copies) + ' ' + S(ruN(copies, 'копию', 'копии', 'копий'), copies === 1 ? 'copy' : 'copies', 'kopya')),
        S(' — это ', ': that is ', ': '), el('b', nf(comp) + ' ' + S(ruN(comp, 'сжатый метеорит', 'сжатых метеорита', 'сжатых метеоритов'), 'compressed meteorites', 'sıkıştırılmış göktaşı')), S(', то есть ', ', or ', ', yani '), el('b', nf(met) + ' ' + S(ruN(met, 'метеорит', 'метеорита', 'метеоритов'), 'meteorites', 'göktaşı')),
        S('. Каждый лишний ключ стоит 72 метеорита.', '. Every extra key costs 72 meteorites.', '. Her ek anahtar 72 göktaşı.')];
    const steps = [
      { from: [['meteorite', 9]], to: ['compressed_meteorite', Math.max(1, comp)], title: S(`Сожми метеориты ×${comp}`, `Compress meteorites ×${comp}`, `Göktaşı sıkıştır ×${comp}`), how: S('9 метеоритов на верстаке (и обратно: 1 → 9)', '9 meteorites on a crafting table (and back: 1 → 9)', '9 göktaşı (ve geri: 1 → 9)') },
      { from: [['wish_key', 1], ['compressed_meteorite', 8]], to: ['wish_key', 2], title: S(`Скопируй ключ ×${copies}`, `Copy the key ×${copies}`, `Anahtarı kopyala ×${copies}`), how: S('ключ в центре, 8 сжатых метеоритов вокруг → 2 ключа', 'the key in the middle, 8 compressed meteorites around → 2 keys', 'anahtar ortada, 8 sıkıştırılmış göktaşı etrafında → 2 anahtar') },
    ];
    const grid = el('div.craft', el('div.grid', ['compressed_meteorite', 'compressed_meteorite', 'compressed_meteorite', 'compressed_meteorite', 'wish_key', 'compressed_meteorite', 'compressed_meteorite', 'compressed_meteorite', 'compressed_meteorite'].map(id => slot(id, 0, { size: 'sm' }))),
      el('div.arrow'), slot('wish_key', 2));
    const chests = [1, 2, 4, 8, 12].map(n => el('tr', el('td', S(`${n} ${n === 1 ? 'сундук' : n < 5 ? 'сундука' : 'сундуков'}`, `${n} chest${n > 1 ? 's' : ''}`, `${n} sandık`)),
      el('td', { style: { minWidth: '140px' } }, bar(pAny(n), nf(pAny(n) * 100) + ' %')), el('td', '≈ ' + nf(n * 0.5, 1))));
    out.replaceChildren(result('wish_key', ...sentence),
      el('div.tl-cols',
        el('div.tl-card', el('h3', S('Нужно', 'You need', 'Gerekenler')), el('div.tl-needs', need('meteorite', met, S(`= ${nf(comp)} сжатых`, `= ${nf(comp)} compressed`, '')), need('compressed_meteorite', comp), need('wish_key', have ? 0 : 1, S('для первой копии нужен хотя бы один', 'the first copy needs at least one', 'ilk kopya için en az bir tane'))),
          el('div', { style: { marginTop: '14px', overflowX: 'auto' } }, grid)),
        el('div.tl-card', el('h3', S('Шаг за шагом', 'Step by step', 'Adım adım')), chain(steps))),
      el('div.tl-card', el('h3', S('Или найти в заброшенных лабораториях', 'Or find them in abandoned labs', 'Ya da terk edilmiş laboratuvarlarda bul')),
        el('table.tl-table', el('tr', el('th', S('Открыть', 'Open', 'Aç')), el('th', S('Хотя бы один ключ', 'At least one key', 'En az bir anahtar')), el('th', S('Ключей в среднем', 'Keys on average', 'Ortalama anahtar'))), ...chests),
        el('p.small.muted', { style: { marginTop: '8px' } }, S('В сундуке ключи бывают в 25 % случаев, по 1–3 штуки — в среднем полключа на сундук. Сам генератор желаний стоит в каждой 4-й лаборатории.', 'A chest has keys 25 % of the time, 1–3 of them: half a key per chest on average. The wish generator itself stands in every 4th lab.', 'Sandıkta %25 ihtimalle 1–3 anahtar olur.'))),
      src2(S('Рецепты мода 2.17.0: wish_key_copy и compressed_meteorite; добыча — таблица сундуков chests/abandoned_lab.', 'The mod\'s 2.17.0 recipes wish_key_copy and compressed_meteorite; the loot: the chests/abandoned_lab table.', 'Modun 2.17.0 tarifleri.')));
  }
  draw();
}
