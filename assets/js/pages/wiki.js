// The wiki: catalog, items, weapons, creatures, biomes, ores, enchantments, effects, commands, advancements.
import { $, $$, el, t, L, lang, data, thing, slot, favs, remember, achieve, store, copyText, mc, plural } from '../core.js';

const KINDS = ['weapon', 'tool', 'armor', 'food', 'material', 'block', 'egg'];
const major = v => (v ? v.split('.').slice(0, 2).join('.') : '');
// The releases begin again at 1.0.0 after the betas, so a number alone does not say what is newer; the history's order does.
async function newness() {
  const rel = (await data('history')).releases;
  return v => (v ? Math.max(rel.lastIndexOf(v), ...(v.split('.').length < 3 ? rel.map((r, i) => (major(r) === v ? i : -1)) : [-1])) : -1);
}

function since(v) { return v ? el('span.badge.moon', t('since', { v })) : null; }
function itemTile(it) {
  return el('a.item', { href: `#/item/${it.id}` }, favs.has(it.id) ? el('i.fav') : null,
    el('div.slot', el('img', { src: `img/icon/${it.id}.png`, alt: '', loading: 'lazy' })), el('span', L(it.name)));
}
function header(view, title, lead) {
  view.append(el('h1', title));
  if (lead) view.append(el('p.lead', lead));
}

// ------------------------------------------------------------------ catalog
export async function catalog(view, kind) {
  const d = await data('items');
  const all = Object.values(d.items);
  header(view, kind === 'block' ? t('nav.blocks') : t('wiki.title'), t('wiki.lead'));
  const state = { kind: KINDS.includes(kind) ? kind : 'all', ver: 'all', q: '', list: store.get('wiki.list', false) };
  const counts = {};
  for (const it of all) counts[it.kind] = (counts[it.kind] || 0) + 1;
  const chips = el('div.chips', { role: 'group' });
  const mk = (k, label, n) => el('button.chip', { 'aria-pressed': String(state.kind === k), onclick: () => { state.kind = k; draw(); } }, label, el('small', n));
  const age = await newness();
  const vers = [...new Set(all.map(it => major(it.since)).filter(Boolean))].sort((a, b) => age(b) - age(a));
  const sel = el('select', { 'aria-label': t('filter.version'), onchange: e => { state.ver = e.target.value; draw(); } },
    el('option', { value: 'all' }, t('filter.version') + ': ' + t('all').toLowerCase()), vers.map(v => el('option', { value: v }, v)));
  const q = el('input', { type: 'search', placeholder: t('filter.find'), 'aria-label': t('filter.find'), oninput: e => { state.q = e.target.value.toLowerCase(); draw(); } });
  const viewBtn = el('button.btn.ghost.small', { onclick: () => { state.list = !state.list; store.set('wiki.list', state.list); draw(); } });
  const rnd = el('a.btn.ghost.small', { href: '#/random' }, el('img', { src: 'img/icon/star_candy.png', alt: '' }), t('random'));
  view.append(chips, el('div.row', q, sel, viewBtn, rnd));
  const favBox = el('div'), grid = el('div.items'), info = el('p.muted.small');
  // a hidden thing at the very bottom of the catalog: a tiny seed, only for those who scroll all the way down
  const seed = el('button', { type: 'button', 'aria-label': '·', title: '', style: { display: 'block', margin: '64px auto 0', border: 0, background: 'none', padding: '6px', cursor: 'pointer', opacity: 0.35 },
    onclick: () => import('../eggs.js').then(m => { if (m.found('x_bottom', 'sd8')) import('../core.js').then(c => c.toast(({ ru: 'Семечко', en: 'A seed', tr: 'Bir tohum' })[c.lang()] || 'A seed', ({ ru: 'Космо когда-то тоже была семечком.', en: 'Cosmo was once a seed too.', tr: 'Cosmo da bir zamanlar tohumdu.' })[c.lang()] || '', 'img/icon/radiant_sapling.png')); }) },
    el('img', { src: 'img/icon/radiant_sapling.png', alt: '', style: { width: '12px', height: '12px', imageRendering: 'pixelated' } }));
  view.append(favBox, info, grid, seed);
  // favourites and recent things on top
  const f = favs.all(), r = store.get('recent', []).filter(x => d.items['cosmiccannon:' + x]);
  if (f.length) favBox.append(el('h3', t('favs')), el('div.items', f.map(x => d.items['cosmiccannon:' + x]).filter(Boolean).map(itemTile)));
  if (r.length) favBox.append(el('h3', t('recent')), el('div.items', r.slice(0, 12).map(x => d.items['cosmiccannon:' + x]).map(itemTile)));
  function draw() {
    chips.replaceChildren(mk('all', t('all'), all.length), ...KINDS.map(k => mk(k, t('kind.' + k), counts[k] || 0)));
    viewBtn.textContent = state.list ? t('view.grid') : t('view.list');
    const shown = all.filter(it => (state.kind === 'all' || it.kind === state.kind) && (state.ver === 'all' || major(it.since) === state.ver)
      && (!state.q || Object.values(it.name).some(n => n.toLowerCase().includes(state.q))));
    shown.sort((a, b) => L(a.name).localeCompare(L(b.name), lang()));
    grid.className = 'items' + (state.list ? ' list' : '');
    grid.replaceChildren(...shown.map(it => {
      const tile = itemTile(it);
      if (state.list && it.tip) tile.append(el('span.muted', { style: { marginLeft: 'auto', maxWidth: '60%' } }, L(it.tip).split('\n')[0].slice(0, 140)));
      return tile;
    }));
    info.textContent = `${shown.length} / ${all.length}`;
  }
  draw();
}

