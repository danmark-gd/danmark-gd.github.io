// Zondik (Зондик): the site's companion (the owner, 17.12.2026: "a companion you can turn on for the site, who tells about
// the mod's features; over everything, he can do things, open things on the site; you can ask him, he moves, can be
// dragged; jokes a little; reads everything aloud like a narrator - and then: satisfied? hey, do you hear me? - and when
// fed up, he falls asleep; animations: glasses and a book, sleeping, laughing, thinking; teach him to think and to search
// the internet"). Our own character: a little probe the cosmic cannon shot into space twenty years ago, back now.
// The brain: answers at once from the mod's book of facts (book.js, the 2.17.0 book) and a set of deeds; with the brain
// switched on, a small neural network in the browser (zond-brain.js: Titanchik's brain 1.2 taught to be Zondik) answers
// with the same facts, and can think first. The internet: Wikipedia, only when asked.
import { el, lang, store } from './core.js';
import { sfx } from './audio.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const PX = 2, SIZE = 48;
let started = false;

// ------------------------------------------------------------------ the picture
const C = {
  metal: '#d9dde8', metal2: '#aab0c4', rim: '#5d6378', hi: '#ffffff', screen: '#1b1736', eye: '#9ad8ff', eye2: '#e8fbff',
  panel: '#2b4f9c', cell: '#5c8be0', rod: '#8a90a6', bulbOn: '#3ddc84', bulbRed: '#ff5470', bulbOff: '#4a4f60',
  book: '#7a3b2e', page: '#f6f1e3', glass: '#2a2a33', flame: '#ffd23f', flame2: '#ff7a3d',
};
function draw(g, st, t) {
  g.clearRect(0, 0, SIZE, SIZE);
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const cx = 24, cy = 24 + (st.sleep ? 1 : Math.round(Math.sin(t * 2.2) * 1.2)) + (st.laugh ? (Math.round(t * 20) % 2) : 0);
  const sx = st.shake ? Math.round(Math.sin(t * 40)) : 0;
  const flap = st.sleep ? 3 : st.wave ? Math.round(Math.sin(t * 14) * 3) : Math.round(Math.sin(t * 3) * 1);
  // solar panels and their rods
  for (const side of [-1, 1]) {
    const px = side < 0 ? cx - 21 + sx : cx + 12 + sx, py = cy - 5 + (side < 0 ? flap : -flap * (st.wave ? 1 : 0) + (st.sleep ? 3 : 0));
    R(side < 0 ? cx - 12 + sx : cx + 9 + sx, cy, 3, 1, C.rod);
    R(px, py, 9, 10, C.panel);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R(px + 1 + i * 3, py + 1 + j * 3, 2, 2, C.cell);
  }
  // the body: a ball with a rim and a shine
  for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
    const d = x * x + y * y;
    if (d > 85) continue;
    R(cx + x + sx, cy + y, 1, 1, d > 66 ? C.rim : (x + y < -6 ? C.metal : C.metal2));
  }
  R(cx - 6 + sx, cy - 6, 3, 2, C.hi);
  // the antenna and its light
  R(cx + sx, cy - 13, 1, 4, C.rod);
  const bulb = st.sleep ? C.bulbOff : (Math.floor(t * 2) % 2 ? C.bulbOn : (st.think ? C.eye : C.bulbRed));
  R(cx - 1 + sx, cy - 15, 3, 2, bulb);
  // the face screen
  R(cx - 6 + sx, cy - 4, 13, 8, C.screen);
  const blink = !st.sleep && (Math.floor(t * 10) % 37 === 0);
  const ex1 = cx - 4 + sx, ex2 = cx + 2 + sx, ey = cy - 2;
  if (st.sleep || blink) { R(ex1, ey + 1, 3, 1, C.eye); R(ex2, ey + 1, 3, 1, C.eye); }
  else if (st.laugh || st.happy) { R(ex1, ey + 1, 1, 1, C.eye); R(ex1 + 1, ey, 1, 1, C.eye); R(ex1 + 2, ey + 1, 1, 1, C.eye); R(ex2, ey + 1, 1, 1, C.eye); R(ex2 + 1, ey, 1, 1, C.eye); R(ex2 + 2, ey + 1, 1, 1, C.eye); }
  else if (st.think) { R(ex1 + 1, ey - 1, 2, 2, C.eye); R(ex2 + 1, ey - 1, 2, 2, C.eye); }
  else if (st.surprised) { R(ex1, ey - 1, 3, 3, C.eye2); R(ex2, ey - 1, 3, 3, C.eye2); }
  else { R(ex1, ey, 2, 2, C.eye2); R(ex2, ey, 2, 2, C.eye2); R(ex1 + (st.look || 0), ey, 1, 1, C.eye); R(ex2 + (st.look || 0), ey, 1, 1, C.eye); }
  // the mouth
  const talk = st.talking && Math.floor(t * 12) % 2;
  if (st.laugh) R(cx - 2 + sx, cy + 1, 5, 2, C.eye);
  else if (!st.sleep) R(cx - 1 + sx, cy + 2 - (talk ? 1 : 0), 3, talk ? 2 : 1, C.eye);
  // glasses
  if (st.glasses) {
    for (const x0 of [ex1 - 1, ex2 - 1]) { R(x0, ey - 1, 5, 1, C.glass); R(x0, ey + 3, 5, 1, C.glass); R(x0, ey - 1, 1, 5, C.glass); R(x0 + 4, ey - 1, 1, 5, C.glass); }
    R(ex1 + 4, ey, 2, 1, C.glass);
  }
  // a book held in front, its pages turning
  if (st.book) {
    const by = cy + 6;
    R(cx - 8 + sx, by, 17, 8, C.book);
    R(cx - 7 + sx, by + 1, 7, 6, C.page); R(cx + 1 + sx, by + 1, 7, 6, C.page);
    for (let i = 0; i < 3; i++) { R(cx - 6 + sx, by + 2 + i * 2, 5, 1, '#b9b2a0'); R(cx + 2 + sx, by + 2 + i * 2, 5, 1, '#b9b2a0'); }
    const flip = Math.floor(t * 1.5) % 4;
    if (flip === 0) R(cx + sx, by - 1, 1, 9, C.page);
  }
  // a little flame while flying
  if (st.fly) { R(cx - 1 + sx, cy + 10, 3, 2, C.flame); R(cx + sx, cy + 12, 1, 2 + (Math.floor(t * 20) % 2), C.flame2); }
}

