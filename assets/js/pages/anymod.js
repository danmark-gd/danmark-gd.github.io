// AnyMod: friends without the mods can join and see everything (25.12.2026). The pictures are real screenshots of the game.
import { el, lang } from '../core.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const DIR = 'projects/anymod/';
const FILES = [
  ['26.4', 'anymod-2.0.0+26.4.jar', '71e4d97211407a201c2dc45d5b29d868c9ad5c7dc43e9dea1ae4e74f81c4a2a5'],
  ['26.3', 'anymod-2.0.0+26.3.jar', '521c2b39940fd60f0c0bcf45fa65a0c0828cd6df91347864c0f0f9656ce53323'],
];

export function anymod(view) {
  // the preview: what a friend without the mods sees before and after, and what the player with the mods sees
  const VIEWS = [
    ['none', S('Друг, без AnyMod', 'Friend, without AnyMod', 'Arkadaş, AnyMod yok'), null,
      S('Сервер с модами не пускает друга.', 'The server with mods does not let the friend in.', 'Modlu sunucu arkadaşı içeri almıyor.')],
    ['friend', S('Друг, с AnyMod', 'Friend, with AnyMod', 'Arkadaş, AnyMod var'), 'friend.webp',
      S('У друга обычный Minecraft без единого мода. AnyMod стоит только на сервере.', 'The friend has plain Minecraft without a single mod. AnyMod is only on the server.', 'Arkadaşta tek bir mod bile yok. AnyMod yalnızca sunucuda.')],
    ['owner', S('Игрок со всеми модами', 'Player with all the mods', 'Tüm modları olan oyuncu'), 'owner.webp',
      S('То же место глазами игрока, у которого стоят все эти моды.', 'The same place as seen by a player who has all these mods.', 'Aynı yer, tüm bu modlara sahip oyuncunun gözünden.')],
  ];
  const stage = el('div.am-stage'), said = el('p.small.muted', { 'aria-live': 'polite' });
  const chips = el('div.row', { role: 'group', 'aria-label': S('Чьими глазами смотреть', 'Whose eyes to look through', 'Kimin gözünden') });
  const show = id => {
    const [, label, file, text] = VIEWS.find(v => v[0] === id);
    [...chips.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    stage.replaceChildren(file ? el('img', { src: DIR + file, alt: label + '. ' + text, width: 998, height: 595 })
      : el('div.am-lost', el('b', S('Соединение потеряно', 'Connection Lost', 'Bağlantı Kesildi')), el('span', S('Ошибка сетевого протокола', 'Network Protocol Error', 'Ağ Protokolü Hatası'))));
    said.textContent = text;
  };
  chips.append(...VIEWS.map(([id, label]) => el('button.chip', { type: 'button', 'data-id': id, onclick: () => show(id) }, label)));
  show('friend');

  view.append(el('h1', 'AnyMod'),
    el('p.lead', S('Друг может зайти к тебе в мир с модами, даже если у него этих модов нет. И он всё увидит: оружие, блоки, мобов и эффекты.',
      'A friend can join your world with mods even without having those mods, and see it all: weapons, blocks, mobs and effects.',
      'Arkadaşın, modların onda olmasa bile modlu dünyana girebilir ve her şeyi görür: silahlar, bloklar, yaratıklar, etkiler.')),
    el('p.row', FILES.map(([mc, file], i) => el(i ? 'a.btn.ghost' : 'a.btn.lum', { href: DIR + encodeURIComponent(file), download: file },
      S(`Скачать для Minecraft ${mc} (2 МБ)`, `Download for Minecraft ${mc} (2 MB)`, `Minecraft ${mc} için indir (2 MB)`)))),
    el('h2', S('Посмотри сам', 'See for yourself', 'Kendin gör')),
    el('div.panel', chips, stage, said),
    el('p.small.muted', S('На снимках мобы и вещи из Cosmic Cannon, Mutant Monsters, Ender Zoology и Farmer\'s Delight.', 'The screenshots show mobs and items from Cosmic Cannon, Mutant Monsters, Ender Zoology and Farmer\'s Delight.', 'Görüntülerde Cosmic Cannon, Mutant Monsters, Ender Zoology ve Farmer\'s Delight var.')),
    el('h2', S('Что оно делает', 'What it does', 'Ne yapar')),
    el('ul',
      el('li', S('Вещи и блоки из модов видны со своими текстурами и названиями.', 'Items and blocks from mods keep their own textures and names.', 'Mod eşyaları ve blokları kendi dokuları ve adlarıyla görünür.')),
      el('li', S('Мобы выглядят по-настоящему: ходят, краснеют от удара и падают.', 'Mobs look like themselves: they walk, turn red when hit and fall over.', 'Yaratıklar gerçek hâlleriyle görünür: yürür, vurulunca kızarır, düşer.')),
      el('li', S('Можно драться чужим оружием, и мобы бьют в ответ.', 'You can fight with weapons from the mods, and the mobs hit back.', 'Mod silahlarıyla dövüşebilirsin, yaratıklar da karşılık verir.')),
      el('li', S('Новые эффекты видны со значками и временем.', 'New effects are shown with icons and time.', 'Yeni etkiler simge ve süreyle gösterilir.'))),
    el('h2', S('Как поставить', 'How to install', 'Nasıl kurulur')),
    el('ol',
      el('li', S('Положи AnyMod и Fabric API в папку mods на сервере. Если играете в твоём мире по сети, то в свою папку mods. Нужен Fabric Loader 0.19.3 или новее.',
        'Put AnyMod and Fabric API into the server\'s mods folder, or into your own if friends join your world over LAN. Fabric Loader 0.19.3 or newer is needed.', 'AnyMod ve Fabric API\'yi sunucunun mods klasörüne koy; LAN dünyasıysa kendi mods klasörüne. Fabric Loader 0.19.3+ gerekir.')),
      el('li', S('Друзья ничего не ставят. При входе игра предложит набор ресурсов, нужно нажать «Да».', 'Friends install nothing. When joining, the game offers a resource pack: press Yes.', 'Arkadaşlar bir şey kurmaz. Girişte kaynak paketi önerilir: Evet\'e bas.')),
      el('li', S('Мобы Cosmic Cannon уже внутри. Если на сервере другие моды с мобами, зайди туда один раз с этими модами, с AnyMod и с правами оператора. Подожди минуту, и пусть друзья перезайдут.',
        'Cosmic Cannon\'s mobs are already inside. For other mods with mobs, join the server once with those mods, AnyMod and operator rights. Wait a minute, then let friends rejoin.', 'Cosmic Cannon yaratıkları hazır. Başka modlar için sunucuya bir kez o modlar, AnyMod ve operatör yetkisiyle gir; bir dakika bekle, arkadaşlar yeniden girsin.')),
      el('li', S('Раньше стоял Cosmic Bridge? Удали его: AnyMod его заменяет.', 'Had Cosmic Bridge before? Delete it: AnyMod replaces it.', 'Önceden Cosmic Bridge mi vardı? Sil: yerini AnyMod aldı.'))),
    el('h2', S('Чего оно не умеет', 'What it cannot do', 'Ne yapamaz')),
    el('ul',
      el('li', S('Моды с библиотекой WunderLib (например, BetterNether) сами не пускают игроков без мода.', 'Mods with the WunderLib library (such as BetterNether) refuse players without them by themselves.', 'WunderLib kullanan modlar (ör. BetterNether) modu olmayanları kendileri almaz.')),
      el('li', S('Мод должен стоять на сервере или у хозяина мира. Если он есть только у друга, его вещей в мире не будет.', 'The mod must be on the server or in the world owner\'s game. If only a friend has it, its things are not in the world.', 'Mod sunucuda ya da dünya sahibinde olmalı.')),
      el('li', S('Особые движения мобов и некоторые мелкие детали не видны.', 'Special mob animations and some small details are not shown.', 'Özel yaratık hareketleri ve bazı küçük ayrıntılar görünmez.')),
      el('li', S('С другими модами проверено на 26.4, на 26.3 пока только с Cosmic Cannon.', 'Tested with other mods on 26.4; on 26.3 only with Cosmic Cannon so far.', 'Diğer modlarla 26.4\'te denendi; 26.3\'te şimdilik yalnızca Cosmic Cannon ile.'))),
    ...FILES.map(([mc, , sha]) => el('p.small.muted', { style: { overflowWrap: 'anywhere' } }, `SHA-256 (${mc}): ${sha}`)),
    el('p.small.muted', S('Внутри лежит библиотека ', 'Inside is the library ', 'İçindeki kitaplık: '), el('a', { href: 'https://github.com/Patbox/polymer', target: '_blank', rel: 'noopener' }, 'Polymer'), S(' (автор Patbox, лицензия LGPL-3.0).', ' (by Patbox, LGPL-3.0 licence).', ' (Patbox, LGPL-3.0).')),
    el('p', el('a.btn.ghost', { href: '#/authors' }, S('Другие проекты', 'Other projects', 'Diğer projeler'))));
}
