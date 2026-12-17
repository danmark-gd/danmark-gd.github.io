// The boomerang hammer's throw, on the mod's own numbers (ThrownHammer.java): 3..5 blocks a second by food (SLOW..FAST),
// bounces off blocks like a ball (each one +1 power), at most 6 + 2 x Throwing bounces, back after 40 blocks without a
// bounce (FREE_RANGE); the blow (8 + 4 x power) x (1 + 0.15 x (Throwing - 1)), sets on fire for 3 + 1.5 x power seconds, and
// from the 3rd bounce (FLARE_AT) a ring of flame hits everything within 2.8 blocks for 40 % of it. Aim in the room and see
// the path, the bounces and what the zombie would take; "Throw" flies it at the real speed.
import { el } from '../core.js';
import { S, nf, prep, slider, result, src2, roman, chips } from './ui.js';
import { icon, drawMob, playerHead, tile } from '../sprites.js';

const C = 16, GW = 30, GH = 16, W = GW * C, H = GH * C;
const ROOMS = [
  ['##############################', '#............................#', '#............................#', '#............##..............#', '#............##..............#', '#............................#',
    '#....................#.......#', '#....................#.......#', '#............................#', '#.......##...................#', '#.......##...................#', '#............................#',
    '#............................#', '#.................####.......#', '#............................#', '##############################'],
  ['##############################', '#............................#', '#.....#..............#.......#', '#.....#..............#.......#', '#.....#......####....#.......#', '#............................#',
    '#............................#', '#..........#......#..........#', '#..........#......#..........#', '#............................#', '#.....#..............#.......#', '#.....#....######....#.......#',
    '#.....#..............#.......#', '#............................#', '#............................#', '##############################'],
];

