// The preview of Load Studio's screens (25.12.2026): plays the very HTML files of the mod in a frame whose content policy
// forbids every script. This code does the mod's part: {{words}}, var(--words), data-if and the special tags.
// The Mojang logo and the game's textures are not on the site: the logo is a placeholder, the anvil and blocks are ours.
import { el, lang, reduced } from '../core.js';

export const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
export const DIR = 'projects/load-studio/';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PICS = { 'textures/block/oak_planks.png': 'img/blocks/radiant_planks.png', 'textures/block/crafting_table_front.png': 'img/vanilla/crafting_table.png',
  'textures/block/amethyst_block.png': 'img/blocks/blood_crystal_block.png' };
export const FILES = ['textures/block/grass_block_side.png', 'textures/item/diamond_sword.png', 'models/block/anvil.json', 'sounds/random/levelup.ogg', 'textures/entity/creeper/creeper.png',
  'blockstates/oak_stairs.json', 'models/item/bow_pulling_1.json', 'lang/ru_ru.json', 'font/default.json', 'textures/gui/title/minecraft.png'];
const STAGES = [['TextureManager', 'Текстуры', 'Textures', 'Dokular'], ['ModelManager', 'Модели блоков', 'Block models', 'Blok modelleri'], ['SoundManager', 'Звуки', 'Sounds', 'Sesler'],
  ['FontManager', 'Шрифты', 'Fonts', 'Yazı tipleri'], ['ParticleResources', 'Частицы', 'Particles', 'Parçacıklar'], ['LanguageManager', 'Язык', 'Language', 'Dil'], ['ShaderManager', 'Шейдеры', 'Shaders', 'Gölgelendiriciler']];

