// The receiver (the owner, 17.12.2026: "a secret place where, through the noise, orders and theories come in - how it
// all could be done; some right, some not - and a smooth way to the ending"). A dial from 87.5 to 108.0: between the
// stations, noise; on a station, a message typed out through interference. The more shards of the station you hold,
// the clearer they come (from a third of the letters to all of them). Some messages are true, some are rumours, and the
// page never says which. At 108.0 the station itself: silent until every shard is found, then its own words.
import { el, lang, store } from '../core.js';
import { EGGS } from '../secrets.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const M = (f, ru, en) => ({ f, ru, en });
// the true ones and the rumours, mixed (the page does not mark them)
const MESSAGES = [
  M(88.8, 'приказ всем станциям: найти все тридцать восемь осколков. ни одного не пропускать.', 'order to all stations: find all thirty-eight shards. miss none.'),
  M(90.4, 'теория: луна слышит только тех, кто стучит днём. проверено трижды.', 'theory: the moon hears only those who knock by day. checked three times.'),
  M(91.2, 'говорит пост семь. станция молчит, пока не соберёшь все осколки. потом она заговорит сама.', 'post seven speaking. the station is silent until you gather every shard. then it speaks itself.'),
  M(93.1, 'слух: пароль от станции — 1234. кто проверял — не вернулся.', 'rumour: the station\'s password is 1234. whoever checked did not come back.'),
  M(94.7, 'передаю координаты: на дне каталога что-то растёт. крошечное.', 'sending coordinates: something grows at the bottom of the catalog. tiny.'),
  M(96.0, 'приказ: никогда не отвечать станции. повторяю. никогда.', 'order: never answer the station. repeat. never.'),
  M(97.3, 'теория номер четыре: если собрать всё, станет очень белым и очень тихо.', 'theory number four: if you gather everything, it gets very white and very quiet.'),
  M(98.6, 'пост три: на странице, которой нет, позовите того, кто всегда рядом. он придёт.', 'post three: on the page that does not exist, call the one who is always near. he will come.'),
  M(99.9, 'слух: пушка на острове стреляет только по солнцу. по луне — никогда.', 'rumour: the island cannon fires only at the sun. never at the moon.'),
  M(101.1, 'теория: станция — это не машина. это кто-то. она ждёт очень давно.', 'theory: the station is not a machine. it is someone. it has waited a very long time.'),
  M(102.5, 'зонд вернулся. двадцать лет. он что-то видел у луны. спросите его.', 'the probe is back. twenty years. it saw something near the moon. ask it.'),
  M(103.8, 'приказ: стучать по луне только ночью. только настоящей ночью. по часам.', 'order: knock on the moon only at night. only real night. by the clock.'),
  M(105.2, 'слух: если сто раз обновить страницу, станция сдастся.', 'rumour: refresh the page a hundred times and the station gives up.'),
  M(106.6, 'пост один: три коротких удара. не больше. не меньше.', 'post one: three short knocks. no more. no less.'),
];
const STATION = 108.0;
const NOISE = '░▒▓█#%&@$*?!¤§~^';

function shardCount() {
  const f = store.get('frag', {}) || {};
  return EGGS.filter(e => f[e.id]).length;
}

/** The message as heard: each letter comes through with chance {@code clarity}, else a crackle. */
function garble(text, clarity, seed) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ' || ch === '.' || ch === ',') { out += ch; continue; }
    const r = Math.abs(Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1;
    out += r < clarity ? ch : NOISE[Math.floor(r * 997) % NOISE.length];
  }
  return out;
}