export async function random() {
  const d = await data('items');
  const ids = Object.values(d.items).map(x => x.id);
  location.replace('#/item/' + ids[Math.floor(Math.random() * ids.length)]);
}

// ------------------------------------------------------------------ weapons
export async function weapons(view) {
  const d = await data('items');
  header(view, t('nav.weapons'), {
    ru: 'Всё оружие Cosmic Cannon: мечи, молоты, бластеры, луки, гранаты и метательные штуки — с тем, что о них говорит сама игра.',
    en: 'Every weapon of Cosmic Cannon: swords, hammers, blasters, bows, grenades and throwables, with what the game itself says about them.',
    tr: 'Cosmic Cannon\'un tüm silahları: kılıçlar, çekiçler, blasterlar, yaylar, bombalar ve fırlatılanlar; oyunun kendi açıklamalarıyla.' }[lang()]);
  const list = Object.values(d.items).filter(it => it.kind === 'weapon');
  const age = await newness();
  list.sort((a, b) => age(b.since) - age(a.since) || L(a.name).localeCompare(L(b.name)));
  const box = el('div', { style: { display: 'grid', gap: '6px' } });
  for (const it of list) {
    box.append(el('a', { href: `#/item/${it.id}`, style: { display: 'grid', gridTemplateColumns: '64px 1fr', gap: '14px', alignItems: 'center',
      padding: '10px 6px', borderBottom: '1px solid var(--line)', textDecoration: 'none', color: 'var(--ink)' } },
    el('div.slot', el('img', { src: `img/icon/${it.id}.png`, alt: '', loading: 'lazy' })),
    el('div', el('b', { style: { fontFamily: 'var(--f-display)', fontSize: '16px' } }, L(it.name)), ' ', since(it.since),
      it.tip ? el('div.muted.small', { style: { whiteSpace: 'pre-line', marginTop: '4px' } }, L(it.tip)) : null)));
  }
  view.append(el('p.muted.small', `${list.length}`), box);
}

// ------------------------------------------------------------------ one item
async function recipesFor(id) {
  const rs = await data('recipes');
  const made = rs.filter(r => r.out === id);
  const uses = rs.filter(r => (r.list || []).includes(id) || (r.grid || []).some(row => row.includes(id)));
  return { made, uses };
}

async function craftBox(r) {
  const box = el('div.craft');
  if (r.grid) {
    const g = el('div.grid');
    const rows = r.grid.length, cols = Math.max(...r.grid.map(x => x.length));
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      const id = y < rows && x < cols ? r.grid[y][x] : null;
      g.append(id ? slot(await thing(id)) : slot(null));
    }
    box.append(g);
  } else {
    const line = el('div.line');
    for (const id of r.list || []) line.append(slot(await thing(id)));
    box.append(line);
  }
  box.append(el('div.arrow', { title: t('rt.' + r.type) }));
  box.append(r.out ? slot(await thing(r.out), { n: r.n }) : slot(null));
  box.append(el('span.kind', t('rt.' + r.type) !== 'rt.' + r.type ? t('rt.' + r.type) : t('rt.special')));
  return box;
}

