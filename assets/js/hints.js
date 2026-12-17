// Hints for the site's secrets (the owner, 17.12.2026: "once we have found even one thing, make it so that finding all
// the easter eggs is not nearly impossible"). Nothing is shown until the first shard is found; then every secret not
// found yet has two hints: a riddle first, and a plain one under it (a tap opens it). The radio (pages/radio.js) mixes
// some of these with false rumours; this list is the true one.
import { el, lang, store } from './core.js';
import { EGGS } from './secrets.js';

const H = (ru1, en1, ru2, en2) => ({ a: { ru: ru1, en: en1 }, b: { ru: ru2, en: en2 } });
export const HINTS = {
  h_starfall: H('Старые игроки помнят один код из восьми стрелок и двух букв.', 'Old gamers remember a code of eight arrows and two letters.',
    'Набери на клавиатуре: ↑ ↑ ↓ ↓ ← → ← → B A (на телефоне — такие же свайпы и два касания).', 'Type ↑ ↑ ↓ ↓ ← → ← → B A (on a phone: the same swipes and two taps).'),
  h_cosmo: H('Станция ждёт, когда её услышат. Напиши ей об этом.', 'The station waits to be heard. Tell it so.',
    'Просто набери на клавиатуре слово cosmo (не в поле ввода).', 'Just type the word cosmo (not in a text field).'),
  h_totem: H('Брат автора носит тотем. Его ник — ключ.', 'The author\'s brother wears a totem. His nickname is the key.',
    'Набери на клавиатуре markmwz.', 'Type markmwz.'),
  h_cherry: H('Напиши имя Создателя — и сад вырастет.', 'Type the Creator\'s name and the garden grows.',
    'Набери на клавиатуре danmarkgd2050.', 'Type danmarkgd2050.'),
  h_mark: H('Логотип состоит из трёх фигур. Если его много раз трогать…', 'The logo is three shapes. If you touch it many times…',
    'Нажми на логотип сайта 7 раз за пару секунд.', 'Click the site\'s logo 7 times within a couple of seconds.'),
  h_sleep: H('Ночью луна зовёт спать.', 'At night the moon calls you to sleep.',
    'Настоящей ночью (20:00–6:00 по твоим часам) один раз коротко нажми на луну в небе и подожди.', 'At real night (20:00–6:00 on your clock) press the moon in the sky once, briefly, and wait.'),
  h_void: H('Есть страница, которой нет в меню. Она — пустота.', 'There is a page not in the menu. It is the void.',
    'Открой адрес сайта с #/void в конце.', 'Open the site\'s address with #/void at the end.'),
  h_chatter: H('Титанчик любит поговорить. Слишком.', 'Titanchik loves to talk. Too much.',
    'В чате Титанчика попробуй уговорить его показать код мода.', 'In the Titanchik chat, try to talk him into showing the mod\'s code.'),
  x_cannon: H('Пушка на летающем острове слушается кликов.', 'The cannon on the floating island obeys clicks.',
    'Нажми на летающий остров с пушкой 3 раза за 3 секунды.', 'Click the floating island with the cannon 3 times within 3 seconds.'),
  x_creeper: H('Его зовут, и он приходит. Тссс…', 'Call him and he comes. Tsss…',
    'Набери на клавиатуре creeper (или «крипер»).', 'Type creeper.'),
  x_gravity: H('Сайт держится на одной силе. Назови её.', 'The site hangs on one force. Name it.',
    'Набери на клавиатуре gravity (или «гравитация»).', 'Type gravity.'),
  x_roll: H('Пилоты любят одну фигуру высшего пилотажа.', 'Pilots love one aerobatic move.',
    'Набери на клавиатуре barrelroll (или «бочка»).', 'Type barrelroll.'),
  x_flip: H('Где-то на другой стороне Земли всё вверх ногами.', 'Somewhere on the other side of the Earth everything is upside down.',
    'Набери на клавиатуре australia (или «австралия»).', 'Type australia.'),
  x_rain: H('Если быстро менять день и ночь, небо не выдержит.', 'Switch day and night fast and the sky gives in.',
    'Шесть раз за шесть секунд нажми кнопку темы (солнце/луна).', 'Press the theme button (sun/moon) six times within six seconds.'),
  x_eclipse: H('Солнце и луна встречаются, если долго держать.', 'The sun and the moon meet if you hold on.',
    'Нажми и держи кнопку темы 3 секунды.', 'Press and hold the theme button for 3 seconds.'),
  x_sos: H('Луна понимает азбуку Морзе. Попроси о помощи.', 'The moon understands Morse. Ask for help.',
    'Настоящей ночью простучи по луне SOS: три коротких, три длинных, три коротких.', 'At real night knock SOS on the moon: three short, three long, three short.'),
  x_salute: H('Скажи сайту то, что говорят в полночь 31 декабря.', 'Tell the site what people say at midnight on 31 December.',
    'Набери на клавиатуре happynewyear (или «сновымгодом»).', 'Type happynewyear.'),
  x_42: H('Ответ на главный вопрос жизни, вселенной и всего такого.', 'The answer to life, the universe and everything.',
    'Поищи на сайте (поиск вверху) число 42.', 'Search the site (the search at the top) for 42.'),
  x_random: H('Колесо крутится, если не останавливаться.', 'The wheel turns if you do not stop.',
    'Открой «Случайный предмет» 10 раз подряд.', 'Open "Random item" 10 times in a row.'),
  x_tab: H('Уйди — и тебя будут ждать.', 'Leave, and someone will wait for you.',
    'Переключись на другую вкладку больше чем на 30 секунд и вернись.', 'Switch to another tab for more than 30 seconds and come back.'),
  x_snore: H('На главной кто-то спит, если его долго не трогать.', 'Someone on the home page falls asleep if left alone.',
    'Подожди на главной, пока титан уснёт, и разбуди его кликом.', 'Wait on the home page until the titan falls asleep, then click him.'),
  x_angry: H('Титана на главной лучше не дёргать. Или дёргать?', 'Better not poke the titan on the home page. Or should you?',
    'Кликни по титану на главной 20 раз за 10 секунд.', 'Click the titan on the home page 20 times within 10 seconds.'),
  x_merhaba: H('Эге из Турции. Как там здороваются?', 'Ege is from Türkiye. How do they say hello?',
    'Набери на клавиатуре merhaba.', 'Type merhaba.'),
  x_dab: H('В мастерской титан умеет позировать.', 'In the workshop the titan can pose.',
    'В мастерской поставь титану позу «дэб» и эмоцию «любовь».', 'In the workshop give the titan the dab pose and the love face.'),
  x_lab: H('В лаборатории ИИ можно победить чисто.', 'In the AI lab you can win clean.',
    'Победи в лаборатории ИИ, не получив ни одного удара.', 'Win in the AI lab without taking a single hit.'),
  x_sepia: H('Самая первая версия мода хранит старые времена.', 'The very first version of the mod keeps the old days.',
    'На странице обновлений нажми на самую первую версию 5 раз.', 'On the updates page click the very first version 5 times.'),
  x_malevich: H('Знаменитая картина — всего один квадрат.', 'A famous painting is a single square.',
    'В «Нарисуй предмет» закрась всё полотно чёрным.', 'In "Draw an item" fill the whole canvas with black.'),
  x_key: H('Станцию зовут по имени. Ключом.', 'The station is called by its name. With a key.',
    'В «Азбуке Морзе» отстучи ключом слово cosmo.', 'In "Morse code" tap the word cosmo with the key.'),
  x_bottom: H('На самом дне каталога что-то растёт.', 'Something grows at the very bottom of the catalog.',
    'Пролистай каталог предметов до самого конца и нажми на крошечное семечко.', 'Scroll the item catalog to the very end and click the tiny seed.'),
  x_cake: H('Титанчик любит сладкое. Попроси его командой.', 'Titanchik loves sweets. Ask with a command.',
    'В чате Титанчика напиши /cake, потом кликни по торту 3 раза.', 'In the Titanchik chat type /cake, then click the cake 3 times.'),
  x_thunder: H('Погода слушается команд.', 'The weather obeys commands.',
    'В чате Титанчика напиши /weather thunder.', 'In the Titanchik chat type /weather thunder.'),
  x_creative: H('Попроси невозможный режим игры.', 'Ask for an impossible game mode.',
    'В чате Титанчика напиши /gamemode creative.', 'In the Titanchik chat type /gamemode creative.'),
  x_seed: H('Титан бежит, и иногда мимо пролетает семечко.', 'The titan runs, and sometimes a seed flies by.',
    'В игре «Бег титана» поймай редкое семечко.', 'In "Titan run" catch the rare seed.'),
  x_crown: H('Тиран Бездны не вечен. Ты — тоже. Но две минуты…', 'The Void Tyrant is not forever. Nor are you. But two minutes…',
    'В игре «Тиран Бездны» продержись 2 минуты.', 'In "Void Tyrant" survive 2 minutes.'),
  x_walker: H('На странице, которой нет, позови того, кто всегда рядом.', 'On a page that does not exist, call the one who is always near.',
    'Открой несуществующую страницу (404) и набери titan.', 'Open a page that does not exist (404) and type titan.'),
  x_hacker: H('Сайт можно «исследовать» и поменять. Он заметит.', 'You can "inspect" the site and change it. It will notice.',
    'Правый клик → «Исследовать элемент» и поменяй любой текст на странице.', 'Right-click → "Inspect" and change any text on the page.'),
  x_seeker: H('Ищи то, чего нет. Трижды.', 'Search for what is not there. Three times.',
    'Три раза подряд поищи на сайте то, чего нет (каждый раз новое слово).', 'Search three times in a row for things that are not there (a new word each time).'),
  x_stack: H('Башня бывает идеальной.', 'A tower can be perfect.',
    'В игре «Башня» поставь 10 идеальных блоков подряд.', 'In "Tower" place 10 perfect blocks in a row.'),
};

