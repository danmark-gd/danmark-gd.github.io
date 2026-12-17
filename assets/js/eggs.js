// Hidden things. The site never mentions them; the owner has the list. Each one found gives a shard of the station.
// 16.12.2026: the old ones fixed (the star shower and the station answered only on an English keyboard: the keys are now
// read by their place, so a Russian layout works too; the star shower also by swipes on a phone; "/hear" works in any
// field), and thirty new ones.
import { $, $$, el, t, lang, store, toast, achieve, reduced, rand } from './core.js';
import { moonRect, skyMeteorShower, setWeather, fireCannon, islandRect, startEclipse } from './world.js';
import { EGGS } from './secrets.js';
import { sfx, audio } from './audio.js';

const say = (ru, en, tr) => ({ ru, en, tr })[lang()] || en;

// ------------------------------------------------------------------ sounds: a tiny synth, no files (kept for the pages)
let actx = null;
export function beep(freq, dur, when = 0, type = 'sine', vol = 0.08) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    const t0 = actx.currentTime + when;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.setValueAtTime(vol, t0 + dur - 0.02); g.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) { /* no sound here */ }
}
export const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.',
  o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----',
  2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--' };
export function playMorse(text, unit = 0.07, freq = 640) {
  let at = 0;
  for (const ch of text.toLowerCase()) {
    if (ch === ' ') { at += unit * 7; continue; }
    const code = MORSE[ch];
    if (!code) continue;
    for (const s of code) { beep(freq, s === '.' ? unit : unit * 3, at, 'sine', 0.06); at += (s === '.' ? unit : unit * 3) + unit; }
    at += unit * 2;
  }
  return at;
}

// ------------------------------------------------------------------ shards
/** A hidden thing found: its shard is kept, its achievement given; with every shard the station wakes. */
export function found(id, shard) {
  const frags = store.get('frag', {});
  const fresh = !frags[id];
  frags[id] = shard;
  store.set('frag', frags);
  achieve(id);
  const n = EGGS.filter(e => frags[e.id]).length;
  if (n >= 10) achieve('shards10');
  if (n >= 25) achieve('shards25');
  if (n >= EGGS.length) { achieve('shards_all'); if (fresh) setTimeout(wake, 2500); }
  return fresh;
}
export function shards() {
  const frags = store.get('frag', {});
  return EGGS.map(e => !!frags[e.id]);
}
// the last secret is sealed: its code opens only with every shard (the owner: "the most secret one, that one has to
// look for for a long time even in the code"). Nothing of it can be read here.
import { SEALED } from './seal.js';
async function wake() {
  const frags = store.get('frag', {});
  if (!EGGS.every(e => frags[e.id]) || !window.crypto || !crypto.subtle) return;
  try {
    const raw = new TextEncoder().encode(EGGS.map(e => frags[e.id]).join('·'));
    const key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', raw), 'AES-GCM', false, ['decrypt']);
    const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(SEALED.iv) }, key, b(SEALED.data));
    const url = URL.createObjectURL(new Blob([plain], { type: 'text/javascript' }));
    const m = await import(url);
    URL.revokeObjectURL(url);
    m.arm({ el, $, lang, store, toast, achieve, audio, sfx, moonRect, setWeather, onMoon: f => moonHooks.add(f) });
  } catch (e) { /* the station keeps silent */ }
}
const moonHooks = new Set();

// ------------------------------------------------------------------ small effects
function petals(seconds = 8, colors = ['#ffb7d5']) {
  if (reduced()) return;
  const end = performance.now() + seconds * 1000;
  const tick = () => {
    if (performance.now() > end) return;
    const p = el('i.petal');
    p.style.left = rand(0, innerWidth) + 'px';
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.setProperty('--dx', rand(-120, 120) + 'px');
    p.style.setProperty('--rot', rand(200, 900) + 'deg');
    p.style.animationDuration = rand(4, 8) + 's';
    document.body.append(p);
    setTimeout(() => p.remove(), 8500);
    setTimeout(tick, 90);
  };
  tick();
}
function cls(name, ms) { document.documentElement.classList.add(name); setTimeout(() => document.documentElement.classList.remove(name), ms); }
function flash() { const f = el('div.egg-flash'); document.body.append(f); setTimeout(() => f.remove(), 700); }
function shake() { const s = $('#shell'); s.classList.remove('egg-shake'); void s.offsetWidth; s.classList.add('egg-shake'); setTimeout(() => s.classList.remove('egg-shake'), 600); }
function faceImg(atlas, cell = 0) {
  // one cell of a mob's face atlas (10 moods across, 2 rows), drawn big with crisp pixels
  const c = el('canvas', { width: 64, height: 64 });
  const img = new Image();
  img.onload = () => { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; const w = img.width / 10, h = img.height / 2; g.drawImage(img, (cell % 10) * w, Math.floor(cell / 10) * h, w, h, 0, 0, 64, 64); };
  img.src = `img/faces/${atlas}.png`;
  return c;
}

