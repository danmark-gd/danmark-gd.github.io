// The mod's guidebook, chapter by chapter, and the whole history of updates.
import { el, t, L, lang, data, mc, store, achieve } from '../core.js';

export async function guide(view, id) {
  const chapters = await data('guide');
  view.classList.add('wide');
  const read = store.get('read', {});
  const cur = chapters.find(c => c.id === id) || chapters[0];
  read[cur.id] = 1;
  store.set('read', read);
  if (Object.keys(read).length >= 10) achieve('scholar');
  const icon = c => c.icon.startsWith('cosmiccannon:') ? `img/icon/${c.icon.slice(13)}.png` : 'img/icon/guide.png';
  const nav = el('nav', { 'aria-label': t('nav.guide') }, chapters.map(c => el('a', { href: `#/guide/${c.id}`, 'aria-current': String(c.id === cur.id), class: read[c.id] ? 'read' : null },
    el('img', { src: icon(c), alt: '', loading: 'lazy' }), L(c.title))));
  const idx = chapters.indexOf(cur);
  const text = L(cur.text);
  // the chapter's text: paragraphs; "•" lines as they are; the game's colour codes as colours
  const body = el('div');
  for (const para of text.split(/\n\n+/)) body.append(el('p', { html: mc(para) }));
  const article = el('article',
    el('p.muted.small', t('guide.lead', { n: chapters.length }) + ' · ' + t('guide.read', { n: Object.keys(read).length, m: chapters.length })),
    el('div.row', { style: { alignItems: 'center', gap: '14px' } }, el('div.slot', el('img', { src: icon(cur), alt: '' })), el('h1', { style: { margin: 0 } }, L(cur.title))),
    body,
    el('div.row', { style: { marginTop: '28px', justifyContent: 'space-between' } },
      idx > 0 ? el('a.btn.ghost', { href: `#/guide/${chapters[idx - 1].id}` }, '‹ ' + L(chapters[idx - 1].title)) : el('span'),
      idx < chapters.length - 1 ? el('a.btn', { href: `#/guide/${chapters[idx + 1].id}` }, L(chapters[idx + 1].title) + ' ›') : null));
  view.append(el('div.guide', nav, article));
  setTimeout(() => { const a = nav.querySelector('[aria-current="true"]'); if (a) a.scrollIntoView({ block: 'center' }); }, 30);
}

export async function updates(view) {
  const h = await data('history');
  view.append(el('h1', t('nav.updates')), el('p.lead', t('updates.lead', { n: h.releases.length })));
  const rel = h.releases.slice().reverse();
  const releases = el('div.chips', rel.map((v, i) => el('span.chip', i === rel.length - 1 ? { 'data-oldest': '1', style: { cursor: 'pointer' } } : null, v)));
  const list = el('ol.timeline', h.timeline.slice().reverse().map(v => {
    const text = L(v.text);
    // "Beta 3.5.0 — a name: what is new", or just "Beta 3.5.1 — what is new"
    const m = text.match(/^([^:]{3,110}):\s*(.*)$/s) || text.match(/^(Beta [\d.]+)\s*[—–-]\s*(.*)$/s);
    if (m) m[2] = m[2].charAt(0).toUpperCase() + m[2].slice(1);
    return el('li', el('b', m ? m[1] : v.id), el('p', m ? m[2] : text));
  }));
  view.append(list, el('h2', { ru: 'Все выпуски с исходниками', en: 'Every release with sources', tr: 'Kaynaklı tüm sürümler' }[lang()]), releases);
}
