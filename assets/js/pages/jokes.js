// The joke update (mod 3.1.0): the four meme creatures in 3D, the world casino, "Would you rather?" with the mod's own
// 300 questions (data/jokes.json is written from the same tables as the game's, tools/site/jokes_data.py), the joke
// languages (also for the whole site) and the joke things that stay in later normal versions.
import { el, t, L, lang, data, store, reduced, achieve, thing, slot } from '../core.js';
import { sfx } from '../audio.js';
import { convert, runePixels, siteJoke, setSiteJoke, SITE_JOKES } from '../joketext.js';

const W = (ru, en, tr) => ({ ru, en, tr: tr ?? en });
const MEME = ['spinning_cat', 'knife_duck', 'capybara', 'eyebrow_rock'];
const ITEMS = ['spinning_cat_spawn_egg', 'knife_duck_spawn_egg', 'capybara_spawn_egg', 'eyebrow_rock_spawn_egg', 'duck_knife', 'capybara_mandarin', 'raised_eyebrow'];
const TX = {
  title: W('Шуточное обновление', 'The joke update', 'Şaka güncellemesi'),
  lead: W('Бета 3.1.0, и это не 1 апреля. При первом запуске игра спрашивает, включить ли шутки. Потом каждый новый мир начинается с казино, а каждые 30 секунд приходит вопрос «Что выберешь?»: награда или подвох, и выбор меняет мир навсегда.',
    'Beta 3.1.0, and it is not April 1st. On the first start the game asks whether to turn the jokes on. Then every new world starts with a casino, and every 30 seconds comes a "Would you rather?" question: a reward or a catch, and the choice changes the world for good.',
    'Beta 3.1.0 ve 1 Nisan değil. İlk açılışta oyun şakaların açılıp açılmayacağını sorar. Sonra her yeni dünya bir kumarhaneyle başlar ve her 30 saniyede bir "Hangisini seçersin?" sorusu gelir: bir ödül ya da bir tuzak, seçim dünyayı kalıcı olarak değiştirir.'),
  siteOn: W('Включить шутки на сайте', 'Turn jokes on for the site', 'Sitede şakaları aç'),
  siteOff: W('Выключить шутки на сайте', 'Turn the site\'s jokes off', 'Sitedeki şakaları kapat'),
  download: W('Скачать 3.1.0', 'Download 3.1.0', '3.1.0\'ı indir'),
  stageHint: W('Нажми на кота, утку, капибару или камень.', 'Click the cat, the duck, the capybara or the rock.', 'Kediye, ördeğe, kapibaraya ya da taşa tıkla.'),
  casinoText: W('В игре оно крутится, когда ты создаёшь мир: режим (выживание, творческий или хардкор), сложность и биом, где ты появишься. В хардкоре сложность всегда сложная. В игре переиграть нельзя, а здесь можно.',
    'In the game it spins when you create a world: the mode (survival, creative or hardcore), the difficulty and the biome you start in. Hardcore is always on hard. In the game there are no re-rolls; here there are.',
    'Oyunda dünya oluştururken döner: mod (hayatta kalma, yaratıcı ya da zorlu), zorluk ve başlayacağın biyom. Zorlu modda zorluk hep zordur. Oyunda tekrar yok, burada var.'),
  again: W('Ещё раз (в игре так нельзя)', 'Again (not in the game)', 'Tekrar (oyunda olmaz)'),
  world: W('Твой мир', 'Your world', 'Dünyan'),
  ratherText: W('Те же 300 вопросов, что в моде. В игре вопрос приходит каждые 30 секунд, а отменить его можно только в творческом режиме или с командами. Подвох остаётся в мире, пока его не снимет какая-нибудь награда.',
    'The same 300 questions as in the mod. In the game a question comes every 30 seconds, and only creative mode or commands can skip it. A catch stays in the world until some reward lifts it.',
    'Moddakiyle aynı 300 soru. Oyunda her 30 saniyede bir soru gelir ve yalnızca yaratıcı mod ya da komutlar geçebilir. Bir tuzak, bir ödül onu kaldırana dek dünyada kalır.'),
  ratherTitle: W('300 вопросов', '300 questions', '300 soru'),
  skipHere: W('Пропустить', 'Skip', 'Geç'),
  newWorld: W('Новый мир', 'New world', 'Yeni dünya'),
  noCatch: W('без подвоха', 'no catch', 'tuzaksız'),
  allDone: W('Все 300 вопросов позади. Начни новый мир!', 'All 300 questions answered. Start a new world!', '300 sorunun hepsi bitti. Yeni bir dünya başlat!'),
  langsTitle: W('Шуточные языки', 'Joke languages', 'Şaka dilleri'),
  langsText: W('В игре язык меняется, если выбрать такой подвох: итальянский, бабуинский, uwu, задом наперёд, вверх ногами, пиратский или руны стола зачарований. Напиши что-нибудь и посмотри.',
    'In the game the language changes when you pick such a catch: Italian, Baboon, uwu, backwards, upside down, pirate or the enchanting table\'s runes. Write something and see.',
    'Oyunda böyle bir tuzak seçince dil değişir: İtalyanca, Babunca, uwu, tersten, baş aşağı, korsanca ya da büyü masasının runları. Bir şey yaz ve gör.'),
  langsNote: W('Бабуинский, uwu, задом наперёд и капс здесь работают по тем же правилам, что в моде. Пиратский и перевёрнутый в игре — её собственные языки (английские), здесь — подражание для любого текста. Руны нарисованы нами.',
    'Baboon, uwu, backwards and caps follow the mod\'s own rules here. Pirate and upside down are the game\'s own (English) languages in the mod; here they are imitations for any text. The runes are drawn by us.',
    'Babunca, uwu, tersten ve büyük harf burada moddaki kurallarla çalışır. Korsanca ve baş aşağı oyunda oyunun kendi (İngilizce) dilleridir; burada her metin için bir taklit. Runları biz çizdik.'),
  sample: W('Привет! Я нашёл алмазы, но крипер взорвал мой дом.', 'Hello! I found diamonds, but a creeper blew up my house.', 'Merhaba! Elmas buldum ama bir creeper evimi patlattı.'),
  makeSite: W('Сделать языком сайта', 'Make it the site\'s language', 'Sitenin dili yap'),
  runesNo: W('Руны — только здесь: сайт рунами не прочитать.', 'Runes stay here: nobody could read the site in runes.', 'Runlar burada kalır: site runlarla okunamaz.'),
  mobsTitle: W('Мемные мобы', 'Meme mobs', 'Mim yaratıklar'),
  mobsText: W('Четыре новых существа. Их призывают яйцом, а в шуточном мире они иногда приходят сами.', 'Four new creatures. Their eggs call them, and in a joke world they sometimes come by themselves.', 'Dört yeni yaratık. Yumurtaları onları çağırır; şaka dünyasında bazen kendileri gelir.'),
  in3d: W('В 3D', 'In 3D', '3D'), page: W('Подробнее', 'More', 'Ayrıntı'),
  itemsTitle: W('Шуточные вещи останутся', 'The joke things stay', 'Şaka eşyaları kalır'),
  itemsText: W('В следующих обычных версиях мода шуточный режим выключен, а эти вещи спрятаны: их нет во вкладках творческого режима, и достать их нельзя. Но если взять их в шуточной версии (из творческого режима) и потом перейти на обычную, они останутся в мире, в сундуках и в инвентаре, и будут работать.',
    'In the next normal versions of the mod the joke mode is off and these things are hidden: they are in no creative tab and cannot be got. But take them in the joke version (from creative mode), then switch to a normal version, and they stay in the world, in chests and in the inventory, and still work.',
    'Modun sonraki normal sürümlerinde şaka modu kapalıdır ve bu eşyalar gizlidir: hiçbir yaratıcı sekmesinde yoktur ve elde edilemez. Ama şaka sürümünde (yaratıcı moddan) al, sonra normal sürüme geç: dünyada, sandıklarda ve envanterde kalırlar ve çalışırlar.'),
  say: {
    spinning_cat: [W('МЯ-А-А-У!', 'MRA-A-A-OW!', 'MİYA-A-A-V!'), W('А-А-А-А!', 'A-A-A-A!', 'A-A-A-A!'), W('КРУЧУСЬ!', 'SPINNING!', 'DÖNÜYORUM!')],
    knife_duck: [W('Кря.', 'Quack.', 'Vak.'), W('…', '…', '…'), W('Кря. (смотрит)', 'Quack. (stares)', 'Vak. (bakıyor)')],
    capybara: [W('Спокойно…', 'Calm…', 'Sakin…'), W('Мандарин не трогай.', 'Leave the mandarin.', 'Mandalinaya dokunma.'), W('Всё хорошо.', 'All is well.', 'Her şey yolunda.')],
    eyebrow_rock: [W('БУМ!', 'BOOM!', 'BUM!'), W('Хм?', 'Hm?', 'Hı?'), W('БУМ!', 'BOOM!', 'BUM!')],
  },
};
const MODE_COL = { survival: '#3f8f1e', creative: '#1c6fa8', hardcore: '#c42443' };
const DIFF_COL = { peaceful: '#4c8a12', easy: '#2f8fc4', normal: '#b97a00', hard: '#c42443' };

