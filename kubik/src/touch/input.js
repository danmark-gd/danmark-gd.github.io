// Feeds keyboard and mouse input to the game running in CheerpJ, for on-screen touch controls.
//
// How CheerpJ hands input to an LWJGL game window (checked against the CheerpJ 5 runtime):
//  - keys: the window's own element passes on only printable characters and Escape, so Kubik sends
//    keys through its key bridge instead (./keys.js), straight into the game's LWJGL keyboard;
//  - mouse: pointer events on that element; while document.pointerLockElement is set the game
//    gets relative motion (movementX/movementY), otherwise absolute positions;
//  - when the game grabs the mouse (in a world) CheerpJ calls requestPointerLock(), when it lets go
//    (menus, inventory) it calls exitPointerLock().
// Phones have no pointer lock, so a virtual one is installed: the game gets relative motion from the
// look area, and the lock/unlock calls tell the controls whether the player is in the world or a menu.
import { bridge, sendKey as bridgeKey, sendText, LWJGL_CODES } from './keys.js';

/**
 * Keys the controls press: `code` is the key (a KeyboardEvent.code name, see LWJGL_CODES),
 * `ch` the character the game gets with it. Without the key bridge only keys with a
 * printable character (or Escape) can be sent, through the game window itself.
 */
export const KEYS = {
  forward: { code: 'KeyW', ch: 'w' },
  left: { code: 'KeyA', ch: 'a' },
  back: { code: 'KeyS', ch: 's' },
  right: { code: 'KeyD', ch: 'd' },
  jump: { code: 'Space', ch: ' ' },
  sneak: { code: 'ShiftLeft' },
  inventory: { code: 'KeyE', ch: 'e' },
  drop: { code: 'KeyQ', ch: 'q' },
  chat: { code: 'KeyT', ch: 't' },
  view: { code: 'F5' },
  escape: { code: 'Escape', ch: '\u001b' },
  enter: { code: 'Enter', ch: '\r' },
  backspace: { code: 'Backspace', ch: '\b' },
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`slot${i + 1}`, { code: `Digit${i + 1}`, ch: String(i + 1) }])),
};

/**
 * Replaces the Pointer Lock API with a virtual one while `isVirtual()` returns true
 * (and always where the browser has no Pointer Lock at all, e.g. iPhone Safari).
 * @param {() => boolean} isVirtual
 * @param {(locked: boolean, element: Element|null) => void} onChange
 */
export function installVirtualPointerLock(isVirtual, onChange = () => {}) {
  const realRequest = Element.prototype.requestPointerLock;
  const realExit = Document.prototype.exitPointerLock;
  const realGetter = Object.getOwnPropertyDescriptor(Document.prototype, 'pointerLockElement')?.get;
  const virtual = () => isVirtual() || typeof realRequest !== 'function';
  const state = { element: null };

  const announce = () => document.dispatchEvent(new Event('pointerlockchange'));

  Object.defineProperty(Document.prototype, 'pointerLockElement', {
    configurable: true,
    get() {
      if (state.element) return state.element;
      return realGetter ? realGetter.call(this) : null;
    },
  });
  Element.prototype.requestPointerLock = function requestPointerLock(...args) {
    if (!virtual()) return realRequest.apply(this, args);
    state.element = this;
    announce();
    onChange(true, this);
    return Promise.resolve();
  };
  Document.prototype.exitPointerLock = function exitPointerLock() {
    if (!state.element) return realExit?.call(this);
    state.element = null;
    announce();
    onChange(false, null);
    return undefined;
  };
  return state;
}

/**
 * Touch taps in menus: old LWJGL takes the click position from the last mouse *movement*,
 * and a finger produces no movement before it presses. So right before every touch/pen press on
 * the game, a mouse movement to the same point is sent; then the press lands where the finger is.
 */
export function installTouchClickFix(displaySelector = '#display') {
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !e.isTrusted) return;
    const t = e.target;
    if (!(t instanceof Element) || !t.closest(displaySelector)) return;
    t.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, cancelable: true, composed: true, pointerId: e.pointerId, pointerType: 'mouse', isPrimary: true,
      clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, button: -1, buttons: 0,
    }));
  }, true);
}

/** Sends synthetic keyboard and mouse input to the game. */
export class GameInput {
  constructor(lock, display = document.getElementById('display')) {
    this.lock = lock;
    this.display = display;
    this.held = new Set();
    this.buttons = 0;
  }

  /** The game window's element: it receives mouse input (and keys, without the bridge). */
  target() {
    if (this.lock.element) return this.lock.element;
    const canvas = this.display?.querySelector('.cjWindow div canvas.cjSwapped');
    if (canvas?.parentElement?.getAttribute('tabindex') === '-1') return canvas.parentElement;
    return this.display?.querySelector('.cjWindow [tabindex="-1"]') ?? null;
  }

