// Games, part 3 (16.12.2026, reworked in the night to 17.12): goo fishing, ore merge (2048), crystals (match three), the
// tower, blockfall, minesweeper, the bunker maze, cables, the miner, and the brewer (the mod's real potion recipes).
// Everything is drawn with the mod's own pictures: item icons and mobs from sprites.js, and the mod's 16 px block
// textures (an atlas at the end of this file). Every puzzle is solvable by construction or checked by a solver.
import { game, S, rand, irand, pick, clamp, text, img, stars } from '../kit.js';
import { icon, drawMob, playerHead } from '../sprites.js';
import { found } from '../eggs.js';
import { note } from '../audio.js';
import { data, L, store } from '../core.js';

// ===================================================================== shared
let atlasIm = null;
const TEXI = {};
/** One of the mod's 16 px block textures (from the atlas), drawn at x, y, w x h; part: [sx, sy, sw, sh] in texels. */
function tex(c, name, x, y, w = 16, h = w, part = null) {
  if (!atlasIm) { atlasIm = new Image(); atlasIm.src = ATLAS_SRC; TEXN.forEach((n, i) => (TEXI[n] = i)); }
  const i = TEXI[name];
  const X = Math.round(x), Y = Math.round(y), Wd = Math.round(x + w) - X, Ht = Math.round(y + h) - Y;
  if (i == null || !(atlasIm.complete && atlasIm.naturalWidth)) { c.fillStyle = '#3a3150'; c.fillRect(X, Y, Wd, Ht); return; }
  const [sx, sy, sw, sh] = part || [0, 0, 16, 16];
  c.drawImage(atlasIm, (i % 16) * 16 + sx, (i >> 4) * 16 + sy, sw, sh, X, Y, Wd, Ht);
}
/** A tall canvas stays on the screen: the box is never taller than the window (and sits in the middle). */
function fit(view, W, H, room = 90) {
  const box = view.querySelector('.gbox');
  if (!box) return;
  box.style.maxWidth = `min(960px, calc((100vh - ${room}px) * ${W} / ${H}))`;
  box.style.maxWidth = `min(960px, calc((100svh - ${room}px) * ${W} / ${H}))`;
  box.style.marginLeft = box.style.marginRight = 'auto';
}
/** Brings the whole game box into the window when a round starts (tall boxes on a laptop). */
function show(view) {
  const box = view.querySelector('.gbox'), pad = view.querySelector('.gpad');
  if (!box || !window.scrollBy) return;
  const r = box.getBoundingClientRect(), pr = pad && pad.offsetHeight ? pad.getBoundingClientRect() : r, bottom = Math.max(r.bottom, pr.bottom);
  // the box and its touch buttons in the window, but never the box's top above it
  if (r.top < 0 || bottom > innerHeight) window.scrollBy({ top: Math.min(r.top - 8, bottom - innerHeight + 8), behavior: 'smooth' });
}
/** The site's test bots look at the running game through this (only when they set window.__ccbot). */
const expose = (g, more) => { if (window.__ccbot) Object.assign(window.__ccbot, { g }, more); };
/** What a game keeps between rounds (collections, unlocks, records of its own). */
const keep = (id, def = {}) => ({ ...def, ...store.get('g3.' + id, {}) });
const save = (id, v) => store.set('g3.' + id, v);
/** Lets a game's touch buttons share a phone's width (five buttons in 328 px). */
function slimPad(view) { view.querySelectorAll('.gpad .grp').forEach(g => (g.style.flex = '1')); view.querySelectorAll('.gpad button').forEach(b => { b.style.minWidth = '0'; b.style.flex = '1'; }); }

// ===================================================================== goo fishing
// Cast, wait for the bite («!» — hook it at once), then reel: hold to lift the frame and keep the fish in it until the
// bar fills. Eight of the mod's fish (drawn here in each one's own colours, taken from its texture), the rarer ones
// later; a legend every fifth catch; chests with a power-up; a clean catch (the fish never left the frame) raises the
// multiplier. The album of the species you ever caught stays between rounds.
export function fishing(view, meta) {
  const FISH = [
    // id (its bucket is <id>_bucket), name, points, speed, colours: body, belly, stripe
    ['neon_fish', ['Неоновая рыбка', 'Neon fish', 'Neon balık'], 1, 0.8, '#2b3a7a', '#e05a8a', '#4ad0e0'],
    ['goo_carp', ['Жижевый карп', 'Goo carp', 'Sıvı sazanı'], 2, 1.0, '#5a8a2a', '#c8e08a', '#2f4a14'],
    ['radioactive_fish', ['Радиоактивная рыба', 'Radioactive fish', 'Radyoaktif balık'], 2, 1.15, '#3fae4a', '#b4f59a', '#1f5a24'],
    ['lanternfish', ['Рыба-фонарь', 'Lanternfish', 'Fener balığı'], 3, 1.3, '#2a2f3a', '#4a5160', '#9af04a'],
    ['bonefish', ['Костяная рыба', 'Bonefish', 'Kemik balığı'], 4, 1.5, '#4a505c', '#e8dcc8', '#9a9488'],
    ['acid_pufferfish', ['Кислотный иглобрюх', 'Acid pufferfish', 'Asit balon balığı'], 5, 1.7, '#c8c040', '#e8e890', '#5a2a8a'],
    ['luminous_salmon', ['Светящийся лосось', 'Luminous salmon', 'Işıltılı somon'], 6, 1.9, '#2a8a80', '#6ae86a', '#1a5a54'],
    ['star_perch', ['Звёздный окунь', 'Star perch', 'Yıldız levreği'], 8, 2.2, '#1c2a5a', '#8aa0e0', '#ffe680'],
  ];
  const POW = [['gravity_hook', ['Гравикрюк: рамка шире на 3 рыбы', 'Gravity hook: a wider frame for 3 fish', 'Çekim kancası: 3 balık için geniş çerçeve']],
    ['star_net', ['Звёздная сеть: тянется быстрее 3 рыбы', 'Star net: reels faster for 3 fish', 'Yıldız ağı: 3 balık hızlı çeker']],
    ['star_candy', ['Звёздная конфета: +1 жизнь', 'Star candy: +1 life', 'Yıldız şekeri: +1 can']]];
  // a fish of 16 x 8 pixels, facing left: d outline, b body, c belly, s stripe, k eye
  const PX = ['.....dddd.......', '...ddbbbbdd...dd', '..dbbbsbbbbd.dbd', '.dbkbbsbbbbbdbbd', 'dbbbbbsbbbbbbbd.', '.dcccsccccccdbbd', '..dcccccccd..dbd', '...dddddd.....dd'];
  const sprites = {};
  const sprite = k => {
    if (sprites[k]) return sprites[k];
    const f = FISH[k], cv = document.createElement('canvas'); cv.width = 16; cv.height = 8;
    const x = cv.getContext('2d'), col = { d: '#0d0a1a', b: f[4], c: f[5], s: f[6], k: '#fff' };
    PX.forEach((row, y) => [...row].forEach((ch, i) => { if (col[ch]) { x.fillStyle = col[ch]; x.fillRect(i, y, 1, 1); } }));
    return (sprites[k] = cv);
  };
  const album = keep('fishing', { got: [] });
  const TOP = 24, BOT = 246, CX = 362, CW = 44;
  const cleanup = game(view, meta, {
    lives: 3, pointer: false,
    help: ['Жди поклёвку: как появится «!», сразу жми пробел или коснись экрана — подсечка. Потом держи — рамка поднимается, отпусти — опускается. Держи рыбу в рамке, пока шкала не заполнится. Чистый улов (рыба ни разу не вышла из рамки) повышает множитель. Каждая пятая — легенда, сундуки дают силы.',
      'Wait for the bite: when «!» shows, press space or tap at once to hook. Then hold: the frame rises; let go: it sinks. Keep the fish in the frame until the bar fills. A clean catch (the fish never left the frame) raises the multiplier. Every fifth is a legend; chests give power-ups.',
      'Vurmayı bekle: «!» çıkınca hemen boşluk ya da dokun. Sonra basılı tut: çerçeve yükselir; bırak: iner. Çubuk dolana dek balığı çerçevede tut. Temiz av çarpanı artırır. Her beşinci efsane; sandıklar güç verir.'],
    hud: g => { const d = g.data, f = d.f; return [S('Улов', 'Catch', 'Av') + ' ' + g.score, f && d.phase !== 'wait' ? (f.chest ? S('Сундук', 'A chest', 'Sandık') : (f.legend ? '★ ' : '') + S(...FISH[f.k][1])) : '', '♥'.repeat(Math.max(0, g.lives))]; },
    start(g) {
      Object.assign(g.data, { n: 0, nextLegend: 4, mult: 1, pow: null, phase: 'wait', wt: 1.2, f: null, by: 120, bv: 0, bh: 60, prog: 0, msg: null, show: null, bob: 0, fresh: [] });
      expose(g, { FISH });
      show(view);
    },
    update(g, dt) {
      const d = g.data;
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      if (d.show && (d.show.t -= dt) <= 0) d.show = null;
      const hold = g.keys.jump || g.keys.up, tap = g.pressed.jump || g.pressed.up;
      if (d.phase === 'wait') {
        d.wt -= dt; d.wq = (d.wq || 0) + dt;
        if (tap && d.wq > 0.3 && !d.show) { d.wt += 0.9; say(d, S('Рано! Рыба испугалась', 'Too early! The fish got scared', 'Erken! Balık korktu'), '#ff8a9a'); g.sfx('error'); }
        if (d.wt <= 0) { d.phase = 'bite'; d.bt = 0; d.f = pickFish(g); g.sfx('splash'); note(84, 0.06, { vol: 0.12 }); }
        return;
      }
      if (d.phase === 'bite') {
        d.bt += dt;
        if (tap) { reel(g, d.bt < 0.3); return; }
        if (d.bt > Math.max(0.55, 0.95 - d.n * 0.012)) { d.mult = 1; say(d, S('Сорвалась с крючка…', 'It slipped off the hook…', 'Kancadan kaçtı…'), '#ff8a9a'); g.sfx('lose'); wait(d); }
        return;
      }
      // the reel
      const f = d.f;
      d.rt += dt;
      d.bv += (hold ? -900 : 700) * dt; d.bv *= Math.pow(0.9, dt * 60); d.by += d.bv * dt;
      if (d.by < TOP) { d.by = TOP; d.bv = 0; }
      if (d.by > BOT - d.bh) { d.by = BOT - d.bh; d.bv = Math.min(0, -d.bv * 0.3); }
      f.t -= dt;
      if (f.t <= 0) { f.target = rand(TOP + 6, BOT - 6); f.t = rand(0.4, 1.3) / f.spd; f.dart = Math.random() < 0.07 * f.spd; }
      const oy = f.y;
      f.y += (f.target - f.y) * Math.min(1, dt * (f.dart ? 3.6 : 2) * f.spd);
      f.dir = f.y < oy - 0.2 ? -1 : f.y > oy + 0.2 ? 1 : f.dir;
      const inside = f.y > d.by && f.y < d.by + d.bh;
      if (!inside && d.rt > 0.4) d.out += dt;
      const gain = 0.3 * (d.pow && d.pow.k === 'star_net' ? 1.5 : 1), loss = 0.13 + 0.045 * f.spd;
      d.prog = clamp(d.prog + (inside ? gain : -loss) * dt, 0, 1);
      if (inside && Math.random() < dt * 6) note(74 + Math.floor(d.prog * 14), 0.03, { vol: 0.05 });
      if (d.prog >= 1) caught(g);
      else if (d.prog <= 0) {
        g.lives--; d.mult = 1; g.sfx('lose'); g.shake(4, 0.25);
        say(d, f.chest ? S('Сундук ушёл на дно', 'The chest sank', 'Sandık battı') : S('Сорвалась!', 'Got away!', 'Kaçtı!'), '#ff5470');
        usePow(d);
        if (g.lives <= 0) { g.over(); return; }
        wait(d);
      }
    },
    draw(g, c) {
      const d = g.data;
      // the night sky and the goo lake
      const gr = c.createLinearGradient(0, 0, 0, 120); gr.addColorStop(0, '#0b0820'); gr.addColorStop(1, '#2d1f5c'); c.fillStyle = gr; c.fillRect(0, 0, g.W, 120);
      stars(c, 340, 100, g.t, 40, 3);
      for (let x = 0; x < 340; x += 16) tex(c, 'purple_slate', x, 104, 16, 8, [0, 0, 16, 8]);
      const fr = Math.floor(g.t * 5) % 4;
      for (let y = 112; y < g.H; y += 20) for (let x = 0; x < 340; x += 20) { tex(c, 'goo' + ((fr + (x / 20 | 0)) % 4), x, y, 20); c.fillStyle = `rgba(6,16,4,${clamp(0.5 + (y - 112) / 300, 0, 0.88)})`; c.fillRect(x, y, 20, 20); }
      // the dock and the angler
      for (let x = 0; x < 112; x += 16) tex(c, 'radiant_planks', x, 100, 16, 12);
      tex(c, 'radiant_log', 6, 112, 10, 40); tex(c, 'radiant_log', 84, 112, 10, 40);
      const ax = 58, ay = 66;
      c.fillStyle = '#c9c6d6'; c.fillRect(ax + 2, ay + 18, 14, 12); c.fillStyle = '#7a5cc7'; c.fillRect(ax + 2, ay + 24, 14, 3);
      c.fillStyle = '#4a3f7a'; c.fillRect(ax + 3, ay + 30, 5, 4); c.fillRect(ax + 10, ay + 30, 5, 4);
      img(c, playerHead(), ax, ay, 18);
      // the rod and the line
      const bite = d.phase === 'bite', reeling = d.phase === 'reel';
      const tipX = 150, tipY = 36 + (reeling ? Math.sin(g.t * 30) * 2 : 0);
      c.strokeStyle = '#6b4a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(ax + 14, ay + 22); c.lineTo(tipX, tipY); c.stroke();
      const bx = 236, byy = 116 + (bite ? 5 + Math.sin(g.t * 40) * 2 : reeling ? 6 : Math.sin(g.t * 3) * 2);
      c.strokeStyle = 'rgba(230,230,255,.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(tipX, tipY);
      if (reeling) c.lineTo(bx, byy); else c.quadraticCurveTo((tipX + bx) / 2, byy - 10, bx, byy);
      c.stroke();
      c.fillStyle = '#fff'; c.fillRect(bx - 3, byy - 5, 6, 4); c.fillStyle = '#ff5470'; c.fillRect(bx - 3, byy - 1, 6, 4);
      if (reeling && d.f) { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(bx + Math.sin(g.t * 4) * 18, byy + 22, d.f.legend ? 22 : 14, 5, 0, 0, 7); c.fill(); }
      if (bite) text(c, '!', bx, byy - 14 - (Math.floor(g.t * 10) % 2) * 2, { size: 16, align: 'center', color: '#ffd23f' });
      // the reel column: a glass tube of goo, the frame, the fish, the bar, on the lab's wall
      for (let y = 0; y < g.H; y += 16) for (let x = 336; x < g.W; x += 16) tex(c, 'metal_grate', x, y, 16);
      c.fillStyle = 'rgba(8,6,20,.7)'; c.fillRect(336, 0, g.W - 336, g.H);
      c.fillStyle = '#4a3f7a'; c.fillRect(CX - 4, TOP - 6, CW + 8, BOT - TOP + 12);
      for (let y = TOP; y < BOT; y += 22) { tex(c, 'goo' + ((fr + y) % 4), CX, y, CW, Math.min(22, BOT - y)); }
      c.fillStyle = 'rgba(8,16,6,.72)'; c.fillRect(CX, TOP, CW, BOT - TOP);
      tex(c, 'armored_pipe', CX - 4, TOP - 14, CW + 8, 10, [0, 3, 16, 10]); tex(c, 'armored_pipe', CX - 4, BOT + 4, CW + 8, 10, [0, 3, 16, 10]);
      if (reeling) {
        const f = d.f, inside = f.y > d.by && f.y < d.by + d.bh;
        c.fillStyle = inside ? 'rgba(170,236,84,.42)' : 'rgba(170,236,84,.22)'; c.fillRect(CX + 2, d.by, CW - 4, d.bh);
        c.strokeStyle = d.pow && d.pow.k === 'gravity_hook' ? '#b18cff' : '#aaec54'; c.lineWidth = 2; c.strokeRect(CX + 3, d.by + 1, CW - 6, d.bh - 2); c.lineWidth = 1;
        if (f.legend) { c.fillStyle = `rgba(255,210,63,${0.25 + 0.15 * Math.sin(g.t * 8)})`; c.beginPath(); c.arc(CX + CW / 2, f.y, 20, 0, 7); c.fill(); }
        if (f.chest) img(c, icon('bunker_chest'), CX + CW / 2 - 12, f.y - 12, 24);
        else { const s = f.legend ? 2.6 : 2, w = 16 * s, h = 8 * s; c.save(); c.translate(CX + CW / 2, f.y + Math.sin(g.t * 9) * 1.5); if (f.dir > 0) c.scale(-1, 1); c.drawImage(sprite(f.k), -w / 2, -h / 2, w, h); c.restore(); }
        c.fillStyle = '#1b1536'; c.fillRect(CX + CW + 8, TOP, 10, BOT - TOP);
        c.fillStyle = d.prog > 0.75 ? '#aaec54' : d.prog < 0.2 ? '#ff5470' : '#ffd23f'; c.fillRect(CX + CW + 8, BOT - (BOT - TOP) * d.prog, 10, (BOT - TOP) * d.prog);
        c.strokeStyle = '#000'; c.strokeRect(CX + CW + 8.5, TOP + 0.5, 9, BOT - TOP - 1);
      }
      // the multiplier, the power-up
      if (d.mult > 1) { text(c, '×' + d.mult, 318, 50, { size: 14, align: 'center', color: '#ffd23f' }); text(c, S('множ.', 'mult.', 'çarpan'), 318, 62, { size: 6, align: 'center', color: '#ffd23f' }); }
      if (d.pow) { img(c, icon(d.pow.k), 296, 72, 20); text(c, '×' + d.pow.n, 318, 88, { size: 8 }); }
      // the album: every species you ever caught
      text(c, S('Альбом', 'Album', 'Albüm') + ' ' + album.got.length + '/' + FISH.length, 6, 236, { size: 7, color: '#b18cff' });
      FISH.forEach((f, i) => { const has = album.got.includes(f[0]); c.globalAlpha = has ? 1 : 0.35; if (has) c.drawImage(sprite(i), 6 + i * 26, 244, 24, 12); else { c.fillStyle = '#000'; c.fillRect(8 + i * 26, 247, 20, 7); } c.globalAlpha = 1; if ((d.fresh || []).includes(f[0]) && Math.floor(g.t * 4) % 2) { c.strokeStyle = '#ffd23f'; c.strokeRect(5.5 + i * 26, 242.5, 25, 15); } });
      // the catch on show, the message
      if (d.show) { const k = 1 - d.show.t / 1.2, y = 150 - k * 30; img(c, icon(d.show.icon), 150, y, 40); text(c, d.show.text, 170, y + 54, { size: 8, align: 'center', color: '#ffd23f' }); }
      if (d.msg) text(c, d.msg.text, 170, 66, { size: 8, align: 'center', color: d.msg.color });
      else if (d.phase === 'wait' && !d.show) text(c, S('Ждём поклёвку…', 'Waiting for a bite…', 'Vurgun bekleniyor…'), 170, 66, { size: 7, align: 'center', color: 'rgba(255,255,255,.6)' });
      else if (bite) text(c, S('КЛЮЁТ! Жми!', 'A BITE! Hit it!', 'VURDU! Bas!'), 170, 66, { size: 10, align: 'center', color: '#ffd23f' });
    },
  });
  function say(d, text, color) { d.msg = { text, color, t: 1.4 }; }
  function wait(d) { d.phase = 'wait'; d.wt = rand(0.9, 2.2); d.wq = 0; d.f = null; }
  function pickFish(g) {
    const d = g.data, top = Math.min(FISH.length - 1, 1 + Math.floor(d.n / 2)), legend = d.n >= d.nextLegend;
    if (legend) d.nextLegend = d.n + 5; // one try at each legend
    if (!legend && d.n > 1 && Math.random() < 0.12) return { chest: true, k: 0, spd: 1.1, y: 135, target: 135, t: 0, dir: 1 };
    const k = legend ? top : irand(0, top), spd = FISH[k][3] * (1 + d.n * 0.02) * (legend ? 1.15 : 1);
    return { k, legend, spd, y: 135, target: 135, t: 0, dir: 1 };
  }
  function reel(g, quick) {
    const d = g.data;
    d.phase = 'reel'; d.rt = 0; d.out = 0;
    d.bh = clamp(72 - d.n * 1.2, 44, 72) + (d.pow && d.pow.k === 'gravity_hook' ? 26 : 0);
    d.by = clamp(d.f.y - d.bh / 2, TOP, BOT - d.bh); d.bv = 0;
    d.prog = quick ? 0.4 : 0.25;
    if (quick) say(d, S('Мгновенная подсечка!', 'Lightning hook!', 'Şimşek kanca!'), '#aaec54');
    if (d.f.legend) say(d, S('ЛЕГЕНДАРНАЯ РЫБА!', 'A LEGENDARY FISH!', 'EFSANEVİ BALIK!'), '#ffd23f');
    g.sfx('hit');
  }
  function usePow(d) { if (d.pow && --d.pow.n <= 0) d.pow = null; }
  function caught(g) {
    const d = g.data, f = d.f;
    g.burst(CX + CW / 2, f.y, 24, f.chest ? '#ffd23f' : FISH[f.k][6], 110);
    if (f.chest) {
      usePow(d);
      const p = pick(POW);
      if (p[0] === 'star_candy') { g.lives = Math.min(5, g.lives + 1); } else d.pow = { k: p[0], n: 3 };
      d.show = { icon: p[0], text: S(...p[1]), t: 1.2 }; g.sfx('power');
    } else {
      usePow(d);
      const pts = FISH[f.k][2] * (f.legend ? 3 : 1) * d.mult;
      g.score += pts; d.n++;
      d.show = { icon: FISH[f.k][0] + '_bucket', text: '+' + pts + (d.mult > 1 ? ' (×' + d.mult + ')' : ''), t: 1.2 };
      g.float(CX + CW / 2, f.y - 10, '+' + pts, '#aaec54');
      if (d.out < 0.5) { d.mult = Math.min(5, d.mult + 1); say(d, S('Чисто! Множитель ×', 'Clean! Multiplier ×', 'Temiz! Çarpan ×') + d.mult, '#aaec54'); }
      g.sfx(f.legend ? 'win' : 'coin');
      if (!album.got.includes(FISH[f.k][0])) { album.got.push(FISH[f.k][0]); save('fishing', album); d.fresh.push(FISH[f.k][0]); say(d, S('Новый вид в альбоме!', 'A new species in the album!', 'Albümde yeni tür!'), '#ffd23f'); }
      g.goalCheck(g.score);
    }
    wait(d);
  }
  return cleanup;
}

