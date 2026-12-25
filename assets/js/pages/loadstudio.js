// Load Studio: another mod by DanmarkGD2050 (25.12.2026): custom Minecraft loading screens written in HTML.
// The preview (loadstudio/player.js) runs the same files that are in the mod's jar, the visual editor (loadstudio/editor.js)
// is the twin of the one in the game: both read projects/load-studio/studio.json.
import { el } from '../core.js';
import { game, text, stars, rand, pick } from '../kit.js';
import { S, DIR, FILES, anvil, player } from '../loadstudio/player.js';
import { editor, loadStudio, twin, draft } from '../loadstudio/editor.js';
import { fromHtml } from '../loadstudio/model.js';

const FILE = 'load-studio-2.0.0-26.4.jar', SHA = '9af164eba595ebdc2afe1d6e53ea9e6d77dffb676caa03f308f90ac8497c8c57', KB = '440';
const SCREENS = [['forge-red', 'Forge 1.20.1', 'Forge 1.20.1', 'Forge 1.20.1'], ['classic', 'Классика', 'Classic', 'Klasik'], ['classic-dark', 'Классика, тёмная', 'Classic, dark', 'Klasik, koyu'],
  ['cosmos', 'Космос', 'Cosmos', 'Uzay'], ['raskol', 'Раскол', 'Raskol', 'Raskol'], ['terminal', 'Терминал', 'Terminal', 'Terminal'],
  ['lava', 'Лава', 'Lava', 'Lav'], ['winter', 'Зима', 'Winter', 'Kış'], ['sunset', 'Закат', 'Sunset', 'Gün batımı'], ['ocean', 'Океан', 'Ocean', 'Okyanus'],
  ['neon', 'Неон', 'Neon', 'Neon'], ['arcade', 'Игровой автомат', 'Arcade', 'Atari'], ['mine', 'Шахта', 'Mine', 'Maden'], ['moon', 'Луна', 'Moon', 'Ay'], ['lab', 'Лаборатория', 'Laboratory', 'Laboratuvar'],
  ['void', 'Пустота', 'Void', 'Boşluk'], ['math', 'Урок математики', 'Maths lesson', 'Matematik dersi'], ['party', 'Праздник', 'Party', 'Parti'], ['blocks', 'Полянка', 'Meadow', 'Çayır'],
  ['minimal', 'Минимализм', 'Minimal', 'Sade'], ['poster', 'Своя картинка', 'Your picture', 'Kendi resmin'], ['blank', 'Чистый лист', 'Blank page', 'Boş sayfa']];
/** Screens made before the editor have a layered twin in screens/edit; for the other two new layers are laid over them. */
const TWINS = ['classic', 'classic-dark', 'forge-red', 'terminal', 'poster', 'blank'];
let handoff = null;
const FORGE = { id: 'loadforge', name: ['Кузница загрузки', 'Loading forge', 'Yükleme demirhanesi'], lower: true,
  desc: ['Игра не запустится, пока ты не выкуешь все файлы. Бей, когда метка в огне!', 'The game will not start until you forge every file. Strike when the marker is in the fire!', 'Tüm dosyaları dövmeden oyun açılmaz. İşaret ateşteyken vur!'] };
