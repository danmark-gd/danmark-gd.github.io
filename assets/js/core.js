// Shared helpers: DOM building, words in three languages, the site's data, what the visitor keeps in this browser.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** el('div.class#id', {attrs}, children...) */
export function el(tag, attrs, ...kids) {
  const m = tag.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
  const node = document.createElement(m[1] || 'div');
  (m[2].match(/[.#][\w-]+/g) || []).forEach(p => p[0] === '.' ? node.classList.add(p.slice(1)) : (node.id = p.slice(1)));
  if (attrs != null && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) node.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return node;
}

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ------------------------------------------------------------------ storage (may be blocked: then everything still works)
const mem = {};
export const store = {
  get(k, d) { try { const v = localStorage.getItem('cc.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('cc.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};

// ------------------------------------------------------------------ language
export const LANGS = ['ru', 'en', 'tr'];
export function lang() { return document.documentElement.getAttribute('lang') || 'ru'; }
export function setLang(l) {
  document.documentElement.setAttribute('lang', l);
  try { localStorage.setItem('cc.lang', l); } catch (e) { /* fine */ }
}
/** A {ru, en, tr} object in the visitor's language (English, then Russian, when missing). */
export function L(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  const l = lang();
  return jokeFx(obj[l] ?? obj.en ?? obj.ru ?? Object.values(obj)[0] ?? '', l);
}

import { WORDS } from './words.js';
import { jokeFx } from './joketext.js';
/** A word of the interface; {name} places are filled from vars. In a joke language (3.1.0) it is passed through it. */
export function t(key, vars) {
  const w = WORDS[key];
  let s = w ? (w[lang()] ?? w.en ?? w.ru) : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  return w ? jokeFx(s, lang()) : s;
}
/** The same word without the joke language (the button that turns it off must stay readable). */
export function tPlain(key) {
  const w = WORDS[key];
  return w ? (w[lang()] ?? w.en ?? w.ru) : key;
}
export function plural(n, forms) {
  // forms: {ru: [one, few, many], en: [one, many], tr: [one]}
  const l = lang();
  const f = forms[l] || forms.en;
  if (l === 'ru') {
    const a = n % 10, b = n % 100;
    return f[a === 1 && b !== 11 ? 0 : a >= 2 && a <= 4 && (b < 10 || b >= 20) ? 1 : 2];
  }
  if (l === 'tr') return f[0];
  return f[n === 1 ? 0 : 1];
}

// ------------------------------------------------------------------ data
const cache = {};
export function data(name) {
  if (!cache[name]) cache[name] = fetch(`data/${name}.json`).then(r => { if (!r.ok) throw new Error(name + ': ' + r.status); return r.json(); });
  return cache[name];
}
export async function items() { return (await data('items')).items; }

export function icon(id) {
  // 'cosmiccannon:x' -> its picture; a thing of the game -> the small picture drawn for it
  if (!id) return '';
  if (id.startsWith('cosmiccannon:')) return `img/icon/${id.slice(13)}.png`;
  return null;
}

/** The slot picture and name of any id in a recipe: a mod thing, a game thing or a tag. */
export async function thing(id) {
  const d = await data('items');
  if (!id) return null;
  if (id.startsWith('cosmiccannon:')) {
    const it = d.items[id];
    return it ? { id, name: L(it.name), img: `img/icon/${it.id}.png`, link: `#/item/${it.id}` } : { id, name: id, img: null };
  }
  const v = d.vanilla[id];
  return v ? { id, name: L(v.name), img: `img/vanilla/${v.img}.png`, link: null, game: true } : { id, name: id, img: null, game: true };
}

export function slot(info, { size = '', n = 1 } = {}) {
  const img = info && info.img ? el('img', { src: info.img, alt: '', loading: 'lazy' }) : null;
  const attrs = { title: info ? info.name : '' };
  const s = info && info.link ? el('a.slot' + (size ? '.' + size : ''), { href: info.link, ...attrs }, img) : el('div.slot' + (size ? '.' + size : '') + (info ? '' : '.empty'), attrs, img);
  if (n > 1) s.append(el('span.n', n));
  return s;
}

// ------------------------------------------------------------------ small things
export function toast(title, text, img, kind = '') {
  // 16.12.2026: as the game shows an advancement: a dark plate, the title in yellow (purple for a secret one), the icon in a slot
  const box = el('div.toast' + (kind ? '.mc.' + kind : ''), img ? el('span.toast-slot', el('img', { src: img, alt: '' })) : null,
    el('div', el('b', title), text ? el('span.small', text) : null));
  $('#toasts').append(box);
  if (kind) import('./audio.js').then(a => a.sfx(kind === 'secret' ? 'secret' : 'achievement')).catch(() => {});
  setTimeout(() => { box.classList.add('out'); setTimeout(() => box.remove(), 320); }, kind ? 5200 : 4200);
}

export function copyText(text, btn) {
  const done = () => { if (btn) { const o = btn.textContent; btn.textContent = t('copied'); setTimeout(() => (btn.textContent = o), 1400); } };
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done); else done();
}

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function isDark() {
  const th = document.documentElement.getAttribute('data-theme');
  return th === 'dark' || (th === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
}
export function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Minecraft text colours (§5 ...) to safe HTML. */
export function mc(text) {
  let out = '', open = 0;
  const parts = String(text || '').split(/(§.)/);
  for (const p of parts) {
    if (/^§.$/.test(p)) {
      const c = p[1].toLowerCase();
      if (c === 'r') { out += '</span>'.repeat(open); open = 0; }
      else if ('0123456789abcdefl'.includes(c)) { out += `<span class="mc-${c}">`; open++; }
    } else out += esc(p);
  }
  return out + '</span>'.repeat(open);
}

// ------------------------------------------------------------------ the visitor's progress: favourites, recent, achievements
export const favs = {
  all: () => store.get('favs', []),
  has: id => store.get('favs', []).includes(id),
  toggle(id) { const f = store.get('favs', []); const i = f.indexOf(id); i >= 0 ? f.splice(i, 1) : f.unshift(id); store.set('favs', f); return i < 0; },
};
export function remember(id) {
  const r = store.get('recent', []).filter(x => x !== id);
  r.unshift(id);
  store.set('recent', r.slice(0, 24));
  const seen = store.get('seen', {});
  if (!seen[id]) { seen[id] = 1; store.set('seen', seen); }
  return Object.keys(seen).length;
}

import { ACHIEVEMENTS } from './words.js';
const listeners = new Set();
/** Called with the id of each new achievement (the sounds, the counters of the meta ones). */
export function onAchieve(f) { listeners.add(f); return () => listeners.delete(f); }
export function got(id) { return !!store.get('ach', {})[id]; }
export function counted(key) { return store.get('count', {})[key] || 0; }
export function achieve(id) {
  const got = store.get('ach', {});
  if (got[id]) return false;
  got[id] = Date.now();
  store.set('ach', got);
  const a = ACHIEVEMENTS.find(x => x.id === id);
  if (a) toast(t(a.hidden ? 'ach.secret' : 'ach.got'), L(a.name), a.icon, a.hidden ? 'secret' : 'ach');
  listeners.forEach(f => { try { f(id); } catch (e) { console.warn(e); } });
  // the last one: every other achievement (it does not count itself, so it can always be earned)
  if (id !== 'all' && ACHIEVEMENTS.every(x => x.id === 'all' || got[x.id])) setTimeout(() => achieve('all'), 1500);
  return true;
}
export function count(id, n = 1) {
  const c = store.get('count', {});
  c[id] = (c[id] || 0) + n;
  store.set('count', c);
  return c[id];
}