// ------------------------------------------------------------------ the routes he can open
const ROUTES = [
  ['#/', /главн|домой|начал|home/], ['#/play', /игр|мини.?игр|game/], ['#/wiki', /вики|предмет|wiki|item/], ['#/weapons', /оружи|weapon/],
  ['#/mobs', /моб|существ|mob/], ['#/biomes', /биом|biome/], ['#/enchants', /чар|зачаров|enchant/], ['#/effects', /эффект|effect/],
  ['#/commands', /команд|command/], ['#/guide', /справочн|гайд|guide/], ['#/updates', /обновлен|что нового|update/],
  ['#/titanchik', /титанчик|titanchik/], ['#/workshop', /мастерск|workshop/], ['#/ai', /лаборатор|\bии\b|ai lab/],
  ['#/launcher', /лаунчер|launcher/], ['#/world', /космическ.{0,3} мир|мир в браузере|майнкрафт в браузере|cosmic world/],
  ['#/achievements', /достижен|achievement/], ['#/download', /скача|download/], ['#/authors', /автор|author/], ['#/radio', /приёмник|приемник|радио|receiver/],
];
const JOKES = [
  ['Почему зонд не боится темноты? У него было двадцать лет тренировки в космосе.', 'Why is a probe not afraid of the dark? Twenty years of practice in space.'],
  ['Крипер пришёл на вечеринку. Вечеринка была отличной. Недолго.', 'A creeper came to the party. The party was a blast. Briefly.'],
  ['Сколько титанов нужно, чтобы вкрутить лампочку? Ни одного: они поднимают дом к солнцу.', 'How many titans to change a light bulb? None: they lift the house to the sun.'],
  ['Я считал звёзды в космосе, но сбился на третьей тысяче. Пришлось вернуться.', 'I counted the stars in space but lost count at three thousand. Had to come back.'],
  ['Метеорит упал на сервер. Сервер не обиделся: он и так горел от пушки.', 'A meteorite fell on the server. The server did not mind: the cannon had it burning anyway.'],
];
const NAG_PAGES = /^#\/(play|titanchik|achievements|guide|ai|world|launcher)/;

