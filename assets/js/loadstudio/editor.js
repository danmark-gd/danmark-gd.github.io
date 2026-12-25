// The visual editor of Load Studio (25.12.2026). Its twin is EditorScreen.java in the mod: the same buttons in the same
// places, the same layers and properties (studio.json), the same file. Change one, change the other.
import { el, lang, store } from '../core.js';
import { S, DIR, player } from './player.js';
import { K, useStudio, def, toHtml, fromHtml, layerHtml, bgHtml, styleHtml, n } from './model.js';

const W = 854, H = 480, name = o => (lang() === 'ru' ? o.ru : o.en), optName = o => (lang() === 'ru' ? o[1] : o[2] ?? o[1]);
const clone = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r1 = v => Math.round(v * 10) / 10;
const KEEP = ['img', 'logo', 'anvil', 'text'];   // corners keep the proportions
const rot = (x, y, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };

export async function loadStudio() { if (!K) useStudio(await (await fetch(DIR + 'studio.json')).json()); return K; }
/** The layered twin of a built-in screen: %key% stands for a field of its menu. */
export function twin(o, f) {
  const fill = (x, d) => { for (const k in x) if (typeof x[k] === 'string' && /%\w+%/.test(x[k])) { const v = x[k].replace(/%(\w+)%/g, (m, q) => f[q] ?? ''); x[k] = typeof d[k] === 'number' ? +v || 0 : v; } };
  const m = clone(o); fill(m.bg, K.bg.defs);
  m.layers = m.layers.filter(l => !l.only || !['', '0', 'false'].includes(f[l.only] ?? '')).map(l => { delete l.only; const d = def(l.t).defs, q = { ...d, ...l }; fill(q, d); return q; });
  return { title: m.title, about: '', base: null, bg: { ...K.bg.defs, ...m.bg }, layers: m.layers };
}

/** The draft survives closing the tab; pictures make it large, so it lives in IndexedDB. */
const db = () => new Promise((ok, no) => { const q = indexedDB.open('cc-loadstudio', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
export async function draft(v) {
  try { const d = await db(), t = d.transaction('kv', v === undefined ? 'readonly' : 'readwrite').objectStore('kv'), q = v === undefined ? t.get('draft') : t.put(v, 'draft'); return await new Promise(ok => { q.onsuccess = () => ok(q.result ?? null); q.onerror = () => ok(null); }); } catch (e) { return null; }
}

/** Any picture as something the mod can read: png, jpg and gif stay, the rest becomes png; huge photos are made smaller. */
async function readPicture(file) {
  const url = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  const size = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(S('Это не картинка: ', 'Not a picture: ') + file.name)); i.src = src; });
  const src = await url(file), im = await size(src), big = Math.max(im.naturalWidth, im.naturalHeight);
  if (file.type === 'image/gif' || /^image\/(png|jpeg)$/.test(file.type) && big <= 1920) return { src, w: im.naturalWidth, h: im.naturalHeight };
  const k = Math.min(1, 1920 / big), c = el('canvas', { width: Math.round((im.naturalWidth || 512) * k), height: Math.round((im.naturalHeight || 512) * k) });
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return { src: c.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.88), w: c.width, h: c.height };
}

