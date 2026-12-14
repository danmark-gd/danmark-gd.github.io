// Hidden things. The site never mentions them; the owner has the list.
import { $, el, t, lang, toast, achieve, reduced, rand } from './core.js';
import { moonRect } from './sky.js';

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const say = (ru, en, tr) => ({ ru, en, tr })[lang()] || en;

// ------------------------------------------------------------------ sounds: a tiny synth, no files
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

// ------------------------------------------------------------------ the eggs
function petals(seconds = 8) {
  if (reduced()) return;
  const end = performance.now() + seconds * 1000;
  const tick = () => {
    if (performance.now() > end) return;
    const p = el('i.petal');
    p.style.left = rand(0, innerWidth) + 'px';
    p.style.setProperty('--dx', rand(-120, 120) + 'px');
    p.style.setProperty('--rot', rand(200, 900) + 'deg');
    p.style.animationDuration = rand(4, 8) + 's';
    p.style.opacity = rand(0.6, 1);
    document.body.append(p);
    setTimeout(() => p.remove(), 8500);
    setTimeout(tick, 90);
  };
  tick();
}

function nightVision() {
  document.documentElement.classList.add('night-vision');
  setTimeout(() => document.documentElement.classList.remove('night-vision'), 10000);
}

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
    box.style.background = `rgba(8, 6, 20, ${0.35 + (10 - moons) * 0.06})`;
    if (moons <= 0) {
      clearInterval(timer);
      msg.textContent = say('Утро!', 'Morning!', 'Sabah oldu!');
      setTimeout(() => {
        document.documentElement.setAttribute('data-theme', 'light');
        try { localStorage.setItem('cc.theme', 'light'); } catch (e) { /* fine */ }
        dispatchEvent(new Event('cc-theme'));
        box.style.background = 'rgba(255, 244, 200, 0.6)';
        achieve('h_sleep');
        setTimeout(() => box.remove(), 900);
      }, 700);
    }
  }, 1000);
  box.addEventListener('click', () => { clearInterval(timer); box.remove(); });
}

export function initEggs({ meteorShower }) {
  let keys = [], typed = '';
  addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    keys.push(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    keys = keys.slice(-10);
    if (KONAMI.every((k, i) => keys[i] === k)) {
      keys = [];
      meteorShower();
      toast(say('Звездопад!', 'Star shower!', 'Yıldız yağmuru!'), say('Загадай желание.', 'Make a wish.', 'Bir dilek tut.'), 'img/icon/starfall_signal.png');
      achieve('h_starfall');
    }
    if (typing || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-16);
    if (typed.endsWith('cosmo') || typed.endsWith('hear')) {
      typed = '';
      const d = playMorse('hear', 0.06, 700);
      setTimeout(() => playMorse('i hear you', 0.06, 520), d * 1000 + 600);
      toast('·– ·· ·–··', say('Станция ответила… тебе и только тебе.', 'The station answered… you, and only you.', 'İstasyon cevap verdi… sana, sadece sana.'), 'img/icon/communicator.png');
      achieve('h_cosmo');
      setTimeout(() => (location.hash = '#/cosmo'), 2500);
    } else if (typed.endsWith('markmwz')) {
      typed = '';
      nightVision();
      toast('MarkMWZ', say('Тотем: ночное зрение на 10 секунд.', 'Totem: night vision for 10 seconds.', 'Totem: 10 saniye gece görüşü.'), 'img/icon/figurine_titan.png');
      achieve('h_totem');
    } else if (typed.endsWith('danmarkgd2050')) {
      typed = '';
      petals(9);
      toast('gg, Cosmo the seedrian.', say('Вишнёвый великан вырос.', 'The cherry giant has grown.', 'Kiraz devi büyüdü.'), 'img/icon/radiant_sapling.png');
      achieve('h_cherry');
    } else if (typed.endsWith('gg')) {
      // nothing: "gg" alone is too common; it only counts at the end of danmarkgd2050
    }
  });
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
      toast(say('Треугольник, круг, квадрат', 'Triangle, circle, square', 'Üçgen, daire, kare'), say('…и снова вместе.', '…and together again.', '…ve yine bir arada.'), 'assets/emblem.svg');
      achieve('h_mark');
    }
  });
  // the moon at night
  const mb = document.getElementById('moon-btn');
  if (mb) mb.addEventListener('click', sleepOnMoon);
}