let kb = null;
async function titanFacts(name, ident) {
  kb = kb || await fetch('data/kb/kb_2.0.json').then(r => r.json());
  const fl = lang() === 'ru' ? 'ru' : 'en';
  return kb.facts.filter(f => f.lang === fl && (f.subject === ident || f.text.startsWith(name + ':') || f.text.startsWith('«' + name + '»'))).slice(0, 6);
}

export async function item(view, id) {
  const d = await data('items');
  const ident = 'cosmiccannon:' + id;
  const it = d.items[ident];
  if (!it) return aprilOr(view, 'items', 'cosmiccannon:' + id);
  const n = remember(id);
  if (n >= 30) achieve('explorer');
  const names = LANGS_OTHER().map(l => it.name[l]).filter(Boolean);
  const favBtn = el('button.btn.ghost.small', { onclick: () => { const on = favs.toggle(id); favBtn.textContent = on ? '★ ' + t('unfav') : '☆ ' + t('fav'); if (favs.all().length >= 5) achieve('collector'); } },
    favs.has(id) ? '★ ' + t('unfav') : '☆ ' + t('fav'));
  const share = el('button.btn.ghost.small', { onclick: e => copyText(location.href, e.target) }, t('share'));
  view.append(el('div.crumbs', el('a', { href: '#/wiki' }, t('nav.wiki')), '›', el('a', { href: `#/wiki/${it.kind}` }, t('kind.' + it.kind))),
    el('div.hero-item', el('div.slot.big', el('img', { src: `img/icon/${id}.png`, alt: '' })),
      el('div', el('h1', L(it.name)), el('div.meta', el('span.badge.lum', t('kind.' + it.kind)), since(it.since), el('span', names.join(' · ')),
        el('span.code', ident)), el('div.row', favBtn, share, el('a.btn.ghost.small', { href: `#/compare/${id}` }, t('item.compare'))))));
  if (it.tip) view.append(el('div.tip', L(it.tip)));
  const { made, uses } = await recipesFor(ident);
  view.append(el('h2', t('item.recipes')));
  if (made.length) { const box = el('div.recipes'); for (const r of made.slice(0, 12)) box.append(await craftBox(r)); view.append(box); }
  else view.append(el('p.muted', t('item.norecipe')));
  const world = await data('world');
  const droppers = Object.values(world.mobs).filter(m => m.drops.includes(ident));
  if (droppers.length) view.append(el('h2', t('item.drops')), el('div.items', droppers.map(m => el('a.item', { href: `#/mob/${m.id}` },
    el('div.slot', m.egg ? el('img', { src: `img/icon/${m.egg.slice(13)}.png`, alt: '' }) : null), el('span', L(m.name))))));
  if (uses.length) {
    const outs = [...new Set(uses.map(r => r.out).filter(Boolean))];
    const tiles = [];
    for (const o of outs.slice(0, 60)) { const th = await thing(o); tiles.push(el('a.item', { href: th.link || '#' }, slot(th), el('span', th.name))); }
    view.append(el('h2', t('item.uses')), el('div.items', tiles));
  }
  const guide = await data('guide');
  const nm = (it.name[lang()] || it.name.en || '').toLowerCase();
  const chapters = guide.filter(c => nm && L(c.text).toLowerCase().includes(nm)).slice(0, 8);
  if (chapters.length) view.append(el('h2', t('item.guide')), el('div.row', chapters.map(c => el('a.btn.ghost.small', { href: `#/guide/${c.id}` }, L(c.title)))));
  try {
    const facts = await titanFacts(L({ ru: it.name.ru, en: it.name.en, tr: it.name.en }), ident);
    if (facts.length) view.append(el('h2', t('item.facts')), el('div.panel', facts.map(f => el('p.small', f.text))),
      el('p', el('a', { href: '#/titanchik' }, t('home.talk'))));
  } catch (e) { /* the book is optional here */ }
}
const LANGS_OTHER = () => ['ru', 'en', 'tr'].filter(l => l !== lang());