function nightVision() { cls('night-vision', 10000); }

function sleepOnMoon() {
  if (document.getElementById('sleep-overlay')) return;
  let moons = 10;
  const row = el('div.moons', Array.from({ length: 10 }, () => el('i')));
  const msg = el('p', say('Ночь… луны гаснут одна за другой. Нажми, чтобы проснуться.', 'Night… the moons go out one by one. Click to wake up.', 'Gece… aylar tek tek sönüyor. Uyanmak için tıkla.'));
  const box = el('div#sleep-overlay', { style: { position: 'fixed', inset: 0, zIndex: 95, display: 'grid', placeContent: 'center', justifyItems: 'center',
    background: 'rgba(8, 6, 20, 0)', transition: 'background 1s ease', color: '#eeeaff', textAlign: 'center', padding: '20px' } }, row, msg);
  document.body.append(box);
  requestAnimationFrame(() => (box.style.background = 'rgba(8, 6, 20, 0.35)'));
  const timer = setInterval(() => {
    moons--;
    row.children[moons].classList.add('gone');
    sfx('tick');
    box.style.background = `rgba(8, 6, 20, ${0.35 + (10 - moons) * 0.06})`;
    if (moons <= 0) {
      clearInterval(timer);
      msg.textContent = say('Утро!', 'Morning!', 'Sabah oldu!');
      setTimeout(() => {
        document.documentElement.setAttribute('data-theme', 'light');
        try { localStorage.setItem('cc.theme', 'light'); } catch (e) { /* fine */ }
        dispatchEvent(new Event('cc-theme'));
        box.style.background = 'rgba(255, 244, 200, 0.6)';
        found('h_sleep', 'lu2');
        setTimeout(() => box.remove(), 900);
      }, 700);
    }
  }, 1000);
  box.addEventListener('click', () => { clearInterval(timer); box.remove(); });
}

function creeper() {
  const face = faceImg('creeper');
  face.classList.add('egg-face');
  Object.assign(face.style, { left: '24px', bottom: '-80px', width: '96px', height: '96px' });
  document.body.append(face);
  requestAnimationFrame(() => (face.style.transform = 'translateY(-120px)'));
  // the hiss, then the bang
  try { audio.setSound(audio.sound); } catch (e) { /* fine */ }
  for (let i = 0; i < 12; i++) setTimeout(() => sfx('tick'), i * 110);
  setTimeout(() => {
    sfx('boom'); flash(); shake();
    const c = el('div.egg-crater');
    const s = Math.min(innerWidth, innerHeight) * 0.5;
    Object.assign(c.style, { width: s + 'px', height: s + 'px', left: (innerWidth - s) / 2 + 'px', top: (innerHeight - s) / 2 + 'px' });
    document.body.append(c);
    face.remove();
    setTimeout(() => c.remove(), 3100);
    found('x_creeper', 'ss0');
  }, 1500);
}

function gravity() {
  const kids = [...$('#view').children];
  kids.forEach((k, i) => {
    k.classList.add('egg-fall');
    k.style.transitionDelay = i * 0.05 + 's';
    k.style.transform = `translateY(${innerHeight}px) rotate(${rand(-40, 40)}deg)`;
  });
  sfx('hurt');
  setTimeout(() => {
    kids.forEach(k => { k.style.transform = ''; });
    setTimeout(() => kids.forEach(k => { k.classList.remove('egg-fall'); k.style.transitionDelay = ''; }), 1400);
  }, 2600);
  found('x_gravity', 'gr2');
}

function salute() {
  const box = el('div.salute');
  document.body.append(box);
  let n = 10;
  const step = () => {
    if (n === 0) {
      box.textContent = say('С Новым годом!', 'Happy New Year!', 'Mutlu yıllar!');
      box.style.fontSize = 'clamp(26px, 6vw, 80px)';
      skyMeteorShower(); for (let i = 0; i < 6; i++) setTimeout(() => { sfx('boom'); fireCannon(); }, i * 400);
      petals(6, ['#ff5470', '#ffd23f', '#3ddc84', '#47b5ff', '#fff']);
      setTimeout(() => box.remove(), 3500);
      found('x_salute', 'ny6');
      return;
    }
    box.textContent = n; sfx('tick'); n--;
    setTimeout(step, 600);
  };
  step();
}

