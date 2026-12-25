// Load Studio: another mod by DanmarkGD2050 (25.12.2026): custom Minecraft loading screens written in HTML.
// The preview runs the very same HTML files that are inside the mod's jar (projects/load-studio/screens). They live in a
// frame whose content policy forbids every script; this page plays the mod's part: {{words}}, var(--words), data-if and the special tags.
// The Mojang logo and the game's textures are not on the site: the logo is a placeholder, the anvil and blocks are ours.
import { el, lang, reduced } from '../core.js';
import { game, text, stars, rand, pick, clamp } from '../kit.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const DIR = 'projects/load-studio/', FILE = 'load-studio-1.2.1-26.4.jar', SHA = '69ef00c932599420b123ac92889c416e11dc3dab154fed16e67cd3502c8c3aad', KB = '251';
const SCREENS = [['forge-red', 'Forge 1.20.1', 'Forge 1.20.1', 'Forge 1.20.1'], ['classic', 'Классика', 'Classic', 'Klasik'], ['classic-dark', 'Классика, тёмная', 'Classic, dark', 'Klasik, koyu'],
  ['cosmos', 'Космос', 'Cosmos', 'Uzay'], ['raskol', 'Раскол', 'Raskol', 'Raskol'], ['terminal', 'Терминал', 'Terminal', 'Terminal'],
  ['poster', 'Своя картинка', 'Your picture', 'Kendi resmin'], ['blank', 'Чистый лист', 'Blank page', 'Boş sayfa']];
const PICS = { 'textures/block/oak_planks.png': 'img/blocks/radiant_planks.png', 'textures/block/crafting_table_front.png': 'img/vanilla/crafting_table.png',
  'textures/block/amethyst_block.png': 'img/blocks/blood_crystal_block.png' };
const FILES = ['textures/block/grass_block_side.png', 'textures/item/diamond_sword.png', 'models/block/anvil.json', 'sounds/random/levelup.ogg', 'textures/entity/creeper/creeper.png',
  'blockstates/oak_stairs.json', 'models/item/bow_pulling_1.json', 'lang/ru_ru.json', 'font/default.json', 'textures/gui/title/minecraft.png'];
const STAGES = [['TextureManager', 'Текстуры', 'Textures', 'Dokular'], ['ModelManager', 'Модели блоков', 'Block models', 'Blok modelleri'], ['SoundManager', 'Звуки', 'Sounds', 'Sesler'],
  ['FontManager', 'Шрифты', 'Fonts', 'Yazı tipleri'], ['ParticleResources', 'Частицы', 'Particles', 'Parçacıklar'], ['LanguageManager', 'Язык', 'Language', 'Dil'], ['ShaderManager', 'Шейдеры', 'Shaders', 'Gölgelendiriciler']];