// ------------------------------------------------------------------ compare two
export async function compare(view, a, b) {
  const d = await data('items');
  const A = d.items['cosmiccannon:' + a], B = b ? d.items['cosmiccannon:' + b] : null;
  if (!A) return notFound(view);
  header(view, t('compare.title'));
  const col = async it => {
    if (!it) return el('div.panel', el('p', t('compare.pick')), picker());
    const { made } = await recipesFor('cosmiccannon:' + it.id);
    const box = el('div.panel', el('div.row', el('div.slot.big', el('img', { src: `img/icon/${it.id}.png`, alt: '' })),
      el('div', el('h2', { style: { marginTop: 0 } }, L(it.name)), el('div.meta', el('span.badge.lum', t('kind.' + it.kind)), since(it.since)))));
    if (it.tip) box.append(el('div.tip', L(it.tip)));
    if (made[0]) box.append(el('h3', t('item.recipes')), await craftBox(made[0]));
    return box;
  };
  function picker() {
    const inp = el('input', { type: 'search', placeholder: t('filter.find') });
    const list = el('div.items', { style: { maxHeight: '420px', overflowY: 'auto', marginTop: '10px' } });
    const pool = Object.values(d.items).filter(x => x.kind === A.kind && x.id !== A.id);
    const draw = () => list.replaceChildren(...pool.filter(x => !inp.value || L(x.name).toLowerCase().includes(inp.value.toLowerCase())).slice(0, 60)
      .map(x => el('a.item', { href: `#/compare/${A.id}/${x.id}` }, el('div.slot', el('img', { src: `img/icon/${x.id}.png`, alt: '', loading: 'lazy' })), el('span', L(x.name)))));
    inp.addEventListener('input', draw); draw();
    return el('div', inp, list);
  }
  view.append(el('div.split', await col(A), await col(B)));
}

// ------------------------------------------------------------------ creatures
export async function mobs(view) {
  const w = await data('world');
  header(view, t('nav.mobs'), { ru: 'Все существа и снаряды мода. У тех, у кого есть 3D-модель, — ссылка в мастерскую.', en: 'Every creature and projectile of the mod. Those with a 3D model link to the workshop.', tr: 'Modun tüm yaratıkları ve mermileri. 3D modeli olanlar atölyeye bağlanır.' }[lang()]);
  const list = Object.values(w.mobs).sort((a, b) => (b.egg ? 1 : 0) - (a.egg ? 1 : 0) || L(a.name).localeCompare(L(b.name)));
  view.append(el('div.items', list.map(m => el('a.item', { href: `#/mob/${m.id}` },
    el('div.slot', m.egg ? el('img', { src: `img/icon/${m.egg.slice(13)}.png`, alt: '', loading: 'lazy' }) : el('img', { src: 'img/icon/void_block.png', alt: '', style: { opacity: 0.35 } })),
    el('span', L(m.name), m.model ? el('span.badge.gold', { style: { marginLeft: '6px' } }, '3D') : null)))));
}

export async function mob(view, id) {
  const w = await data('world');
  const m = w.mobs[id];
  if (!m) return aprilOr(view, 'mobs', id);
  remember('mob_' + id);
  view.append(el('div.crumbs', el('a', { href: '#/mobs' }, t('nav.mobs'))),
    el('div.hero-item', el('div.slot.big', m.egg ? el('img', { src: `img/icon/${m.egg.slice(13)}.png`, alt: '' }) : null),
      el('div', el('h1', L(m.name)), el('div.meta', since(m.since), el('span.code', 'cosmiccannon:' + id)),
        el('div.row', m.model ? el('a.btn.lum.small', { href: `#/workshop/${id}` }, t('mob.model')) : null,
          ['titan_golem', 'little_titan', 'meteor_thrower', 'guard_golem'].includes(id) ? el('a.btn.ghost.small', { href: `#/ai/${id === 'meteor_thrower' ? 'thrower' : 'titan'}` }, t('mob.ai')) : null))));
  if (m.desc) view.append(el('div.tip', L(m.desc)));
  if (m.drops.length) {
    view.append(el('h2', t('mob.drops')));
    const row = el('div.items');
    for (const dId of m.drops) { const th = await thing(dId); row.append(el('a.item', { href: th.link || '#' }, slot(th), el('span', th.name))); }
    view.append(row);
  }
  try {
    const facts = await titanFacts(L(m.name), 'cosmiccannon:' + id);
    const more = (kb.facts || []).filter(f => f.lang === (lang() === 'ru' ? 'ru' : 'en') && f.kind === 'guide' && f.text.includes(L(m.name))).slice(0, 5);
    const all = [...facts, ...more.filter(x => !facts.includes(x))];
    if (all.length) view.append(el('h2', t('item.facts')), el('div.panel', all.map(f => el('p.small', f.text))));
  } catch (e) { /* fine */ }
}