export async function jokes(view) {
  view.classList.add('wide');
  const [J, world] = await Promise.all([data('jokes'), data('world')]);
  const ui = k => { const u = J.ui[lang()] || J.ui.en; return u[k] ?? J.ui.en[k] ?? k; };
  const cleanups = [];

  // ---------------------------------------------------------------- hero: the four creatures in one scene
  const canvas = el('canvas', { 'aria-label': MEME.map(id => L(world.mobs[id] ? world.mobs[id].name : id)).join(', '), role: 'img' });
  const sayBox = el('div.jk-say.hide');
  const on = siteJoke();
  view.append(el('section.jk-hero',
    el('div.jk-hero-text',
      el('h1.jk-title', L(TX.title)),
      el('p.lead', L(TX.lead)),
      el('div.row',
        el('button.btn.lum', { type: 'button', onclick: () => on ? setSiteJoke(null) : setSiteJoke(SITE_JOKES[Math.floor(Math.random() * SITE_JOKES.length)]) },
          el('img', { src: 'img/icon/capybara_spawn_egg.png', alt: '' }), L(on ? TX.siteOff : TX.siteOn)),
        el('a.btn.ghost', { href: '#/download' }, L(TX.download))),
      el('p.jk-pill-row', el('span.jk-pill', 'Beta 3.1.0'), el('span.jk-pill.soft', 'Minecraft 26.3 / 26.4'))),
    el('figure.jk-stage', canvas, sayBox, el('figcaption', L(TX.stageHint)))));
  startStage(canvas, sayBox).then(stop => { if (stop) cleanups.push(stop); });

  // ---------------------------------------------------------------- the world casino
  view.append(casino(J, ui, cleanups));
  // ---------------------------------------------------------------- would you rather
  view.append(rather(J, ui));
  // ---------------------------------------------------------------- joke languages
  view.append(languages());
  // ---------------------------------------------------------------- the creatures and the things
  view.append(el('section.jk-sec',
    el('h2', L(TX.mobsTitle)), el('p.jk-text', L(TX.mobsText)),
    el('div.jk-mobs', MEME.map(id => {
      const m = world.mobs[id] || { name: { ru: id }, desc: null };
      const lines = m.desc ? L(m.desc).split('·').map(s => s.trim()).filter(Boolean) : [];
      return el('article.jk-mob',
        el('img', { src: `img/icon/${id}_spawn_egg.png`, alt: '', width: 48, height: 48, onerror: e => (e.target.style.visibility = 'hidden') }),
        el('h3', L(m.name)),
        lines.length ? el('ul', lines.map(s => el('li', s))) : null,
        el('div.jk-mob-links', el('a', { href: `#/workshop/${id}` }, L(TX.in3d)), el('a', { href: `#/mob/${id}` }, L(TX.page))));
    }))));
  const slots = el('div.jk-items');
  view.append(el('section.jk-sec', el('h2', L(TX.itemsTitle)), el('p.jk-text', L(TX.itemsText)), slots));
  Promise.all(ITEMS.map(id => thing('cosmiccannon:' + id))).then(list => list.forEach(info => {
    if (info && info.img) slots.append(el('div.jk-item', slot(info), el('span', info.name)));
  }));
  return () => cleanups.forEach(f => { try { f(); } catch (e) { /* gone */ } });
}