function merhaba() {
  toast('Ege: Merhaba!', say('Эге передаёт привет из Турции! Hoş geldin!', 'Ege says hi from Türkiye! Hoş geldin!', 'Ege Türkiye\'den selam söylüyor! Hoş geldin!'), 'img/icon/festival_gift.png');
  petals(5, ['#e30a17', '#ffffff']);
  sfx('win');
  found('x_merhaba', 'eg7');
}

export function thunder() {
  setWeather('rain');
  for (let i = 0; i < 3; i++) setTimeout(() => { flash(); sfx('boom'); }, 400 + i * 1600 + Math.random() * 500);
  setTimeout(() => setWeather('clear'), 20000);
  found('x_thunder', 'th7');
}
export function creative() {
  toast(say('Не в этом мире', 'Not in this world', 'Bu dünyada değil'), say('Тут выживание. Но держи немного предметов.', 'This is survival. But have a few items.', 'Burası hayatta kalma. Ama birkaç eşya al.'), 'img/icon/gift_box.png');
  const icons = ['luminite', 'star_core', 'meteorite', 'moonstone', 'amber', 'blood_crystal', 'atomic_shard', 'ion_cell'];
  for (let i = 0; i < 40; i++) setTimeout(() => {
    const im = el('img', { src: `img/icon/${icons[i % icons.length]}.png`, alt: '' });
    Object.assign(im.style, { position: 'fixed', top: '-40px', left: rand(0, innerWidth - 32) + 'px', width: '32px', zIndex: 96, imageRendering: 'pixelated', pointerEvents: 'none',
      transition: `transform ${rand(1.5, 3)}s linear` });
    document.body.append(im);
    requestAnimationFrame(() => (im.style.transform = `translateY(${innerHeight + 80}px) rotate(${rand(-360, 360)}deg)`));
    setTimeout(() => im.remove(), 3200);
    if (i % 4 === 0) sfx('pickup');
  }, i * 60);
  found('x_creative', 'cr5');
}
export function cake() {
  if ($('.cake')) return;
  const c = el('div.cake', { role: 'button', title: say('Задуй свечи', 'Blow out the candles', 'Mumları üfle') }, '🎂');
  document.body.append(c);
  sfx('power');
  let blows = 0;
  c.addEventListener('click', () => {
    blows++; sfx('tick');
    if (blows >= 3) { c.textContent = '🍰'; sfx('win'); petals(4, ['#ffd23f', '#ff7eb6', '#9ad8ff']); found('x_cake', 'ck2'); setTimeout(() => c.remove(), 2200); }
  });
  setTimeout(() => c.remove(), 30000);
}

// ------------------------------------------------------------------ typing anywhere (not in a field)
const WORDS = [
  [['cosmo', 'hear', 'космо'], () => { const d = playMorse('hear', 0.06, 700); setTimeout(() => playMorse('i hear you', 0.06, 520), d * 1000 + 600);
    toast('·– ·· ·–··', say('Станция ответила… тебе и только тебе.', 'The station answered… you, and only you.', 'İstasyon cevap verdi… sana, sadece sana.'), 'img/icon/communicator.png');
    found('h_cosmo', 'cq7'); setTimeout(() => (location.hash = '#/cosmo'), 2500); }],
  [['markmwz'], () => { nightVision(); toast('MarkMWZ', say('Тотем: ночное зрение на 10 секунд.', 'Totem: night vision for 10 seconds.', 'Totem: 10 saniye gece görüşü.'), 'img/icon/figurine_titan.png'); found('h_totem', 'mw3'); }],
  [['danmarkgd2050'], () => { petals(9); toast('gg, Cosmo the seedrian.', say('Вишнёвый великан вырос.', 'The cherry giant has grown.', 'Kiraz devi büyüdü.'), 'img/icon/radiant_sapling.png'); found('h_cherry', 'sk9'); }],
  [['creeper', 'крипер'], creeper],
  [['gravity', 'гравитация', 'yercekimi'], gravity],
  [['barrelroll', 'dobarrelroll', 'бочка', 'сделайбочку'], () => { cls('egg-roll', 1700); sfx('jump'); found('x_roll', 'br7'); }],
  [['australia', 'австралия', 'avustralya'], () => { cls('egg-flip', 6000); sfx('select'); found('x_flip', 'au4'); }],
  [['сновымгодом', 'happynewyear', 'mutluyillar', 'mutluyıllar'], salute],
  [['merhaba'], merhaba],
  [['titan', 'титан'], () => { if ($('#view h1') && $('#view h1').textContent === '404') walker(); }],
];
function walker() {
  const im = el('img.egg-walker', { src: 'img/icon/little_titan_spawn_egg.png', alt: '' });
  import('./sprites.js').then(s => s.mobSprite && s.mobSprite('little_titan').then(src => { if (src) im.src = src; })).catch(() => {});
  document.body.append(im);
  for (let i = 0; i < 14; i++) setTimeout(() => sfx('tick'), i * 600);
  setTimeout(() => im.remove(), 9200);
  found('x_walker', 'wk6');
}
// the letters by their key on the keyboard, so that a Russian layout types Latin words too
const CODE = c => (/^Key([A-Z])$/.exec(c) || [])[1]?.toLowerCase() || (/^Digit(\d)$/.exec(c) || [])[1] || '';

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
function starShower() {
  skyMeteorShower();
  sfx('power');
  toast(say('Звездопад!', 'Star shower!', 'Yıldız yağmuru!'), say('Загадай желание.', 'Make a wish.', 'Bir dilek tut.'), 'img/icon/starfall_signal.png');
  found('h_starfall', 'ar1');
}