const forge = {
  w: 480, h: 270, bg: '#140d1f', lives: 0, score: g => Math.round(g.data.time * 10) / 10,
  help: ['Клик, касание или пробел: удар. Точно в центр огня: двойной кусок загрузки. Мимо: файл сломался, минус 5%. Счёт: время в секундах, чем меньше, тем лучше.',
    'Click, tap or Space to strike. The very centre of the fire gives a double piece. A miss breaks a file: minus 5%. Your score is the time in seconds, less is better.',
    'Tıkla, dokun ya da Boşluk: vuruş. Ateşin tam ortası çift parça verir. Iska: eksi %5. Skor saniye cinsinden süre, az olan iyi.'],
  hud: g => [Math.floor(g.data.p || 0) + '%', (g.data.combo > 1 ? 'x' + g.data.combo : ''), (g.data.time || 0).toFixed(1) + S(' с', ' s', ' sn')],
  start(g) { Object.assign(g.data, { p: 0, time: 0, combo: 0, a: 0, zone: 0.5, zw: 0.24, swing: 1, file: FILES[0], end: 0 }); },
  update(g, dt) {
    const d = g.data;
    d.swing = Math.min(1, d.swing + dt * 2.6);
    if (d.end) { d.end += dt; if (d.end > 0.9) g.over(true); return; }
    d.time += dt; d.a += dt * (1.9 + d.p / 45);
    d.x = 0.5 + 0.5 * Math.sin(d.a);
    if (!(g.ptr.clicked || g.pressed.jump || g.pressed.fire || g.pressed.start)) return;
    const off = Math.abs(d.x - d.zone); d.swing = 0.42;
    if (off < d.zw / 2) {
      const best = off < d.zw * 0.16, n = (best ? 13 : 6.5) + Math.min(4, d.combo);
      d.combo++; d.p = Math.min(100, d.p + n);
      g.sfx(best ? 'coin' : 'hit'); g.shake(best ? 4 : 2, 0.12); g.burst(214, 128, best ? 26 : 12, best ? '#ffe08a' : '#ff9a3c', 130, 0.6, 3);
      g.float(214, 92, (best ? S('Точно! ', 'Perfect! ', 'Tam! ') : '') + '+' + Math.round(n) + '%', best ? '#ffff55' : '#ffb870');
      d.file = pick(FILES); d.zone = rand(0.16, 0.84); d.zw = Math.max(0.12, 0.24 - d.p / 900);
      if (d.p >= 100) { d.end = 0.001; g.burst(240, 120, 60, '#aaec54', 180, 1, 3); }
    } else { d.combo = 0; d.p = Math.max(0, d.p - 5); g.sfx('error'); g.float(214, 92, S('Файл сломан −5%', 'File broken −5%', 'Dosya bozuldu −%5'), '#ff5c7a'); }
  },
  draw(g, c) {
    const d = g.data, p = d.p || 0;
    stars(c, 480, 150, g.t, 40, 5);
    c.fillStyle = '#241433'; c.fillRect(0, 196, 480, 74); c.fillStyle = '#38204d'; c.fillRect(0, 196, 480, 3);
    const gl = c.createRadialGradient(214, 140, 6, 214, 140, 120); gl.addColorStop(0, `rgba(255,150,60,${0.28 + p / 300})`); gl.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = gl; c.fillRect(90, 20, 250, 180);
    anvil(c, 160, 54, 150, d.swing ?? 0, '#454a63', '#7b82a6');
    c.fillStyle = '#0b0714'; c.fillRect(60, 208, 360, 16);
    if (d.zone != null) {
      const x = 60 + 360 * d.zone, w = 360 * d.zw; c.fillStyle = '#ff7a1a'; c.fillRect(x - w / 2, 208, w, 16); c.fillStyle = '#ffe08a'; c.fillRect(x - w * 0.16, 208, w * 0.32, 16);
      c.fillStyle = '#fff'; c.fillRect(60 + 360 * (d.x ?? 0.5) - 2, 203, 4, 26);
    }
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(60, 239, 360, 12); c.fillStyle = '#aaec54'; c.fillRect(63, 242, 354 * p / 100, 6);
    text(c, d.end ? S('Готово! Запускаем', 'Done! Starting', 'Hazır! Başlıyor') : d.file || '', 240, 264, { size: 8, align: 'center', color: '#c9bfe6' });
  },
};