// ------------------------------------------------------------------ our own pixel anvil: 32 x 32 cells
const ANVIL = [[5, 19, 22, 4], [2, 19, 3, 2], [27, 19, 2, 3], [11, 23, 10, 3], [8, 26, 16, 4]];
/** k: 0..1, one swing of the hammer; it lands at 0.5. */
export function anvil(c, x, y, size, k, iron = '#454a63', light = '#7b82a6') {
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
export function player(box, onLoad) {
  const frame = el('iframe', { sandbox: 'allow-same-origin allow-scripts', title: S('Просмотр экрана загрузки', 'Loading screen preview', 'Yükleme ekranı önizlemesi'), tabindex: '-1' });
  box.append(frame);
  let live = null, params = {}, t = 0, last = performance.now(), paused = reduced(), alive = true, raf = 0, drawn = 0;
  // "scripts allowed" only so that browsers show <canvas>; the policy, first in the head, lets none run
  const HEAD = () => `<meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'"><base href="${new URL('.', location.href.split('#')[0]).href.replace(/"/g, '%22')}"><style>@font-face{font-family:minecraft;src:url(${DIR}fonts/Monocraft.ttf);size-adjust:112.5%}
    html{overflow:hidden;background:#000}body{margin:0;min-height:100vh;font:16px/1.25 minecraft,monospace;color:#000}[data-off]{display:none!important}
    anvil,particles,mojang-logo{display:inline-block}anvil{width:96px;height:96px}anvil canvas,particles canvas{display:block;width:100%;height:100%}
    .ls-logo{width:100%;height:100%;display:grid;place-items:center}.ls-logo b{box-sizing:border-box;width:94%;max-height:100%;padding:.9em 0;white-space:normal;border:3px dashed currentColor;text-align:center;font:400 24px/1.3 minecraft}</style>`;
  const size = () => { const k = box.clientWidth / 854; frame.style.transform = `scale(${k})`; };
  const ro = new ResizeObserver(size); ro.observe(box);
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (!doc || !doc.body || !frame.srcdoc) return;
    scan(doc);
    t = 0; drawn = 0; paint(true);
    onLoad(live.settings);
  });
  /** Finds everything that changes with time. Runs again after a part of the page was swapped. */
  function scan(doc) {
    const L = { doc, texts: [], attrs: [], conds: [], canv: [], settings: [] };
    for (const m of doc.querySelectorAll('meta[name="setting"]')) L.settings.push({ key: m.getAttribute('key') || '', label: m.getAttribute('label') || m.getAttribute('key'), type: m.getAttribute('type') || 'text', def: m.getAttribute('value') || '' });
    const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) { const s = n.lsText ?? n.data; if (s.includes('{{') && n.parentNode.tagName !== 'STYLE') { n.lsText = s; L.texts.push([n, s]); } }
    for (const n of doc.body.querySelectorAll('*')) {
      for (const [k, v] of Object.entries(n.lsAttrs || {})) L.attrs.push([n, k, v]);
      if (!n.lsAttrs) { n.lsAttrs = {}; for (const a of [...n.attributes]) if (a.name === 'data-ls-src') L.attrs.push([n, 'src', n.lsAttrs.src = a.value]); else if (a.name !== 'content' && a.value.includes('{{')) L.attrs.push([n, a.name, n.lsAttrs[a.name] = a.value]); }
      if (n.hasAttribute('data-if')) L.conds.push([n, n.getAttribute('data-if')]);
      const tag = n.tagName;
      if (tag === 'ANVIL' || tag === 'PARTICLES') { const c = n.querySelector('canvas') || doc.createElement('canvas'); if (!c.isConnected) n.replaceChildren(c); L.canv.push([n, c, tag]); }
      if (tag === 'MOJANG-LOGO') { const d = doc.createElement('div'), b = doc.createElement('b'); d.className = 'ls-logo'; b.textContent = S('Здесь логотип из игры', 'The game\'s logo goes here', 'Oyunun logosu burada'); d.append(b); n.replaceChildren(d); }
    }
    live = L;
  }
  const pic = s => (s.startsWith('mod:') ? DIR + s.slice(4) : s.startsWith('game:') ? PICS[s.slice(5)] || 'img/blocks/luminite_block.png' : s);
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
  const local = h => h.replaceAll('mod:', DIR).replace(/(\s)src=(?=["']?(?:\{\{|game:))/g, '$1data-ls-src=');
  const api = {
    // scripts in a pasted page never run, as in the mod; src is filled in by paint(), so that nothing is requested under a name like {{image}}
    load(html) { live = null; frame.srcdoc = '<!doctype html>' + HEAD() + local(html.replace(/<!doctype[^>]*>/i, '')); },
    /** Changes the layers of a studio page in place. rows: [html, ...]; only the changed ones are rebuilt, so nothing blinks. */
    patch(style, rows) {
      const doc = live && live.doc, all = doc && doc.querySelector('.ls-all');
      if (!all) return false;
      const st = all.previousElementSibling; if (st && st.tagName === 'STYLE' && st.lsText !== style) { st.textContent = style.replaceAll('mod:', DIR); st.lsText = style; }
      const have = [...all.children].filter(n => n.lsRow != null), byRow = new Map(have.map(n => [n.lsRow, n])), next = [];
      rows.forEach((h, i) => {
        let n = byRow.get(h);
        if (n) byRow.delete(h);
        else {
          const tpl = doc.createElement('template'); tpl.innerHTML = local(h); const fresh = doc.importNode(tpl.content.firstElementChild, true);
          const old = have[i], cut = s => s.slice(s.indexOf('><') + 1);
          // only the outer box moved: keep the picture and its animation running
          if (old && byRow.get(old.lsRow) === old && cut(old.lsRow) === cut(h)) { byRow.delete(old.lsRow); old.setAttribute('style', fresh.getAttribute('style')); if (fresh.hasAttribute('data-if')) old.setAttribute('data-if', fresh.getAttribute('data-if')); else { old.removeAttribute('data-if'); old.removeAttribute('data-off'); } n = old; } else n = fresh;
          n.lsRow = h;
        }
        next.push(n);
      });
      if (next.length !== all.children.length || next.some((n, i) => all.children[i] !== n)) { for (const c of [...all.children]) if (!next.includes(c)) c.remove(); next.forEach((n, i) => { if (all.children[i] !== n) all.insertBefore(n, all.children[i] || null); }); }
      scan(doc); paint(true);
      return true;
    },
    get doc() { return live && live.doc; },
    params(p) { params = p; paint(true); },
    restart() { t = 0.001; paused = false; if (live) for (const a of live.doc.getAnimations()) { a.currentTime = 0; a.play(); } },
    pause() { paused = !paused; if (live) for (const a of live.doc.getAnimations()) paused ? a.pause() : a.play(); return paused; },
    get paused() { return paused; },
    stop() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); },
  };
  return api;
}