// ===================================================================== ore merge (2048)
// Slide the ores; two equal ones merge into the next one (13 tiers; the star core is 2048). The mod's twist: every
// 12 moves a meteorite lands on a free cell and blocks it until a merge right next to it cracks it (a bonus), and
// now and then a wish key (the 2.17 update) comes: it merges with any ore and lifts it one tier. The ladder of the ores
// you ever reached stays between rounds.
export function ores2048(view, meta) {
  const TIER = ['meteorite_stone', 'meteorite_ore', 'amber_deposit', 'luminite_ore', 'moonstone_ore', 'stardust_ore', 'star_ore', 'amber', 'luminite', 'moonstone', 'star_core', 'ancient_titan_core', 'neutronium'];
  const N = 4, CS = 58, GAP = 5, OX = 16, OY = 28, AN = 0.11, ROCK_EVERY = 12;
  const ladder = keep('ores2048', { top: 1 });
  const DIRS = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] };
  let uid = 0;
  const cleanup = game(view, meta, {
    lives: 0, w: 480, h: 300,
    help: ['Стрелки/WASD, свайпы или кнопки. Две одинаковые руды сливаются в следующую; цель — звёздное ядро (2048). Каждые 12 ходов падает метеорит и занимает клетку — слей руды рядом с ним, и он расколется (+бонус). Ключ желаний сливается с любой рудой до 128 и поднимает её на ступень.',
      'Arrows/WASD, swipes or the buttons. Two equal ores merge into the next; aim for the star core (2048). Every 12 moves a meteorite lands and takes a cell: merge ores next to it and it cracks (+bonus). A wish key merges with any ore up to 128 and lifts it one tier.',
      'Oklar/WASD, kaydırma ya da düğmeler. İki aynı cevher birleşir; hedef yıldız çekirdeği (2048). Her 12 hamlede bir göktaşı düşer: yanında birleştir, kırılır (+bonus). Dilek anahtarı 128\'e kadar her cevherle birleşir ve onu bir basamak yükseltir.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['▲', 'up'], ['▼', 'down']]],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, '', g.best() != null ? S('Лучшая руда', 'Best ore', 'En iyi cevher') + ' ' + g.best() : ''],
    score: g => 2 ** (g.data.max || 1),
    start(g) {
      const d = g.data;
      Object.assign(d, { tiles: [], ghosts: [], rocks: [], anim: 0, moves: 0, max: 1, sx: null, combo: 0, msg: null, newTop: false });
      spawn(d); spawn(d);
      expose(g, { move: dir => move(g, dir), N });
      show(view);
    },
    update(g, dt) {
      const d = g.data;
      if (d.anim > 0) d.anim = Math.max(0, d.anim - dt);
      for (const t of d.tiles) { if (t.pop > 0) t.pop = Math.max(0, t.pop - dt); if (t.born > 0) t.born = Math.max(0, t.born - dt); }
      for (const r of d.rocks) { if (r.fall > 0) r.fall = Math.max(0, r.fall - dt); }
      d.ghosts = d.ghosts.filter(t => (t.life -= dt) > 0);
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      let dir = g.pressed.left ? 'L' : g.pressed.right ? 'R' : g.pressed.up ? 'U' : g.pressed.down ? 'D' : null;
      if (g.ptr.clicked) { d.sx = g.ptr.x; d.sy = g.ptr.y; }
      if (g.ptr.released && d.sx != null) { const dx = g.ptr.x - d.sx, dy = g.ptr.y - d.sy; if (Math.hypot(dx, dy) > 16) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'); d.sx = null; }
      if (dir) move(g, dir);
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#15102b'; c.fillRect(0, 0, g.W, g.H);
      // the board: a slab of meteorite tiles with dark slots
      const BW = N * CS + (N + 1) * GAP;
      for (let y = OY - GAP; y < OY - GAP + BW; y += 16) for (let x = OX - GAP; x < OX - GAP + BW; x += 16) tex(c, 'meteorite_tiles', x, y, Math.min(16, OX - GAP + BW - x), Math.min(16, OY - GAP + BW - y));
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [X, Y] = pos(x, y); c.fillStyle = 'rgba(10,6,24,.72)'; c.fillRect(X, Y, CS, CS); }
      if (!d.tiles) { side(g, c, d); return; }
      const k = d.anim > 0 ? 1 - d.anim / AN : 1, e = 1 - (1 - k) * (1 - k);
      for (const t of d.ghosts) drawTile(g, c, t, e);
      for (const r of d.rocks) {
        const [X, Y] = pos(r.x, r.y), f = r.fall / 0.3;
        if (f > 0) { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(X + CS / 2, Y + CS - 6, 20 * (1 - f), 5 * (1 - f), 0, 0, 7); c.fill(); }
        tex(c, 'meteorite_stone', X, Y - f * 120, CS); img(c, icon('meteorite'), X + 7, Y + 5 - f * 120, CS - 14);
        if (f > 0) for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(255,150,60,.6)'; c.fillRect(X + CS / 2 - 4 + i * 3, Y - f * 120 - 10 - i * 8, 3, 8); }
      }
      for (const t of d.tiles) drawTile(g, c, t, e);
      side(g, c, d);
      if (d.msg) text(c, d.msg.text, OX + BW / 2, OY + BW / 2, { size: 9, align: 'center', color: d.msg.color });
    },
  });
  const pos = (x, y) => [OX + x * (CS + GAP), OY + y * (CS + GAP)];
  function drawTile(g, c, t, e) {
    const px = t.fx + (t.x - t.fx) * e, py = t.fy + (t.y - t.fy) * e;
    let [X, Y] = pos(px, py), s = 1;
    if (t.born > 0) s = 1 - t.born / 0.12 * 0.7;
    else if (t.pop > 0) s = 1 + t.pop / 0.15 * 0.15;
    c.save(); c.translate(X + CS / 2, Y + CS / 2); c.scale(s, s); X = -CS / 2; Y = -CS / 2;
    if (t.v === 0) {
      const hue = (g.t * 120) % 360;
      c.fillStyle = `hsl(${hue},60%,40%)`; c.fillRect(X, Y, CS, CS);
      wishKey(c, X + 9, Y + 12, 40, g.t);
      text(c, '≤128', 0, Y + CS - 4, { size: 7, align: 'center', color: '#fff' });
    } else {
      c.fillStyle = `hsl(${(250 - t.v * 21 + 360) % 360},${40 + t.v * 3}%,${20 + t.v * 2.4}%)`; c.fillRect(X, Y, CS, CS);
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(X, Y, CS, 3); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(X, Y + CS - 3, CS, 3);
      if (t.v >= 11) { c.fillStyle = `rgba(255,230,120,${0.25 + 0.2 * Math.sin(g.t * 6)})`; c.fillRect(X, Y, CS, CS); }
      img(c, icon(TIER[Math.min(t.v, TIER.length) - 1]), X + 9, Y + 3, CS - 18);
      text(c, String(2 ** t.v), 0, Y + CS - 4, { size: t.v >= 10 ? 7 : 8, align: 'center', color: '#fff' });
    }
    c.restore();
  }
  /** The wish key of the 2.17 update, drawn here: a golden key with a star in its bow. */
  function wishKey(c, x, y, w, t) {
    const u = w / 20;
    c.fillStyle = '#ffd23f'; c.fillRect(x, y + 4 * u, 8 * u, 8 * u); c.fillRect(x + 8 * u, y + 7 * u, 12 * u, 3 * u); c.fillRect(x + 15 * u, y + 10 * u, 2 * u, 4 * u); c.fillRect(x + 19 * u, y + 10 * u, 1.5 * u, 3 * u);
    c.fillStyle = '#b8860b'; c.fillRect(x + 2 * u, y + 6 * u, 4 * u, 4 * u);
    c.fillStyle = `hsl(${(t * 200) % 360},90%,75%)`; c.fillRect(x + 3 * u, y + 5 * u, 2 * u, 6 * u); c.fillRect(x + 1 * u, y + 7 * u, 6 * u, 2 * u);
  }
  function side(g, c, d) {
    const X0 = 294;
    text(c, S('Лестница руд', 'The ore ladder', 'Cevher merdiveni'), X0, 22, { size: 8, color: '#b18cff' });
    for (let i = 0; i < TIER.length; i++) {
      const col = i < 7 ? 0 : 1, row = i < 7 ? i : i - 7, x = X0 + col * 92, y = 30 + row * 28, v = i + 1, seen = v <= ladder.top || v <= (d.max || 0);
      c.fillStyle = v === d.max ? 'rgba(255,210,63,.25)' : 'rgba(255,255,255,.05)'; c.fillRect(x, y, 86, 26);
      if (seen) img(c, icon(TIER[i]), x + 3, y + 3, 20); else { c.fillStyle = '#0b0820'; c.fillRect(x + 3, y + 3, 20, 20); text(c, '?', x + 13, y + 17, { size: 8, align: 'center', color: '#5a4a8a' }); }
      text(c, String(2 ** v), x + 28, y + 17, { size: 8, color: v === 11 ? '#ffd23f' : seen ? '#fff' : '#5a4a8a' });
    }
    if (!d.tiles) return;
    const left = ROCK_EVERY - (d.moves % ROCK_EVERY);
    img(c, icon('meteorite'), X0 + 92, 30 + 6 * 28 + 2, 20);
    text(c, S('через ', 'in ', '') + left, X0 + 116, 30 + 6 * 28 + 17, { size: 8, color: left <= 2 ? '#ff8a9a' : '#9a8ab8' });
  }
  function free(d) { const out = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!at(d, x, y)) out.push([x, y]); return out; }
  function at(d, x, y) { return d.tiles.find(t => t.x === x && t.y === y) || d.rocks.find(r => r.x === x && r.y === y); }
  function spawn(d, joker = false) {
    const f = free(d); if (!f.length) return;
    const [x, y] = pick(f);
    d.tiles.push({ id: ++uid, v: joker ? 0 : (Math.random() < 0.9 ? 1 : 2), x, y, fx: x, fy: y, born: 0.12, pop: 0 });
  }
  const KEYMAX = 7; // the wish key lifts ores up to the star ore (128), not the big ones
  const canMerge = (a, b) => (a.v === b.v && a.v > 0) || (a.v === 0 && b.v > 0 && b.v <= KEYMAX) || (b.v === 0 && a.v > 0 && a.v <= KEYMAX);
  function move(g, dir) {
    const d = g.data, [dx, dy] = DIRS[dir];
    d.anim = 0; d.ghosts = [];
    for (const t of d.tiles) { t.fx = t.x; t.fy = t.y; }
    const grid = Array.from({ length: N }, () => Array(N).fill(null));
    for (const t of d.tiles) grid[t.y][t.x] = t;
    for (const r of d.rocks) grid[r.y][r.x] = 'R';
    let moved = false; const merges = [];
    for (let k = 0; k < N; k++) {
      const line = [];
      for (let j = 0; j < N; j++) { const i = dx > 0 || dy > 0 ? N - 1 - j : j; line.push(dx ? [i, k] : [k, i]); }
      let seg = [];
      const flush = () => {
        let p = 0, last = null;
        for (const [x, y] of seg) {
          const t = grid[y][x]; if (!t) continue;
          if (last && !last.merged && canMerge(last.t, t)) {
            const [tx, ty] = seg[last.p];
            t.x = tx; t.y = ty; t.life = AN; d.ghosts.push(t); t.dead = true;
            last.t.v = Math.max(last.t.v, t.v) + 1; last.merged = true; last.t.pop = 0.15; moved = true; merges.push(last.t);
          } else {
            const [tx, ty] = seg[p]; if (t.x !== tx || t.y !== ty) moved = true;
            t.x = tx; t.y = ty; last = { t, p, merged: false }; p++;
          }
        }
        seg = [];
      };
      for (const [x, y] of line) { if (grid[y][x] === 'R') flush(); else seg.push([x, y]); }
      flush();
    }
    if (!moved) return false;
    d.tiles = d.tiles.filter(t => !t.dead);
    d.anim = AN; d.moves++;
    let gain = 0;
    for (const t of merges) {
      gain += 2 ** t.v;
      if (t.v === 11 && !d.won) { d.won = true; d.msg = { text: S('ЗВЁЗДНОЕ ЯДРО! Играй дальше', 'THE STAR CORE! Play on', 'YILDIZ ÇEKİRDEĞİ! Devam et'), t: 2.5, color: '#ffd23f' }; g.sfx('win'); g.burst(OX + 130, OY + 130, 60, '#ffd23f', 160); }
      if (t.v > d.max) { d.max = t.v; g.goalCheck(2 ** t.v); if (t.v > ladder.top) { ladder.top = t.v; save('ores2048', ladder); if (t.v > 2) { d.msg = { text: S('Новая руда: ', 'New ore: ', 'Yeni cevher: ') + 2 ** t.v, t: 1.2, color: '#ffd23f' }; g.sfx('power'); } } }
      const [X, Y] = pos(t.x, t.y); g.burst(X + CS / 2, Y + CS / 2, 6 + t.v, `hsl(${(250 - t.v * 21 + 360) % 360},80%,65%)`, 60, 0.45);
      // a meteorite next to a merge cracks
      for (const r of d.rocks) if (Math.abs(r.x - t.x) + Math.abs(r.y - t.y) === 1 && !r.fall) r.crack = true;
    }
    const cracked = d.rocks.filter(r => r.crack);
    if (cracked.length) {
      d.rocks = d.rocks.filter(r => !r.crack);
      for (const r of cracked) { const [X, Y] = pos(r.x, r.y), b = 16 * 2 ** Math.min(d.max, 8) / 16; gain += b; g.burst(X + CS / 2, Y + CS / 2, 22, '#8a7a9a', 120); g.float(X + CS / 2, Y + 10, '+' + b, '#ffd23f'); }
      g.sfx('boom'); g.shake(3, 0.15);
    }
    g.score += gain;
    if (merges.length > 1) { note(64 + merges.length * 3, 0.1); g.float(OX + 128, OY + 136, S('Комбо ×', 'Combo ×', 'Kombo ×') + merges.length, '#aaec54'); }
    if (merges.length) note(58 + Math.max(...merges.map(t => t.v)) * 2, 0.08); else g.sfx('tick');
    // what comes next: a meteorite every ROCK_EVERY moves (when there is room), a wish key now and then
    const room = free(d).length;
    if (d.moves % ROCK_EVERY === 0 && room >= 4 && d.rocks.length < 2) { const [x, y] = pick(free(d)); d.rocks.push({ x, y, fall: 0.3 }); g.sfx('hit'); }
    const keyOn = d.tiles.some(t => t.v === 0);
    spawn(d, !keyOn && d.moves > 20 && Math.random() < 0.02);
    if (!canMove(d)) { d.msg = { text: S('Ходов нет', 'No moves left', 'Hamle kalmadı'), t: 5, color: '#ff8a9a' }; g.over(d.max >= 11); }
    return true;
  }
  function canMove(d) {
    if (free(d).length) return true;
    for (const t of d.tiles) for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = d.tiles.find(u => u.x === t.x + dx && u.y === t.y + dy); if (o && canMerge(t, o)) return true; }
    return false;
  }
  return cleanup;
}

