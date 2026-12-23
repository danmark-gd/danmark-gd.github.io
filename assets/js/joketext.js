// The joke languages of mod 3.1.0 for the site. Baboon, uwu, backwards and capitals follow the mod's own rules
// (common/.../core/JokeText.java: the same words, the same hash, so a word turns into the same "у-у а-а" as in the game).
// Pirate and upside down are the game's own language files in the mod (English only); here they are imitations that
// work on any text. The runes are our own glyphs, drawn from each letter (no font of the game).
// A visitor may turn one of them on for the whole site (localStorage cc.joke): t() and L() in core.js pass words through.

const LETTER = /\p{L}/u, LETTER_DIGIT = /[\p{L}\p{N}]/u;

/** Java's String.hashCode, so the baboon words and the uwu endings match the game's. */
function jhash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

/** Calls f for each run of letters outside format codes (%s, %1$s, §x); everything else is copied. */
function words(s, f) {
  let out = '', i = 0;
  const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '%') {
      let j = i + 1;
      while (j < n && /[0-9$.]/.test(s[j])) j++;
      j = Math.min(n, j + 1);
      out += s.slice(i, j); i = j;
    } else if (c === '§') {
      const j = Math.min(n, i + 2);
      out += s.slice(i, j); i = j;
    } else if (LETTER.test(c)) {
      let j = i;
      while (j < n && LETTER.test(s[j])) j++;
      out += f(s.slice(i, j)); i = j;
    } else { out += c; i++; }
  }
  return out;
}
const cyrillic = w => { const c = w.charCodeAt(0); return c >= 0x400 && c <= 0x4ff; };
const isUpper = c => c !== c.toLowerCase() && c === c.toUpperCase();
function caseLike(like, out) {
  if (!out) return out;
  if (like.length > 1 && like === like.toUpperCase()) return out.toUpperCase();
  if (isUpper(like[0])) return out[0].toUpperCase() + out.slice(1);
  return out;
}
function lastLetter(s) {
  for (let i = s.length - 1; i >= 0; i--) if (!'!.? '.includes(s[i])) return s[i];
  return ' ';
}

export function baboon(s) {
  return words(s, w => {
    const ru = cyrillic(w);
    const u = ru ? 'у' : 'oo', a = ru ? 'а' : 'aa', uu = ru ? 'уу' : 'ooo', aa = ru ? 'аа' : 'aaa';
    const h = Math.abs(jhash(w.toLowerCase())), n = w.length;
    let b;
    if (n <= 2) b = (h & 1) === 0 ? u : a;
    else if (n <= 4) b = [u + a, a + a, u + u][h % 3];
    else if (n <= 7) b = [u + '-' + aa, uu + '-' + a, a + '-' + uu][h % 3];
    else b = (h & 1) === 0 ? uu + '-' + aa + '-' + a : u + '-' + u + '-' + a + '-' + a;
    return caseLike(w, b);
  });
}

const UWU_ENDS = [' uwu', ' owo', ' >w<', ' ^w^', ' :3'];
export function uwu(s) {
  let t = words(s, w => {
    let b = '';
    for (let i = 0; i < w.length; i++) {
      const c = w[i], next = i + 1 < w.length ? w[i + 1].toLowerCase() : '';
      switch (c) {
        case 'р': case 'л': b += 'в'; break;
        case 'Р': case 'Л': b += 'В'; break;
        case 'r': case 'l': b += 'w'; break;
        case 'R': case 'L': b += 'W'; break;
        case 'н': b += next === 'а' ? 'ня' : 'н'; break;
        case 'Н': b += next === 'а' ? 'Ня' : 'Н'; break;
        case 'n': b += next === 'a' ? 'ny' : 'n'; break;
        case 'N': b += next === 'a' ? 'Ny' : 'N'; break;
        default: b += c;
      }
      if ((c === 'н' || c === 'Н') && next === 'а') i++;
    }
    return b;
  });
  if (t.length >= 12 && !t.endsWith('%s') && LETTER_DIGIT.test(lastLetter(t))) t += UWU_ENDS[Math.abs(jhash(s)) % UWU_ENDS.length];
  return t;
}

export const backwards = s => words(s, w => caseLike(w, [...w.toLowerCase()].reverse().join('')));
export const caps = s => words(s, w => w.toUpperCase());

