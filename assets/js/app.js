// The shell: splash, theme, language, navigation, search, the sky, and the router that loads each page.
import { $, $$, el, t, tPlain, L, lang, setLang, data, store, toast, achieve, isDark, reduced, rand } from './core.js';
import { siteJoke, setSiteJoke } from './joketext.js';
import { ACHIEVEMENTS } from './words.js';
import { startSky, skyMeteorShower } from './world.js';
import { initEggs } from './eggs.js';
import { startLife } from './life.js';

// ------------------------------------------------------------------ splash
const splash = $('#splash');
function endSplash() {
  try { sessionStorage.setItem('cc.splash', '1'); } catch (e) { /* fine */ }
  if (!splash || splash.dataset.done) return;
  splash.dataset.done = '1';
  setTimeout(() => splash.remove(), 800);
}
if (splash && !document.documentElement.classList.contains('no-splash')) {
  const skip = () => { splash.classList.add('skip'); endSplash(); };
  splash.addEventListener('click', skip);
  addEventListener('keydown', skip, { once: true });
  splash.addEventListener('animationend', e => { if (e.target === splash) endSplash(); });
  setTimeout(endSplash, 3600);
} else endSplash();

// ------------------------------------------------------------------ theme
const THEMES = ['auto', 'light', 'dark'];
function applyTheme(th) {
  document.documentElement.setAttribute('data-theme', th);
  try { localStorage.setItem('cc.theme', th); } catch (e) { /* fine */ }
  $('#theme-btn .theme-name').textContent = t('theme.' + th);
  if (isDark()) achieve('night');
  dispatchEvent(new Event('cc-theme'));
}
$('#theme-btn').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  // a smooth change: the page fades between the two palettes
  applyTheme(THEMES[(THEMES.indexOf(cur) + 1) % 3]);
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => dispatchEvent(new Event('cc-theme')));