// ===================================================================== crystals (match three)
// Swap neighbours (click two, or drag one onto its neighbour) to line up three or more of the mod's crystals. Four in
// a row makes a charged crystal (it clears its row or column), an L or a T makes a mega dynamite (3 x 3), five makes a
// star core (swap it with any crystal: every crystal of that kind goes). Cascades multiply; a cascade of three or
// more gives a move back. When the moves run out, the specials left on the board go off as a finale. A board
// without a move is reshuffled, so it never gets stuck.
export function match3(view, meta) {
  const GEMS = ['luminite', 'moonstone', 'amber', 'blood_crystal', 'atomic_shard', 'stardust'], COL = ['#aaec54', '#9ad8ff', '#ffb43f', '#ff5470', '#7df0e0', '#b18cff'];
  // a phone held upright gets a tall board (bigger crystals under the finger), the rest a wide one with the legend
  const P = innerWidth < 600, N = 8, CS = 30, OX = P ? 12 : 14, OY = P ? 36 : 40, MOVES = 25;
  let uid = 0;
  const cleanup = game(view, meta, {
    lives: 0, w: P ? 264 : 480, h: P ? 330 : 290,
    help: ['Кликни два соседних кристалла или перетащи один на соседа. Три в ряд исчезают. 4 в ряд — заряженный кристалл (чистит ряд), уголок Г/Т — мега-динамит (3×3), 5 в ряд — звёздное ядро (поменяй с любым — исчезнут все такие). Каскад из 3+ возвращает ход.',
      'Click two neighbouring crystals or drag one onto its neighbour. Three in a row vanish. 4 in a row: a charged crystal (clears a line), an L/T: a mega dynamite (3×3), 5 in a row: a star core (swap it with any: all of that kind go). A cascade of 3+ gives a move back.',
      'İki komşu kristale tıkla ya da birini komşusuna sürükle. Üçlü sıra yok olur. 4: yüklü kristal (sırayı temizler), L/T: mega dinamit (3×3), 5: yıldız çekirdeği. 3+ kaskad bir hamle geri verir.'],
    hud: g => [S('Счёт', 'Score', 'Skor') + ' ' + g.score, '', g.best() != null ? S('Рекорд', 'Best', 'Rekor') + ' ' + g.best() : ''],
    start(g) {
      const d = g.data;
      Object.assign(d, { moves: MOVES, sel: null, chain: 0, phase: 'idle', t: 0, idle: 0, drag: null, msg: null, swap: null, finale: false, pendingMake: [] });
      d.b = fresh();
      expose(g, { N, OX, OY, CS, hasMove: () => findMove(d.b), swapAt: (i, j) => trySwap(g, i, j), check: () => { const b = fresh(); return { runs: runs(b).length, move: !!findMove(b) }; } });
      show(view);
    },
    update(g, dt) {
      const d = g.data;
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      for (const q of d.b) if (q) { if (q.oy < 0) { q.vy = (q.vy || 0) + 40 * dt; q.oy = Math.min(0, q.oy + q.vy * dt); if (q.oy === 0) q.vy = 0; } if (q.pop > 0) q.pop = Math.max(0, q.pop - dt); }
      if (d.phase === 'swap') { d.t -= dt; if (d.t <= 0) afterSwap(g); return; }
      if (d.phase === 'clear') { d.t -= dt; if (d.t <= 0) { collapse(d); d.phase = 'fall'; } return; }
      if (d.phase === 'fall') { if (d.b.every(q => !q || q.oy === 0)) resolve(g); return; }
      if (d.phase === 'over') { d.t -= dt; if (d.t <= 0) g.over(); return; }
      // idle: the moves are over → the finale; no move on the board → a reshuffle
      if (d.moves <= 0) { finale(g); return; }
      if (!findMove(d.b)) { d.b = fresh(d.b); d.msg = { text: S('Ходов нет — перемешиваем', 'No moves: shuffling', 'Hamle yok: karıştırılıyor'), t: 1.4 }; g.sfx('select'); return; }
      d.idle += dt;
      const cell = (x, y) => { const cx = Math.floor((x - OX) / CS), cy = Math.floor((y - OY) / CS); return cx >= 0 && cy >= 0 && cx < N && cy < N ? cy * N + cx : -1; };
      if (g.ptr.clicked) { const i = cell(g.ptr.x, g.ptr.y); d.drag = i >= 0 ? { i, x: g.ptr.x, y: g.ptr.y } : null; }
      if (d.drag && g.ptr.down) {
        const dx = g.ptr.x - d.drag.x, dy = g.ptr.y - d.drag.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > CS * 0.45) {
          const i = d.drag.i, x = i % N, y = Math.floor(i / N), nx = x + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0), ny = y + (Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy));
          d.drag = null; d.sel = null;
          if (nx >= 0 && ny >= 0 && nx < N && ny < N) trySwap(g, i, ny * N + nx);
          return;
        }
      }
      if (g.ptr.released && d.drag) {
        const i = d.drag.i; d.drag = null;
        if (d.sel == null) { d.sel = i; g.sfx('tick'); }
        else if (d.sel === i) d.sel = null;
        else if (adj(d.sel, i)) { const j = d.sel; d.sel = null; trySwap(g, j, i); }
        else { d.sel = i; g.sfx('tick'); }
      }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#120c26'; c.fillRect(0, 0, g.W, g.H);
      // the board: a slab of the mod's lab panels with dark sockets
      for (let y = OY - 6; y < OY + N * CS + 6; y += 16) for (let x = OX - 6; x < OX + N * CS + 6; x += 16) tex(c, 'purple_slate_bricks', x, y, Math.min(16, OX + N * CS + 6 - x), Math.min(16, OY + N * CS + 6 - y));
      for (let i = 0; i < N * N; i++) { const x = OX + (i % N) * CS, y = OY + Math.floor(i / N) * CS; c.fillStyle = (i + Math.floor(i / N)) % 2 ? 'rgba(10,6,24,.78)' : 'rgba(22,14,44,.78)'; c.fillRect(x, y, CS, CS); }
      if (!d.b) { panel(g, c, d); return; }
      const hint = d.phase === 'idle' && d.idle > 6 ? findMove(d.b) : null;
      c.save(); c.beginPath(); c.rect(OX, OY, N * CS, N * CS); c.clip();
      for (let i = 0; i < N * N; i++) {
        const q = d.b[i]; if (!q) continue;
        let x = OX + (i % N) * CS, y = OY + (Math.floor(i / N) + q.oy) * CS;
        if (d.phase === 'swap' && d.swap && (i === d.swap.i || i === d.swap.j)) { const o = i === d.swap.i ? d.swap.j : d.swap.i, k = d.swap.back ? Math.sin(Math.PI * (1 - d.t / 0.24)) * 0.5 : d.t / 0.12; x += ((o % N) - (i % N)) * CS * k; y += (Math.floor(o / N) - Math.floor(i / N)) * CS * k; }
        let s = 1;
        if (q.dying) s = Math.max(0, d.t / 0.18);
        else if (q.pop > 0) s = 1 + q.pop * 1.5;
        if (hint && (i === hint[0] || i === hint[1])) s *= 1 + 0.08 * Math.sin(g.t * 10);
        drawGem(c, g, q, x, y, s);
        if (d.sel === i) { c.strokeStyle = '#ffff55'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, CS - 2, CS - 2); c.lineWidth = 1; }
      }
      c.restore();
      panel(g, c, d);
      if (d.msg) text(c, d.msg.text, OX + N * CS / 2, OY + N * CS / 2, { size: 9, align: 'center', color: d.msg.color || '#fff' });
    },
  });
  function drawGem(c, g, q, x, y, s) {
    const m = CS / 2;
    c.save(); c.translate(x + m, y + m); c.scale(s, s);
    if (q.s === 'star') {
      c.fillStyle = `rgba(255,210,63,${0.3 + 0.2 * Math.sin(g.t * 6)})`; c.beginPath(); c.arc(0, 0, m - 1, 0, 7); c.fill();
      img(c, icon('star_core'), -m + 2, -m + 2, CS - 4);
    } else {
      img(c, icon(GEMS[q.c]), -m + 3, -m + 3, CS - 6);
      if (q.s === 'h' || q.s === 'v') { c.fillStyle = 'rgba(255,255,255,.85)'; const w = Math.sin(g.t * 8) * 1.5; if (q.s === 'h') { c.fillRect(-m + 2, -2 + w, CS - 4, 2); c.fillRect(-m + 2, 4 - w, CS - 4, 1); } else { c.fillRect(-2 + w, -m + 2, 2, CS - 4); c.fillRect(4 - w, -m + 2, 1, CS - 4); } }
      if (q.s === 'bomb') { c.strokeStyle = `rgba(255,120,40,${0.6 + 0.4 * Math.sin(g.t * 9)})`; c.lineWidth = 2; c.strokeRect(-m + 2, -m + 2, CS - 4, CS - 4); c.lineWidth = 1; img(c, icon('mega_dynamite'), m - 13, m - 13, 12); }
    }
    c.restore();
  }
  function panel(g, c, d) {
    if (P) {
      const y = OY + N * CS + 8, mv = d.moves ?? MOVES;
      text(c, S('Ходов ', 'Moves ', 'Hamle ') + mv, 12, y + 14, { size: 10, color: mv <= 5 ? '#ff8a9a' : '#fff' });
      if ((d.chain || 0) > 1) text(c, S('Каскад ×', 'Cascade ×', 'Kaskad ×') + d.chain, 12, y + 30, { size: 8, color: '#ffd23f' });
      else text(c, S('Каскад 3+ = +1 ход', 'Cascade 3+ = +1 move', 'Kaskad 3+ = +1 hamle'), 12, y + 30, { size: 6, color: '#aaec54' });
      [['h', '4'], ['bomb', S('Г/Т', 'L/T', 'L/T')], ['star', '5']].forEach(([sp, t], k) => { drawGem(c, g, { c: 1, s: sp }, 162 + k * 32, y - 2, 0.9); text(c, t, 177 + k * 32, y + 36, { size: 6, align: 'center', color: '#ddd' }); });
      return;
    }
    const X = 280;
    text(c, S('Ходов', 'Moves', 'Hamle'), X, 44, { size: 8, color: '#b18cff' });
    text(c, String(d.moves ?? MOVES), X, 70, { size: 20, color: (d.moves ?? MOVES) <= 5 ? '#ff8a9a' : '#fff' });
    if ((d.chain || 0) > 1) text(c, S('Каскад ×', 'Cascade ×', 'Kaskad ×') + d.chain, X, 96, { size: 9, color: '#ffd23f' });
    const L = [[null, 'h', S('4 в ряд: заряд — чистит ряд', '4 in a row: a charge, clears a line', '4: yük, sırayı temizler')], [null, 'bomb', S('Г или Т: мега-динамит 3×3', 'L or T: a mega dynamite 3×3', 'L/T: mega dinamit 3×3')], [null, 'star', S('5 в ряд: звёздное ядро', '5 in a row: a star core', '5: yıldız çekirdeği')]];
    L.forEach(([, s, t], k) => { drawGem(c, g, { c: 1, s }, X, 126 + k * 34, 1); wrap(t, 23).slice(0, 2).forEach((ln, j) => text(c, ln, X + 36, 140 + k * 34 + j * 10, { size: 6, color: '#ddd' })); });
    text(c, S('Каскад 3+ = +1 ход', 'Cascade 3+ = +1 move', 'Kaskad 3+ = +1 hamle'), X, 246, { size: 7, color: '#aaec54' });
    text(c, S('Цель', 'Goal', 'Hedef') + ' ' + meta.goal, X, 266, { size: 7, color: '#9a8ab8' });
  }
  function wrap(t, n) { const out = []; let ln = ''; for (const w of t.split(' ')) { if (ln && (ln + ' ' + w).length > n) { out.push(ln); ln = w; } else ln = ln ? ln + ' ' + w : w; } if (ln) out.push(ln); return out; }
  const adj = (i, j) => Math.abs(i % N - j % N) + Math.abs(Math.floor(i / N) - Math.floor(j / N)) === 1;
  const gem = c => ({ id: ++uid, c, s: null, oy: 0, vy: 0, pop: 0 });
  /** A board without ready matches and with at least one move (the old one shuffled, if given). */
  function fresh(old) {
    for (let k = 0; k < 500; k++) {
      let b;
      if (old) { const qs = old.filter(Boolean).map(q => ({ ...q, oy: -2 - Math.random() * 2 })); for (let i = qs.length - 1; i > 0; i--) { const j = irand(0, i); [qs[i], qs[j]] = [qs[j], qs[i]]; } b = qs; }
      else b = Array.from({ length: N * N }, () => gem(irand(0, GEMS.length - 1)));
      if (!runs(b).length && findMove(b)) return b;
    }
    return Array.from({ length: N * N }, (_, i) => gem((i % N + Math.floor(i / N) * 2) % GEMS.length));
  }
  const col = (b, i) => (b[i] && b[i].s !== 'star' ? b[i].c : -1);
  /** Runs of three or more: [{cells, dir}] */
  function runs(b) {
    const out = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N;) { const v = col(b, y * N + x); let e = x + 1; while (e < N && v >= 0 && col(b, y * N + e) === v) e++; if (v >= 0 && e - x >= 3) out.push({ cells: Array.from({ length: e - x }, (_, k) => y * N + x + k), dir: 'h' }); x = e; }
    for (let x = 0; x < N; x++) for (let y = 0; y < N;) { const v = col(b, y * N + x); let e = y + 1; while (e < N && v >= 0 && col(b, e * N + x) === v) e++; if (v >= 0 && e - y >= 3) out.push({ cells: Array.from({ length: e - y }, (_, k) => (y + k) * N + x), dir: 'v' }); y = e; }
    return out;
  }
  /** A valid move [i, j], or null. */
  function findMove(b) {
    for (let i = 0; i < N * N; i++) for (const j of [i + 1, i + N]) {
      if ((j === i + 1 && i % N === N - 1) || j >= N * N) continue;
      if (b[i] && b[j] && (b[i].s === 'star' || b[j].s === 'star')) return [i, j];
      [b[i], b[j]] = [b[j], b[i]]; const ok = runs(b).length > 0; [b[i], b[j]] = [b[j], b[i]];
      if (ok) return [i, j];
    }
    return null;
  }
  function trySwap(g, i, j) {
    const d = g.data;
    if (d.phase !== 'idle' || !adj(i, j) || d.moves <= 0) return false;
    d.idle = 0; d.chain = 0;
    [d.b[i], d.b[j]] = [d.b[j], d.b[i]];
    const star = d.b[i].s === 'star' || d.b[j].s === 'star';
    if (!star && !runs(d.b).length) { [d.b[i], d.b[j]] = [d.b[j], d.b[i]]; d.swap = { i, j, back: true }; d.phase = 'swap'; d.t = 0.24; g.sfx('error'); return false; }
    d.swap = { i, j, back: false }; d.phase = 'swap'; d.t = 0.12; d.moves--; g.sfx('tick');
    return true;
  }
  function afterSwap(g) {
    const d = g.data, sw = d.swap; d.swap = null;
    if (sw.back) { d.phase = 'idle'; return; }
    const a = d.b[sw.i], b = d.b[sw.j];
    if (a.s === 'star' || b.s === 'star') {
      const kill = new Set([sw.i, sw.j]);
      if (a.s === 'star' && b.s === 'star') d.b.forEach((q, k) => kill.add(k));
      else { const c0 = (a.s === 'star' ? b : a).c; d.b.forEach((q, k) => { if (q && q.s !== 'star' && q.c === c0) kill.add(k); }); }
      g.sfx('power'); g.shake(5, 0.3);
      clear(g, kill, null);
      return;
    }
    resolve(g, [sw.i, sw.j]);
  }
  /** Finds the matches, makes the specials, clears; or ends the move. */
  function resolve(g, swapped = []) {
    const d = g.data, rs = runs(d.b);
    if (!rs.length) {
      d.phase = 'idle';
      if (d.chain >= 3 && !d.finale) { d.moves++; d.msg = { text: S('Каскад ×', 'Cascade ×', 'Kaskad ×') + d.chain + S(': +1 ход', ': +1 move', ': +1 hamle'), t: 1.2, color: '#aaec54' }; g.sfx('power'); }
      return;
    }
    d.chain++;
    const kill = new Set(), make = [];
    // groups: runs that share a cell (an L or a T) count as one
    const groups = [];
    for (const r of rs) { const gg = groups.find(G => G.some(o => o.cells.some(c => r.cells.includes(c)))); if (gg) gg.push(r); else groups.push([r]); }
    for (const G of groups) {
      const cells = [...new Set(G.flatMap(r => r.cells))], long = Math.max(...G.map(r => r.cells.length));
      cells.forEach(c => kill.add(c));
      const at = cells.find(c => swapped.includes(c)) ?? cells[Math.floor(cells.length / 2)];
      const c0 = d.b[at].c;
      if (long >= 5) make.push([at, { ...gem(c0), s: 'star', pop: 0.2 }]);
      else if (G.length > 1 && G.some(r => r.dir === 'h') && G.some(r => r.dir === 'v')) make.push([at, { ...gem(c0), s: 'bomb', pop: 0.2 }]);
      else if (long === 4) make.push([at, { ...gem(c0), s: G[0].dir, pop: 0.2 }]);
    }
    clear(g, kill, make);
  }
  /** Clears cells (specials in them go off too), scores, then lets the rest fall. */
  function clear(g, kill, make) {
    const d = g.data, todo = [...kill];
    while (todo.length) {
      const i = todo.pop(), q = d.b[i]; if (!q || q.fired) continue;
      if (!q.s) continue;
      q.fired = true;
      const x = i % N, y = Math.floor(i / N), add = k => { if (!kill.has(k)) { kill.add(k); todo.push(k); } };
      if (q.s === 'h') for (let k = 0; k < N; k++) add(y * N + k);
      if (q.s === 'v') for (let k = 0; k < N; k++) add(k * N + x);
      if (q.s === 'bomb') for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (xx >= 0 && yy >= 0 && xx < N && yy < N) add(yy * N + xx);
      if (q.s === 'star' && !make) { /* used by its swap */ }
      else if (q.s === 'star') { const c0 = irand(0, GEMS.length - 1); d.b.forEach((o, k) => { if (o && o.c === c0) add(k); }); }
      g.sfx('boom'); g.shake(3, 0.15);
    }
    const pts = kill.size * 10 * Math.max(1, d.chain);
    g.score += pts;
    let cx = 0, cy = 0;
    for (const i of kill) { const q = d.b[i]; if (!q) continue; q.dying = true; const x = OX + (i % N) * CS + CS / 2, y = OY + Math.floor(i / N) * CS + CS / 2; cx += x; cy += y; g.burst(x, y, 4, q.s === 'star' ? '#ffd23f' : COL[q.c], 50, 0.4); }
    g.float(cx / kill.size, cy / kill.size, '+' + pts, d.chain > 1 ? '#ffd23f' : '#fff');
    note(62 + Math.min(20, d.chain * 3 + Math.floor(kill.size / 3)), 0.09);
    d.pendingMake = make || [];
    d.phase = 'clear'; d.t = 0.18;
    g.goalCheck(g.score);
  }
  function collapse(d) {
    for (let i = 0; i < N * N; i++) if (d.b[i] && d.b[i].dying) d.b[i] = null;
    for (const [at, q] of d.pendingMake) d.b[at] = q;
    d.pendingMake = [];
    for (let x = 0; x < N; x++) {
      let w = N - 1;
      for (let y = N - 1; y >= 0; y--) { const q = d.b[y * N + x]; if (q) { if (w !== y) { d.b[w * N + x] = q; d.b[y * N + x] = null; q.oy = Math.min(q.oy, y - w); } w--; } }
      for (let y = w; y >= 0; y--) { const q = gem(irand(0, GEMS.length - 1)); q.oy = -(w + 1); d.b[y * N + x] = q; }
    }
  }
  function finale(g) {
    const d = g.data;
    const sp = d.b.map((q, i) => (q && q.s ? i : -1)).filter(i => i >= 0);
    if (!d.finale) { d.finale = true; d.msg = { text: sp.length ? S('Финал: заряды взрываются!', 'Finale: the charges go off!', 'Final: yükler patlıyor!') : S('Ходы кончились', 'Out of moves', 'Hamle bitti'), t: 1.5, color: '#ffd23f' }; }
    if (sp.length) { const i = sp[0]; d.chain = Math.max(1, d.chain); const q = d.b[i]; if (q.s === 'star') q.s = 'bomb'; clear(g, new Set([i]), []); return; }
    d.phase = 'over'; d.t = 0.8;
  }
  return cleanup;
}

// ===================================================================== the tower
// Drop the moving block onto the tower; what hangs over falls off. A perfect drop keeps the width, and three perfect
// drops in a row make the block grow back. Every ten floors the tower climbs into a new zone of the mod's blocks (from
// the meteorite crater through the clouds into the stars). Your best height waits up there as a dashed line.
export function stack(view, meta) {
  const W = 300, H = 420, BH = 18, W0 = 120;
  const ZONES = [
    { at: 0, tex: ['meteorite_bricks', 'cracked_meteorite_bricks', 'meteorite_tiles'], sky: ['#3a2a6a', '#1a1238'], name: ['Кратер', 'The crater', 'Krater'] },
    { at: 10, tex: ['luminite_bricks', 'luminite_block'], sky: ['#2a4a7a', '#1a2a50'], name: ['Люминитовые этажи', 'Luminite floors', 'Luminit katları'] },
    { at: 20, tex: ['amber_bricks', 'clouded_amber_bricks', 'amber_block'], sky: ['#5a6aa0', '#2a3a70'], name: ['Облака', 'The clouds', 'Bulutlar'] },
    { at: 30, tex: ['moonstone_bricks', 'moonstone_block', 'moon_rock_bricks'], sky: ['#1a2050', '#101030'], name: ['Лунный ярус', 'The moon tier', 'Ay katı'] },
    { at: 40, tex: ['stardust_bricks', 'stardust_block', 'star_quartz_bricks'], sky: ['#0b0820', '#120a30'], name: ['Звёзды', 'The stars', 'Yıldızlar'] },
    { at: 50, tex: ['star_core_block', 'titanium_block', 'star_quartz_block'], sky: ['#000008', '#0b0820'], name: ['Ядро', 'The core', 'Çekirdek'] },
  ];
  const zone = f => { let z = ZONES[0]; for (const q of ZONES) if (f >= q.at) z = q; return z; };
  const texOf = f => { const z = zone(f); return z.tex[f % z.tex.length]; };
  const rec = keep('stack', { best: 0 });
  const cleanup = game(view, meta, {
    lives: 0, pointer: false, w: W, h: H,
    help: ['Пробел, клик или касание — поставить блок. Что свисает — отпадает. Точно в край — блок не уменьшается, три точных подряд — блок снова растёт. Каждые 10 этажей — новая зона.', 'Space, click or tap: drop the block. What hangs over falls off. A perfect drop keeps the size, three in a row make it grow back. Every 10 floors: a new zone.', 'Boşluk, tık ya da dokunuş: bloğu bırak. Taşan düşer. Tam isabet boyutu korur, üst üste üç tanesi bloğu büyütür. Her 10 katta yeni bölge.'],
    hud: g => [S('Этаж', 'Floor', 'Kat') + ' ' + g.score, (g.data.perfect || 0) > 1 ? S('Точно ×', 'Perfect ×', 'Tam ×') + g.data.perfect : '', S('Рекорд', 'Best', 'Rekor') + ' ' + rec.best],
    start(g) {
      Object.assign(g.data, { tower: [{ x: (W - W0) / 2, w: W0 }], cur: { x: -W0 * 0.25, w: W0, v: 110 }, fall: [], cam: 0, perfect: 0, msg: null, flash: 0, prev: rec.best });
      expose(g, {});
      show(view);
    },
    update(g, dt) {
      const d = g.data, cur = d.cur;
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      d.flash = Math.max(0, d.flash - dt);
      cur.x += cur.v * dt;
      if (cur.x < -cur.w * 0.3) { cur.x = -cur.w * 0.3; cur.v = Math.abs(cur.v); }
      if (cur.x > W - cur.w * 0.7) { cur.x = W - cur.w * 0.7; cur.v = -Math.abs(cur.v); }
      for (const f of d.fall) { f.vy += 700 * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.r += f.vr * dt; }
      d.fall = d.fall.filter(f => f.y < d.cam * -1 + H + 200 && f.y < 2000);
      const camT = Math.max(0, d.tower.length * BH - (H - 170)); d.cam += (camT - d.cam) * Math.min(1, dt * 4);
      if (!g.pressed.jump && !g.pressed.up) return;
      const top = d.tower[d.tower.length - 1], f = d.tower.length;
      const l = Math.max(cur.x, top.x), r = Math.min(cur.x + cur.w, top.x + top.w);
      if (r - l <= 0) { d.fall.push({ x: cur.x, w: cur.w, y: yOf(f), vy: 0, vx: cur.v * 0.3, r: 0, vr: rand(-2, 2), t: texOf(f) }); g.sfx('boom'); g.shake(6, 0.4); end(g); return; }
      const perfect = Math.abs(cur.x - top.x) < (top.w < 40 ? 5 : 4);
      let nx = l, nw = r - l;
      if (perfect) {
        nx = top.x; nw = top.w; d.perfect++; d.flash = 0.25; note(72 + Math.min(14, d.perfect), 0.12);
        g.burst(top.x + top.w / 2, yOf(f) + d.cam, 10, '#ffff55', 70, 0.4);
        if (d.perfect >= 3 && nw < W0) { const grow = Math.min(10, W0 - nw); nx = clamp(nx - grow / 2, 0, W - nw - grow); nw += grow; g.float(nx + nw / 2, yOf(f) + d.cam - 10, S('Рост +', 'Grow +', 'Büyü +') + grow, '#aaec54'); g.sfx('power'); }
        if (d.perfect >= 10) found('x_stack', 'st3');
      } else {
        d.perfect = 0; g.sfx('hit');
        const cutX = cur.x < top.x ? cur.x : r, cutW = cur.w - nw;
        d.fall.push({ x: cutX, w: cutW, y: yOf(f), vy: 0, vx: (cur.x < top.x ? -40 : 40), r: 0, vr: (cur.x < top.x ? -3 : 3), t: texOf(f) });
      }
      d.tower.push({ x: nx, w: nw });
      g.score = d.tower.length - 1;
      if (g.score % 10 === 0) { const z = zone(g.score); d.msg = { text: S(...z.name) + '!', t: 1.8 }; g.sfx('win'); g.burst(W / 2, yOf(f) + d.cam, 30, '#ffd23f', 120); }
      if (g.score === rec.best + 1 && rec.best > 0) { g.float(W / 2, yOf(f) + d.cam - 20, S('Выше рекорда!', 'Above the record!', 'Rekorun üstünde!'), '#aaec54'); }
      g.goalCheck(g.score);
      const sp = Math.min(330, 110 + g.score * 5), fromLeft = g.score < 15 ? cur.v > 0 : Math.random() < 0.5;
      d.cur = { x: fromLeft ? -nw * 0.3 : W - nw * 0.7, w: nw, v: fromLeft ? sp : -sp };
    },
    draw(g, c) {
      const d = g.data, f = g.score || 0, z = zone(f);
      const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, z.sky[1]); gr.addColorStop(1, z.sky[0]); c.fillStyle = gr; c.fillRect(0, 0, W, H);
      stars(c, W, H, g.t, 20 + Math.min(60, f * 2));
      if (f >= 15 && f < 34) for (let i = 0; i < 4; i++) { const x = ((i * 97 + g.t * (8 + i * 3)) % (W + 80)) - 60, y = 60 + i * 80 + ((d.cam || 0) * 0.3) % 80; c.fillStyle = 'rgba(255,255,255,.12)'; for (const [ox, oy, r] of [[0, 4, 12], [12, 0, 15], [26, 5, 11]]) { c.beginPath(); c.arc(x + ox, y + oy, r, 0, 7); c.fill(); } }
      c.save(); c.translate(0, Math.round(d.cam || 0));
      // the ground: the crater's rim
      for (let x = 0; x < W; x += 16) { tex(c, 'meteorite_stone', x, H - 30 + BH, 16); tex(c, 'meteorite_stone', x, H - 30 + BH + 16, 16); }
      // the best height so far
      if (d.prev > 0) { const y = yOf(d.prev + 1) + BH; c.fillStyle = '#ffd23f'; for (let x = 0; x < W; x += 10) c.fillRect(x, y, 5, 2); img(c, icon('starfall_signal'), W - 22, y - 20, 18); text(c, S('рекорд ', 'best ', 'rekor ') + d.prev, W - 26, y - 6, { size: 7, align: 'right', color: '#ffd23f' }); }
      (d.tower || []).forEach((b, i) => row(c, b.x, b.w, yOf(i), texOf(i)));
      if (d.flash > 0 && d.tower) { const b = d.tower[d.tower.length - 1]; c.fillStyle = `rgba(255,255,140,${d.flash * 2})`; c.fillRect(b.x - 2, yOf(d.tower.length - 1) - 2, b.w + 4, BH + 4); }
      if (d.cur && g.state === 'play') row(c, d.cur.x, d.cur.w, yOf(d.tower.length), texOf(d.tower.length));
      for (const q of d.fall || []) { c.save(); c.translate(q.x + q.w / 2, q.y + BH / 2); c.rotate(q.r); row(c, -q.w / 2, q.w, -BH / 2, q.t); c.restore(); }
      c.restore();
      if (d.msg) text(c, d.msg.text, W / 2, 90, { size: 12, align: 'center', color: '#ffd23f' });
    },
  });
  fit(view, W, H);
  function yOf(i) { return H - 30 - i * BH; }
  function row(c, x, w, y, name) {
    for (let k = 0; k < w; k += BH) { const ww = Math.min(BH, w - k); tex(c, name, x + k, y, ww, BH, [0, 0, 16 * ww / BH, 16]); }
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y, w, 1); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x, y + BH - 2, w, 2);
  }
  function end(g) {
    const d = g.data;
    if (g.score > rec.best) { rec.best = g.score; save('stack', rec); }
    g.over();
    void d;
  }
  return cleanup;
}