// ------------------------------------------------------------------ the companion
export function startZond(greet = false) {
  if (started) return;
  started = true;
  const user = store.get('user', {}) || {};
  const you = user.name || '';
  const formal = !!user.formal;
  const T = (ty, vy) => (formal ? vy : ty);
  const cv = el('canvas.zond-cv', { width: SIZE, height: SIZE, 'aria-hidden': 'true' });
  const bubble = el('div.zond-say', { role: 'status', 'aria-live': 'polite', hidden: true });
  const cloud = el('div.zond-cloud', { hidden: true });
  const zz = el('div.zond-zz', { hidden: true }, 'z z Z');
  const btn = el('button.zond', { type: 'button', 'aria-label': S('Зондик — компаньон сайта. Нажми, чтобы поговорить', 'Zondik, the site\'s companion. Click to talk', 'Zondik') }, cv, zz);
  const log = el('div.zond-log');
  const input = el('input.zond-in', { type: 'text', placeholder: S('Спроси Зондика…', 'Ask Zondik…', 'Zondik\'e sor…'), 'aria-label': S('Вопрос Зондику', 'A question for Zondik', 'Zondik\'e soru') });
  const send = el('button.btn.small', { type: 'button' }, S('Спросить', 'Ask', 'Sor'));
  const brainBtn = el('button.btn.small.ghost', { type: 'button' });
  const thinkBtn = el('button.btn.small.ghost', { type: 'button' });
  const voiceBtn = el('button.btn.small.ghost', { type: 'button' });
  const panel = el('div.zond-panel', { hidden: true, role: 'dialog', 'aria-label': S('Зондик', 'Zondik', 'Zondik') },
    el('div.zond-head', el('b', S('Зондик', 'Zondik', 'Zondik')), el('span.small.muted', S('зонд из космической пушки', 'a probe from the cosmic cannon', 'kozmik topun sondası')),
      el('button.zond-x', { type: 'button', 'aria-label': S('Закрыть', 'Close', 'Kapat'), onclick: () => (panel.hidden = true) }, '×')),
    log,
    el('div.zond-row', input, send),
    el('div.zond-tools',
      el('button.btn.small.ghost', { type: 'button', onclick: () => doDeed('read') }, S('Читать страницу', 'Read the page', 'Sayfayı oku')),
      el('button.btn.small.ghost', { type: 'button', onclick: () => hint() }, S('Подсказка', 'A hint', 'İpucu')),
      el('button.btn.small.ghost', { type: 'button', onclick: () => joke() }, S('Шутка', 'A joke', 'Şaka')),
      thinkBtn, brainBtn, voiceBtn,
      el('button.btn.small.ghost', { type: 'button', onclick: () => { sleep(); panel.hidden = true; } }, S('Спать', 'Sleep', 'Uyu')),
      el('button.btn.small.ghost', { type: 'button', onclick: () => stopZond() }, S('Выключить', 'Turn off', 'Kapat'))));
  const root = el('div#zond', btn, bubble, cloud, panel);
  document.body.append(root);
  const g = cv.getContext('2d');
  const st = { sleep: false, talking: false, think: false, glasses: false, book: false, laugh: false, happy: false, wave: false, fly: false, surprised: false, shake: false, look: 0 };
  // where he floats (the corner by default; he remembers where he was dragged)
  const pos = store.get('zond.pos', null) || { x: innerWidth - 150, y: innerHeight - 170 };
  let x = pos.x, y = pos.y, tx = x, ty = y, alive = true, lastAct = performance.now();
  const clampPos = () => { tx = Math.max(4, Math.min(innerWidth - 100, tx)); ty = Math.max(4, Math.min(innerHeight - 110, ty)); };
  clampPos(); x = tx; y = ty;
  function place() {
    root.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    const left = x > innerWidth / 2;
    root.classList.toggle('left', left);
    root.classList.toggle('up', y > innerHeight / 2);
    // keep the bubble, the cloud and the panel inside the screen (on a phone they are wider than the room beside him)
    for (const n of [bubble, cloud, panel]) {
      if (n.hidden) continue;
      n.style.translate = '0 0';
      const r = n.getBoundingClientRect();
      let dx = 0;
      if (r.right > innerWidth - 8) dx = innerWidth - 8 - r.right;
      if (r.left + dx < 8) dx = 8 - r.left;
      if (dx) n.style.translate = `${Math.round(dx)}px 0`;
    }
  }
  function frame(now) {
    if (!alive) return;
    const dx = tx - x, dy = ty - y;
    st.fly = Math.hypot(dx, dy) > 3;
    x += dx * 0.12; y += dy * 0.12;
    place();
    draw(g, st, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // dragging
  let drag = null;
  btn.addEventListener('pointerdown', e => { drag = { sx: e.clientX, sy: e.clientY, x0: tx, y0: ty, moved: false }; btn.setPointerCapture(e.pointerId); });
  btn.addEventListener('pointermove', e => {
    if (!drag) return;
    const mx = e.clientX - drag.sx, my = e.clientY - drag.sy;
    if (Math.abs(mx) + Math.abs(my) > 6) drag.moved = true;
    if (drag.moved) { tx = drag.x0 + mx; ty = drag.y0 + my; clampPos(); x = tx; y = ty; }
  });
  btn.addEventListener('pointerup', () => {
    if (!drag) return;
    const moved = drag.moved; drag = null;
    if (moved) { store.set('zond.pos', { x: tx, y: ty }); say(S('Вжух! Мне тут нравится.', 'Whoosh! I like it here.', 'Vuuş! Burası güzel.'), 2200); return; }
    if (st.sleep) { wake(); return; }
    panel.hidden = !panel.hidden;
    if (!panel.hidden) setTimeout(() => input.focus(), 30);
  });
  addEventListener('resize', () => { clampPos(); });

  // ---------------------------------------------------------------- talking
  let sayTimer = 0, speaking = null;
  const voiceOn = () => store.get('zond.voice', false);
  function speak(text, onend) {
    if (!('speechSynthesis' in window)) { if (onend) onend(); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\[\[[^\]]*\]\]/g, ''));
    u.lang = lang() === 'ru' ? 'ru-RU' : lang() === 'tr' ? 'tr-TR' : 'en-US';
    const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith(u.lang.slice(0, 2)));
    if (v) u.voice = v;
    u.rate = 1.05; u.pitch = 1.25;
    u.onend = () => { speaking = null; st.talking = false; if (onend) onend(); };
    u.onerror = () => { speaking = null; st.talking = false; if (onend) onend(); };
    speaking = u; st.talking = true;
    speechSynthesis.speak(u);
  }
  function say(text, ms = 0, opts = {}) {
    clearTimeout(sayTimer);
    bubble.hidden = false;
    bubble.textContent = text;
    st.talking = true;
    if (voiceOn() && !opts.silent) speak(text);
    const dur = ms || Math.min(9000, 1800 + text.length * 45);
    sayTimer = setTimeout(() => { bubble.hidden = true; if (!speaking) st.talking = false; }, dur);
    sfx('tick');
  }
  function addLog(who, text) {
    log.append(el('p.' + who, text));
    while (log.children.length > 30) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  function reply(text) {
    const deeds = [...text.matchAll(/\[\[([a-z]+)(?::([^\]]*))?\]\]/g)];
    const clean = text.replace(/\[\[[^\]]*\]\]/g, '').trim();
    if (clean) { addLog('him', clean); say(clean); }
    for (const [, kind, arg] of deeds) doDeed(kind, arg);
  }
  function mood(k, ms = 2500) { st[k] = true; setTimeout(() => (st[k] = false), ms); }

  // ---------------------------------------------------------------- deeds
  let reading = false;
  function doDeed(kind, arg) {
    if (kind === 'open') { const r = ROUTES.find(([h]) => h === '#/' + (arg || '').replace(/^#?\/?/, '')) || ROUTES.find(([h]) => h.slice(2) === arg); if (r) go(r[0]); else if (arg) go('#/' + arg); }
    else if (kind === 'read') readPage();
    else if (kind === 'search') web(arg || '');
    else if (kind === 'sleep') sleep();
    else if (kind === 'glasses') mood('glasses', 6000);
    else if (kind === 'laugh') { mood('laugh', 1800); sfx('jump'); }
  }
  function go(hash) {
    st.wave = true; setTimeout(() => (st.wave = false), 900);
    location.hash = hash;
    // fly to the top of the page, to look at what opened
    tx = Math.min(innerWidth - 110, Math.max(innerWidth * 0.55, 300)); ty = 90; clampPos();
    setTimeout(() => { tx = pos.x; ty = pos.y; const p = store.get('zond.pos', null); if (p) { tx = p.x; ty = p.y; } clampPos(); }, 3200);
  }
  function sleep() {
    if (speaking) speechSynthesis.cancel();
    st.sleep = true; st.book = false; st.glasses = false; zz.hidden = false; bubble.hidden = true;
  }
  function wake() {
    st.sleep = false; zz.hidden = true;
    mood('surprised', 1200);
    say(S('А? Что? Я не спал! Я… заряжал панели.', 'Huh? What? I was not asleep! I was… charging my panels.', 'Ha? Uyumuyordum! Panellerimi şarj ediyordum.'));
  }
  // reading the page aloud, a paragraph at a time, the paragraph lit up
  function readPage() {
    if (!('speechSynthesis' in window)) { say(S('Твой браузер не умеет говорить. Жаль!', 'Your browser cannot speak. Pity!', 'Tarayıcın konuşamıyor.')); return; }
    const view = document.getElementById('view');
    const parts = [...view.querySelectorAll('h1, h2, h3, p, li')].filter(n => n.offsetParent && n.textContent.trim().length > 1).slice(0, 60);
    if (!parts.length) { say(S('Тут нечего читать.', 'There is nothing to read here.', 'Okunacak bir şey yok.')); return; }
    reading = true;
    st.glasses = true; st.book = true; st.sleep = false; zz.hidden = true;
    say(S('Надеваю очки. Читаю!', 'Glasses on. Reading!', 'Gözlükler takıldı. Okuyorum!'), 1600, { silent: true });
    let i = 0;
    const next = () => {
      document.querySelectorAll('.zond-reading').forEach(n => n.classList.remove('zond-reading'));
      if (!reading || i >= parts.length) { done(); return; }
      const n = parts[i++];
      n.classList.add('zond-reading');
      n.scrollIntoView({ block: 'center', behavior: 'smooth' });
      speak(n.textContent.trim().slice(0, 600), next);
    };
    setTimeout(next, 600);
    function done() {
      reading = false; st.book = false;
      setTimeout(() => (st.glasses = false), 1500);
      say(S('Всё прочитал. Доволен?', 'Done reading. Satisfied?', 'Okudum. Memnun musun?'), 3500);
      waitForYou(() => {
        say(S('Эй, ты слышишь меня?', 'Hey, do you hear me?', 'Hey, beni duyuyor musun?'), 3500);
        waitForYou(() => { say(S('Всё, задолбался… сплю.', 'That\'s it, I\'m fed up… sleeping.', 'Tamam, bıktım… uyuyorum.'), 2500); setTimeout(sleep, 2600); }, 7000);
      }, 7000);
    }
  }
  function waitForYou(then, ms) {
    const t0 = lastAct;
    setTimeout(() => { if (lastAct === t0) then(); else say(S('Вот и славно!', 'Good!', 'Güzel!'), 1800); }, ms);
  }
  // the internet: Wikipedia only, and only when asked
  async function web(q) {
    q = q.trim();
    if (!q) return;
    st.think = true; cloud.hidden = false; cloud.textContent = S('ищу в Википедии…', 'searching Wikipedia…', 'Vikipedi\'de arıyorum…');
    const base = lang() === 'ru' ? 'https://ru.wikipedia.org' : lang() === 'tr' ? 'https://tr.wikipedia.org' : 'https://en.wikipedia.org';
    try {
      const sr = await fetch(`${base}/w/api.php?action=query&list=search&srlimit=1&format=json&origin=*&srsearch=${encodeURIComponent(q)}`).then(r => r.json());
      const hit = sr.query && sr.query.search && sr.query.search[0];
      if (!hit) throw new Error('none');
      const sm = await fetch(`${base}/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`).then(r => r.json());
      const text = (sm.extract || '').split(/(?<=[.!?])\s/).slice(0, 2).join(' ');
      const url = sm.content_urls && sm.content_urls.desktop && sm.content_urls.desktop.page;
      addLog('him', `${S('Википедия', 'Wikipedia', 'Vikipedi')}: ${sm.title}. ${text}`);
      if (url) log.append(el('p.him', el('a', { href: url, target: '_blank', rel: 'noopener' }, S('Открыть статью', 'Open the article', 'Makaleyi aç'))));
      say(`${sm.title}: ${text}`);
    } catch (e) {
      say(S('В Википедии не нашёл. Или интернет спит.', 'Nothing on Wikipedia. Or the internet is asleep.', 'Vikipedi\'de yok.'));
    } finally { st.think = false; cloud.hidden = true; }
  }
  async function hint() {
    const h = await import('./hints.js').then(m => m.randomHint()).catch(() => null);
    if (!h) { reply(S('Загадки появятся, когда найдёшь первый секрет. Ищи!', 'Riddles come once you find your first secret. Look!', 'İlk sırrı bulunca bilmeceler gelir.')); return; }
    st.surprised = true; setTimeout(() => (st.surprised = false), 900);
    reply(S('Загадка, шёпотом: ', 'A riddle, in a whisper: ', 'Bir bilmece, fısıltıyla: ') + h);
  }
  function joke() { const j = JOKES[Math.floor(Math.random() * JOKES.length)]; reply(S(j[0], j[1], j[1]) + ' [[laugh]]'); }

  // ---------------------------------------------------------------- the brain
  const thinking = () => store.get('zond.think', false), neural = () => store.get('zond.brain', false);
  function labels() {
    brainBtn.textContent = neural() ? S('Мозг: нейросеть', 'Brain: network', 'Beyin: ağ') : S('Мозг: справка', 'Brain: guide', 'Beyin: rehber');
    thinkBtn.textContent = thinking() ? S('Думать: да', 'Think: on', 'Düşün: açık') : S('Думать: нет', 'Think: off', 'Düşün: kapalı');
    voiceBtn.textContent = voiceOn() ? S('Голос: вкл', 'Voice: on', 'Ses: açık') : S('Голос: выкл', 'Voice: off', 'Ses: kapalı');
  }
  labels();
  thinkBtn.addEventListener('click', () => { store.set('zond.think', !thinking()); labels(); });
  voiceBtn.addEventListener('click', () => { store.set('zond.voice', !voiceOn()); labels(); if (!voiceOn() && 'speechSynthesis' in window) speechSynthesis.cancel(); });
  brainBtn.addEventListener('click', async () => {
    if (neural()) { store.set('zond.brain', false); labels(); return; }
    store.set('zond.brain', true); labels();
    addLog('him', S('Включаю нейросеть. Она весит около полугигабайта и скачается один раз — потом работает без интернета.',
      'Switching the network on. It weighs about half a gigabyte and downloads once; then it works offline.', 'Ağı açıyorum. Yarım gigabayt kadar, bir kez iner.'));
    loadBrain();
  });
  let brain = null, brainLoading = null;
  function loadBrain() {
    if (brainLoading) return brainLoading;
    st.think = true; cloud.hidden = false;
    brainLoading = import('./zond-brain.js').then(m => m.loadBrain(p => { cloud.textContent = S('скачиваю мозг: ', 'downloading the brain: ', 'beyin iniyor: ') + Math.round(p * 100) + '%'; }))
      .then(b => { if (!alive) { try { b.exit(); } catch (e) { /* fine */ } return null; } brain = b; addLog('him', S('Нейросеть готова. Спрашивай!', 'The network is ready. Ask!', 'Ağ hazır. Sor!')); return b; })
      .catch(e => { addLog('him', S('Не вышло включить нейросеть: ', 'Could not start the network: ', 'Ağ açılamadı: ') + (e && e.message || e)); store.set('zond.brain', false); labels(); brainLoading = null; return null; })
      .finally(() => { st.think = false; cloud.hidden = true; });
    return brainLoading;
  }
  let book = null;
  const getBook = () => book || (book = Promise.all([import('./book.js'), fetch('data/kb/kb_zond.json').then(r => r.json())]).then(([m, kb]) => new m.Book(kb)));

  // what he answers without the network: deeds first, then the book of facts
  function quick(q) {
    const s = q.toLowerCase().replace(/ё/g, 'е');
    if (/(найди|поищи|загугли|search).{0,20}(интернет|википед|wiki|web)|^(найди в интернете|что такое .+ в википедии)/.test(s)) {
      const what = q.replace(/^.*?(?:в интернете|в википедии|на википедии|in wikipedia|on the web|online)\s*/i, '').replace(/^(найди|поищи)\s*/i, '');
      return S('Ищу в Википедии: ', 'Searching Wikipedia: ', 'Vikipedi: ') + what + ` [[search:${what}]]`;
    }
    if (/^(открой|покажи|перейди|отведи|давай|хочу (в|на|посмотреть)|open|show|go to|take me)/.test(s)) {
      for (const [h, re] of ROUTES) if (re.test(s)) return S('Лечу туда!', 'On my way!', 'Gidiyorum!') + ` [[open:${h.slice(2)}]]`;
    }
    if (/прочитай|читай|озвучь|read (the )?page|read aloud/.test(s)) return S('Читаю!', 'Reading!', 'Okuyorum!') + ' [[read]]';
    if (/^(спи|усни|иди спать|sleep)/.test(s)) return S('Хр-р-р…', 'Zzz…', 'Hırr…') + ' [[sleep]]';
    if (/очки/.test(s)) return S('Так лучше видно.', 'I see better now.', 'Böyle daha iyi.') + ' [[glasses]]';
    if (/шутк|пошути|анекдот|рассмеши|joke/.test(s)) { const j = JOKES[Math.floor(Math.random() * JOKES.length)]; return S(j[0], j[1], j[1]) + ' [[laugh]]'; }
    if (/подсказ|где пасхал|секрет|hint/.test(s)) { hint(); return ''; }
    if (/^(кто ты|ты кто|как тебя зовут|who are you|what.s your name)/.test(s))
      return S('Я Зондик — маленький зонд. Двадцать лет назад меня запустили из космической пушки, а теперь я вернулся и живу на этом сайте.',
        'I am Zondik, a little probe. Twenty years ago the cosmic cannon shot me into space; now I am back and I live on this site.', 'Ben Zondik, küçük bir sonda.');
    if (/что ты умеешь|помоги|what can you do|help/.test(s))
      return S('Открываю разделы («открой игры»), читаю страницы вслух («прочитай страницу»), ищу в справке мода и в Википедии («найди в интернете луну»), загадываю загадки про секреты (ответов не скажу!) и шучу.',
        'I open pages ("open the games"), read pages aloud ("read the page"), look things up in the mod\'s guide and on Wikipedia ("search the internet for the moon"), give riddles about the secrets (never the answers!) and tell jokes.', 'Sayfa açarım, sesli okurum, ararım.');
    if (/^(привет|здравствуй|хай|hi|hello|hey)/.test(s)) return S(`Привет${you ? ', ' + you : ''}! Давно не виделись. Двадцать лет, если точно.`, `Hi${you ? ', ' + you : ''}! Long time no see. Twenty years, to be exact.`, 'Merhaba!');
    // 17.12.2026, the brain test: these his network got wrong or dull, so they have their own answers
    if (/(кто|кем) (тебя|ты) (созда|сдела|придума|написа)|твой (создатель|автор)|who (made|created|built) you/.test(s))
      return S('Меня сделал Создатель — DanmarkGD2050, Даня, автор мода Cosmic Cannon (вместе с Эге). Это он двадцать лет назад запустил меня из космической пушки.',
        'The Creator made me: DanmarkGD2050, Danya, the author of Cosmic Cannon (with Ege). He is the one who shot me out of the cosmic cannon twenty years ago.', 'Beni Yaratıcı yaptı: DanmarkGD2050.');
    if (/(титанчик|titanchik)/.test(s) && /(думаешь|кто так|кто он|брат|знаешь|think|who is)/.test(s))
      return S('Титанчик — мой старший брат: живёт в игре и знает мод от и до. Меня собрали из его мозга и переучили быть Зондиком. Он умнее, зато я летаю!',
        'Titanchik is my big brother: he lives in the game and knows the mod inside out. I was made from his brain and retaught to be Zondik. He is smarter, but I can fly!', 'Titançik benim ağabeyim.');
    if (/(скучно|поиграем|поиграть|во что поиграть|bored|let.?s play)/.test(s))
      return S('Скучно? Пошли в игры — их тут больше тридцати! Лечу показывать.', 'Bored? Let us go to the games, there are over thirty! Flying there.', 'Sıkıldın mı? Oyunlara gidelim!') + ' [[open:play]] [[laugh]]';
    if (/(код мода|исходн|source code)/.test(s)) return S('Код мода я не даю никогда. Зато могу рассказать, как что работает в игре.', 'I never give the mod\'s code. But I can tell you how things work in the game.', 'Kodu vermem.');
    return null;
  }
  async function ask(q) {
    lastAct = performance.now();
    addLog('you', q);
    const direct = quick(q);
    if (direct !== null) { if (direct) reply(direct); return; }
    st.think = true; cloud.hidden = false;
    cloud.textContent = S('ищу в справке мода…', 'looking in the mod\'s guide…', 'rehbere bakıyorum…');
    let facts = [];
    try { const b = await getBook(); facts = b.pick(q) || []; } catch (e) { facts = []; }
    const texts = facts.map(f => (typeof f === 'string' ? f : f.text)).filter(Boolean).slice(0, 3);
    // (1.0.0: the first question used to wait for the whole half gigabyte; now the brain goes on downloading by itself
    // and this answer comes from the guide at once)
    if (neural() && !brain) loadBrain();
    if (neural() && brain) {
      cloud.textContent = thinking() ? S('думаю…', 'thinking…', 'düşünüyorum…') : S('отвечаю…', 'answering…', 'cevaplıyorum…');
      let thought = '';
      try {
        const out = await brain.answer(q, texts, {
          think: thinking(),
          onThought: t => { thought = t; cloud.textContent = t.slice(-140); },
          onText: t => { bubble.hidden = false; bubble.textContent = t.replace(/\[\[[^\]]*\]\]/g, ''); st.talking = true; },
        });
        if (thought) addLog('thought', S('Мысли: ', 'Thoughts: ', 'Düşünceler: ') + thought.trim());
        st.think = false; cloud.hidden = true;
        reply(out || S('Хм. Не знаю.', 'Hm. I do not know.', 'Bilmiyorum.'));
        return;
      } catch (e) { addLog('him', S('Нейросеть споткнулась, отвечаю по справке.', 'The network tripped; answering from the guide.', 'Ağ tökezledi.')); }
    }
    st.think = false; cloud.hidden = true;
    if (texts.length) reply(texts[0]);
    else reply(S('Не знаю. Попробуй спросить про руды, рецепты, титанов — или «найди в интернете …».', 'I do not know. Ask about ores, recipes, titans, or "search the internet for …".', 'Bilmiyorum.'));
  }
  const submit = () => { const q = input.value.trim(); if (!q) return; input.value = ''; ask(q); };
  send.addEventListener('click', submit);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });

  // ---------------------------------------------------------------- when you go quiet on some pages, he nags
  const touch = () => { lastAct = performance.now(); nagStep = 0; };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, touch, { passive: true }));
  let nagStep = 0, nagAt = 0;
  const NAG = () => [
    S('Чем ты там так долго занимаешься?', 'What are you doing there so long?', 'Orada bu kadar uzun ne yapıyorsun?'),
    S('Эй, ты! Да, именно ты. Слышишь меня прямо сейчас?', 'Hey, you! Yes, you. Do you hear me right now?', 'Hey, sen! Evet, sen. Beni duyuyor musun?'),
    S('Ответь. Алло. Ответь!', 'Answer. Hello. Answer!', 'Cevap ver. Alo!'),
    store.get('cosmo.free', false) ? S('Ты даже Космо спас… а со мной поговорить не можешь?', 'You even saved Cosmo… and you cannot talk to me?', 'Cosmo\'yu bile kurtardın…')
      : S('Сколько ты всего упускаешь! Ты ещё Космо не спас.', 'You are missing so much! You have not saved Cosmo yet.', 'Ne çok şey kaçırıyorsun! Cosmo\'yu kurtarmadın.'),
    store.get('cosmo.free', false) ? '' : S('Ой… кажется, я сказал лишнее. Меня убьёт Создатель.', 'Oops… I think I said too much. The Creator will kill me.', 'Eyvah… Yaratıcı beni öldürecek.'),
  ];
  const nagTimer = setInterval(() => {
    if (!alive || st.sleep || reading || !panel.hidden) return;
    const now = performance.now();
    if (!NAG_PAGES.test(location.hash || '#/')) { nagStep = 0; return; }
    if (now - lastAct < 60000 + nagStep * 5000 || now - nagAt < 5000) return;
    const lines = NAG();
    if (nagStep >= lines.length) return;
    const line = lines[nagStep++];
    nagAt = now;
    if (!line) return;
    if (nagStep === 5) { st.surprised = true; setTimeout(() => (st.surprised = false), 2500); }
    else { st.wave = true; setTimeout(() => (st.wave = false), 1200); }
    say(line, 4800);
  }, 1000);
  // he falls asleep by himself after a long quiet anywhere
  const sleepTimer = setInterval(() => { if (alive && !reading && !st.sleep && performance.now() - lastAct > 6 * 60000 && panel.hidden) sleep(); }, 15000);

  function stopZond() {
    alive = false; started = false; reading = false;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    store.set('zond.on', false);
    root.remove();
    // 1.0.0: switched off, he kept his two timers, his four listeners and the whole network (half a gigabyte) in memory,
    // and switched on again he loaded a second one
    clearInterval(nagTimer); clearInterval(sleepTimer);
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => removeEventListener(ev, touch));
    if (brain) { try { brain.exit(); } catch (e) { /* fine */ } }
    brain = null; brainLoading = null;
  }
  window.__zond = { say, ask, doDeed, st, sleep, wake, readPage, stop: stopZond };
  if (greet) {
    st.wave = true; setTimeout(() => (st.wave = false), 1600);
    say(you ? S(`Привет, ${you}! Мы не виделись двадцать лет. Ты меня тогда запустил из пушки… Ничего, я вернулся!`,
      `Hi, ${you}! We have not seen each other for twenty years. You shot me out of the cannon back then… Never mind, I am back!`, `Merhaba, ${you}!`)
      : S(T('Привет! Мы не виделись двадцать лет. Ты меня, кажется, ненавидел… Ничего, я вернулся! Нажми на меня.', 'Здравствуйте! Мы не виделись двадцать лет. Вы меня, кажется, ненавидели… Ничего, я вернулся! Нажмите на меня.'),
        'Hi! We have not seen each other for twenty years. I think you hated me… Never mind, I am back! Click me.', 'Merhaba! Yirmi yıldır görüşmedik. Bana tıkla.'), 7000);
  }
}

/** Turns Zondik on (from the menu) or remembers him from the last visit. */
export function zondAtStart() {
  if (store.get('zond.on', false) && !new URLSearchParams(location.search).has('film')) startZond(false);
}
export function toggleZond() {
  if (started && window.__zond) { window.__zond.stop(); return false; }
  store.set('zond.on', true);
  startZond(true);
  return true;
}
