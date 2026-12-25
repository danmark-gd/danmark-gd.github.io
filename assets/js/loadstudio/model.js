// Load Studio's screens as layers (25.12.2026). One file format for two editors: this one and the one inside the mod
// (StudioDoc.java writes the same HTML, letter for letter; the tests compare them). studio.json describes the layers.
export let K = null;
export function useStudio(json) { K = json; return K; }
export const def = t => K.layers.find(l => l.id === t);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
/** Numbers the same way in both languages: two digits, no tail of zeros. */
export const n = v => { const r = Math.floor((+v || 0) * 100 + 0.5) / 100; return String(r === 0 ? 0 : r); };
const color = (c, d = '#ffffff') => (/^#[0-9a-fA-F]{3,8}$/.test(c || '') ? c : d);

export const SHELL = (title, about) => `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(about)}">
<meta name="height" content="480">
</head>
<body style="margin: 0; background: #000000">
</body>
</html>
`;
const OPEN = '<!--studio-->', CLOSE = '<!--/studio-->';

/** What a layer looks like: [outer style, inner html]. The outer box is place and turn, the inner one is animation. */
export function layerHtml(l) {
  const dx = l.pin === 'l' ? `${n(l.x)}px` : l.pin === 'r' ? `calc(100% - ${n(854 - l.x)}px)` : `calc(50% + ${n(l.x - 427)}px)`;
  const text = l.t === 'text';
  let st = `left:${dx};top:${n(l.y)}px;`;
  if (!text) st += `width:${n(l.w)}px;height:${n(l.h)}px;`;
  if (+l.op !== 100) st += `opacity:${n(l.op / 100)};`;
  const tr = [];
  if (text && l.align !== 'l') tr.push(l.align === 'r' ? 'translateX(-100%)' : 'translateX(-50%)');
  if (+l.rot) tr.push(`rotate(${n(l.rot)}deg)`);
  if (l.t === 'img' && l.flip) tr.push('scaleX(-1)');
  if (tr.length) st += `transform:${tr.join(' ')};`;
  let a = '', cls = 'ls-a', body = '';
  const an = K.anims[l.anim];
  if (an) a += `animation:ls-${l.anim} ${n(an[0] / Math.max(0.1, +l.spd || 1))}s ${an[1]}${+l.del ? ' ' + n(l.del) + 's' : ''};`;
  if (text) {
    cls = 'ls-t';
    const f = { mono: 'ls-mono', press: 'ls-press', sans: 'ls-sans' }[l.font] || 'minecraft';
    a += `font-family:${f};font-size:${n(l.size)}px;color:${color(l.color)};text-align:${{ l: 'left', r: 'right' }[l.align] || 'center'};`;
    if (+l.ls) a += `letter-spacing:${n(l.ls)}px;`;
    if (l.shadow === 'hard') a += `text-shadow:${n(Math.max(1, l.size / 8))}px ${n(Math.max(1, l.size / 8))}px 0 ${color(l.sc, '#000000')};`;
    if (l.shadow === 'glow') a += `text-shadow:0 0 ${n(l.size * 0.5)}px ${color(l.sc, '#000000')};`;
    body = esc(l.text);
  } else if (l.t === 'img') {
    if (+l.rad) a += `overflow:hidden;border-radius:${n(l.rad)}px;`;
    if (l.src && l.fit === 'tile') body = `<div style="width:100%;height:100%;background:url('${esc(l.src).replace(/'/g, '%27')}') 0 0 / ${n(l.h)}px ${n(l.h)}px;${l.pix ? 'image-rendering:pixelated;' : ''}"></div>`;
    else body = l.src ? `<img src="${esc(l.src)}" style="display:block;width:100%;height:100%;object-fit:${['cover', 'fill'].includes(l.fit) ? l.fit : 'contain'};${l.pix ? 'image-rendering:pixelated;' : ''}">` : '';
  } else if (l.t === 'box') {
    a += `background:${l.color2 ? `linear-gradient(to bottom, ${color(l.color)}, ${color(l.color2)})` : color(l.color)};`;
    if (+l.rad) a += `border-radius:${n(l.rad)}px;`;
    if (+l.bw) a += `border:${n(l.bw)}px solid ${color(l.bc)};`;
  } else if (l.t === 'bar') {
    const v = ['stage_progress', 'file_progress', 'mem'].includes(l.val) ? l.val : 'progress';
    if (l.back) a += `background:${color(l.back)};`;
    if (+l.bw) a += `border:${n(l.bw)}px solid ${color(l.bc)};`;
    if (+l.gap) a += `padding:${n(l.gap)}px;`;
    if (+l.rad) a += `border-radius:${n(l.rad)}px;`;
    body = `<div style="width:calc(var(--${v}) * 1%);height:100%;background:${color(l.color)};${+l.rad ? `border-radius:${n(Math.max(0, l.rad - l.bw - l.gap))}px;` : ''}"></div>`;
  } else if (l.t === 'dots') {
    body = `<particles type="${['snow', 'sparks', 'warp', 'drift'].includes(l.kind) ? l.kind : 'stars'}" count="${n(l.count)}" size="${n(l.size)}" speed="${n(l.ps)}" style="display:block;width:100%;height:100%;color:${color(l.color)}"></particles>`;
  } else if (l.t === 'anvil') {
    body = `<anvil kind="${l.kind === 'block' ? 'block' : 'old'}"${l.rc ? ' recolor="true"' : ''} style="display:block;width:100%;height:100%;color:${color(l.rc, '#000000')}"></anvil>`;
  } else if (l.t === 'logo') {
    body = `<mojang-logo kind="${l.kind === 'auto' ? 'auto' : 'new'}"${l.kind === 'auto' ? ' recolor="true"' : ''} style="display:block;width:100%;height:100%;color:${color(l.color)}"></mojang-logo>`;
  }
  return [st, `<div class="${cls}"${a ? ` style="${a}"` : ''}>${body}</div>`, l.when === 'load' ? 'progress < 100' : l.when === 'done' ? 'progress >= 100' : ''];
}
export function bgHtml(b, base) {
  const out = [];
  if (!base || b.on) out.push(`<div class="ls-l" style="left:0;top:0;width:100%;height:100%;background:${b.color2 ? `linear-gradient(to bottom, ${color(b.color)}, ${color(b.color2)})` : color(b.color)}"></div>`);
  if (b.src) {
    const zoom = b.zoom ? ' style="animation:ls-zoom 20s ease-in-out infinite alternate"' : '', pix = b.pix ? 'image-rendering:pixelated;' : '';
    out.push(`<div class="ls-l" style="left:0;top:0;width:100%;height:100%"><div class="ls-a"${zoom}>` + (b.fit === 'tile'
      ? `<div style="width:100%;height:100%;background:url('${esc(b.src).replace(/'/g, '%27')}') 0 0 / 64px 64px;${pix}"></div>`
      : `<img src="${esc(b.src)}" style="display:block;width:100%;height:100%;object-fit:${['contain', 'fill'].includes(b.fit) ? b.fit : 'cover'};${pix}">`) + '</div></div>');
  }
  if (+b.dim) out.push(`<div class="ls-l" style="left:0;top:0;width:100%;height:100%;background:#000000;opacity:${n(b.dim / 100)}"></div>`);
  return out;
}
const FACES = { mono: ['ls-mono', 'Monocraft.ttf'], press: ['ls-press', 'PressStart2P.ttf'], sans: ['ls-sans', 'GolosText.ttf'] };
export function styleHtml(m) {
  const used = new Set(m.layers.filter(l => l.t === 'text').map(l => l.font));
  return ['mono', 'press', 'sans'].filter(f => used.has(f)).map(f => `@font-face{font-family:${FACES[f][0]};src:url(mod:fonts/${FACES[f][1]})}`).concat(K.css).join('\n');
}
/** The whole page: the shell (or the template it was laid over) with the studio's block before </body>. */
export function toHtml(m) {
  let page = m.base || SHELL(m.title, m.about || '');
  if (m.base) page = page.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${esc(m.title)}</title>`);
  const save = { v: 1, bg: m.bg, layers: m.layers };
  const rows = m.layers.filter(l => !l.hide).map(l => { const [st, inner, cond] = layerHtml(l); return `<div class="ls-l"${cond ? ` data-if="${esc(cond)}"` : ''} style="${st}">${inner}</div>`; });
  const block = `${OPEN}\n<meta name="studio" content="${esc(JSON.stringify(save))}">\n<style>\n${styleHtml(m)}\n</style>\n<div class="ls-all">\n${bgHtml(m.bg, !!m.base).concat(rows).join('\n')}\n</div>\n${CLOSE}\n`;
  const at = page.toLowerCase().lastIndexOf('</body>');
  return at < 0 ? page + block : page.slice(0, at) + block + page.slice(at);
}
const clean = l => { const d = def(l && l.t); if (!d) return null; const o = { ...d.defs }; for (const k in l) o[k] = l[k]; return o; };
export const titleOf = h => { const t = h.match(/<title>([\s\S]*?)<\/title>/i); return t ? unesc(t[1].trim()) : ''; };
/** Reads a page of any kind. A page without layers becomes the base that new layers are laid over. edited: the code was changed by hand. */
export function fromHtml(html) {
  const a = html.indexOf(OPEN), b = html.indexOf(CLOSE), title = titleOf(html), blank = { ...K.bg.defs };
  if (a < 0 || b < a) return { title, about: '', base: html, bg: blank, layers: [], edited: false };
  const block = html.slice(a, b), j = block.match(/<meta name="studio" content="([^"]*)">/);
  let s; try { s = JSON.parse(unesc(j[1])); } catch (e) { return { title, about: '', base: html, bg: blank, layers: [], edited: false }; }
  let end = b + CLOSE.length; if (html[end] === '\n') end++;
  const rest = html.slice(0, a) + html.slice(end), ab = rest.match(/<meta name="description" content="([^"]*)">/), about = ab ? unesc(ab[1]) : '';
  const m = { title, about, base: rest === SHELL(title, about) ? null : rest, bg: { ...blank, ...s.bg }, layers: (s.layers || []).map(clean).filter(Boolean) };
  const tail = h => h.slice(h.indexOf('<style>', h.indexOf(OPEN)), h.indexOf(CLOSE));
  m.edited = tail(toHtml(m)) !== tail(html);
  return m;
}
/** The size of a text layer; measure(text, css font) is the browser's or the game's ruler. */
export const lines = l => String(l.text).split('\n');
