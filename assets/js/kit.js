// The site's little game engine (16.12.2026). Every arcade game is a {start, update, draw} on a pixel canvas: fixed
// logical size scaled up with crisp pixels, keyboard and touch, a start screen, pause, game over with the best score,
// the game's achievement, particles, floating text, screen shake, 8-bit sounds, and hitboxes that are drawn smaller
// than the pictures (a hit is a hit you can see). Endless games get harder with time (g.level).
import { el, lang, store, achieve } from './core.js';
import { sfx } from './audio.js';
import { gamePlayed, goalReached } from './life.js';

export const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
export const rand = (a, b) => a + Math.random() * (b - a);
export const irand = (a, b) => Math.floor(rand(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Boxes overlap; each box {x, y, w, h}; k shrinks both (0.8 = the inner 80 %, the forgiving hitbox). */
export function hit(a, b, k = 0.8) {
  const ax = a.x + a.w * (1 - k) / 2, ay = a.y + a.h * (1 - k) / 2, aw = a.w * k, ah = a.h * k;
  const bx = b.x + b.w * (1 - k) / 2, by = b.y + b.h * (1 - k) / 2, bw = b.w * k, bh = b.h * k;
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
export const circleHit = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;

export function best(id) { return store.get('best', {})[id]; }
export function setBest(id, v, lower = false) {
  const b = store.get('best', {});
  const old = b[id];
  if (old == null || (lower ? v < old : v > old)) { b[id] = v; store.set('best', b); return true; }
  return false;
}

const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyJ: 'fire', KeyX: 'fire', KeyZ: 'alt', KeyK: 'alt', Enter: 'start', KeyP: 'pause', Escape: 'pause',
  KeyF: 'f', KeyE: 'e', KeyQ: 'q', KeyR: 'r', ShiftLeft: 'shift' };

/**
 * Makes a game in view. meta: the game's entry of gamelist.js. def: {w, h, bg, pad, pointer, help, start(g), update(g, dt),
 * draw(g, c), score(g) -> number for the record, lower: true if less is better, keys: extra code -> name}.
 * Returns a cleanup function.
 */
export function game(view, meta, def) {
  const W = def.w || 480, H = def.h || 270;
  const canvas = el('canvas', { width: W, height: H, tabindex: '0', 'aria-label': S(...meta.name) });
  // the HUD and the overlay scale with the box (container units), so on a phone the title and the button still fit
  const hud = el('div.ghud', { style: { fontSize: 'clamp(8px, 2.5cqw, 12px)' } }, el('span.l'), el('span.c'), el('span.r'));
  const over = el('div.gover', { style: { fontSize: 'clamp(8px, 2.6cqw, 13px)', gap: 'clamp(5px, 2.2cqw, 14px)', lineHeight: '1.6' } });
  const box = el('div.gbox', { style: { aspectRatio: `${W} / ${H}`, containerType: 'inline-size' } }, canvas, hud, over);
  const fit = nodes => {
    for (const n of nodes) {
      if (n.tagName === 'H3') n.style.fontSize = 'clamp(12px, 4.2cqw, 20px)';
      else if (n.tagName === 'BUTTON') Object.assign(n.style, { fontSize: 'clamp(9px, 2.6cqw, 12px)', padding: 'clamp(6px, 1.7cqw, 11px) clamp(10px, 3.2cqw, 18px)' });
    }
    return nodes;
  };
  const padBox = el('div.gpad');
  const help = el('p.ghelp', def.help ? S(...def.help) : '');
  view.append(box, padBox, help);
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = false;

  const keys = {}, pressed = {};
  const g = {
    W, H, c, t: 0, level: 1, score: 0, lives: 3, state: 'ready', keys, pressed, meta,
    ptr: { x: W / 2, y: H / 2, down: false, clicked: false, released: false },
    parts: [], texts: [], shakeT: 0, shakeA: 0, data: {},
    sfx, best: () => best(meta.id),
    shake(a = 4, t = 0.25) { this.shakeA = Math.max(this.shakeA, a); this.shakeT = Math.max(this.shakeT, t); },
    burst(x, y, n = 12, color = '#ffd23f', speed = 80, life = 0.6, size = 2) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color, size, g: 120 });
      }
    },
    float(x, y, text, color = '#ffff55') { this.texts.push({ x, y, text, color, life: 1 }); },
    add(n) { this.score += n; },
    over(win = false) {
      if (this.state !== 'play') return;
      this.state = 'over';
      const sc = def.score ? def.score(this) : Math.floor(this.score);
      const rec = setBest(meta.id, sc, !!meta.lower);
      sfx(win ? 'win' : 'lose');
      if (meta.goal != null && (meta.lower ? sc <= meta.goal : sc >= meta.goal)) goalReached(meta.id);
      showOver(sc, rec, win);
    },
    goalCheck(sc) { if (meta.goal != null && (meta.lower ? sc <= meta.goal : sc >= meta.goal)) goalReached(meta.id); },
  };

  function showOver(sc, rec, win) {
    const b = best(meta.id);
    // (replaceChildren would print a null as the word "null": the missing parts are left out)
    over.replaceChildren(...fit([el('h3', win ? S('Победа!', 'Victory!', 'Zafer!') : S('Игра окончена', 'Game over', 'Oyun bitti')),
      el('div', S('Счёт', 'Score', 'Skor') + ': ' + sc), el('div', (rec ? S('Новый рекорд!', 'New record!', 'Yeni rekor!') : S('Рекорд', 'Best', 'Rekor') + ': ' + b)),
      meta.goal != null ? el('div', { style: { color: '#aaec54', fontSize: '11px' } }, S('Цель', 'Goal', 'Hedef') + ': ' + meta.goal) : null,
      def.overExtra ? def.overExtra(g) : null,
      el('button.btn.lum', { type: 'button', onclick: restart }, S('Ещё раз', 'Again', 'Tekrar'))].filter(Boolean)));
    over.hidden = false;
    over.querySelector('button').focus();
  }
  function showReady() {
    over.replaceChildren(...fit([el('h3', S(...meta.name)), el('div', { style: { maxWidth: '40ch' } }, S(...meta.desc)),
      el('button.btn.lum', { type: 'button', onclick: begin }, S('Играть', 'Play', 'Oyna')),
      best(meta.id) != null ? el('div', { style: { fontSize: 'clamp(8px, 2.2cqw, 11px)' } }, S('Рекорд', 'Best', 'Rekor') + ': ' + best(meta.id)) : null].filter(Boolean)));
    over.hidden = false;
  }
  function begin() {
    over.hidden = true;
    g.t = 0; g.level = 1; g.score = 0; g.lives = def.lives ?? 3; g.parts = []; g.texts = []; g.data = {};
    g.state = 'play';
    def.start && def.start(g);
    gamePlayed(meta.id);
    sfx('select');
    canvas.focus({ preventScroll: true });
  }
  function restart() { begin(); }
  function pause(on) {
    if (g.state === 'play' && on) { g.state = 'pause'; over.replaceChildren(...fit([el('h3', S('Пауза', 'Paused', 'Duraklatıldı')), el('button.btn.lum', { type: 'button', onclick: () => pause(false) }, S('Дальше', 'Continue', 'Devam'))])); over.hidden = false; }
    else if (g.state === 'pause' && !on) { g.state = 'play'; over.hidden = true; canvas.focus({ preventScroll: true }); }
  }

  // ---------------------------------------------------------------- input
  const map = { ...KEYMAP, ...(def.keys || {}) };
  const kd = e => {
    if (!box.isConnected) return;
    const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName) && !def.typing;
    if (typing) return;
    if (def.onKey && g.state === 'play' && def.onKey(g, e) === true) { e.preventDefault(); return; }
    const k = map[e.code];
    if (!k) return;
    if (['up', 'down', 'left', 'right', 'jump'].includes(k) && (g.state === 'play' || document.activeElement === canvas)) e.preventDefault();
    if (k === 'pause') { pause(g.state === 'play'); return; }
    if ((k === 'start' || k === 'jump') && g.state === 'ready' && document.activeElement === canvas) { begin(); e.preventDefault(); return; }
    if (!keys[k]) pressed[k] = true;
    keys[k] = true;
  };
  const ku = e => { const k = map[e.code]; if (k) keys[k] = false; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  const toLocal = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  canvas.addEventListener('pointerdown', e => {
    const p = toLocal(e); Object.assign(g.ptr, p, { down: true, clicked: true });
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    if (def.pointer === false && g.state === 'play') { pressed.jump = true; keys.jump = true; }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', e => { Object.assign(g.ptr, toLocal(e)); });
  canvas.addEventListener('pointerup', () => { g.ptr.down = false; g.ptr.released = true; if (def.pointer === false) keys.jump = false; });
  canvas.addEventListener('pointercancel', () => { g.ptr.down = false; keys.jump = false; });
  for (const grp of def.pad || []) {
    const gEl = el('div.grp');
    for (const [label, k] of grp) {
      const b = el('button', { type: 'button' }, label);
      const on = e => { e.preventDefault(); if (g.state === 'ready') begin(); if (!keys[k]) pressed[k] = true; keys[k] = true; };
      const off = e => { e.preventDefault(); keys[k] = false; };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
      gEl.append(b);
    }
    padBox.append(gEl);
  }

  // ---------------------------------------------------------------- loop
  let last = performance.now(), raf = 0, alive = true;
  const blur = () => pause(true);
  addEventListener('blur', blur);
  const vis = () => { if (document.hidden) pause(true); };
  document.addEventListener('visibilitychange', vis);
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (!box.isConnected) { cleanup(); return; }
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (g.state === 'play') {
      g.t += dt;
      g.level = 1 + g.t / (def.levelEvery || 30);
      def.update(g, dt);
    }
    for (const p of g.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; }
    g.parts = g.parts.filter(p => p.life > 0);
    for (const t of g.texts) { t.life -= dt * 0.9; t.y -= 24 * dt; }
    g.texts = g.texts.filter(t => t.life > 0);
    if (g.shakeT > 0) g.shakeT -= dt; else g.shakeA = 0;
    c.save();
    if (g.shakeA) c.translate(rand(-g.shakeA, g.shakeA), rand(-g.shakeA, g.shakeA));
    c.fillStyle = def.bg || '#0b0820'; c.fillRect(-10, -10, W + 20, H + 20);
    def.draw(g, c);
    for (const p of g.parts) { c.globalAlpha = Math.max(0, p.life / p.max); c.fillStyle = p.color; c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); }
    c.globalAlpha = 1;
    c.font = '8px "Press Start 2P", monospace'; c.textAlign = 'center';
    for (const t of g.texts) { c.globalAlpha = Math.max(0, t.life); c.fillStyle = '#000'; c.fillText(t.text, t.x + 1, t.y + 1); c.fillStyle = t.color; c.fillText(t.text, t.x, t.y); }
    c.globalAlpha = 1; c.textAlign = 'left';
    c.restore();
    const hudL = def.hud ? def.hud(g) : null;
    hud.children[0].textContent = hudL ? hudL[0] : S('Счёт', 'Score', 'Skor') + ' ' + Math.floor(g.score);
    hud.children[1].textContent = hudL ? hudL[1] || '' : '';
    hud.children[2].textContent = hudL ? hudL[2] || '' : (g.lives > 0 && def.lives !== 0 ? '♥'.repeat(Math.min(g.lives, 10)) : '');
    for (const k in pressed) pressed[k] = false;
    g.ptr.clicked = false; g.ptr.released = false;
  }
  function cleanup() {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf);
    removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur);
    document.removeEventListener('visibilitychange', vis);
    def.stop && def.stop(g);
  }
  showReady();
  raf = requestAnimationFrame(frame);
  return cleanup;
}