// ------------------------------------------------------------------ the casino: the mod's weights and timing
function casino(J, ui, cleanups) {
  const modes = J.modes, diffs = J.difficulties, biomes = J.biomes;
  const reels = [
    { label: ui('casino.mode'), n: modes.length, cell: i => ({ text: ui('mode.' + modes[i].id), color: MODE_COL[modes[i].id] }) },
    { label: ui('casino.difficulty'), n: diffs.length, cell: i => ({ text: ui('difficulty.' + diffs[i]), color: DIFF_COL[diffs[i]] }) },
    { label: ui('casino.biome'), n: biomes.length, cell: i => ({ text: L(biomes[i].name), swatch: biomes[i].color }) },
  ];
  const STOP = [34, 52, 72];  // ticks of 1/20 s, as client/JokeScreens.Casino
  const shown = [0, 0, 0];
  let result = null, spin = -1, timer = 0, last = 0, pulls = 0;
  const wins = reels.map(r => {
    const strip = el('div.jk-strip');
    const box = el('div.jk-reel', el('div.jk-window', strip), el('div.jk-reel-label', r.label));
    return { r, strip, box };
  });
  const cellEl = (r, i, kind) => {
    const c = r.cell(((i % r.n) + r.n) % r.n);
    return el('div.jk-cell.' + kind, c.swatch ? el('span.jk-swatch', { style: { background: c.swatch } }) : null,
      el('span', { style: c.color && kind === 'cur' ? { color: c.color } : null }, c.text));
  };
  const draw = (k, bump) => {
    const w = wins[k];
    w.strip.replaceChildren(cellEl(w.r, shown[k] - 1, 'prev'), cellEl(w.r, shown[k], 'cur'), cellEl(w.r, shown[k] + 1, 'next'));
    if (bump && !reduced()) { w.strip.classList.remove('roll'); void w.strip.offsetWidth; w.strip.classList.add('roll'); }
  };
  shown[0] = 0; shown[1] = 2; shown[2] = 0;
  [0, 1, 2].forEach(k => draw(k));
  const out = el('div.jk-result', { 'aria-live': 'polite' }, ui('casino.hint'));
  const pullBtn = el('button.btn.lum.jk-pull', { type: 'button' }, ui('casino.pull'));
  const lever = el('button.jk-lever', { type: 'button', 'aria-label': ui('casino.pull') }, el('span.jk-lever-stick'), el('span.jk-lever-ball'));
  const pick = ws => { let r = Math.random() * ws.reduce((a, b) => a + b, 0); for (let i = 0; i < ws.length; i++) if ((r -= ws[i]) < 0) return i; return 0; };
  function pull() {
    if (spin >= 0 && spin <= STOP[2]) return;
    const m = pick(modes.map(x => x.weight));
    const d = modes[m].id === 'hardcore' ? diffs.indexOf('hard') : Math.floor(Math.random() * diffs.length);
    result = [m, d, Math.floor(Math.random() * biomes.length)];
    pulls++;
    lever.classList.remove('down'); void lever.offsetWidth; lever.classList.add('down');
    sfx('select');
    out.textContent = '…';
    pullBtn.disabled = true;
    if (reduced()) { spin = STOP[2]; [0, 1, 2].forEach(k => { shown[k] = result[k]; draw(k); }); finish(); return; }
    spin = 0; last = performance.now();
    cancelAnimationFrame(timer);
    timer = requestAnimationFrame(frame);
  }
  function frame(now) {
    while (now - last >= 50 && spin >= 0 && spin <= STOP[2]) { last += 50; tick(); }
    if (spin >= 0 && spin <= STOP[2]) timer = requestAnimationFrame(frame);
  }
  function tick() {
    spin++;
    for (let r = 0; r < 3; r++) {
      if (spin < STOP[r]) {
        const left = STOP[r] - spin, every = left > 14 ? 1 : left > 6 ? 2 : 3;
        if (spin % every === 0) { shown[r] = (shown[r] + 1) % reels[r].n; draw(r, true); if (r === 2 || spin % 2 === 0) sfx('tick'); }
      } else if (spin === STOP[r]) { shown[r] = result[r]; draw(r, true); sfx('coin'); wins[r].box.classList.add('lit'); }
    }
    if (spin === STOP[2]) finish();
  }
  function finish() {
    spin = STOP[2] + 1;
    sfx('win');
    out.replaceChildren(el('b.jk-jackpot', ui('casino.jackpot')), ' ', L(TX.world) + ': ',
      el('strong', [ui('mode.' + modes[result[0]].id), ui('difficulty.' + diffs[result[1]]), L(biomes[result[2]].name)].join(', ')));
    pullBtn.disabled = false;
    pullBtn.textContent = L(TX.again);
    setTimeout(() => wins.forEach(w => w.box.classList.remove('lit')), 1600);
    achieve('jackpot');
    if (!reduced()) confetti(machine);
  }
  pullBtn.addEventListener('click', pull);
  lever.addEventListener('click', pull);
  const machine = el('div.jk-machine',
    el('div.jk-cab', el('div.jk-cab-title', ui('casino.title')), el('div.jk-reels', wins.map(w => w.box)), out),
    lever);
  cleanups.push(() => cancelAnimationFrame(timer));
  return el('section.jk-sec.jk-casino',
    el('div.jk-casino-text', el('h2', ui('casino.title')), el('p.jk-text', L(TX.casinoText)), pullBtn),
    machine);
}