// ===================================================================== blockfall
// Falling shapes of the mod's blocks. Fair: a bag of all seven shapes in turn, a hold slot, three next pieces, a short
// lock delay, auto-repeat on held keys and wall kicks. The mod's twist: every tenth piece is a mega dynamite that blows
// a 3 x 3 hole where it lands, and from level 3 a row of meteorite rises from below every 30 seconds. Four lines at
// once is a «Titan».
export function blocks(view, meta) {
  // a phone held upright gets a tall well with big cells and the panel at its side
  const P = innerWidth < 600, COLS = 10, ROWS = 19, C = P ? 20 : 15, X0 = P ? 12 : 165, Y0 = P ? 4 : 5, WL = P ? 10 : 15;
  const BW = P ? 66 : 76, BH = P ? 46 : 54, PX = 226;
  const UI = P ? { hold: [PX, 20], holdT: [PX, 15], next: i => [PX, 86 + i * 52], nextT: [PX, 81], dyn: [PX, 246], met: [PX, 270], pts: [PX, 312], combo: [PX, 332], sz: 6 }
    : { hold: [20, 30], holdT: [20, 24], next: i => [352, 30 + i * 62], nextT: [352, 24], dyn: [20, 108], met: [20, 132], pts: [20, 176], combo: [20, 196], sz: 7 };
  const SHAPES = [[[0, 1], [1, 1], [2, 1], [3, 1]], [[1, 0], [2, 0], [1, 1], [2, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [0, 1], [1, 1], [2, 1]], [[2, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]]];
  const SIZE = [4, 4, 3, 3, 3, 3, 3];
  const TEX = ['luminite_block', 'amber_block', 'stardust_block', 'moonstone_block', 'reactor_tiles', 'blood_crystal_block', 'magnetite_bricks'];
  const DYN = 7, ROCK = 8; // the mega dynamite piece, a meteorite garbage cell
  const cleanup = game(view, meta, {
    lives: 0, w: P ? 300 : 480, h: P ? 390 : 300,
    help: ['← → двигать (держи — едет), ↑ или X — повернуть, ↓ быстрее, пробел — уронить, C или Shift — в запас. На телефоне: кнопки, или по полю: тап — повернуть, тяни влево-вправо — двигать, смахни вниз — уронить. Каждая 10-я фигура — мега-динамит (взрыв 3×3); с 3-го уровня снизу поднимаются метеориты.',
      '← → move (hold: it slides), ↑ or X turns, ↓ faster, space drops, C or Shift: hold. On a phone: the buttons, or on the field: tap turns, drag left/right moves, flick down drops. Every 10th piece is a mega dynamite (a 3×3 blast); from level 3 meteorite rows rise from below.',
      '← → hareket, ↑ ya da X döndür, ↓ hızlı, boşluk bırak, C/Shift sakla. Telefonda: düğmeler ya da alanda dokun döndür, sürükle kaydır, aşağı fırlat bırak. Her 10. parça mega dinamit (3×3 patlama); 3. seviyeden göktaşı sıraları yükselir.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['⟳', 'up'], ['▼', 'down'], ['⤓', 'jump'], ['⇄', 'shift']]],
    keys: { KeyC: 'shift', ShiftRight: 'shift', KeyX: 'up' },
    hud: g => P ? ['', '', ''] : [S('Линий', 'Lines', 'Satır') + ' ' + g.score, S('Уровень', 'Level', 'Seviye') + ' ' + (g.data.lv || 1), g.best() != null ? S('Рекорд', 'Best', 'Rekor') + ' ' + g.best() : ''],
    start(g) {
      const d = g.data;
      Object.assign(d, { grid: Array.from({ length: ROWS }, () => Array(COLS).fill(-1)), bag: [], queue: [], hold: null, held: false, n: 0, lv: 1, drop: 0, lock: 0, resets: 0, das: 0, dasDir: 0, clearT: 0, clearRows: [], combo: 0, msg: null, rise: 30, pts: 0, flash: 0, tp: null });
      while (d.queue.length < 3) d.queue.push(nextType(d));
      spawn(g);
      expose(g, { fits: (cells, x, y) => fits(d, cells, x, y), SHAPES });
      slimPad(view); show(view);
    },
    update(g, dt) {
      const d = g.data;
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      d.flash = Math.max(0, d.flash - dt);
      if (d.clearT > 0) { d.clearT -= dt; if (d.clearT <= 0) { removeRows(g); spawn(g); } return; }
      const p = d.p; if (!p) return;
      // meteorite rows from level 3
      if (d.lv >= 3) { d.rise -= dt; if (d.rise <= 0) { d.rise = Math.max(14, 30 - (d.lv - 3) * 2); riseRow(g); if (g.state !== 'play') return; } }
      const move = dx => { if (fits(d, p.cells, p.x + dx, p.y)) { p.x += dx; touched(d); return true; } return false; };
      // touch on the field: tap turns, drag moves, a flick down drops
      if (g.ptr.clicked) d.tp = { x: g.ptr.x, y: g.ptr.y, t: g.t, moved: 0, col: 0 };
      if (d.tp && g.ptr.down) { const steps = Math.trunc((g.ptr.x - d.tp.x) / (C * 1.1)); while (steps > d.tp.col) { if (move(1)) d.tp.moved = 1; d.tp.col++; } while (steps < d.tp.col) { if (move(-1)) d.tp.moved = 1; d.tp.col--; } }
      if (d.tp && g.ptr.released) {
        const dy = g.ptr.y - d.tp.y, dtm = g.t - d.tp.t;
        if (dy > 36 && dtm < 0.4 && Math.abs(g.ptr.x - d.tp.x) < dy) { d.tp = null; hardDrop(g); return; }
        if (!d.tp.moved && Math.hypot(g.ptr.x - d.tp.x, dy) < 10 && dtm < 0.35) rotate(g);
        d.tp = null;
      }
      // keys: auto-repeat while held
      const dir = g.keys.left && !g.keys.right ? -1 : g.keys.right && !g.keys.left ? 1 : 0;
      if (g.pressed.left || g.pressed.right) { move(g.pressed.left ? -1 : 1); d.das = 0.17; d.dasDir = g.pressed.left ? -1 : 1; }
      else if (dir && dir === d.dasDir) { d.das -= dt; while (d.das <= 0) { move(dir); d.das += 0.05; } }
      else d.dasDir = dir;
      if (g.pressed.up) rotate(g);
      if (g.pressed.shift) hold(g);
      if (g.pressed.jump) { hardDrop(g); return; }
      if (d.p !== p) return;
      // gravity, the lock delay
      const speed = g.keys.down ? Math.max(18, fall(d)) : fall(d);
      d.drop += dt * speed;
      while (d.drop >= 1) { d.drop--; if (fits(d, p.cells, p.x, p.y + 1)) { p.y++; d.lock = 0; if (g.keys.down) d.pts++; } else break; }
      if (!fits(d, p.cells, p.x, p.y + 1)) { d.lock += dt; if (d.lock >= 0.45 || d.resets > 12) lock(g); }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#100a22'; c.fillRect(0, 0, g.W, g.H);
      for (let y = 0; y < g.H; y += WL) { tex(c, 'armor_plate', X0 - WL, y, WL); tex(c, 'armor_plate', X0 + COLS * C, y, WL); }
      c.fillStyle = '#0b0718'; c.fillRect(X0, Y0, COLS * C, ROWS * C);
      c.fillStyle = 'rgba(255,255,255,.035)'; for (let x = 1; x < COLS; x++) c.fillRect(X0 + x * C, Y0, 1, ROWS * C); for (let y = 1; y < ROWS; y++) c.fillRect(X0, Y0 + y * C, COLS * C, 1);
      if (!d.grid) return;
      d.grid.forEach((r, y) => r.forEach((v, x) => { if (v >= 0) cellAt(c, v, X0 + x * C, Y0 + y * C); }));
      if (d.clearT > 0) for (const y of d.clearRows) { c.fillStyle = `rgba(255,255,255,${0.3 + d.clearT * 3})`; c.fillRect(X0, Y0 + y * C, COLS * C, C); }
      if (d.p && d.clearT <= 0) {
        let gy = d.p.y; while (fits(d, d.p.cells, d.p.x, gy + 1)) gy++;
        c.globalAlpha = 0.25; for (const [x, y] of d.p.cells) cellAt(c, d.p.t, X0 + (d.p.x + x) * C, Y0 + (gy + y) * C); c.globalAlpha = 1;
        for (const [x, y] of d.p.cells) if (d.p.y + y >= 0) cellAt(c, d.p.t, X0 + (d.p.x + x) * C, Y0 + (d.p.y + y) * C);
      }
      if (d.flash > 0) { c.fillStyle = `rgba(255,160,60,${d.flash})`; c.fillRect(X0, Y0, COLS * C, ROWS * C); }
      // the panels: hold, next, what comes
      text(c, S('Запас', 'Hold', 'Sakla'), ...UI.holdT, { size: UI.sz + 1, color: '#b18cff' });
      box(c, ...UI.hold); if (d.hold != null) mini(c, d.hold, ...UI.hold, d.held ? 0.4 : 1);
      text(c, S('Дальше', 'Next', 'Sonra'), ...UI.nextT, { size: UI.sz + 1, color: '#b18cff' });
      d.queue.forEach((t, i) => { box(c, ...UI.next(i)); mini(c, t, ...UI.next(i), 1); });
      const qi = d.queue.indexOf(DYN), toDyn = d.p && d.p.t === DYN ? 0 : qi >= 0 ? qi + 1 : 10 - (d.n2 % 10) + d.queue.length;
      const [dx0, dy0] = UI.dyn, [mx0, my0] = UI.met;
      img(c, icon('mega_dynamite'), dx0, dy0, 18); text(c, toDyn === 0 ? S('сейчас!', 'now!', 'şimdi!') : S('через ', 'in ', '') + toDyn, dx0 + 22, dy0 + 13, { size: UI.sz, color: toDyn <= 2 ? '#ffd23f' : '#9a8ab8' });
      if (d.lv >= 3) { img(c, icon('meteorite'), mx0, my0, 18); text(c, Math.ceil(d.rise) + ' s', mx0 + 22, my0 + 13, { size: UI.sz, color: d.rise < 5 ? '#ff8a9a' : '#9a8ab8' }); }
      else if (P) { img(c, icon('meteorite'), mx0, my0, 18); text(c, S('с 3 ур.', 'lv 3+', '3. sv'), mx0 + 22, my0 + 13, { size: 6, color: '#6a5a8a' }); }
      else text(c, S('Метеориты с 3 ур.', 'Meteors from lv 3', 'Göktaşı 3. sv'), mx0, my0 + 13, { size: 6, color: '#6a5a8a' });
      text(c, S('Очки', 'Points', 'Puan'), ...UI.pts, { size: UI.sz, color: '#ffd23f' }); text(c, String(d.pts), UI.pts[0] + (P ? 0 : 52), UI.pts[1] + (P ? 12 : 0), { size: UI.sz, color: '#ffd23f' });
      if (d.combo > 1) text(c, S('Комбо ×', 'Combo ×', 'Kombo ×') + d.combo, UI.combo[0], UI.combo[1] + (P ? 10 : 0), { size: UI.sz + 1, color: '#aaec54' });
      if (P) { text(c, S('Линии', 'Lines', 'Satır'), PX, 362, { size: 6, color: '#b18cff' }); text(c, String(g.score), PX + 40, 362, { size: 8 }); text(c, S('Ур.', 'Lv', 'Sv') + ' ' + (d.lv || 1), PX, 380, { size: 7 }); }
      if (d.msg) text(c, d.msg.text, X0 + COLS * C / 2, 120, { size: d.msg.big ? 14 : 9, align: 'center', color: d.msg.color || '#ffd23f' });
    },
  });
  function cellAt(c, v, x, y) {
    if (v === DYN) { tex(c, 'mega_dynamite_side', x, y, C); return; }
    if (v === ROCK) { tex(c, 'meteorite_stone', x, y, C); return; }
    tex(c, TEX[v], x, y, C);
  }
  function box(c, x, y) { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x, y, BW, BH); c.strokeStyle = '#3a2f6a'; c.strokeRect(x + 0.5, y + 0.5, BW - 1, BH - 1); }
  function mini(c, t, x, y, a) {
    const cells = t === DYN ? [[0, 0]] : SHAPES[t], k = 12, mx = Math.max(...cells.map(q => q[0])) + 1, my = Math.max(...cells.map(q => q[1])) - Math.min(...cells.map(q => q[1])) + 1, oy = Math.min(...cells.map(q => q[1]));
    c.globalAlpha = a; for (const [cx, cy] of cells) cellAt2(c, t, x + BW / 2 - mx * k / 2 + cx * k, y + BH / 2 - my * k / 2 + (cy - oy) * k, k); c.globalAlpha = 1;
  }
  function cellAt2(c, v, x, y, k) { tex(c, v === DYN ? 'mega_dynamite_side' : TEX[v], x, y, k); }
  const fall = d => Math.min(20, 1.2 * Math.pow(1.28, d.lv - 1));
  function nextType(d) {
    d.n2 = (d.n2 || 0) + 1;
    if (d.n2 % 10 === 0) return DYN;
    if (!d.bag.length) { d.bag = [0, 1, 2, 3, 4, 5, 6]; for (let i = 6; i > 0; i--) { const j = irand(0, i); [d.bag[i], d.bag[j]] = [d.bag[j], d.bag[i]]; } }
    return d.bag.pop();
  }
  function make(t) { return { t, cells: t === DYN ? [[0, 0]] : SHAPES[t].map(q => [...q]), x: t === DYN ? 4 : 3, y: t === 0 ? -1 : 0, size: t === DYN ? 1 : SIZE[t] }; }
  function spawn(g, t = null) {
    const d = g.data;
    if (t == null) { t = d.queue.shift(); d.queue.push(nextType(d)); d.n++; }
    d.p = make(t); d.lock = 0; d.resets = 0; d.drop = 0;
    if (!fits(d, d.p.cells, d.p.x, d.p.y)) { d.p.y--; if (!fits(d, d.p.cells, d.p.x, d.p.y)) { d.p = null; g.sfx('lose'); g.over(); } }
  }
  function touched(d) { if (!fits(d, d.p.cells, d.p.x, d.p.y + 1)) { d.lock = 0; d.resets++; } }
  function fits(d, cells, px, py) { return cells.every(([x, y]) => { const gx = px + x, gy = py + y; return gx >= 0 && gx < COLS && gy < ROWS && (gy < 0 || d.grid[gy][gx] < 0); }); }
  function rotate(g) {
    const d = g.data, p = d.p; if (!p || p.size === 1 || p.t === 1) return;
    const r = p.cells.map(([x, y]) => [p.size - 1 - y, x]);
    for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]]) if (fits(d, r, p.x + kx, p.y + ky)) { p.cells = r; p.x += kx; p.y += ky; touched(d); g.sfx('tick'); return; }
  }
  function hold(g) {
    const d = g.data; if (!d.p || d.held) return;
    const t = d.p.t; d.held = true;
    if (d.hold == null) { d.hold = t; spawn(g); } else { const h = d.hold; d.hold = t; spawn(g, h); }
    d.held = true; g.sfx('select');
  }
  function hardDrop(g) { const d = g.data, p = d.p; if (!p) return; let n = 0; while (fits(d, p.cells, p.x, p.y + 1)) { p.y++; n++; } d.pts += n * 2; lock(g); }
  function lock(g) {
    const d = g.data, p = d.p; d.p = null; d.held = false;
    for (const [x, y] of p.cells) if (p.y + y >= 0) d.grid[p.y + y][p.x + x] = p.t;
    if (p.t === DYN) {
      const [cx, cy] = [p.x, p.y];
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (x >= 0 && y >= 0 && x < COLS && y < ROWS) d.grid[y][x] = -1;
      g.sfx('boom'); g.shake(7, 0.35); d.flash = 0.5; g.burst(X0 + cx * C + C / 2, Y0 + cy * C + C / 2, 40, '#ff9a3c', 140);
    } else g.sfx('tick');
    const full = []; d.grid.forEach((r, y) => { if (r.every(v => v >= 0)) full.push(y); });
    if (full.length) {
      d.combo++; d.clearRows = full; d.clearT = 0.18;
      const n = full.length; g.score += n; d.pts += [0, 100, 300, 500, 800][n] * d.lv + (d.combo > 1 ? 50 * d.combo * d.lv : 0);
      g.sfx(n >= 4 ? 'win' : 'coin'); g.burst(X0 + COLS * C / 2, Y0 + full[0] * C, 18 * n, '#ffd23f', 120);
      if (n >= 4) { d.msg = { text: S('ТИТАН!', 'TITAN!', 'TİTAN!'), t: 1.4, big: true }; g.shake(5, 0.3); }
      else if (d.combo > 1) d.msg = { text: S('Комбо ×', 'Combo ×', 'Kombo ×') + d.combo, t: 0.9, color: '#aaec54' };
      g.goalCheck(g.score);
      return;
    }
    d.combo = 0;
    spawn(g);
  }
  function removeRows(g) {
    const d = g.data;
    d.grid = d.grid.filter((r, y) => !d.clearRows.includes(y));
    while (d.grid.length < ROWS) d.grid.unshift(Array(COLS).fill(-1));
    d.clearRows = [];
    const lv = 1 + Math.floor(g.score / 5);
    if (lv > d.lv) { d.lv = lv; d.msg = { text: S('Уровень ', 'Level ', 'Seviye ') + lv + (lv === 3 ? S(' — метеориты!', ': meteors!', ': göktaşları!') : ''), t: 1.6 }; g.sfx('power'); if (lv === 3) d.rise = 30; }
  }
  function riseRow(g) {
    const d = g.data, gap = irand(0, COLS - 1);
    if (d.grid[0].some(v => v >= 0)) { g.over(); return; }
    d.grid.shift(); d.grid.push(Array.from({ length: COLS }, (_, x) => (x === gap ? -1 : ROCK)));
    if (d.p && !fits(d, d.p.cells, d.p.x, d.p.y)) d.p.y--;
    g.sfx('hit'); g.shake(3, 0.2);
  }
  return cleanup;
}

