// Armor Breaker (2.17.0, Content217.java): a spear's hit takes only half its health damage (BREAKER_HEALTH = 0.5) and wears
// the armor piece it struck by round(damage x 2) x 12 (WEAR_PER_HALF_HEART) x 1/2/4/8 (BREAK_MULT), as wear() has it.
// Where you hit picks the piece: the top 20 % of the target - helmet, 45-80 % - chestplate, 20-45 % - leggings, lower - boots.
// Unbreaking on the armor works as in the game: each point of wear is kept with the chance 60 % + 40 % / (level + 1).
import { el } from '../core.js';
import { S, nf, prep, ic, chips, slider, result, src2, roman, bar } from './ui.js';

const SLOTS = [['helmet', 'Шлем', 'Helmet', 'Miğfer', 11], ['chestplate', 'Нагрудник', 'Chestplate', 'Göğüslük', 16], ['leggings', 'Поножи', 'Leggings', 'Pantolon', 15], ['boots', 'Ботинки', 'Boots', 'Botlar', 13]];
// the game's armor durability: base per slot (11/16/15/13) times the material's number; the titan god armor: the spec
const MATS = [
  ['leather', 'Кожаная', 'Leather', 'Deri', 5], ['golden', 'Золотая', 'Golden', 'Altın', 7], ['copper', 'Медная', 'Copper', 'Bakır', 11], ['chainmail', 'Кольчужная', 'Chainmail', 'Zincir', 15],
  ['iron', 'Железная', 'Iron', 'Demir', 15], ['diamond', 'Алмазная', 'Diamond', 'Elmas', 33], ['netherite', 'Незеритовая', 'Netherite', 'Netherit', 37], ['titan_god', 'Бога титанов', 'Titan god', 'Titan tanrısı', 66],
];
const MULT = [1, 2, 4, 8];