  sendKey(type, name) {
    const k = KEYS[name];
    if (!k) return;
    const down = type === 'keydown';
    if (bridge.ready) {
      bridgeKey(LWJGL_CODES[k.code], down, down && k.ch ? k.ch.charCodeAt(0) : 0);
      return;
    }
    // Fallback: the game window's own route, characters and Escape only.
    const key = k.code === 'Escape' ? 'Escape' : k.ch && k.ch >= ' ' ? k.ch : null;
    const target = this.target();
    if (key && target) target.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
  }

  keyDown(name) {
    if (this.held.has(name)) return;
    this.held.add(name);
    this.sendKey('keydown', name);
  }

  keyUp(name) {
    if (!this.held.delete(name)) return;
    this.sendKey('keyup', name);
  }

  /** Press and release, e.g. for E (inventory) or 1–9 (hotbar). */
  tap(name, ms = 90) {
    if (this.held.has(name)) return;
    this.keyDown(name);
    setTimeout(() => this.keyUp(name), ms);
  }

  /** Press and release at once; can repeat (Backspace, Enter in text). */
  press(name) {
    this.sendKey('keydown', name);
    this.sendKey('keyup', name);
  }

  /** Types text into the game (chat, signs, world names). */
  typeText(text) {
    if (bridge.ready) {
      sendText(text);
      return;
    }
    const target = this.target();
    for (const ch of String(text)) {
      const c = ch.charCodeAt(0);
      if (!target || ch.length !== 1 || c < 32 || c > 255 || c === 127) continue;
      target.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true }));
      target.dispatchEvent(new KeyboardEvent('keyup', { key: ch, bubbles: true, cancelable: true }));
    }
  }

  releaseAll() {
    for (const name of [...this.held]) this.keyUp(name);
    if (this.buttons & 1) this.mouseButton(0, false);
    if (this.buttons & 2) this.mouseButton(2, false);
  }

  pointer(type, extra = {}) {
    const target = this.lock.element;
    if (!target) return; // camera and mouse buttons only matter in a world
    const r = target.getBoundingClientRect();
    const init = {
      bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, buttons: this.buttons, ...extra,
    };
    const ev = new PointerEvent(type, init);
    // Some browsers ignore movementX/Y in the constructor.
    if (ev.movementX !== (init.movementX ?? 0)) Object.defineProperty(ev, 'movementX', { get: () => init.movementX });
    if (ev.movementY !== (init.movementY ?? 0)) Object.defineProperty(ev, 'movementY', { get: () => init.movementY });
    target.dispatchEvent(ev);
  }

  /** Relative mouse motion (camera). */
  look(dx, dy) {
    if (!dx && !dy) return;
    this.pointer('pointermove', { movementX: Math.round(dx), movementY: Math.round(dy), button: -1 });
  }

  /** button 0 = left (attack/break), 2 = right (use/place). */
  mouseButton(button, down) {
    const bit = button === 2 ? 2 : 1;
    if (down) this.buttons |= bit;
    else this.buttons &= ~bit;
    this.pointer(down ? 'pointerdown' : 'pointerup', { button });
  }

  click(button, ms = 90) {
    this.mouseButton(button, true);
    setTimeout(() => this.mouseButton(button, false), ms);
  }
}

/**
 * Size of one GUI pixel of the game, from the size of its drawing surface.
 * Same rule as the game's "Auto" GUI scale: the largest scale that keeps at least 320×240 GUI pixels.
 */
export function guiScale(width, height) {
  let scale = 1;
  while (scale < 1000 && width / (scale + 1) >= 320 && height / (scale + 1) >= 240) scale++;
  return scale;
}

/**
 * Screen rectangles (CSS pixels) of the nine hotbar slots, which sit centred at the bottom of the
 * game: 182×22 GUI pixels, slots 20 pixels apart. The game measures its window in CSS pixels
 * (CheerpJ only sharpens the drawing on high-DPI screens), so the GUI scale follows the CSS size.
 * @param {{left: number, top: number, width: number, height: number}} rect  game surface on screen
 */
export function hotbarSlots(rect) {
  const scale = guiScale(Math.round(rect.width), Math.round(rect.height));
  const guiW = Math.ceil(Math.round(rect.width) / scale);
  const guiH = Math.ceil(Math.round(rect.height) / scale);
  const x0 = guiW / 2 - 91;
  return Array.from({ length: 9 }, (_, i) => ({
    slot: i + 1,
    left: rect.left + (x0 + 1 + i * 20) * scale,
    top: rect.top + (guiH - 22) * scale,
    width: 20 * scale,
    height: 22 * scale,
  }));
}