// ------------------------------------------------------------------ biomes and ores
async function oreName(id) { const th = await thing(id); return th; }
export async function biomes(view) {
  const w = await data('world');
  header(view, t('nav.biomes'), { ru: 'Биомы мода: обычный мир, пещеры под Сияющими пустошами и космическое измерение.', en: 'The mod\'s biomes: the normal world, the caves under the Radiant Wastes and the cosmic dimension.', tr: 'Modun biyomları: normal dünya, Parlayan Çorak Araziler\'in altındaki mağaralar ve kozmik boyut.' }[lang()]);
  view.append(el('p', el('a.btn.lum', { href: '#/ores' }, el('img', { src: 'img/icon/metal_detector.png', alt: '' }), t('ores.title'))));
  const list = Object.values(w.biomes).sort((a, b) => (a.cave - b.cave) || L(a.name).localeCompare(L(b.name)));
  const box = el('div', { style: { display: 'grid', gap: '10px' } });
  for (const b of list) {
    const top = [];
    for (const o of b.ores.slice(0, 5)) { const th = await oreName(o.ore); top.push(el('a.slot.sm', { href: th.link || '#', title: th.name }, th.img ? el('img', { src: th.img, alt: '' }) : null)); }
    box.append(el('a', { href: `#/biome/${b.id}`, style: { display: 'grid', gridTemplateColumns: '1fr auto', gap: '12px', alignItems: 'center', padding: '12px 14px',
      borderRadius: '14px', background: 'var(--surface)', border: '1px solid var(--line)', textDecoration: 'none', color: 'var(--ink)' } },
    el('div', el('b', { style: { fontFamily: 'var(--f-display)' } }, L(b.name)), ' ', b.cave ? el('span.badge', t('biome.cave')) : null,
      b.desc ? el('div.muted.small', L(b.desc).slice(0, 180) + (L(b.desc).length > 180 ? '…' : '')) : null), el('div.row', top)));
  }
  view.append(box);
}

export async function biome(view, id) {
  const w = await data('world');
  const b = w.biomes[id];
  if (!b) return notFound(view);
  view.append(el('div.crumbs', el('a', { href: '#/biomes' }, t('nav.biomes'))), el('h1', L(b.name)));
  if (b.cave) view.append(el('p', el('span.badge', t('biome.cave'))));
  if (b.desc) view.append(el('p.lead', L(b.desc)));
  if (b.ores.length) {
    const max = Math.max(...b.ores.map(o => o.amount));
    const rows = [];
    for (const o of b.ores) {
      const th = await oreName(o.ore);
      rows.push(el('tr', el('td', el('div.row', slot(th, { size: 'sm' }), th.link ? el('a', { href: th.link }, th.name) : th.name)),
        el('td', `${o.lo}…${o.hi}`), el('td', el('div.bar', el('i', { style: { width: (o.amount / max * 100).toFixed(0) + '%' } })))));
    }
    view.append(el('h2', t('biome.ores')), el('div.table-wrap', el('table.data', el('tr', el('th', ''), el('th', t('ore.height')), el('th', t('ore.amount'))), rows)));
  }
}

