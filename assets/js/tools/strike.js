// The cannon's strike planner, on the mod's core (CannonMode.java, Reactor.java, Fuels.java, Timeline.java, CannonState):
// a mode and a radius -> the energy (cost x (0.6 + 0.4 x radius / default radius)), each further place of a salvo half again
// as much, the chunks the strike rewrites (chunksTouched), how long it lasts, whether it asks to be confirmed (crystals,
// needle, singularity or a radius from 200), whether the reactor holds it and how much fuel. A map of the chunks around.
import { el } from '../core.js';
import { S, nf, prep, chips, slider, result, src2, need } from './ui.js';

// id, cost, min, max, default radius, colour, reach multiplier (chunksTouched), duration in ticks (Timeline), icon, names
const MODES = [
  ['planet', 60000, 24, 1000, 120, '#FF8A3D', 2.9, 1040, 'figurine_planet', ['Падение планеты', 'Planet Fall', 'Gezegen Düşüşü']],
  ['stars', 90000, 24, 800, 100, '#FFD36B', 2.9, 1394, 'titan_star', ['Десять звёзд', 'Ten Stars', 'On Yıldız']],
  ['fire', 120000, 16, 1000, 160, '#FF4A1C', 1.6, 1006, 'heart_of_fire', ['Огненная сингулярность', 'Fire Singularity', 'Ateş Tekilliği']],
  ['black_hole', 80000, 8, 400, 80, '#9C6BFF', 3.52, 882, 'void_shard', ['Чёрная дыра', 'Black Hole', 'Kara Delik']],
  ['rift', 50000, 16, 800, 120, '#7AE8FF', 1.7, 680, 'rift_crystal', ['Разлом реальности', 'Reality Rift', 'Gerçeklik Yarığı']],
  ['needle', 200000, 4, 48, 8, '#D8E6FF', 32, 690, 'neutronium', ['Нейтронная игла', 'Neutron Needle', 'Nötron İğnesi']],
  ['crystals', 1000000, 64, 3000, 400, '#F2F6FF', 1, null, 'blood_crystal', ['Четыре кристалла', 'Four Crystals', 'Dört Kristal']],
  ['singularity', 2000000, 64, 3000, 3000, '#FF5AD8', 1.04, 1770, 'dark_crystal', ['Космическая сингулярность', 'Cosmic Singularity', 'Kozmik Tekillik']],
  ['meteors', 150000, 16, 600, 120, '#FF7A3C', 1.3, 1060, 'meteorite', ['Метеоритный дождь', 'Meteor Shower', 'Meteor Yağmuru']],
  ['cryo', 100000, 8, 400, 64, '#8FE3FF', 1.5, 980, 'frost_core', ['Крио-нова', 'Cryo Nova', 'Kriyo Nova']],
  ['storm', 90000, 16, 800, 100, '#7FA8FF', 1.4, 1000, 'ion_cell', ['Ионная буря', 'Ion Storm', 'İyon Fırtınası']],
];
const CAPACITY = [150000, 400000, 1000000, 2500000, 6000000];
const FUELS = [['stardust', 6000], ['meteor_fragment', 20000], ['ion_cell', 30000], ['frost_core', 45000], ['stardust_block', 54000], ['moonstone', 60000],
  ['star_core', 150000], ['moonstone_block', 540000], ['reactor_matrix', 600000], ['star_core_block', 1350000], ['reactor_block', 5400000]];
const crystalsTicks = r => 980 + Math.ceil(r / Math.max(1.6, r / 80)) + 420;

