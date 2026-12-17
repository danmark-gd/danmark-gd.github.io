// The totem core builder (2.17.0, Gear217.java): up to 4 potion effects (each kept for at least 20 s and at most 3 min:
// MAX_EFFECTS = 4, MAX_EFFECT_TICKS = 3600, the floor 20 * 20) and the four modules (pocket, keeper, blast within
// BLAST_RADIUS = 6, home). Shows the totem's tooltip, one plain sentence and the crafting steps. Potion durations: the game's
// (regeneration 45 s and so on) and the mod's own potions (CavePotions, CosmicPotions, RadPotions).
import { el } from '../core.js';
import { S, nf, prep, ic, slot, toggle, result, chain, mcTip, src2, roman } from './ui.js';

// [id, ru, en, tr, colour, variants: [label, [[effect, ticks, amp]...]]]
const E = {
  regeneration: ['Регенерация', 'Regeneration', 'Yenilenme'], speed: ['Скорость', 'Speed', 'Hız'], fire_resistance: ['Огнестойкость', 'Fire Resistance', 'Ateş Direnci'],
  strength: ['Сила', 'Strength', 'Güç'], night_vision: ['Ночное зрение', 'Night Vision', 'Gece Görüşü'], invisibility: ['Невидимость', 'Invisibility', 'Görünmezlik'],
  water_breathing: ['Подводное дыхание', 'Water Breathing', 'Su Solunumu'], jump_boost: ['Прыгучесть', 'Jump Boost', 'Zıplama'], slow_falling: ['Плавное падение', 'Slow Falling', 'Yavaş Düşüş'],
  slowness: ['Замедление', 'Slowness', 'Yavaşlık'], resistance: ['Сопротивление', 'Resistance', 'Direnç'], absorption: ['Поглощение', 'Absorption', 'Emilim'],
  health_boost: ['Прилив здоровья', 'Health Boost', 'Sağlık Artışı'], haste: ['Спешка', 'Haste', 'Acele'], star_shield: ['Звёздный щит', 'Star Shield', 'Yıldız Kalkanı'],
  titan_might: ['Мощь титана', 'Titan Might', 'Titan Gücü'], radiation_resistance: ['Защита от радиации', 'Radiation Resistance', 'Radyasyon Direnci'],
};
const T = s => s * 20;
const POTIONS = [
  ['regeneration', ['Регенерации', 'Regeneration', 'Yenilenme'], '#cd5cab', [['', [['regeneration', T(45), 0]]], ['+', [['regeneration', T(90), 0]]], ['II', [['regeneration', T(22.5), 1]]]]],
  ['swiftness', ['Стремительности', 'Swiftness', 'Çeviklik'], '#7cafc6', [['', [['speed', T(180), 0]]], ['+', [['speed', T(480), 0]]], ['II', [['speed', T(90), 1]]]]],
  ['strength', ['Силы', 'Strength', 'Güç'], '#d03a2f', [['', [['strength', T(180), 0]]], ['+', [['strength', T(480), 0]]], ['II', [['strength', T(90), 1]]]]],
  ['fire_resistance', ['Огнестойкости', 'Fire Resistance', 'Ateş Direnci'], '#ff9a3c', [['', [['fire_resistance', T(180), 0]]], ['+', [['fire_resistance', T(480), 0]]]]],
  ['turtle_master', ['Черепашьей мощи', 'the Turtle Master', 'Kaplumbağa Ustası'], '#8a7a8c', [['', [['slowness', T(20), 3], ['resistance', T(20), 2]]], ['+', [['slowness', T(40), 3], ['resistance', T(40), 2]]], ['II', [['slowness', T(20), 5], ['resistance', T(20), 3]]]]],
  ['night_vision', ['Ночного зрения', 'Night Vision', 'Gece Görüşü'], '#3f4fd8', [['', [['night_vision', T(180), 0]]], ['+', [['night_vision', T(480), 0]]]]],
  ['invisibility', ['Невидимости', 'Invisibility', 'Görünmezlik'], '#c3c7d6', [['', [['invisibility', T(180), 0]]], ['+', [['invisibility', T(480), 0]]]]],
  ['water_breathing', ['Подводного дыхания', 'Water Breathing', 'Su Solunumu'], '#3f7fd8', [['', [['water_breathing', T(180), 0]]], ['+', [['water_breathing', T(480), 0]]]]],
  ['leaping', ['Прыгучести', 'Leaping', 'Sıçrama'], '#59f27a', [['', [['jump_boost', T(180), 0]]], ['+', [['jump_boost', T(480), 0]]], ['II', [['jump_boost', T(90), 1]]]]],
  ['slow_falling', ['Плавного падения', 'Slow Falling', 'Yavaş Düşüş'], '#f2f0dc', [['', [['slow_falling', T(90), 0]]], ['+', [['slow_falling', T(240), 0]]]]],
  ['resistance', ['Сопротивления (мод)', 'Resistance (mod)', 'Direnç (mod)'], '#9aa3b8', [['', [['resistance', T(90), 0]]], ['+', [['resistance', T(240), 0]]], ['II', [['resistance', T(45), 1]]]]],
  ['absorption', ['Поглощения (мод)', 'Absorption (mod)', 'Emilim (mod)'], '#f6c84a', [['', [['absorption', T(90), 1]]], ['II', [['absorption', T(45), 3]]]]],
  ['health_boost', ['Прилива здоровья (мод)', 'Health Boost (mod)', 'Sağlık Artışı (mod)'], '#ff7a6a', [['', [['health_boost', T(180), 0]]], ['+', [['health_boost', T(480), 0]]], ['II', [['health_boost', T(90), 1]]]]],
  ['star_shield', ['Звёздного щита (мод)', 'Star Shield (mod)', 'Yıldız Kalkanı (mod)'], '#ffd36b', [['', [['star_shield', T(180), 0]]], ['+', [['star_shield', T(480), 0]]], ['II', [['star_shield', T(90), 1]]]]],
  ['titan_might', ['Мощи титана (мод)', 'Titan Might (mod)', 'Titan Gücü (mod)'], '#b18cff', [['', [['titan_might', T(180), 0]]], ['+', [['titan_might', T(480), 0]]], ['II', [['titan_might', T(90), 1]]]]],
  ['radiation_resistance', ['Защиты от радиации (мод)', 'Radiation Resistance (mod)', 'Radyasyon Direnci (mod)'], '#aaec54', [['', [['radiation_resistance', T(180), 0]]], ['+', [['radiation_resistance', T(480), 0]]]]],
];
const MODULES = [
  ['pocket', 'minecraft:ender_pearl', ['спасает, даже если тотем просто лежит в инвентаре', 'saves you even if the totem just lies in the inventory', 'totem envanterde dursa bile kurtarır']],
  ['keeper', 'minecraft:honey_bottle', ['твои эффекты не снимаются', 'your effects are not removed', 'etkilerin kaldırılmaz']],
  ['blast', 'minecraft:wind_charge', ['всех в 6 блоках отбрасывает прочь', 'throws back everyone within 6 blocks', '6 blok içindeki herkesi savurur']],
  ['home', 'minecraft:ender_eye', ['переносит тебя на твою точку возрождения', 'takes you to your spawn point', 'seni doğma noktana götürür']],
];
const MIN = 400, MAX = 3600;
const time = t => { const s = Math.round(t / 20); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export async function tool(view) {
  await prep();
  let fx = [], mods = new Set();
  const out = el('div.tl-wrap'), list = el('div.tl-pills');
  const shelf = el('div', { style: { display: 'grid', gap: '8px 18px', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 330px), 1fr))' } }, ...POTIONS.map(([id, nm, color, vars]) => el('div.row', { style: { gap: '6px', alignItems: 'center' } },
    el('img.tl-ic', { src: '', alt: '', style: { width: '28px', height: '28px' }, 'data-potion': color }),
    el('span', { style: { flex: '1 1 150px', fontSize: '15px' } }, S('Зелье ', 'Potion of ', '') + S(...nm) + (lang3() === 'tr' ? ' İksiri' : '')),
    ...vars.map(([v, effs]) => el('button.chip', { type: 'button', title: effs.map(([e, t, a]) => `${S(...E[e])} ${a ? roman(a + 1) : ''} ${time(t)}`).join(' + '),
      onclick: () => { add(effs); } }, v === '' ? time(effs[0][1]) : v === '+' ? '+ ' + time(effs[0][1]) : v + ' · ' + time(effs[0][1]))))));
  // the potion pictures are drawn by ui.js: borrow its @potion pictures through ic()
  shelf.querySelectorAll('img[data-potion]').forEach(im => { const i = ic('@potion:' + im.dataset.potion, 28, ''); im.replaceWith(i); });
  function lang3() { return document.documentElement.getAttribute('lang') || 'ru'; }
  function add(effs) {
    for (const [e, t, a] of effs) { if (fx.length >= 4) break; fx.push({ e, t, a }); }
    draw();
  }
  const modBox = el('div', { style: { display: 'grid', gap: '8px' } }, ...MODULES.map(([m, x, what]) => el('div.row', { style: { gap: '10px' } },
    toggle(ic2(m) + '', false, v => { v ? mods.add(m) : mods.delete(m); draw(); }, 'totem_module_' + m), el('small.muted', S(...what)))));
  function ic2(m) { return { pocket: S('Модуль кармана', 'Pocket Module', 'Cep Modülü'), keeper: S('Модуль сохранения', 'Keeper Module', 'Koruma Modülü'), blast: S('Модуль отбрасывания', 'Blast Module', 'Savurma Modülü'), home: S('Модуль возвращения', 'Home Module', 'Eve Dönüş Modülü') }[m]; }
  const resBox = el('div'), tipBox = el('div'), stepsBox = el('div');
  view.append(el('div.tl-wrap', resBox,
    el('div.tl-cols',
      el('div.tl-card', el('h3', S('В ядре сейчас', 'In the core now', 'Şu an çekirdekte')), list, el('div', { style: { height: '12px' } }), tipBox),
      el('div.tl-card', el('h3', S('Модули (каждый один раз)', 'Modules (each once)', 'Modüller (her biri bir kez)')), modBox)),
    el('div.tl-card', el('h3', S('Зелья в ядро (до 4 эффектов)', 'Potions into the core (up to 4 effects)', 'Çekirdeğe iksirler (en fazla 4 etki)')),
      el('p.small.muted', S('Нажми на длительность — эффект ляжет в ядро. Питьевое, взрывное или оседающее — неважно, время то же.', 'Tap a duration and the effect goes into the core. Drinkable, splash or lingering: the time is the same.', 'Bir süreye dokun: etki çekirdeğe girer.')),
      shelf),
    el('div.tl-card', el('h3', S('Как сделать', 'How to make it', 'Nasıl yapılır')), stepsBox), out));

  function draw() {
    list.replaceChildren(...(fx.length ? fx.map((f, i) => el('span.tl-pill', ic('@potion:' + colorOf(f.e), 20, ''), `${S(...E[f.e])}${f.a ? ' ' + roman(f.a + 1) : ''} · ${time(Math.max(MIN, Math.min(MAX, f.t)))}`,
      el('button.tl-x', { type: 'button', 'aria-label': S('Убрать', 'Remove', 'Kaldır'), onclick: () => { fx.splice(i, 1); draw(); } }, '×'))) : [el('span.small.muted', S('пусто — добавь зелье', 'empty: add a potion', 'boş: bir iksir ekle'))]),
      el('span.small.muted', ` ${fx.length} / 4`));
    const lines = fx.map(f => { const kept = Math.max(MIN, Math.min(MAX, f.t)); return [`${S(...E[f.e])}${f.a ? ' ' + roman(f.a + 1) : ''} (${time(kept)})${kept !== f.t ? (kept > f.t ? S(' ↑ до 20 с', ' ↑ to 20 s', ' ↑ 20 sn') : S(' ↓ до 3 мин', ' ↓ to 3 min', ' ↓ 3 dk')) : ''}`, '#5555ff']; });
    const modLines = MODULES.filter(([m]) => mods.has(m)).map(([m]) => [ic2(m), '#ffaa00']);
    const tip = mcTip(S('Тотем бессмертия', 'Totem of Undying', 'Ölümsüzlük Totemi'), '#ffff55', [
      [S('Когда спасёт тебя, даст:', 'When it saves you, it gives:', 'Seni kurtardığında verir:'), '#aaaaaa'], ...(lines.length ? lines : [[S('(обычные эффекты тотема)', '(the totem\'s usual effects)', '(totemin olağan etkileri)'), '#555555']]),
      ...(modLines.length ? [[S('Модули:', 'Modules:', 'Modüller:'), '#aaaaaa'], ...modLines] : [])]);
    const dup = new Set(), dups = fx.filter(f => dup.has(f.e) || !dup.add(f.e)).length;
    const sentence = fx.length || mods.size ? [
      S('Этот тотем, когда спасёт тебя, ', 'When this totem saves you, it ', 'Bu totem seni kurtardığında '),
      fx.length ? [S('даст: ', 'gives: ', 'verir: '), el('b', fx.map(f => `${S(...E[f.e]).toLowerCase()}${f.a ? ' ' + roman(f.a + 1) : ''} — ${time(Math.max(MIN, Math.min(MAX, f.t)))}`).join(', '))] : S('даст обычные эффекты', 'gives the usual effects', 'olağan etkileri verir'),
      mods.has('keeper') ? S(', оставит твои эффекты', ', keeps your effects', ', etkilerini korur') : '',
      mods.has('blast') ? S(', отбросит всех в 6 блоках', ', throws back everyone within 6 blocks', ', 6 bloktakileri savurur') : '',
      mods.has('home') ? S(' и перенесёт домой', ' and takes you home', ' ve seni eve götürür') : '',
      mods.has('pocket') ? S('; держать в руке не нужно', '; it need not be in your hand', '; elde tutmak gerekmez') : S('; держи его в руке', '; hold it in your hand', '; elinde tut'),
      '.', dups ? S(` Одинаковые эффекты не складываются (${dups}).`, ` The same effects do not add up (${dups}).`, ` Aynı etkiler toplanmaz (${dups}).`) : '',
    ] : [S('Положи в ядро зелья и модули — увидишь, что сделает тотем.', 'Put potions and modules into the core to see what the totem will do.', 'Çekirdeğe iksir ve modül koy.')];
    const steps = [
      { from: [['minecraft:amethyst_shard', 2], ['minecraft:iron_ingot', 1], ['minecraft:stick', 2]], to: ['totem_core_extractor', 1], title: S('Извлекатель ядра тотема', 'Totem Core Extractor', 'Totem Çekirdeği Çıkarıcı'), how: S('аметист сверху по краям, железо в центре, палки снизу по краям; 32 использования', 'amethyst on the top corners, iron in the middle, sticks on the bottom corners; 32 uses', '32 kullanım') },
      { from: [['totem_core_extractor', 1], ['minecraft:totem_of_undying', 1]], to: ['totem_core', 1], title: S('Вынь ядро', 'Take the core out', 'Çekirdeği çıkar'), how: S('извлекатель в одной руке, тотем в другой, правый клик → пустой тотем + ядро', 'the extractor in one hand, the totem in the other, right-click → an empty totem + the core', 'bir elde çıkarıcı, diğerinde totem, sağ tık') },
      ...MODULES.filter(([m]) => mods.has(m)).map(([m, x]) => ({ from: [['minecraft:gold_ingot', 4], [x, 1]], to: ['totem_module_' + m, 1], title: ic2(m), how: S('4 золотых слитка крестом вокруг', '4 gold ingots in a cross around it', 'etrafında artı şeklinde 4 altın külçe') })),
      fx.length || mods.size ? { from: [['totem_core', 1], ...(fx.length ? [['@potion:' + colorOf(fx[0].e), Math.min(4, fx.length)]] : []), ...[...mods].map(m => ['totem_module_' + m, 1])], to: ['totem_core', 1], title: S('Наполни ядро на верстаке', 'Fill the core on a crafting table', 'Çekirdeği çalışma masasında doldur'), how: S('ядро + зелья и модули, в любом порядке', 'the core + potions and modules, any order', 'çekirdek + iksirler ve modüller') } : null,
      { from: [['empty_totem', 1], ['totem_core', 1]], to: ['minecraft:totem_of_undying', 1], title: S('Собери тотем обратно', 'Put the totem back together', 'Totemi yeniden birleştir'), how: S('пустой тотем + ядро → тотем со всем этим внутри (видно в подсказке)', 'empty totem + core → a totem with all that inside (its tooltip lists it)', 'boş totem + çekirdek → içinde hepsi olan totem') },
    ].filter(Boolean);
    resBox.replaceChildren(result('minecraft:totem_of_undying', ...sentence));
    tipBox.replaceChildren(tip);
    stepsBox.replaceChildren(chain(steps));
    out.replaceChildren(src2(S('По коду мода (Gear217.java): в ядре до 4 эффектов, каждый хранится не меньше 20 с и не больше 3 минут; отбрасывание — 6 блоков. Тотем сначала даёт свои обычные эффекты, потом эффекты из ядра.',
        'From the mod\'s code (Gear217.java): up to 4 effects in the core, each kept for at least 20 s and at most 3 minutes; the blast reaches 6 blocks. The totem gives its usual effects first, then the core\'s.',
        'Modun kodundan (Gear217.java): çekirdekte en fazla 4 etki, her biri en az 20 sn, en fazla 3 dk.')));
  }
  const colorOf = e => (POTIONS.find(p => p[3].some(v => v[1].some(x => x[0] === e))) || [0, 0, '#b18cff'])[2];
  draw();
}
