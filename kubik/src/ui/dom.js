// Small DOM helpers for the launcher views.
import { escapeHtml } from '../core/util.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = escapeHtml;

/** Event delegation: on(root, 'click', '[data-act]', (e, el) => …) */
export function on(root, type, selector, handler) {
  root.addEventListener(type, (e) => {
    const el = e.target.closest(selector);
    if (el && root.contains(el)) handler(e, el);
  });
}

let toastTimer = null;
export function toast(message, { error = false, ms = 4200 } = {}) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = `toast${error ? ' error' : ''}`;
  el.setAttribute('role', error ? 'alert' : 'status');
  el.textContent = message;
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), ms);
}

/** Opens the system file picker. */
export function pickFiles({ accept = '', multiple = true } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.onchange = () => resolve([...input.files]);
    input.click();
  });
}

/** Turns an element into a drop zone (and a click-to-pick button). */
export function dropzone(el, onFiles, opts = {}) {
  el.addEventListener('click', async () => {
    const files = await pickFiles(opts);
    if (files.length) onFiles(files);
  });
  el.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const files = await pickFiles(opts);
      if (files.length) onFiles(files);
    }
  });
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    el.classList.remove('over');
    const files = [...(e.dataTransfer?.files ?? [])];
    if (files.length) onFiles(files);
  });
}

/** A small confirm dialog built with <dialog> (works everywhere the launcher does). */
export function ask(message, { ok = 'Да', cancel = 'Отмена', danger = false } = {}) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'card';
    d.innerHTML = `<p>${esc(message)}</p><div class="row" style="justify-content:end">
      <button class="btn" value="no" type="button">${esc(cancel)}</button>
      <button class="btn ${danger ? 'primary' : ''}" value="yes" type="button">${esc(ok)}</button></div>`;
    d.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      d.close();
      d.remove();
      resolve(b.value === 'yes');
    });
    d.addEventListener('cancel', () => { d.remove(); resolve(false); });
    document.body.append(d);
    d.showModal();
  });
}

/** A small text-input dialog. Resolves to the text, or null when cancelled. */
export function askText(message, { value = '', ok = 'Готово', options = [] } = {}) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'card';
    const listId = `opts-${Math.random().toString(36).slice(2)}`;
    d.innerHTML = `<form method="dialog" class="stack">
      <label>${esc(message)}<input name="v" value="${esc(value)}" list="${listId}" required></label>
      <datalist id="${listId}">${options.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>
      <div class="row" style="justify-content:end">
        <button class="btn" value="cancel" type="button" data-cancel>Отмена</button>
        <button class="btn primary" value="ok">${esc(ok)}</button>
      </div></form>`;
    const form = d.querySelector('form');
    d.querySelector('[data-cancel]').addEventListener('click', () => { d.close(); d.remove(); resolve(null); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = form.elements.v.value.trim();
      d.close();
      d.remove();
      resolve(v || null);
    });
    d.addEventListener('cancel', () => { d.remove(); resolve(null); });
    document.body.append(d);
    d.showModal();
  });
}

export function badge(level, text) {
  return `<span class="badge ${level}">${esc(text)}</span>`;
}

/** Draws a Raster (from src/art) into a new <canvas>. */
export function rasterCanvas(raster, scale = 1) {
  const c = document.createElement('canvas');
  c.width = raster.w;
  c.height = raster.h;
  c.getContext('2d').putImageData(raster.toImageData(), 0, 0);
  c.style.width = `${raster.w * scale}px`;
  c.className = 'pixel';
  return c;
}

/** Object URL for PNG bytes (for <img> previews). */
export function pngUrl(bytes) {
  return URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
}