function confetti(box) {
  const layer = el('div.jk-confetti', { 'aria-hidden': 'true' });
  const cols = ['#ff5fa2', '#ffd23f', '#6fd0ff', '#9be04f', '#b18cff', '#ff8a3d'];
  for (let i = 0; i < 60; i++) {
    const p = el('i', { style: { left: (30 + Math.random() * 40) + '%', background: cols[i % cols.length], animationDelay: (Math.random() * 0.12).toFixed(2) + 's' } });
    // custom properties go through setProperty (Object.assign on style ignores them)
    p.style.setProperty('--dx', ((Math.random() - 0.5) * 520).toFixed(0) + 'px');
    p.style.setProperty('--dy', (-120 - Math.random() * 260).toFixed(0) + 'px');
    p.style.setProperty('--r', (Math.random() * 720 - 360).toFixed(0) + 'deg');
    layer.append(p);
  }
  box.append(layer);
  setTimeout(() => layer.remove(), 1900);
}

// ------------------------------------------------------------------ would you rather: the mod's order and rules
function rather(J, ui) {
  const st = store.get('jk.rather', { asked: [], catches: [], answered: 0 });
  const save = () => store.set('jk.rather', st);
  const asked = new Set(st.asked);
  const but = ui('but').replace(/^,\s*/, '');
  const card = el('div.jk-q');
  const picked = el('p.jk-picked', { 'aria-live': 'polite' });
  const curses = el('div.jk-curses');
  let busy = false;

  function next() {
    const active = new Set(st.catches);
    for (let i = 0; i < J.questions.length; i++) {
      if (asked.has(i)) continue;
      const [, ca, , cb] = J.questions[i];
      if ((ca >= 0 && active.has(J.cid[ca])) || (cb >= 0 && active.has(J.cid[cb]))) continue;
      return i;
    }
    return -1;
  }
  function option(q, side) {
    const r = J.rid[q[side * 2]], ci = q[side * 2 + 1], c = ci >= 0 ? J.cid[ci] : null;
    return { reward: r, catch: c, text: L(J.rewards[r]) + (c ? ui('but') + L(J.catches[c]) : '') };
  }
  function drawCurses() {
    curses.replaceChildren(el('b', ui('curses').replace('%d', st.catches.length)),
      ...st.catches.slice(-12).map(c => el('span.jk-curse', L(J.catches[c]))));
    if (st.catches.length > 12) curses.append(el('span.jk-curse.more', '+' + (st.catches.length - 12)));
  }
  function show() {
    const i = next();
    drawCurses();
    if (i < 0) { card.replaceChildren(el('p.jk-done', L(TX.allDone))); return; }
    const q = J.questions[i];
    const opts = [0, 1].map(side => {
      const o = option(q, side);
      return el('button.jk-opt' + (side ? '.b' : '.a'), { type: 'button', onclick: () => choose(i, o) },
        el('span.jk-opt-reward', L(J.rewards[o.reward])),
        el('span.jk-opt-catch', o.catch ? but + L(J.catches[o.catch]) : L(TX.noCatch)));
    });
    card.replaceChildren(
      el('div.jk-q-head', el('b', ui('title')), el('span', ui('counter').replace('%d', st.answered + 1))),
      el('div.jk-q-opts', opts[0], el('span.jk-or', ui('or')), opts[1]),
      el('div.jk-q-foot',
        el('button.chip', { type: 'button', onclick: () => { if (busy) return; asked.add(i); st.asked = [...asked]; save(); sfx('click'); show(); } }, L(TX.skipHere)),
        el('span.jk-hint', ui('skip_hint')),
        el('button.chip', { type: 'button', onclick: () => { st.asked = []; st.catches = []; st.answered = 0; asked.clear(); save(); picked.textContent = ''; sfx('power'); show(); } }, L(TX.newWorld))));
  }
  function choose(i, o) {
    if (busy) return;
    busy = true;
    asked.add(i); st.asked = [...asked]; st.answered++;
    if (o.reward === 'r_uncurse_all') st.catches = [];
    else if (o.reward === 'r_uncurse') st.catches.shift();
    if (o.catch && !st.catches.includes(o.catch)) st.catches.push(o.catch);
    save();
    sfx(o.catch ? 'pickup' : 'coin');
    picked.textContent = ui('chosen').replace('%s', o.text);
    card.querySelectorAll('.jk-opt').forEach(b => { b.disabled = true; });
    card.classList.add('chosen');
    if (st.answered >= 10) achieve('rather');
    setTimeout(() => { busy = false; card.classList.remove('chosen'); show(); }, reduced() ? 200 : 900);
  }
  show();
  return el('section.jk-sec.jk-rather', el('h2', L(TX.ratherTitle)), el('p.jk-text', L(TX.ratherText)), card, picked, curses);
}

