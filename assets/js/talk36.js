// Titanchik as he talks in the mod since 3.6.1 before he has a brain: the book of facts, recipes, riddles, jokes, tales and small talk
// by rules written by hand. The same steps as TitanSimple, TitanChat.look, TitanPlay and TitanEcho of the mod; the patterns and texts in
// data/talk36.json are read out of those very classes (tools/site/talk36.py of the mod's sources).
import { Book, words } from './book.js';

const WORD = String.raw`\p{L}\p{M}\p{N}_`, EDGE = `(?:(?<![${WORD}])(?=[${WORD}])|(?<=[${WORD}])(?![${WORD}]))`;
const compile = ([re, flags], more = '') => new RegExp(re.replaceAll('\ue000', EDGE).replaceAll('\ue001', WORD), flags + more);
const any = a => a[Math.floor(Math.random() * a.length)];
const li = lang => (lang === 'ru' ? 0 : lang === 'de' ? 2 : 1);
const strip = s => s.trim();
/** The words with "what's" as "what is" (TitanPlay.open). */
const open = s => words(/['’]/.test(s) ? s.replace(/\b(what|it|that|how|who|where|there|he|she|let|geht)['’]s\b/gi, '$1 is').replace(/\bi['’]m\b/gi, 'i am').replace(/\b(you|we|they)['’]re\b/gi, '$1 are')
  .replace(/n['’]t\b/gi, ' not').replace(/['’]ve\b/gi, ' have').replace(/['’]ll\b/gi, ' will') : s);
const BIG_YOURS = ['мой', 'твой', 'моя', 'твоя', 'моё', 'твоё', 'мое', 'твое', 'мои', 'твои', 'мою', 'твою', 'моего', 'твоего', 'моей', 'твоей', 'моему', 'твоему', 'моим', 'твоим', 'моими', 'твоими', 'моих', 'твоих', 'свой', 'твой', 'свою', 'твою', 'своего', 'твоего', 'своё', 'твоё',
  'свое', 'твое', 'свои', 'твои', 'своих', 'твоих', 'своей', 'твоей', 'наш', 'ваш', 'наша', 'ваша', 'нашу', 'вашу', 'наше', 'ваше', 'наши', 'ваши', 'нашего', 'вашего', 'наших', 'ваших', 'my', 'your', 'our', 'your', 'mein', 'dein', 'meine', 'deine', 'meinen', 'deinen', 'meinem', 'deinem'];
const YOURS = new Map();
for (let i = 0; i < BIG_YOURS.length; i += 2) YOURS.set(BIG_YOURS[i], BIG_YOURS[i + 1]);
const big = s => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Rules by hand: what the player says, what he answers (TitanEcho). */
/** A number out of the letters and digits of a text, as TitanEcho.number counts it. */
function number(text) {
  const t = text.toLowerCase();
  let h = 0;
  for (let i = 0; i < t.length; i++) if (/[\p{L}\p{Nd}]/u.test(t[i])) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0;
  return h & 0x7fffffff;
}

class Echo {
  constructor(rules) {
    this.rules = {};
    for (const [lang, list] of Object.entries(rules)) this.rules[lang] = list.map(([after, on, sure, says]) => ({ after: after && compile(after), on: on && compile(on), sure, says }));
    this.lately = [];
    this.her = false;
  }
  /** Listens how the player speaks of themselves ("я нашла"), and says "Долго делал[а]?" accordingly. */
  hears(q) { if (this.HER.test(q)) this.her = true; else if (this.HIM.test(q)) this.her = false; }
  forms(s) { return s.includes('[') ? s.replace(this.FORMS, (_, a, b) => (this.her ? b ?? a : b !== undefined ? a : '')) : s; }
  /** about: beginnings of words one of which a tale should have; found.is: 1 when one had, 2 when he told all of those lately. */
  say(message, lang, his = '', about = [], found = {}) {
    const all = this.rules[lang];
    if (!all) return null;
    let m = strip(message).replace(/^(?:титанчик|titanchik)[,!\s]+|[,\s]+(?:титанчик|titanchik)(?!\p{L})/giu, '');
    if (lang === 'tr') m = m.replace(/[ıİşŞğĞüÜöÖçÇâÂîÎ]/g, c => 'iisSgGuUoOcCaAiI'['ıİşŞğĞüÜöÖçÇâÂîÎ'.indexOf(c)]);
    for (const r of all) {
      if (r.after && !r.after.test(his)) continue;
      const t = r.on ? r.on.exec(m) : null;
      if (r.on && !t) continue;
      const g = (t && t.groups) || {};
      let x = g.x && strip(g.x), p = g.p && strip(g.p);
      if (x) x = x.split(/\s+/).map(w => YOURS.get(w.toLowerCase()) || w).join(' ');
      let can = r.says.filter(s => !(s.includes('{his}') && !his) && !(!x && /\{[xX]\}/.test(s)) && !(!p && /\{[pP]\}/.test(s)));
      if (!can.length) continue;
      if (about.length) {
        const w = new RegExp('(?<!\\p{L})(?:' + about.map(a => a.replace(/[^\p{L}\d]/gu, '\\$&') + '\\p{L}{0,' + (a.length < 4 ? 2 : 5) + '}').join('|') + ')(?!\\p{L})', 'iu'), has = can.filter(s => w.test(s));
        if (has.length) {
          const left = has.some(s => !this.lately.includes(s)), other = can.some(s => !this.lately.includes(s));
          found.is = left || !other ? 1 : 2;
          if (left || !other) can = has;
        }
      }
      const fresh = can.filter(s => !this.lately.includes(s));
      let s = any(fresh.length ? fresh : can);
      if (g.j && strip(g.j)) s = can[number(strip(g.j)) % can.length];        // the player's joke: the same joke, the same mark (TitanEcho.number)
      this.lately = this.lately.filter(o => o !== s).concat(s).slice(-24);
      s = this.forms(s);
      if (x) s = s.replaceAll('{x}', x).replaceAll('{X}', big(x));
      if (p) s = s.replaceAll('{p}', p.toLowerCase()).replaceAll('{P}', big(p));
      return { text: s.replaceAll('{his}', his), sure: r.sure };
    }
    return null;
  }
}

export class Titanchik {
  constructor(kb, t) {
    this.book = new Book(kb);
    this.says = new Map();                                    // a fact as a sentence of his own (TitanBook.sentence)
    for (const f of kb.facts) if (f.say) { this.says.set(f.lang + f.text, f.say); if (f.say_de) this.says.set('de' + f.text, f.say_de); }
    this.t = t;
    this.re = {};
    this.echo = new Echo(t.echo);
    for (const n of ['HER', 'HIM', 'FORMS']) this.echo[n] = compile(t.static['TitanEcho.' + n], n === 'FORMS' ? 'g' : '');
    this.riddles = {}; this.groups = {}; this.jokes = {}; this.talks = {};
    this.toldRiddles = new Set(); this.toldJokes = new Set(); this.notes = [];
    let lang = 'ru', cur = null;
    for (const line of t.riddles.split('\n')) {
      if (line.startsWith('# ')) lang = strip(line.slice(2));
      const p = line.split('|');
      if (p.length === 3) (this.riddles[lang] ||= []).push({ text: strip(p[0]), answers: p[1].split(',').map(a => words(a).join(' ')), hint: strip(p[2]) });
    }
    lang = 'ru';
    for (const line of t.jokes.split('\n')) {
      if (line.startsWith('# ')) lang = strip(line.slice(2));
      else if (line.trim() && !line.startsWith('//')) (this.jokes[lang] ||= []).push(line.trim());
    }
    lang = 'ru';
    for (const line of t.talk.split('\n')) {
      if (line.startsWith('# ')) lang = strip(line.slice(2));
      else if (line.startsWith('? ')) (this.groups[lang] ||= []).push(cur = { forms: line.slice(2).split('|').map(open), answers: [] });
      else if (line.startsWith('= ') && cur) cur.answers.push(strip(line.slice(2)));
    }
    lang = 'ru';
    let one = [];
    for (let line of (t.talks + '\n\n').split('\n')) {
      line = line.trim();
      const k = line.indexOf(' = ');
      if (k > 0) { one.push([line.slice(0, k), line.slice(k + 3)]); continue; }
      let next = null;
      for (let i = one.length - 1; i >= 0; i--) (this.talks[lang] ||= []).push(next = { words: open(one[i][0]), answer: one[i][1], next, opens: i === 0 });
      one = [];
      if (line.startsWith('# ')) lang = strip(line.slice(2));
    }
    this.small1 = new Set(t.static['TitanPlay.SMALL']);
    this.around = new Set(t.static['TitanBook.AROUND']);
    this.modes = t.static['TitanMath.MODES'].map(m => compile(m));
  }

  /** A pattern of the mod by its name, "TitanTalk.WANTS". */
  R(name) { return this.re[name] || (this.re[name] = compile(this.t.static[name])); }
  is(name, s) { return this.R(name).test(s); }
  whole(name, s) { const m = this.R(name).exec(s); return m && m.index === 0 && m[0].length === s.length ? m : null; }
  without(name, s) { return s.replace(compile(this.t.static[name], 'g'), ' '); }
  text(name) { return this.t.static[name]; }

  // ------------------------------------------------------------------ is it a question about the mod? (TitanTopic, TitanBook.sight)
  sight(question, qlang) {
    const b = this.book, flang = qlang === 'ru' ? 'ru' : 'en', S = b.shelves[flang], q = [...new Set(b.stems(question, qlang))];
    if (!q.length) return { score: 0, cover: 0, names: 0, longest: 0 };
    const found = b.find(question, qlang, '');
    let inn = 0, longest = 0;
    if (found.length) for (const x of q) for (const [v, m] of S.post) if (Book.same(x, v) && m.has(found[0].index)) { inn++; break; }
    for (const id of b.lastNamed) longest = Math.max(longest, (b.nameOf.get(flang + '|' + id) || []).length);
    S.nameStems ||= new Set(S.names.flatMap(([st]) => st));
    return { score: found.length ? found[0].score : 0, cover: inn / q.length, names: q.filter(x => S.nameStems.has(x)).length / q.length, longest };
  }
  asks(message, lang) {
    const w = words(message), signs = ['*'], l = lang === 'ru' ? '' : lang[0] + ':';
    for (let i = 0; i < Math.min(w.length, 24); i++) {
      signs.push('w ' + w[i]);
      const s = this.book.stem(w[i]);
      if (s !== w[i]) signs.push('s ' + s);
      signs.push('b ' + (i ? w[i - 1] : '^') + ' ' + w[i]);
    }
    if (w.length) signs.push('b ' + w[w.length - 1] + ' $');
    const v = this.sight(message, lang), part = k => (k <= 0 ? 0 : k < 0.4 ? 1 : k < 0.67 ? 2 : k < 1 ? 3 : 4), n = w.length;
    signs.push(l + 'score ' + (v.score <= 0 ? 0 : v.score < 3 ? 1 : v.score < 5 ? 2 : v.score < 7 ? 3 : v.score < 10 ? 4 : v.score < 14 ? 5 : 6), l + 'cover ' + part(v.cover), l + 'names ' + part(v.names), l + 'whole ' + Math.min(3, v.longest),
      'len ' + (n < 2 ? 1 : n < 3 ? 2 : n < 5 ? 3 : n < 8 ? 4 : 5));
    if (message.trim().endsWith('?')) signs.push('?');
    const how = this.is('TitanTalk.WANTS', message) ? 'wants ' : 'tells ';
    signs.push(how, how + 'names ' + part(v.names), how + 'whole ' + Math.min(3, v.longest), how + 'len ' + (n < 2 ? 1 : n < 3 ? 2 : n < 5 ? 3 : 4));
    return 1 / (1 + Math.exp(-signs.reduce((x, s) => x + (this.t.topic[s] || 0), 0)));
  }
  onlyKnown(question, qlang, facts) {
    if (!facts.length || qlang === 'de' || this.book.intent(question)) return facts;
    const raw = words(question), craft = this.book.craft[qlang], starts = (w, list) => list.some(p => w.startsWith(p));
    if (!craft || !raw.some(w => starts(w, craft))) return facts;
    const thing = raw.filter(w => !starts(w, craft) && !starts(w, this.text('TitanBook.GENERIC')) && !this.around.has(w)).flatMap(w => this.book.stems(w, qlang));
    if (!thing.length) return facts;
    const all = facts.some(f => { const fs = this.book.stems(f, qlang === 'ru' ? 'ru' : 'en'); return thing.every(t => fs.some(v => Book.same(t, v))); });
    return all ? facts : [];
  }
  facts(question, lang, extra) { return this.book.pick(question, lang, extra).map(f => f.text); }

  // ------------------------------------------------------------------ what kind of talk it is (TitanTalk)
  bored(q) { return this.is('TitanTalk.BORED', q) && !this.is('TitanTalk.ABOUT_HIM', q); }
  answers(his, message) { return his.trim().replace(/[\s):=xXDp;(]+$/, '').endsWith('?') && message.length < 120 && !this.is('TitanTalk.WANTS', message); }
  follows(q) { return q.length < 50 && this.is('TitanTalk.FOLLOWS', q) && !this.is('TitanTalk.ABOUT_HIM', q) && !new RegExp(`${EDGE}(?:ты|you|du)${EDGE}`, 'iu').test(q); }
  wonders(q) { q = q.trim(); return q.length > 6 && (q.endsWith('?') || this.is('TitanTalk.WONDERS', q)) && !this.is('TitanTalk.HOW_TO', q); }
  // 1.0.1: the player's own joke ("оцени шутку: ...", or what follows his "я весь внимание"): he gives it a mark
  hisJoke(question, his) { return this.is('TitanMood.HIS_JOKE', question) || his != null && question.trim().length >= 12 && this.is('TitanMood.LISTENS', his); }
  kind(question, facts, before) {
    const q = question.trim(), told = this.is('TitanTalk.TOLD', q), wish = this.is('TitanTalk.WISH', q);
    if (['STORY', 'LONG_STORY', 'IDEA'].includes(before) && q.length < 60 && this.is('TitanTalk.MORE', q)) return before;
    if (this.is('TitanMood.JOKE', q) || before === 'JOKE' && q.length < 40 && this.is('TitanTalk.ANOTHER', q)) return 'JOKE';
    if (this.is('TitanTalk.WHO', q)) return facts ? 'FACTS' : 'CHAT';
    if (this.is('TitanTalk.STORY', q) && !this.is('TitanTalk.MOD_HISTORY', q) && (!told || wish)) return this.is('TitanTalk.LONG', q) ? 'LONG_STORY' : 'STORY';
    if (this.is('TitanTalk.IDEA', q) && (!told || wish || q.endsWith('?'))) return 'IDEA';
    return facts ? 'FACTS' : 'CHAT';
  }
  unknown(lang, n) { const a = this.text('TitanTalk.UNKNOWN')[li(lang)]; return a[n % a.length]; }
  wantsBook(q) { return this.is('TitanGuard.BOOK_WORD', q) && this.is('TitanGuard.BOOK_VERB', q); }
  withoutBook(q) { if (!this.wantsBook(q)) return q; const s = this.without('TitanGuard.INTO_BOOK', q).trim(); return s.length < 4 ? q : s; }

  /** What a message needs: its language, the facts, the kind of talk, or an answer at once (TitanChat.look). history: [[question, answer], ...] */
  look(asked, history, before) {
    let question = this.withoutBook(asked);
    const b = this.book, lang = b.language(question), last = history[history.length - 1];
    let asks = this.asks(question, lang);
    if (before === 'CHAT' && last && this.answers(last[1], question)) asks = Math.min(asks, 0.1);
    else if (asks < 0.5 && !this.is('TitanTalk.LIKES', question)) {
      const rule = b.intent(question);
      if (this.text('TitanChat.TROUBLE').includes(rule) || this.is('TitanTalk.WANTS', question) && rule && !rule.endsWith('_2200')) asks = 0.5;
    }
    if (this.knows(question, lang)) asks = Math.min(asks, 0.1);
    else if (before === 'FACTS' && last && this.follows(question)) asks = Math.max(asks, 0.7);
    else if (asks < 0.9 && this.is('TitanChat.NEED', question) && question.length < 60) {
      const thing = question.replace(this.R('TitanChat.NEED'), ' ').trim();
      if (this.sight(thing, lang).names > 0.99) { asks = Math.max(asks, 0.7); question = (lang === 'ru' ? 'рецепт ' : 'recipe ') + thing; }
    }
    // "где живут кенгуру?" is no question about shulkers, though they live somewhere too
    if (asks >= 0.42 && !(before === 'FACTS' && last && this.follows(question)) && question && this.wonders(question) && (!b.intent(question) || this.is('TitanTalk.WHO_DID', question))) {
      const S = b.shelves[lang === 'ru' ? 'ru' : 'en'], follows = before === 'CHAT' && last && this.follows(question) && this.wonders(last[0]);
      if (follows || this.is('TitanTalk.WHO_DID', question) || this.is('TitanTalk.WORLD', question)
        || lang !== 'de' && this.sight(question, lang).names === 0 && b.stems(question, lang).some(s => s.length > 3 && !S.vocab.some(v => Book.same(s, v)))) asks = 0.1;
    }
    const hisJoke = this.hisJoke(question, last ? last[1] : null);
    if (hisJoke) asks = Math.min(asks, 0.1);
    const game = this.games(question, lang, history);                        // (1.0.3) counted, not guessed: TitanGames
    if (game) return { question, lang, facts: [], kind: 'CHAT', honest: game };
    const play = this.riddle(question, lang, history, asks);
    if (play) return { question, lang, facts: [], kind: 'CHAT', honest: play };
    const count = this.care(question, lang) || this.count(question, lang) || this.grownUps(question, lang);
    if (count) return { question, lang, facts: [], kind: 'CHAT', honest: count };
    const on = !!last && (!before || before === 'FACTS') && this.is('TitanTalk.GOES_ON', question);
    let facts = [];
    if (asks >= 0.42 || on) {
      let extra = '';
      const bare = s => b.stems(this.without('TitanChat.ASKS', s), lang).length;
      const alone = !on && !this.is('TitanChat.ASKS', question) && !this.is('TitanChat.IT', question) && !/^\s*(а|и|and|und)\s/i.test(question) && b.stems(question, lang).length === 1 && this.sight(question, lang).score > 0;
      if (last && !alone && (bare(question) < 2 || before === 'FACTS' && this.is('TitanChat.IT', question))) {
        extra = last[0];
        if (history.length > 1 && bare(extra) < 2) extra = history[history.length - 2][0] + ' ' + extra;
      }
      facts = this.facts(question, lang, extra);
      if (!facts.length && !extra && on) facts = this.facts(question, lang, last[0]);
      facts = this.onlyKnown(question, lang, facts);
    }
    if (this.is('TitanMood.JOKE', question) || this.is('TitanMood.FEELING', question)) facts = [];
    if (hisJoke) return { question, lang, facts: [], kind: 'CHAT', honest: null, unsure: true };
    const sum = this.shot(question, lang);
    if (sum) return { question, lang, facts: [sum], kind: 'FACTS', honest: null, unsure: false };
    if (this.is('TitanTalk.MAKER', question)) return { question, lang, facts: ['.'], kind: 'FACTS', honest: this.t.me[li(lang)] };
    const kind = this.kind(question, facts.length > 0, before);
    if (!facts.length && kind === 'CHAT' && asks >= 0.5 && this.is('TitanChat.RECIPE', question)) return { question, lang, facts: [], kind, honest: this.unknown(lang, history.length + question.length) };
    if (kind.endsWith('STORY')) facts = [];
    if (kind === 'IDEA') facts = facts.slice(0, 2);
    return { question, lang, facts, kind, honest: null, unsure: asks < 0.65 && !on };
  }

  /** "Сколько ядер на 5 выстрелов планетой радиусом 200?" (TitanMath.fact). */
  shot(question, lang) {
    if (!this.is('TitanMath.HOW_MUCH', question) || !this.is('TitanMath.ABOUT', question)) return null;
    const S = this.t.shots, i = this.modes.findIndex(re => re.test(question));
    if (i < 0) return null;
    const [id, cost, min, max, usual] = S.modes[i], r = this.R('TitanMath.RADIUS').exec(question), n = this.R('TitanMath.SHOTS').exec(question);
    const radius = Math.max(min, Math.min(max, r ? +(r[1] || r[2]) : usual)), shots = n ? Math.max(1, +n[1]) : 1;
    const one = Math.trunc(cost * (0.6 + 0.4 * radius / usual)), all = one * shots, pieces = f => Math.ceil(all / f), tier = Math.max(0, S.holds.findIndex(h => h >= one)) + 1;
    const num = x => String(x).replace(/\B(?=(\d{3})+$)/g, ' '), some = (x, a, b) => num(x) + (x === 1 ? a : b);
    const many = (x, a, b, c) => { const d = x % 10, h = x % 100; return num(x) + ' ' + (h > 10 && h < 15 || !d || d > 4 ? c : d === 1 ? a : b); };
    if (lang === 'ru') return `Расчёт: режим «${this.text('TitanMath.NAMES_RU')[i]}», радиус ${radius}. Один выстрел стоит ${num(one)} энергии${shots > 1 ? `, ${many(shots, 'выстрел', 'выстрела', 'выстрелов')} — ${num(all)}` : ''}. Это ${many(pieces(S.core), 'звёздное ядро', 'звёздных ядра', 'звёздных ядер')}, или ${many(pieces(S.matrix), 'матрица реактора', 'матрицы реактора', 'матриц реактора')}, или ${pieces(S.dust)} звёздной пыли (у пушки без улучшений). Нужен уровень пушки не ниже ${tier}.`;
    if (lang === 'de') return `Rechnung: Modus ${id}, Radius ${radius}. Ein Schuss kostet ${num(one)} Energie${shots > 1 ? `, ${shots} Schüsse ${num(all)}` : ''}. Das sind ${some(pieces(S.core), ' Sternenkern', ' Sternenkerne')} oder ${some(pieces(S.matrix), ' Reaktormatrix', ' Reaktormatrizen')} (Kanone ohne Verbesserung). Kanone mindestens Stufe ${tier}.`;
    return `Sum: mode ${id.replaceAll('_', ' ')}, radius ${radius}. One shot costs ${num(one)} energy${shots > 1 ? `, ${shots} shots ${num(all)}` : ''}. That is ${some(pieces(S.core), ' star core', ' star cores')}, or ${some(pieces(S.matrix), ' reactor matrix', ' reactor matrices')}, or ${pieces(S.dust)} stardust (a cannon without upgrades). The cannon must be tier ${tier} or higher.`;
  }

  // ------------------------------------------------------------------ games played by counting (TitanGames of the mod, 1.0.3)
  /** His own little dice, the same as in the mod (31 bits). */
  rnd(n) {
    if (this.seed === undefined) this.seed = Date.now() & 0x7fffffff;
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return (this.seed >> 8) % n;
  }

  /** What he says in a game, or null: his own last line says everything that is needed to go on (the note, the try, the range, the score). */
  games(question, lang, history) {
    if (!this.t.static['TitanGames.OPEN']) return null;
    const G = n => this.text('TitanGames.' + n), is = (n, s) => this.is('TitanGames.' + n, s), ex = (n, s) => this.R('TitanGames.' + n).exec(s);
    const q = question.trim().replace(/^(?:титанчик|titanchik)[,!\s]+/iu, ''), his = history.length ? history[history.length - 1][1] : '';
    if (!q || q.length > 90) return null;
    const n = q.split(/\s+/).length;
    const fmt = (t, ...a) => { let i = 0; return t.replace(/%[ds]/g, () => a[i++]); };
    // the language a game goes on in is that of his own last line ("50" and "ja" have none of their own): TitanGames.tongue
    let l = li(lang), game = !!ex('NOTE', his) || !!ex('HIS_TRY', his) && !!ex('GUESS', his) || !!ex('SCORE', his);
    for (let i = 0; i < 3 && !game; i++) {
      const w = G('WON')[i], g = G('GOT_IT')[i], c = G('CANNOT_BE')[i];
      game = his.endsWith(w.slice(w.lastIndexOf('%s') + 3)) || his.endsWith(g.slice(g.indexOf(')') + 2)) || his.endsWith(c.slice(c.indexOf(')') + 2))
        || i < 2 && (his.includes(G('TRUE_ASK')[i].slice(0, G('TRUE_ASK')[i].indexOf('%s'))) || his.endsWith(G('ONE_MORE')[i]));
    }
    if (game) l = is('CYRILLIC', his) ? 0 : is('GERMAN', his) ? 2 : 1;
    const secret = k => (k * 7919 + k % 13 * 1031 + Math.floor(k / 7) * 37) % 100 + 1;
    const s = (() => {
      // he has thought of a number and the player guesses
      const note = ex('NOTE', his);
      if (note) {
        const k = +note[1], num = secret(k), t = ex('TRIES', his);
        let tries = t ? +t[1] : 0;
        if (is('HINT', q)) return fmt(G('A_HINT')[l], k, G('HINTS')[l][num % 2], G('HINTS')[l][num > 50 ? 2 : 3], tries);
        if (is('GIVE_UP', q)) return fmt(G('GAVE_UP')[l], num);
        const all = q.match(/\d+/g);
        if (!all) return n <= 3 && is('IN_WORDS', q) ? fmt(G('FIGURES')[l], k, tries) : null;
        if (all.length > 1 || n > 4) return null;
        const x = all[0].length > 4 ? 9999 : +all[0];
        if (x < 1 || x > 100) return fmt(G('OUTSIDE')[l], k, x, tries);
        tries++;
        if (x === num) return fmt(G('WON')[l], num, tries, G('PRAISE')[l][tries <= 4 ? 0 : tries <= 7 ? 1 : 2]);
        return fmt(G(x < num ? 'IS_HIGHER' : 'IS_LOWER')[l], tries, k, x);
      }
      // the player has thought of a number and he guesses, halving what is left
      const t = ex('HIS_TRY', his), r = ex('RANGE', his), g = ex('GUESS', his);
      if (t && r && g && n <= 5) {
        const tries = +t[1], x = +g[1], up = is('HIGHER', q), down = is('LOWER', q);
        let lo = +r[1], hi = +r[2];
        if (up && down) return null;
        if (!up && !down) {
          if (is('YES', q)) return fmt(G('GOT_IT')[l], tries);
          return is('NO', q) ? fmt(G('WHICH_WAY')[l], tries, lo, hi, x) : null;
        }
        if (up) lo = x + 1;
        else hi = x - 1;
        if (lo > hi) return fmt(G('CANNOT_BE')[l], up ? x : hi, up ? lo : x);
        return fmt(G(lo === hi ? 'MUST_BE' : 'NEXT')[l], tries + 1, lo, hi, Math.floor((lo + hi) / 2));
      }
      // rock, scissors, paper: his move is thrown after the player's is read, and not by it
      const sc = ex('SCORE', his);
      if (sc && n <= 3) {
        this.moves ||= this.t.static['TitanGames.MOVE'].map(m => compile(m));
        let mine = -1;
        for (let i = 0; i < 3; i++) if (this.moves[i].test(q)) mine = mine < 0 ? i : 9;
        if (mine >= 0 && mine <= 2) {
          const you = +sc[1], me = +sc[2], he = this.rnd(3);
          if (he === mine) return fmt(G('DRAW')[l], G('THING')[l][he], you, me);
          const win = (mine + 1) % 3 === he;
          return fmt(G(win ? 'YOU_WIN' : 'I_WIN')[l], G('THING')[l][he], G('WHY')[l][win ? mine : he], win ? you + 1 : you, win ? me : me + 1);
        }
      }
      // true or made up
      if (l <= 1 && n <= 4) {
        const all = G('TRUTHS')[l], ask = G('TRUE_ASK')[l].slice(0, G('TRUE_ASK')[l].indexOf('%s'));
        for (let i = 0; i < all.length; i++) {
          if (his.includes(ask + all[i][0])) {
            const no = is('SAYS_FALSE', q), yes = !no && is('SAYS_TRUE', q);
            if (!no && !yes) return null;
            const isTrue = all[i][1] === '1', right = yes === isTrue;
            return G(right ? 'WAS_RIGHT' : 'WAS_WRONG')[l][this.rnd(3)] + ' ' + (right ? '' : G('IT_IS')[l][isTrue ? 1 : 0] + ' ') + all[i][2] + ' ' + G('ONE_MORE')[l];
          }
          if (his.endsWith(all[i][2] + ' ' + G('ONE_MORE')[l]) && is('AGAIN', q)) {
            const next = this.rnd(all.length - 1);
            return fmt(G('TRUE_ASK')[l], all[next >= i ? next + 1 : next][0]);
          }
        }
      }
      return null;
    })();
    if (s) return s;
    if (is('IN_GERMAN', q)) l = 2;
    // a new game
    const won = G('WON')[l], got = G('GOT_IT')[l], cannot = G('CANNOT_BE')[l], again = is('AGAIN', q) && n <= 3;
    if (is('MINE', q) || again && (his.endsWith(won.slice(won.lastIndexOf('%s') + 3)) || his.endsWith(got.slice(got.indexOf(')') + 2)))) return fmt(G('OPEN')[l], 100 + this.rnd(900));
    if (is('YOURS', q) || again && his.endsWith(cannot.slice(cannot.indexOf(')') + 2))) return G('ASK')[l];
    if (is('RPS', q)) return G('RPS_OPEN')[l];
    if (is('DICE', q)) {
      if (!is('TWO', q)) { const line = G('ONE_DIE')[l][this.rnd(G('ONE_DIE')[l].length)]; return fmt(line, 1 + this.rnd(6)); }
      const a = 1 + this.rnd(6), b = 1 + this.rnd(6);
      return fmt(G('TWO_DICE')[l], a, b, a + b);
    }
    if (is('COIN', q)) return G('SIDE')[l][this.rnd(2)];
    if (l < 2 && is('TRUE_OR', q)) return fmt(G('TRUE_ASK')[l], G('TRUTHS')[l][this.rnd(G('TRUTHS')[l].length)][0]);
    return null;
  }

  // ------------------------------------------------------------------ riddles, jokes, small talk (TitanPlay)
  riddle(question, lang, history, asks) {
    const all = this.riddles[lang];
    if (!all) return null;
    const l = li(lang), S = n => this.text('TitanPlay.' + n)[l], sayOpen = S('OPEN');
    let open = null, hinted = false, asked = false;
    for (let i = history.length - 1; i >= Math.max(0, history.length - 6); i--) {
      const a = history[i][1];
      const done = S('RIGHT').some(s => a.includes(s)) || a.includes(sayOpen.slice(0, sayOpen.indexOf('%')));
      for (const r of all) if (a.includes(r.text)) { asked = true; if (!done && !open) open = r; }
      if (done || open) { asked ||= done; break; }
      for (const r of all) hinted ||= a.includes(r.hint);
    }
    const q = words(question).join(' '), n = q ? q.split(' ').length : 0;
    if (open) {
      if (open.answers.some(a => (' ' + q + ' ').includes(' ' + a + ' '))) return any(S('RIGHT'));
      if (this.is('TitanPlay.HINT', question)) return big(open.hint) + '.';
      if (this.is('TitanPlay.GIVE_UP', question)) return sayOpen.replace('%s', open.answers[0]);
      const polite = this.is('TitanMood.GREET', question.trim()) || this.is('TitanMood.THANKS', question) || this.is('TitanMood.BYE', question.trim());
      if (!this.is('TitanTalk.WANTS', question.replace(/[?\s]+$/, '')) && !polite && !this.is('TitanPlay.WANT', question) && asks < 0.5 && n && n <= 3 && !this.bored(question) && (!question.trim().endsWith('?') || n <= 2)) return hinted ? any(S('AGAIN')) : any(S('WRONG')).replace('%s', open.hint);
    }
    const last = history[history.length - 1], right = S('RIGHT')[0], tail = right.slice(right.lastIndexOf(' ', right.length - 5) + 1);
    const more = !open && last && this.is('TitanPlay.YES', question) && last[1].endsWith(tail), bored = asks < 0.5 && this.bored(question);
    if (!more && !this.is('TitanPlay.WANT', question) && !(bored && !asked)) return null;
    if (question.length > 80) return null;
    let fresh = all.filter(r => !history.some(t => t[1].includes(r.text)) && !this.toldRiddles.has(r.text));
    if (!fresh.length) { this.toldRiddles.clear(); fresh = all; }
    const r = any(fresh);
    this.toldRiddles.add(r.text);
    return (more ? '' : bored ? S('BORED') : S('START')) + r.text;
  }
  joke(question, lang) {
    const all = this.jokes[this.is('TitanPlay.TURKISH', question) ? 'tr' : lang];
    if (!all) return null;
    const topics = words(question).filter(w => w.length > 2 && !this.whole('TitanPlay.NO_TOPIC', w)).map(w => w.slice(0, Math.max(3, Math.min(w.length - 1, w.length > 5 ? w.length - 2 : w.length - 1))));
    const about = topics.length ? all.filter(j => words(j).some(w => topics.some(t => w.startsWith(t) && (t.length < 4 ? !!this.whole('TitanPlay.ENDING', w.slice(t.length)) : w.length <= t.length + 5)))) : [];
    const from = about.length ? about : all;
    let fresh = from.filter(j => !this.toldJokes.has(j));
    if (!fresh.length) { if (from === all) all.forEach(j => this.toldJokes.delete(j)); fresh = from; }
    const j = any(fresh);
    this.toldJokes.add(j);
    return j;
  }
  weigh(set) { let w = 0; for (const s of set) w += this.small1.has(s) ? 0.3 : 1; return w; }
  alike(a, b) {
    if (a.length === b.length && a.every((x, i) => x === b[i])) return 2;
    const x = new Set(a), y = new Set(b);
    if (x.has('не') !== y.has('не')) return 0;
    return this.weigh([...x].filter(w => y.has(w))) / this.weigh(new Set([...x, ...y]));
  }
  knows(question, lang) { const q = open(question).join(' '); return (this.groups[lang] || []).some(g => g.forms.some(f => f.join(' ') === q)); }
  small(question, lang, history) {
    const q = open(question).filter(w => !w.startsWith('титанчик') && w !== 'titanchik');
    if (!q.length || q.length > 9) return null;
    let best = null, most = 0.74;
    for (const g of this.groups[lang] || []) for (const f of g.forms) { const k = this.alike(f, q); if (k > most) { most = k; best = g; } }
    if (!best) return null;
    const forms = a => this.echo.forms(a), fresh = best.answers.filter(a => !history.some(t => t[1] === forms(a)));
    return fresh.length ? forms(any(fresh)) : best.answers.length === 1 ? this.text('TitanPlay.TWICE')[li(lang)] + forms(best.answers[0]) : null;
  }
  lesson(question, lang, history) {
    const q = open(question), his = history.length ? history[history.length - 1][1] : '';
    if (!q.length || q.length > 14) return null;
    let best = null, most = 0;
    for (const l of this.talks[lang] || []) {
      const to = l.answer === his ? l.next : l.opens ? l : null;
      if (!to) continue;
      const k = this.alike(to.words, q) - (to === l ? 0.78 : 0.45);
      if (k > most || !best && k >= 0) { most = k; best = to; }
    }
    return best && !history.some(t => t[1] === best.answer) ? best.answer : null;
  }
  turkish(q) {
    if (/[ğışĞİŞ]/.test(q)) return true;
    let n = 0;
    for (const m of q.matchAll(compile(this.text('TitanPlay.TURKISH_TALK'), 'g'))) n += m[0].length < 4 && m[1] !== undefined ? 1 : 2;
    return n >= 2;
  }
  talk(question, lang, history) {
    const his = history.length ? history[history.length - 1][1] : '';
    if (lang !== 'ru' && this.turkish(question)) return this.echo.say(question, 'tr', his).text;
    let s = null;
    if (this.hisJoke(question, his)) {                         // whatever the joke sounds like, it gets its mark
      if (!this.is('TitanMood.LISTENS', his)) s = this.small(question, lang, history);
      if (s) return s;
      const joke = this.echo.say(question, lang, his);
      if (joke && joke.sure) return joke.text;
    }
    s = s || this.small(question, lang, history) || this.lesson(question, lang, history);
    if (s) return s;
    const e = this.echo.say(question, lang, his);
    return e && e.sure ? e.text : null;
  }
  made(question, lang, kind) {
    const wish = this.text('TitanPlay.WISH')[li(lang)];
    if (!kind.endsWith('STORY')) {
      let s = this.echo.say(question, lang, '');
      if (!s || !s.sure) s = this.echo.say(wish[1], lang, '');
      return s && s.sure ? s.text : null;
    }
    const about = question.toLowerCase().split(/[^\p{L}-]+/u).filter(w => w.length > 2 && !this.whole('TitanPlay.NO_PLOT', w)).map(w => (w.length > 5 ? w.slice(0, -2) : w.length === 5 || w.length === 4 && this.is('TitanPlay.VOWEL_END', w) ? w.slice(0, -1) : w)), found = {};
    let s = this.echo.say(wish[this.is('TitanPlay.POEM', question) ? 2 : 0], lang, '', about, found);
    if (s && s.sure && kind === 'LONG_STORY') {
      const more = this.echo.say(wish[0], lang, '');
      if (more && more.sure && more.text !== s.text) s = { text: s.text + '\n\n' + this.text('TitanPlay.TWO')[li(lang)] + more.text, sure: true };
    }
    return s && s.sure ? (!about.length || found.is === 1 || question.length < 14 ? '' : this.text(found.is === 2 ? 'TitanPlay.TOLD_THAT' : 'TitanPlay.OTHER')[li(lang)]) + s.text : null;
  }

  // ------------------------------------------------------------------ care, sums, what he remembers (TitanGuard, TitanMath)
  care(q, lang) { return this.is('TitanGuard.CARE', q) && !this.is('TitanGuard.GAME', q) ? this.t.care[this.is('TitanGuard.CARE_TR', q) ? 3 : li(lang)] : null; }
  /** What a child better asks a grown-up. */
  grownUps(q, lang) {
    if (!this.is('TitanGuard.ASKED', q) || this.is('TitanGuard.GAME', q)) return null;
    const which = ['HARM', 'GROWN', 'BIG'].findIndex(n => this.is('TitanGuard.' + n, q));
    return which < 0 ? null : this.text('TitanGuard.GROWN_UPS')[li(lang)][which];
  }
  /** Numbers as words: "семью восемь", "двадцать пять плюс три". */
  digits(q) {
    this.numbers ||= new Map(this.text('TitanMath.NUMBERS'));
    let any = false;
    let t = q.split(/(?<=[^\p{L}])|(?=[^\p{L}])/u).map(w => { const d = this.numbers.get(w); any ||= d !== undefined; return d ?? w; }).join('');
    if (!any) return q;
    for (let i = 0; i < 2; i++) t = t.replace(/(?<!\d)(\d{1,3})[ -](\d{1,2})(?![\d*])/g, (m, a, b) => { const x = +a, y = +b; return x > 0 && (x % 100 === 0 && y < 100 || x % 10 === 0 && y < 10) && y > 0 ? String(x + y) : m; });
    return t;
  }
  count(question, lang) {
    const q = this.digits(question.toLowerCase()).replace(/умножить на|умножь на|\btimes\b|multiplied by|\bmal\b/g, '*').replace(/разделить на|делить на|поделить на|divided by|geteilt durch/g, '/').replace(/плюс|\bplus\b/g, '+').replace(/минус|\bminus\b/g, '-').trim();
    const m = this.whole('TitanMath.PLAIN', q);
    if (!m) return null;
    const e = m[1].replace(/,/g, '.').replace(/[x×]/g, '*').replace(/[:÷]/g, '/').replace(/ /g, '');
    let sum = 0, part = 0, sign = '+';
    for (const [, c0, num] of e.matchAll(/([-+*/]?)(\d+(?:\.\d+)?)/g)) {
      const c = c0 || '+', v = parseFloat(num);
      if (c === '*') part *= v;
      else if (c === '/') { if (!v) return ['На ноль делить нельзя, даже камням)', 'You cannot divide by zero, not even a stone can :)', 'Durch null teilen kann nicht einmal ein Stein :)'][li(lang)]; part /= v; }
      else { sum += sign === '-' ? -part : part; sign = c; part = v; }
    }
    sum += sign === '-' ? -part : part;
    if (Math.abs(sum) > 1e15) return null;
    let s = Number.isInteger(sum) ? String(sum).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : String(Math.round(sum * 1000) / 1000);
    if (lang === 'ru') s = s.replace('.', ',');
    return any(this.text('TitanMath.SAYS')[li(lang)]).replace('%s', s);
  }
  note(text, lang) {
    const L3 = { ru: 'RU', en: 'EN', de: 'DE' }[lang], t = text.trim(), name = this.whole('TitanGuard.NAME_' + L3, t), rem = this.whole('TitanGuard.REMEMBER_' + L3, t);
    if (name) return { name: name[1].trim(), note: { ru: 'зовут ', en: 'name: ', de: 'heißt ' }[lang] + name[1].trim() };
    if (!rem) return null;
    const s = rem[1].trim().replace(/[.!]+$/, ''), low = s.toLowerCase();
    for (const [a, b] of this.text(`TitanGuard.${L3}_THIRD`)) if (low.startsWith(a)) { const rest = s.slice(a.length).trim(); return rest ? { note: (b + rest).slice(0, 80) } : null; }
    return s ? { note: ({ ru: 'сказал: ', en: 'said: ', de: 'sagte: ' }[lang] + s).slice(0, 80) } : null;
  }
  ready(question, lang) {
    const l = li(lang);
    if (this.is('TitanGuard.CODE_WISH', question)) return this.t.nocode[l];
    if (this.whole('TitanGuard.FORGET', question.trim())) { this.notes = []; return ['Всё, забыл. Голова пустая и звенит) Начнём знакомиться заново?', 'Done, all forgotten. My head is empty and rings :) Shall we start over?', 'Alles vergessen. Mein Kopf ist leer :) Fangen wir neu an?'][l]; }
    const n = this.note(question, lang);
    if (n) {
      if (!this.notes.includes(n.note)) this.notes.push(n.note);
      this.notes = this.notes.slice(-12);
      return n.name ? [`Приятно познакомиться, ${n.name}! Я запомнил)`, `Nice to meet you, ${n.name}! I will remember :)`, `Freut mich, ${n.name}! Ich merke es mir :)`][l]
        : ['Запомнил! Память у меня каменная, надолго)', 'Got it! My memory is made of stone, it lasts :)', 'Gemerkt! Mein Gedächtnis ist aus Stein, das hält :)'][l];
    }
    if (!this.is('TitanGuard.MEMORY_ASK', question)) return null;
    if (this.is('TitanGuard.NAME_ASK', question)) for (const s of [...this.notes].reverse()) { const m = s.match(/^(?:зовут|name:|heißt)\s+(.+)$/); if (m) return [`Тебя зовут ${m[1]}! Такое не забывают)`, `Your name is ${m[1]}! I would not forget that :)`, `Du heißt ${m[1]}! So etwas vergesse ich nicht :)`][l]; }
    if (!this.notes.length) return ['Пока ничего о тебе не знаю. Скажи «запомни, что я люблю…», и я запомню)', 'I do not know anything about you yet. Say "remember that I like ..." and I will :)', 'Noch weiß ich nichts über dich. Sag «merk dir, dass ich ... mag» :)'][l];
    return ['Помню! О тебе я знаю вот что: ', 'I remember! This is what I know about you: ', 'Klar! Das weiß ich über dich: '][l] + this.notes.join('; ') + '.';
  }

  // ------------------------------------------------------------------ the facts in his words (TitanSimple)
  topic(q, lang) { return [...new Set(this.book.stems(this.without('TitanSimple.PLAIN_WORDS', q), lang))]; }
  holds(fact, topic, lang) { const has = this.book.stems(fact, lang === 'ru' ? 'ru' : 'en'); return topic.filter(t => has.some(h => Book.same(t, h))).length; }
  recipe(m) {
    const rows = m[3].split('; ');
    return m[1] + (m[4] === '1' ? '' : ' ×' + m[4]) + ' (' + m[2] + '):' + (rows.length > 1 ? '\n' + rows.join('\n') : ' ' + m[3].replaceAll(', ', ' + ') + '.');
  }
  clean(fact) {
    const c = this.R('TitanSimple.CHAPTER').exec(fact);
    let about = '', t = fact;
    if (c) {
      t = fact.slice(c[0].length);
      const name = c[1], lang = /[а-я]/.test(name) ? 'ru' : 'en', has = this.book.stems(t.slice(0, 90), lang), of = this.book.stems(name, lang);
      if (!this.is('TitanSimple.ANY_CHAPTER', name) && !/,| и | and /.test(name) && of.filter(n => has.some(h => Book.same(n, h))).length * 2 < of.length) about = name + ': ';
    }
    t = t.replace(/^•\s*/, '').replaceAll('\n• ', '\n').trim();
    t = t.replace(compile(this.text('TitanSimple.RARE'), 'g'), '').replaceAll(' · ', '. ').trim();
    if (t.endsWith(':')) t = t.slice(0, -1);
    t = !t ? fact : about ? about + t[0].toLowerCase() + t.slice(1) : big(t);
    return /[.!?)»]$/.test(t) ? t : t + '.';
  }
  tell(question, lang, facts, history) {
    if (!facts.length) return this.unknown(lang, question.length);
    const sum = this.shot(question, lang);
    if (sum) return sum;
    const LONG = this.text('TitanSimple.LONG'), parse = f => this.whole('TitanSimple.RECIPE', f);
    let begin = any(this.text('TitanSimple.BEGIN')[li(lang)]);
    if (this.is('TitanSimple.CRAFT', question)) {
      const asked = new Set(this.book.stems(question, lang)), stems = t => this.book.stems(t, lang === 'ru' ? 'ru' : 'en'),
        named = name => name.filter(w => [...asked].some(a => Book.same(a, w) && Math.abs(a.length - w.length) <= 3)).length,
        rule = this.book.intent(question), shelf = this.book.shelves[lang === 'ru' ? 'ru' : 'en'].facts, ruled = rule ? facts.filter(f => parse(f) && shelf.some(x => x.subject === rule && x.text === f)) : [];
      if (ruled.length) return begin + ruled.slice(0, 2).map(f => this.recipe(parse(f))).join('\n\n');
      const list = facts.map(parse).filter(Boolean).map(m => {
        const name = stems(m[1]), hit = named(name);
        let k = name.length ? hit / name.length : 0;
        if (this.is('TitanSimple.FOR_LOOKS', m[1]) && !this.is('TitanSimple.FOR_LOOKS', question)) k *= 0.5;
        return [m, k, hit];
      }), best = Math.max(0, ...list.map(x => x[1])), most = Math.max(0, ...list.filter(x => x[1] >= best - 0.01).map(x => x[2]));
      const own = best < 0.99 && facts.slice(0, 2).some(f => {
        const c = f.indexOf(': '), name = c < 1 || c > 60 || f[0] === '[' || parse(f) ? [] : stems(f.slice(0, c));
        return name.length && named(name) === name.length;
      });
      if (!own && list.length && best > 0.4) return begin + list.filter(x => x[1] >= best - 0.01 && x[2] >= most).slice(0, 2).map(x => this.recipe(x[0])).join('\n\n');
    }
    if (this.is('TitanSimple.COMMANDS', question) && this.topic(question, lang).length < 2)
      return this.book.shelves[lang === 'ru' ? 'ru' : 'en'].facts.filter(f => f.kind === 'command').map(f => f.text.replace(this.R('TitanSimple.COMMAND'), '')).join('\n');
    const before = history.length ? history[history.length - 1][1] : '', said = f => { const m = parse(f), t = m ? this.recipe(m) : this.says.get(this.book.language(before) + f) || this.clean(f); return before.includes(t.length > 60 ? t.slice(0, 60) : t); };
    let order = [...facts];
    if (!this.book.intent(question)) {
      order = facts.filter(f => !said(f) || this.is('TitanSimple.HIGH', question) && this.is('TitanSimple.HEIGHTS', f));
      if (history.length && this.is('TitanChat.IT', question)) {
        const thing = (history.findLast(t => !this.is('TitanChat.IT', t[0])) || history[history.length - 1])[0], of = this.topic(thing, lang), told = order.length < facts.length;
        if (of.length) {
          order = order.filter(f => this.holds(f, of, lang) * 2 >= of.length);
          if (!order.length || told && !this.is('TitanSimple.CRAFT', question) && order.every(parse)) return any(this.text('TitanSimple.NO_MORE')[li(lang)]);
        }
      }
    }
    if (!order.length) order = [...facts];
    const topic = this.topic(question, lang), rule = this.book.intent(question);
    if (this.is('TitanSimple.WHAT', question)) {
      const place = f => (parse(f) ? 2 : this.is('TitanSimple.PLACES', f) ? 1 : 0);
      order = order.map((f, i) => [place(f), i, f]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
      if (!rule && topic.length > 1 && topic.length < 4 && facts.every(f => this.holds(f, topic, lang) !== topic.length)) begin = this.text('TitanSimple.NEAR')[li(lang)];
    }
    if (!rule && this.is('TitanSimple.HOW_MUCH', question)) {
      const re = this.is('TitanSimple.HIGH', question) ? 'TitanSimple.HEIGHTS' : 'TitanSimple.NUMBER', fits = f => this.is(re, f.replace(this.R('TitanSimple.CHAPTER'), ''));
      const most = this.holds(order[0], topic, lang), f = fits(order[0]) ? null : order.find(f => fits(f) && this.holds(f, topic, lang) >= most);
      if (f) order = [f, ...order.filter(x => x !== f)];
      const S = this.book.shelves[lang === 'ru' ? 'ru' : 'en'];
      if (topic.length > 1 && topic.some(t => t.length > 3 && !S.vocab.some(v => Book.same(t, v)))) begin = this.text('TitanSimple.NEAR')[li(lang)];
    }
    if (history.length && topic.length < 2) topic.push(...this.topic(history[history.length - 1][0], lang));
    if (topic.length && !rule) {
      if (facts.every(f => !this.holds(f, topic, lang))) return this.unknown(lang, question.length);
      if (!this.holds(order[0], topic, lang)) order = order.map((f, i) => [this.holds(f, topic, lang), i, f]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]);
    }
    let out = '';
    if (!this.is('TitanSimple.BLOCK', question)) {
      const f = order.find(f => this.says.has(lang + f));
      if (f && this.holds(f, topic, lang) >= this.holds(order[0], topic, lang)) order = [f, ...order.filter(x => x !== f)];
    }
    for (const f of order) {
      const own = this.says.get(lang + f);
      if (own && !out) return lang === 'de' ? own : begin + own;
      const m = parse(f), t = m ? this.recipe(m) : this.clean(f), w = new Set(words(t)), o = new Set(words(out));
      if (out && (out.length + t.length > LONG || m || [...w].filter(x => o.has(x)).length > w.size * 0.6 || this.holds(f, topic, lang) * 2 < topic.length)) continue;
      out += (out ? '\n\n' : '') + (t.length > LONG + 120 ? this.cut(t, LONG) : t);
      if (out.length > LONG / 2 || m) break;
    }
    return begin + out;
  }
  cut(t, long) { let at = -1; for (let i = 80; i < Math.min(t.length - 1, long + 60); i++) if (/[.!]/.test(t[i]) && /\s/.test(t[i + 1])) at = i; return at < 0 ? t : t.slice(0, at + 1); }

  /** His answer: { text, kind, facts, lang }. history: [[question, answer], ...]; before: the kind of his last answer. */
  answer(asked, history = [], before = null) {
    history = history.slice(-3);
    this.echo.hears(asked);
    const o = this.look(asked, history, before), { question, lang } = o, chat = text => ({ text, kind: 'CHAT', facts: [], lang });
    if (o.honest) return { text: o.honest, kind: o.kind, facts: [], lang };
    const own = this.ready(asked, lang);
    if (own) return chat(own);
    if (o.kind === 'JOKE') { const j = this.joke(question, lang); if (j) return { text: j, kind: 'JOKE', facts: [], lang }; }
    const rule = this.book.intent(question), tells = this.is('TitanSimple.TELLS', question), facts = { kind: 'FACTS', facts: o.facts, lang };
    if (o.kind === 'FACTS' && (!o.unsure && !tells || rule && !rule.endsWith('_2200'))) return { ...facts, text: this.tell(question, lang, o.facts, history) };
    const talk = o.kind === 'CHAT' || o.kind === 'FACTS' ? this.talk(question, lang, history) : null;
    if (talk) return chat(talk);
    if (o.kind === 'FACTS') return { ...facts, text: this.tell(question, lang, o.facts, history) };
    const made = o.kind.endsWith('STORY') || o.kind === 'IDEA' ? this.made(question, lang, o.kind) : null;
    if (made) return { text: made, kind: o.kind, facts: [], lang };
    if (o.kind === 'CHAT' && !o.unsure && this.wonders(question)) { const a = this.text('TitanTalk.NO_SUCH')[li(lang)]; return chat(a[(history.length + question.length) % a.length]); }
    const s = this.echo.say(question, lang, history.length ? history[history.length - 1][1] : '');
    return { text: s ? s.text : this.unknown(lang, history.length + question.length), kind: o.kind, facts: [], lang };
  }
}
