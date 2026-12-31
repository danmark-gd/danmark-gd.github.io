// The radiation dose (Radiation.java, RadMath.java, RadiationEffect.java): in the radiant wastes the dose grows every
// second by 10 / 20 / 30 / 40 (the field: the edge ... the heart of the wastes); from 1200 you get Radiation I, from 3600 II,
// from 7200 III (a fresh 6 s of it every second); outside it falls by 40 a second. Each piece proof against radiation
// (hazmat) and each level of Radiation Proof stops a quarter of the exposures; four quarters, the potion of radiation
// resistance or the full titan god set: nothing gets through. The radiation hurts 1 a hit (armor does not help), every 40 /
// 20 / 10 ticks of the effect. Here the seconds and ticks are played out many times, as the game does them.
import { el } from '../core.js';
import { S, nf, prep, chips, slider, result, src2, roman } from './ui.js';

const RATE = [10, 20, 30, 40], ONSET = 1200, STRONGER = 3600, STRONGEST = 7200, ITEMS = 3600;
const FIELDS = [['Край пустошей', 'The edge of the wastes', 'Çorakların kenarı'], ['Пустоши', 'The wastes', 'Çoraklar'], ['Глубже', 'Deeper in', 'Daha derin'], ['Самое сердце', 'The very heart', 'Tam kalbi']];