// ------------------------------------------------------------------ joke languages
function languages() {
  const KINDS = ['baboon', 'uwu', 'backwards', 'caps', 'pirate', 'upside', 'runes'];
  let kind = store.get('jk.lang', 'baboon');
  if (!KINDS.includes(kind)) kind = 'baboon';
  const input = el('textarea.jk-input', { rows: 3, 'aria-label': L(TX.langsTitle), maxlength: 400 });
  input.value = L(TX.sample);
  const outBox = el('div.jk-out', { 'aria-live': 'polite' });
  const chips = el('div.jk-langs', { role: 'group', 'aria-label': L(TX.langsTitle) });
  const act = el('div.jk-site');
  function render() {
    const s = input.value;
    outBox.className = 'jk-out' + (kind === 'upside' ? ' upside' : '') + (kind === 'runes' ? ' runes' : '');
    if (kind === 'runes') outBox.replaceChildren(...[...s].map(ch => /\p{L}|\p{N}/u.test(ch) ? rune(ch) : ch === '\n' ? el('br') : el('span.jk-rsp', ch)));
    else outBox.textContent = kind === 'upside' ? s : convert(kind, s, lang());
    chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === kind)));
    const cur = siteJoke();
    act.replaceChildren(kind === 'runes' ? el('span.jk-hint', L(TX.runesNo))
      : el('button.btn.ghost', { type: 'button', onclick: () => setSiteJoke(kind) }, L(TX.makeSite)));
    if (cur) act.append(el('button.btn.ghost', { type: 'button', onclick: () => setSiteJoke(null) }, L(TX.siteOff)));
  }
  KINDS.forEach(k => chips.append(el('button.chip', { type: 'button', 'data-k': k, onclick: () => { kind = k; store.set('jk.lang', k); sfx('click'); render(); } }, t('joke.' + k))));
  input.addEventListener('input', render);
  render();
  return el('section.jk-sec.jk-lang', el('h2', L(TX.langsTitle)), el('p.jk-text', L(TX.langsText)), chips, input, outBox, act, el('p.jk-note', L(TX.langsNote)));
}
function rune(ch) {
  const px = runePixels(ch);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-1 -1 7 9');
  svg.setAttribute('class', 'jk-rune');
  svg.setAttribute('aria-hidden', 'true');
  for (const [x, y] of px) {
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1.02); r.setAttribute('height', 1.02);
    svg.append(r);
  }
  return svg;
}