export async function tool(view) {
  await prep();
  let m = MODES[0], radius = m[4], points = 1, tier = 0;
  const out = el('div.tl-wrap');
  const radBox = el('div');
  const cv = el('canvas.tl-canvas', { width: 360, height: 360, style: { maxWidth: '360px', margin: '0 auto' }, 'aria-label': S('Чанки вокруг цели', 'The chunks around the target', 'Hedefin etrafındaki parçalar') });
  function drawRadius() { radBox.replaceChildren(slider(S('Радиус удара', 'Strike radius', 'Saldırı yarıçapı'), m[2], m[3], 1, radius, v => { radius = v; draw(); }, v => nf(v) + ' ' + S('бл.', 'bl.', 'bl.'))); }
  view.append(el('div.tl-card',
    chips(MODES.map(x => [x[0], S(...x[9]), x[8]]), m[0], v => { m = MODES.find(x => x[0] === v); radius = m[4]; drawRadius(); draw(); }, S('Режим:', 'Mode:', 'Mod:')),
    radBox,
    slider(S('Точек залпа', 'Salvo places', 'Salvo noktası'), 1, 6, 1, points, v => { points = v; draw(); }),
    chips([0, 1, 2, 3, 4].map(n => [n, String(n + 1)]), tier, v => { tier = v; draw(); }, S('Уровень реактора:', 'Reactor tier:', 'Reaktör seviyesi:'))), out);
  drawRadius();

  function draw() {
    const cost = Math.floor(m[1] * (0.6 + 0.4 * radius / m[4]));
    const total = cost + Math.floor(cost * 3 / 2) * (points - 1);
    const reach = radius * m[6], cr = reach / 16 + 1, chunks = Math.floor(Math.PI * cr * cr) * points;
    const ticks = m[7] ?? crystalsTicks(radius), secs = ticks / 20;
    const big = m[0] === 'crystals' || m[0] === 'needle' || m[0] === 'singularity' || radius >= 200;
    const cap = CAPACITY[tier], eff = 1 + 0.15 * tier, fills = Math.ceil(total / cap);
    const sentence = [el('b', S(...m[9])), S(` радиусом ${nf(radius)} стоит `, ` with a radius of ${nf(radius)} costs `, `, ${nf(radius)} yarıçapla `), el('b', nf(cost)), S(' энергии', ' energy', ' enerji'),
      points > 1 ? [S(`, а залп из ${points} точек — `, `, a salvo of ${points} places `, `, ${points} noktalı salvo `), el('b', nf(total))] : '',
      S(`; он перепишет ≈ ${nf(chunks)} чанков (до ${nf(Math.round(reach))} блоков от цели), сцена удара идёт ${nf(secs, 0)} с`, `; it rewrites ≈ ${nf(chunks)} chunks (up to ${nf(Math.round(reach))} blocks from the target), the strike scene lasts ${nf(secs, 0)} s`, `; ≈ ${nf(chunks)} parça yeniden yazılır, sahne ${nf(secs, 0)} sn sürer`),
      big ? S(' — и попросит подтверждения.', ', and it asks to be confirmed.', ' ve onay ister.') : '.',
      total > cap ? [' ', el('b', { style: { color: 'var(--red)' } }, S(`Реактору ${tier + 1} уровня не хватит: держит ${nf(cap)}.`, `A tier ${tier + 1} reactor cannot hold it: ${nf(cap)} at most.`, `${tier + 1}. seviye reaktör yetmez: en fazla ${nf(cap)}.`))] : ''];
    // the map: chunks (16 blocks) around the target, the touched circle
    const c = cv.getContext('2d'), W = 360, half = Math.max(reach * 1.15, 48);
    const k = W / (2 * half);
    c.fillStyle = '#120d29'; c.fillRect(0, 0, W, W);
    const step = 16 * k;
    if (step >= 3) { c.fillStyle = 'rgba(177,140,255,.16)'; for (let x = (W / 2) % step; x < W; x += step) c.fillRect(Math.round(x), 0, 1, W); for (let y = (W / 2) % step; y < W; y += step) c.fillRect(0, Math.round(y), W, 1); }
    c.globalAlpha = 0.28; c.fillStyle = m[5]; c.beginPath(); c.arc(W / 2, W / 2, reach * k, 0, 7); c.fill(); c.globalAlpha = 1;
    c.strokeStyle = m[5]; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(W / 2, W / 2, radius * k, 0, 7); c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; c.beginPath(); c.arc(W / 2, W / 2, reach * k, 0, 7); c.stroke();
    c.fillStyle = '#ff5c7a'; c.fillRect(W / 2 - 3, W / 2 - 3, 6, 6);
    c.font = '11px "Golos Text", sans-serif'; c.fillStyle = '#d4cdf6';
    c.fillText(S(`пунктир — радиус ${nf(radius)}`, `dashes: radius ${nf(radius)}`, `kesikli: yarıçap ${nf(radius)}`), 8, 16);
    c.fillText(S(`пятно — до ${nf(Math.round(reach))} бл. (≈ ${nf(Math.floor(Math.PI * cr * cr))} чанков)`, `the patch: up to ${nf(Math.round(reach))} bl. (≈ ${nf(Math.floor(Math.PI * cr * cr))} chunks)`, `leke: ${nf(Math.round(reach))} blok`), 8, 32);
    if (step >= 3) c.fillText(S('клетка — чанк 16×16', 'a cell is a 16×16 chunk', 'kare: 16×16 parça'), 8, W - 8);
    const fuels = el('div.tl-needs', ...FUELS.map(([id, e]) => need(id, Math.ceil(total / Math.floor(e * eff)))));
    out.replaceChildren(result(m[8], ...sentence),
      el('div.tl-cols',
        el('div.tl-card', cv),
        el('div.tl-card', el('div.tl-stats',
          el('div.tl-stat', el('small', S('Энергия на удар', 'Energy per strike', 'Saldırı başına enerji')), el('b', nf(cost))),
          el('div.tl-stat', el('small', S('Весь залп', 'The whole salvo', 'Tüm salvo')), el('b', nf(total)), el('small', points > 1 ? S('каждая лишняя точка ×1,5', 'each further place ×1.5', 'her ek nokta ×1,5') : S('одна точка', 'one place', 'tek nokta'))),
          el('div.tl-stat', el('small', S('Реактор держит', 'The reactor holds', 'Reaktör tutar')), el('b', nf(cap)), el('small', fills > 1 ? S(`нужно ${fills} зарядки`, `${fills} fills needed`, `${fills} dolum`) : S('хватит', 'enough', 'yeter'))),
          el('div.tl-stat', el('small', S('Сцена удара', 'The strike scene', 'Saldırı sahnesi')), el('b', nf(secs, 0) + ' ' + S('с', 's', 'sn')))),
          el('h3', { style: { margin: '14px 0 8px', fontSize: '16px' } }, S(`Топливо на весь залп (отдача ×${eff.toFixed(2)})`, `Fuel for the whole salvo (efficiency ×${eff.toFixed(2)})`, `Tüm salvo için yakıt (×${eff.toFixed(2)})`)), fuels)),
      src2(S('По ядру мода: CannonMode.java (стоимость, радиусы, сколько чанков задевает), Reactor.java (ёмкость, отдача +15 % за уровень), Fuels.java (энергия топлива), Timeline.java (длина сцены), CannonState (каждая лишняя точка залпа — в полтора раза дороже). Цель — не дальше 4000 блоков от пушки (настройка сервера).',
        'From the mod\'s core: CannonMode.java (cost, radii, the chunks touched), Reactor.java (capacity, +15 % efficiency a tier), Fuels.java (fuel energy), Timeline.java (the scene\'s length), CannonState (each further salvo place costs half again). The target is at most 4000 blocks from the cannon (a server setting).',
        'Modun çekirdeğinden: CannonMode, Reactor, Fuels, Timeline, CannonState.')));
  }
  draw();
}