export async function tool(view) {
  await prep();
  let lvl = 3, dmg = 10, mat = 'diamond', slot = 'chestplate', unb = 0;
  const out = el('div.tl-wrap');
  const icOf = (m, s) => m === 'titan_god' ? 'titan_god_' + s : 'minecraft:' + m + '_' + s;
  // the target: click where you hit (a figure, as tall as a player, in the four zones of the mod)
  const fig = el('canvas.tl-canvas', { width: 120, height: 200, style: { maxWidth: '150px', background: 'transparent', cursor: 'pointer' }, 'aria-label': S('Куда бить', 'Where to hit', 'Nereye vur') });
  const ZONES = [['helmet', 0, 0.2], ['chestplate', 0.2, 0.55], ['leggings', 0.55, 0.8], ['boots', 0.8, 1]];   // from the top: 0-20 %, 20-55 %, 55-80 %, 80-100 %
  fig.addEventListener('pointerdown', e => {
    const r = fig.getBoundingClientRect(), y = (e.clientY - r.top) / r.height;
    const z = ZONES.find(([, a, b]) => y >= a && y < b) || ZONES[3];
    slot = z[0]; slotChips.set(slot); draw();
  });
  const slotChips = chips(SLOTS.map(([id, ru, en, tr]) => [id, S(ru, en, tr)]), slot, v => { slot = v; draw(); }, S('Часть:', 'Piece:', 'Parça:'));
  view.append(el('div.tl-cols',
    el('div.tl-card',
      chips([1, 2, 3, 4].map(n => [n, roman(n)]), lvl, v => { lvl = v; draw(); }, S('Бронелом', 'Armor Breaker', 'Zırh Kırıcı')),
      slider(S('Урон удара (до брони)', 'Hit damage (before armor)', 'Vuruş hasarı (zırhtan önce)'), 1, 30, 0.5, dmg, v => { dmg = v; draw(); }, v => `${nf(v, 1)} (${nf(v / 2, 2)} ♥)`),
      chips(MATS.map(([id, ru, en, tr]) => [id, S(ru, en, tr), icOf(id, 'chestplate')]), mat, v => { mat = v; draw(); }, S('Броня:', 'Armor:', 'Zırh:')),
      slotChips,
      chips([0, 1, 2, 3].map(n => [n, n ? roman(n) : S('нет', 'none', 'yok')]), unb, v => { unb = v; draw(); }, S('Прочность на броне:', 'Unbreaking on the armor:', 'Zırhta Kırılmazlık:'))),
    el('div.tl-card', { style: { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '14px', alignItems: 'center' } }, fig,
      el('div', el('b', S('Куда попал — то и износится', 'What you hit is what wears', 'Neresi vurulursa o aşınır')),
        el('p.small.muted', S('Верх 20 % роста — шлем, 45–80 % — нагрудник, 20–45 % — поножи, ниже — ботинки. Нажми на фигуру. Пустой слот — износа нет. Броня коня, волка и титана тоже изнашивается.',
          'The top 20 % of the height: helmet, 45–80 %: chestplate, 20–45 %: leggings, lower: boots. Tap the figure. An empty slot: no wear. Horse, wolf and titan armor wears too.', 'Üst %20 miğfer, %45–80 göğüslük, %20–45 pantolon, alt botlar.'))))), out);

  function drawFig() {
    const c = fig.getContext('2d'), W = 120, H = 200;
    c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = false;
    const col = { helmet: '#8fd0ff', chestplate: '#b18cff', leggings: '#ffd36b', boots: '#aaec54' };
    // a blocky figure: head, body with arms, legs, feet; each zone lit when chosen
    const part = (z, x, y, w, h) => { c.fillStyle = slot === z ? col[z] : '#5a4f8a'; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y + h - 3, w, 3); };
    part('helmet', 38, 2, 44, 38);
    part('chestplate', 30, 42, 60, 66); part('chestplate', 14, 44, 14, 56); part('chestplate', 92, 44, 14, 56);
    part('leggings', 32, 110, 25, 50); part('leggings', 63, 110, 25, 50);
    part('boots', 30, 162, 28, 36); part('boots', 62, 162, 28, 36);
    c.fillStyle = '#1b1736'; c.fillRect(48, 14, 24, 12); c.fillStyle = '#aaec54'; c.fillRect(64, 16, 5, 3);
    // the zone lines of the mod: 20 %, 45 %, 80 % from the bottom
    c.fillStyle = 'rgba(255,255,255,.6)';
    for (const f of [0.2, 0.45, 0.8]) for (let x = 0; x < W; x += 6) c.fillRect(x, Math.round(H * (1 - f)), 3, 1);
  }
  function draw() {
    drawFig();
    const m = MATS.find(x => x[0] === mat), sl = SLOTS.find(x => x[0] === slot);
    const durOf = s => (mat === 'titan_god' ? { helmet: 726, chestplate: 1056, leggings: 990, boots: 858 }[s[0]] : s[4] * m[4]);
    const keep = unb ? 0.6 + 0.4 / (unb + 1) : 1;
    // the code counts the hit's damage twice over as half-hearts (wear(): round(hit x 2) x 12 x mult; 10 damage -> 240 at I)
    const wear = Math.max(1, Math.round(dmg * 2)) * 12 * MULT[lvl - 1], avg = wear * keep;
    const dur = durOf(sl), hits = Math.max(1, Math.ceil(dur / avg));
    const sentence = [S('Бронелом ', 'Armor Breaker ', 'Zırh Kırıcı '), el('b', roman(lvl)), S(' при ударе в ', ' with a hit of ', ', '), el('b', nf(dmg, 1)), S(' урона снимает ', ' damage takes ', ' hasarlı vuruşta '),
      el('b', nf(avg, 0)), S(' прочности', ' durability', ' dayanıklılık alır'), unb ? S(` (в среднем, с Прочностью ${roman(unb)})`, ` (on average, with Unbreaking ${roman(unb)})`, ` (ortalama, Kırılmazlık ${roman(unb)})`) : '', ': ',
      el('b', S(sl[1], sl[2], sl[3]).toLowerCase()), ` (${S(m[1], m[2], m[3]).toLowerCase()} ${S('броня', 'armor', 'zırh')}, ${nf(dur)}) `,
      hits === 1 ? el('b', S('ломается с одного удара', 'breaks in one hit', 'tek vuruşta kırılır')) : [S('ломается за ', 'breaks in ', ''), el('b', nf(hits) + ' ' + S(hits < 5 ? 'удара' : 'ударов', 'hits', 'vuruşta kırılır'))],
      S(`. Здоровью цели достаётся только ${nf(dmg / 2, 1)} урона.`, `. The target's health takes only ${nf(dmg / 2, 1)} damage.`, `. Hedefin canına yalnızca ${nf(dmg / 2, 1)} hasar.`)];
    const rows = SLOTS.map(s => { const d = durOf(s), h = Math.max(1, Math.ceil(d / avg)); return el('tr' + (s[0] === slot ? '.on' : ''), el('td', ic(icOf(mat, s[0]), 28, '')), el('td', S(s[1], s[2], s[3])), el('td', nf(d)),
      el('td', { style: { minWidth: '130px' } }, bar(Math.min(1, avg / d), h === 1 ? S('1 удар', '1 hit', '1 vuruş') : nf(h) + ' ' + S(h < 5 ? 'удара' : 'ударов', 'hits', 'vuruş')))); });
    const lv = MULT.map((k, i) => el('div.tl-stat' + (i + 1 === lvl ? '' : ''), { style: i + 1 === lvl ? { outline: '2px solid var(--lum)' } : null }, el('small', S('Уровень ', 'Level ', 'Seviye ') + roman(i + 1)), el('b', nf(Math.max(1, Math.round(dmg * 2)) * 12 * k * keep)), el('small', S('прочности за удар', 'durability a hit', 'vuruş başına'))));
    out.replaceChildren(result(icOf(mat, slot), ...sentence),
      el('div.tl-cols',
        el('div.tl-card', el('h3', S('Вся броня этого вида', 'The whole set of this kind', 'Bu türün tüm takımı')), el('div.tl-scroll', el('table.tl-table', el('tr', el('th', ''), el('th', S('Часть', 'Piece', 'Parça')), el('th', S('Прочность', 'Durability', 'Dayanıklılık')), el('th', S('Ударов до поломки', 'Hits to break', 'Kırılana kadar'))), ...rows))),
        el('div.tl-card', el('h3', S('Износ за удар по уровням', 'Wear per hit by level', 'Seviyeye göre aşınma')), el('div.tl-stats', ...lv),
          el('p.small.muted', { style: { marginTop: '8px' } }, S('Бронелом — только для копий (обычных и метеоритного). С ним на копье могут быть лишь Выпад, Острота и Прочность. Бывает только из генератора желаний.',
            'Armor Breaker is for spears only (the game\'s and the meteor spear). With it a spear can have only Lunge, Sharpness and Unbreaking. It comes only from the wish generator.', 'Yalnızca mızraklar için. Sadece dilek üreticisinden çıkar.')))),
      src2(S('Формула из Content217.java: износ = урон удара × 2 × 12 × (1, 2, 4, 8) — удар в 10 урона снимает 240 на I. Прочность брони — как в игре (основа слота × число материала), брони бога титанов — 726 / 1056 / 990 / 858.',
        'The formula of Content217.java: wear = the hit\'s damage × 2 × 12 × (1, 2, 4, 8): a hit of 10 takes 240 at I. Armor durability as in the game (slot base × material number); the titan god armor: 726 / 1056 / 990 / 858.',
        'Content217.java formülü: aşınma = yarım kalp cinsinden hasar × 12 × (1, 2, 4, 8).')));
  }
  draw();
}