// ===================================================================== minesweeper
// Mega dynamite in the bunker. Every field is solvable without guessing: after the first click the mines are laid
// and a solver (single cells, pairs of cells, the mine count) must be able to open the whole field, else they are laid
// again. Two armour hearts for the whole run, a metal detector per level (it checks one cell safely), a chord click on
// a number, and the field grows each level.
export function mines(view, meta) {
  // a phone held upright gets a tall field (the same field turned on its side: bigger cells under the finger)
  const P = innerWidth < 600, W = P ? 300 : 480, H = P ? 400 : 300;
  let G = null;
  const size = lvl => { const a = Math.min(16, 7 + lvl * 2), b = Math.min(10, 5 + lvl); return { n: P ? b : a, m: P ? a : b, k: Math.round(a * b * Math.min(0.18, 0.115 + lvl * 0.012)) }; };
  const cleanup = game(view, meta, {
    lives: 3, w: W, h: H,
    help: ['Клик — открыть, правый клик (или долгое касание, или режим ⚑) — флажок. Клик по цифре, вокруг которой стоят все флажки, открывает остальных соседей. ◎ (или D) — металлоискатель: следующая клетка проверяется без риска. Поле всегда решается без угадывания. Броня — 3 сердца на всю игру.',
      'Click opens, right-click (or a long touch, or the ⚑ mode) flags. Clicking a number whose flags are all placed opens the other neighbours. ◎ (or D): the metal detector, the next cell is checked safely. Every field can be solved without guessing. Armour: 3 hearts for the whole run.',
      'Tık aç, sağ tık (ya da uzun dokunuş, ya da ⚑ modu) bayrak. Bayrakları tamam bir sayıya tık, diğer komşuları açar. ◎ (ya da D): metal dedektörü, sonraki kare risksiz bakılır. Her alan tahminsiz çözülür. Zırh: tüm oyun için 3 can.'],
    pad: [[['⚑', 'f']], [['◎', 'e']]],
    keys: { KeyD: 'e' },
    hud: g => [S('Уровень', 'Level', 'Seviye') + ' ' + (g.data.lvl || 1), '⚑ ' + ((g.data.mines || 0) - (g.data.flags || 0)) + (g.data.det ? '   ◎ ' + g.data.det : ''), '♥'.repeat(Math.max(0, g.lives))],
    score: g => (g.data.lvl || 1) - 1,
    start(g) { G = g; Object.assign(g.data, { lvl: 0, det: 0, mode: false, armed: false, msg: null, rightDown: false }); level(g); expose(g, { gen: (lvl, first) => genField(size(lvl), first), solve: (f, first) => solve(f, first).ok }); show(view); },
    update(g, dt) {
      const d = g.data;
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      if (d.next > 0) { d.next -= dt; if (d.next <= 0) level(g); return; }
      d.time += dt;
      if (g.pressed.f) { d.mode = !d.mode; g.sfx('tick'); }
      if (g.pressed.e && d.det > 0) { d.armed = !d.armed; g.sfx('select'); }
      if (g.ptr.clicked) { d.downAt = g.t; d.downXY = [g.ptr.x, g.ptr.y]; d.held = false; }
      if (g.ptr.down && !d.held && d.downXY && !d.rightDown && g.t - d.downAt > 0.42 && Math.hypot(g.ptr.x - d.downXY[0], g.ptr.y - d.downXY[1]) < 8) { d.held = true; act(g, d.downXY, true); }
      if (g.ptr.released && !d.held && d.downXY) act(g, d.downXY, d.rightDown || d.mode);
      if (g.ptr.released) { d.downXY = null; d.rightDown = false; }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#120c24'; c.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 16) { tex(c, 'hazard_block', x, H - 8, 16, 8, [0, 0, 16, 8]); }
      if (!d.n) return;
      const cs = d.cs;
      for (let i = 0; i < d.n * d.m; i++) {
        const x = d.ox + (i % d.n) * cs, y = d.oy + Math.floor(i / d.n) * cs, q = d.cells[i];
        if (!q.open) {
          tex(c, 'armor_plate', x, y, cs);
          if (q.flag) img(c, icon('emergency_button'), x + 3, y + 3, cs - 6);
          if (d.armed && !q.flag) { c.fillStyle = 'rgba(69,196,255,.12)'; c.fillRect(x, y, cs, cs); }
        } else {
          tex(c, 'meteorite_tiles', x, y, cs); c.fillStyle = 'rgba(14,10,28,.72)'; c.fillRect(x, y, cs, cs);
          if (q.mine) { if (q.blown) { c.fillStyle = 'rgba(255,60,40,.55)'; c.fillRect(x, y, cs, cs); } img(c, icon('mega_dynamite'), x + 2, y + 2, cs - 4); }
          else if (q.n) text(c, String(q.n), x + cs / 2 + 1, y + cs / 2 + Math.round(cs / 6), { align: 'center', size: cs >= 24 ? 10 : 8, color: ['', '#45c4ff', '#62d64a', '#ff5470', '#b18cff', '#ffd23f', '#9ad8ff', '#fff', '#aaa'][q.n] });
        }
      }
      c.strokeStyle = '#4a3f7a'; c.strokeRect(d.ox - 1.5, d.oy - 1.5, d.n * cs + 3, d.m * cs + 3);
      // the tools: flag mode, the detector
      const ty = 10;
      text(c, (d.mode ? '⚑ ' + S('флажки', 'flags', 'bayrak') : ''), 8, H - 14, { size: 7, color: '#ffd23f' });
      if (d.det > 0 || d.armed) { img(c, icon('metal_detector'), W - 30, H - 34, 22); if (d.armed) text(c, S('проверь клетку', 'check a cell', 'bir kare seç'), W - 34, H - 18, { size: 7, align: 'right', color: '#45c4ff' }); }
      void ty;
      if (d.msg) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, H / 2 - 16, W, 28); text(c, d.msg.text, W / 2, H / 2 + 3, { size: 10, align: 'center', color: d.msg.color || '#ffd23f' }); }
    },
  });
  // a right click flags (and the browser's menu never shows over the game)
  const box = view.querySelector('.gbox');
  if (box) box.addEventListener('contextmenu', e => e.preventDefault());
  const cv = view.querySelector('.gbox canvas');
  if (cv) cv.addEventListener('pointerdown', e => { if (G) G.data.rightDown = e.button === 2; });
  function level(g) {
    const d = g.data; d.lvl++;
    const { n, m, k } = size(d.lvl);
    Object.assign(d, { n, m, mines: k, cs: Math.floor(Math.min((W - 20) / n, (H - 50) / m)), cells: Array.from({ length: n * m }, () => ({ mine: false, open: false, flag: false, n: 0 })), first: true, flags: 0, time: 0, next: 0, armed: false });
    d.ox = Math.floor((W - d.cs * n) / 2); d.oy = 34 + Math.floor((H - 46 - d.cs * m) / 2);
    d.det += 1;
    if (d.lvl > 1) { d.msg = { text: S('Уровень ', 'Level ', 'Seviye ') + d.lvl + ': ' + n + '×' + m + ', ' + k + ' ' + S('динамита', 'dynamite', 'dinamit'), t: 1.6 }; }
  }
  const nbOf = (n, m, i) => { const x = i % n, y = Math.floor(i / n), out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < m) out.push((y + dy) * n + x + dx); return out; };
  /** Lays k mines so that the field can be solved from the first cell without guessing. */
  function genField({ n, m, k }, first) {
    const safe = new Set([first, ...nbOf(n, m, first)]);
    for (let tries = 0; tries < 400; tries++) {
      const kk = tries < 300 ? k : k - 1 - Math.floor((tries - 300) / 25);
      const mine = new Array(n * m).fill(false); let put = 0;
      while (put < kk) { const j = irand(0, n * m - 1); if (!safe.has(j) && !mine[j]) { mine[j] = true; put++; } }
      const f = { n, m, k: kk, mine };
      if (solve(f, first).ok) return f;
    }
    return { n, m, k: 0, mine: new Array(n * m).fill(false) };
  }
  /** The logic a player can use: a number's own cells, pairs of numbers (one's cells inside the other's), the count. */
  function solve(f, first) {
    const { n, m, mine } = f, N = n * m, st = new Array(N).fill(0); // 0 unknown, 1 open, 2 known mine
    const num = i => nbOf(n, m, i).filter(j => mine[j]).length;
    const open = i => { const q = [i]; while (q.length) { const j = q.pop(); if (st[j]) continue; if (mine[j]) return false; st[j] = 1; if (!num(j)) q.push(...nbOf(n, m, j).filter(t => !st[t])); } return true; };
    open(first);
    for (let guard = 0; guard < 500; guard++) {
      let prog = false;
      const cons = [];
      for (let i = 0; i < N; i++) {
        if (st[i] !== 1) continue;
        const nb = nbOf(n, m, i), U = nb.filter(j => !st[j]), F = nb.filter(j => st[j] === 2).length, r = num(i) - F;
        if (!U.length) continue;
        if (r === 0) { U.forEach(j => open(j)); prog = true; } else if (r === U.length) { U.forEach(j => (st[j] = 2)); prog = true; } else cons.push({ U, r });
      }
      if (!prog) for (let a = 0; a < cons.length && !prog; a++) for (let b = 0; b < cons.length && !prog; b++) {
        if (a === b) continue;
        const A = cons[a], B = cons[b];
        if (A.U.length >= B.U.length || !A.U.every(j => B.U.includes(j))) continue;
        const rest = B.U.filter(j => !A.U.includes(j)), rr = B.r - A.r;
        if (rr === 0) { rest.forEach(j => open(j)); prog = true; } else if (rr === rest.length) { rest.forEach(j => (st[j] = 2)); prog = true; }
      }
      if (!prog) {
        const unk = []; for (let i = 0; i < N; i++) if (!st[i]) unk.push(i);
        const left = f.k - st.filter(v => v === 2).length;
        if (unk.length && left === 0) { unk.forEach(j => open(j)); prog = true; } else if (unk.length && left === unk.length) { unk.forEach(j => (st[j] = 2)); prog = true; }
      }
      if (!prog) break;
    }
    let ok = true; for (let i = 0; i < N; i++) if (!mine[i] && st[i] !== 1) { ok = false; break; }
    return { ok };
  }
  function act(g, [px, py], flag) {
    const d = g.data, x = Math.floor((px - d.ox) / d.cs), y = Math.floor((py - d.oy) / d.cs);
    if (x < 0 || y < 0 || x >= d.n || y >= d.m || d.next > 0) return;
    const i = y * d.n + x, q = d.cells[i];
    if (d.armed) {
      d.armed = false;
      if (q.open) return;
      if (d.first) { flag = false; }
      else if ((d.det--, false)) { /* the charge is used */ }
      else if (q.mine) { if (!q.flag) { q.flag = true; d.flags++; } g.sfx('power'); g.float(px, py - 8, S('Динамит!', 'Dynamite!', 'Dinamit!'), '#ff8a9a'); return; }
      else { g.float(px, py - 8, S('Чисто', 'Safe', 'Temiz'), '#aaec54'); if (q.flag) { q.flag = false; d.flags--; } flag = false; }
    }
    if (flag) { if (!q.open) { q.flag = !q.flag; d.flags += q.flag ? 1 : -1; g.sfx('tick'); } return; }
    if (q.flag) return;
    if (q.open) {
      // chord: all its dynamite is flagged, open the rest
      if (!q.n) return;
      const nb = nbOf(d.n, d.m, i);
      if (nb.filter(j => d.cells[j].flag || (d.cells[j].open && d.cells[j].mine)).length !== q.n) return;
      for (const j of nb) if (!d.cells[j].flag && !d.cells[j].open) { if (!openCell(g, j)) return; }
      g.sfx('select'); checkWin(g); return;
    }
    if (d.first) {
      d.first = false;
      const f = genField({ n: d.n, m: d.m, k: d.mines }, i);
      d.mines = f.k;
      d.cells.forEach((c, j) => { c.mine = f.mine[j]; });
      d.cells.forEach((c, j) => { c.n = nbOf(d.n, d.m, j).filter(t => d.cells[t].mine).length; });
    }
    if (!openCell(g, i)) return;
    g.sfx('select');
    checkWin(g);
  }
  function openCell(g, i) {
    const d = g.data, q = d.cells[i];
    if (q.mine) {
      q.open = true; q.blown = true; g.lives--;
      const x = d.ox + (i % d.n) * d.cs + d.cs / 2, y = d.oy + Math.floor(i / d.n) * d.cs + d.cs / 2;
      g.sfx('boom'); g.shake(8, 0.5); g.burst(x, y, 50, '#ff9a3c', 160);
      if (g.lives <= 0) { d.cells.forEach(c => { if (c.mine) c.open = true; }); g.over(); return false; }
      d.msg = { text: S('Бум! Броня держит: ♥ ', 'Boom! The armour holds: ♥ ', 'Bum! Zırh dayanıyor: ♥ ') + g.lives, t: 1.4, color: '#ff8a9a' };
      d.flags++; // the blown one counts as found
      return false;
    }
    const st = [i];
    while (st.length) { const j = st.pop(), c = d.cells[j]; if (c.open || c.flag) continue; c.open = true; if (!c.n) st.push(...nbOf(d.n, d.m, j)); }
    return true;
  }
  function checkWin(g) {
    const d = g.data;
    if (!d.cells.every(c => c.open || c.mine)) return;
    d.cells.forEach(c => { if (c.mine && !c.flag && !c.open) c.flag = true; });
    g.sfx('win'); g.goalCheck(d.lvl);
    d.msg = { text: S('Уровень пройден за ', 'Level cleared in ', 'Seviye geçildi: ') + Math.round(d.time) + ' s', t: 1.5, color: '#aaec54' };
    g.burst(W / 2, H / 2, 40, '#aaec54', 140);
    d.next = 1.5;
  }
  return cleanup;
}
// right click flags in the minesweeper (the canvas never shows the browser's menu)
addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.gbox')) e.preventDefault(); });

// ===================================================================== the bunker maze
// Find the bunker chest before your lamp goes out; flares (often in dead ends) give light. The mazes grow, the camera
// follows you, and the cells you have seen stay on your map. From the second maze a stalker of the wastes hunts you:
// it walks the real corridors by the shortest way (a breadth-first search on the grid, never into a wall), you hear its
// steps when it is near; it takes a heart. Every maze has enough light for its own shortest way (checked when made).
// On a phone: tap a cell you have seen and you walk there.
export function maze(view, meta) {
  // a phone held upright gets a tall view with bigger cells (the camera follows you either way)
  const P = innerWidth < 600, CS = P ? 24 : 18, STEP = 0.11;
  const cleanup = game(view, meta, {
    lives: 3, w: P ? 300 : 480, h: P ? 400 : 270,
    help: ['Стрелки/WASD (держи — идёшь), кнопки, или коснись клетки, которую видел, — дойдёшь сам. Найди сундук бункера, пока не погас фонарь; фонарики дают свет. Со второго лабиринта за тобой охотится сталкер — он ходит по коридорам кратчайшим путём. Три сердца на всю игру.',
      'Arrows/WASD (hold to walk), the buttons, or tap a cell you have seen and you walk there. Find the bunker chest before your lamp goes out; flares give light. From the second maze a stalker hunts you along the corridors by the shortest way. Three hearts for the whole run.',
      'Oklar/WASD (basılı tut), düğmeler ya da gördüğün bir kareye dokun: oraya yürürsün. Fener sönmeden sığınak sandığını bul; işaret fişekleri ışık verir. İkinci labirentten itibaren bir avcı seni koridorlarda en kısa yoldan kovalar. Tüm oyun için üç can.'],
    pad: [[['◀', 'left'], ['▼', 'down']], [['▲', 'up'], ['▶', 'right']]],
    hud: g => [S('Лабиринтов', 'Mazes', 'Labirent') + ' ' + g.score, S('Свет', 'Light', 'Işık') + ' ' + Math.max(0, Math.ceil(g.data.light || 0)), '♥'.repeat(Math.max(0, g.lives))],
    start(g) { g.data.n = 0; next(g); expose(g, { bfs: (a, b) => bfs(g.data, a, b), CS, gen: n => { const f = { data: { n: n - 1 } }; next(f); const d = f.data, way = bfs(d, [1, 1], [d.ex, d.ey]); return { w: d.w, h: d.h, way: way ? way.length - 1 : -1, light: d.light, flares: d.flares.length, stalker: !!d.st }; } }); show(view); },
    update(g, dt) {
      const d = g.data;
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      if (d.won > 0) { d.won -= dt; if (d.won <= 0) next(g); return; }
      d.light -= dt; if (d.light <= 0) { d.light = 0; g.sfx('lose'); g.over(); return; }
      d.inv = Math.max(0, d.inv - dt);
      // walking: held keys / pad, or the path to a tapped cell
      d.hold -= dt;
      const kd = g.keys.left ? [-1, 0] : g.keys.right ? [1, 0] : g.keys.up ? [0, -1] : g.keys.down ? [0, 1] : null;
      const pd = g.pressed.left ? [-1, 0] : g.pressed.right ? [1, 0] : g.pressed.up ? [0, -1] : g.pressed.down ? [0, 1] : null;
      if (pd || kd) d.path = null;
      if (g.ptr.clicked) {
        const x = Math.floor((g.ptr.x + d.cx) / CS), y = Math.floor((g.ptr.y + d.cy) / CS);
        if (d.g[y] && d.g[y][x] === 0 && d.seen.has(y * d.w + x)) { const p = bfs(d, [d.px, d.py], [x, y], true); if (p) { d.path = p.slice(1); g.sfx('tick'); } }
      }
      let dir = null;
      if (pd) { dir = pd; d.hold = 0.16; }
      else if (kd && d.hold <= 0) { dir = kd; d.hold = STEP; }
      else if (d.path && d.path.length && d.hold <= 0) { const [x, y] = d.path.shift(); dir = [x - d.px, y - d.py]; d.hold = STEP; }
      if (dir) {
        const nx = d.px + dir[0], ny = d.py + dir[1];
        if (d.g[ny] && d.g[ny][nx] === 0) { d.px = nx; d.py = ny; d.steps++; look(d); }
        else d.path = null;
        const f = d.flares.findIndex(q => q[0] === d.px && q[1] === d.py);
        if (f >= 0) { d.flares.splice(f, 1); d.light += 8; g.sfx('power'); g.float(d.px * CS - d.cx + CS / 2, d.py * CS - d.cy, '+8 ' + S('света', 'light', 'ışık'), '#ffd23f'); }
        if (d.px === d.ex && d.py === d.ey) { g.score++; g.sfx('win'); g.goalCheck(g.score); d.won = 0.9; d.msg = { text: S('Сундук найден!', 'Chest found!', 'Sandık bulundu!'), t: 0.9 }; g.burst(d.px * CS - d.cx + CS / 2, d.py * CS - d.cy + CS / 2, 30, '#ffd23f', 120); return; }
      }
      // the stalker
      const s = d.st;
      if (s) {
        if (s.wait > 0) { s.wait -= dt; if (s.wait <= 0) { d.msg = { text: S('Сталкер вышел на охоту…', 'The stalker is hunting…', 'Avcı avda…'), t: 1.5, color: '#ff8a9a' }; g.sfx('error'); } }
        else {
          s.t += dt * s.spd;
          while (s.t >= 1) {
            s.t -= 1;
            const p = bfs(d, [s.x, s.y], [d.px, d.py]);
            s.dist = p ? p.length - 1 : 99;
            if (p && p.length > 1) { s.fx = s.x; s.fy = s.y; [s.x, s.y] = p[1]; s.face = Math.sign(s.x - s.fx) || s.face; }
          }
          if (s.x === d.px && s.y === d.py && d.inv <= 0) {
            g.lives--; d.inv = 2; g.sfx('hurt'); g.shake(8, 0.4); d.path = null;
            if (g.lives <= 0) { g.over(); return; }
            d.msg = { text: S('Сталкер схватил! ♥ ', 'The stalker got you! ♥ ', 'Avcı yakaladı! ♥ ') + g.lives, t: 1.4, color: '#ff5470' };
            const far = farthest(d, [d.px, d.py]); Object.assign(s, { x: far[0], y: far[1], fx: far[0], fy: far[1], wait: 3, t: 0 });
          }
          s.beat -= dt;
          if (s.dist < 8 && s.beat <= 0) { s.beat = 0.25 + s.dist * 0.08; note(36, 0.07, { vol: 0.12, type: 'triangle' }); }
        }
      }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#000'; c.fillRect(0, 0, g.W, g.H);
      if (!d.g) return;
      // the camera follows the hero (the whole maze when it fits)
      const tx = clamp(d.px * CS + CS / 2 - g.W / 2, Math.min(0, (d.w * CS - g.W) / 2), Math.max((d.w * CS - g.W) / 2, d.w * CS - g.W)), ty = clamp(d.py * CS + CS / 2 - g.H / 2, Math.min(0, (d.h * CS - g.H) / 2), Math.max((d.h * CS - g.H) / 2, d.h * CS - g.H));
      d.cx += (tx - d.cx) * 0.2; d.cy += (ty - d.cy) * 0.2;
      const cx = Math.round(d.cx), cy = Math.round(d.cy), R = 3.2 + Math.min(4, d.light / 6);
      const x0 = Math.max(0, Math.floor(cx / CS)), y0 = Math.max(0, Math.floor(cy / CS)), x1 = Math.min(d.w - 1, Math.ceil((cx + g.W) / CS)), y1 = Math.min(d.h - 1, Math.ceil((cy + g.H) / CS));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dd = Math.hypot(x - d.px, y - d.py), seen = d.seen.has(y * d.w + x), X = x * CS - cx, Y = y * CS - cy;
        if (dd > R + 1 && !seen) continue;
        tex(c, d.g[y][x] ? 'lab_panel' : 'meteorite_tiles', X, Y, CS);
        const a = dd > R + 1 ? 0.82 : clamp((dd - R + 1.5) / 2.5, 0, 0.82);
        if (a > 0) { c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(X, Y, CS, CS); }
      }
      for (const [x, y] of d.flares) if (Math.hypot(x - d.px, y - d.py) <= R || d.seen.has(y * d.w + x)) img(c, icon('cave_flare'), x * CS - cx + 2, y * CS - cy + 2, CS - 4);
      if (Math.hypot(d.ex - d.px, d.ey - d.py) <= R || d.seen.has(d.ey * d.w + d.ex)) img(c, icon('bunker_chest'), d.ex * CS - cx, d.ey * CS - cy, CS);
      if (d.path) { c.fillStyle = 'rgba(170,236,84,.35)'; for (const [x, y] of d.path) c.fillRect(x * CS - cx + CS / 2 - 2, y * CS - cy + CS / 2 - 2, 4, 4); }
      const s = d.st;
      if (s && s.wait <= 0) {
        const k = 1 - Math.min(1, s.t), sx = (s.x + (s.fx - s.x) * k) * CS - cx, sy = (s.y + (s.fy - s.y) * k) * CS - cy;
        const dd = Math.hypot(s.x - d.px, s.y - d.py), vis = dd <= R + 0.5 ? 1 : dd <= R + 3 ? 0.35 : 0;
        if (vis) drawMob(c, 'wastes_stalker', Math.floor(g.t * 8) % 4, sx - 5, sy - 10, CS + 10, s.face < 0, vis);
        if (s.dist < 6) { const a = (6 - s.dist) / 6 * 0.35; const gr = c.createRadialGradient(g.W / 2, g.H / 2, g.H * 0.3, g.W / 2, g.H / 2, g.H * 0.75); gr.addColorStop(0, 'rgba(255,0,40,0)'); gr.addColorStop(1, `rgba(255,0,40,${a})`); c.fillStyle = gr; c.fillRect(0, 0, g.W, g.H); }
      }
      if (!(d.inv > 0 && Math.floor(g.t * 12) % 2)) img(c, playerHead(), d.px * CS - cx + 1, d.py * CS - cy + 1, CS - 2);
      if (d.msg) text(c, d.msg.text, g.W / 2, g.H - 20, { size: 9, align: 'center', color: d.msg.color || '#ffd23f' });
    },
  });
  function look(d) { const r = 3; for (let y = d.py - r; y <= d.py + r; y++) for (let x = d.px - r; x <= d.px + r; x++) if (y >= 0 && x >= 0 && y < d.h && x < d.w && Math.hypot(x - d.px, y - d.py) <= r + 0.3) d.seen.add(y * d.w + x); }
  /** The shortest way on the grid (a list of cells from a to b), or null. onlySeen: through the cells you have seen. */
  function bfs(d, [ax, ay], [bx, by], onlySeen = false) {
    const W = d.w, prev = new Int32Array(W * d.h).fill(-1), q = [ay * W + ax]; prev[ay * W + ax] = ay * W + ax;
    for (let h = 0; h < q.length; h++) {
      const i = q[h]; if (i === by * W + bx) break;
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= d.h || d.g[ny][nx] || prev[j] >= 0) continue; if (onlySeen && !d.seen.has(j)) continue; prev[j] = i; q.push(j); }
    }
    if (prev[by * W + bx] < 0) return null;
    const out = []; for (let i = by * W + bx; ; i = prev[i]) { out.push([i % W, (i / W) | 0]); if (i === ay * W + ax) break; }
    return out.reverse();
  }
  function farthest(d, a) { const W = d.w, dist = new Int32Array(W * d.h).fill(-1), q = [a[1] * W + a[0]]; dist[q[0]] = 0; let last = q[0]; for (let h = 0; h < q.length; h++) { const i = q[h]; last = i; const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= d.h || d.g[ny][nx] || dist[j] >= 0) continue; dist[j] = dist[i] + 1; q.push(j); } } return [last % W, (last / W) | 0]; }
  function next(g) {
    const d = g.data; d.n++;
    const w = Math.min(41, 11 + d.n * 4) | 1, h = Math.min(25, 9 + d.n * 2) | 1;
    const G = Array.from({ length: h }, () => Array(w).fill(1));
    const st = [[1, 1]]; G[1][1] = 0;
    while (st.length) { const [x, y] = st[st.length - 1]; const ns = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && G[ny][nx]); if (!ns.length) { st.pop(); continue; } const [nx, ny, dx, dy] = pick(ns); G[y + dy / 2][x + dx / 2] = 0; G[ny][nx] = 0; st.push([nx, ny]); }
    // a few loops, so the stalker can be dodged
    for (let k = 0; k < Math.floor(w * h / 60); k++) { const x = irand(1, w - 2), y = irand(1, h - 2); if (G[y][x] && ((G[y - 1][x] === 0 && G[y + 1][x] === 0 && G[y][x - 1] && G[y][x + 1]) || (G[y][x - 1] === 0 && G[y][x + 1] === 0 && G[y - 1][x] && G[y + 1][x]))) G[y][x] = 0; }
    Object.assign(d, { g: G, w, h, px: 1, py: 1, ex: w - 2, ey: h - 2, hold: 0, path: null, seen: new Set(), steps: 0, won: 0, inv: 0, msg: null });
    // flares: in dead ends first
    const dead = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (!G[y][x] && !(x === 1 && y === 1) && !(x === w - 2 && y === h - 2) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !G[y + dy][x + dx]).length === 1) dead.push([x, y]);
    const flares = []; for (let i = 0; i < 2 + d.n && dead.length; i++) flares.push(dead.splice(irand(0, dead.length - 1), 1)[0]);
    d.flares = flares;
    // enough light for the shortest way, walked a little slower than you can, plus a margin to look around
    const way = bfs(d, [1, 1], [w - 2, h - 2]).length - 1;
    d.light = Math.max(20 + d.n * 4, Math.ceil(way * STEP * 2.2 + 10)); d.way = way;
    // the stalker comes out of the far end of the maze and walks towards you by the shortest way
    const far = farthest(d, [1, 1]);
    d.st = d.n >= 2 ? { x: far[0], y: far[1], fx: far[0], fy: far[1], t: 0, wait: 3, spd: Math.min(7, 3 + d.n * 0.4), dist: 99, beat: 0, face: 1 } : null;
    d.cx = 0; d.cy = 0; look(d);
    if (d.n > 1) d.msg = { text: S('Лабиринт ', 'Maze ', 'Labirent ') + d.n + ' — ' + w + '×' + h, t: 1.4 };
  }
  return cleanup;
}

