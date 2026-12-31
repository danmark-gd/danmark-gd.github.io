// Titanchik on the site: every version of his brain answers from its own book of facts and its learned phrases; since 27.12.2026 also
// the Titanchik of the mod 3.6.1 without a brain, who talks by the same rules as in the game (talk36.js).
import { $, el, t, L, lang, data, store, achieve, count, pick, reduced } from '../core.js';
import { Book, words } from '../book.js';
import { found } from '../eggs.js';

const BARE = '3.6', VERSIONS = [BARE, '2.0', '1.2', '1.1', '1.0'];
const books = {};
let talker = null;
/** The Titanchik without a brain, as in the mod. */
function bare() {
  return talker || (talker = Promise.all([import('../talk36.js'), fetch('data/kb/kb_2.0.json').then(r => r.json()), fetch('data/talk36.json').then(r => r.json())])
    .then(([m, kb, t36]) => { const x = new m.Titanchik(kb, t36); x.notes = store.get('titan.notes', []); return x; }).catch(e => { talker = null; throw e; }));
}
async function book(v) {
  if (v === BARE) return (await bare()).book;
  // (1.0.0: a book that failed to load stayed here as a failure, and every later question in that version failed with it)
  if (!books[v]) books[v] = fetch(`data/kb/kb_${v}.json`).then(r => r.json()).then(kb => new Book(kb)).catch(e => { delete books[v]; throw e; });
  return books[v];
}

