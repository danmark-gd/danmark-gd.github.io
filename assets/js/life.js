// What happens all over the site (16.12.2026): the music and sound switches, the music following day, night and the New
// Year, little click sounds, the New Year garland, and the achievements that are earned anywhere: visits on different
// days, time of day, scrolling, clicks, copying, printing, all three languages, the games played, a search that finds
// nothing three times running, and changing the site's text through the browser's "Inspect".
import { $, $$, el, t, lang, store, achieve, count, counted, got, isDark } from './core.js';
import { audio, sfx, pickTrack } from './audio.js';
import { holiday } from './world.js';
import { found } from './eggs.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const ICON = {
  music: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
};

function track() { return pickTrack(isDark(), holiday()); }

function soundButtons() {
  const make = (kind, where) => {
    const b = el('button.snd-btn', { type: 'button', 'aria-pressed': String(kind === 'music' ? audio.music : audio.sound),
      'aria-label': kind === 'music' ? S('Музыка', 'Music', 'Müzik') : S('Звуки', 'Sounds', 'Sesler'), title: kind === 'music' ? S('8-битная музыка', '8-bit music', '8-bit müzik') : S('Звуки', 'Sounds', 'Sesler') });
    b.innerHTML = ICON[kind];
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (kind === 'music') {
        const on = !audio.music;
        audio.setMusic(on, track());
        if (on) achieve('dj');
      } else {
        const on = !audio.sound;
        audio.setSound(on);
        if (!on) achieve('quiet'); else sfx('select');
      }
    });
    where.append(b);
    return b;
  };
  const row = el('div.sound-row');
  const foot = $('.rail-foot');
  if (foot) foot.append(row);
  const all = [make('music', row), make('sound', row)];
  const top = $('#topbar');
  if (top) all.push(make('music', top));
  const sync = () => all.forEach(b => b.setAttribute('aria-pressed', String(b.innerHTML.includes('M9 18') ? audio.music : audio.sound)));
  audio.on(sync);
  // the browser starts sound only after a click: music that was on last time starts with the first click
  if (audio.music) addEventListener('pointerdown', () => audio.setMusic(true, track()), { once: true });
  addEventListener('cc-theme', () => audio.track(track()));
}

function clickSounds() {
  let clicks = 0;
  addEventListener('click', e => {
    if (++clicks % 50 === 0 && count('clicks', 50) >= 1000) achieve('clicker');
    const a = e.target.closest('button, a, [role=button]');
    if (!a || a.closest('.gbox, .snd-btn')) return;
    sfx('click');
  }, true);
}

function visits() {
  const day = new Date().toISOString().slice(0, 10);
  const days = store.get('days', []);
  if (!days.includes(day)) { days.push(day); store.set('days', days.slice(-60)); }
  if (days.length >= 2) achieve('returner');
  if (days.length >= 7) achieve('weekly');
  const h = new Date().getHours();
  if (h < 5) achieve('nightowl');
  else if (h < 8) achieve('earlybird');
  const langs = new Set(store.get('langs', []));
  const note = () => { langs.add(lang()); store.set('langs', [...langs]); if (['ru', 'en', 'tr'].every(l => langs.has(l))) achieve('polyglot'); };
  note();
  new MutationObserver(note).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
}

function scrolling() {
  let lastY = scrollY, acc = 0;
  addEventListener('scroll', () => {
    acc += Math.abs(scrollY - lastY); lastY = scrollY;
    if (acc > 2000) { if (count('scroll', acc) >= 30000) achieve('scroller'); acc = 0; }
  }, { passive: true });
  addEventListener('copy', () => achieve('copycat'));
  addEventListener('beforeprint', () => achieve('printer'));
}

// "Inspect": the site never changes the text of a text node in place, the browser's tools do
function hacker() {
  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type !== 'characterData') continue;
      const p = m.target.parentElement;
      if (!p || p.closest('[contenteditable], input, textarea, .gbox, #toasts, .morse-out, .station-text, .titan-log')) continue;
      if ((m.oldValue || '').trim() === (m.target.data || '').trim()) continue;
      found('x_hacker', 'hk');
      toast2();
      mo.disconnect();            // once: every letter typed in the tools would toast again
      break;
    }
  });
  const toast2 = () => setTimeout(() => import('./core.js').then(c => c.toast(S('Хакер!', 'Hacker!', 'Hacker!'),
    S('Ты поменял текст сайта. Но только у себя в браузере :)', 'You changed the site\'s text. Only in your browser, though :)', 'Sitenin metnini değiştirdin. Ama sadece kendi tarayıcında :)'), 'img/icon/command_panel.png')), 300);
  mo.observe(document.getElementById('shell'), { characterData: true, characterDataOldValue: true, subtree: true });
}

// searching for what is not there, three times running
function seeker() {
  let misses = 0, lastQ = '', timer = 0;
  addEventListener('cc-search', e => {
    clearTimeout(timer);
    const { q, n } = e.detail;
    if (!q) return;
    if (q.replace(/\s/g, '') === '42') found('x_42', '42');
    timer = setTimeout(() => {
      if (n > 0) { misses = 0; return; }
      // the same search still being typed or trimmed is one search (the first miss counts: lastQ is empty then)
      if (lastQ && (q === lastQ || lastQ.startsWith(q) || q.startsWith(lastQ))) { lastQ = q; return; }
      lastQ = q;
      if (++misses >= 3) { misses = 0; found('x_seeker', 'sk'); }
    }, 900);
  });
}

// the games: played, goals reached
export function gamePlayed(id) {
  const played = new Set(store.get('played', []));
  played.add(id);
  store.set('played', [...played]);
  if (played.size >= 10) achieve('gamer');
  import('./gamelist.js').then(({ GAMES }) => {
    if (GAMES.filter(g => g.cat !== 'tools').every(g => played.has(g.id))) achieve('arcade_all');
  });
}
export function goalReached(id) {
  if (achieve('g_' + id)) {
    import('./gamelist.js').then(({ GAMES }) => {
      if (GAMES.filter(g => got('g_' + g.id)).length >= 10) achieve('record10');
    });
  }
}

export function startLife() {
  soundButtons();
  clickSounds();
  visits();
  scrolling();
  hacker();
  seeker();
  if (holiday()) document.documentElement.classList.add('holiday');
  // a word from the station in the browser's console, for those who look under the hood
  const c = 'color:#aaec54;font:12px monospace';
  console.log('%c· · · — — — · · ·\n%cЕсли ты это читаешь — ты уже под капотом. Станция ловит не всех. Ищи осколки.\nIf you are reading this, you are under the hood. The station does not hear everyone. Find the shards.', c, 'color:#b18cff;font:12px monospace');
}