// ------------------------------------------------------------------ navigation
const NAV = [
  { group: null, items: [['#/', 'nav.home', 'cannon']] },
  { group: 'nav.wiki', items: [['#/weapons', 'nav.weapons', 'meteor_hammer'], ['#/wiki', 'nav.items', 'bunker_chest'], ['#/wiki/block', 'nav.blocks', 'luminite_block'],
    ['#/mobs', 'nav.mobs', 'titan_golem_spawn_egg'], ['#/biomes', 'nav.biomes', 'biome_locator'], ['#/enchants', 'nav.enchants', 'star_bookshelf'],
    ['#/effects', 'nav.effects', 'emotion_blend'], ['#/commands', 'nav.commands', 'command_panel'], ['#/advancements', 'nav.advancements', 'star_core']] },
  { group: 'nav.about', items: [['#/guide', 'nav.guide', 'guide'], ['#/updates', 'nav.updates', 'holiday_tree']] },
  { group: 'nav.fun', items: [['#/titanchik', 'nav.titan', 'titanchik'], ['#/workshop', 'nav.workshop', 'figurine_titan'], ['#/ai', 'nav.ai', 'computer'], ['#/launcher', 'nav.launcher', 'floppy_disk'],
    ['#/world', 'nav.world', 'cannon'], ['#/play', 'nav.games', 'star_candy'], ['#/achievements', 'nav.achievements', 'titan_star']] },
  { group: null, items: [['#/authors', 'nav.authors', 'photo_camera'], ['#/download', 'nav.download', 'luminite_glove']] },
];
function renderNav() {
  const nav = $('#nav');
  nav.replaceChildren();
  for (const g of NAV) {
    if (g.group) nav.append(el('h6', t(g.group)));
    for (const [href, key, ico] of g.items) nav.append(el('a', { href }, el('img', { src: `img/icon/${ico}.png`, alt: '', onerror: e => (e.target.style.visibility = 'hidden') }), t(key)));
  }
  $$('[data-t]').forEach(n => (n.textContent = t(n.dataset.t)));
  $$('#lang-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang())));
  $('#theme-btn .theme-name').textContent = t('theme.' + document.documentElement.getAttribute('data-theme'));
  markNav();
}
function markNav() {
  const h = location.hash || '#/';
  let best = null;
  $$('#nav a').forEach(a => {
    a.removeAttribute('aria-current');
    const href = a.getAttribute('href');
    if (h === href || (href !== '#/' && h.startsWith(href) && (!best || href.length > best.getAttribute('href').length))) best = a;
  });
  if (best) best.setAttribute('aria-current', 'page');
  else if (h === '#/' || h === '') $('#nav a').setAttribute('aria-current', 'page');
}
$$('#lang-seg button').forEach(b => b.addEventListener('click', () => { setLang(b.dataset.lang); renderNav(); route(); jokeChip(); }));

const rail = $('#rail');
$('#menu-btn').addEventListener('click', () => {
  const open = !rail.classList.contains('open');
  rail.classList.toggle('open', open);
  $('#menu-btn').setAttribute('aria-expanded', String(open));
});
rail.addEventListener('click', e => { if (e.target.closest('a')) rail.classList.remove('open'); });

// ------------------------------------------------------------------ router
const ROUTES = [
  [/^$/, 'home', 'home'],
  [/^wiki(?:\/(\w+))?$/, 'wiki', 'catalog'], [/^weapons$/, 'wiki', 'weapons'], [/^item\/([\w]+)$/, 'wiki', 'item'],
  [/^compare\/(\w+)(?:\/(\w+))?$/, 'wiki', 'compare'], [/^random$/, 'wiki', 'random'],
  [/^mobs$/, 'wiki', 'mobs'], [/^mob\/(\w+)$/, 'wiki', 'mob'], [/^biomes$/, 'wiki', 'biomes'], [/^biome\/(\w+)$/, 'wiki', 'biome'],
  [/^ores$/, 'wiki', 'ores'], [/^enchants$/, 'wiki', 'enchants'], [/^effects$/, 'wiki', 'effects'], [/^commands$/, 'wiki', 'commands'],
  [/^advancements$/, 'wiki', 'advancements'],
  [/^guide(?:\/(\w+))?$/, 'guide', 'guide'], [/^updates$/, 'guide', 'updates'],
  [/^titanchik$/, 'titan', 'chat'], [/^titanchik\/how$/, 'titan', 'how'],
  [/^workshop(?:\/(\w+))?$/, 'workshop', 'workshop'],
  [/^ai(?:\/(\w+))?$/, 'ai', 'lab'],
  [/^launcher$/, 'launcher', 'launcher'],
  [/^world$/, 'cworld', 'world'],
  [/^play$/, 'play', 'hub'], [/^play\/(\w+)$/, 'play', 'game'],
  [/^authors$/, 'about', 'authors'], [/^download$/, 'about', 'download'], [/^achievements$/, 'about', 'achievements'],
  [/^jokes$/, 'home', 'home'],          // 24.12.2026: the joke update's page is gone, old links open the home page
  [/^anymod$/, 'anymod', 'anymod'], [/^bucket$/, 'bucket', 'bucket'], [/^loadstudio$/, 'loadstudio', 'loadstudio'], [/^loadstudio\/edit$/, 'loadstudio', 'edit'],
  [/^void$/, 'about', 'voidPage'], [/^cosmo$/, 'about', 'cosmo'], [/^radio$/, 'radio', 'radio'],
];
let cleanup = null, routeNo = 0;
export async function route() {
  const no = ++routeNo;
  const path = decodeURIComponent((location.hash || '#/').replace(/^#\/?/, '')).replace(/\/$/, '');
  const view = $('#view');
  if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.warn(e); } }
  cleanup = null;
  let found = null;
  for (const [re, mod, fn] of ROUTES) { const m = path.match(re); if (m) { found = { mod, fn, args: m.slice(1) }; break; } }
  if (!found) found = { mod: 'about', fn: 'notFound', args: [] };
  view.classList.remove('wide');
  try {
    const m = await import(`./pages/${found.mod}.js`);
    if (no !== routeNo) return;
    view.replaceChildren();
    view.classList.remove('view-enter'); void view.offsetWidth; view.classList.add('view-enter');
    const r = await m[found.fn](view, ...found.args);
    if (no !== routeNo) { if (typeof r === 'function') r(); return; }
    cleanup = r;
  } catch (e) {
    console.error(e);
    view.replaceChildren(el('h1', '⚠'), el('p', String(e.message || e)));
  }
  markNav();
  if (!location.hash.includes('#top')) scrollTo({ top: 0 });
  view.focus({ preventScroll: true });
}
addEventListener('hashchange', route);

// ------------------------------------------------------------------ search
let index = null;
async function buildIndex() {
  if (index) return index;
  const [it, world, guide] = await Promise.all([data('items'), data('world'), data('guide')]);
  const out = [];
  for (const v of Object.values(it.items)) out.push({ name: v.name, href: `#/item/${v.id}`, img: `img/icon/${v.id}.png`, kind: 'kind.' + v.kind });
  for (const v of Object.values(world.mobs)) if (v.name) out.push({ name: v.name, href: `#/mob/${v.id}`, img: v.egg ? `img/icon/${v.egg.slice(13)}.png` : null, kind: 'nav.mobs' });
  for (const v of Object.values(world.biomes)) out.push({ name: v.name, href: `#/biome/${v.id}`, img: 'img/icon/biome_locator.png', kind: 'nav.biomes' });
  for (const v of Object.values(world.enchants)) out.push({ name: v.name, href: `#/enchants#${v.id}`, img: 'img/icon/star_bookshelf.png', kind: 'nav.enchants' });
  for (const v of Object.values(world.effects)) out.push({ name: v.name, href: `#/effects#${v.id}`, img: v.icon ? `img/mob_effect/${v.id}.png` : null, kind: 'nav.effects' });
  for (const c of guide) out.push({ name: c.title, href: `#/guide/${c.id}`, img: c.icon.startsWith('cosmiccannon:') ? `img/icon/${c.icon.slice(13)}.png` : 'img/icon/guide.png', kind: 'nav.guide' });
  for (const g of NAV) for (const [href, key, ico] of g.items) out.push({ name: { ru: t(key), en: t(key), tr: t(key) }, page: key, href, img: `img/icon/${ico}.png`, kind: 'nav.home' });
  index = out;
  return out;
}
const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"'.,!?()]/g, '').trim();
function score(q, name) {
  const n = norm(name);
  if (!q) return 0;
  if (n === q) return 100;
  if (n.startsWith(q)) return 80 - n.length * 0.1;
  const i = n.indexOf(q);
  if (i >= 0) return (n[i - 1] === ' ' ? 60 : 40) - n.length * 0.1;
  // all words of the query somewhere
  const ws = q.split(/\s+/);
  if (ws.length > 1 && ws.every(w => n.includes(w))) return 30;
  return 0;
}
let sel = 0, results = [];
async function runSearch() {
  const q = norm($('#search-input').value);
  const idx = await buildIndex();
  results = [];
  if (q) {
    for (const x of idx) {
      const names = x.page ? [t(x.page)] : [L(x.name), x.name && x.name.en, x.name && x.name.ru];
      const s = Math.max(...names.map(n => score(q, n)));
      if (s > 0) results.push([s, x]);
    }
    results.sort((a, b) => b[0] - a[0]);
    results = results.slice(0, 40).map(r => r[1]);
  }
  sel = 0;
  const ul = $('#search-results');
  ul.replaceChildren(...results.map((r, i) => el('li', { role: 'option', 'aria-selected': String(i === 0) },
    el('a', { href: r.href }, r.img ? el('img', { src: r.img, alt: '', loading: 'lazy' }) : el('span', { style: { width: '32px' } }), r.page ? t(r.page) : L(r.name), el('small', t(r.kind))))));
  if (q && !results.length) ul.append(el('li.search-empty', t('search.none')));
  dispatchEvent(new CustomEvent('cc-search', { detail: { q, n: results.length } }));
}
function openSearch() {
  const s = $('#search');
  s.hidden = false;
  const i = $('#search-input');
  i.placeholder = t('search.ph');
  i.value = '';
  $('#search-results').replaceChildren();
  i.focus();
  buildIndex();
}
function closeSearch() { $('#search').hidden = true; }
$('#search-btn').addEventListener('click', openSearch);
$('#search-btn-top').addEventListener('click', openSearch);
$('#search').addEventListener('click', e => { if (e.target.id === 'search' || e.target.closest('a')) closeSearch(); });
$('#search-input').addEventListener('input', runSearch);
$('#search-input').addEventListener('keydown', e => {
  const lis = $$('#search-results li[role=option]');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + lis.length) % Math.max(1, lis.length);
    lis.forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
    lis[sel] && lis[sel].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && results[sel]) { location.hash = results[sel].href; closeSearch(); }
  else if (e.key === 'Escape') closeSearch();
});
addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); openSearch(); }
  if (e.key === 'Escape' && !$('#search').hidden) closeSearch();
});