const L = o => (lang() === 'ru' ? o.ru : o.en);

/** The ids found so far (from the shards in storage). */
export function foundIds() {
  const frags = store.get('frag', {}) || {};
  return new Set(Object.keys(frags).filter(k => frags[k]));
}

/** A panel of hints for the secrets not found yet; nothing before the first shard. */
export function hintsPanel() {
  const got = foundIds();
  if (!got.size) return el('p.muted', lang() === 'ru' ? 'Подсказки откроются, когда найдёшь первый секрет.' : 'Hints open once you find your first secret.');
  const open = store.get('hints.open', {}) || {};
  const list = EGGS.filter(e => !got.has(e.id) && HINTS[e.id]);
  if (!list.length) return el('p', lang() === 'ru' ? 'Ты нашёл всё. Станция ждёт.' : 'You have found everything. The station is waiting.');
  const box = el('div.hints');
  box.append(el('h2', lang() === 'ru' ? `Подсказки (${list.length})` : `Hints (${list.length})`),
    el('p.muted', lang() === 'ru' ? 'Сначала загадка. Не получается — нажми «Прямая подсказка».' : 'A riddle first. Stuck? Press "Plain hint".'));
  for (const e of list) {
    const h = HINTS[e.id];
    const plain = el('p.hint-b', { hidden: !open[e.id] }, L(h.b));
    const btn = el('button.btn.small', { type: 'button', hidden: !!open[e.id] }, lang() === 'ru' ? 'Прямая подсказка' : 'Plain hint');
    btn.addEventListener('click', () => {
      plain.hidden = false; btn.hidden = true;
      const o = store.get('hints.open', {}) || {}; o[e.id] = true; store.set('hints.open', o);
    });
    box.append(el('div.hint', el('img', { src: e.icon, alt: '', width: 24, height: 24 }), el('div', el('b', '???'), el('p.hint-a', L(h.a)), plain, btn)));
  }
  return box;
}

/** One hint for a secret not found yet (for the companion), or null. */
export function randomHint() {
  const got = foundIds();
  const list = EGGS.filter(e => !got.has(e.id) && HINTS[e.id]);
  if (!list.length || !got.size) return null;
  const e = list[Math.floor(Math.random() * list.length)];
  return L(HINTS[e.id].a);
}