export async function tool(view) {
  await prep();
  let lvl = 1, food = 20, room = 0, aim = { x: 20, y: 4 }, me = { x: 3.5, y: 8.5 }, zed = { x: 24.5, y: 11.5 }, drag = null, fly = null;
  const cv = el('canvas.tl-canvas', { width: W, height: H, 'aria-label': S('Комната: брось молот', 'A room: throw the hammer', 'Oda: çekici fırlat') });
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  const out = el('div');
  const grid = () => ROOMS[room];
  const wall = (x, y) => x < 0 || y < 0 || x >= GW || y >= GH || grid()[Math.floor(y)][Math.floor(x)] === '#';
  const maxB = () => 6 + 2 * lvl, speed = () => (3 + 2 * Math.max(0, Math.min(20, food)) / 20);     // blocks a second
  view.append(el('div.tl-wrap',
    el('div.tl-card',
      el('div.row', { style: { gap: '6px 18px' } },
        chips([1, 2, 3].map(n => [n, roman(n)]), lvl, v => { lvl = v; draw(); }, S('Метание', 'Throwing', 'Fırlatma')),
        chips([[0, S('Комната 1', 'Room 1', 'Oda 1')], [1, S('Комната 2', 'Room 2', 'Oda 2')]], room, v => { room = v; draw(); })),
      slider(S('Сытость (0–20)', 'Food (0–20)', 'Tokluk (0–20)'), 0, 20, 1, food, v => { food = v; draw(); }),
      cv, el('div.row', { style: { marginTop: '10px' } },
        el('button.btn.lum', { type: 'button', onclick: () => { fly = { t: 0 }; } }, S('Бросить', 'Throw', 'Fırlat')),
        el('span.small.muted', S('Веди или нажми — куда лететь. Зомби можно перетащить.', 'Move or tap to aim. You can drag the zombie.', 'Nişan almak için gezdir ya da dokun. Zombiyi sürükleyebilirsin.')))),
    out, src2(S('Числа из ThrownHammer.java мода: 3–5 блоков в секунду по сытости, бросок съедает 6 сытости, отскоков до возврата 6 + 2 × уровень, возврат после 40 блоков без отскока, урон (8 + 4 × отскоки) × (1 + 0,15 × (уровень − 1)), огненное кольцо с 3-го отскока — 40 % урона всем в 2,8 блока. Чары на урон (Острота и др.) добавляются сверху.',
      'The numbers are the mod\'s ThrownHammer.java: 3–5 blocks a second by food, a throw eats 6 food, 6 + 2 × level bounces before it returns, back after 40 blocks without a bounce, damage (8 + 4 × bounces) × (1 + 0.15 × (level − 1)), a ring of flame from the 3rd bounce: 40 % of it to all within 2.8 blocks. Damage enchantments (Sharpness and so on) add on top.',
      'Sayılar modun ThrownHammer.java dosyasından.'))));

  // the path, in small steps, reflecting off the blocks as onHitBlock does (each axis on its own)
  function path() {
    let x = me.x, y = me.y, dx = aim.x - me.x, dy = aim.y - me.y;
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const step = 1 / 8, pts = [{ x, y, pw: 0 }], bounces = [];
    let pw = 0, free = 0, dist = 0, hit = null;
    for (let i = 0; i < 4000; i++) {
      const nx = x + dx * step, ny = y + dy * step;
      let b = false;
      if (wall(nx, y)) { dx = -dx; b = true; } else x = nx;
      if (wall(x, ny)) { dy = -dy; b = true; } else y = ny;
      dist += step; free += step;
      if (b) { pw++; free = 0; bounces.push({ x, y, pw }); pts.push({ x, y, pw }); if (pw >= maxB()) break; }
      if (Math.hypot(zed.x - x, zed.y - y) < 0.75) { hit = { x, y, pw }; break; }
      if (free >= 40) break;
    }
    pts.push({ x, y, pw });
    return { pts, bounces, hit, dist, end: { x, y }, back: !hit && pw >= maxB() ? 'bounces' : !hit ? 'free' : null };
  }
  const dmgAt = pw => (8 + 4 * pw) * (1 + 0.15 * (lvl - 1));
  const heat = pw => { const k = Math.min(1, pw / maxB()); return `rgb(${Math.round(150 + 105 * k)},${Math.round(140 - 40 * k)},${Math.round(200 - 170 * k)})`; };
  let P = null;
  function draw() {
    P = path();
    const h = P.hit, pw = h ? h.pw : 0, dmg = dmgAt(pw), secs = P.dist / speed();
    const sentence = h ? [S('Молот отскочит ', 'The hammer bounces ', 'Çekiç '), el('b', `${pw} ${S(pw === 1 ? 'раз' : pw > 1 && pw < 5 ? 'раза' : 'раз', pw === 1 ? 'time' : 'times', 'kez seker')}`), S(' и ударит зомби на ', ' and hits the zombie for ', ' ve zombiye '), el('b', nf(dmg, 1)), S(' урона', ' damage', ' hasar vurur'),
      ` (${nf(dmg / 2, 1)} ♥) ${S('через', 'after', '')} ${nf(secs, 1)} ${S('с', 's', 'sn')}`, pw >= 3 ? [S(' — и огненное кольцо обожжёт всех рядом на ', ', and a ring of flame burns everyone near for ', '; alev halkası yakındakilere '), el('b', nf(dmg * 0.4, 1))] : '',
      S(`; зомби горит ${nf(3 + 1.5 * pw, 1)} с.`, `; the zombie burns for ${nf(3 + 1.5 * pw, 1)} s.`, `; zombi ${nf(3 + 1.5 * pw, 1)} sn yanar.`)]
      : [S('Мимо: молот ', 'A miss: the hammer ', 'Iska: çekiç '), P.back === 'bounces' ? S(`отскочит ${maxB()} раз и вернётся`, `bounces ${maxB()} times and comes back`, `${maxB()} kez sekip döner`) : S('пролетит 40 блоков без отскока и вернётся', 'flies 40 blocks without a bounce and comes back', 'sekmeden 40 blok uçup döner'),
        S('. Поверни прицел — каждый отскок делает удар на 4 сильнее.', '. Turn the aim: every bounce makes the blow 4 stronger.', '. Nişanı çevir: her sekme darbeyi 4 artırır.')];
    out.replaceChildren(result('meteor_hammer', ...sentence), el('div.tl-stats',
      el('div.tl-stat', el('small', S('Скорость', 'Speed', 'Hız')), el('b', nf(speed(), 1) + ' ' + S('бл/с', 'bl/s', 'bl/sn'))),
      el('div.tl-stat', el('small', S('Отскоков до возврата', 'Bounces before it returns', 'Dönüşe kadar sekme')), el('b', String(maxB()))),
      el('div.tl-stat', el('small', S('Удар без отскока', 'A blow with no bounce', 'Sekmesiz darbe')), el('b', nf(dmgAt(0), 1))),
      el('div.tl-stat', el('small', S('Удар после всех отскоков', 'After all bounces', 'Tüm sekmelerden sonra')), el('b', nf(dmgAt(maxB()), 1)))));
  }
  function render(now) {
    if (!cv.isConnected) return;
    // the room: the floor and walls of meteorite bricks
    const floor = tile('stone', 16, 3), brick = icon('meteorite_bricks');
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      if (grid()[y][x] === '#') { if (brick.complete && brick.naturalWidth) c.drawImage(brick, x * C, y * C, C, C); else { c.fillStyle = '#4a3d82'; c.fillRect(x * C, y * C, C, C); } }
      else { c.drawImage(floor, x * C, y * C); c.fillStyle = 'rgba(20,10,50,0.45)'; c.fillRect(x * C, y * C, C, C); }
    }
    if (!P) draw();
    // the path: dots coloured by heat, bounce numbers
    for (let i = 1; i < P.pts.length; i++) {
      const a = P.pts[i - 1], b = P.pts[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) * 2));
      c.fillStyle = heat(a.pw);
      for (let k = 0; k < n; k++) if (k % 2 === 0) c.fillRect(Math.round((a.x + (b.x - a.x) * k / n) * C) - 1, Math.round((a.y + (b.y - a.y) * k / n) * C) - 1, 3, 3);
    }
    c.font = '8px "Press Start 2P", monospace'; c.textAlign = 'center';
    for (const b of P.bounces) { c.fillStyle = '#000'; c.fillText(String(b.pw), b.x * C + 1, b.y * C - 3); c.fillStyle = '#ffd23f'; c.fillText(String(b.pw), b.x * C, b.y * C - 4); }
    c.textAlign = 'left';
    // the zombie (the mod's radioactive zombie), the thrower (your head)
    drawMob(c, 'radioactive_zombie', 4, zed.x * C - 14, zed.y * C - 22, 28);
    if (P.hit) {
      const pw = P.hit.pw, dmg = dmgAt(pw);
      if (pw >= 3) { c.strokeStyle = 'rgba(255,90,28,0.8)'; c.setLineDash([4, 4]); c.beginPath(); c.arc(zed.x * C, zed.y * C, 2.8 * C, 0, 7); c.stroke(); c.setLineDash([]); }
      c.font = '8px "Press Start 2P", monospace'; c.fillStyle = '#000'; c.fillText('-' + nf(dmg, 1), zed.x * C + 13, zed.y * C - 17); c.fillStyle = '#ff5c7a'; c.fillText('-' + nf(dmg, 1), zed.x * C + 12, zed.y * C - 18);
    }
    c.drawImage(playerHead(), me.x * C - 8, me.y * C - 8, 16, 16);
    // the flying hammer (Throw): along the path at the real speed, then back
    const hm = icon('meteor_hammer');
    if (fly) {
      const dt = fly.last ? Math.min(0.05, (now - fly.last) / 1000) : 0; fly.last = now; fly.t += dt;
      const along = fly.t * speed();
      let pos = null, acc = 0;
      for (let i = 1; i < P.pts.length && !pos; i++) {
        const a = P.pts[i - 1], b = P.pts[i], L = Math.hypot(b.x - a.x, b.y - a.y);
        if (acc + L >= along) { const k = (along - acc) / (L || 1); pos = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
        acc += L;
      }
      if (!pos) {
        // back to the thrower at max(speed x 1.25, 0.22 a tick)
        if (!fly.back) fly.back = { x: P.end.x, y: P.end.y, t: fly.t };
        const bs = Math.max(speed() / 20 * 1.25, 0.22) * 20, gone = (fly.t - fly.back.t) * bs, L = Math.hypot(me.x - fly.back.x, me.y - fly.back.y);
        if (gone >= L) fly = null;
        else pos = { x: fly.back.x + (me.x - fly.back.x) * gone / L, y: fly.back.y + (me.y - fly.back.y) * gone / L };
      }
      if (pos && hm.complete) { c.save(); c.translate(pos.x * C, pos.y * C); c.rotate(now / 60); c.drawImage(hm, -9, -9, 18, 18); c.restore(); }
    } else if (hm.complete) c.drawImage(hm, me.x * C + 4, me.y * C - 4, 14, 14);
    requestAnimationFrame(render);
  }
  const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * GW, y: (e.clientY - r.top) / r.height * GH }; };
  cv.addEventListener('pointerdown', e => {
    const p = at(e);
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    if (Math.hypot(p.x - zed.x, p.y - zed.y) < 1.2) drag = 'zed';
    else { aim = p; drag = 'aim'; draw(); }
    e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    const p = at(e);
    if (drag === 'zed') { if (!wall(p.x, p.y)) { zed = p; draw(); } }
    else if (drag === 'aim' || e.pointerType === 'mouse') { if (Math.hypot(p.x - me.x, p.y - me.y) > 0.5) { aim = p; draw(); } }
  });
  const up = () => { drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  draw();
  requestAnimationFrame(render);
  return () => cv.remove();
}
