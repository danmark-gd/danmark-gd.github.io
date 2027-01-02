// Titanchik's search through his book of facts: the same steps as the mod (tools/titan/retrieve.py = TitanBook.java),
// run here on the same kb.json. The word lists come with the book, so every version searches as it did in the game.

const fold = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/ß/g, 'ss').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u');
const WORD = /[\p{L}\p{N}]+/gu;
export const words = s => fold(s).match(WORD) || [];
const cyr = c => c >= 'а' && c <= 'я';

export class Book {
  constructor(kb) {
    const w = kb.words;
    this.w = w;
    this.ruEnd = w.ru_end; this.latEnd = w.lat_end; this.exc = w.exc || {}; this.excEn = w.exc_en || {};
    this.stop = new Set(w.stop); this.chat = new Set(w.chat); this.ask = new Set(w.ask); this.deHints = new Set(w.de_hints || []);
    this.de = new Map((w.de || []).map(([k, v]) => [k, v]));
    this.deByLen = [...this.de.keys()].sort((a, b) => b.length - a.length);
    this.deStem = new Map();
    for (const [k, v] of this.de) { const s = this.stripEnd(k); if (!this.deStem.has(s)) this.deStem.set(s, v); }
    this.where = w.where || {}; this.craft = w.craft || {}; this.command = w.command || {};
    this.k1 = w.k1; this.b = w.b; this.weak = w.weak; this.budget = w.budget; this.top = w.top;
    this.intents = w.intents || [];
    this.shelves = {};
    this.nameOf = new Map();
    for (const lang of ['ru', 'en']) {
      const facts = kb.facts.filter(f => f.lang === lang);
      const docs = facts.map(f => this.stems(f.text, lang));
      const post = new Map();
      docs.forEach((d, i) => { for (const st of d) { let m = post.get(st); if (!m) post.set(st, (m = new Map())); m.set(i, (m.get(i) || 0) + 1); } });
      const avg = docs.reduce((a, d) => a + d.length, 0) / docs.length;
      const names = [];
      for (const [ident, nm] of Object.entries(kb.names)) {
        if (!(lang in nm) || ident.split(':')[1].includes('.')) continue;
        const st = this.stems(nm[lang], lang);
        if (st.length) { names.push([st, ident]); this.nameOf.set(lang + '|' + ident, st); }
      }
      names.sort((a, b) => b[0].length - a[0].length || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
      this.shelves[lang] = { facts, len: docs.map(d => d.length), post, vocab: [...post.keys()].sort(), avg, names };
    }
  }

  stem(w) {
    if (!w || /^\d+$/.test(w)) return w;
    if (cyr(w[0])) {
      w = this.exc[w] ?? w;
      if (w.length >= 5 && w.endsWith('ень')) w = w.slice(0, -3) + 'н';
      for (const e of this.ruEnd) if (w.endsWith(e) && w.length - e.length >= 3) { w = w.slice(0, -e.length); break; }
      return w.slice(0, 5);
    }
    w = this.excEn[w] ?? w;
    for (const e of this.latEnd) if (w.endsWith(e) && w.length - e.length >= 3) { w = w.slice(0, -e.length); break; }
    return w.slice(0, 7);
  }
  stripEnd(w) { for (const e of this.latEnd || []) if (w.endsWith(e) && w.length - e.length >= 3) return w.slice(0, -e.length); return w; }

  language(text) {
    const t = fold(text);
    let c = 0, l = 0;
    for (const ch of t) { if (cyr(ch)) c++; else if (ch >= 'a' && ch <= 'z') l++; }
    if (c > l || words(text).filter(w => cyr(w[0])).length >= 2) return 'ru';
    if (/[äöüß]/.test(String(text).toLowerCase())) return 'de';
    const ws = words(text);
    const hits = ws.filter(x => this.deHints.has(x)).length;
    if (hits >= 2 || (hits === 1 && ws.length <= 3)) return 'de';
    return 'en';
  }

  german(w) {
    if (this.de.has(w)) return this.de.get(w).split(' ');
    const s = this.stripEnd(w);
    if (this.deStem.has(s)) return this.deStem.get(s).split(' ');
    const out = [];
    let rest = w;
    for (const k of this.deByLen) if (k.length >= 4 && rest.includes(k)) { out.push(...this.de.get(k).split(' ')); rest = rest.split(k).join(' '); }
    if (out.length) { for (const r of rest.trim().split(/\s+/)) if (r.length >= 3 && this.de.has(r)) out.push(...this.de.get(r).split(' ')); return out; }
    return null;
  }

  separable(ws) { return ws.includes('ab') ? ws.filter(w => w !== 'ab').map(w => (w.startsWith('bau') ? 'abbauen' : w)) : ws; }

  stems(text, lang, keep = false) {
    const out = [];
    let ws = words(text);
    if (lang === 'de') ws = this.separable(ws);
    for (const w of ws) {
      if (lang === 'de') {
        const en = this.german(w);
        if (en) { for (const x of en) if (keep || (!this.ask.has(x) && !this.stop.has(x))) out.push(this.stem(x)); continue; }
      }
      if (this.stop.has(w) && !keep) continue;
      if ((this.chat.has(w) || this.ask.has(w)) && !keep) continue;
      out.push(this.stem(w));
    }
    return out;
  }

  static same(q, v) {
    if (q === v) return true;
    if (q && cyr(q[0]) && q.length >= 3 && v.length >= 3) return v.startsWith(q) || (q.startsWith(v) && v.length >= 4);
    return false;
  }

  /** 2.15.1: the advice fact a big request gets first (retrieve.py intent()). */
  intent(question) {
    const ws = [...words(question), ...(question.match(/[0-9]+(?:\.[0-9]+)+/g) || []).map(v => 'v' + v)];      // 1.1.0: "v1.1.0" beside 1, 1 and 0
    for (const [subject, groups] of this.intents) {
      let ok = true;
      for (const g of groups) {
        const neg = g[0] === '!';
        const alts = neg ? g.slice(1) : g;
        const found = ws.some(w => alts.some(a => (a.startsWith('=') ? w === a.slice(1) : w.startsWith(a))));
        if (found === neg) { ok = false; break; }
      }
      if (ok) return subject;
    }
    return '';
  }

  find(question, qlang, extra = '') {
    qlang = qlang || this.language(question);
    const flang = qlang === 'ru' ? 'ru' : 'en';
    const S = this.shelves[flang];
    const text = question + ' ' + extra;
    const q = this.stems(text, qlang);
    this.lastNamed = [];
    this.lastRel = new Map();
    this.trace = { lang: qlang, stems: q, named: [], intent: '' };
    if (!q.length) return [];
    const n = S.facts.length;
    const qset = [...new Set(q)].sort();
    const named = [];
    let left = [...qset];
    for (const [st, ident] of S.names) {
      const used = [];
      let ok = true;
      for (const x of st) {
        const m = left.find(y => Book.same(y, x) && !used.includes(y));
        if (m === undefined) { ok = false; break; }
        used.push(m);
      }
      if (ok) { named.push(ident); left = left.filter(y => !used.includes(y)); }
    }
    const hit = new Set();
    for (const id of named) { hit.add(id); hit.add('biome:' + id.split(':')[1]); }
    let raw = words(text);
    if (qlang === 'de') raw = this.separable(raw).flatMap(w => this.german(w) || [w]);
    const starts = list => raw.some(w => (list || []).some(p => w.startsWith(p)));
    const isWhere = starts(this.where[qlang]), isCraft = starts(this.craft[qlang]), isCommand = starts(this.command[qlang]);
    const score = new Map();
    const advice = this.intents.length ? this.intent(question) : '';
    if (advice) S.facts.forEach((f, i) => { if (f.subject === advice) score.set(i, 0); });
    for (const x of qset) {
      const tf = new Map();
      for (const v of S.vocab) if (Book.same(x, v)) for (const [i, c] of S.post.get(v)) tf.set(i, (tf.get(i) || 0) + c);
      if (!tf.size) continue;
      const idf = Math.log(1 + (n - tf.size + 0.5) / (tf.size + 0.5));
      for (const [i, c] of tf) score.set(i, (score.get(i) || 0) + idf * c * (this.k1 + 1) / (c + this.k1 * (1 - this.b + this.b * S.len[i] / S.avg)));
    }
    const scored = [];
    for (let [i, sc] of score) {
      const f = S.facts[i];
      let rel = null;
      if (advice && f.subject === advice) sc = sc * 1.5 + 8;
      else if (hit.has(f.subject)) {
        sc = sc * 1.5 + 5;
        rel = new Set(named.filter(x => f.subject === x || f.subject === 'biome:' + x.split(':')[1]));
      } else if (f.kind === 'ore') {
        const own = this.nameOf.get(flang + '|' + f.subject);
        if (own) rel = new Set(named.filter(x => (this.nameOf.get(flang + '|' + x) || ['-']).every(s => own.some(o => Book.same(s, o)))));
        if (rel && rel.size && isWhere) sc += 4 + (f.subject.endsWith('_ore') || f.subject.endsWith('_deposit') ? 2 : 0);
      }
      if (rel && rel.size) this.lastRel.set(i, rel);
      if (isWhere && ['ore', 'biome_ores', 'biome', 'vanilla'].includes(f.kind)) sc *= 1.6;
      if (isCraft && f.kind === 'recipe') sc *= 1.6;
      if (isCommand && f.kind === 'command') sc *= 1.6;
      if (!isCraft && f.kind === 'recipe') sc *= 0.7;
      scored.push([sc, i]);
    }
    scored.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    this.lastNamed = named;
    this.trace.named = named; this.trace.intent = advice;
    return scored.map(([s, i]) => ({ score: s, index: i, fact: S.facts[i] }));
  }

  /** The facts the model gets (pick() of retrieve.py): [{text, score}]. */
  pick(question, qlang, extra = '') {
    const found = this.find(question, qlang, extra);
    if (!found.length || found[0].score < this.weak) return [];
    const top = found[0].score;
    const order = [found[0]];
    for (const x of this.lastNamed) {
      for (const f of found) {
        const rel = this.lastRel.get(f.index);
        if (rel && rel.has(x) && f.score >= this.weak * 0.5) { if (!order.includes(f)) order.push(f); break; }
      }
    }
    for (const f of found.slice(1, 8)) { if (f.score < top * 0.5) break; if (!order.includes(f)) order.push(f); }
    const out = [];
    let used = 0;
    for (const f of order) {
      let t = f.fact.text;
      if (!out.length && t.length > 500) { t = t.slice(0, 497); const cut = t.lastIndexOf(' '); if (cut > 0) t = t.slice(0, cut); t += '…'; }
      if (out.length && used + t.length > this.budget) continue;
      out.push({ text: t, score: f.score, kind: f.fact.kind, subject: f.fact.subject });
      used += t.length;
      if (out.length === this.top) break;
    }
    return out.sort((a, b) => b.score - a.score);
  }
}