export async function loadstudio(view) {
  let id = 'forge-red', source = '', original = '', params = {}, settings = [], timer = 0, turn = 0;
  const box = el('div.ls-stage'), fields = el('div.ls-fields'), chips = el('div.chips', { role: 'group', 'aria-label': S('Экраны', 'Screens', 'Ekranlar') });
  const code = el('textarea.ls-code', { spellcheck: 'false', autocapitalize: 'off', 'aria-label': 'HTML', oninput: () => { clearTimeout(timer); timer = setTimeout(() => { source = code.value; play.load(source); }, 450); } });
  const play = player(box, s => { settings = s; drawFields(); play.params(params); pause.textContent = play.paused ? S('Пуск', 'Play', 'Oynat') : S('Пауза', 'Pause', 'Duraklat'); });
  const set = (k, v) => { params[k] = v; play.params(params); };
  function drawFields() {
    fields.replaceChildren(...settings.map(s => {
      const v = params[s.key] ?? s.def;
      if (s.type === 'bool') return el('label.ls-check', el('input', { type: 'checkbox', checked: !['', '0', 'false'].includes(v), onchange: e => set(s.key, String(e.target.checked)) }), s.label);
      if (s.type === 'file') return el('label', s.label, el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif', onchange: e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => set(s.key, r.result); r.readAsDataURL(f); } }));
      const color = s.type === 'color';
      return el('label', s.label, el('input', { type: color ? 'color' : s.type === 'number' ? 'number' : 'text', value: v, oninput: e => set(s.key, e.target.value) }));
    }));
  }
  async function open(n) {
    const my = ++turn;
    const r = await fetch(`${DIR}screens/${n}.html`);
    if (!r.ok) throw new Error(`${n}.html: ${r.status}`);
    const s = await r.text();
    if (my !== turn) return;
    clearTimeout(timer);
    id = n; params = {}; source = original = code.value = s; play.load(s);
    [...chips.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === n)));
  }
  for (const [n, ...name] of SCREENS) chips.append(el('button.chip', { type: 'button', 'data-id': n, onclick: () => open(n) }, S(...name)));
  const pause = el('button.btn.ghost.small', { type: 'button', onclick: () => { pause.textContent = play.pause() ? S('Пуск', 'Play', 'Oynat') : S('Пауза', 'Pause', 'Duraklat'); } }, S('Пауза', 'Pause', 'Duraklat'));
  /** The page with the visitor's values written into it: dropped onto the mod's menu it works at once. */
  function baked() {
    const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    let s = source;
    for (const k in params) s = s.replace(new RegExp(`(<meta[^>]*\\bkey="${k}"[^>]*\\bvalue=")[^"]*(")`), (m, a, b) => a + esc(params[k]) + b);
    return s;
  }
  function save() {
    const a = el('a', { href: URL.createObjectURL(new Blob([baked()], { type: 'text/html' })), download: `${id}-my.html` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function edit(blank) {
    await loadStudio();
    if (blank) handoff = fromHtml((await (await fetch(DIR + 'screens/minimal.html')).text())), handoff.title = S('Мой экран', 'My screen'), handoff.about = '', handoff.layers = [], handoff.bg.color = '#1b1830';
    else if (TWINS.includes(id) && source === original) handoff = twin(await (await fetch(`${DIR}screens/edit/${id}.json`)).json(), Object.fromEntries(settings.map(x => [x.key, params[x.key] ?? x.def])));
    else handoff = fromHtml(baked());
    location.hash = '#/loadstudio/edit';
  }
  const mine = el('button.btn.ghost', { type: 'button', hidden: true, onclick: () => { handoff = null; location.hash = '#/loadstudio/edit'; } }, S('Продолжить мой экран', 'Continue my screen', 'Ekranıma devam'));
  draft().then(d => { mine.hidden = !d; });
  const arena = el('div');
  view.append(el('h1', 'Load Studio'),
    el('p.lead', S('Маленький мод DanmarkGD2050: свой экран загрузки в Minecraft. Верни старый, с молотом и наковальней, возьми готовый или нарисуй свой на HTML.',
      'A little mod by DanmarkGD2050: your own loading screen in Minecraft. Bring back the old one with the hammer and anvil, take a ready one or make yours in HTML.',
      'DanmarkGD2050\'nin küçük modu: Minecraft\'ta kendi yükleme ekranın. Çekiçli eski ekranı geri getir, hazır birini seç ya da HTML ile kendin yap.')),
    el('p.row', el('a.btn.lum', { href: DIR + FILE, download: FILE }, S(`Скачать для Minecraft 26.4 (${KB} КБ)`, `Download for Minecraft 26.4 (${KB} KB)`, `Minecraft 26.4 için indir (${KB} KB)`))),
    el('div.panel.ls-cta', el('div', el('h3', { style: { margin: '0 0 6px' } }, S('Редактор: собери свой экран мышкой', 'Editor: build your screen with the mouse', 'Düzenleyici: ekranını fareyle kur')),
      el('p', { style: { margin: 0 } }, S('Тексты, картинки, гифки, фон, полосы и частицы. Такой же редактор есть и в самой игре, файлы у них общие.', 'Texts, pictures, GIFs, background, bars and particles. The same editor is in the game itself, and they share files.', 'Yazılar, resimler, GIF\'ler, arka plan, çubuklar ve parçacıklar. Aynı düzenleyici oyunun içinde de var.'))),
      el('div.row', el('button.btn.lum', { type: 'button', onclick: () => edit(true) }, S('Начать с нуля', 'Start from scratch', 'Sıfırdan başla')), mine)),
    el('h2', S('Попробуй прямо здесь', 'Try it right here', 'Burada dene')),
    chips, box,
    el('div.row', el('button.btn.lum.small', { type: 'button', onclick: () => edit(false) }, S('Открыть в редакторе', 'Open in the editor', 'Düzenleyicide aç')), el('button.btn.ghost.small', { type: 'button', onclick: () => { play.restart(); pause.textContent = S('Пауза', 'Pause', 'Duraklat'); } }, S('Сначала', 'Restart', 'Baştan')), pause,
      box.requestFullscreen ? el('button.btn.ghost.small', { type: 'button', onclick: () => box.requestFullscreen().catch(() => {}) }, S('Во весь экран', 'Full screen', 'Tam ekran')) : null,
      el('button.btn.ghost.small', { type: 'button', onclick: save }, S('Скачать этот экран', 'Download this screen', 'Bu ekranı indir'))),
    el('p.small.muted', { style: { marginTop: '14px' } }, S('Это те же HTML-файлы, что лежат в моде. Поменяй что-нибудь, скачай экран и брось файл мышкой в меню мода. Числа памяти здесь для примера, логотип и блоки в игре настоящие.',
      'These are the same HTML files that are in the mod. Change something, download the screen and drop the file onto the mod\'s menu. The memory numbers here are an example; the logo and blocks are real in the game.',
      'Bunlar moddaki HTML dosyalarının aynısı. Bir şey değiştir, ekranı indir ve dosyayı modun menüsüne bırak. Buradaki bellek sayıları örnektir.')),
    el('div.panel', el('h3', { style: { marginTop: 0 } }, S('Тексты и цвета', 'Texts and colours', 'Yazılar ve renkler')), fields,
      el('details', el('summary', S('Код HTML: меняй, результат сразу виден', 'HTML code: edit it and see the result at once', 'HTML kodu: değiştir, sonucu hemen gör')), code)),
    el('h2', S('Мини-игра: кузница загрузки', 'Mini-game: the loading forge', 'Mini oyun: yükleme demirhanesi')), arena,
    el('h2', S('Что умеет мод', 'What the mod does', 'Mod ne yapar')),
    el('ul',
      el('li', S('22 готовых экрана: белый из Forge 1.12.2, красный из 1.20.1, «Космос», «Раскол», лава, зима, шахта и другие.', '22 ready screens: the white one from Forge 1.12.2, the red one from 1.20.1, Cosmos, Raskol, lava, winter, a mine and more.', '22 hazır ekran: Forge 1.12.2\'nin beyazı, 1.20.1\'in kırmızısı, Uzay, Raskol, lav, kış, maden ve diğerleri.')),
      el('li', S('Визуальный редактор прямо в игре: двигай тексты, картинки и гифки мышкой, меняй размер, цвет, фон и анимацию.', 'A visual editor right in the game: move texts, pictures and GIFs with the mouse, change size, colour, background and animation.', 'Oyunun içinde görsel düzenleyici: yazıları, resimleri ve GIF\'leri fareyle taşı.')),
      el('li', S('Полосы показывают настоящую загрузку: этап, файл, память и процессор.', 'The bars show the real loading: the stage, the file, memory and processor.', 'Çubuklar gerçek yüklemeyi gösterir: aşama, dosya, bellek ve işlemci.')),
      el('li', S('Меню прямо в игре: кнопка «Экран загрузки» в главном меню. Тексты, цвета, своя картинка или GIF.', 'A menu right in the game: the “Loading screen” button on the title screen. Texts, colours, your picture or GIF.', 'Oyunun içinde menü: ana ekranda “Loading screen” düğmesi. Yazılar, renkler, kendi resmin veya GIF.')),
      el('li', S('Свой экран на HTML и CSS с анимациями. JavaScript, видео и звук мод не запускает.', 'Your own screen in HTML and CSS with animations. The mod does not run JavaScript, video or sound.', 'Animasyonlu HTML ve CSS ile kendi ekranın. JavaScript, video ve ses çalışmaz.')))
    , el('h2', S('Как поставить', 'How to install', 'Nasıl kurulur')),
    el('p', S('Нужны Minecraft 26.4 и Fabric Loader 0.20 или новее. Положи jar в папку mods (в лаунчере: сборка → «Моды» → «Файл»). Fabric API и Cosmic Cannon не обязательны, серверу мод не нужен. Старые логотип и молот скачаются с серверов Mojang и Forge, если нажать в меню «Вернуть старые картинки».',
      'You need Minecraft 26.4 and Fabric Loader 0.20 or newer. Put the jar into the mods folder. Fabric API and Cosmic Cannon are not required, and a server does not need the mod. The old logo and hammer are downloaded from Mojang\'s and Forge\'s servers when you press “Get the old pictures” in the menu.',
      'Minecraft 26.4 ve Fabric Loader 0.20+ gerekir. Jar dosyasını mods klasörüne koy. Fabric API ve Cosmic Cannon şart değil, sunucuya gerekmez.')),
    el('p.small.muted', { style: { overflowWrap: 'anywhere' } }, 'SHA-256: ' + SHA),
    el('p.small.muted', S('Шрифты Monocraft, Press Start 2P и Golos Text: SIL Open Font License 1.1. Мод не связан с Mojang, Microsoft и Forge.', 'The Monocraft, Press Start 2P and Golos Text fonts: SIL Open Font License 1.1. The mod is not affiliated with Mojang, Microsoft or Forge.', 'Monocraft, Press Start 2P ve Golos Text yazı tipleri: SIL Open Font License 1.1. Mod; Mojang, Microsoft veya Forge ile bağlantılı değildir.')),
    el('p', el('a.btn.ghost', { href: '#/authors' }, S('Другие проекты', 'Other projects', 'Diğer projeler'))));
  const stopGame = game(arena, FORGE, forge);
  const stop = () => { clearTimeout(timer); play.stop(); stopGame(); };
  open(id).catch(e => { console.error(e); box.append(el('p.ls-err', S('Просмотр не загрузился. Обнови страницу.', 'The preview did not load. Refresh the page.', 'Önizleme yüklenmedi. Sayfayı yenile.'))); });
  return stop;
}

export async function edit(view) {
  await loadStudio();
  view.classList.add('wide');
  let m = handoff; handoff = null;
  if (!m) { const d = await draft(); m = d ? fromHtml(d) : { title: S('Мой экран', 'My screen'), about: '', base: null, bg: { ...(await loadStudio()).bg.defs }, layers: [] }; }
  const e = editor(view, m, { exit: () => { location.hash = '#/loadstudio'; } });
  return () => e.stop();
}