// ===================================================================== cables
// Turn the pieces of the mod's cable so the power flows from the charger (left) to the cannon (right). Each field is
// a random tree of cable (so it can always be solved: its own pieces, turned back), then every piece is turned at
// random. A meteorite is falling on the bunker: connect the cannon before it lands and the cannon shoots it down. The
// time is counted from the turns the shortest solution needs, plus a margin. Three hearts for the whole run.
export function cables(view, meta) {
  const W = 480, H = 270;
  const DIR = [[0, -1, 0, 2], [1, 0, 1, 3], [0, 1, 2, 0], [-1, 0, 3, 1]]; // dx, dy, my side, the neighbour's side
  const rot = s => [s[3], s[0], s[1], s[2]];
  const cleanup = game(view, meta, {
    lives: 3, w: W, h: H,
    help: ['Кликай или касайся кусков кабеля, чтобы повернуть. Соедини зарядник (слева) с пушкой (справа), пока не упал метеорит, — пушка его собьёт. Поле растёт, решение есть всегда.', 'Click or tap the cable pieces to turn them. Connect the charger (left) to the cannon (right) before the meteorite lands: the cannon shoots it down. The field grows; there is always a solution.', 'Kablo parçalarına tıkla ya da dokun, döndür. Göktaşı düşmeden şarj cihazını topa bağla: top onu vurur. Alan büyür; çözüm her zaman var.'],
    hud: g => [S('Уровень', 'Level', 'Seviye') + ' ' + ((g.data.lvl || 0) + 1), S('Повороты', 'Turns', 'Dönüş') + ' ' + (g.data.turns || 0) + (g.data.par ? ' / ' + g.data.par : ''), '♥'.repeat(Math.max(0, g.lives))],
    score: g => g.data.lvl || 0,
    start(g) { g.data.lvl = 0; level(g); expose(g, { DIR, gen: lvl => { const f = { data: { lvl } }; level(f); return f.data; } }); show(view); },
    update(g, dt) {
      const d = g.data;
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      if (d.won > 0) { d.won -= dt; d.shot = Math.min(1, d.shot + dt * 4); if (d.won <= 0) { d.lvl++; g.goalCheck(d.lvl); level(g); } return; }
      if (d.lost > 0) { d.lost -= dt; if (d.lost <= 0) { if (g.lives <= 0) g.over(); else level(g); } return; }
      d.left -= dt;
      if (d.left <= 0) {
        g.lives--; d.lost = 1.2; g.sfx('boom'); g.shake(10, 0.6); g.burst(W - 40, 130, 60, '#ff9a3c', 180);
        d.msg = { text: g.lives > 0 ? S('Метеорит упал! Новое поле', 'The meteorite landed! A new field', 'Göktaşı düştü! Yeni alan') : S('Бункер разрушен', 'The bunker is destroyed', 'Sığınak yıkıldı'), t: 1.2, color: '#ff5470' };
        return;
      }
      if (!g.ptr.clicked) return;
      const x = Math.floor((g.ptr.x - d.ox) / d.cs), y = Math.floor((g.ptr.y - d.oy) / d.cs);
      if (x < 0 || y < 0 || x >= d.n || y >= d.m) return;
      const p = d.p[y * d.n + x]; p.s = rot(p.s); p.spin = 1; d.turns++; g.sfx('tick');
      powered(d);
      if (d.on.has(d.goal)) {
        d.won = 1.3; d.shot = 0; g.sfx('shoot'); setTimeout(() => g.sfx('boom'), 220);
        const stars = d.turns <= d.par ? 3 : d.turns <= d.par * 1.5 ? 2 : 1;
        d.stars = stars; g.score = d.lvl + 1;
        d.msg = { text: '★'.repeat(stars) + '☆'.repeat(3 - stars) + '  ' + S('Сбит!', 'Shot down!', 'Vuruldu!'), t: 1.3, color: '#ffd23f' };
      }
    },
    draw(g, c) {
      const d = g.data;
      c.fillStyle = '#120c24'; c.fillRect(0, 0, W, H);
      stars(c, W, 60, g.t, 30);
      if (!d.p) return;
      const cs = d.cs, u = cs / 16, fr = Math.floor(g.t * 8) % 4;
      // the timer: the meteorite's way down to the cannon
      const k = d.won > 0 || d.lost > 0 ? (d.lost > 0 ? 1 : d.k) : 1 - d.left / d.time;
      if (d.won <= 0) d.k = k;
      const mx = W - 60 + 0 * k, my = -20 + k * (d.oy + d.gy * cs - 10 + 20);
      const cx = d.ox + d.n * cs + 6, cy = d.oy + d.gy * cs;
      if (d.lost <= 0 && !(d.won > 0 && d.shot >= 1)) { c.fillStyle = 'rgba(255,140,40,.35)'; for (let i = 1; i < 6; i++) c.fillRect(mx + 9 - i, my - i * 7, 4, 6); img(c, icon('meteorite'), mx - 2, my, 24); }
      c.fillStyle = '#1b1536'; c.fillRect(8, H - 12, W - 16, 5); c.fillStyle = d.left < 5 ? '#ff5470' : '#ffd23f'; c.fillRect(8, H - 12, (W - 16) * Math.max(0, d.left / d.time), 5);
      // the board
      for (let i = 0; i < d.p.length; i++) {
        const x = d.ox + (i % d.n) * cs, y = d.oy + Math.floor(i / d.n) * cs, p = d.p[i], on = d.on.has(i), T = on ? 'cable_on' + fr : 'cable';
        tex(c, 'cable', x, y, cs, cs, [0, 0, 5, 5]);
        c.strokeStyle = 'rgba(0,0,0,.35)'; c.strokeRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
        const sp = p.spin > 0 ? (p.spin -= 1 / 8, p.spin) : 0;
        c.save(); c.translate(x + cs / 2, y + cs / 2); c.rotate(-sp * Math.PI / 2 * 0.6);
        const X = -cs / 2, Y = -cs / 2;
        if (p.s[0]) tex(c, T, X + 6 * u, Y, 4 * u, 6 * u, [6, 0, 4, 6]);
        if (p.s[2]) tex(c, T, X + 6 * u, Y + 10 * u, 4 * u, 6 * u, [6, 10, 4, 6]);
        if (p.s[3]) tex(c, T, X, Y + 6 * u, 6 * u, 4 * u, [0, 6, 6, 4]);
        if (p.s[1]) tex(c, T, X + 10 * u, Y + 6 * u, 6 * u, 4 * u, [10, 6, 6, 4]);
        tex(c, T, X + 6 * u, Y + 6 * u, 4 * u, 4 * u, [6, 6, 4, 4]);
        c.restore();
      }
      // the charger and the cannon
      img(c, icon('charger'), d.ox - cs - 2, d.oy + d.sy * cs, cs);
      tex(c, d.on.size ? 'cable_on' + fr : 'cable', d.ox - 4, d.oy + d.sy * cs + 6 * u, 4, 4 * u, [10, 6, 6, 4]);
      img(c, icon('cannon'), cx, cy - 4, cs + 8);
      if (d.won > 0) { c.strokeStyle = `rgba(170,236,84,${1 - d.shot * 0.5})`; c.lineWidth = 3; c.beginPath(); c.moveTo(cx + cs / 2 + 4, cy); c.lineTo(mx + 10, my + 10); c.stroke(); c.lineWidth = 1; if (d.shot > 0.3) { c.fillStyle = `rgba(255,200,80,${1 - d.shot})`; c.beginPath(); c.arc(mx + 10, my + 10, 30 * d.shot, 0, 7); c.fill(); } }
      if (d.msg) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, H / 2 - 16, W, 26); text(c, d.msg.text, W / 2, H / 2 + 2, { size: 10, align: 'center', color: d.msg.color || '#fff' }); }
    },
  });
  function level(g) {
    const d = g.data, n = Math.min(10, 4 + d.lvl), m = Math.min(6, 3 + Math.floor(d.lvl / 2));
    d.n = n; d.m = m; d.cs = Math.floor(Math.min((W - 130) / n, (H - 56) / m)); d.ox = Math.floor((W - d.cs * n) / 2) - 10; d.oy = 30 + Math.floor((H - 50 - d.cs * m) / 2);
    // a random spanning tree: its cable is right by construction
    // (a bushy tree, made by random edges, for the first fields: short ways; a winding one, made by a walk, later)
    const p = Array.from({ length: n * m }, () => ({ s: [0, 0, 0, 0], spin: 0 })), seen = new Set([0]), st = [0];
    if (d.lvl < 3 || Math.random() < 0.35) {
      const edges = [], addEdges = i => { const x = i % n, y = Math.floor(i / n); for (const [dx, dy, a, b] of DIR) if (x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < m) edges.push([i, (y + dy) * n + x + dx, a, b]); };
      addEdges(0);
      while (edges.length) { const k = irand(0, edges.length - 1), [i, j, a, b] = edges[k]; edges[k] = edges[edges.length - 1]; edges.pop(); if (seen.has(j)) continue; p[i].s[a] = 1; p[j].s[b] = 1; seen.add(j); addEdges(j); }
    } else while (st.length) { const i = st[st.length - 1], x = i % n, y = Math.floor(i / n); const ns = DIR.filter(([dx, dy]) => x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < m && !seen.has((y + dy) * n + x + dx)); if (!ns.length) { st.pop(); continue; } const [dx, dy, a, b] = pick(ns); const j = (y + dy) * n + x + dx; p[i].s[a] = 1; p[j].s[b] = 1; seen.add(j); st.push(j); }
    d.sy = irand(0, m - 1); d.gy = irand(0, m - 1); d.start = d.sy * n; d.goal = d.gy * n + n - 1;
    p[d.start].s[3] = 1; p[d.goal].s[1] = 1;
    // the turns the solution needs: the pieces on the tree's way from the charger to the cannon
    const way = treeWay(p, n, m, d.start, d.goal);
    let need = 0;
    for (const q of p) {
      const orig = q.s.slice(); let k = irand(0, 3); for (let r = 0; r < k; r++) q.s = rot(q.s);
      if (way.has(p.indexOf(q))) { let t = q.s.slice(), r = 0; while (t.join() !== orig.join() && r < 4) { t = rot(t); r++; } need += r; }
    }
    // never a field that is solved already
    for (let k = 0; k < 20; k++) { const pre = { ...d, p }; powered(pre); if (!pre.on.has(d.goal)) break; const q = p[pick([...way])]; q.s = rot(q.s); need += 1; }
    d.p = p; d.turns = 0; d.won = 0; d.lost = 0; d.par = need; d.msg = null;
    d.time = Math.round(10 + need * 1.4 + n * m * 0.35); d.left = d.time;
    powered(d);
  }
  function treeWay(p, n, m, a, b) {
    const prev = new Map([[a, a]]), q = [a];
    while (q.length) { const i = q.shift(), x = i % n, y = Math.floor(i / n); for (const [dx, dy, sa, sb] of DIR) { const nx = x + dx, ny = y + dy, j = ny * n + nx; if (nx < 0 || ny < 0 || nx >= n || ny >= m || prev.has(j)) continue; if (p[i].s[sa] && p[j].s[sb]) { prev.set(j, i); q.push(j); } } }
    const out = new Set(); for (let i = b; ; i = prev.get(i)) { out.add(i); if (i === a) break; }
    return out;
  }
  function powered(d) {
    const on = new Set(), q = [];
    if (d.p[d.start].s[3]) { on.add(d.start); q.push(d.start); }
    while (q.length) { const i = q.pop(), x = i % d.n, y = Math.floor(i / d.n); DIR.forEach(([dx, dy, a, b]) => { const nx = x + dx, ny = y + dy, j = ny * d.n + nx; if (nx < 0 || ny < 0 || nx >= d.n || ny >= d.m || on.has(j)) return; if (d.p[i].s[a] && d.p[j].s[b]) { on.add(j); q.push(j); } }); }
    if (on.has(d.goal) && !d.p[d.goal].s[1]) on.delete(d.goal);
    d.on = on;
  }
  return cleanup;
}

