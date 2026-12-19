// Riddles for the site's secrets (the owner, 17.12.2026: "once we have found even one thing, make it so that finding all
// the easter eggs is not nearly impossible"; 19.12.2026: "do not show the hints themselves - something like 'ancient
// players know some code' - and no show-the-answer button, or it is too easy"). Nothing is shown until the first shard
// is found; then every secret not found yet has one riddle, and no answer anywhere. The radio (pages/radio.js) mixes
// some of these with false rumours; this list is the true one.
import { el, lang, store } from './core.js';
import { EGGS } from './secrets.js';

const H = (ru, en) => ({ ru, en });
export const HINTS = {
  h_starfall: H('Древние игроки знают один код.',
    'Ancient gamers know a certain code.'),
  h_cosmo: H('Станция ждёт, когда её услышат. Скажи ей это.',
    'The station waits to be heard. Tell it so.'),
  h_totem: H('У автора есть брат. Его имя открывает тотем.',
    'The author has a brother. His name opens the totem.'),
  h_cherry: H('Назови Создателя — и что-то вырастет.',
    'Name the Creator and something grows.'),
  h_mark: H('Логотип не любит, когда его много трогают.',
    'The logo does not like being touched too much.'),
  h_sleep: H('Ночью луна зовёт спать.',
    'At night the moon calls you to sleep.'),
  h_void: H('Есть страница, которой нет в меню. Она пустая.',
    'There is a page not in the menu. It is empty.'),
  h_chatter: H('Одну вещь Титанчик не отдаёт никогда. Попробуй уговорить.',
    'There is one thing Titanchik never gives away. Try to talk him into it.'),
  x_cannon: H('Пушка на летающем острове слушается.',
    'The cannon on the floating island listens.'),
  x_creeper: H('Позови его — и он придёт. Тссс…',
    'Call him and he comes. Tsss…'),
  x_gravity: H('Сайт держится на одной силе. Назови её.',
    'The site hangs on one force. Name it.'),
  x_roll: H('Пилоты любят одну фигуру.',
    'Pilots love one move.'),
  x_flip: H('На другой стороне Земли всё наоборот.',
    'On the other side of the Earth everything is the other way round.'),
  x_rain: H('Если очень быстро менять день и ночь, небо не выдержит.',
    'Switch day and night very fast and the sky gives in.'),
  x_eclipse: H('Солнце и луна встречаются, если долго ждать.',
    'The sun and the moon meet if you wait long enough.'),
  x_sos: H('Луна знает морзе. Попроси о помощи.',
    'The moon knows Morse. Ask for help.'),
  x_salute: H('Скажи сайту то, что говорят в полночь 31 декабря.',
    'Tell the site what people say at midnight on 31 December.'),
  x_42: H('Ответ на главный вопрос жизни. Его ищут.',
    'The answer to the ultimate question. People search for it.'),
  x_random: H('Колесо крутится, пока не остановишься.',
    'The wheel turns until you stop.'),
  x_tab: H('Уйди — и тебя будут ждать.',
    'Leave, and someone will wait for you.'),
  x_snore: H('Кто-то на главной засыпает, если его не трогать.',
    'Someone on the home page falls asleep if left alone.'),
  x_angry: H('Титана на главной лучше не злить. Или злить?',
    'Better not anger the titan on the home page. Or should you?'),
  x_merhaba: H('Эге из Турции. Поздоровайся с ним.',
    'Ege is from Türkiye. Say hello to him.'),
  x_dab: H('В мастерской титан умеет позировать.',
    'In the workshop the titan can pose.'),
  x_lab: H('В лаборатории ИИ можно победить чисто.',
    'In the AI lab you can win clean.'),
  x_sepia: H('Самая первая версия помнит старые времена.',
    'The very first version remembers the old days.'),
  x_malevich: H('Знаменитая картина — всего один квадрат.',
    'A famous painting is a single square.'),
  x_key: H('Станцию зовут по имени. Ключом.',
    'The station is called by its name. With a key.'),
  x_bottom: H('На самом дне что-то растёт.',
    'Something grows at the very bottom.'),
  x_cake: H('Титанчик любит сладкое.',
    'Titanchik loves sweets.'),
  x_thunder: H('Погода слушается команд.',
    'The weather obeys commands.'),
  x_creative: H('Попроси невозможный режим.',
    'Ask for an impossible mode.'),
  x_seed: H('Титан бежит, и иногда мимо что-то пролетает.',
    'The titan runs, and sometimes something flies by.'),
  x_crown: H('Тиран Бездны не вечен. Ты — тоже. Но две минуты…',
    'The Void Tyrant is not forever. Nor are you. But two minutes…'),
  x_walker: H('На странице, которой нет, позови того, кто всегда рядом.',
    'On a page that does not exist, call the one who is always near.'),
  x_hacker: H('Сайт можно «исследовать». Он заметит.',
    'You can "inspect" the site. It will notice.'),
  x_seeker: H('Ищи то, чего нет. Трижды.',
    'Search for what is not there. Three times.'),
  x_stack: H('Башня бывает идеальной.',
    'A tower can be perfect.'),
};

const L = o => (lang() === 'ru' ? o.ru : o.en);

/** The ids found so far (from the shards in storage). */
export function foundIds() {
  const frags = store.get('frag', {}) || {};
  return new Set(Object.keys(frags).filter(k => frags[k]));
}

/** A panel of riddles for the secrets not found yet (no answers); nothing before the first shard. */
export function hintsPanel() {
  const got = foundIds();
  if (!got.size) return el('p.muted', lang() === 'ru' ? 'Загадки откроются, когда найдёшь первый секрет.' : 'The riddles open once you find your first secret.');
  const list = EGGS.filter(e => !got.has(e.id) && HINTS[e.id]);
  if (!list.length) return el('p', lang() === 'ru' ? 'Ты нашёл всё. Станция ждёт.' : 'You have found everything. The station is waiting.');
  const box = el('div.hints');
  box.append(el('h2', lang() === 'ru' ? `Загадки (${list.length})` : `Riddles (${list.length})`),
    el('p.muted', lang() === 'ru' ? 'Только загадки, без ответов: разгадывай сам.' : 'Riddles only, no answers: work them out yourself.'));
  for (const e of list) {
    box.append(el('div.hint', el('img', { src: e.icon, alt: '', width: 24, height: 24 }), el('div', el('b', '???'), el('p.hint-a', L(HINTS[e.id])))));
  }
  return box;
}

/** One hint for a secret not found yet (for the companion), or null. */
export function randomHint() {
  const got = foundIds();
  const list = EGGS.filter(e => !got.has(e.id) && HINTS[e.id]);
  if (!list.length || !got.size) return null;
  const e = list[Math.floor(Math.random() * list.length)];
  return L(HINTS[e.id]);
}
