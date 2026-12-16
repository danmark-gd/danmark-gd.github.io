// On-screen touch controls for phones and tablets.
//
// In a world: a floating joystick on the left (walk, push fully forward to sprint), drag on the right
// to look around, tap there to use/place and hold to break; buttons for jump, sneak, break, place,
// inventory, drop, chat, camera view and pause; taps on the game's hotbar pick a slot.
// In menus: the game takes taps directly; only "Back" and "Keyboard" stay on screen.
// The keyboard button opens a text bar with the phone keyboard: what is typed there appears in the
// game at once (chat, signs, world names), with buttons for Backspace and Enter in the game.
import { GameInput, hotbarSlots } from './input.js';
import { diffText } from './keys.js';

const STORAGE = 'kubik-touch';
const DEFAULTS = { enabled: null, sensitivity: 2, size: 1, opacity: 0.6 };

const ICONS = {
  jump: '<path d="M12 3 4 11h5v9h6v-9h5z"/>',
  sneak: '<path d="M12 21l8-8h-5V4H9v9H4z"/>',
  break: '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 4l-3 6 4 3-3 7" fill="none" stroke="currentColor" stroke-width="2"/>',
  place: '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2.4"/>',
  inventory: '<path d="M3 3h5v5H3zm6.5 0h5v5h-5zM16 3h5v5h-5zM3 9.5h5v5H3zm6.5 0h5v5h-5zm6.5 0h5v5h-5zM3 16h5v5H3zm6.5 0h5v5h-5zm6.5 0h5v5h-5z"/>',
  drop: '<path d="M12 3v11m-5-4 5 5 5-5M4 20h16" fill="none" stroke="currentColor" stroke-width="2.4"/>',
  chat: '<path d="M3 4h18v12H9l-6 5z"/>',
  pause: '<path d="M6 4h4v16H6zm8 0h4v16h-4z"/>',
  back: '<path d="M10 5 3 12l7 7M3 12h18" fill="none" stroke="currentColor" stroke-width="2.6"/>',
  keyboard: '<path d="M2 6h20v12H2z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 9h2v2H5zm4 0h2v2H9zm4 0h2v2h-2zm4 0h2v2h-2zM7 13h10v2H7z"/>',
  view: '<path d="M4 7h3l2-2h6l2 2h3v12H4z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="13" r="3.5"/>',
  backspace: '<path d="M8 5h13v14H8l-6-7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 9l6 6m0-6-6 6" stroke="currentColor" stroke-width="2"/>',
  enter: '<path d="M19 5v8H6m4-4-4 4 4 4" fill="none" stroke="currentColor" stroke-width="2.4"/>',
  close: '<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">${ICONS[name]}</svg>`;
}

export function loadTouchSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveTouchSettings(settings) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(settings));
  } catch {
    // Storage can be unavailable (private mode); settings then last for this visit only.
  }
}

/** Phones and tablets: a coarse pointer and no mouse. */
export function prefersTouch() {
  return matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
}

export function touchWanted(settings, params) {
  if (params.get('touch') === '1') return true;
  if (params.get('touch') === '0') return false;
  return settings.enabled ?? prefersTouch();
}

/** Keys held for a joystick vector (x, y in -1..1; y < 0 is forward). */
export function stickKeys(x, y, threshold = 0.35) {
  const keys = [];
  if (y < -threshold) keys.push('forward');
  if (y > threshold) keys.push('back');
  if (x < -threshold) keys.push('left');
  if (x > threshold) keys.push('right');
  return keys;
}

/**
 * @param {{display: HTMLElement, lock: {element: Element|null}, settings: object, enabled: boolean,
 *          chat?: boolean, onToggle?: (enabled: boolean) => void}} o
 *   chat: show the chat button (the game has chat in single player from 1.3 on).
 */