// ------------------------------------------------------------------ our own pixel anvil: 32 x 32 cells
const ANVIL = [[5, 19, 22, 4], [2, 19, 3, 2], [27, 19, 2, 3], [11, 23, 10, 3], [8, 26, 16, 4]];
/** k: 0..1, one swing of the hammer; it lands at 0.5. */
function anvil(c, x, y, size, k, iron = '#454a63', light = '#7b82a6') {
  const u = size / 32, r = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x + a * u), Math.round(y + b * u), Math.ceil(w * u), Math.ceil(h * u)); };
  for (const b of ANVIL) r(...b, iron);
  r(5, 19, 22, 1, light); r(8, 26, 16, 1, light);
  r(10, 17, 9, 2, '#ff9a3c'); r(12, 17, 4, 1, '#ffe08a');
  const down = k < 0.5 ? (k / 0.5) ** 3 : 1 - Math.min(1, (k - 0.5) / 0.4);
  c.save();
  c.translate(x + 30 * u, y + 15 * u); c.rotate((1 - down) * 0.95);
  c.fillStyle = '#a8703c'; c.fillRect(-15 * u, -2.5 * u, 15 * u, 2.4 * u);
  c.fillStyle = iron; c.fillRect(-19 * u, -6.5 * u, 6 * u, 8.5 * u);
  c.fillStyle = light; c.fillRect(-19 * u, -6.5 * u, 6 * u, 1.4 * u);
  c.restore();
  if (k > 0.5 && k < 0.85) for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.05 + i * 0.15), d = (k - 0.5) * 42;
    r(14 + Math.cos(a) * d, 16 + Math.sin(a) * d, 1.3, 1.3, i % 2 ? '#ffd23f' : '#ff9a3c');
  }
}
function particles(c, W, H, t, node, color) {
  const at = (k, d) => parseFloat(node.getAttribute(k)) || d, type = node.getAttribute('type') || 'stars', n = clamp(at('count', 80), 0, 600), sp = at('speed', 1), sz = at('size', 2);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, fr = v => v - Math.floor(v);
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = rnd(), q = rnd(), d = rnd(), e = rnd(); let x = a * W, y = q * H, s = sz * (0.5 + d), al = 1;
    if (type === 'snow') { x += Math.sin(t * (0.5 + e) + e * 9) * 12; y = fr(q + t * sp * (0.05 + d * 0.08)) * H; }
    else if (type === 'sparks' || type === 'embers') { const l = fr(q + t * sp * (0.15 + d * 0.25)); x += Math.sin(l * 6 + e * 9) * 14; y = (1 - l) * H; al = 1 - l; }
    else if (type === 'warp') { const l = fr(q + t * sp * (0.12 + d * 0.2)), an = a * Math.PI * 2, R = l * l * Math.max(W, H) * 0.7; x = W / 2 + Math.cos(an) * R; y = H / 2 + Math.sin(an) * R; s *= 0.3 + l * 1.6; al = Math.min(1, l * 2); }
    else if (type === 'drift') { x = fr(a - t * sp * (0.01 + d * 0.03)) * W; al = 0.4 + d * 0.6; }
    else al = 0.35 + 0.65 * Math.abs(Math.sin(t * sp * (0.4 + e) + e * 20));
    c.globalAlpha = al; c.fillRect(x - s / 2, y - s / 2, s, s);
  }
  c.globalAlpha = 1;
}