export function editor(view, model, { exit } = {}) {
  let m = model, sel = -1, tab = -1, undo = [], redo = [], lastKey = '', lastAt = 0, clip = null, saved = true, guides = [], drag = null, saveT = 0;
  const stage = el('div.lse-stage'), over = el('div.lse-over', { tabindex: '0', 'aria-label': S('Холст', 'Canvas') }), list = el('div.lse-layers'), props = el('div.lse-props'), hint = el('span.lse-hint', { 'aria-live': 'polite' });
  const play = player(stage, () => refresh());
  const title = el('input.lse-title', { type: 'text', maxlength: '60', value: m.title, 'aria-label': S('Название', 'Name'), oninput: () => { touch('title'); m.title = title.value; changed(); } });
  const B = (ru, en, fn, cls = '', o = {}) => el('button' + cls, { type: 'button', onclick: fn, ...o }, S(ru, en));
  const bUndo = B('Отменить', 'Undo', () => step(undo, redo)), bRedo = B('Вернуть', 'Redo', () => step(redo, undo));
  const bPlay = B('Пауза', 'Pause', () => { bPlay.textContent = play.pause() ? S('Пуск', 'Play') : S('Пауза', 'Pause'); });
  const file = (accept, multiple, fn) => { const i = el('input', { type: 'file', accept, multiple, onchange: () => fn([...i.files]) }); i.click(); };
  const say = (s, bad) => { hint.textContent = s; hint.classList.toggle('bad', !!bad); clearTimeout(say.t); say.t = setTimeout(() => { hint.classList.remove('bad'); hint.textContent = HINT; }, 6000); };
  const HINT = S('Тяни мышкой, за углы меняй размер, колёсико: больше или меньше', 'Drag to move, corners to resize, wheel for bigger or smaller');
  hint.textContent = HINT;

  // ---- history
  const snap = () => JSON.stringify({ bg: m.bg, layers: m.layers, title: m.title });
  function touch(key) {
    const now = Date.now();
    if (key !== lastKey || now - lastAt > 900) { undo.push(snap()); if (undo.length > 100) undo.shift(); redo = []; }
    lastKey = key; lastAt = now;
  }
  function step(from, to) {
    if (!from.length) return;
    to.push(snap()); const o = JSON.parse(from.pop());
    m.bg = o.bg; m.layers = o.layers; m.title = title.value = o.title; lastKey = ''; sel = Math.min(sel, m.layers.length - 1);
    changed(); panel();
  }
  function changed() {
    saved = false; clearTimeout(saveT); saveT = setTimeout(() => draft(toHtml(m)), 800);
    refresh();
  }
  function refresh() {
    // the chosen layer is always visible, even if it waits for the end of loading
    const rows = bgHtml(m.bg, !!m.base), at = [];
    m.layers.forEach((l, i) => { if (l.hide) return; const [st, inner, cond] = layerHtml(l); at[i] = rows.length; rows.push(`<div class="ls-l"${cond && i !== sel ? ` data-if="${cond.replace('<', '&lt;').replace('>', '&gt;')}"` : ''} style="${st}">${inner}</div>`); });
    if (!play.patch(styleHtml(m), rows) && play.doc) play.load(toHtml(m));
    refresh.at = at;
    bUndo.disabled = !undo.length; bRedo.disabled = !redo.length;
    frame();
  }
  // ---- geometry (854 x 480)
  function sizeOf(l, i) {
    if (l.t !== 'text') return [+l.w, +l.h];
    const row = refresh.at && refresh.at[i], all = play.doc && play.doc.querySelector('.ls-all'), e = all && all.children[row], h = String(l.text).split('\n').length * l.size * 1.25;
    return [e && e.offsetWidth || Math.max(...String(l.text).split('\n').map(s => s.length)) * l.size * 0.66, h];
  }
  function rect(i) { const l = m.layers[i], [w, h] = sizeOf(l, i), x = l.t === 'text' && l.align !== 'l' ? (l.align === 'r' ? l.x - w : l.x - w / 2) : +l.x; return { x, y: +l.y, w, h, cx: x + w / 2, cy: +l.y + h / 2, rot: +l.rot || 0 }; }
  function put(i, cx, cy, w, h) { const l = m.layers[i]; l.x = r1(l.t === 'text' ? (l.align === 'l' ? cx - w / 2 : l.align === 'r' ? cx + w / 2 : cx) : cx - w / 2); l.y = r1(cy - h / 2); }
  const inside = (i, x, y) => { const r = rect(i), [a, b] = rot(x - r.cx, y - r.cy, -r.rot); return Math.abs(a) <= Math.max(r.w / 2, 6) && Math.abs(b) <= Math.max(r.h / 2, 6); };
  function pick(x, y) {
    if (sel >= 0 && m.layers[sel] && !m.layers[sel].hide && inside(sel, x, y) && !wide(sel)) return sel;
    for (let i = m.layers.length - 1; i >= 0; i--) if (!m.layers[i].hide && !wide(i) && inside(i, x, y)) return i;
    return -1;
  }
  /** Particles over the whole screen would catch every click: they are chosen in the list. */
  const wide = i => m.layers[i].t === 'dots' && m.layers[i].w >= W * 0.9;
  const HS = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
  function handles(i) { const l = m.layers[i], r = rect(i); return HS.filter(([a, b]) => (l.t !== 'text' && !(l.t === 'logo' || l.t === 'anvil')) || (a && b)).map(([a, b]) => { const [x, y] = rot(a * r.w / 2, b * r.h / 2, r.rot); return { a, b, x: r.cx + x, y: r.cy + y }; }); }
  function knob(i) { const r = rect(i), [x, y] = rot(0, -r.h / 2 - 22 / scale(), r.rot); return { x: r.cx + x, y: r.cy + y }; }
  const scale = () => (over.clientWidth || W) / W;
  function frame() {
    const k = scale(), out = guides.map(g => el('i.g', { style: g[0] === 'x' ? { left: g[1] * k + 'px', top: 0, bottom: 0, width: '1px' } : { top: g[1] * k + 'px', left: 0, right: 0, height: '1px' } }));
    if (sel >= 0 && m.layers[sel] && !m.layers[sel].hide) {
      const r = rect(sel), q = knob(sel);
      out.push(el('i.f', { style: { left: r.x * k + 'px', top: r.y * k + 'px', width: r.w * k + 'px', height: r.h * k + 'px', transform: `rotate(${r.rot}deg)` } }));
      for (const h of handles(sel)) out.push(el('i.h', { style: { left: h.x * k + 'px', top: h.y * k + 'px' } }));
      out.push(el('i.h.r', { style: { left: q.x * k + 'px', top: q.y * k + 'px' } }));
    }
    over.replaceChildren(...out);
  }
  function snapTo(i, r) {
    const lim = 6 / scale(), X = [0, W / 2, W], Y = [0, H / 2, H];
    m.layers.forEach((l, j) => { if (j !== i && !l.hide && !wide(j)) { const q = rect(j); X.push(q.x, q.cx, q.x + q.w); Y.push(q.y, q.cy, q.y + q.h); } });
    const best = (c, half, all) => { let d = lim, g = null; for (const v of all) for (const e of [0, -half, half]) if (Math.abs(v - c - e) < Math.abs(d)) { d = v - c - e; g = v; } return g == null ? [0, null] : [d, g]; };
    const flat = r.rot % 180 === 0, [dx, gx] = best(r.cx, flat ? r.w / 2 : 0, X), [dy, gy] = best(r.cy, flat ? r.h / 2 : 0, Y);
    guides = []; if (gx != null) guides.push(['x', gx]); if (gy != null) guides.push(['y', gy]);
    return [dx, dy];
  }
  // ---- pointer
  const at = e => { const b = over.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };
  over.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); over.focus({ preventScroll: true });
    const [x, y] = at(e), reach = (e.pointerType === 'touch' ? 20 : 9) / scale();
    let mode = '';
    if (sel >= 0 && m.layers[sel] && !m.layers[sel].hide) {
      const q = knob(sel); if (Math.hypot(q.x - x, q.y - y) < reach) mode = 'rot';
      else { const h = handles(sel).find(p => Math.hypot(p.x - x, p.y - y) < reach); if (h) mode = h; }
    }
    if (!mode) { const i = pick(x, y); if (i !== sel) { choose(i); } if (i < 0) return; mode = 'move'; }
    drag = { mode, x, y, r: rect(sel), l: clone(m.layers[sel]), moved: false };
    over.setPointerCapture(e.pointerId);
  });
  over.addEventListener('pointermove', e => {
    if (!drag) return;
    const [x, y] = at(e), dx = x - drag.x, dy = y - drag.y, l = m.layers[sel], r = drag.r;
    if (!drag.moved) { if (Math.hypot(dx, dy) * scale() < 3) return; lastKey = ''; touch('drag'); drag.moved = true; }
    if (drag.mode === 'move') {
      let cx = r.cx + dx, cy = r.cy + dy;
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) cy = r.cy; else cx = r.cx; }
      if (e.altKey) guides = []; else { const [a, b] = snapTo(sel, { ...r, cx, cy }); cx += a; cy += b; }
      put(sel, cx, cy, r.w, r.h);
    } else if (drag.mode === 'rot') {
      let a = Math.atan2(y - r.cy, x - r.cx) * 180 / Math.PI + 90; if (a > 180) a -= 360;
      l.rot = e.altKey ? Math.round(a) : Math.abs(a - Math.round(a / 45) * 45) < 4 ? Math.round(a / 45) * 45 : Math.round(a); if (l.rot === -180) l.rot = 180;
    } else resize(drag.mode, ...rot(dx, dy, -r.rot), e.shiftKey);
    changed(); values();
  });
  function resize({ a, b }, lx, ly, free) {
    const l = m.layers[sel], r = drag.r, o = drag.l; let w = Math.max(4, r.w + a * lx), h = Math.max(4, r.h + b * ly);
    if (a && b && KEEP.includes(l.t) && (!free || l.t === 'text')) { const k = Math.max(w / r.w, h / r.h); w = r.w * k; h = r.h * k; }
    if (l.t === 'text') { const k = clamp(w / r.w, 6 / o.size, 200 / o.size); l.size = r1(o.size * k); w = r.w * k; h = r.h * k; } else { l.w = r1(w); l.h = r1(h); }
    const [sx, sy] = rot(a * (w - r.w) / 2, b * (h - r.h) / 2, r.rot);
    put(sel, r.cx + sx, r.cy + sy, w, h);
  }
  const drop = () => { if (drag) { drag = null; guides = []; frame(); } };
  over.addEventListener('pointerup', drop); over.addEventListener('pointercancel', drop);
  over.addEventListener('dblclick', () => { const t = props.querySelector('textarea'); if (t) { t.focus(); t.select(); } else if (sel >= 0 && m.layers[sel].t === 'img') pictures(s => set(m.layers[sel], 'src', s)); });
  function bigger(k) {
    if (sel < 0) return;
    touch('scale'); const l = m.layers[sel], r = rect(sel);
    if (l.t === 'text') { const s = clamp(l.size * k, 6, 200); k = s / l.size; l.size = r1(s); } else { l.w = r1(Math.max(4, l.w * k)); l.h = r1(Math.max(4, l.h * k)); }
    put(sel, r.cx, r.cy, r.w * k, r.h * k); changed(); values();
  }
  over.addEventListener('wheel', e => { if (sel < 0) return; e.preventDefault(); bigger(e.deltaY < 0 ? 1.06 : 1 / 1.06); }, { passive: false });

  // ---- layers
  function choose(i) { sel = i; refresh(); panel(); }
  function insert(l) { touch('add' + Date.now()); m.layers.push(l); sel = m.layers.length - 1; changed(); panel(); }
  function add(t) { if (t === 'img') return pictures((s, w, h) => insert(picture(s, w, h))); insert({ ...def(t).defs }); if (t === 'text') setTimeout(() => { const x = props.querySelector('textarea'); if (x) { x.focus(); x.select(); } }); }
  const picture = (src, w = 64, h = 64) => { const small = w <= 64 && h <= 64, k = small ? 128 / Math.max(w, h) : Math.min(1, 420 / w, 300 / h), a = r1(w * k), b = r1(h * k); return { ...def('img').defs, src, w: a, h: b, x: r1(427 - a / 2), y: r1(240 - b / 2), pix: small }; };
  function act(k) {
    if (sel < 0) return;
    const l = m.layers[sel]; lastKey = ''; touch(k);
    if (k === 'copy') { const c = clone(l); c.x = +c.x + 16; c.y = +c.y + 16; m.layers.splice(++sel, 0, c); }
    else if (k === 'del') { m.layers.splice(sel, 1); sel = -1; }
    else if (k === 'up' && sel < m.layers.length - 1) { m.layers.splice(sel + 1, 0, m.layers.splice(sel, 1)[0]); sel++; }
    else if (k === 'down' && sel > 0) { m.layers.splice(sel - 1, 0, m.layers.splice(sel, 1)[0]); sel--; }
    else if (k === 'mid') { const r = rect(sel); put(sel, W / 2, r.cy, r.w, r.h); }
    changed(); panel();
  }
  const label = l => name(def(l.t)) + (l.t === 'text' ? ': ' + String(l.text).replace(/\n/g, ' ') : '');

  // ---- the right column
  const live = [];
  function set(o, k, v) { touch(k); o[k] = v; changed(); values(); if (k === 'align' || k === 'src') panel(); }
  function values() { for (const f of live) f(); }
  function row(o, p) {
    const wrap = (...c) => el('div.lse-row', el('label', name(p)), el('div', ...c));
    if (p.t === 'num') {
      const a = el('input', { type: 'number', step: String(p.step), oninput: () => a.value !== '' && set(o, p.k, +a.value), 'aria-label': name(p) }), b = el('input', { type: 'range', min: String(p.min), max: String(p.max), step: String(p.step), oninput: () => set(o, p.k, +b.value), 'aria-label': name(p) });
      live.push(() => { if (document.activeElement !== a) a.value = n(o[p.k]); if (document.activeElement !== b || +b.value !== +o[p.k]) b.value = o[p.k]; });
      return wrap(a, b);
    }
    if (p.t === 'color') {
      const a = el('input', { type: 'color', oninput: () => set(o, p.k, a.value), 'aria-label': name(p) }), t = el('input', { type: 'text', maxlength: '9', oninput: () => { if (/^#[0-9a-f]{3,8}$/i.test(t.value)) set(o, p.k, t.value); }, 'aria-label': name(p) }), no = p.empty ? B('Нет', 'None', () => set(o, p.k, '')) : null;
      live.push(() => { const v = o[p.k] || ''; a.value = /^#[0-9a-f]{6}/i.test(v) ? v.slice(0, 7) : '#808080'; a.classList.toggle('off', !v); if (document.activeElement !== t) t.value = v; if (no) no.setAttribute('aria-pressed', String(!v)); });
      return wrap(a, t, no);
    }
    if (p.t === 'sel' || p.t === 'font') {
      const s = el('select', { onchange: () => set(o, p.k, s.value), 'aria-label': name(p) }, (p.t === 'font' ? K.fonts : p.opts).map(x => el('option', { value: x[0] }, optName(x))));
      live.push(() => (s.value = o[p.k])); return wrap(s);
    }
    if (p.t === 'bool') { const b = el('button.lse-sw', { type: 'button', onclick: () => set(o, p.k, !o[p.k]) }); live.push(() => { b.textContent = o[p.k] ? S('Да', 'Yes') : S('Нет', 'No'); b.setAttribute('aria-pressed', String(!!o[p.k])); }); return wrap(b); }
    if (p.t === 'text') { const a = el('textarea', { rows: '2', oninput: () => set(o, p.k, a.value), 'aria-label': name(p) }); live.push(() => { if (document.activeElement !== a) a.value = o[p.k]; }); return wrap(a); }
    if (p.t === 'data') return wrap(el('div.lse-chips', K.data.map(x => el('button', { type: 'button', onclick: () => { const a = props.querySelector('textarea'), i = a.selectionStart ?? a.value.length; set(o, p.k, a.value.slice(0, i) + x[0] + a.value.slice(a.selectionEnd ?? i)); a.value = o[p.k]; } }, optName(x)))));
    if (p.t === 'scale') return wrap(B('− Меньше', '− Smaller', () => bigger(1 / 1.15)), B('+ Больше', '+ Bigger', () => bigger(1.15)));
    if (p.t === 'img') return wrap(B(o[p.k] ? 'Заменить' : 'Выбрать', o[p.k] ? 'Replace' : 'Choose', () => pictures(s => set(o, p.k, s))), p.empty && o[p.k] ? B('Убрать', 'Remove', () => set(o, p.k, '')) : null);
    return null;
  }
  function panel() {
    list.replaceChildren(...m.layers.map((l, i) => el('div.lse-layer' + (i === sel ? '.on' : '') + (l.hide ? '.hid' : ''), el('button', { type: 'button', onclick: () => choose(i), 'aria-pressed': String(i === sel) }, label(l)),
      el('button.eye', { type: 'button', 'aria-label': S('Показать или спрятать', 'Show or hide'), onclick: () => { lastKey = ''; touch('hide'); l.hide = !l.hide; changed(); panel(); } }, l.hide ? '○' : '●'))).reverse(),
      el('div.lse-layer' + (sel < 0 ? '.on' : ''), el('button', { type: 'button', onclick: () => choose(-1), 'aria-pressed': String(sel < 0) }, m.base ? S('Фон и основа', 'Background and base') : S('Фон', 'Background'))));
    const on = list.querySelector('.on'); if (on) list.scrollTop = clamp(list.scrollTop, on.offsetTop + on.offsetHeight - list.clientHeight, on.offsetTop);
    live.length = 0;
    const o = sel < 0 ? m.bg : m.layers[sel], d = sel < 0 ? K.bg : def(o.t), rows = [];
    if (sel < 0 && m.base) { const t = el('button.lse-sw', { type: 'button', onclick: () => set(m.bg, 'on', !m.bg.on) }); live.push(() => { t.textContent = m.bg.on ? S('Спрятана', 'Hidden') : S('Видна', 'Visible'); }); rows.push(el('div.lse-row', el('label', S('Старый экран снизу', 'The old screen below')), el('div', t))); }
    props.replaceChildren(el('h4', sel < 0 ? S('Фон', 'Background') : name(d)), ...rows, ...d.props.map(p => row(o, p)));
    if (tab !== sel) props.scrollTop = 0; tab = sel;
    for (const b of acts.children) b.disabled = sel < 0;
    values();
  }
  // ---- pictures
  function pictures(done) {
    const mine = [...new Set([m.bg.src, ...m.layers.map(l => l.src)].filter(s => s && !s.startsWith('mod:')))];
    const close = () => box.remove(), take = (s, i) => { close(); done(s, i && i.naturalWidth, i && i.naturalHeight); };
    const cell = s => { const i = el('img', { src: s.startsWith('mod:') ? DIR + s.slice(4) : s, alt: s.startsWith('mod:') ? s.slice(8, -4) : S('Твоя картинка', 'Your picture') }); return el('button', { type: 'button', onclick: () => take(s, i) }, i); };
    const box = el('div.lse-pop', { role: 'dialog', 'aria-label': S('Картинки', 'Pictures'), onclick: e => { if (e.target === box) close(); }, onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } }, el('div', el('div.lse-top', el('b', S('Картинки и гифки', 'Pictures and GIFs')), B('Взять с компьютера', 'From this computer', () => file('image/*', false, async fs => { try { const p = await readPicture(fs[0]); close(); done(p.src, p.w, p.h); } catch (e) { close(); say(e.message, true); } }), '.main'), B('Закрыть', 'Close', close)),
      el('div.lse-grid', mine.map(cell), K.pics.map(p => cell(`mod:img/${p}.png`)))));
    root.append(box); box.querySelector('.main').focus();
  }
  async function bring(files) {
    const html = files.find(f => /\.html?$/i.test(f.name)), pics = files.filter(f => f.type.startsWith('image/'));
    try {
      if (html) {
        let t = await html.text();
        // a screen made in the game keeps its pictures as files next to it: chosen together, they are put inside
        for (const f of pics) { const p = await readPicture(f), nm = f.name.replace(/&/g, '&amp;'); t = t.replaceAll(`"${nm}"`, `"${p.src}"`).replaceAll(`&quot;src&quot;:&quot;${nm}&quot;`, `&quot;src&quot;:&quot;${p.src}&quot;`).replaceAll(`url('${nm}')`, `url('${p.src}')`); }
        lastKey = ''; touch('open'); open(fromHtml(t)); return;
      }
      for (const f of pics) { const p = await readPicture(f); insert(picture(p.src, p.w, p.h)); }
      if (!pics.length) say(S('Сюда можно бросить картинку, GIF или .html', 'Drop a picture, a GIF or an .html here'), true);
    } catch (e) { say(e.message, true); }
  }
  function open(x) { m = x; title.value = m.title; sel = -1; undo = []; redo = []; play.load(toHtml(m)); panel(); if (m.edited) say(S('Код этого экрана меняли руками: редактор вернёт свой', 'The code was changed by hand: the editor will write its own'), true); saved = true; }
  function save() {
    const a = el('a', { href: URL.createObjectURL(new Blob([toHtml(m)], { type: 'text/html' })), download: (m.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'screen') + '.html' });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); saved = true;
    say(S('Скачано. Брось файл в меню мода «Экран загрузки»', 'Downloaded. Drop the file onto the mod\'s “Loading screen” menu'));
  }
  const acts = el('div.lse-acts', B('Копия', 'Copy', () => act('copy')), B('Удалить', 'Delete', () => act('del'), '.bad'), B('Выше', 'Raise', () => act('up')), B('Ниже', 'Lower', () => act('down')), B('По центру', 'Centre', () => act('mid')));
  const root = el('div.lse', { style: Object.fromEntries(Object.entries(K.theme).map(([k, v]) => ['--e-' + k, v])) },
    el('div.lse-top', title, bUndo, bRedo, bPlay, B('Открыть', 'Open', () => file('.html,.htm,image/*', true, bring)), B('Скачать', 'Download', save, '.main'), exit ? B('Выйти', 'Exit', () => exit()) : null),
    el('div.lse-mid', el('div.lse-add', K.layers.map(d => el('button', { type: 'button', onclick: () => add(d.id) }, '+ ' + name(d)))), el('div.lse-canvas', el('div.lse-box', stage, over), acts, hint), el('div.lse-side', el('h4', S('Слои', 'Layers')), list, props)));
  for (const [k, v] of Object.entries(K.theme)) root.style.setProperty('--e-' + k, v);
  root.addEventListener('dragover', e => e.preventDefault()); root.addEventListener('drop', e => { e.preventDefault(); bring([...e.dataTransfer.files]); });
  root.addEventListener('paste', e => { const f = [...e.clipboardData.files].filter(x => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); bring(f); } });
  const keys = e => {
    if (!root.isConnected) return removeEventListener('keydown', keys);
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || root.querySelector('.lse-pop')) return;
    const c = e.ctrlKey || e.metaKey, l = m.layers[sel], go = f => { e.preventDefault(); e.stopPropagation(); f(); };
    if (c && e.code === 'KeyZ') return go(() => (e.shiftKey ? step(redo, undo) : step(undo, redo)));
    if (c && e.code === 'KeyY') return go(() => step(redo, undo));
    if (c && e.code === 'KeyS') return go(save);
    if (c && e.code === 'KeyV' && clip) return go(() => { const q = clone(clip); q.x = +q.x + 16; q.y = +q.y + 16; clip = clone(q); insert(q); });
    if (!l) return;
    if (c && e.code === 'KeyD') return go(() => act('copy'));
    if (c && e.code === 'KeyC' && !String(getSelection())) return go(() => { clip = clone(l); });
    if (c) return;
    if (e.key === 'Delete' || e.key === 'Backspace') return go(() => act('del'));
    if (e.key === 'Escape') return go(() => choose(-1));
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) go(() => { touch('move'); const k = e.shiftKey ? 10 : 1; l.x = +l.x + d[0] * k; l.y = +l.y + d[1] * k; changed(); values(); });
  };
  addEventListener('keydown', keys, true);
  const ro = new ResizeObserver(frame); ro.observe(over);
  view.append(root); play.load(toHtml(m)); panel();
  if (m.edited) say(S('Код этого экрана меняли руками: редактор вернёт свой', 'The code was changed by hand: the editor will write its own'), true);
  return { open, root, get model() { return m; }, stop() { clearTimeout(saveT); if (!saved) draft(toHtml(m)); play.stop(); ro.disconnect(); removeEventListener('keydown', keys, true); } };
}
