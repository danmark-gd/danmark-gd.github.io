// Key bridge: passes keys from the page straight into the game's LWJGL keyboard.
//
// The browser JVM (CheerpJ) hands the game window only printable characters and Escape, so with
// a plain keyboard Shift, Enter, Backspace, Tab, the arrows and the F-keys never reach the game.
// kubik.Boot runs a small Java thread that asks this page for keys (the native method
// kubik.Boot.pollKey, implemented here) and puts them into LWJGL's own key queue.
// The phone controls use the same route for every key.

/** LWJGL 2 key codes by KeyboardEvent.code. */
export const LWJGL_CODES = {
  Escape: 1,
  Digit1: 2, Digit2: 3, Digit3: 4, Digit4: 5, Digit5: 6, Digit6: 7, Digit7: 8, Digit8: 9, Digit9: 10, Digit0: 11,
  Minus: 12, Equal: 13, Backspace: 14, Tab: 15,
  KeyQ: 16, KeyW: 17, KeyE: 18, KeyR: 19, KeyT: 20, KeyY: 21, KeyU: 22, KeyI: 23, KeyO: 24, KeyP: 25,
  BracketLeft: 26, BracketRight: 27, Enter: 28, ControlLeft: 29,
  KeyA: 30, KeyS: 31, KeyD: 32, KeyF: 33, KeyG: 34, KeyH: 35, KeyJ: 36, KeyK: 37, KeyL: 38,
  Semicolon: 39, Quote: 40, Backquote: 41, ShiftLeft: 42, Backslash: 43,
  KeyZ: 44, KeyX: 45, KeyC: 46, KeyV: 47, KeyB: 48, KeyN: 49, KeyM: 50,
  Comma: 51, Period: 52, Slash: 53, ShiftRight: 54, NumpadMultiply: 55, AltLeft: 56, Space: 57, CapsLock: 58,
  F1: 59, F2: 60, F3: 61, F4: 62, F5: 63, F6: 64, F7: 65, F8: 66, F9: 67, F10: 68,
  Numpad7: 71, Numpad8: 72, Numpad9: 73, NumpadSubtract: 74, Numpad4: 75, Numpad5: 76, Numpad6: 77,
  NumpadAdd: 78, Numpad1: 79, Numpad2: 80, Numpad3: 81, Numpad0: 82, NumpadDecimal: 83,
  NumpadEnter: 156, ControlRight: 157, NumpadDivide: 181, AltRight: 184,
  Home: 199, ArrowUp: 200, PageUp: 201, ArrowLeft: 203, ArrowRight: 205, End: 207, ArrowDown: 208,
  PageDown: 209, Insert: 210, Delete: 211,
};

/** The character LWJGL reports with a key, as the X11 keyboard would. */
const KEY_CHARS = { Enter: 13, NumpadEnter: 13, Backspace: 8, Tab: 9, Delete: 127, Escape: 27 };

/** Keys the game window never gets from the browser JVM; real-keyboard presses of these go through the bridge. */
const DROPPED = new Set([
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'Enter', 'NumpadEnter',
  'Backspace', 'Tab', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10',
]);
/** Held keys repeat in the game only where that helps typing. */
const REPEATING = new Set(['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
/** Keys whose browser action must not happen while the game has focus (F5 reloads, Tab moves focus…). */
const NO_BROWSER_ACTION = new Set([...DROPPED].filter((c) => !/^(Shift|Control|Alt)/.test(c)));

/** Packs a key for kubik.Boot.pollKey: code | down << 8 | char << 9. */
export function packKey(code, down, ch = 0) {
  return (code & 0xff) | ((down ? 1 : 0) << 8) | ((ch & 0xffff) << 9);
}

export function unpackKey(v) {
  return { code: v & 0xff, down: ((v >> 8) & 1) === 1, ch: (v >>> 9) & 0xffff };
}

const queue = [];

/** True once the Java side has asked for a key, i.e. the bridge works in this game. */
export const bridge = { ready: false };

/** Sends one key event (LWJGL code, pressed or released, character) to the game. */
export function sendKey(code, down, ch = 0) {
  if (queue.length < 512) queue.push(packKey(code, down, ch));
}

/** Characters that can be typed into the game (one UTF-16 unit, not a control character). */
export function typeable(ch) {
  const c = ch.codePointAt(0);
  return c >= 32 && c <= 0xffff && c !== 127;
}

/**
 * Types characters into the game (a text field, the chat, a sign). Each goes as a key press with
 * no key (LWJGL code 0) and the character, like a character from an input method: menus take it
 * as typed text, and in the world it does nothing.
 */
export function sendText(text) {
  for (const ch of String(text)) {
    if (typeable(ch)) sendKey(0, true, ch.codePointAt(0));
  }
}

/**
 * What changed between two versions of the text in the phone's text field, as edits for the game:
 * `back` characters to erase from the end, then `add` to type. Only typeable characters count,
 * because only those were sent.
 */
export function diffText(before, after) {
  const a = [...before];
  const b = [...after];
  let same = 0;
  while (same < a.length && same < b.length && a[same] === b[same]) same++;
  return { back: a.slice(same).filter(typeable).length, add: b.slice(same).join('') };
}

/** Press and release of a named key from LWJGL_CODES. */
export function pressKey(name) {
  const code = LWJGL_CODES[name];
  if (!code) return;
  sendKey(code, true, KEY_CHARS[name] ?? 0);
  sendKey(code, false, 0);
}

/** CheerpJ natives: give these to cheerpjInit({natives}). Java polls in short sleeps (in practice about once a frame). */
export const natives = {
  Java_kubik_Boot_pollKey() {
    bridge.ready = true;
    return queue.length ? queue.shift() : -1;
  },
};

/**
 * Forwards the keys the browser JVM drops (Shift, Enter, Backspace, arrows, F1–F10…) from a real
 * keyboard while the game has focus. Printable keys and Escape keep their normal route.
 */
export function installKeyboardFix(displaySelector = '#display') {
  const inGame = (e) => e.target instanceof Element && e.target.closest(displaySelector);
  const onKey = (e) => {
    if (!bridge.ready || !DROPPED.has(e.code) || !inGame(e)) return;
    const down = e.type === 'keydown';
    if (NO_BROWSER_ACTION.has(e.code)) e.preventDefault();
    if (down && e.repeat && !REPEATING.has(e.code)) return;
    sendKey(LWJGL_CODES[e.code], down, down ? KEY_CHARS[e.code] ?? 0 : 0);
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
}
