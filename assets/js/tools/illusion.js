// Illusification I-IV (2.17.0, Content217.java): what the others see. Copies at most COPIES = {1, 2, 6, 8}, as far as
// REACH = {1.5, 2.5, 5, 7} blocks, the real one not shown HIDE = {0, 5, 30, 70} % of the time; hostile mobs aiming at you
// lose you every 2 seconds with the chance 10 % x level. The copies are slightly blue and glitch now and then (that is how a
// pro tells them from the real one). An animated viewer, and a little test: find the real one.
import { el } from '../core.js';
import { S, nf, prep, chips, result, src2, roman, toggle } from './ui.js';
import { playerHead, tile } from '../sprites.js';

const COPIES = [1, 2, 6, 8], REACH = [1.5, 2.5, 5, 7], HIDE = [0, 0.05, 0.3, 0.7];
const W = 480, H = 150, B = 16, GROUND = 118;          // 16 px a block

export async function tool(view) {
  await prep();
  let lvl = 2, reveal = false, tries = 0, right = 0, msg = '';
  const cv = el('canvas.tl-canvas', { width: W, height: H, 'aria-label': S('Игрок с иллюзиями', 'A player with illusions', 'İllüzyonlu oyuncu') });
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  const out = el('div'), score = el('p.small', { 'aria-live': 'polite' });
  view.append(el('div.tl-wrap',
    el('div.tl-card', chips([1, 2, 3, 4].map(n => [n, S('Уровень ', 'Level ', 'Seviye ') + roman(n)]), lvl, v => { lvl = v; reset(); draw(); }, S('Иллюзификация', 'Illusification', 'İllüzifikasyon')),
      cv, el('div.row', { style: { marginTop: '10px' } }, toggle(S('Показать настоящего', 'Show the real one', 'Gerçeğini göster'), false, v => { reveal = v; }),
        el('span.small.muted', S('Или нажми на того, кто, по-твоему, настоящий.', 'Or tap the one you think is real.', 'Ya da sence gerçek olana dokun.'))), score),
    out, src2(S('Числа из Content217.java мода: копий 1 / 2 / 6 / 8, дальше всего 1,5 / 2,5 / 5 / 7 блоков, настоящего не видно 0 / 5 / 30 / 70 % времени; мобы теряют цель раз в 2 с с шансом 10 % за уровень. Здесь копии ходят сами — в игре так же.',
      'The numbers are the mod\'s Content217.java: copies 1 / 2 / 6 / 8, at most 1.5 / 2.5 / 5 / 7 blocks away, the real one unseen 0 / 5 / 30 / 70 % of the time; mobs lose their target every 2 s with a 10 % chance per level. The copies here walk on their own, as in the game.',
      'Sayılar modun Content217.java dosyasından.'))));

  // the scene
  let me, copies, hidden = false, hideT = 0, t0 = performance.now(), last = t0, flash = null;
  function reset() {
    me = { x: W / 2, dir: 1, step: 0, tx: W / 2, wait: 0 };
    copies = Array.from({ length: COPIES[lvl - 1] }, () => ({ x: W / 2 + (Math.random() * 2 - 1) * REACH[lvl - 1] * B, dir: 1, step: Math.random() * 4, tx: W / 2, wait: 0, glitch: 0, gT: 1 + Math.random() * 3, away: false }));
    hidden = false; hideT = 0;
  }
  reset();
  function walk(o, dt, speed) {
    if (o.wait > 0) { o.wait -= dt; return; }
    const d = o.tx - o.x;
    if (Math.abs(d) < 2) { o.wait = 0.3 + Math.random() * 1.2; return; }
    o.dir = Math.sign(d); o.x += o.dir * Math.min(Math.abs(d), speed * dt); o.step += dt * 9;
  }
  function tick(dt) {
    const R = REACH[lvl - 1] * B;
    // the real one strolls about the middle
    if (me.wait <= 0 && Math.abs(me.tx - me.x) < 2) me.tx = W / 2 + (Math.random() * 2 - 1) * 70;
    walk(me, dt, 34);
    for (const o of copies) {
      // a copy keeps near the real one; from level II it sometimes goes the other way
      if (o.wait <= 0 && Math.abs(o.tx - o.x) < 2) {
        o.away = lvl >= 2 && Math.random() < 0.3;
        const off = (Math.random() * 2 - 1) * R;
        o.tx = Math.max(12, Math.min(W - 12, o.away ? me.x - (me.tx - me.x) + off * 0.3 : me.x + off));
      }
      if (Math.abs(o.x - me.x) > R) o.tx = me.x + Math.sign(o.x - me.x) * R * 0.8;
      walk(o, dt, o.away ? 40 : 34);
      if ((o.gT -= dt) <= 0) { o.glitch = 0.18; o.gT = 1 + Math.random() * 3; }
      if (o.glitch > 0) o.glitch -= dt;
    }
    // the real one is not drawn now and then (HIDE of the time); at I he shimmers with small glitches
    if ((hideT -= dt) <= 0) { hidden = Math.random() < HIDE[lvl - 1]; hideT = 0.8 + Math.random() * 1.4; }
    if (flash) { flash.t -= dt; if (flash.t <= 0) flash = null; }
  }
  const bodyCache = document.createElement('canvas'); bodyCache.width = 24; bodyCache.height = 52;
  function figure(x, o, { blue = false, glitch = false, alpha = 1, mark = false } = {}) {
    const g = bodyCache.getContext('2d'); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 24, 52);
    const leg = Math.round(Math.sin(o.step) * 3);
    g.fillStyle = '#2b2350'; g.fillRect(6, 36 - Math.max(0, leg), 5, 16); g.fillRect(13, 36 - Math.max(0, -leg), 5, 16);
    g.fillStyle = '#e4e0f4'; g.fillRect(4, 20, 16, 17); g.fillStyle = '#7a5cc7'; g.fillRect(4, 26, 16, 3); g.fillStyle = '#aaec54'; g.fillRect(14, 22, 3, 2);
    g.fillStyle = '#cfc9e6'; g.fillRect(0, 21, 4, 12); g.fillRect(20, 21, 4, 12);
    g.drawImage(playerHead(), 2, 0, 20, 20);
    if (blue) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(70,150,255,0.38)'; g.fillRect(0, 0, 24, 52); g.globalCompositeOperation = 'source-over'; }
    c.globalAlpha = alpha;
    const X = Math.round(x - 12), Y = GROUND - 52;
    c.save();
    if (o.dir < 0) { c.translate(X + 24, Y); c.scale(-1, 1); } else c.translate(X, Y);
    if (glitch) {
      // a glitch: slices of the picture slide sideways, a cyan ghost beside
      for (let sy = 0; sy < 52; sy += 4) c.drawImage(bodyCache, 0, sy, 24, 4, (Math.random() * 2 - 1) * 5, sy, 24, 4);
      c.globalAlpha = alpha * 0.4; c.drawImage(bodyCache, 3, 0);
    } else c.drawImage(bodyCache, 0, 0);
    c.restore();
    c.globalAlpha = 1;
    if (mark) { c.fillStyle = '#ffd23f'; c.fillRect(Math.round(x) - 3, Y - 12, 6, 6); c.fillRect(Math.round(x) - 1, Y - 6, 2, 3); }
  }
  function draw(now = performance.now()) {
    if (!cv.isConnected) return false;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    tick(dt);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#120d29'); sky.addColorStop(1, '#2c1f5a');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(now / 500 + i)})`; c.fillRect((i * 97) % W, (i * 53) % 90, 1 + (i % 5 === 0), 1 + (i % 5 === 0)); }
    const gt = tile('wastes_grass', 16), dt2 = tile('dirt', 16);
    for (let x = 0; x < W; x += 16) { c.drawImage(gt, x, GROUND); c.drawImage(dt2, x, GROUND + 16); }
    // the reach: dashes on the ground, a block apart
    const R = REACH[lvl - 1] * B;
    c.fillStyle = 'rgba(170,236,84,0.75)';
    for (let k = -REACH[lvl - 1]; k <= REACH[lvl - 1] + 0.01; k += 0.5) c.fillRect(Math.round(me.x + k * B) - 1, GROUND - 3, 2, 2);
    c.fillStyle = 'rgba(170,236,84,0.9)'; c.fillRect(Math.round(me.x - R) - 1, GROUND - 10, 2, 10); c.fillRect(Math.round(me.x + R) - 1, GROUND - 10, 2, 10);
    const all = [...copies.map(o => ({ o, real: false })), { o: me, real: true }].sort((a, b) => a.o.x - b.o.x);
    for (const { o, real } of all) {
      if (real) {
        const shimmer = lvl === 1 && Math.sin(now / 90) > 0.93;
        if (!hidden || reveal) figure(o.x, o, { glitch: shimmer, alpha: hidden ? 0.35 : 1, mark: reveal });
      } else figure(o.x, o, { blue: true, glitch: o.glitch > 0 });
    }
    if (flash) { c.globalAlpha = Math.min(1, flash.t * 2); c.font = '10px "Press Start 2P", monospace'; c.textAlign = 'center'; c.fillStyle = '#000'; c.fillText(flash.text, W / 2 + 1, 25); c.fillStyle = flash.color; c.fillText(flash.text, W / 2, 24); c.textAlign = 'left'; c.globalAlpha = 1; }
    requestAnimationFrame(draw);
    return true;
  }
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    if (y < GROUND - 70 || y > GROUND + 4) return;
    const cand = [...copies.map(o => ({ o, real: false })), { o: me, real: true }].map(f => ({ ...f, d: Math.abs(f.o.x - x) })).sort((a, b) => a.d - b.d)[0];
    if (!cand || cand.d > 16) return;
    tries++; if (cand.real) right++;
    flash = cand.real ? { text: S('НАСТОЯЩИЙ!', 'THE REAL ONE!', 'GERÇEK!'), color: '#aaec54', t: 1.2 } : { text: S('КОПИЯ', 'A COPY', 'KOPYA'), color: '#ff5c7a', t: 1.2 };
    score.textContent = S(`Угадано: ${right} из ${tries}`, `Found: ${right} of ${tries}`, `Bulunan: ${right} / ${tries}`) + (tries >= 5 ? ' — ' + (right / tries >= 0.8 ? S('ты профи!', 'you are a pro!', 'sen bir profesyonelsin!') : S('копии хороши, правда?', 'the copies are good, aren\'t they?', 'kopyalar iyi, değil mi?')) : '');
  });

  function stats() {
    const i = lvl - 1, p = 0.1 * lvl, secs = 2 / p;
    const items = [
      [S('Копий', 'Copies', 'Kopya'), S(`до ${COPIES[i]}`, `up to ${COPIES[i]}`, `en fazla ${COPIES[i]}`)],
      [S('Дальше всего', 'At most', 'En uzak'), `${nf(REACH[i], 1)} ${S('бл.', 'bl.', 'bl.')}`],
      [S('Настоящего не видно', 'The real one unseen', 'Gerçeği görünmez'), `${nf(HIDE[i] * 100)} %`],
      [S('Моб теряет тебя', 'A mob loses you', 'Yaratık seni kaybeder'), S(`${nf(p * 100)} % раз в 2 с`, `${nf(p * 100)} % every 2 s`, `2 sn'de %${nf(p * 100)}`)],
    ];
    const extra = [S('у тебя самого мелкие помехи', 'you yourself shimmer with small glitches', 'kendin küçük bozulmalarla titrersin'), S('иногда копия идёт в другую сторону', 'sometimes a copy walks the other way', 'bazen bir kopya ters yöne yürür'),
      S('иногда тебя вообще не видно', 'sometimes you are not seen at all', 'bazen hiç görünmezsin'), S('тебя не видно большую часть времени', 'you are hidden most of the time', 'çoğu zaman görünmezsin')][i];
    out.replaceChildren(result('star_blade', S(`С «Иллюзификацией» ${roman(lvl)} другие видят до `, `With Illusification ${roman(lvl)} the others see up to `, `İllüzifikasyon ${roman(lvl)} ile diğerleri `), el('b', COPIES[i] + ' ' + S(COPIES[i] === 1 ? 'копии' : 'копий', COPIES[i] === 1 ? 'copy' : 'copies', 'kopya')),
      S(` не дальше ${nf(REACH[i], 1)} ${REACH[i] % 1 ? 'блока' : 'блоков'} от тебя; ${extra}. Моб, который целится в тебя, теряет цель в среднем за `, ` within ${nf(REACH[i], 1)} blocks of you; ${extra}. A mob aiming at you loses you in `, ` görür, ${nf(REACH[i], 1)} blok içinde; ${extra}. Seni hedefleyen yaratık ortalama `),
      el('b', nf(secs, 1) + ' ' + S('с', 's', 'sn')), S('.', ' on average.', ' içinde seni kaybeder.')),
    el('div.tl-stats', ...items.map(([a, b]) => el('div.tl-stat', el('small', a), el('b', b)))));
  }
  const origDraw = draw;
  stats();
  // redraw the numbers when the level changes
  const lvBox = view.querySelector('.tl-chips');
  lvBox.addEventListener('click', () => setTimeout(stats, 0));
  requestAnimationFrame(origDraw);
  return () => { cv.remove(); };
}