export function initEggs({ meteorShower, route }) {
  let codes = [], typed = '', latin = '';
  addEventListener('keydown', e => {
    codes.push(e.code || e.key); codes = codes.slice(-10);
    if (KONAMI.every((k, i) => codes[i] === k)) { codes = []; starShower(); }
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable || !!document.activeElement.closest('.gbox');
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.length === 1) typed = (typed + e.key.toLowerCase()).replace(/\s/g, '').slice(-24);
    const c = CODE(e.code);
    if (c) latin = (latin + c).slice(-24);
    for (const [words, fn] of WORDS) {
      if (words.some(w => typed.endsWith(w) || latin.endsWith(w))) { typed = ''; latin = ''; fn(); break; }
    }
  });
  // "/hear" in any field (the search, the chat): the station hears it too
  addEventListener('input', e => {
    if (e.target.closest && e.target.closest('.chat-form')) return;   // Titanchik's chat has its own /hear
    const v = (e.target.value || '').toLowerCase().trim();
    if (/(^|\s)\/(hear|cosmo)$/.test(v)) WORDS[0][1]();
  });
  // the star shower on a phone: swipe up, up, down, down, left, right, left, right, then tap twice
  let sx = 0, sy = 0, swipes = [];
  addEventListener('touchstart', e => { const p = e.touches[0]; sx = p.clientX; sy = p.clientY; }, { passive: true });
  addEventListener('touchend', e => {
    const p = e.changedTouches[0], dx = p.clientX - sx, dy = p.clientY - sy;
    const d = Math.hypot(dx, dy) < 12 ? 'T' : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U');
    swipes.push(d); swipes = swipes.slice(-10);
    if (swipes.join('') === 'UUDDLRLRTT') { swipes = []; starShower(); }
  }, { passive: true });

  // the logo: seven quick clicks take it apart
  let clicks = [];
  const mark = $('#brand-mark');
  if (mark) mark.closest('a').addEventListener('click', e => {
    const now = performance.now();
    clicks = clicks.filter(x => now - x < 2500);
    clicks.push(now);
    if (clicks.length >= 7) {
      e.preventDefault();
      clicks = [];
      mark.animate([{ transform: 'none' }, { transform: 'rotate(360deg) scale(1.6)', filter: 'hue-rotate(180deg)' }, { transform: 'scale(0.2)', opacity: 0.2 },
        { transform: 'none', opacity: 1 }], { duration: 1600, easing: 'cubic-bezier(.16,1,.3,1)' });
      sfx('power');
      toast(say('Квадрат, круг, треугольник', 'Square, circle, triangle', 'Kare, daire, üçgen'), say('…и снова вместе.', '…and together again.', '…ve yine bir arada.'), 'assets/emblem.svg');
      found('h_mark', 'tr4');
    }
  });

  // the moon at night: one press sleeps; the presses are also Morse (short, long) for those who know what to knock
  const mb = document.getElementById('moon-btn');
  if (mb) {
    let downAt = 0, seq = '', timer = 0;
    mb.addEventListener('pointerdown', () => { downAt = performance.now(); });
    mb.addEventListener('pointerup', () => {
      const d = performance.now() - downAt;
      seq += d < 260 ? '.' : '-';
      sfx('tick');
      clearTimeout(timer);
      timer = setTimeout(() => {
        const s = seq; seq = '';
        if (s === '...---...') { playMorse('...', 0.07, 520); setTimeout(() => playMorse('k', 0.07, 520), 900);
          toast('···–·–', say('Луна ответила: «принято».', 'The moon answered: "received".', 'Ay cevap verdi: "alındı".'), 'img/icon/antenna.png'); found('x_sos', 'so1'); return; }
        for (const f of moonHooks) if (f(s)) return;
        if (s === '.') sleepOnMoon();
      }, 900);
    });
  }

  // the floating cannon: three quick clicks and it fires at the sun (or the moon)
  const ib = el('button#island-btn', { 'aria-hidden': 'true', tabindex: '-1', style: { position: 'fixed', zIndex: 2, border: 0, background: 'transparent', padding: 0, cursor: 'pointer' } });
  document.body.append(ib);
  const placeIsland = () => { const r = islandRect(); if (r) Object.assign(ib.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); };
  placeIsland(); setInterval(placeIsland, 1000);
  let shots = [];
  ib.addEventListener('click', () => {
    const now = performance.now();
    shots = shots.filter(x => now - x < 3000); shots.push(now);
    fireCannon(); sfx('shoot');
    if (shots.length >= 3) {
      shots = [];
      setTimeout(() => { flash(); sfx('boom'); toast(say('Попадание!', 'A hit!', 'İsabet!'), say('Пушка попала прямо в небесное светило.', 'The cannon hit the heavenly body dead on.', 'Top gök cismini tam on ikiden vurdu.'), 'img/icon/cannon.png'); found('x_cannon', 'is5'); }, 900);
    }
  });

  // day and night, six times in six seconds: rain. Holding the switch three seconds: an eclipse
  let flips = [];
  addEventListener('cc-theme', () => {
    const now = performance.now();
    flips = flips.filter(x => now - x < 6000); flips.push(now);
    if (flips.length >= 6) { flips = []; setWeather('rain'); sfx('splash'); setTimeout(() => setWeather('clear'), 25000);
      toast(say('Дождь!', 'Rain!', 'Yağmur!'), say('Небо не выдержало.', 'The sky could not take it any more.', 'Gökyüzü dayanamadı.'), 'img/icon/hazmat_umbrella.png'); found('x_rain', 'rn3'); }
  });
  const tb = $('#theme-btn');
  if (tb) {
    let hold = 0, eclipsed = false;
    tb.addEventListener('pointerdown', () => { eclipsed = false; hold = setTimeout(() => { eclipsed = true; cls('egg-eclipse', 9000); startEclipse(); sfx('secret');
      toast(say('Затмение', 'Eclipse', 'Tutulma'), say('Солнце и луна встретились.', 'The sun and the moon have met.', 'Güneş ile ay buluştu.'), 'img/icon/dark_crystal.png'); found('x_eclipse', 'ec9'); }, 3000); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => tb.addEventListener(ev, () => clearTimeout(hold)));
    tb.addEventListener('click', e => { if (eclipsed) { e.stopImmediatePropagation(); e.preventDefault(); eclipsed = false; } }, true);
  }

  // leaving the tab: he misses you
  let leftAt = 0, title = document.title;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { leftAt = Date.now(); title = document.title; document.title = say('Титанчик скучает…', 'Titanchik misses you…', 'Titançik seni özledi…'); }
    else {
      document.title = title;
      if (leftAt && Date.now() - leftAt > 30000) { toast(say('Ты вернулся!', 'You came back!', 'Geri döndün!'), say('Титанчик уже начал считать звёзды.', 'Titanchik had started counting stars.', 'Titançik yıldızları saymaya başlamıştı.'), 'img/icon/titanchik.png'); found('x_tab', 'tb2'); }
      leftAt = 0;
    }
  });

  // a random item, ten times in a row
  let randoms = 0;
  addEventListener('hashchange', () => {
    if (location.hash === '#/random') { if (++randoms >= 10) { randoms = 0; found('x_random', 'rf8'); toast(say('Колесо фортуны', 'Wheel of fortune', 'Şans çarkı'), say('Десять случайных подряд. Тебе точно что-то нужно?', 'Ten random ones in a row. Looking for something?', 'Arka arkaya on rastgele. Bir şey mi arıyorsun?'), 'img/icon/biome_locator.png'); } }
    else if (!location.hash.startsWith('#/item/')) randoms = 0;
  });

  // the oldest version on the updates page, five times: the good old days
  let olds = 0;
  addEventListener('click', e => {
    if (!e.target.closest('[data-oldest]')) return;
    if (++olds >= 5) { olds = 0; cls('egg-sepia', 12000); sfx('secret'); found('x_sepia', 'sp1'); }
  });

  // all shards already found earlier: the station may have something to say
  wake();
}