// ------------------------------------------------------------------ drawing helpers
export function text(c, s, x, y, { size = 8, color = '#fff', align = 'left', shadow = '#000' } = {}) {
  c.font = `${size}px "Press Start 2P", monospace`;
  c.textAlign = align;
  if (shadow) { c.fillStyle = shadow; c.fillText(s, x + Math.max(1, size / 8), y + Math.max(1, size / 8)); }
  c.fillStyle = color; c.fillText(s, x, y);
  c.textAlign = 'left';
}
export function img(c, im, x, y, w, h) {
  if (!im) return;
  if (im instanceof HTMLImageElement && !(im.complete && im.naturalWidth)) return;
  c.drawImage(im, Math.round(x), Math.round(y), Math.round(w), Math.round(h ?? w));
}
/** A starry night sky for a game's background (the same stars every frame). */
export function stars(c, W, H, t, n = 60, seed = 7) {
  for (let i = 0; i < n; i++) {
    const x = ((i * 9301 + seed * 49297) % 233280) / 233280 * W, y = ((i * 49297 + seed * 9301) % 233280) / 233280 * H;
    c.fillStyle = `rgba(255,255,255,${0.35 + 0.35 * Math.sin(t * 2 + i)})`;
    c.fillRect(Math.round(x), Math.round(y), i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
  }
}