// ===================================================================== the miner
// Dig down for the mod's ores and bring them up: what is in the bag counts only once it is sold on the surface.
// Air runs out faster the deeper you are; loose meteorites wobble and fall when you dig under them; goo and lava
// burn. On the surface the coins buy a bigger air tank, a faster drill, a bigger bag and repairs. The deepest depth
// you ever reached is marked down there with a flag.
export function miner(view, meta) {
  const C = 24, COLS = 20, SPAWN = 10, VIEW = 12;
  // from depth: the stone, the seconds to drill one block
  const LAYERS = [[1, 'infected_dirt', 0.13], [9, 'infected_stone', 0.17], [24, 'meteorite_stone', 0.21], [42, 'purple_slate', 0.25], [64, 'titanium_basalt_side', 0.29], [90, 'void_block', 0.33]];
  const layer = y => { let l = LAYERS[0]; for (const q of LAYERS) if (y >= q[0]) l = q; return l; };
  // the ores: texture (an overlay is drawn on the layer's stone), coins, from depth, the item it gives
  const ORES = [['luminite_ore', 5, 1, 'luminite'], ['meteorite_ore', 8, 5, 'meteorite'], ['amber_deposit', 12, 11, 'amber'], ['moonstone_ore', 18, 18, 'moonstone'],
    ['plate_ore', 25, 27, 'plate_nugget'], ['magnetite_lode', 34, 36, 'magnetite'], ['stardust_ore_overlay', 45, 46, 'stardust'], ['star_ore_overlay', 60, 58, 'star_core'], ['neutronium', 110, 74, 'neutronium']];
  const ORE = Object.fromEntries([...ORES, ['chest', 90, 14, 'bunker_chest']].map(o => [o[0], o]));
  const SHIFT = 150;
  const SHOP = [
    { x: 3, icon: 'gas_mask', name: ['Баллон', 'Air tank', 'Hava tüpü'], cost: l => 30 * 2 ** l, max: 6, buy: d => { d.maxAir += 15; d.air = d.maxAir; } },
    { x: 6, icon: 'plasma_drill', name: ['Бур', 'Drill', 'Matkap'], cost: l => 40 * 2 ** l, max: 5, buy: d => { d.drill++; } },
    { x: 14, icon: 'titan_backpack', name: ['Сумка', 'Bag', 'Çanta'], cost: l => 25 * 2 ** l, max: 6, buy: d => { d.bagMax += 3; } },
    { x: 17, icon: 'repair_kit', name: ['Ремонт', 'Repair', 'Tamir'], cost: () => 40, max: 99, ok: d => d.hp < 3, buy: d => { d.hp++; } },
  ];
  const shopAt = x => SHOP.find(s => s.x === x);
  const rec = keep('miner', { depth: 0 });
  const cleanup = game(view, meta, {
    lives: 0,
    help: ['Стрелки/WASD, кнопки или держи палец/мышь со стороны героя — копать и летать по шахте. Руда считается, только когда её поднимешь наверх. Наверху магазины: встань под вывеской и нажми ▲. Камни над головой падают — отходи! Смена — 2,5 минуты: к концу будь наверху.',
      'Arrows/WASD, the buttons, or hold a finger/the mouse on a side of the hero: dig and fly through the mine. Ore counts only once you bring it up. On the surface: shops, stand under a sign and press ▲. Rocks above your head fall: step aside! A shift is 2.5 minutes: be up when it ends.',
      'Oklar/WASD, düğmeler ya da kahramanın bir yanına basılı tut: kaz ve madende uç. Cevher ancak yukarı çıkarınca sayılır. Yukarıda dükkânlar: tabelanın altında ▲ bas. Başının üstündeki taşlar düşer: kenara çekil! Vardiya 2,5 dakika: sonunda yukarıda ol.'],
    pad: [[['◀', 'left'], ['▶', 'right']], [['▲', 'up'], ['▼', 'down']]],
    hud: g => { const d = g.data, t = Math.max(0, Math.ceil(d.left ?? SHIFT)); return [S('Счёт', 'Score', 'Skor') + ' ' + g.score, '⏱ ' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), '♥'.repeat(Math.max(0, d.hp || 0))]; },
    start(g) {
      const d = g.data;
      Object.assign(d, { rows: [], px: SPAWN, py: 0, air: 30, maxAir: 30, hp: 3, coins: 0, bag: [], bagMax: 6, drill: 0, lv: {}, cam: -3 * C, dig: null, cd: 0, inv: 0, wob: [], falls: [], msg: null, best: rec.depth, prev: rec.depth, newBest: false, face: 1, left: SHIFT, warned: false });
      while (d.rows.length < 40) d.rows.push(genRow(d.rows.length));
      expose(g, { cell: (x, y) => cell(d, x, y), ORE });
      show(view);
    },
    update(g, dt) {
      const d = g.data;
      d.cd -= dt; d.inv -= dt;
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      // the shift: at the end, what is in the bag down there is lost
      d.left -= dt;
      if (d.left <= 20 && !d.warned) { d.warned = true; g.sfx('error'); d.msg = { text: S('20 секунд до конца смены — наверх!', '20 s left in the shift: go up!', 'Vardiyanın bitmesine 20 sn: yukarı!'), t: 2.5, color: '#ffd23f' }; }
      if (d.left <= 0) { d.left = 0; if (d.py > 0 && d.bag.length) d.msg = { text: S('Смена кончилась под землёй: руда в сумке пропала', 'The shift ended underground: the ore in the bag is lost', 'Vardiya yeraltında bitti: çantadaki cevher kayboldu'), t: 3, color: '#ff8a9a' }; g.over(d.py === 0); return; }
      if (d.py > 0) { d.air -= dt * (1 + d.py / 45); if (d.air <= 0) { d.air = 0; lose(g, S('Кончился воздух!', 'Out of air!', 'Hava bitti!')); return; } }
      while (d.rows.length < d.py + 30) d.rows.push(genRow(d.rows.length));
      boulders(g, dt);
      if (g.state !== 'play') return;
      // the direction: keys / pad, or the pointer held on a side of the hero
      let dir = g.keys.left ? [-1, 0] : g.keys.right ? [1, 0] : g.keys.down ? [0, 1] : g.keys.up ? [0, -1] : null;
      if (!dir && g.ptr.down) {
        const dx = g.ptr.x - (d.px * C + C / 2), dy = g.ptr.y - (d.py * C - d.cam + C / 2);
        if (Math.max(Math.abs(dx), Math.abs(dy)) > C * 0.6) dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
      }
      if (d.dig) {
        d.dig.t += dt;
        if (Math.random() < dt * 30) g.parts.push({ x: d.dig.x * C + rand(4, C - 4), y: d.dig.y * C - d.cam + rand(4, C - 4), vx: rand(-60, 60), vy: rand(-80, -10), life: 0.4, max: 0.4, color: d.dig.col, size: 2, g: 300 });
        if (d.dig.t >= d.dig.need) { const { x, y } = d.dig; d.dig = null; dug(g, x, y); move(g, x, y); }
        return;
      }
      if (!dir || d.cd > 0) return;
      if (dir[0]) d.face = dir[0];
      const x = d.px + dir[0], y = d.py + dir[1];
      if (dir[1] < 0 && d.py === 0) { const sh = shopAt(d.px); if (sh) buy(g, sh); d.cd = 0.4; return; }
      if (x < 0 || x >= COLS || y < 0) return;
      if (y === 0) { move(g, x, y); return; }
      const v = d.rows[y][x];
      if (v === 0) { move(g, x, y); return; }
      if (v === 'air') { d.rows[y][x] = 0; d.air = Math.min(d.maxAir, d.air + 12); g.sfx('pickup'); g.float(x * C + C / 2, y * C - d.cam, '+12 ' + S('воздуха', 'air', 'hava'), '#9ad8ff'); move(g, x, y); return; }
      if (v === 'goo' || v === 'lava') { hurt(g, v === 'goo' ? S('Жижа жжётся!', 'The goo burns!', 'Balçık yakıyor!') : S('Лава!', 'Lava!', 'Lav!')); d.cd = 0.5; return; }
      const base = layer(y)[2] * 0.78 ** d.drill;
      d.dig = { x, y, t: 0, need: v === 'boulder' ? base * 3 : ORE[v] ? base * 1.25 : base, col: v === 'boulder' ? '#8a7a9a' : ORE[v] ? '#ffd23f' : '#9a8a7a' };
      if (ORE[v] || v === 'boulder') g.sfx('hit'); else note(38 + irand(0, 4), 0.05, { vol: 0.07 });
    },
    draw(g, c) {
      const d = g.data;
      if (!d.rows) { idle(g, c); return; }
      const camT = Math.max(-3 * C, (d.py - 4) * C);
      d.cam += (camT - d.cam) * 0.2;
      const cam = Math.round(d.cam);
      // the sky over the surface
      if (cam < C) { const gr = c.createLinearGradient(0, -cam - 3 * C, 0, -cam + C); gr.addColorStop(0, '#0b0820'); gr.addColorStop(1, '#3a2a6a'); c.fillStyle = gr; c.fillRect(0, 0, g.W, C - cam); stars(c, g.W, Math.max(0, C - cam), g.t, 30); }
      const y0 = Math.floor(cam / C), lit = 3.2 + d.drill * 0.3;
      for (let y = Math.max(1, y0); y <= y0 + VIEW && y < d.rows.length; y++) {
        const L1 = layer(y)[1];
        for (let x = 0; x < COLS; x++) {
          const v = d.rows[y][x], X = x * C, Y = y * C - cam;
          if (v === 0 || v === 'air' || v === 'boulder') { tex(c, L1, X, Y, C); c.fillStyle = 'rgba(8,4,20,.72)'; c.fillRect(X, Y, C, C); }
          else if (v === 'goo') tex(c, 'goo' + (Math.floor(g.t * 6 + x) % 4), X, Y, C);
          else if (v === 'lava') { tex(c, 'molten_rock', X, Y, C); c.fillStyle = `rgba(255,120,0,${0.15 + 0.1 * Math.sin(g.t * 5 + x)})`; c.fillRect(X, Y, C, C); }
          else if (v === 'chest') { tex(c, L1, X, Y, C); c.fillStyle = 'rgba(8,4,20,.6)'; c.fillRect(X, Y, C, C); tex(c, 'bunker_chest_side', X + 2, Y + 3, C - 4, C - 4); }
          else if (ORE[v] && v.endsWith('_overlay')) { tex(c, L1, X, Y, C); tex(c, v, X, Y, C); }
          else if (ORE[v]) tex(c, v, X, Y, C);
          else tex(c, L1, X, Y, C);
          if (v === 'air') { const b = Math.sin(g.t * 3 + x * 2) * 2; c.fillStyle = '#9ad8ff'; c.fillRect(X + 8, Y + 9 + b, 8, 8); c.fillRect(X + 6, Y + 11 + b, 12, 4); c.fillStyle = '#fff'; c.fillRect(X + 9, Y + 10 + b, 3, 3); }
          if (v === 'boulder') { const w = d.wob.find(o => o.x === x && o.y === y); img(c, icon('meteorite'), X + 1 + (w ? Math.sin(g.t * 60) * 2 : 0), Y + 1, C - 2); if (w) { c.strokeStyle = '#ff5470'; c.strokeRect(X + 0.5, Y + 0.5, C - 1, C - 1); } }
          // the lamp: the farther from the hero, the darker
          if (y > 2) { const dd = Math.hypot(x - d.px, y - d.py); const a = clamp((dd - lit) / 3.5, 0, 0.9); if (a > 0) { c.fillStyle = `rgba(4,2,12,${a})`; c.fillRect(X, Y, C, C); } }
        }
      }
      for (const f of d.falls) img(c, icon('meteorite'), f.x * C + 1, f.fy * C - cam + 1, C - 2);
      // the record depth
      if (d.prev > 2) { const Y = (d.prev + 1) * C - cam; if (Y > 0 && Y < g.H) { c.fillStyle = '#ffd23f'; for (let x = 0; x < g.W; x += 12) c.fillRect(x, Y, 6, 2); img(c, icon('starfall_signal'), 2, Y - 18, 16); text(c, S('рекорд', 'record', 'rekor') + ' ' + d.prev, 20, Y - 6, { size: 8, color: '#ffd23f' }); } }
      // the surface: ground line, the shops, the sell point
      if (cam < C) {
        const Y = -cam;
        c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(0, Y + C - 2, g.W, 2);
        for (const s of SHOP) {
          const lv = d.lv[s.x] || 0, maxed = lv >= s.max, cost = s.cost(lv), can = !maxed && d.coins >= cost && (!s.ok || s.ok(d));
          tex(c, 'armor_plate', s.x * C, Y - C, C); img(c, icon(s.icon), s.x * C + 2, Y - C + 2, C - 4);
          text(c, maxed ? 'MAX' : cost + '$', s.x * C + C / 2, Y - C - 4, { size: 8, align: 'center', color: can ? '#aaec54' : '#ff8a9a' });
          if (d.py === 0 && d.px === s.x) { text(c, '▲ ' + S(...s.name), s.x * C + C / 2, Y - C - 16, { size: 8, align: 'center', color: '#fff' }); }
        }
        img(c, icon('bunker_chest'), SPAWN * C + 2 - 2 * C, Y + 2, C - 4);
        text(c, S('Монеты', 'Coins', 'Para') + ' ' + d.coins, g.W / 2, Y - 34, { size: 8, align: 'center', color: '#ffd23f' });
      }
      // the hero, the drill
      const hx = d.px * C, hy = d.py * C - cam;
      if (!(d.inv > 0 && Math.floor(g.t * 12) % 2)) {
        img(c, icon('turbine_pack'), hx + (d.face > 0 ? -6 : 10), hy + 6, 20);
        img(c, playerHead(), hx + 3, hy + 2, C - 6);
        const dg = d.dig; if (dg) { const ax = (dg.x - d.px), ay = (dg.y - d.py); c.save(); c.translate(hx + C / 2 + ax * 12, hy + C / 2 + ay * 12); c.rotate(Math.atan2(ay, ax) + Math.PI / 4 + Math.sin(g.t * 50) * 0.15); img(c, icon('plasma_drill'), -9, -9, 18); c.restore(); }
      }
      // air bar, bag
      const aw = 104, ak = clamp(d.air / d.maxAir, 0, 1), by = g.H - 18;
      c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(0, by - 4, g.W, 22);
      img(c, icon('gas_mask'), 4, by - 2, 16);
      c.fillStyle = '#1b1536'; c.fillRect(24, by + 2, aw, 8); c.fillStyle = ak < 0.25 && Math.floor(g.t * 4) % 2 ? '#ff5470' : '#45c4ff'; c.fillRect(24, by + 2, aw * ak, 8);
      text(c, Math.ceil(d.air) + 's', 30 + aw, by + 10, { size: 8, color: '#9ad8ff' });
      text(c, '↓' + d.py, 168, by + 10, { size: 8, color: d.py > d.prev && d.prev > 2 ? '#aaec54' : '#fff' });
      const sl = Math.min(15, Math.floor((g.W - 236) / d.bagMax)), bx = g.W - 4 - d.bagMax * sl;
      img(c, icon('titan_backpack'), bx - 17, by - 2, 16);
      for (let i = 0; i < d.bagMax; i++) { const X = bx + i * sl, has = d.bag[i]; c.fillStyle = has ? 'rgba(255,210,63,.3)' : '#1b1536'; c.fillRect(X, by - 1, sl - 1, 14); if (has) img(c, icon(ORE[has[0]][3]), X + (sl - 1 - Math.min(12, sl - 1)) / 2, by + 1, Math.min(12, sl - 1)); }
      if (d.bag.length) text(c, d.bag.reduce((a, b) => a + b[1], 0) + '$', g.W - 4, by - 8, { size: 8, align: 'right', color: '#ffd23f' });
      if (d.msg) text(c, d.msg.text, g.W / 2, 64, { size: 10, align: 'center', color: d.msg.color });
    },
  });
  function idle(g, c) {
    for (let y = 0; y < 12; y++) for (let x = 0; x < COLS; x++) tex(c, y < 4 ? 'infected_dirt' : y < 8 ? 'infected_stone' : 'meteorite_stone', x * C, 60 + y * C, C);
    stars(c, g.W, 60, g.t, 30);
  }
  function genRow(y) {
    const r = new Array(COLS);
    if (y === 0) { r.fill(0); return r; }
    r.fill('S');
    if (y < 2) return r;
    const deep = Math.min(1, y / 100), cand = ORES.filter(o => o[2] <= y);
    for (let x = 0; x < COLS; x++) {
      const q = Math.random();
      if (q < 0.1 + deep * 0.05) { let w = 0; const ws = cand.map((o, i) => (w += (i + 1) ** 1.6)); const k = Math.random() * w; r[x] = cand[ws.findIndex(v => v >= k)][0]; }
      else if (q < 0.13 + deep * 0.05) r[x] = 'air';
      else if (y > 3 && q < 0.16 + deep * 0.08) r[x] = 'boulder';
    }
    // goo (and, deeper, lava) pockets
    if (y > 5 && Math.random() < 0.3 + deep * 0.4) { const x0 = irand(0, COLS - 3), n = irand(2, 4), k = y > 50 && Math.random() < 0.5 ? 'lava' : 'goo'; for (let x = x0; x < Math.min(COLS, x0 + n); x++) r[x] = k; }
    if (y > 14 && Math.random() < 0.05 + deep * 0.05) r[irand(0, COLS - 1)] = 'chest';
    if (y < 4) r[SPAWN] = 'S';
    return r;
  }
  function cell(d, x, y) { return y < 0 || x < 0 || x >= COLS ? null : (d.rows[y] ? d.rows[y][x] : 'S'); }
  function move(g, x, y) {
    const d = g.data;
    d.px = x; d.py = y; d.cd = 0.085;
    if (y === 0 && d.bag.length) {
      const sum = d.bag.reduce((a, b) => a + b[1], 0);
      d.coins += sum; g.score += sum; d.bag = []; g.sfx('coin'); g.float(x * C + C / 2, -d.cam - 8, '+' + sum + '$', '#ffd23f'); g.goalCheck(g.score);
      d.msg = { text: S('Продано: ', 'Sold: ', 'Satıldı: ') + sum + '$', t: 1.6, color: '#ffd23f' };
    }
    if (y === 0) d.air = d.maxAir;
    if (y > d.best && d.best > 0 && !d.newBest) { d.newBest = true; g.sfx('power'); d.msg = { text: S('Новый рекорд глубины!', 'New depth record!', 'Yeni derinlik rekoru!'), t: 1.6, color: '#aaec54' }; }
    if (y > d.best) { d.best = y; rec.depth = Math.max(rec.depth, y); save('miner', rec); }
    // a loose rock over the new hole?
    wake(g, x, y - 1);
  }
  function dug(g, x, y) {
    const d = g.data, v = d.rows[y][x];
    d.rows[y][x] = 0;
    if (ORE[v]) {
      const k = Math.round(ORE[v][1] * (1 + y / 60));
      if (d.bag.length < d.bagMax) { d.bag.push([v, k]); g.float(x * C + C / 2, y * C - d.cam, '+' + k, '#ffd23f'); g.sfx(v === 'chest' ? 'power' : 'pickup'); if (v === 'chest') { g.burst(x * C + C / 2, y * C - d.cam + C / 2, 24, '#ffd23f', 100); d.msg = { text: S('Сундук бункера! Неси наверх', 'A bunker chest! Carry it up', 'Sığınak sandığı! Yukarı taşı'), t: 1.8, color: '#ffd23f' }; } }
      else { d.msg = { text: S('Сумка полна — наверх!', 'The bag is full: go up!', 'Çanta dolu: yukarı!'), t: 1.6, color: '#ff8a9a' }; g.sfx('error'); }
    }
    g.burst(x * C + C / 2, y * C - d.cam + C / 2, 6, v === 'boulder' ? '#8a7a9a' : '#b9a48a', 60, 0.35);
    wake(g, x, y - 1);
  }
  function wake(g, x, y) {
    const d = g.data;
    if (y < 1 || cell(d, x, y) !== 'boulder' || cell(d, x, y + 1) !== 0 || d.wob.some(o => o.x === x && o.y === y)) return;
    d.wob.push({ x, y, t: 0.6 });
    g.sfx('tick');
  }
  function boulders(g, dt) {
    const d = g.data;
    for (const w of d.wob) {
      w.t -= dt;
      if (w.t > 0) continue;
      w.done = true;
      if (cell(d, w.x, w.y) === 'boulder' && cell(d, w.x, w.y + 1) === 0) { d.rows[w.y][w.x] = 0; d.falls.push({ x: w.x, y: w.y, fy: w.y }); wake(g, w.x, w.y - 1); }
    }
    d.wob = d.wob.filter(w => !w.done);
    for (const f of d.falls) {
      f.fy += dt * 14;
      while (f.fy >= f.y + 1) { if (cell(d, f.x, f.y + 1) !== 0) { f.fy = f.y; break; } f.y++; }
      if (f.x === d.px && f.fy + 0.8 > d.py && f.fy < d.py + 1) { f.dead = true; g.burst(f.x * C + C / 2, d.py * C - d.cam, 16, '#8a7a9a', 120); hurt(g, S('Камнем по шлему!', 'A rock on the helmet!', 'Kaske taş!')); continue; }
      if (f.fy <= f.y && cell(d, f.x, f.y + 1) !== 0) { f.dead = true; d.rows[f.y][f.x] = 'boulder'; g.sfx('hit'); g.shake(2, 0.1); }
    }
    d.falls = d.falls.filter(f => !f.dead);
  }
  function hurt(g, why) {
    const d = g.data;
    if (d.inv > 0) return;
    d.hp--; d.inv = 1.3; g.sfx('hurt'); g.shake(6, 0.3);
    d.msg = { text: why, t: 1.5, color: '#ff5470' };
    if (d.hp <= 0) lose(g, why);
  }
  function lose(g, why) {
    const d = g.data;
    if (d.bag.length) d.msg = { text: S('Руда в сумке пропала', 'The ore in the bag is lost', 'Çantadaki cevher kayboldu'), t: 3, color: '#ff8a9a' };
    g.float(g.W / 2, 120, why, '#ff5470');
    g.over();
  }
  function buy(g, s) {
    const d = g.data, lv = d.lv[s.x] || 0;
    if (lv >= s.max) { d.msg = { text: S('Уже максимум', 'Already maxed', 'Zaten en üst'), t: 1.2, color: '#ff8a9a' }; g.sfx('error'); return; }
    if (s.ok && !s.ok(d)) { d.msg = { text: S('Ремонт не нужен', 'No repair needed', 'Tamire gerek yok'), t: 1.2, color: '#ff8a9a' }; g.sfx('error'); return; }
    const cost = s.cost(lv);
    if (d.coins < cost) { d.msg = { text: S('Нужно ', 'Need ', 'Gerekli ') + cost + '$', t: 1.2, color: '#ff8a9a' }; g.sfx('error'); return; }
    d.coins -= cost; d.lv[s.x] = lv + 1; s.buy(d); g.sfx('power');
    d.msg = { text: S(...s.name) + ' ' + (s.max < 99 ? (lv + 1) + '/' + s.max : '+♥'), t: 1.4, color: '#aaec54' };
    g.burst(s.x * C + C / 2, -d.cam - C / 2, 14, '#aaec54', 80);
  }
  return cleanup;
}