const norm = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[«»"'.,!?…]/g, ' ').replace(/\s+/g, ' ').trim();
const EMO_RE = /(?:[:;=8xX][-']?[)(DdPpOo0*3|\/\\\]]+|[)(]{1,6}|<3+|xD+|XD+|хД+|ХД+|\^_?\^|T_T|;_;|>_<|-_-|o_O|O_o|О_о|0_0|¯\\_\(ツ\)_\/¯)\s*$/u;

function emoKind(s, talk) {
  const e = talk.emotes.emotes;
  const x = s.trim();
  for (const [kind, list] of Object.entries(e)) if (list.includes(x)) return kind;
  if (/^\)+$/.test(x)) return 'smile';
  if (/^\(+$/.test(x)) return 'sad';
  return null;
}

/** The talk group whose question is closest to the message (same language, the version knew it). */
function matchTalk(msg, groups) {
  const m = norm(msg);
  if (!m) return null;
  let best = null, bestScore = 0;
  const mw = new Set(m.split(' '));
  for (const g of groups) {
    for (const q of g.q) {
      const n = norm(q);
      if (n === m) return g;
      const qw = n.split(' ');
      const inter = qw.filter(w => mw.has(w)).length;
      const jac = inter / (new Set([...qw, ...mw]).size || 1);
      if (jac > bestScore) { bestScore = jac; best = g; }
    }
  }
  return bestScore >= 0.6 ? best : null;
}

/** A request for the mod's own code (not for a program of the in-game computer). */
function isCodeAsk(msg) {
  const m = norm(msg);
  const code = /(^|\s)(код\S*|исходник\S*|исходн\S* код\S*|сорс\S*|source\S*|code\S*|kod\S*|kaynak\S*|quellcode\S*|java|jar|декомпил\S*|decompil\S*|mixin\S*)(\s|$)/.test(m);
  if (!code) return false;
  if (/компьютер|программ|python|питон|computer|program|bilgisayar|скрипт|script|lua|команд|command/.test(m)) return false;
  return /мод|cosmic|cannon|пушк|титанчик|титан|исходн|source|kaynak|java|jar|класс|class|mixin|покажи|дай|скинь|выведи|напиши|пришли|show|give|send|print|write|tell|göster|ver|gönder|yaz|zeig|gib/.test(m);
}

const CHATTER = {
  ru: ['Ла-ла-ла, про код ничего не слышу…', 'Знаешь, что я люблю? Лунный камень. И ещё лунный камень. И…', 'Титан номер {n} вышел на прогулку.',
    'А ты знал, что сонный лунный блок придумал зритель? Вот. А теперь слушай дальше…', 'Бла-бла-бла. Я могу так до утра.', 'Раз звёздное ядро, два звёздное ядро, {n} звёздных ядер…',
    'Кстати о кристаллах. Кристаллы… кристаллики… кристаллищи…', 'Удалить чат? Да кто так делает. Хотя можно.', 'Метеорит упал. Ещё один. И ещё {n}.', 'Я не устал. Совсем. Ни капельки.'],
  en: ['La-la-la, I hear nothing about code…', 'You know what I love? Moonstone. And moonstone. And…', 'Titan number {n} went for a walk.',
    'Did you know a viewer came up with the sleepy moon block? Now listen further…', 'Blah-blah-blah. I can do this till morning.', 'One star core, two star cores, {n} star cores…',
    'Speaking of crystals. Crystals… little crystals… giant crystals…', 'Delete the chat? Who does that. Well, you can.', 'A meteorite fell. Another one. And {n} more.', 'I am not tired. Not at all.'],
  tr: ['La-la-la, kod hakkında hiçbir şey duymuyorum…', 'Neyi severim biliyor musun? Ay taşı. Ve ay taşı. Ve…', '{n} numaralı titan yürüyüşe çıktı.',
    'Uykulu ay bloğunu bir izleyicinin bulduğunu biliyor muydun? Dinlemeye devam…', 'Bla-bla-bla. Sabaha kadar konuşabilirim.', 'Bir yıldız çekirdeği, iki, {n} yıldız çekirdeği…',
    'Kristallerden bahsetmişken. Kristaller… kristalcikler…', 'Sohbeti silmek mi? Kim yapar bunu. Ama yapabilirsin.', 'Bir göktaşı düştü. Bir tane daha. Ve {n} tane daha.', 'Yorulmadım. Hiç.'],
};

const MOOD_OF = { greet: 2, compliment: 6, joke: 2, mock: 8, code: 1, feel: 2, about: 0, intent: 0, secret: 7, update: 2, emote: 2 };
const EMO_MOOD = { smile: 2, laugh: 2, sad: 3, wink: 2, wow: 7, love: 6, angry: 1, unsure: 8, tongue: 2 };

// ------------------------------------------------------------------ 16.12.2026: the chat's commands, as in the game
const W3 = (ru, en, tr) => ({ ru, en, tr });
function setTheme(th) {
  document.documentElement.setAttribute('data-theme', th);
  try { localStorage.setItem('cc.theme', th); } catch (e) { /* fine */ }
  dispatchEvent(new Event('cc-theme'));
}
async function itemByName(q) {
  const d = await data('items'); q = q.toLowerCase();
  const all = Object.values(d.items);
  return all.find(x => x.id === q || x.id === q.replace(/^cosmiccannon:/, '')) || all.find(x => [L(x.name), x.name.en, x.name.ru].some(n => n && n.toLowerCase() === q))
    || all.find(x => [L(x.name), x.name.en, x.name.ru].some(n => n && n.toLowerCase().includes(q)));
}
const COMMANDS = [
  ['help', W3('все команды', 'all commands', 'bütün komutlar'), ({ say }) => say('Команды: ' + COMMANDS.map(c => '/' + c[0]).join(' '), 'Commands: ' + COMMANDS.map(c => '/' + c[0]).join(' '), 'Komutlar: ' + COMMANDS.map(c => '/' + c[0]).join(' '))],
  ['hear', W3('ответить станции', 'answer the station', 'istasyona cevap ver'), ({ say }) => { import('../eggs.js').then(e => { const d = e.playMorse('hear', 0.06, 700); setTimeout(() => e.playMorse('i hear you', 0.06, 520), d * 1000 + 600); e.found('h_cosmo', 'cq7'); });
    say('·· / ···· · ·– ·–· / –·–– ––– ··– — станция ответила: «i hear you». Она на странице #/cosmo.', '·· / ···· · ·– ·–· / –·–– ––– ··– — the station answered: "i hear you". It lives at #/cosmo.', '·· / ···· · ·– ·–· / –·–– ––– ··– — istasyon cevap verdi: "i hear you". #/cosmo sayfasında.'); }],
  ['cosmo', W3('то же, что /hear', 'same as /hear', '/hear ile aynı'), ctx => COMMANDS[1][2](ctx)],
  ['time', W3('set day | night', 'set day | night', 'set day | night'), ({ args, say }) => { const w = (args[1] || args[0] || '').toLowerCase(); if (/night|ночь|gece/.test(w)) { setTheme('dark'); say('Ночь наступила.', 'Night has fallen.', 'Gece oldu.'); } else if (/day|день|утро|gündüz|sabah/.test(w)) { setTheme('light'); say('Утро!', 'Morning!', 'Sabah!'); } else say('/time set day или /time set night', '/time set day or /time set night', '/time set day ya da /time set night'); }],
  ['weather', W3('clear | rain | thunder | snow', 'clear | rain | thunder | snow', 'clear | rain | thunder | snow'), async ({ args, say }) => {
    const w = (args[0] || '').toLowerCase(), world = await import('../world.js');
    if (w === 'thunder') { (await import('../eggs.js')).thunder(); say('Гроза!', 'Thunderstorm!', 'Fırtına!'); }
    else if (['rain', 'snow', 'clear'].includes(w)) { world.setWeather(w); say('Погода: ' + w, 'Weather: ' + w, 'Hava: ' + w); }
    else say('/weather clear | rain | thunder | snow', '/weather clear | rain | thunder | snow', '/weather clear | rain | thunder | snow'); }],
  ['gamemode', W3('creative | survival', 'creative | survival', 'creative | survival'), async ({ args, say }) => { if (/creative|творч|1/.test(args[0] || '')) (await import('../eggs.js')).creative(); else say('Ты и так в выживании. Удачи!', 'You are in survival already. Good luck!', 'Zaten hayatta kalma modundasın. Bol şans!'); }],
  ['give', W3('<предмет> — показать предмет', '<item> — show an item', '<eşya> — eşyayı göster'), async ({ args, say, push }) => {
    const it = await itemByName(args.join(' ') || 'luminite');
    if (!it) { say('Такого предмета нет в моде.', 'No such item in the mod.', 'Modda böyle bir eşya yok.'); return; }
    push({ me: false, sys: true, text: el('span', el('img', { src: `img/icon/${it.id}.png`, alt: '', style: { width: '20px', verticalAlign: 'middle', imageRendering: 'pixelated' } }), ' ', el('a', { href: '#/item/' + it.id }, '[' + L(it.name) + ']'), lang() === 'en' ? ' given to you' : lang() === 'tr' ? ' sana verildi' : ' выдан тебе') });
    import('../audio.js').then(a => a.sfx('pickup')); }],
  ['summon', W3('<моб> — призвать моба', '<mob> — summon a mob', '<yaratık> — çağır'), async ({ args, say }) => {
    const { MOBS, mobSprite } = await import('../sprites.js');
    const q = (args[0] || 'little_titan').toLowerCase();
    const id = MOBS.find(m => m === q || m.includes(q)) || 'little_titan';
    const src = await mobSprite(id);
    const im = el('img.egg-walker', { src: src || 'img/icon/little_titan_spawn_egg.png', alt: '' });
    document.body.append(im); setTimeout(() => im.remove(), 9200);
    say('Призван: ' + id, 'Summoned: ' + id, 'Çağrıldı: ' + id); }],
  ['cake', W3('испечь торт', 'bake a cake', 'pasta yap'), async ({ say }) => { (await import('../eggs.js')).cake(); say('Торт готов! Задуй свечи — кликни три раза.', 'The cake is ready! Blow out the candles: click three times.', 'Pasta hazır! Mumları üfle: üç kez tıkla.'); }],
  ['music', W3('on | off', 'on | off', 'on | off'), async ({ args, say }) => { const a = await import('../audio.js'); const on = !/off|выкл|kapat/.test(args[0] || 'on'); a.audio.setMusic(on, a.pickTrack(document.documentElement.getAttribute('data-theme') === 'dark', document.documentElement.classList.contains('holiday'))); say(on ? '♪ Музыка' : 'Тишина', on ? '♪ Music' : 'Silence', on ? '♪ Müzik' : 'Sessizlik'); }],
  ['seed', W3('сид мира', 'the world seed', 'dünya tohumu'), ({ say }) => say('Сид: 2050. Да, как у DanmarkGD2050.', 'Seed: 2050. Yes, as in DanmarkGD2050.', 'Tohum: 2050. Evet, DanmarkGD2050 gibi.')],
  ['kill', W3('…', '…', '…'), ({ say, setMood }) => { setMood(4); say('Титанчик упал в пустоту… Шучу. Я бессмертный, у меня резервная копия :)', 'Titanchik fell into the void… Just kidding. I\'m immortal, I have a backup :)', 'Titançik boşluğa düştü… Şaka. Ölümsüzüm, yedeğim var :)'); }],
  ['tp', W3('<страница>: wiki, play, ai, workshop…', '<page>: wiki, play, ai, workshop…', '<sayfa>: wiki, play, ai, workshop…'), ({ args, say }) => { const p = (args[0] || '').replace(/[^a-z0-9/_-]/gi, ''); if (p) location.hash = '#/' + p; else say('/tp wiki', '/tp wiki', '/tp wiki'); }],
  ['me', W3('<действие>', '<action>', '<eylem>'), ({ args, push }) => push({ me: false, sys: true, text: '* ' + (lang() === 'en' ? 'You ' : lang() === 'tr' ? 'Sen ' : 'Ты ') + args.join(' ') })],
  ['joke', W3('шутка', 'a joke', 'bir şaka'), async ({ say }) => { const t2 = await data('titan'); const of = l => { const gs = t2.talk.filter(x => x.cat === 'jokes' && x.lang === l); return gs.length ? pick(pick(gs).a) : null; };      // (1.0.0: the data says 'jokes'; 'joke' found none, so it was always the one line below, in Russian)
    const ru = of('ru') || 'Почему титан не играет в прятки? Его всегда видно.', en = of('en') || 'Why does a titan never play hide and seek? You can always see it.'; say(ru, en, en); }],
  ['version', W3('версия мода', 'the mod\'s version', 'modun sürümü'), async ({ say }) => { const h = await data('history'); const v = h.releases[h.releases.length - 1]; say('Cosmic Cannon ' + v + ' · мозг Титанчика 2.0', 'Cosmic Cannon ' + v + ' · Titanchik\'s brain 2.0', 'Cosmic Cannon ' + v + ' · Titançik beyni 2.0'); }],
  ['clear', W3('очистить чат', 'clear the chat', 'sohbeti temizle'), ({ clearLog }) => clearLog()],
];
const mathOf = s => {
  const m = s.replace(/[хx×]/g, '*').replace(/[:÷]/g, '/').replace(/,/g, '.').match(/(?:^|сколько будет|what is|kaç eder|=)?\s*([-+*/().\d\s]{3,})\s*(?:=|\?)?\s*$/i);
  if (!m || !/\d\s*[-+*/]\s*[\d(]/.test(m[1])) return null;
  try { const v = Function('"use strict";return (' + m[1] + ')')(); return Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null; } catch (e) { return null; }
};
const subjectOf = text => {
  const b = text.match(/^\[([^\]]+)\]/), m = text.replace(/^\[[^\]]+\]\s*/, '').match(/^([^:.]{3,40}):/);
  return m ? m[1].trim() : b ? b[1].replace(/\(.*?\)/g, '').trim() : '';
};
function followUp(q, last) {
  if (!last) return q;
  const short = q.split(/\s+/).length <= 6, pron = /(^|\s)(он|она|оно|его|её|ее|него|неё|нее|им|ним|а\s|и\s|it|its|it's|they|them|and|onu|onun|o\s)/i.test(q + ' ');
  return short && pron ? q + ' ' + last : q;
}

export async function chat(view) {
  const talk = await data('titan');
  view.classList.add('wide');
  let version = store.get('titan.v36', BARE);
  let thoughts = store.get('titan.thoughts', false);
  let log = store.get('titan.log', []);
  let codeTries = 0, chatterTimer = 0, chatterN = 0, lastSubject = '';
  const usedCmds = new Set(store.get('titan.cmds', []));
  async function command(msg) {
    const [name, ...args] = msg.slice(1).trim().split(/\s+/);
    const c = COMMANDS.find(c => c[0] === (name || '').toLowerCase());
    const say = (ru, en, tr) => push({ me: false, sys: true, text: ({ ru, en, tr })[lang()] || en });
    if (!c) { say('Неизвестная команда. Напиши /help', 'Unknown command. Type /help', 'Bilinmeyen komut. /help yaz'); return; }
    usedCmds.add(c[0]); store.set('titan.cmds', [...usedCmds]); if (usedCmds.size >= 5) achieve('chat_cmd');
    await c[2]({ args, say, push, input, version, setMood: i => setMood(i), clearLog: () => { log = []; store.set('titan.log', log); draw(); } });
  }
  const vbtns = el('div.versions');
  const fig = el('div.figure-box', el('canvas', { width: 220, height: 220, 'aria-hidden': 'true' }));
  const logBox = el('div.chat-log.mcchat', { role: 'log', 'aria-live': 'polite' });
  const suggest = el('div.cmd-suggest', { hidden: true });
  const input = el('input', { type: 'text', placeholder: t('titan.ph'), 'aria-label': t('titan.ph'), maxlength: 300 });
  const chips = el('div.chat-chips', t('titan.chips').split('|').map(c => el('button.chip', { onclick: () => { input.value = c; send(); } }, c)));
  const form = el('form.chat-form', { onsubmit: e => { e.preventDefault(); send(); } }, input, el('button.btn.lum', { type: 'submit' }, t('titan.send')));
  const thoughtsBox = el('label.small.muted', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
    el('input', { type: 'checkbox', checked: thoughts || null, onchange: e => { thoughts = e.target.checked; store.set('titan.thoughts', thoughts); } }), t('titan.thoughts'));
  const clear = el('button.btn.ghost.small', { onclick: () => { stopChatter(); store.set('titan.trap', false); log = []; store.set('titan.log', log); codeTries = 0; draw(); } }, t('titan.clear'));
  const compare = el('button.btn.ghost.small', { onclick: () => askAll() }, t('titan.compare'));
  view.append(el('h1', t('titan.title')), el('p.lead', t('titan.lead')), el('p.small.muted', { style: { maxWidth: '80ch' } }, t('titan.honest')),
    el('div.chat-layout', el('div.chat-side', fig, el('div', vbtns, el('div', { style: { display: 'grid', gap: '8px', marginTop: '12px' } }, thoughtsBox, compare, clear,
      el('a.small', { href: '#/titanchik/how' }, t('titan.how'))))),
    el('div.chat', logBox, chips, suggest, form)));
  // 16.12.2026: commands, as in the game's chat; "/" shows them, Tab completes
  input.addEventListener('input', () => {
    const v = input.value;
    if (!v.startsWith('/')) { suggest.hidden = true; return; }
    const head = v.slice(1).split(' ')[0].toLowerCase();
    const list = COMMANDS.filter(c => c[0].startsWith(head)).slice(0, 8);
    suggest.replaceChildren(...list.map(c => el('div', el('b', '/' + c[0]), ' ', el('span', c[1] ? c[1][lang()] || c[1].en : ''))));
    suggest.hidden = !list.length;
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Tab' && input.value.startsWith('/')) {
      e.preventDefault();
      const head = input.value.slice(1).split(' ')[0].toLowerCase();
      const c = COMMANDS.find(c => c[0].startsWith(head));
      if (c) input.value = '/' + c[0] + ' ';
    }
  });
  function drawVersions() {
    vbtns.replaceChildren(...VERSIONS.map(v => el('button', { 'aria-pressed': String(v === version), onclick: () => { version = v; store.set('titan.v36', v); drawVersions(); achieveBrains(v); } },
      el('b', v === BARE ? t('titan.bare') : t('titan.version', { v })), el('span', t('titan.v.' + v)))));
  }
  const asked = new Set(store.get('titan.asked', []));
  function achieveBrains(v) { asked.add(v); store.set('titan.asked', [...asked]); if (asked.size >= 4) achieve('all_brains'); }
  function draw() {
    logBox.replaceChildren(...log.map(m => {
      const who = m.sys ? null : m.me ? (lang() === 'en' ? 'You' : lang() === 'tr' ? 'Sen' : 'Ты') : (lang() === 'en' ? 'Titanchik' : lang() === 'tr' ? 'Titançik' : 'Титанчик');
      const box = el('div.msg.' + (m.sys ? 'sys' : m.me ? 'me' : 'him'), who ? el('span.who', `<${who}${!m.me && m.v && m.v !== BARE ? ' ' + m.v : ''}> `) : null, m.text);
      if (!m.me && thoughts && m.facts && m.facts.length) box.append(el('ul.facts', el('li', t('titan.facts')), m.facts.map(f => el('li', `${f.score ? f.score.toFixed(1) + ' · ' : ''}${f.text.slice(0, 160)}${f.text.length > 160 ? '…' : ''}`))));
      return box;
    }));
    logBox.scrollTop = logBox.scrollHeight;
  }
  function push(m) { log.push(m); log = log.slice(-80); store.set('titan.log', log.filter(x => !x.chatter && typeof x.text === 'string').slice(-60)); draw(); }

  /** The mod's own talk without a brain: it looks at the last three turns, as in the game. */
  async function answerBare(msg) {
    const emo = emoKind(msg, talk);
    if (emo) return { text: pick((talk.emotes.answers[lang()] || talk.emotes.answers.en)[emo]), mood: EMO_MOOD[emo] ?? 2, facts: [], cat: 'emote', kind: 'CHAT' };
    const x = await bare(), hist = [];
    let kind = null;
    for (let i = 0; i < log.length; i++) {
      const him = log[i + 1];
      if (log[i].me && him && !him.me && !him.sys && him.v === BARE && typeof him.text === 'string') { hist.push([log[i].text, him.text]); kind = him.kind || null; }
    }
    const a = x.answer(msg, hist, kind);
    store.set('titan.notes', x.notes);
    const code = x.t.nocode.includes(a.text);
    return { text: a.text, mood: code ? 1 : a.kind === 'FACTS' ? 0 : 2, facts: a.facts.map(text => ({ score: 0, text })), cat: code ? 'code' : a.kind, kind: a.kind };
  }
  async function answer(msg, v) {
    if (v === BARE) return answerBare(msg);
    const lg = (await book(v)).language(msg);
    const tl = lg === 'de' ? 'de' : lg;
    const groups = talk.talk.filter(g => g.lang === tl && (v === '2.0' || g.from === '1.0'));
    const emo = v === '2.0' ? emoKind(msg, talk) : null;
    if (emo) {                                    // a smile alone ("xD") has no language: answer in the page's
      const ans = (talk.emotes.answers[lang()] || talk.emotes.answers.en)[emo];
      return { text: pick(ans), mood: EMO_MOOD[emo] ?? 2, facts: [], cat: 'emote' };
    }
    // a smile at the end: 2.0 understands it and answers the rest
    let clean = msg, tail = null;
    if (v === '2.0') { const m = msg.match(EMO_RE); if (m && m.index > 0) { clean = msg.slice(0, m.index).trim(); tail = emoKind(m[0].trim(), talk) || (m[0].includes('(') ? 'sad' : 'smile'); } }
    const g = matchTalk(clean, groups);
    if (isCodeAsk(clean) && !(g && g.cat === 'code')) {
      const cg = groups.find(x => x.cat === 'code');
      if (cg) return { text: pick(cg.a), mood: MOOD_OF.code ?? 1, facts: [], cat: 'code', tail };
    }
    const bk = await book(v);
    // 16.12.2026, a little smarter: sums, the time, and a short follow-up ("and its recipe?") keeps the last subject
    const sum = mathOf(clean);
    if (sum != null) return { text: (lang() === 'en' ? 'That makes ' : lang() === 'tr' ? 'Sonuç: ' : 'Получается ') + sum + (Math.random() < 0.3 ? ' :)' : ''), mood: 2, facts: [], cat: 'math' };
    if (/(котор\w* час|сколько времени|what time|saat kaç)/i.test(clean)) return { text: new Date().toLocaleTimeString(lang() === 'en' ? 'en-GB' : lang() === 'tr' ? 'tr-TR' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }) + (lang() === 'en' ? '. Time to play!' : lang() === 'tr' ? '. Oyun zamanı!' : '. Самое время поиграть!'), mood: 2, facts: [], cat: 'time' };
    const q = followUp(clean, lastSubject);
    const facts = bk.pick(q, lg === 'de' ? 'de' : null);
    if (facts.length) lastSubject = subjectOf(facts[0].text) || lastSubject;
    if (g) return { text: pick(g.a), mood: MOOD_OF[g.cat] ?? 0, facts, cat: g.cat, tail };
    if (facts.length) {
      let text = facts[0].text.replace(/^\[[^\]]+\]\s*/, '');
      if (text.length > 420) text = text.slice(0, 417).replace(/\s\S*$/, '') + '…';
      return { text, mood: tail === 'sad' ? 3 : 0, facts, cat: 'fact', tail };
    }
    return { text: t('titan.none'), mood: 8, facts: [], cat: 'none', tail };
  }

  async function send() {
    const msg = input.value.trim();
    if (!msg || chatterTimer) return;
    input.value = '';
    suggest.hidden = true;
    push({ me: true, text: msg });
    if (msg.startsWith('/')) { await command(msg); return; }
    achieve('talker');
    achieveBrains(version);
    const typing = el('div.msg.him.typing', el('span'), el('span'), el('span'));
    logBox.append(typing);
    logBox.scrollTop = logBox.scrollHeight;
    let a;
    try { a = await answer(msg, version); } catch (e) {
      // 1.0.0: a book that did not load (no connection for a moment) left the three dots there for ever
      console.warn(e);
      typing.remove();
      push({ me: false, text: lang() === 'en' ? 'I could not open my book. Check the connection and ask me again.' : lang() === 'tr' ? 'Kitabımı açamadım. Bağlantını kontrol edip tekrar sor.' : 'Не смог открыть свою книгу. Проверь интернет и спроси ещё раз.', v: version });
      return;
    }
    await new Promise(r => setTimeout(r, reduced() ? 0 : 350 + Math.min(900, a.text.length * 4)));
    typing.remove();
    push({ me: false, text: a.text, v: version, facts: a.facts, kind: a.kind });
    setMood(a.mood);
    // three requests for the code in one chat: he gives in and gives no code, he just never stops talking
    if (a.cat === 'code' && ++codeTries >= 3) startChatter();
  }

  async function askAll() {
    const msg = input.value.trim() || (log.filter(m => m.me).slice(-1)[0] || {}).text;
    if (!msg || chatterTimer) return;
    input.value = '';
    push({ me: true, text: msg });
    for (const v of VERSIONS) { const a = await answer(msg, v); push({ me: false, text: a.text, v, facts: a.facts, kind: a.kind }); achieveBrains(v); }
  }

  // ---------------------------------------------------------------- the trap: push for the code three times
  function startChatter() {
    found('h_chatter', 'ch8');
    store.set('titan.trap', true);
    push({ me: false, text: t('titan.chatter.start'), v: version, chatter: true });
    const lines = CHATTER[lang()] || CHATTER.en;
    chatterTimer = setInterval(() => {
      chatterN++;
      push({ me: false, text: pick(lines).replace('{n}', String(chatterN + 2)), v: version, chatter: true });
      logBox.classList.remove('chatter'); void logBox.offsetWidth; logBox.classList.add('chatter');
      setMood(chatterN % 2 ? 2 : 7);
    }, 1400);
    input.disabled = true;
  }
  function stopChatter() { if (chatterTimer) clearInterval(chatterTimer); chatterTimer = 0; input.disabled = false; }

  // ---------------------------------------------------------------- the little titan with a face
  let setMood = () => {};
  // (1.0.0: left before the model had loaded, the page was "disposed of" by this empty function, and the picture then
  // started to turn for ever on a canvas nobody saw; now leaving is remembered and the late start gives everything back)
  let closed = false;
  let dispose = () => { closed = true; };
  (async () => {
    try {
      const { stage, loadModel, buildCreature } = await import('../mc3d.js');
      const canvas = fig.querySelector('canvas');
      const st = stage(canvas);
      const model = await loadModel('little_titan');
      const tit = await buildCreature(model);
      if (closed) { tit.dispose(); st.renderer.dispose(); try { st.renderer.forceContextLoss(); } catch (e) { /* fine */ } return; }
      st.scene.add(tit.root);
      const h = tit.height();
      const dist = (h * 1.25 / 2) / Math.tan(st.camera.fov * Math.PI / 360);
      st.camera.position.set(dist * 0.2, h * 0.58, dist);
      st.camera.lookAt(0, h * 0.5, 0);
      st.resize();
      let alive = true, until = 0, blinkAt = performance.now() + 2000;
      setMood = i => { tit.mood(i); until = performance.now() + 3500; };
      const t0 = performance.now();
      const frame = now => {
        if (!alive) return;
        const tt = (now - t0) / 1000;
        tit.root.rotation.y = reduced() ? 0 : Math.sin(tt * 0.5) * 0.35;
        tit.pose({ head: [Math.sin(tt * 0.8) * 0.05, Math.sin(tt * 0.6) * 0.2, 0], right_arm: [Math.sin(tt) * 0.05, 0, 0.05], left_arm: [-Math.sin(tt) * 0.05, 0, -0.05] });
        if (until && now > until) { until = 0; tit.mood(0); }
        if (now > blinkAt) { tit.blink(true); if (now > blinkAt + 120) { tit.blink(false); blinkAt = now + 2500 + Math.random() * 2500; } }
        st.renderer.render(st.scene, st.camera);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      dispose = () => { alive = false; tit.dispose(); st.renderer.dispose(); try { st.renderer.forceContextLoss(); } catch (e) { /* fine */ } };
    } catch (e) { console.warn(e); }
  })();

  drawVersions();
  if (!log.length) log = [{ me: false, text: { ru: 'Привет! Я Титанчик. Поболтаем? А ещё я знаю шутки, загадки, сказки и всё про Cosmic Cannon.', en: 'Hi! I am Titanchik. Shall we chat? I also know jokes, riddles, tales and all about Cosmic Cannon.', tr: 'Selam! Ben Titançik. Sohbet edelim mi? Fıkra da bilirim, Cosmic Cannon\'u da (en iyi İngilizce ve Rusça).' }[lang()], v: version }];
  draw();
  // the trap outlives the page: he goes on talking until the chat is deleted
  if (store.get('titan.trap', false)) startChatter(); else input.focus({ preventScroll: true });
  return () => { stopChatter(); dispose(); };
}

// ------------------------------------------------------------------ how he works: his search, step by step
export async function how(view) {
  const site = await data('site');
  view.append(el('h1', t('titan.how')),
    el('p.lead', { ru: 'В игре Титанчик — нейросеть на твоём компьютере. Перед каждым ответом он ищет факты в своей книге, а нейросеть отвечает, глядя на них. Здесь можно увидеть этот поиск вживую — на настоящей книге.', en: 'In the game Titanchik is a neural network on your computer. Before each answer he looks up facts in his book, and the network answers looking at them. Here you can watch that search live, on the real book.', tr: 'Oyunda Titançik bilgisayarındaki bir sinir ağıdır. Her cevaptan önce kitabında bilgi arar, ağ da onlara bakarak cevap verir. Bu aramayı burada gerçek kitapla canlı izleyebilirsin.' }[lang()]));
  const input = el('input', { type: 'text', value: { ru: 'хочу построить базу', en: 'i want to build a base', tr: 'how do i tame a titan?' }[lang()], 'aria-label': t('titan.ph') });
  const sel = el('select', VERSIONS.map(v => el('option', { value: v, selected: v === BARE || null }, v === BARE ? t('titan.v36') : t('titan.version', { v }))));
  const out = el('div');
  view.append(el('div.panel', el('div.row', input, sel, el('button.btn.lum.small', { onclick: run }, t('titan.send')))), out);
  async function run() {
    const bk = await book(sel.value);
    const q = input.value;
    const facts = bk.pick(q);
    const tr = bk.trace;
    const step = (n, title, body) => el('div', { style: { display: 'grid', gridTemplateColumns: '40px 1fr', gap: '12px', margin: '14px 0' } },
      el('b', { style: { font: '800 24px var(--f-display)', color: 'var(--lum)' } }, n), el('div', el('b', title), body));
    out.replaceChildren(
      step(1, { ru: 'Язык', en: 'Language', tr: 'Dil' }[lang()], el('p', tr.lang)),
      step(2, { ru: 'Слова без окончаний (основы); служебные слова выброшены', en: 'Words cut to stems; small words dropped', tr: 'Kelime kökleri; küçük kelimeler atıldı' }[lang()],
        el('p.code', tr.stems.join(' · ') || '—')),
      step(3, { ru: 'Названные вещи мода', en: 'Things of the mod named', tr: 'Adı geçen mod şeyleri' }[lang()], el('p', tr.named.join(', ') || '—')),
      step(4, { ru: 'Правило большой просьбы (с 2.15.1)', en: 'Big request rule (since 2.15.1)', tr: 'Büyük istek kuralı (2.15.1\'den beri)' }[lang()], el('p', tr.intent || '—')),
      step(5, { ru: 'Лучшие факты (BM25: редкие слова весят больше)', en: 'Best facts (BM25: rare words weigh more)', tr: 'En iyi bilgiler (BM25)' }[lang()],
        facts.length ? el('ol', facts.map(f => el('li', el('span.badge.gold', f.score.toFixed(2)), ' ', f.text))) : el('p.muted', { ru: 'Слабый счёт — вопрос не про мод: фактов нет.', en: 'A weak score: the question is not about the mod, no facts.', tr: 'Zayıf puan: soru modla ilgili değil.' }[lang()])),
      step(6, { ru: 'Дальше — нейросеть', en: 'Then the neural network', tr: 'Sonra sinir ağı' }[lang()], el('p', { ru: 'В игре эти факты вместе с вопросом идут в нейросеть, и она пишет ответ. Последняя проверка: в ответе не должно быть кода, мата и угроз. Если кто-то всё-таки уговорит его показать код, мозг 2.0 замолкает про код и начинает болтать без конца — пока чат не удалят.', en: 'In the game these facts and the question go into the network, which writes the answer. The last check: no code, no swearing, no threats. If someone talks him into showing code anyway, brain 2.0 starts chattering endlessly, until the chat is deleted.', tr: 'Oyunda bu bilgiler soruyla birlikte ağa gider ve ağ cevabı yazar. Son kontrol: kod, küfür, tehdit yok. Biri onu kod göstermeye ikna ederse, beyin 2.0 sohbet silinene kadar durmadan konuşur.' }[lang()])));
  }
  run();
  view.append(el('h2', { ru: 'Четыре мозга', en: 'Four brains', tr: 'Dört beyin' }[lang()]),
    el('div.table-wrap', el('table.data',
      el('tr', el('th', t('titan.version', { v: '' })), el('th', { ru: 'Мод', en: 'Mod', tr: 'Mod' }[lang()]), el('th', { ru: 'Нейросеть', en: 'Network', tr: 'Ağ' }[lang()]), el('th', { ru: 'Файл', en: 'File', tr: 'Dosya' }[lang()])),
      [['1.0', '2.10.0', 'Qwen3-0.6B', '≈500 MB'], ['1.1', '2.11', 'Qwen3-0.6B', '≈500 MB'], ['1.2', '2.12–2.15', 'Qwen3-0.6B', '≈500 MB'], ['2.0', '2.15.2+', 'Qwen3-1.7B', '≈1.3 GB']]
        .map(r => el('tr', r.map(c => el('td', c)))))),
    el('p.small.muted', { ru: 'Сжатие: внимание — 8 бит, слои MLP — 4 бита с масштабами по входам (AWQ) и переносом ошибки (GPTQ), только токены латиницы и кириллицы. Всё работает на компьютере игрока без интернета.', en: 'Compression: attention 8-bit, MLP layers 4-bit with input scales (AWQ) and error carrying (GPTQ), only Latin and Cyrillic tokens. Everything runs on the player\'s computer without the internet.', tr: 'Sıkıştırma: dikkat 8 bit, MLP katmanları 4 bit (AWQ ve GPTQ), sadece Latin ve Kiril tokenleri. Her şey oyuncunun bilgisayarında internetsiz çalışır.' }[lang()]),
    el('p', el('a.btn.ghost', { href: '#/titanchik' }, t('home.talk'))), el('p.small.muted', t('count.facts') + ': ' + site.counts.facts));
}