// ------------------------------------------------------------------ the site's own pirate (the game's is English only)
const PIRATE = {
  ru: { привет: 'ахой', здравствуй: 'ахой', друг: 'матрос', друга: 'матроса', друзья: 'матросы', деньги: 'дублоны', золото: 'дублоны',
    да: 'есть', мир: 'море', мира: 'моря', миры: 'моря', игрок: 'пират', игроки: 'пираты', игра: 'плавание', дом: 'корабль',
    скачать: 'захватить', найти: 'разыскать', сокровище: 'клад', сундук: 'сундук мертвеца', карта: 'карта сокровищ', ты: 'ты, салага' },
  en: { hello: 'ahoy', hi: 'ahoy', friend: 'matey', friends: 'hearties', money: 'doubloons', gold: 'doubloons', yes: 'aye', no: 'nay',
    you: 'ye', your: 'yer', my: 'me', is: 'be', are: 'be', world: 'sea', worlds: 'seas', player: 'pirate', players: 'pirates',
    the: 'th\'', download: 'plunder', find: 'hunt down', treasure: 'booty', chest: 'treasure chest', home: 'ship' },
  tr: { merhaba: 'ahoy', arkadaş: 'tayfa', dünya: 'deniz', oyuncu: 'korsan', altın: 'dublon', evet: 'aye', indir: 'yağmala' },
};
const PIRATE_ENDS = { ru: [' Арр!', ' Йо-хо-хо!', ' Тысяча чертей!', ' Свистать всех наверх!'], en: [' Arr!', ' Yo-ho-ho!', ' Shiver me timbers!', ' Avast!'],
  tr: [' Arrr!', ' Yo-ho-ho!'] };
export function pirate(s, lang = 'ru') {
  const map = PIRATE[lang] || PIRATE.en;
  let t = words(s, w => { const p = map[w.toLowerCase()]; return p ? caseLike(w, p) : w; });
  const ends = PIRATE_ENDS[lang] || PIRATE_ENDS.en;
  if (t.length >= 24 && LETTER_DIGIT.test(lastLetter(t))) t += ends[Math.abs(jhash(s)) % ends.length];
  return t;
}

// ------------------------------------------------------------------ runes: our own glyphs, one per letter
// Nine knots on a 5 x 7 pixel grid; each letter joins three or four pairs of them (picked from the letter's code), so the
// same letter is always the same rune. Drawn as pixels, like the enchanting table's writing, but not its alphabet.
const KNOTS = [[0, 0], [2, 0], [4, 0], [0, 3], [2, 3], [4, 3], [0, 6], [2, 6], [4, 6]];
const EDGES = [];
for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) {
  const [x1, y1] = KNOTS[a], [x2, y2] = KNOTS[b];
  if (Math.abs(x1 - x2) <= 2 && Math.abs(y1 - y2) <= 3) EDGES.push([a, b]);
}
const runeCache = new Map();
export function runePixels(ch) {
  const c = ch.toLowerCase();
  if (runeCache.has(c)) return runeCache.get(c);
  let seed = (c.codePointAt(0) * 2654435761) >>> 0;
  const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
  const px = new Set();
  const line = (a, b) => {
    let [x0, y0] = KNOTS[a]; const [x1, y1] = KNOTS[b];
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      px.add(x0 + ',' + y0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  // a stem first (left, middle or right), then strokes that touch what is already drawn
  const stem = [[0, 3, 6], [1, 4, 7], [2, 5, 8]][Math.floor(rnd() * 3)];
  const half = rnd() < 0.35;
  line(stem[0], stem[1]); if (!half) line(stem[1], stem[2]);
  const used = new Set(half ? stem.slice(0, 2) : stem);
  const strokes = 2 + Math.floor(rnd() * 2);
  for (let k = 0, tries = 0; k < strokes && tries < 40; tries++) {
    const [a, b] = EDGES[Math.floor(rnd() * EDGES.length)];
    if (!used.has(a) && !used.has(b)) continue;
    line(a, b); used.add(a); used.add(b); k++;
  }
  const out = [...px].map(p => p.split(',').map(Number));
  runeCache.set(c, out);
  return out;
}

// ------------------------------------------------------------------ the site-wide joke
export const SITE_JOKES = ['baboon', 'uwu', 'backwards', 'caps', 'pirate', 'upside'];
let current = null;
try { const v = JSON.parse(localStorage.getItem('cc.joke')); if (SITE_JOKES.includes(v)) current = v; } catch (e) { /* none */ }
export const siteJoke = () => current;
/** Turns a joke language on for the whole site (null: off). The page is reloaded so every word follows. */
export function setSiteJoke(name) {
  try { if (name) localStorage.setItem('cc.joke', JSON.stringify(name)); else localStorage.removeItem('cc.joke'); } catch (e) { /* private mode */ }
  current = SITE_JOKES.includes(name) ? name : null;
  location.reload();
}
/** A word of the interface through the visitor's joke language. */
export function jokeFx(s, lang) {
  if (!current || typeof s !== 'string' || !s) return s;
  switch (current) {
    case 'baboon': return baboon(s);
    case 'uwu': return uwu(s);
    case 'backwards': return backwards(s);
    case 'caps': return caps(s);
    case 'pirate': return pirate(s, lang);
    default: return s;  // upside down is a turn of the page (app.js), not of the words
  }
}
/** A text in a joke language of the converter (runes are drawn by the page). */
export function convert(kind, s, lang) {
  switch (kind) {
    case 'baboon': return baboon(s);
    case 'uwu': return uwu(s);
    case 'backwards': return backwards(s);
    case 'caps': return caps(s);
    case 'pirate': return pirate(s, lang);
    default: return s;
  }
}