// ------------------------------------------------------------------ start
// 3.1.0: a joke language for the whole site (joketext.js); "upside down" turns the page, the button to stop stays upright
function jokeChip() {
  $$('.jk-chip').forEach(n => n.remove());
  const j = siteJoke();
  document.documentElement.classList.toggle('jk-upside', j === 'upside');
  if (!j) return;
  document.body.append(el('button.jk-chip', { type: 'button', onclick: () => setSiteJoke(null) },
    el('img', { src: 'img/icon/capybara_spawn_egg.png', alt: '' }), tPlain('joke.chip').replace('{name}', tPlain('joke.' + j))));
}
jokeChip();
renderNav();
route();
startSky($('#sky'));
initEggs({ meteorShower: skyMeteorShower, route });
startLife();
achieve('first');
if (isDark()) achieve('night');

// 17.12.2026: Zondik the companion (a switch at the foot of the menu; he comes back on the next visit), and the welcome
// show (offered on the first visit; again from the same place)
{
  const foot = document.querySelector('.rail-foot');
  if (foot) {
    const L3 = (ru, en, tr) => ({ ru, en, tr })[lang()] || en;
    const zb = el('button.btn.small.ghost.zond-toggle', { type: 'button' });
    const sb = el('button.btn.small.ghost.zond-toggle', { type: 'button' }, L3('Шоу приветствия', 'Welcome show', 'Karşılama şovu'));
    const label = () => { zb.textContent = store.get('zond.on', false) ? L3('Зондик: выключить', 'Zondik: off', 'Zondik: kapat') : L3('Зондик: включить', 'Zondik: on', 'Zondik: aç'); };
    label();
    zb.addEventListener('click', () => import('./zond.js').then(m => { m.toggleZond(); label(); }));
    sb.addEventListener('click', () => import('./show.js').then(m => m.startShow()));
    foot.append(zb, sb);
  }
  import('./zond.js').then(m => m.zondAtStart()).catch(() => {});
  setTimeout(() => import('./show.js').then(m => m.offerShow()).catch(() => {}), 2500);
}