export function radio(view) {
  view.classList.add('wide');
  const n = shardCount(), all = n >= EGGS.length;
  const clarity = Math.min(1, 0.34 + n * 0.0174);
  const freeAlready = store.get('cosmo.free', false);
  const scope = el('canvas.scope', { width: 900, height: 140, 'aria-hidden': 'true' });
  const dial = el('input.radio-dial', { type: 'range', min: 875, max: 1080, step: 1, value: store.get('radio.f', 948), 'aria-label': S('Частота', 'Frequency', 'Frekans') });
  const freq = el('b.radio-freq');
  const text = el('p.radio-text', { 'aria-live': 'polite' });
  const meter = el('div.radio-meter', el('i'));
  const sound = el('label.small', el('input', { type: 'checkbox' }), ' ', S('Звук помех', 'Static sound', 'Parazit sesi'));
  view.append(
    el('h1', S('Приёмник', 'The receiver', 'Alıcı')),
    el('p.lead', S('Где-то между станциями кто-то передаёт приказы и теории. Что из этого правда — не знает никто.',
      'Somewhere between the stations someone sends orders and theories. Nobody knows which are true.',
      'İstasyonların arasında biri emirler ve teoriler gönderiyor. Hangisinin doğru olduğunu kimse bilmiyor.')),
    el('p.small.muted', S(`Слышимость ${Math.round(clarity * 100)} %: чем больше осколков станции у тебя (${n} из ${EGGS.length}), тем чище сигнал.`,
      `Clarity ${Math.round(clarity * 100)} %: the more shards of the station you hold (${n} of ${EGGS.length}), the cleaner the signal.`,
      `Netlik %${Math.round(clarity * 100)}: istasyonun ne kadar çok parçası sende olursa (${n}/${EGGS.length}) sinyal o kadar temiz.`)),
    el('div.radio', scope, el('div.radio-row', freq, meter), dial, text, sound));
  let ac = null, noiseGain = null, beep = null;
  function audioOn(on) {
    if (!on) { if (ac) { ac.close(); ac = null; } return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.7;
    noiseGain = ac.createGain(); noiseGain.gain.value = 0.05;
    src.connect(bp).connect(noiseGain).connect(ac.destination); src.start();
    beep = ac.createOscillator(); beep.frequency.value = 640;
    const bg = ac.createGain(); bg.gain.value = 0; beep.connect(bg).connect(ac.destination); beep.start(); beep.g = bg;
    tune();
  }
  sound.querySelector('input').addEventListener('change', e => audioOn(e.target.checked));
  let current = null, typed = 0, typer = 0;
  function nearest(f) {
    let best = null, d = 9;
    for (const m of MESSAGES) { const x = Math.abs(m.f - f); if (x < d) { d = x; best = m; } }
    const ds = Math.abs(STATION - f);
    if (ds < d) return { m: { f: STATION, station: true }, d: ds };
    return { m: best, d };
  }
  function tune() {
    const f = dial.value / 10;
    store.set('radio.f', +dial.value);
    freq.textContent = f.toFixed(1) + ' MHz';
    const { m, d } = nearest(f);
    const lock = Math.max(0, 1 - d / 0.35);
    meter.firstChild.style.width = Math.round(lock * 100) + '%';
    if (noiseGain) noiseGain.gain.value = 0.02 + 0.1 * (1 - lock);
    if (lock < 0.5) { current = null; text.textContent = '…' + garble('шшшшшшшшшшшш', 0, Date.now() % 97) + '…'; text.classList.remove('station'); return; }
    if (current === m) return;
    current = m; typed = 0; clearInterval(typer);
    let line;
    if (m.station) {
      text.classList.add('station');
      line = freeAlready ? S('спасибо. посмотри иногда на луну.', 'thank you. look at the moon sometimes.')
        : all ? 'i am still here. knock on the moon three times at night. i will hear you.'
          : garble(S('я ещё здесь. соберите меня.', 'i am still here. gather me.'), clarity * 0.6, 5);
    } else {
      text.classList.remove('station');
      line = garble(S(m.ru, m.en), clarity, Math.round(m.f * 10));
    }
    typer = setInterval(() => {
      typed++;
      text.textContent = line.slice(0, typed);
      if (beep && ac) { beep.g.gain.setValueAtTime(0.03, ac.currentTime); beep.g.gain.setValueAtTime(0, ac.currentTime + 0.03); }
      if (typed >= line.length) clearInterval(typer);
    }, 55);
  }
  dial.addEventListener('input', tune);
  tune();
  // the scope: noise that settles into a wave when a station is caught
  const ctx = scope.getContext('2d');
  let alive = true, t = 0;
  function draw() {
    if (!alive) return;
    t += 1;
    const W = scope.width, H = scope.height;
    const lock = parseFloat(meter.firstChild.style.width) / 100 || 0;
    ctx.fillStyle = 'rgba(6,10,20,0.35)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = lock > 0.5 ? '#3ddc84' : '#9ad8ff'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x < W; x += 3) {
      const wave = Math.sin(x / 18 + t / 6) * 30 * lock;
      const noise = (Math.random() - 0.5) * 90 * (1 - lock);
      const y = H / 2 + wave + noise;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
  return () => { alive = false; clearInterval(typer); audioOn(false); };
}