export async function ores(view) {
  const w = await data('world');
  header(view, t('ores.title'), t('ores.lead'));
  const rows = [];
  for (const b of Object.values(w.biomes)) for (const o of b.ores) rows.push({ ...o, biome: b });
  const y = el('input', { type: 'range', min: -64, max: 320, value: 16, 'aria-label': 'Y' });
  const yv = el('b', { style: { font: '800 42px var(--f-display)' } }, '16');
  const out = el('div');
  view.append(el('div.panel', el('div.row', el('span', 'Y ='), yv), y), out);
  async function draw() {
    const Y = +y.value;
    yv.textContent = Y;
    const here = rows.filter(r => r.lo <= Y && Y <= r.hi).sort((a, b) => b.amount - a.amount);
    const byOre = {};
    for (const r of here) (byOre[r.ore] = byOre[r.ore] || []).push(r);
    const list = el('div', { style: { display: 'grid', gap: '8px', marginTop: '14px' } });
    for (const [ore, rs] of Object.entries(byOre)) {
      const th = await thing(ore);
      list.append(el('div', { style: { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '12px', alignItems: 'center' } }, slot(th),
        el('div', el('b', th.name), el('div.muted.small', rs.slice(0, 4).map(r => `${L(r.biome.name)} (${r.lo}…${r.hi})`).join(' · ')))));
    }
    out.replaceChildren(here.length ? list : el('p.muted', { ru: 'На этой высоте руд мода нет.', en: 'No ores of the mod at this height.', tr: 'Bu yükseklikte mod cevheri yok.' }[lang()]));
  }
  let pending = 0;
  y.addEventListener('input', () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(draw); });
  draw();
}

// ------------------------------------------------------------------ enchantments, effects, commands, advancements
export async function enchants(view) {
  const w = await data('world');
  header(view, t('nav.enchants'));
  const list = Object.values(w.enchants).sort((a, b) => L(a.name).localeCompare(L(b.name)));
  view.append(el('div', { style: { display: 'grid', gap: '10px' } }, list.map(e => el('div.panel', { id: e.id },
    el('div.row', el('b', { style: { fontFamily: 'var(--f-display)', fontSize: '18px' } }, L(e.name)), el('span.badge.gold', t('ench.max', { n: e.max })),
      e.treasure ? el('span.badge', t('ench.treasure')) : null, since(e.since)),
    e.desc ? el('p', { style: { margin: '8px 0 0' } }, L(e.desc)) : null))));
  jumpToHash();
}
export async function effects(view) {
  const w = await data('world');
  header(view, t('nav.effects'));
  const list = Object.values(w.effects).sort((a, b) => L(a.name).localeCompare(L(b.name)));
  view.append(el('div.items', { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' } }, list.map(e => el('div.item', { id: e.id },
    el('div.slot', e.icon ? el('img', { src: `img/mob_effect/${e.id}.png`, alt: '' }) : null), el('span', el('b', L(e.name)), e.desc ? el('div.muted.small', L(e.desc)) : null)))));
  jumpToHash();
}
export async function commands(view) {
  const w = await data('world');
  header(view, t('nav.commands'), t('cmd.lead'));
  view.append(el('div', { style: { display: 'grid', gap: '8px' } }, w.commands.map(c => el('div.panel', el('div.row', el('span.code', c.cmd),
    el('button.copy', { onclick: e => copyText(c.cmd, e.target) }, t('copy'))), el('p', { style: { margin: '8px 0 0' } }, lang() === 'ru' ? c.ru : c.en)))));
}
export async function advancements(view) {
  const w = await data('world');
  header(view, t('nav.advancements'));
  view.append(el('div', { style: { display: 'grid', gap: '8px' } }, w.advancements.map(a => el('div.panel', el('b', { style: { fontFamily: 'var(--f-display)' } }, L(a.title)),
    a.desc ? el('p', { style: { margin: '6px 0 0' } }, L(a.desc)) : null))));
}

function jumpToHash() {
  const id = location.hash.split('#')[2];
  if (id) setTimeout(() => { const n = document.getElementById(id); if (n) { n.scrollIntoView({ block: 'center' }); n.style.outline = '2px solid var(--gold-bright)'; } }, 60);
}

// an old link to an April 1st creature or thing opens their hidden page; anything else is not found
async function aprilOr(view, kind, id) {
  const A = await data('april').catch(() => null);
  if (A && A[kind][id]) { location.replace('#/april'); return null; }
  return notFound(view);
}
export function notFound(view) {
  view.append(el('h1', '404'), el('p.lead', t('notfound')), el('a.btn', { href: '#/' }, t('nav.home')));
}