export function mountTouchControls(o) {
  const input = new GameInput(o.lock, o.display);
  const settings = o.settings;
  const root = document.createElement('div');
  root.className = 'tc';
  root.dataset.mode = o.lock.element ? 'game' : 'menu';
  root.hidden = !o.enabled;
  root.innerHTML = `
    <div class="tc-zone tc-stick-zone" data-zone="stick"></div>
    <div class="tc-zone tc-look" data-zone="look"></div>
    <div class="tc-stick" hidden><div class="tc-knob"></div></div>
    <div class="tc-hotbar" aria-label="Слоты хотбара"></div>
    <div class="tc-actions">
      <div class="tc-btn" role="button" data-mouse="0" aria-label="Ломать / бить">${icon('break')}<span>Ломать</span></div>
      <div class="tc-btn" role="button" data-mouse="2" aria-label="Ставить / использовать">${icon('place')}<span>Ставить</span></div>
      <div class="tc-btn" role="button" data-toggle="sneak" aria-label="Присесть">${icon('sneak')}<span>Присесть</span></div>
      <div class="tc-btn tc-big" role="button" data-hold="jump" aria-label="Прыжок">${icon('jump')}<span>Прыжок</span></div>
    </div>
    <div class="tc-top">
      <div class="tc-btn tc-small tc-game" role="button" data-tap="inventory" aria-label="Инвентарь">${icon('inventory')}</div>
      <div class="tc-btn tc-small tc-game" role="button" data-tap="drop" aria-label="Выбросить предмет">${icon('drop')}</div>
      ${o.chat ? `<div class="tc-btn tc-small tc-game" role="button" data-act="chat" aria-label="Чат">${icon('chat')}</div>` : ''}
      <div class="tc-btn tc-small tc-game" role="button" data-tap="view" aria-label="Вид камеры">${icon('view')}</div>
      <div class="tc-btn tc-small" role="button" data-tap="escape" aria-label="Пауза / назад">${icon('pause')}</div>
      <div class="tc-btn tc-small" role="button" data-act="keyboard" aria-label="Клавиатура">${icon('keyboard')}</div>
    </div>
    <div class="tc-textbar" hidden>
      <input class="tc-text" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
        enterkeyhint="send" maxlength="200" placeholder="Текст сразу появится в игре" aria-label="Текст для игры">
      <div class="tc-btn tc-small" role="button" data-text="backspace" aria-label="Стереть символ в игре">${icon('backspace')}</div>
      <div class="tc-btn tc-small" role="button" data-text="enter" aria-label="Enter в игре">${icon('enter')}</div>
      <div class="tc-btn tc-small" role="button" data-text="close" aria-label="Скрыть клавиатуру">${icon('close')}</div>
    </div>
    <div class="tc-rotate"><p>Поверните телефон горизонтально — так удобнее играть.</p>
      <button class="btn" type="button" data-act="rotate-ok">Продолжить так</button></div>`;
  document.body.append(root);

  const stick = root.querySelector('.tc-stick');
  const knob = root.querySelector('.tc-knob');
  const hotbar = root.querySelector('.tc-hotbar');
  const escBtn = root.querySelector('[data-tap="escape"]');

  function applyLook() {
    root.style.setProperty('--tc-size', String(settings.size));
    root.style.setProperty('--tc-opacity', String(settings.opacity));
  }
  applyLook();

  // Touches on the controls must not reach the game's own listeners.
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    root.addEventListener(type, (e) => {
      if (e.target === root) return;
      e.stopPropagation();
      if (type === 'touchmove') e.preventDefault();
    }, { passive: false });
  }
  // Mouse events of the controls stay here too; preventing mousedown also keeps the text field
  // focused (and the phone keyboard open) while its buttons are tapped.
  const isTextField = (t) => t instanceof Element && t.classList.contains('tc-text');
  for (const type of ['mousedown', 'click', 'contextmenu']) {
    root.addEventListener(type, (e) => {
      if (e.target === root || isTextField(e.target)) return;
      e.stopPropagation();
      if (type !== 'click') e.preventDefault();
    });
  }

  /** Pointer handling with capture, one gesture per element. */
  function gesture(el, { down, move, up }) {
    const active = new Map();
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.setPointerCapture?.(e.pointerId);
      active.set(e.pointerId, true);
      el.classList.add('on');
      down?.(e);
    });
    el.addEventListener('pointermove', (e) => {
      if (!active.has(e.pointerId)) return;
      e.preventDefault();
      e.stopPropagation();
      move?.(e);
    });
    const end = (e) => {
      if (!active.delete(e.pointerId)) return;
      e.stopPropagation();
      if (!el.dataset.toggle) el.classList.remove('on');
      up?.(e);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }

  // ---- joystick (left half): appears where the thumb lands
  let stickOrigin = null;
  let stickHeld = new Set();
  let sprintArmed = true;
  const stickRadius = () => 58 * settings.size;
  function setStickKeys(keys) {
    const next = new Set(keys);
    for (const k of stickHeld) if (!next.has(k)) input.keyUp(k);
    for (const k of next) if (!stickHeld.has(k)) input.keyDown(k);
    stickHeld = next;
  }
  function sprint() {
    // The game starts sprinting on a quick double press of "forward" (two presses within 7 ticks);
    // each step lasts longer than a tick, so the game sees every one of them.
    const steps = [[0, 'up'], [100, 'down'], [200, 'up'], [300, 'down']];
    for (const [t, what] of steps) {
      setTimeout(() => {
        if (!stickHeld.has('forward')) return;
        if (what === 'up') input.sendKey('keyup', 'forward');
        else input.sendKey('keydown', 'forward');
      }, t);
    }
  }
  gesture(root.querySelector('[data-zone="stick"]'), {
    down(e) {
      stickOrigin = { x: e.clientX, y: e.clientY };
      stick.hidden = false;
      stick.style.left = `${e.clientX}px`;
      stick.style.top = `${e.clientY}px`;
      knob.style.transform = 'translate(-50%, -50%)';
      sprintArmed = true;
    },
    move(e) {
      if (!stickOrigin) return;
      const r = stickRadius();
      let dx = e.clientX - stickOrigin.x;
      let dy = e.clientY - stickOrigin.y;
      const len = Math.hypot(dx, dy);
      if (len > r) { dx = (dx / len) * r; dy = (dy / len) * r; }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      const x = dx / r;
      const y = dy / r;
      setStickKeys(stickKeys(x, y));
      if (y < -0.9 && Math.abs(x) < 0.45 && sprintArmed) { sprintArmed = false; sprint(); }
      if (y > -0.5) sprintArmed = true;
    },
    up() {
      stickOrigin = null;
      stick.hidden = true;
      setStickKeys([]);
    },
  });

  // ---- look (right half): drag to look, tap to use/place, hold still to break
  let look = null;
  gesture(root.querySelector('[data-zone="look"]'), {
    down(e) {
      look = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, breaking: false };
      look.timer = setTimeout(() => {
        if (look && look.moved < 12) {
          look.breaking = true;
          input.mouseButton(0, true);
        }
      }, 320);
    },
    move(e) {
      if (!look) return;
      const dx = e.clientX - look.x;
      const dy = e.clientY - look.y;
      look.moved += Math.hypot(dx, dy);
      look.x = e.clientX;
      look.y = e.clientY;
      input.look(dx * settings.sensitivity, dy * settings.sensitivity);
    },
    up() {
      if (!look) return;
      clearTimeout(look.timer);
      if (look.breaking) input.mouseButton(0, false);
      else if (performance.now() - look.t < 260 && look.moved < 12) input.click(2);
      look = null;
    },
  });

  // ---- buttons
  for (const el of root.querySelectorAll('[data-hold]')) {
    gesture(el, { down: () => input.keyDown(el.dataset.hold), up: () => input.keyUp(el.dataset.hold) });
  }
  for (const el of root.querySelectorAll('[data-mouse]')) {
    const b = Number(el.dataset.mouse);
    gesture(el, { down: () => input.mouseButton(b, true), up: () => input.mouseButton(b, false) });
  }
  for (const el of root.querySelectorAll('[data-toggle]')) {
    gesture(el, {
      down() {
        const name = el.dataset.toggle;
        if (input.held.has(name)) { input.keyUp(name); el.classList.remove('on'); }
        else { input.keyDown(name); el.classList.add('on'); }
      },
    });
  }
  for (const el of root.querySelectorAll('[data-tap]')) {
    gesture(el, { down: () => input.tap(el.dataset.tap) });
  }
  // ---- text bar: the phone keyboard for chat, signs and world names.
  // The field mirrors into the game: every change is sent as Backspaces plus new characters, so the
  // phone's own editing (autocorrect, word suggestions, deleting) works as usual.
  const bar = root.querySelector('.tc-textbar');
  const text = root.querySelector('.tc-text');
  const kbdBtn = root.querySelector('[data-act="keyboard"]');
  let mirrored = '';
  function resetText() {
    text.value = '';
    mirrored = '';
  }
  function openText() {
    bar.hidden = false;
    kbdBtn.classList.add('on');
    text.focus({ preventScroll: true });
  }
  function closeText() {
    if (bar.hidden) return;
    bar.hidden = true;
    kbdBtn.classList.remove('on');
    text.blur();
    resetText();
  }
  text.addEventListener('input', () => {
    const { back, add } = diffText(mirrored, text.value);
    for (let i = 0; i < back; i++) input.press('backspace');
    input.typeText(add);
    mirrored = text.value;
  });
  text.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      input.press('enter');
      resetText();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeText();
    } else if (e.key === 'Backspace' && !text.value) {
      input.press('backspace'); // erase what the game had before, e.g. "New World"
    }
  });
  kbdBtn.addEventListener('click', () => (bar.hidden ? openText() : closeText()));
  // The chat key opens the game's chat; the click that follows opens the phone keyboard
  // (a keyboard only opens from a tap, so this cannot wait for the game).
  const chatBtn = root.querySelector('[data-act="chat"]');
  if (chatBtn) {
    gesture(chatBtn, { down: () => input.tap('chat') });
    chatBtn.addEventListener('click', openText);
  }
  for (const el of root.querySelectorAll('[data-text]')) {
    const what = el.dataset.text;
    if (what === 'close') el.addEventListener('click', closeText);
    else gesture(el, { down: () => input.press(what) });
  }

  root.querySelector('[data-act="rotate-ok"]').addEventListener('click', () => root.classList.add('tc-portrait-ok'));

  // ---- hotbar slots, placed over the game's own hotbar
  function gameCanvas() {
    // The game's GL surface sits inside the window's client area (not the frame canvas).
    const inner = o.display.querySelectorAll('.cjWindow div canvas.cjSwapped');
    let best = null;
    for (const c of inner.length ? inner : o.display.querySelectorAll('canvas')) {
      const r = c.getBoundingClientRect();
      if (!best || r.width * r.height > best.r.width * best.r.height) best = { c, r };
    }
    return best;
  }
  function layoutHotbar() {
    const g = gameCanvas();
    if (!g || g.r.width < 50 || g.r.height < 50) { hotbar.innerHTML = ''; return; }
    const slots = hotbarSlots(g.r);
    hotbar.innerHTML = slots.map((s) => `<div class="tc-slot" data-slot="${s.slot}" style="left:${s.left}px;top:${s.top}px;width:${s.width}px;height:${s.height}px"></div>`).join('');
    for (const el of hotbar.querySelectorAll('.tc-slot')) {
      gesture(el, { down: () => input.tap(`slot${el.dataset.slot}`) });
    }
  }
  const resize = new ResizeObserver(() => layoutHotbar());
  resize.observe(o.display);
  window.addEventListener('orientationchange', () => setTimeout(layoutHotbar, 300));

  function setMode(mode) {
    if (root.dataset.mode === mode) return;
    root.dataset.mode = mode;
    if (mode === 'menu') {
      input.releaseAll();
      setStickKeys([]);
      stick.hidden = true;
      for (const el of root.querySelectorAll('[data-toggle].on')) el.classList.remove('on');
    } else {
      // Back in the world: chat sent or closed, sign done — the keyboard is no longer needed.
      closeText();
      layoutHotbar();
    }
    escBtn.innerHTML = icon(mode === 'menu' ? 'back' : 'pause');
    escBtn.setAttribute('aria-label', mode === 'menu' ? 'Назад' : 'Пауза');
  }

  function setEnabled(enabled) {
    root.hidden = !enabled;
    if (!enabled) {
      input.releaseAll();
      closeText();
    } else {
      layoutHotbar();
    }
    o.onToggle?.(enabled);
  }

  // The game draws the hotbar only after the canvas exists; keep it aligned.
  const sync = setInterval(() => { if (root.dataset.mode === 'game' && !root.hidden) layoutHotbar(); }, 2000);

  return {
    root,
    input,
    setMode,
    setEnabled,
    applyLook,
    layoutHotbar,
    openText,
    closeText,
    destroy() {
      clearInterval(sync);
      resize.disconnect();
      root.remove();
    },
  };
}