export async function tool(view) {
  await prep();
  let field = 1, mins = 5, prot = 0, shield = 'none';
  const out = el('div.tl-wrap');
  const cv = el('canvas.tl-canvas', { width: 640, height: 220, style: { background: 'var(--surface-2)' }, 'aria-label': S('График дозы и урона', 'The dose and damage chart', 'Doz ve hasar grafiği') });
  view.append(el('div.tl-card',
    chips(FIELDS.map((f, i) => [i, S(...f), ['radiant_grass_block', 'radiant_crust', 'radioactive_rock', 'rad_crystal'][i]]), field, v => { field = v; draw(); }, S('Где:', 'Where:', 'Nerede:')),
    slider(S('Сколько минут', 'How many minutes', 'Kaç dakika'), 1, 15, 1, mins, v => { mins = v; draw(); }, v => v + ' ' + S('мин', 'min', 'dk')),
    chips([0, 1, 2, 3, 4].map(n => [n, String(n), n ? 'hazmat_chestplate' : null]), prot, v => { prot = v; draw(); }, S('Частей химзащиты (или уровней «Защиты от радиации»):', 'Hazmat pieces (or Radiation Proof levels):', 'Hazmat parçası:')),
    chips([['none', S('Ничего', 'Nothing', 'Hiçbiri')], ['potion', S('Зелье защиты от радиации', 'Radiation resistance potion', 'Radyasyon direnci iksiri'), '@potion:#aaec54'], ['god', S('Полная броня бога титанов', 'The full titan god set', 'Tam titan tanrısı takımı'), 'titan_god_chestplate']], shield, v => { shield = v; draw(); }, S('Ещё:', 'Also:', 'Ayrıca:'))),
    out);

  // one walk in the wastes, tick by tick: [hp lost by each second], the first second with radiation
  function walk(secs, r) {
    let dose = 0, amp = -1, dur = 0, lost = 0, first = -1;
    const lostAt = new Float32Array(secs + 1);
    for (let s = 0; s < secs; s++) {
      dose += RATE[field];
      if (dose >= ONSET && shield === 'none' && prot < 4 && !(prot > 0 && Math.floor(r() * 4) < prot)) {
        const a = dose >= STRONGEST ? 2 : dose >= STRONGER ? 1 : 0;
        amp = Math.max(amp, a); dur = 120;     // a fresh 6 s of it (the dose only grows in the wastes, so the level never drops)
        if (first < 0) first = s;
      }
      for (let k = 0; k < 20; k++) {
        if (dur > 0) { if (dur % Math.max(10, 40 >> amp) === 0) lost += 1; dur--; if (dur === 0) amp = -1; }
      }
      lostAt[s + 1] = lost;
    }
    return { lostAt, first };
  }
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  function draw() {
    const secs = mins * 60, runs = 300;
    seed = 7 + field * 101 + prot * 13 + mins;
    const avg = new Float32Array(secs + 1); let deaths = [], firsts = 0, firstN = 0;
    for (let i = 0; i < runs; i++) {
      const w = walk(secs, rnd);
      for (let s = 0; s <= secs; s++) avg[s] += w.lostAt[s] / runs;
      const d = w.lostAt.findIndex(v => v >= 20); if (d >= 0) deaths.push(d);
      if (w.first >= 0) { firsts += w.first; firstN++; }
    }
    const lost = avg[secs], rate = RATE[field];
    const tOn = ONSET / rate, t2 = STRONGER / rate, t3 = STRONGEST / rate, tItems = ITEMS / rate;
    const safe = shield !== 'none' || prot >= 4;
    deaths.sort((a, b) => a - b);
    const died = deaths.length / runs, med = deaths.length ? deaths[Math.floor(deaths.length / 2)] : null;
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
    const sentence = safe ? [S('Радиация до тебя не дойдёт: ', 'Radiation will not reach you: ', 'Radyasyon sana ulaşmaz: '), el('b', shield === 'potion' ? S('зелье держит её, пока действует', 'the potion keeps it off while it lasts', 'iksir etkisi sürdükçe korur') : shield === 'god' ? S('полный комплект бога титанов защищает от неё', 'the full titan god set is immune to it', 'tam titan tanrısı takımı bağışıktır') : S('четыре четверти защиты — полная защита', 'four quarters of protection: full protection', 'dört çeyrek koruma: tam koruma')), '.']
      : [S(`За ${mins} мин здесь радиация начнётся через `, `In ${mins} min here radiation starts after `, `Burada ${mins} dk içinde radyasyon `), el('b', mmss(tOn)), S(`, II — через ${mmss(t2)}, III — через ${mmss(t3)}. `, `, II after ${mmss(t2)}, III after ${mmss(t3)}. `, ` sonra başlar, II ${mmss(t2)}, III ${mmss(t3)}. `),
        S('В среднем ты потеряешь ', 'On average you lose ', 'Ortalama kaybın: '), el('b', nf(lost / 2, 1) + ' ♥'),
        died > 0.05 ? [S(' — без лечения при 20 здоровья это смерть ', ': without healing, with 20 health, that is death ', ': iyileşmeden 20 canla ölüm '), el('b', died > 0.95 ? S(`на ${mmss(med)}`, `at ${mmss(med)}`, `${mmss(med)}`) : S(`в ${nf(died * 100)} % случаев`, `${nf(died * 100)} % of the time`, `%${nf(died * 100)} ihtimalle`))] : '',
        prot > 0 && prot < 4 ? S(`. Химзащита (${prot}/4) не спасает целиком: эффект держится 6 с, а из 4 облучений в среднем проходит ${4 - prot}.`, `. Partial hazmat (${prot}/4) is no full cure: the effect lasts 6 s and ${4 - prot} in 4 exposures get through.`, `. Kısmi hazmat (${prot}/4) tam korumaz: her 4 ışınlamadan ortalama ${4 - prot} tanesi geçer.`) : '.'];
    // the chart: the dose and the health lost over the minutes
    const c = cv.getContext('2d'), W = 640, H = 220, L = 40, B = 24;
    c.clearRect(0, 0, W, H);
    const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const ink = css('--muted') || '#888', lum = css('--lum') || '#aaec54', red = css('--red') || '#ff5c7a', violet = css('--violet') || '#b18cff';
    const X = s => L + (W - L - 10) * s / secs, maxDose = Math.max(STRONGEST * 1.15, rate * secs);
    c.font = '11px "Golos Text", sans-serif'; c.fillStyle = ink;
    for (let m = 0; m <= mins; m += Math.max(1, Math.round(mins / 8))) { c.fillText(m + ' ' + S('мин', 'min', 'dk'), X(m * 60) - 10, H - 6); c.fillRect(X(m * 60), H - B, 1, 4); }
    // the thresholds
    [[ONSET, 'I'], [STRONGER, 'II'], [STRONGEST, 'III']].forEach(([d, n]) => { const y = H - B - (H - B - 14) * d / maxDose; c.fillStyle = 'rgba(156,255,58,.25)'; c.fillRect(L, y, W - L - 10, 1); c.fillStyle = ink; c.fillText(n, 8, y + 4); });
    c.strokeStyle = violet; c.lineWidth = 2; c.beginPath();
    for (let s = 0; s <= secs; s += 5) { const d = Math.min(maxDose, safe ? rate * s : rate * s), y = H - B - (H - B - 14) * d / maxDose; s ? c.lineTo(X(s), y) : c.moveTo(X(s), y); }
    c.stroke();
    if (!safe) {
      const maxL = Math.max(20, avg[secs]);
      c.strokeStyle = red; c.lineWidth = 3; c.beginPath();
      for (let s = 0; s <= secs; s += 5) { const y = H - B - (H - B - 14) * avg[s] / maxL; s ? c.lineTo(X(s), y) : c.moveTo(X(s), y); }
      c.stroke();
      const y20 = H - B - (H - B - 14) * 20 / maxL; c.setLineDash([4, 4]); c.strokeStyle = red; c.lineWidth = 1; c.beginPath(); c.moveTo(L, y20); c.lineTo(W - 10, y20); c.stroke(); c.setLineDash([]);
      c.fillStyle = red; c.fillText(S('20 здоровья', '20 health', '20 can'), W - 90, y20 - 4);
    }
    c.fillStyle = violet; c.fillText(S('доза', 'dose', 'doz'), L + 4, 14); c.fillStyle = red; if (!safe) c.fillText(S('потеряно здоровья', 'health lost', 'kaybedilen can'), L + 50, 14);
    out.replaceChildren(result(safe ? 'hazmat_helmet' : 'rad_crystal', ...sentence), el('div.tl-card', cv,
      el('div.tl-stats', { style: { marginTop: '10px' } },
        el('div.tl-stat', el('small', S('Доза в секунду', 'Dose a second', 'Saniyede doz')), el('b', String(rate))),
        el('div.tl-stat', el('small', S('Радиация I / II / III', 'Radiation I / II / III', 'Radyasyon I / II / III')), el('b', `${mmss(tOn)} · ${mmss(t2)} · ${mmss(t3)}`)),
        el('div.tl-stat', el('small', S('Вещи в инвентаре заразятся', 'Your items get radioactive', 'Eşyaların radyoaktif olur')), el('b', prot >= 4 || shield === 'god' ? S('нет', 'never', 'asla') : S('с ', 'from ', '') + mmss(tItems))),
        el('div.tl-stat', el('small', S('Доза уйдёт вне пустошей за', 'The dose wears off outside in', 'Doz dışarıda biter')), el('b', mmss(rate * secs / 40))))),
      src2(S('По коду мода: доза растёт раз в секунду на 10 / 20 / 30 / 40 по силе поля и падает на 40 вне пустошей; радиация I — с 1200, II — с 3600, III — с 7200; урон 1 за удар эффекта, броня не помогает. Считается 300 прогулок по тикам; голод и естественное лечение не учтены.',
        'From the mod\'s code: the dose grows once a second by 10 / 20 / 30 / 40 by the field and falls by 40 outside; radiation I from 1200, II from 3600, III from 7200; 1 damage a hit of the effect, armor does not help. 300 walks are played out tick by tick; hunger and natural healing are not counted.',
        'Modun kodundan: doz saniyede alana göre 10/20/30/40 artar. 300 yürüyüş tik tik hesaplanır.')));
  }
  draw();
}