/** The numbers the mod would give at the moment p (0..1); the memory and processor here are an example. */
function values(p, t) {
  const n = Math.min(30, Math.floor(p * 31)), st = STAGES[n % STAGES.length], done = p >= 1, k = Math.floor(p * 400), mem = 14 + p * 22 + Math.sin(t * 2) * 2, d = {};
  const f = i => (k - i < 0 ? '' : 'minecraft:' + FILES[((k - i) * 7) % FILES.length]);
  Object.assign(d, { progress: Math.floor(p * 100), stage: done ? S('Готово', 'Done', 'Hazır') : S(...st.slice(1)), stage_id: done ? 'Complete' : st[0], stage_index: done ? 31 : n, stage_count: 31, stage_progress: done ? 100 : Math.floor(n / 31 * 100),
    file: f(0), file_short: f(0).slice(10), file_index: Math.floor(p * 9200), file_count: 9200, file_progress: Math.floor(p * 100), mem: Math.floor(mem), mem_exact: mem.toFixed(1), mem_used: Math.floor(mem * 40.96), mem_max: 4096,
    mem_reserved: 48, mem_offheap: 160 + Math.floor(p * 50), mem_hue: (120 * (1 - (mem / 100) ** 1.5)).toFixed(1), cpu: (34 + Math.sin(Math.floor(t * 4)) * 14).toFixed(1), mods: 57, version: '26.4', loader: '0.20.1' });
  for (let i = 0; i < 12; i++) d['log' + (i + 1)] = f(i);
  return d;
}
const fill = (s, d) => s.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (m, k) => d[k] ?? '');
function truth(cond, d) {
  const m = cond.match(/^\s*([\w.-]+)\s*(>=|<=|!=|==|=|>|<)\s*(.+?)\s*$/);
  if (!m) { const v = String(d[cond.replace('!', '').trim()] ?? ''); return cond.trim().startsWith('!') === ['', '0', 'false', 'off'].includes(v); }
  let a = d[m[1]] ?? '', b = m[3].replace(/^['"]|['"]$/g, '');
  if (a !== '' && !isNaN(a) && !isNaN(b)) { a = +a; b = +b; }
  return { '>=': a >= b, '<=': a <= b, '>': a > b, '<': a < b, '!=': a != b, '==': a == b, '=': a == b }[m[2]];
}

/** Plays one HTML screen inside box. Returns {load, params, restart, pause, stop, settings}. */
function player(box, onLoad) {
  const frame = el('iframe', { sandbox: 'allow-same-origin allow-scripts', title: S('Просмотр экрана загрузки', 'Loading screen preview', 'Yükleme ekranı önizlemesi'), tabindex: '-1' });
  box.append(frame);
  let live = null, params = {}, t = 0, last = performance.now(), paused = reduced(), alive = true, raf = 0, drawn = 0;
  // "scripts allowed" only so that browsers show <canvas>; the policy, first in the head, lets none run
  const HEAD = () => `<meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'"><base href="${new URL('.', location.href.split('#')[0]).href.replace(/"/g, '%22')}"><style>@font-face{font-family:minecraft;src:url(${DIR}Monocraft.ttf);size-adjust:112.5%}
    html{overflow:hidden;background:#000}body{margin:0;min-height:100vh;font:16px/1.25 minecraft,monospace;color:#000}[data-off]{display:none!important}
    anvil,particles,mojang-logo{display:inline-block}anvil{width:96px;height:96px}anvil canvas,particles canvas{display:block;width:100%;height:100%}
    .ls-logo{width:100%;height:100%;display:grid;place-items:center}.ls-logo b{box-sizing:border-box;width:94%;max-height:100%;padding:.9em 0;white-space:normal;border:3px dashed currentColor;text-align:center;font:400 24px/1.3 minecraft}</style>`;
  const size = () => { const k = box.clientWidth / 854; frame.style.transform = `scale(${k})`; };
  const ro = new ResizeObserver(size); ro.observe(box);
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (!doc || !doc.body || !frame.srcdoc) return;
    const L = { doc, texts: [], attrs: [], conds: [], canv: [], settings: [] };
    for (const m of doc.querySelectorAll('meta[name="setting"]')) L.settings.push({ key: m.getAttribute('key') || '', label: m.getAttribute('label') || m.getAttribute('key'), type: m.getAttribute('type') || 'text', def: m.getAttribute('value') || '' });
    const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) if (n.data.includes('{{') && n.parentNode.tagName !== 'STYLE') L.texts.push([n, n.data]);
    for (const n of doc.body.querySelectorAll('*')) {
      for (const a of [...n.attributes]) if (a.name === 'data-ls-src') L.attrs.push([n, 'src', a.value]); else if (a.value.includes('{{')) L.attrs.push([n, a.name, a.value]);
      if (n.hasAttribute('data-if')) L.conds.push([n, n.getAttribute('data-if')]);
      const tag = n.tagName;
      if (tag === 'ANVIL' || tag === 'PARTICLES') { const c = doc.createElement('canvas'); n.replaceChildren(c); L.canv.push([n, c, tag]); }
      if (tag === 'MOJANG-LOGO') { const d = doc.createElement('div'), b = doc.createElement('b'); d.className = 'ls-logo'; b.textContent = S('Здесь логотип из игры', 'The game\'s logo goes here', 'Oyunun logosu burada'); d.append(b); n.replaceChildren(d); }
    }
    live = L; t = 0; drawn = 0; paint(true);
    onLoad(L.settings);
  });
  const pic = s => (s.startsWith('game:') ? PICS[s.slice(5)] || 'img/blocks/luminite_block.png' : s);
  function paint(force) {
    if (!live) return;
    const p = Math.min(1, (t % 12) / 10), d = values(paused && t === 0 ? 0.62 : p, t), root = live.doc.documentElement;
    for (const s of live.settings) d[s.key] = fill(params[s.key] ?? s.def, d);
    for (const k in d) root.style.setProperty('--' + k, String(d[k]) || ' ');
    for (const [n, s] of live.texts) { const v = fill(s, d); if (n.data !== v) n.data = v; }
    for (const [n, a, s] of live.attrs) { let v = fill(s, d); if (a === 'src') v = pic(v); if (n.getAttribute(a) !== v) n.setAttribute(a, v); }
    for (const [n, c] of live.conds) n.toggleAttribute('data-off', !truth(c, d));
    if (!force && t - drawn < 0.03) return;
    drawn = t;
    for (const [n, c, tag] of live.canv) {
      const w = n.clientWidth, h = n.clientHeight;
      if (!w || !h) continue;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const x = c.getContext('2d'); x.clearRect(0, 0, w, h);
      if (tag === 'ANVIL') anvil(x, 0, 0, Math.min(w, h), (t / 1.6) % 1, ...(n.getAttribute('recolor') ? ['#e8e8e8', '#ffffff'] : ['#1f2c40', '#3b4d68']));
      else particles(x, w, h, t, n, live.doc.defaultView.getComputedStyle(n).color);
    }
  }
  function loop(now) {
    if (!alive) return;
    if (!box.isConnected) return api.stop();
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused) { t += dt; paint(); }
  }
  raf = requestAnimationFrame(loop);
  const api = {
    // fonts and pictures of the mod are next to it on the site; scripts in a pasted page never run, as in the mod;
    // src is filled in by paint(), so that nothing is requested under a name like {{image}}
    load(html) { live = null; frame.srcdoc = '<!doctype html>' + HEAD() + html.replace(/<!doctype[^>]*>/i, '').replaceAll('mod:fonts/', DIR).replace(/(\s)src=(?=["']?(?:\{\{|game:))/g, '$1data-ls-src='); },
    params(p) { params = p; paint(true); },
    restart() { t = 0.001; paused = false; if (live) for (const a of live.doc.getAnimations()) { a.currentTime = 0; a.play(); } },
    pause() { paused = !paused; if (live) for (const a of live.doc.getAnimations()) paused ? a.pause() : a.play(); return paused; },
    get paused() { return paused; },
    stop() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); },
  };
  return api;
}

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
  let id = 'forge-red', source = '', params = {}, settings = [], timer = 0, turn = 0;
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
    id = n; params = {}; source = code.value = s; play.load(s);
    [...chips.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === n)));
  }
  for (const [n, ...name] of SCREENS) chips.append(el('button.chip', { type: 'button', 'data-id': n, onclick: () => open(n) }, S(...name)));
  const pause = el('button.btn.ghost.small', { type: 'button', onclick: () => { pause.textContent = play.pause() ? S('Пуск', 'Play', 'Oynat') : S('Пауза', 'Pause', 'Duraklat'); } }, S('Пауза', 'Pause', 'Duraklat'));
  /** The page with the visitor's values written into it: dropped onto the mod's menu it works at once. */
  function save() {
    const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    let s = source;
    for (const k in params) s = s.replace(new RegExp(`(<meta[^>]*\\bkey="${k}"[^>]*\\bvalue=")[^"]*(")`), (m, a, b) => a + esc(params[k]) + b);
    const a = el('a', { href: URL.createObjectURL(new Blob([s], { type: 'text/html' })), download: `${id}-my.html` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const arena = el('div');
  view.append(el('h1', 'Load Studio'),
    el('p.lead', S('Маленький мод DanmarkGD2050: свой экран загрузки в Minecraft. Верни старый, с молотом и наковальней, возьми готовый или нарисуй свой на HTML.',
      'A little mod by DanmarkGD2050: your own loading screen in Minecraft. Bring back the old one with the hammer and anvil, take a ready one or make yours in HTML.',
      'DanmarkGD2050\'nin küçük modu: Minecraft\'ta kendi yükleme ekranın. Çekiçli eski ekranı geri getir, hazır birini seç ya da HTML ile kendin yap.')),
    el('p.row', el('a.btn.lum', { href: DIR + FILE, download: FILE }, S(`Скачать для Minecraft 26.4 (${KB} КБ)`, `Download for Minecraft 26.4 (${KB} KB)`, `Minecraft 26.4 için indir (${KB} KB)`))),
    el('h2', S('Попробуй прямо здесь', 'Try it right here', 'Burada dene')),
    chips, box,
    el('div.row', el('button.btn.ghost.small', { type: 'button', onclick: () => { play.restart(); pause.textContent = S('Пауза', 'Pause', 'Duraklat'); } }, S('Сначала', 'Restart', 'Baştan')), pause,
      box.requestFullscreen ? el('button.btn.ghost.small', { type: 'button', onclick: () => box.requestFullscreen().catch(() => {}) }, S('Во весь экран', 'Full screen', 'Tam ekran')) : null,
      el('button.btn.lum.small', { type: 'button', onclick: save }, S('Скачать этот экран', 'Download this screen', 'Bu ekranı indir'))),
    el('p.small.muted', { style: { marginTop: '14px' } }, S('Это те же HTML-файлы, что лежат в моде. Поменяй что-нибудь, скачай экран и брось файл мышкой в меню мода. Числа памяти здесь для примера, логотип и блоки в игре настоящие.',
      'These are the same HTML files that are in the mod. Change something, download the screen and drop the file onto the mod\'s menu. The memory numbers here are an example; the logo and blocks are real in the game.',
      'Bunlar moddaki HTML dosyalarının aynısı. Bir şey değiştir, ekranı indir ve dosyayı modun menüsüne bırak. Buradaki bellek sayıları örnektir.')),
    el('div.panel', el('h3', { style: { marginTop: 0 } }, S('Тексты и цвета', 'Texts and colours', 'Yazılar ve renkler')), fields,
      el('details', el('summary', S('Код HTML: меняй, результат сразу виден', 'HTML code: edit it and see the result at once', 'HTML kodu: değiştir, sonucu hemen gör')), code)),
    el('h2', S('Мини-игра: кузница загрузки', 'Mini-game: the loading forge', 'Mini oyun: yükleme demirhanesi')), arena,
    el('h2', S('Что умеет мод', 'What the mod does', 'Mod ne yapar')),
    el('ul',
      el('li', S('Восемь готовых экранов: белый из Forge 1.12.2, красный из 1.20.1, «Космос», «Раскол», терминал с именами файлов и другие.', 'Eight ready screens: the white one from Forge 1.12.2, the red one from 1.20.1, Cosmos, Raskol, a terminal with file names and more.', 'Sekiz hazır ekran: Forge 1.12.2\'nin beyazı, 1.20.1\'in kırmızısı, Uzay, Raskol, terminal ve diğerleri.')),
      el('li', S('Полосы показывают настоящую загрузку: этап, файл, память и процессор.', 'The bars show the real loading: the stage, the file, memory and processor.', 'Çubuklar gerçek yüklemeyi gösterir: aşama, dosya, bellek ve işlemci.')),
      el('li', S('Меню прямо в игре: кнопка «Экран загрузки» в главном меню. Тексты, цвета, своя картинка или GIF.', 'A menu right in the game: the “Loading screen” button on the title screen. Texts, colours, your picture or GIF.', 'Oyunun içinde menü: ana ekranda “Loading screen” düğmesi. Yazılar, renkler, kendi resmin veya GIF.')),
      el('li', S('Свой экран на HTML и CSS с анимациями. JavaScript, видео и звук мод не запускает.', 'Your own screen in HTML and CSS with animations. The mod does not run JavaScript, video or sound.', 'Animasyonlu HTML ve CSS ile kendi ekranın. JavaScript, video ve ses çalışmaz.')))
    , el('h2', S('Как поставить', 'How to install', 'Nasıl kurulur')),
    el('p', S('Нужны Minecraft 26.4 и Fabric Loader 0.20 или новее. Положи jar в папку mods (в лаунчере: сборка → «Моды» → «Файл»). Fabric API и Cosmic Cannon не обязательны, серверу мод не нужен. Старые логотип и молот скачаются с серверов Mojang и Forge, если нажать в меню «Вернуть старые картинки».',
      'You need Minecraft 26.4 and Fabric Loader 0.20 or newer. Put the jar into the mods folder. Fabric API and Cosmic Cannon are not required, and a server does not need the mod. The old logo and hammer are downloaded from Mojang\'s and Forge\'s servers when you press “Get the old pictures” in the menu.',
      'Minecraft 26.4 ve Fabric Loader 0.20+ gerekir. Jar dosyasını mods klasörüne koy. Fabric API ve Cosmic Cannon şart değil, sunucuya gerekmez.')),
    el('p.small.muted', { style: { overflowWrap: 'anywhere' } }, 'SHA-256: ' + SHA),
    el('p.small.muted', S('Шрифт Monocraft: SIL Open Font License 1.1. Мод не связан с Mojang, Microsoft и Forge.', 'The Monocraft font: SIL Open Font License 1.1. The mod is not affiliated with Mojang, Microsoft or Forge.', 'Monocraft yazı tipi: SIL Open Font License 1.1. Mod; Mojang, Microsoft veya Forge ile bağlantılı değildir.')),
    el('p', el('a.btn.ghost', { href: '#/authors' }, S('Другие проекты', 'Other projects', 'Diğer projeler'))));
  const stopGame = game(arena, FORGE, forge);
  const stop = () => { clearTimeout(timer); play.stop(); stopGame(); };
  open(id).catch(e => { console.error(e); box.append(el('p.ls-err', S('Просмотр не загрузился. Обнови страницу.', 'The preview did not load. Refresh the page.', 'Önizleme yüklenmedi. Sayfayı yenile.'))); });
  return stop;
}