// ------------------------------------------------------------------ the 3D scene
async function startStage(canvas, sayBox) {
  let alive = true;
  let mod;
  try { mod = await import('../mc3d.js'); } catch (e) { canvas.closest('figure').classList.add('no3d'); return null; }
  const { THREE, stage, loadModel, buildCreature } = mod;
  let built;
  try { built = await Promise.all(MEME.map(async id => buildCreature(await loadModel(id)))); } catch (e) { canvas.closest('figure').classList.add('no3d'); return null; }
  if (!canvas.isConnected) { built.forEach(b => b.dispose()); return null; }
  const st = stage(canvas);
  const [cat, duck, capy, rock] = built;
  const mobs = { spinning_cat: cat, knife_duck: duck, capybara: capy, eyebrow_rock: rock };
  // the capybara in the middle with the duck on its back, the cat in front on the left, the rock on the right
  capy.root.position.set(0.05, 0, 0); capy.root.rotation.y = -0.55;
  duck.root.position.set(0.12, 0.6, 0.12); duck.root.rotation.y = -0.35;
  cat.root.position.set(-1.25, 0, 0.75);
  rock.root.position.set(1.45, 0, 0.1); rock.root.rotation.y = -0.25;
  built.forEach(b => st.scene.add(b.root));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2.7, 64), new THREE.MeshBasicMaterial({ color: 0xff5fa2, transparent: true, opacity: 0.12 }));
  ground.rotation.x = -Math.PI / 2;
  st.scene.add(ground);
  const eye = new THREE.Vector3(0.35, 1.55, 5.6), look = new THREE.Vector3(0.05, 0.62, 0);
  const place = () => { st.camera.position.copy(eye); st.camera.lookAt(look); };
  place();
  st.resize();
  const ro = new ResizeObserver(() => st.resize());
  ro.observe(canvas);
  let catSpin = 0, catBoost = 0, brow = 0, browUntil = 0, nextBrow = performance.now() + 4000, zoomAt = 0, duckHop = 0;
  const browParts = rock.parts.raised_brow || [], flatParts = rock.parts.flat_brow || [];
  let sayTimer = 0, sayOn = null;
  function say(id) {
    const lines = TX.say[id];
    sayBox.textContent = L(lines[Math.floor(Math.random() * lines.length)]);
    sayBox.classList.remove('hide');
    sayOn = id;
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { sayBox.classList.add('hide'); sayOn = null; }, 1800);
  }
  const head = new THREE.Vector3();
  function placeSay() {
    if (!sayOn) return;
    const m = mobs[sayOn];
    const box = new THREE.Box3().setFromObject(m.root);
    head.set((box.min.x + box.max.x) / 2, box.max.y + 0.05, (box.min.z + box.max.z) / 2).project(st.camera);
    const r = canvas.getBoundingClientRect(), half = sayBox.offsetWidth / 2 + 8;
    sayBox.style.left = Math.max(half, Math.min(r.width - half, (head.x + 1) / 2 * r.width)) + 'px';
    sayBox.style.top = Math.max(sayBox.offsetHeight + 18, (1 - head.y) / 2 * r.height) + 'px';
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function onClick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, st.camera);
    const hit = ray.intersectObjects(built.map(b => b.root), true)[0];
    if (!hit) return;
    let o = hit.object;
    const id = MEME.find(k => { let p = o; while (p) { if (p === mobs[k].root) return true; p = p.parent; } return false; });
    if (!id) return;
    say(id);
    if (id === 'spinning_cat') { catBoost = 2.2; sfx('meow'); }
    else if (id === 'knife_duck') { duckHop = 1; sfx('quack'); }
    else if (id === 'capybara') sfx('purr');
    else { raiseBrow(true); }
  }
  function raiseBrow(byClick) {
    browUntil = performance.now() + 1500;
    if (byClick) { sfx('boom'); if (!reduced()) zoomAt = performance.now(); }
  }
  canvas.addEventListener('click', onClick);
  let visible = true;
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) requestAnimationFrame(frame); });
  io.observe(canvas);
  const t0 = performance.now();
  let prev = t0;
  function frame(now) {
    if (!alive || !visible) return;
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const tt = (now - t0) / 1000;
    const calm = reduced();
    // the cat spins as in client/MemeMobs (yRot = age * 0.75 a tick, so 15 a second), faster after a click
    catBoost = Math.max(0, catBoost - dt);
    if (!calm) catSpin += dt * (catBoost > 0 ? 24 : 7);
    cat.root.rotation.y = catSpin;
    cat.pose({ head: [-0.35, 0, 0] });
    // the duck stares, its head bobs a little; a click makes it hop
    duckHop = Math.max(0, duckHop - dt * 2.5);
    duck.root.position.y = 0.6 + Math.sin(duckHop * Math.PI) * 0.35;
    duck.pose({ head: [calm ? 0 : Math.sin(tt * 2.1) * 0.06, 0, 0], left_wing: [0, 0, duckHop ? -0.6 * duckHop : 0], right_wing: [0, 0, duckHop ? 0.6 * duckHop : 0] });
    // the capybara breathes
    capy.pose({ head: [calm ? 0 : Math.sin(tt * 0.9) * 0.04, 0, 0] });
    // the rock raises its brow now and then (as EyebrowRock), with the boom only when clicked
    if (!calm && now > nextBrow) { nextBrow = now + 5000 + Math.random() * 5000; raiseBrow(false); }
    const want = now < browUntil ? 1 : 0;
    brow += (want - brow) * Math.min(1, dt * 14);
    for (const n of browParts) { n.position.y = n.userData.restPos[1] - 2.2 * brow; n.rotation.z = n.userData.rest[2] + 0.45 * brow; }
    for (const n of flatParts) n.rotation.z = n.userData.rest[2] - 0.12 * brow;
    // the rock's zoom: the camera rushes at it and back (JokeWorld.zoom in the game)
    if (zoomAt) {
      const k = (now - zoomAt) / 900;
      if (k >= 1) { zoomAt = 0; place(); }
      else {
        const p = Math.sin(Math.min(1, k) * Math.PI);
        const target = new THREE.Vector3(1.45, 0.62, 0.1);
        st.camera.position.lerpVectors(eye, target.clone().add(new THREE.Vector3(0, 0.1, 1.6)), p * 0.85);
        st.camera.lookAt(new THREE.Vector3().lerpVectors(look, target, p));
      }
    }
    placeSay();
    st.renderer.setClearColor(0x000000, 0);
    st.renderer.render(st.scene, st.camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => { alive = false; ro.disconnect(); io.disconnect(); clearTimeout(sayTimer); canvas.removeEventListener('click', onClick); built.forEach(b => b.dispose()); st.renderer.dispose(); };
}