// ===================================================================== the brewer (the mod's real brewing recipes, data/brewing.json)
// A visitor orders one of the mod's potions; you start from the awkward (or thick) potion and add the reagents in the
// right order: one to four steps, the real chains of the mod (a «long» one needs redstone at the end, a «II» one
// glowstone). Hesitate and a hint lights up the right reagent (half the tip). A wrong reagent or a visitor who waited
// too long costs a heart. The recipe book of every potion you ever brewed stays between rounds.
export function brew(view, meta) {
  let recipes = [], chain = {}, names = {}, reagents = [];
  const book = keep('brew', { got: [] });
  // the vanilla reagents the data has no name or picture for: a name here, a little heap of the right colour
  const VAN = { blaze_powder: [['Огненный порошок', 'Blaze powder', 'Alaz tozu'], 30], lily_of_the_valley: [['Ландыш', 'Lily of the valley', 'Müge çiçeği'], 90], golden_carrot: [['Золотая морковь', 'Golden carrot', 'Altın havuç'], 45],
    fermented_spider_eye: [['Приготовленный паучий глаз', 'Fermented spider eye', 'Mayalanmış örümcek gözü'], 345], sunflower: [['Подсолнух', 'Sunflower', 'Ayçiçeği'], 55], ghast_tear: [['Слеза гаста', 'Ghast tear', 'Ghast gözyaşı'], 190], sulfur: [['Сера', 'Sulfur', 'Kükürt'], 60] };
  data('brewing').then(rs => {
    const BASE = { 'minecraft:awkward': { ru: 'Мутное зелье', en: 'Awkward potion', tr: 'Garip iksir' }, 'minecraft:thick': { ru: 'Густое зелье', en: 'Thick potion', tr: 'Koyu iksir' } };
    for (const r of rs) { if (BASE[r.base]) r.baseName = BASE[r.base]; const v = VAN[r.reagent.split(':')[1]]; if (typeof r.r.name === 'string' && v) r.r = { ...r.r, name: { ru: v[0][0], en: v[0][1], tr: v[0][2] }, hue: v[1] }; }
    recipes = rs;
    for (const r of rs) { names[r.base] = r.baseName; names[r.out] = r.outName; }
    // the shortest chain to each potion from the two starting potions (awkward, thick)
    const outs = new Set(rs.map(r => r.out)), roots = [...new Set(rs.map(r => r.base))].filter(b => !outs.has(b));
    const q = roots.map(b => [b, []]); const seen = new Set(roots);
    while (q.length) { const [id, path] = q.shift(); for (const r of rs) if (r.base === id && !seen.has(r.out)) { seen.add(r.out); chain[r.out] = [...path, r]; q.push([r.out, chain[r.out]]); } }
    reagents = [...new Map(rs.map(r => [r.reagent, r.r])).entries()];
  }).catch(() => {});
  const pics = {};
  const pic = r => { if (!r || !r.img) return null; if (!pics[r.img]) { const im = new Image(); im.src = r.img; pics[r.img] = im; } return pics[r.img]; };
  const hue = id => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
  const MOBS = ['little_titan', 'meteor_thrower', 'frost_skeleton', 'radioactive_zombie', 'temple_guardian', 'glowhorn', 'irradiated_brute', 'radioactive_rat'];
  // a phone held upright gets a tall counter (bigger reagents and names), the rest a wide one
  const P = innerWidth < 600, W = P ? 300 : 480, H = P ? 400 : 270;
  const LAY = P ? { floor: 250, mob: [4, 96, 92], mixer: [104, 150, 56], bottle: [236, 146], now: [196, 220], bubble: [8, 28, 284, 56], tail: [40, 84], bar: [8, 90, 284], msg: [0, 198, 300], book: [292, 112], wrapN: 30, slotN: 13, slot: i => [7 + (i % 3) * 98, 256 + Math.floor(i / 3) * 72, 90, 66] }
    : { floor: 190, mob: [8, 60, 120], mixer: [300, 104, 64], bottle: [384, 98], now: [376, 166], bubble: [130, 34, 236, 54], tail: [124, 58], bar: [130, 92, 236], msg: [0, 150, 296], book: [472, 40], wrapN: 26, slotN: 11, slot: i => [18 + i * 77, 196, 70, 66] };
  const cleanup = game(view, meta, {
    lives: 3, w: W, h: H,
    help: ['Посетитель заказывает зелье мода. Начни с основы и кликай реагенты в правильном порядке (настоящие рецепты мода, от 1 до 4 шагов): «долгое» — красная пыль в конце, «II» — светокаменная. Замешкаешься — подсказка подсветит нужный (половина чаевых). Ошибка или долгое ожидание — минус сердце.',
      'A visitor orders one of the mod\'s potions. Start from the base and click the reagents in the right order (the mod\'s real recipes, 1 to 4 steps): a «long» one needs redstone at the end, a «II» one glowstone. Hesitate and a hint lights up the right one (half the tip). A mistake or a long wait costs a heart.',
      'Bir ziyaretçi modun iksirini istiyor. Tabandan başla, ayıraçları doğru sırayla tıkla (modun gerçek tarifleri, 1-4 adım): «uzun» sonda kızıltaş, «II» parıltı taşı ister. Duraksarsan ipucu yanar (bahşişin yarısı). Hata ya da uzun bekleme bir can.'],
    hud: g => [S('Зелий', 'Potions', 'İksir') + ' ' + g.score, S('Чаевые', 'Tips', 'Bahşiş') + ' ' + (g.data.tips || 0), '♥'.repeat(Math.max(0, g.lives))],
    start(g) { Object.assign(g.data, { order: null, wait: 0.6, tips: 0, streak: 0, msg: null, fx: 0 }); expose(g, { chain: () => chain, LAY }); show(view); },
    update(g, dt) {
      const d = g.data;
      if (d.msg && (d.msg.t -= dt) <= 0) d.msg = null;
      d.fx = Math.max(0, d.fx - dt);
      if (!d.order) { d.wait -= dt; if (d.wait <= 0) order(g); return; }
      const o = d.order;
      o.left -= dt; o.idle += dt;
      if (o.idle > o.hintAt) o.usedHint = true;
      if (o.left <= 0) { lose(g, S('Посетитель ушёл…', 'The visitor left…', 'Ziyaretçi gitti…')); return; }
      if (!g.ptr.clicked) return;
      const k = o.opts.findIndex((_, i) => { const [x, y, w, h] = LAY.slot(i); return g.ptr.x > x && g.ptr.x < x + w && g.ptr.y > y && g.ptr.y < y + h; });
      if (k < 0) return;
      const want = o.steps[o.at];
      if (o.opts[k][0] === want.reagent) {
        o.at++; o.idle = 0; d.fx = 0.5; g.sfx('pickup'); note(64 + o.at * 4, 0.1);
        g.burst(LAY.bottle[0] + 16, LAY.bottle[1] + 24, 16, `hsl(${hue(want.out)},80%,65%)`, 90);
        d.msg = { text: L(want.baseName) + ' + ' + L(want.r.name) + ' → ' + L(want.outName), t: 2.2, color: '#b18cff', small: true };
        if (o.at >= o.steps.length) serve(g);
      } else {
        o.idle = 0; d.streak = 0;
        g.sfx('error'); g.shake(4, 0.2);
        lose(g, S('Не тот реагент! Нужно было: ', 'Wrong reagent! It was: ', 'Yanlış ayıraç! Doğrusu: ') + L(want.r.name), true);
      }
    },
    draw(g, c) {
      const d = g.data, F = LAY.floor;
      // the lab: panels, a counter, the mixer
      for (let y = 0; y < F; y += 24) for (let x = 0; x < g.W; x += 24) tex(c, 'lab_panel', x, y, 24, Math.min(24, F - y));
      c.fillStyle = 'rgba(20,14,44,.78)'; c.fillRect(0, 0, g.W, F);
      for (let x = 0; x < g.W; x += 16) tex(c, 'radiant_planks', x, F - 10, 16, 10);
      c.fillStyle = '#1b1536'; c.fillRect(0, F, g.W, g.H - F);
      img(c, icon('potion_mixer'), ...LAY.mixer);
      const o = d.order;
      if (!o) { text(c, recipes.length ? S('Следующий посетитель…', 'Next visitor…', 'Sıradaki ziyaretçi…') : S('Загружаю рецепты…', 'Loading the recipes…', 'Tarifler yükleniyor…'), g.W / 2, 120, { align: 'center' }); bookLine(c, g); return; }
      // the visitor and the order
      drawMob(c, o.mob, 4, ...LAY.mob);
      const [bx, by, bw, bh] = LAY.bubble;
      c.fillStyle = 'rgba(255,255,255,.94)'; c.fillRect(bx, by, bw, bh); c.fillRect(LAY.tail[0], LAY.tail[1], 8, 8);
      text(c, S('Хочу:', 'I want:', 'İstiyorum:'), bx + 8, by + 12, { size: 7, color: '#7a5cc7', shadow: null });
      wrap(L(o.target.outName), LAY.wrapN).slice(0, 2).forEach((ln, j) => text(c, ln, bx + 8, by + 28 + j * 12, { size: 8, color: '#000', shadow: null }));
      for (let i = 0; i < o.steps.length; i++) { c.fillStyle = i < o.at ? '#62d64a' : '#c8c0e0'; c.fillRect(bx + bw - 6 - (o.steps.length - i) * 14, by + 5, 10, 8); }
      // the patience bar
      const k = clamp(o.left / o.time, 0, 1), [rx, ry, rw] = LAY.bar;
      c.fillStyle = '#2a2253'; c.fillRect(rx, ry, rw, 6); c.fillStyle = k < 0.25 ? '#ff5470' : k < 0.5 ? '#ffd23f' : '#aaec54'; c.fillRect(rx, ry, rw * k, 6);
      // the potion in the mixer now
      const cur = o.at === 0 ? o.steps[0].base : o.steps[o.at - 1].out;
      bottle(c, LAY.bottle[0], LAY.bottle[1], cur, g.t, d.fx);
      text(c, S('Сейчас:', 'Now:', 'Şimdi:'), LAY.now[0], LAY.now[1], { size: 6, color: '#b18cff' });
      text(c, (names[cur] ? L(names[cur]) : cur.split(':')[1]).slice(0, 18), LAY.now[0], LAY.now[1] + 10, { size: 6, color: '#fff' });
      // the shelf of reagents
      o.opts.forEach(([id, r], i) => {
        const [x, y, w, h] = LAY.slot(i), hint = o.idle > o.hintAt && id === o.steps[o.at].reagent;
        tex(c, 'radiant_planks', x, y, w, h); c.fillStyle = hint ? `rgba(255,230,120,${0.35 + 0.25 * Math.sin(g.t * 10)})` : 'rgba(20,14,44,.6)'; c.fillRect(x, y, w, h);
        const im = pic(r);
        if (im) img(c, im, x + (w - 32) / 2, y + 6, 32); else dust(c, x + (w - 32) / 2, y + 10, id, r.hue);
        const ls = wrap(L(r.name), LAY.slotN).slice(0, 2), sz = Math.max(...ls.map(l => l.length)) > LAY.slotN ? 5 : 6; ls.forEach((ln, j) => text(c, ln, x + w / 2, y + 47 + j * 9, { size: sz, align: 'center', color: '#fff' }));
      });
      if (d.msg) { const [mx, my, mw] = LAY.msg; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(mx, my, mw, 22); wrap(d.msg.text, 46).slice(0, 2).forEach((ln, j) => text(c, ln, mx + mw / 2, my + 9 + j * 9, { size: 6, align: 'center', color: d.msg.color || '#fff' })); }
      bookLine(c, g);
    },
  });
  function bookLine(c, g) { if (Object.keys(chain).length) text(c, S('Книга зелий ', 'Potion book ', 'İksir kitabı ') + book.got.length + '/' + Object.keys(chain).length, LAY.book[0], LAY.book[1], { size: 6, align: 'right', color: '#ffd23f' }); }
  function wrap(t, n) { const out = []; let ln = ''; for (const w of t.split(' ')) { if (ln && (ln + ' ' + w).length > n) { out.push(ln); ln = w; } else ln = ln ? ln + ' ' + w : w; } if (ln) out.push(ln); return out; }
  /** A pixel bottle of our own, filled with the potion's colour. */
  function bottle(c, x, y, id, t, fx) {
    const h = hue(id), s = 1 + fx * 0.3;
    c.save(); c.translate(x + 16, y + 24); c.scale(s, s); c.translate(-16, -24);
    c.fillStyle = '#d8e8ff'; c.fillRect(12, 0, 8, 4); c.fillStyle = '#8a6a4a'; c.fillRect(12, -3, 8, 4);
    c.fillStyle = 'rgba(220,235,255,.5)'; c.fillRect(10, 4, 12, 8); c.fillRect(4, 12, 24, 30); c.fillRect(6, 10, 20, 34);
    c.fillStyle = `hsl(${h},75%,55%)`; c.fillRect(6, 20, 20, 22); c.fillRect(8, 18, 16, 26);
    c.fillStyle = `hsl(${h},85%,72%)`; c.fillRect(9, 21, 3, 10);
    c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 3; i++) c.fillRect(10 + i * 5, 38 - ((t * 20 + i * 7) % 18), 2, 2);
    c.restore();
  }
  function dust(c, x, y, id, hh) { const h = hh ?? hue(id); c.fillStyle = `hsl(${h},70%,55%)`; c.fillRect(x + 4, y + 16, 24, 8); c.fillRect(x + 8, y + 10, 16, 8); c.fillRect(x + 12, y + 6, 8, 6); c.fillStyle = `hsl(${h},80%,75%)`; c.fillRect(x + 12, y + 8, 3, 3); c.fillRect(x + 18, y + 14, 3, 3); }
  function order(g) {
    const d = g.data;
    const ids = Object.keys(chain); if (!ids.length) { d.wait = 0.5; return; }
    const maxLen = Math.min(4, 1 + Math.floor(g.score / 3));
    const pool = ids.filter(id => chain[id].length <= maxLen && (g.score < 2 ? chain[id].length === 1 : true));
    const id = pick(pool), steps = chain[id];
    const need = new Set(steps.map(s => s.reagent));
    const decoys = reagents.filter(([rid]) => !need.has(rid));
    for (let i = decoys.length - 1; i > 0; i--) { const j = irand(0, i); [decoys[i], decoys[j]] = [decoys[j], decoys[i]]; }
    const opts = [...[...need].map(rid => reagents.find(r => r[0] === rid)), ...decoys].slice(0, 6);
    for (let i = opts.length - 1; i > 0; i--) { const j = irand(0, i); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    const time = Math.max(3 + 2.5 * steps.length, 8 + 4 * steps.length - g.score * 0.3);
    d.order = { target: steps[steps.length - 1], steps, at: 0, opts, left: time, time, idle: 0, hintAt: (book.got.includes(id) ? 4 : 2.5) + Math.min(1.5, g.score * 0.05), mob: pick(MOBS), hinted: false };
  }
  function serve(g) {
    const d = g.data, o = d.order, id = o.target.out;
    const tip = Math.max(1, Math.round((o.left / o.time) * 10 * o.steps.length * (o.usedHint ? 0.5 : 1)));
    g.score++; d.tips += tip; d.streak++;
    g.sfx('win'); g.burst(LAY.bottle[0] + 16, LAY.bottle[1] + 20, 30, '#b18cff', 120); g.float(LAY.mob[0] + 60, LAY.mob[1] + 30, '+' + tip + ' ' + S('чаевых', 'tips', 'bahşiş'), '#ffd23f');
    if (!book.got.includes(id)) { book.got.push(id); save('brew', book); d.msg = { text: S('Новое зелье в книге!', 'A new potion in the book!', 'Kitapta yeni iksir!'), t: 1.6, color: '#ffd23f' }; }
    if (d.streak > 0 && d.streak % 5 === 0 && g.lives < 5) { g.lives++; d.msg = { text: S('5 без ошибок: +♥', '5 without a mistake: +♥', 'Hatasız 5: +♥'), t: 1.6, color: '#aaec54' }; }
    g.goalCheck(g.score);
    d.order = null; d.wait = 0.8;
  }
  function lose(g, why, keep = false) {
    const d = g.data;
    g.lives--; d.streak = 0; g.sfx('hurt');
    d.msg = { text: why, t: 2, color: '#ff8a9a' };
    if (g.lives <= 0) { g.over(); return; }
    if (!keep) { d.order = null; d.wait = 1; }
  }
  return cleanup;
}

// ===================================================================== the textures
// The mod's own 16 px block textures (assets/cosmiccannon/textures/block; a few frames of the animated ones), packed
// into one 16-column atlas of 256 colours. TEXN lists them in atlas order.
const TEXN = 'infected_dirt infected_stone radioactive_rock moon_rock purple_slate titanium_basalt_side meteorite_stone crimson_stone magnetite void_block molten_rock rift_stone luminite_shale acid_tuff ember_rock geyserite goo0 goo1 goo2 goo3 cosmic_goo luminite_ore meteorite_ore amber_deposit moonstone_ore plate_ore magnetite_lode deepslate_luminite_ore neutronium star_ore_overlay stardust_ore_overlay reactor_ore_overlay luminite_block moonstone_block amber_block meteorite_bricks reactor_tiles blood_crystal_block magnetite_bricks stardust_block star_core_block titanium_block frost_core_block purified_shard_block star_quartz_block luminite_bricks moonstone_bricks amber_bricks acid_tuff_bricks ember_rock_bricks star_quartz_bricks purple_slate_bricks geyserite_bricks titanium_basalt_bricks moon_rock_bricks stardust_bricks clouded_amber_bricks ancient_amber_bricks cracked_meteorite_bricks meteorite_tiles lab_panel metal_grate armor_plate hazard_block cable thin_wire armored_pipe compressed_armor_plate bunker_chest_side bunker_chest_top mega_dynamite_side mega_dynamite_top emergency_plate charger_pad star_lamp glass_tube armor_glass star_glass cable_on0 cable_on1 cable_on2 cable_on3 charger_pad_on radiant_planks radiant_log cavern_moss lime_moss_block bright_cloud dark_cloud storm_cloud'.split(' ');
const ATLAS_SRC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAABgCAMAAADFL1y6AAADAFBMVEV2TzLe4Yvf0v88eIweoHhaY5R4/9yMkpaTpNDdrHLwtoQiIB58qGCWchTYfVEnrIF8Ns5sq7N6xGCEVrqgl12W1mrIoCjHu823hwCm0dXBbC3/9l4AAAApKS9FSVI0N0NJVE7c/qAWFBU2MzVzdnbo1emc/zoYGSYoGjcnFQ9MIhRwe5E4J0xMKoaanko6QE1JNlaPm7C2ZzVFGS2J1jlFOTjvx/dFR2N4OhFOhCbJydSw1uxGlhR4qsjUzbTx5vLW2tyks9X06vQZOU7xty0YJE3zwjFkZ2vGMCSM2kYVCyfi3cja5PLz9/lFdyeHiIdsLAg6xpQwW3bX8v6s62KX1/RjPKJ5i8PUcxppKaVgljTEvKL2/dKUHhiwpoz2mChaos5wdDJlRkx4xznDYhauslo3RTl6VsRXYXirtL3M1+2pvOTE9Xf2dhzmiCA+H2huEjQwFFMMCRCMns4+WIyScNwoOmJGEA2W4j1uRx1cOhhhJJ18/1qGij7OJxs6QnB+gnqQyelTWGJ0VFV+hI7stGftYkuVRxEYIymxVRLppWVwOiCGVuKc6ELEoP975feMGDmo7FH/1mxKlZ7UlFaa4/2twO3NN2ZXHZRccLBJ2qPQ+Ygxuou06f7ixJwWKGNYDiyprrJD0Z2tRxX06vT6/P9AzppIyPacYzuDYmCwcP+2MVumdEvjvfz/4niMoP+6IxnDpJbv+LCCWsarkHmmHURGSqqRWDGYoK5AbiR4nNJgoCiMb9iKxdzCQQzktBz/00g/bCRaZlZwTbcUZGAfb4oYeL6mLVPZpWupZUW3mIq8+HLNrqXc8P/igB72mWT6xWwRHlEoltKdG0DkKx483MhPMotUWCasZBLPfCd6HgicKk6wgOz/5Y9G0v+JOguq9k3KilLGlgH/0ztwukzrgVn06vRgflaaaEOCzi2pWib0hWv/3I48eP8ipXxR5KtgVHZ6bI7WiCzPnGTXpw/ZsYPgcCr/vlD/tNIsDh5sklR43P+CMpaGSSWKejq3dT2ToPRXAAABAHRSTlP///j/////////////////////////////////AP/////n/////+P//////////////////////////zzhRv////8W//////////////////////T//////////////////////////////////////////////////////////////////////////////////////////////////////////0aM////////////////////////////////////////////////////jP///////////////////////////////8j/////////////////////////////////pUKUhwAAIy9JREFUeNrVfAt8lOWZb+p2u71su+fs7dz8ZjLzJZkMkyGZmCGXpeSkmWSkyeRCJFwVDGIIkKLBKBrlEBBCRKSwieWuS1qKFpBbi6zljlaRLZ6qeKk3Sq0er623tW637v95nvf9bjNR7PmVc/pkvu/9ZgxJ/v/3ef7P/33nG7PiRW1tRW1FeMTjeMRzVCxatAinnJxj2dm/zEYcO3aMh0gkhohwxKqqYvkFFEVFRTTkFxX4C/1+f2Fhod+HA6NhGKaJUxgnelxCkX/JJb+7RALf7aPAaBg4fVNH5Tdvp+FZIxx+9lAYYXQmOhOJUH7+qpD8UlyEQtkSV+thJMctdNxC5xGe2Fw3pm7zFMTmzTRszioqWtL2m1//GgdAFP3m1wr/XzY2Mn4i4Oq/AwXHspmA7BhHpJ7wExn0t8jfw/gzEeAKhd8Kxo9/4q/yc+RaDNxxexTnQwaQMwHhZ8FAJxHwYD6CCHjQIgB/JQLDSEd4CejEUTdmDDOwua6ubvMVmzdnYfrb2pYsAXhMf7yoKMeKRUyA/PBfWr+H4FdJBsQisyIx/CnP8Z8D+JQFDJ4JuJ/HsGEEg6ZhhocoAVQGOMI5+5QNtyv4uYqAcOL5TqOz0wgrHrpC+avw+0Kh/AcpAboIebacLstmAp76nJMERu0gYMwUfNVt3ixEbK7LKgL6JagCHUmZeCsselWexSIq/zkDIjE196BAisBfoQmQY4mkftgMG/RleAmQqTeYAOKCUWsCKr95R7izk2a/s/NQIh4WAogBEBACA/mhqwn31Xr+3RkwcuRMZEDnv1oM/GvnCMDGow6nKVNoVAQAeRsHMuCVxQI9aRGgKdYEzIpYQRmgEqCg4G9YA2wCCnEQaMNYAgqQCUYmAvw6AXwOAnJzczkD7ggnSEDC4XhnnEdCHkLu5xdQBuSHHAWAP/Fqm4CnPjcTwSXQ6cgCgL6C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';
