// Games and tools: quizzes and puzzles on the mod's real data, calculators on the numbers of its code, a pixel editor, Morse.
import { el, t, L, lang, data, store, toast, achieve, shuffle, pick, clamp, thing, slot, css, isDark, copyText } from '../core.js';
import { beep, found } from '../eggs.js';
import { best, setBest } from './arcade.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const roman = n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || String(n);
const cmpVer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };

import { GAMES, CATS, gameById } from '../gamelist.js';
import { playerHead, nick, setNick, face } from '../sprites.js';
import { sfx } from '../audio.js';

export async function hub(view) {
  const b = store.get('best', {}), played = new Set(store.get('played', []));
  const fresh = new Set(['g1', 'g2', 'g3', 'tool']);
  const card = g => el('a.game-card', { href: '#/play/' + g.id },
    el('img', { src: `img/icon/${g.icon}.png`, alt: '' }), el('b', S(...g.name)), el('span', S(...g.desc)),
    b[g.id] != null ? el('small.muted', `${t('game.best')}: ${b[g.id]}` + (g.goal != null ? ` · ${S('цель', 'goal', 'hedef')} ${g.goal}` : '')) : (g.goal != null ? el('small.muted', `${S('Цель', 'Goal', 'Hedef')}: ${g.goal}`) : null),
    store.get('ach', {})['g_' + g.id] ? el('span.goal-done', { title: S('Цель выполнена', 'Goal reached', 'Hedefe ulaşıldı') }, '★') : fresh.has(g.kind) && g.id !== 'hammer' && !played.has(g.id) ? el('span.new', S('НОВОЕ', 'NEW', 'YENİ')) : null);
  // your head in the games: your Minecraft nickname (its skin is loaded by your browser from mc-heads.net)
  const head = el('img', { alt: '' });
  const showHead = () => { const c = playerHead(); head.src = c.toDataURL(); setTimeout(() => { try { head.src = playerHead().toDataURL(); } catch (e) { /* the skin site refused: keep the cosmonaut */ } }, 1500); };
  const input = el('input', { value: nick(), placeholder: S('Ник в Minecraft', 'Minecraft nickname', 'Minecraft takma adı'), maxlength: 16, 'aria-label': S('Ник в Minecraft', 'Minecraft nickname', 'Minecraft takma adı') });
  const save = el('button.btn.small', { type: 'button', onclick: () => { const n = setNick(input.value); input.value = n; showHead(); if (n) achieve('skin'); } }, S('Сохранить', 'Save', 'Kaydet'));
  showHead();
  const total = GAMES.filter(g => g.cat !== 'tools').length, tools = GAMES.length - total;
  const ruN = (n, a, b, c) => { const x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 10 || y >= 20) ? b : c; };
  view.append(el('h1', t('games.title')), el('p.lead', t('games.lead')),
    el('p.games-count', S(`${total} ${ruN(total, 'игра', 'игры', 'игр')} и ${tools} ${ruN(tools, 'инструмент', 'инструмента', 'инструментов')} · сыграно ${played.size}`, `${total} games and ${tools} tools · played ${played.size}`, `${total} oyun ve ${tools} araç · oynanan ${played.size}`)),
    el('div.skin-row', head, input, save, el('small.muted', S('Твоя голова будет в играх. Без ника — наш космонавт.', 'Your head will be in the games. No nickname: our cosmonaut.', 'Kafan oyunlarda olacak. Takma ad yoksa: astronotumuz.'))));
  view.append(el('div.games', el('a.game-card', { href: '#/world' }, el('img', { src: 'img/icon/cannon.png', alt: '' }), el('b', S('Космический мир', 'Cosmic World', 'Kozmik Dünya')),
    el('span', S('Большая песочница в духе Майнкрафта прямо в браузере: копай, строй, крафти, мобы мода, пушкой — на Луну.', 'A big Minecraft-style sandbox right in the browser: dig, build, craft, the mod\'s mobs, the cannon to the Moon.', 'Tarayıcıda büyük bir kum havuzu: kaz, inşa et, modun yaratıkları, topla Ay\'a.')))));
  for (const [cat, name] of CATS) {
    const list = GAMES.filter(g => g.cat === cat);
    if (!list.length) continue;
    view.append(el('div.shelf', el('h2', S(...name)), el('small', String(list.length))), el('div.games', list.map(card)));
  }
}

export async function game(view, id) {
  const g = gameById(id);
  if (!g) { location.hash = '#/play'; return; }
  view.append(el('div.row', el('a.chip', { href: '#/play' }, t('games.title'))), el('h1', S(...g.name)), el('p.lead', S(...g.desc)));
  const local = { quiz, who, memory, craft, calc, pixel, morse };
  if (g.kind === 'play') { const r = local[id](view); import('../life.js').then(l => l.gamePlayed(id)); return r; }
  if (g.kind === 'arcade') { const arcade = await import('./arcade.js'); return ({ cannon: arcade.cannon, glove: arcade.glove, meteors: arcade.starfall })[id](view, g); }
  if (g.kind === 'tool') { const m = await import(`../tools/${id}.js`); import('../life.js').then(l => l.gamePlayed(id)); return m.tool(view, g); }
  const m = await import(`../games/${g.kind}.js`);
  return m[id](view, g);
}

const plainSlot = async id => { const info = await thing(id); return slot(info ? { ...info, link: null } : null); };
async function gridOf(grid) {
  const cells = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const id = grid[y] && grid[y][x]; cells.push(id ? await plainSlot(id) : slot(null)); }
  return el('div.grid', cells);
}

// ===================================================================== quiz
async function quiz(view) {
  const [it, w, recipes] = await Promise.all([data('items'), data('world'), data('recipes')]);
  const all = Object.values(it.items);
  const byId = id => it.items[id];
  const key = x => 'cosmiccannon:' + x.id;
  const img = x => `img/icon/${x.id}.png`;
  const opt = (x, right) => ({ label: L(x.name), img: img(x), right });
  const makers = {
    async recipe() {
      const rs = recipes.filter(r => r.type === 'crafting_shaped' && byId(r.out) && r.grid && r.grid.flat().every(c => !c || !c.startsWith('#')) && new Set(r.grid.flat().filter(Boolean)).size > 1);
      const r = pick(rs), out = byId(r.out);
      const others = shuffle(all.filter(x => x.block === out.block && x.id !== out.id && x.kind === out.kind)).slice(0, 3);
      if (others.length < 3) return null;
      return { q: S('Что получится по этому рецепту?', 'What does this recipe make?', 'Bu tarif ne yapar?'),
        extra: el('div.craft', await gridOf(r.grid), el('div.arrow'), el('div.slot', el('b', '?'))), opts: shuffle([opt(out, true), ...others.map(x => opt(x, false))]) };
    },
    since() {
      const pool = all.filter(x => x.since && cmpVer(x.since, '2.3.0') >= 0);
      const x = pick(pool);
      const vs = shuffle([...new Set(pool.map(v => v.since))].filter(v => v !== x.since)).slice(0, 3).concat(x.since).sort(cmpVer);
      return { q: S(`В какой версии мода появилось «${L(x.name)}»?`, `In which version of the mod did “${L(x.name)}” appear?`, `“${L(x.name)}” modun hangi sürümünde geldi?`),
        extra: el('div.slot.big', el('img', { src: img(x), alt: '' })), opts: vs.map(v => ({ label: 'Beta ' + v, right: v === x.since })) };
    },
    drops() {
      const mobs = Object.values(w.mobs).filter(m => m.name && (m.drops || []).some(d => byId(d)));
      const m = pick(mobs);
      const right = byId(pick(m.drops.filter(d => byId(d))));
      const others = shuffle(all.filter(x => !x.block && !m.drops.includes(key(x)) && x.kind === right.kind)).slice(0, 3);
      if (others.length < 3) return null;
      return { q: S(`Что выпадает из моба «${L(m.name)}»?`, `What does the ${L(m.name)} drop?`, `${L(m.name)} ne düşürür?`),
        extra: m.egg ? el('div.slot.big', el('img', { src: `img/icon/${m.egg.slice(13)}.png`, alt: '' })) : null, opts: shuffle([opt(right, true), ...others.map(x => opt(x, false))]) };
    },
    enchant() {
      const e = pick(Object.values(w.enchants).filter(x => x.max));
      const top = Math.max(5, e.max);
      const nums = shuffle(Array.from({ length: top }, (_, i) => i + 1).filter(n => n !== e.max)).slice(0, 3).concat(e.max).sort((a, b) => a - b);
      return { q: S(`Сколько уровней у чары «${L(e.name)}»?`, `How many levels does the ${L(e.name)} enchantment have?`, `${L(e.name)} büyüsünün kaç seviyesi var?`),
        extra: null, opts: nums.map(n => ({ label: roman(n), right: n === e.max })) };
    },
    adv() {
      const advs = Object.values(w.advancements).filter(a => a.title && a.desc);
      const a = pick(advs);
      const others = shuffle(advs.filter(x => x !== a && L(x.desc) !== L(a.desc))).slice(0, 3);
      return { q: S(`Как получить достижение «${L(a.title)}»?`, `How do you get the advancement “${L(a.title)}”?`, `“${L(a.title)}” başarımı nasıl alınır?`),
        extra: null, opts: shuffle([a, ...others]).map(x => ({ label: L(x.desc), right: x === a })) };
    },
    tip() {
      const pool = all.filter(x => x.tip && L(x.tip).length > 14 && !L(x.tip).toLowerCase().includes(L(x.name).toLowerCase().split(' ')[0].slice(0, 5)));
      const x = pick(pool);
      const others = shuffle(all.filter(o => o.kind === x.kind && o.id !== x.id && o.block === x.block)).slice(0, 3);
      if (others.length < 3) return null;
      return { q: S('Какой предмет так описан в игре?', 'Which item has this description in the game?', 'Oyunda bu açıklama hangi eşyanın?'),
        extra: el('blockquote.quiz-tip', L(x.tip)), opts: shuffle([opt(x, true), ...others.map(o => opt(o, false))]) };
    },
    ore() {
      const bs = Object.values(w.biomes).filter(b => (b.ores || []).length);
      const b = pick(bs);
      const has = new Set(b.ores.map(o => o.ore));
      const pool = [...new Set(bs.flatMap(x => x.ores.map(o => o.ore)))].filter(o => !has.has(o) && byId(o));
      if (pool.length < 3) return null;
      const right = byId(pick([...has].filter(o => byId(o))));
      return { q: S(`Какая руда есть в биоме «${L(b.name)}»?`, `Which ore is found in the ${L(b.name)}?`, `${L(b.name)} biyomunda hangi cevher var?`),
        extra: null, opts: shuffle([opt(right, true), ...shuffle(pool).slice(0, 3).map(o => opt(byId(o), false))]) };
    },
  };
  // 17.12.2026, the «изюминка»: a titan golem hosts the quiz and pulls faces; every question runs on a 20-second clock (the
  // faster, the more points: 100 + 5 a second left), answers in a row multiply them (×1.5 from 3, ×2 from 5), and two
  // jokers save you once a game: 50/50 and a hint (the hinted answer gives half). The record is the points; 8 right of 10
  // still earns the quiz's own achievement.
  const order = shuffle(['recipe', 'recipe', 'since', 'since', 'drops', 'enchant', 'adv', 'tip', 'tip', 'ore']);
  const meta = gameById('quiz'), TIME = 20;
  const faceCv = el('canvas', { width: 64, height: 64, style: { width: '64px', height: '64px', imageRendering: 'pixelated', borderRadius: '8px', background: '#1b1536', flex: 'none' } });
  const say = el('p', { style: { margin: 0, fontSize: '15px' } }), clock = el('div', { style: { height: '12px', marginTop: '6px', background: 'var(--slot)', borderRadius: '6px', overflow: 'hidden' } },
    el('i', { style: { display: 'block', height: '100%', width: '100%', background: 'linear-gradient(90deg, var(--lum), var(--gold-bright))', transition: 'width .1s linear' } }));
  const host = el('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', margin: '8px 0 10px', maxWidth: '640px' } }, faceCv, el('div', { style: { flex: 1, minWidth: 0 } }, say, clock));
  const box = el('div.quiz'), hudBox = el('div.hud'), jokers = el('div.row', { style: { gap: '8px', margin: '0 0 10px' } });
  view.append(hudBox, host, jokers, box);
  let i = 0, score = 0, right = 0, streak = 0, bestStreak = 0, used = { half: false, hint: false }, timer = 0, alive = true;
  const mult = () => (streak >= 5 ? 2 : streak >= 3 ? 1.5 : 1);
  function mood(m, line) {
    const fc = face('titan_golem', m), g = faceCv.getContext('2d');
    const paint = () => { g.imageSmoothingEnabled = false; g.clearRect(0, 0, 64, 64); g.drawImage(fc, 0, 0, 64, 64); };
    paint(); setTimeout(paint, 300);
    if (line) say.textContent = line;
  }
  function hud() {
    hudBox.replaceChildren(el('div', el('span', S('Вопрос', 'Question', 'Soru') + ': '), `${Math.min(i + 1, order.length)} / ${order.length}`), el('div', el('span', t('game.score') + ': '), score),
      el('div', el('span', S('Подряд', 'In a row', 'Art arda') + ': '), streak + (mult() > 1 ? ` (×${mult()})` : '')), el('div', el('span', t('game.best') + ': '), best('quiz') ?? '—'));
  }
  async function next() {
    clearInterval(timer);
    if (!alive) return;
    if (i >= order.length) return finish();
    let q = null, tries = 0;
    while (!q && tries++ < 8) q = await makers[tries > 1 ? pick(Object.keys(makers)) : order[i]]();
    if (!alive) return;
    hud();
    let left = TIME, done = false, hinted = false;
    const nextBtn = el('button.btn.lum', { hidden: true, onclick: () => { i++; next(); } }, i === order.length - 1 ? S('Итог', 'Result', 'Sonuç') : S('Дальше', 'Next', 'Sonraki'));
    const answers = el('div.quiz-a', q.opts.map(o => el('button', { onclick: e => answer(e.currentTarget, o) }, o.img ? el('img', { src: o.img, alt: '' }) : null, o.label)));
    const joker = (key, label, icon, use) => el('button.btn.small.ghost', { type: 'button', 'data-joker': key, disabled: used[key] || null, style: used[key] ? { opacity: '.4' } : null, onclick: e => { if (used[key] || done) return; used[key] = true; e.currentTarget.disabled = true; e.currentTarget.style.opacity = '.4'; sfx('power'); use(); } },
      el('img', { src: `img/icon/${icon}.png`, alt: '' }), label);
    jokers.replaceChildren(
      joker('half', '50/50', 'metal_detector', () => { let k = 0; [...answers.children].forEach((b, n) => { if (!q.opts[n].right && k < q.opts.length - 2) { b.disabled = true; b.style.opacity = '.35'; k++; } }); mood(5, S('Убрал два лишних. Дальше сам!', 'Two wrong ones gone. Your turn!', 'İki yanlış gitti. Sıra sende!')); }),
      joker('hint', S('Подсказка', 'Hint', 'İpucu'), 'titanchik', () => { hinted = true; [...answers.children].forEach((b, n) => { if (q.opts[n].right) b.style.boxShadow = '0 0 0 3px var(--gold-bright)'; }); mood(6, S('Psst… вот этот. Но очков будет вдвое меньше.', 'Psst… this one. But half the points.', 'Psst… bu. Ama puanın yarısı.')); }));
    mood(0, S(`Вопрос ${i + 1}. Время пошло!`, `Question ${i + 1}. The clock is running!`, `Soru ${i + 1}. Süre başladı!`));
    const bar = clock.firstChild;
    bar.style.width = '100%'; bar.style.transition = 'none';
    timer = setInterval(() => {
      if (!alive || !box.isConnected) { clearInterval(timer); return; }
      left = Math.max(0, left - 0.1);
      bar.style.width = (left / TIME * 100) + '%';
      bar.style.background = left < 5 ? 'var(--red)' : 'linear-gradient(90deg, var(--lum), var(--gold-bright))';
      if (left < 5 && Math.abs(left - Math.round(left)) < 0.05 && left > 0.5) sfx('tick');
      if (left <= 0) answer(null, null);
    }, 100);
    function answer(btn, o) {
      if (done) return;
      done = true; clearInterval(timer);
      [...answers.children].forEach((b, k) => { b.disabled = true; if (q.opts[k].right) b.classList.add('right'); });
      if (o && o.right) {
        right++; streak++; bestStreak = Math.max(bestStreak, streak);
        const pts = Math.round((100 + 5 * Math.ceil(left)) * mult() * (hinted ? 0.5 : 1));
        score += pts; sfx('coin');
        mood(streak >= 5 ? 6 : 4, S(`Верно! +${pts}`, `Right! +${pts}`, `Doğru! +${pts}`) + (mult() > 1 ? ` (×${mult()})` : '') + (streak === 3 || streak === 5 ? S(' — серия!', ' — a streak!', ' — seri!') : ''));
      } else {
        if (btn) btn.classList.add('wrong');
        streak = 0; sfx('error');
        mood(o ? 3 : 1, o ? S('Мимо… Правильный ответ подсвечен.', 'A miss… The right answer is lit.', 'Iska… Doğru cevap işaretli.') : S('Время вышло!', 'Time is up!', 'Süre doldu!'));
      }
      hud();
      nextBtn.hidden = false; nextBtn.focus({ preventScroll: true });
    }
    box.replaceChildren(...[el('p.quiz-q', q.q), q.extra, answers, el('p', nextBtn)].filter(Boolean));
  }
  function finish() {
    jokers.replaceChildren();
    clock.firstChild.style.width = '0%';
    const rec = setBest('quiz', score);
    if (right >= 8) achieve('quiz');
    if (meta && meta.goal != null && score >= meta.goal) import('../life.js').then(l => l.goalReached('quiz'));
    sfx(right >= 8 ? 'win' : 'lose');
    const line = right === 10 ? S('Безупречно. Титанчик бы позавидовал.', 'Flawless. Titanchik would be jealous.', 'Kusursuz. Titançik kıskanırdı.')
      : right >= 8 ? S('Ты знаешь мод отлично.', 'You know the mod very well.', 'Modu çok iyi biliyorsun.')
        : right >= 5 ? S('Неплохо! В вики есть ответы на всё остальное.', 'Not bad! The wiki has the answers to the rest.', 'Fena değil! Gerisinin cevapları vikide.')
          : S('Загляни в справочник и попробуй ещё раз.', 'Have a look at the guide and try again.', 'Rehbere bir göz at ve tekrar dene.');
    mood(right >= 8 ? 6 : right >= 5 ? 4 : 3, line);
    hud();
    box.replaceChildren(el('p.quiz-q', `${score} ${S('очков', 'points', 'puan')}`), el('p', S(`Верных ответов: ${right} из ${order.length}, лучшая серия: ${bestStreak}.`, `Right answers: ${right} of ${order.length}, best streak: ${bestStreak}.`, `Doğru: ${right} / ${order.length}, en iyi seri: ${bestStreak}.`)),
      rec ? el('p.small', S('Новый рекорд!', 'A new best!', 'Yeni rekor!')) : '', meta && meta.goal != null ? el('p.small.muted', S(`Цель: ${meta.goal} очков`, `Goal: ${meta.goal} points`, `Hedef: ${meta.goal} puan`)) : '',
      el('button.btn.lum', { onclick: () => { i = 0; score = 0; right = 0; streak = 0; bestStreak = 0; used = { half: false, hint: false }; order.splice(0, order.length, ...shuffle(order)); next(); } }, t('game.again')));
  }
  next();
  return () => { alive = false; clearInterval(timer); };
}

// ===================================================================== who is it: silhouettes of the real models
const WHO = ['titan_golem', 'little_titan', 'meteor_thrower', 'radioactive_zombie', 'irradiated_brute', 'wastes_stalker', 'frost_skeleton',
  'radioactive_creeper', 'radioactive_spider', 'radioactive_rat', 'glowhorn', 'temple_guardian', 'void_tyrant'];
async function who(view) {
  const w = await data('world');
  const { THREE, stage, loadModel, buildCreature } = await import('../mc3d.js');
  const name = id => L((w.mobs[id] || {}).name) || id;
  const canvas = el('canvas', { role: 'img', 'aria-label': S('Силуэт моба', 'A mob\'s silhouette', 'Yaratık silüeti') });
  const box = el('div.stage.who', canvas);
  const hudBox = el('div.hud'), answers = el('div.quiz-a'), after = el('p');
  view.append(hudBox, box, answers, after);
  const st = stage(canvas);
  const ro = new ResizeObserver(() => st.resize()); ro.observe(box);
  // 17.12.2026, the «изюминка»: the camera starts right up against one part of the mob and pulls back over 10 seconds;
  // the sooner you name it, the more points (10 down to 1), three right in a row double them. The record is the points.
  const order = shuffle(WHO).slice(0, 8), ZOOM = 10000;
  let i = 0, score = 0, named = 0, streak = 0, mob = null, revealed = false, alive = true, t0 = performance.now(), roundAt = 0, cam = null;
  const nRight = () => { named++; };
  const worth = () => Math.max(1, Math.ceil(10 * (1 - Math.min(1, (performance.now() - roundAt) / ZOOM))));
  const potHud = el('b');
  function hudLine() {
    hudBox.replaceChildren(el('div', el('span', S('Моб', 'Mob', 'Yaratık') + ': '), `${Math.min(i + 1, order.length)} / ${order.length}`), el('div', el('span', t('game.score') + ': '), score),
      el('div', el('span', S('Подряд', 'In a row', 'Art arda') + ': '), streak + (streak >= 3 ? ' (×2)' : '')), el('div', el('span', S('Сейчас стоит', 'Worth now', 'Şu an değeri') + ': '), potHud));
  }
  async function round() {
    if (i >= order.length) return finish();
    revealed = false;
    const id = order[i];
    hudLine();
    if (mob) { st.scene.remove(mob.root); mob.dispose(); mob = null; }
    const m = await buildCreature(await loadModel(id));
    if (!alive) return;
    mob = m;
    const ink = new THREE.Color(css('--ink') || '#eeeaff');
    mob.root.traverse(o => {
      if (!o.isMesh) return;
      o.userData.orig = o.material;
      if (o.material.userData && o.material.userData.glow) { o.visible = false; return; }
      // one flat colour; the texture gives only its holes (alpha), as a shadow would
      const sil = new THREE.MeshBasicMaterial({ color: ink, map: o.material.map, alphaTest: 0.1, side: THREE.DoubleSide });
      sil.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n\tdiffuseColor.a *= texture2D( map, vMapUv ).a;\n#endif'); };
      sil.customProgramCacheKey = () => 'silhouette';
      o.material = sil;
    });
    st.scene.add(mob.root);
    const h = mob.height(), dist = (h * 1.05 / 2) / Math.tan(st.camera.fov * Math.PI / 360) + h * 0.25;
    // a close look at a random part first (the head, the middle or the legs), then the whole mob
    cam = { h, dist, fy: h * (0.15 + Math.random() * 0.75), fx: (Math.random() * 2 - 1) * h * 0.12 };
    st.camera.position.set(cam.fx, cam.fy, dist * 0.33); st.camera.lookAt(cam.fx, cam.fy, 0);
    roundAt = performance.now();
    const opts = shuffle([id, ...shuffle(WHO.filter(x => x !== id)).slice(0, 3)]);
    answers.replaceChildren(...opts.map(o => el('button', { onclick: e => answer(e.currentTarget, o === id, opts, id) }, name(o))));
    after.replaceChildren();
  }
  function answer(btn, right, opts, id) {
    if (revealed) return;
    revealed = true;
    [...answers.children].forEach((b, k) => { b.disabled = true; if (opts[k] === id) b.classList.add('right'); });
    let pts = 0;
    if (right) { streak++; pts = worth() * (streak >= 3 ? 2 : 1); score += pts; nRight(); sfx('coin'); }
    else { streak = 0; btn.classList.add('wrong'); sfx('error'); }
    mob.root.traverse(o => { if (o.isMesh && o.userData.orig) { o.material.dispose(); o.material = o.userData.orig; o.visible = true; } });
    if (mob.hasFace) mob.mood(right ? 2 : 7);
    hudLine();
    potHud.textContent = right ? '+' + pts : '0';
    after.replaceChildren(el('button.btn.lum', { onclick: () => { i++; round(); } }, i === order.length - 1 ? S('Итог', 'Result', 'Sonuç') : S('Дальше', 'Next', 'Sonraki')), ' ',
      el('a.btn.ghost.small', { href: '#/workshop/' + id }, S('Покрутить в мастерской', 'Turn it in the workshop', 'Atölyede çevir')));
  }
  function finish() {
    const rec = setBest('who', score), meta = gameById('who');
    if (meta && meta.goal != null && score >= meta.goal) import('../life.js').then(l => l.goalReached('who'));
    sfx(score >= (meta && meta.goal || 60) ? 'win' : 'lose');
    answers.replaceChildren();
    after.replaceChildren(el('p.quiz-q', `${score} ${S('очков', 'points', 'puan')}`), el('p', S(`Узнано мобов: ${named} из ${order.length}.`, `Mobs named: ${named} of ${order.length}.`, `Bilinen: ${named} / ${order.length}.`) + (rec ? ' ' + S('Новый рекорд!', 'A new best!', 'Yeni rekor!') : '')),
      el('button.btn.lum', { onclick: () => { i = 0; score = 0; named = 0; streak = 0; order.splice(0, 8, ...shuffle(WHO).slice(0, 8)); round(); } }, t('game.again')));
  }
  function frame(now) {
    if (!alive) return;
    if (mob && cam && !revealed) {
      // the camera pulls back from the close look to the whole mob
      const k = Math.min(1, (now - roundAt) / ZOOM), e = k * k * (3 - 2 * k);
      const y = cam.fy + (cam.h * 0.48 - cam.fy) * e, x = cam.fx * (1 - e);
      st.camera.position.set(x, cam.fy + (cam.h * 0.55 - cam.fy) * e, cam.dist * (0.33 + 0.67 * e)); st.camera.lookAt(x, y, 0);
      potHud.textContent = String(worth() * (streak >= 2 ? 2 : 1));
    }
    if (mob) mob.root.rotation.y = revealed ? (now - t0) / 1600 : 0.6 + Math.sin((now - t0) / 1400) * 0.9;
    st.renderer.render(st.scene, st.camera);
    requestAnimationFrame(frame);
  }
  st.resize();
  round();
  requestAnimationFrame(frame);
  return () => { alive = false; ro.disconnect(); if (mob) mob.dispose(); st.renderer.dispose(); try { st.renderer.forceContextLoss(); } catch (e) { /* fine */ } };
}

// ===================================================================== memory
// 17.12.2026, the «изюминка»: two special pairs. The metal detector, once found, shows every closed card for a moment; the
// radioactive creeper goes off if you open one and miss its twin: the closed cards shuffle. Pairs in a row are a streak.
// "The board of the day" is the same for everyone today (a seed from the date): compare your moves with a friend.
const seeded = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffleBy = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function memory(view) {
  const it = await data('items');
  const all = Object.values(it.items).filter(x => !x.block && x.icon !== false && x.id !== 'metal_detector' && x.id !== 'radioactive_creeper_spawn_egg').sort((a, b) => a.id.localeCompare(b.id));
  const DET = { id: 'metal_detector', special: 'det', name: (it.items['cosmiccannon:metal_detector'] || {}).name || 'Metal detector' };
  const CRP = { id: 'radioactive_creeper_spawn_egg', special: 'creeper', name: { ru: 'Радиоактивный крипер', en: 'Radioactive creeper', tr: 'Radyoaktif creeper' } };
  const today = new Date().toISOString().slice(0, 10);
  let mode = store.get('memory.mode', 'daily');
  const box = el('div.memory', { style: { position: 'relative' } }), hudBox = el('div.hud'), msg = el('p');
  const say = el('p', { 'aria-live': 'polite', style: { font: '400 11px/1.8 var(--f-pixel)', minHeight: '22px', margin: '4px 0 8px', color: 'var(--ink-2)' } });
  const modeBox = el('div.chips');
  view.append(modeBox, hudBox, say, box, msg, el('p.small.muted', S('Металлоискатель, когда найдёшь его пару, на миг покажет все закрытые карты. Крипер взрывается, если открыть его и не найти второго: закрытые карты перемешаются. «Карта дня» одинакова у всех сегодня.',
    'The metal detector, once its pair is found, shows every closed card for a moment. The creeper goes off if you open one and miss the other: the closed cards get shuffled. "The board of the day" is the same for everyone today.',
    'Metal dedektörü, çifti bulununca kapalı kartları bir an gösterir. Creeper\'ı açıp eşini bulamazsan patlar: kapalı kartlar karışır. "Günün tahtası" bugün herkes için aynı.')));
  let cards, open = [], moves = 0, found = 0, start = 0, timer = 0, streak = 0, bestStreak = 0, busy = false;
  function drawModes() {
    const d = store.get('memory.daily', {});
    modeBox.replaceChildren(...[['daily', S('Карта дня', 'Board of the day', 'Günün tahtası') + (d.date === today && d.best ? ` · ${S('лучшее', 'best', 'en iyi')} ${d.best}` : '')], ['free', S('Свободная игра', 'Free play', 'Serbest oyun')]].map(([k, n]) =>
      el('button.chip', { type: 'button', 'aria-pressed': String(mode === k), onclick: () => { mode = k; store.set('memory.mode', k); drawModes(); deal(); } }, n)));
  }
  function deal() {
    clearInterval(timer);
    const r = mode === 'daily' ? seeded([...today].reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7)) : Math.random;
    const pool = [...shuffleBy(all, r).slice(0, 10), DET, CRP];
    cards = shuffleBy([...pool, ...pool], r).map(x => ({ x, done: false }));
    open = []; moves = 0; found = 0; start = 0; streak = 0; bestStreak = 0; busy = false;
    box.replaceChildren(...cards.map((c, k) => {
      c.btn = el('button', { 'aria-label': S('Карта', 'Card', 'Kart') + ' ' + (k + 1), onclick: () => flip(c) },
        el('span.face.back', el('img', { src: 'img/icon/bunker_chest.png', alt: '', style: { width: '46%', imageRendering: 'pixelated', opacity: '.9' } })),
        el('span.face.front', { style: c.x.special === 'creeper' ? { background: 'color-mix(in srgb, #4caf50 30%, var(--slot))' } : c.x.special === 'det' ? { background: 'color-mix(in srgb, var(--gold-bright) 25%, var(--slot))' } : null },
          el('img', { src: `img/icon/${c.x.id}.png`, alt: L(c.x.name) })));
      return c.btn;
    }));
    msg.replaceChildren(); say.textContent = mode === 'daily' ? S(`Карта дня ${today}: у всех сегодня такая же.`, `The board of ${today}: everyone has the same today.`, `${today} tahtası: bugün herkeste aynı.`) : S('Новая раскладка.', 'A new layout.', 'Yeni dizilim.');
    hud();
  }
  function hud() {
    const sec = start ? Math.round((performance.now() - start) / 1000) : 0;
    hudBox.replaceChildren(el('div', el('span', t('game.moves') + ': '), moves), el('div', el('span', S('Пар', 'Pairs', 'Çift') + ': '), `${found} / 12`),
      el('div', el('span', S('Подряд', 'In a row', 'Art arda') + ': '), streak), el('div', el('span', t('game.time') + ': '), sec + ' ' + S('с', 's', 'sn')), el('div', el('span', t('game.best') + ': '), best('memory') ?? '—'));
  }
  function boom(a, b) {
    // the creeper goes off: the closed cards change places (their contents shuffle among the closed positions)
    busy = true;
    say.textContent = S('Ш-ш-ш… БУМ! Крипер перемешал закрытые карты.', 'Hsss… BOOM! The creeper shuffled the closed cards.', 'Tsss… BUM! Creeper kapalı kartları karıştırdı.');
    sfx('boom');
    box.classList.remove('egg-shake'); void box.offsetWidth; box.classList.add('egg-shake');
    const mine = cards;
    setTimeout(() => {
      if (cards !== mine) return;      // (1.0.0: dealt anew in these 0.9 s: the new board, the board of the day too, was shuffled)
      a.btn.classList.remove('open'); b.btn.classList.remove('open'); open = [];
      const closed = cards.filter(c => !c.done);
      const xs = shuffle(closed.map(c => c.x));
      closed.forEach((c, k) => { c.x = xs[k]; const im = c.btn.querySelector('.front img'), fr = c.btn.querySelector('.front'); im.src = `img/icon/${c.x.id}.png`; im.alt = L(c.x.name);
        fr.style.background = c.x.special === 'creeper' ? 'color-mix(in srgb, #4caf50 30%, var(--slot))' : c.x.special === 'det' ? 'color-mix(in srgb, var(--gold-bright) 25%, var(--slot))' : ''; });
      busy = false;
    }, 900);
  }
  function flip(c) {
    if (busy || c.done || open.includes(c) || open.length >= 2) return;
    if (!start) { start = performance.now(); timer = setInterval(hud, 1000); }
    c.btn.classList.add('open'); open.push(c);
    sfx('click');
    if (open.length < 2) { if (c.x.special === 'creeper') say.textContent = S('Ш-ш-ш… найди второго крипера!', 'Hsss… find the other creeper!', 'Tsss… öbür creeper\'ı bul!'); return; }
    moves++;
    const [a, b] = open;
    if (a.x === b.x) {
      a.done = b.done = true; a.btn.classList.add('done'); b.btn.classList.add('done'); open = []; found++;
      streak++; bestStreak = Math.max(bestStreak, streak);
      sfx(streak >= 3 ? 'power' : 'coin');
      if (a.x.special === 'det') {
        say.textContent = S('Металлоискатель! Смотри внимательно…', 'The metal detector! Look closely…', 'Metal dedektörü! Dikkatle bak…');
        busy = true;
        const closed = cards.filter(x => !x.done);
        closed.forEach(x => x.btn.classList.add('open'));
        setTimeout(() => { closed.forEach(x => x.btn.classList.remove('open')); busy = false; }, 1300);
      } else if (a.x.special === 'creeper') say.textContent = S('Криперы обезврежены!', 'The creepers are defused!', 'Creeperlar etkisiz!');
      else say.textContent = streak >= 2 ? S(`${streak} пары подряд!`, `${streak} pairs in a row!`, `Art arda ${streak} çift!`) : S('Пара!', 'A pair!', 'Çift!');
      if (found === 12) {
        clearInterval(timer);
        const rec = setBest('memory', moves, true), meta = gameById('memory');
        if (meta && meta.goal != null && moves <= meta.goal) import('../life.js').then(l => l.goalReached('memory'));
        let daily = '';
        if (mode === 'daily') { const d = store.get('memory.daily', {}); if (d.date !== today || !d.best || moves < d.best) { store.set('memory.daily', { date: today, best: moves }); daily = S(' Лучшее за сегодня!', ' Today\'s best!', ' Bugünün en iyisi!'); } drawModes(); }
        sfx('win');
        say.textContent = S(`Готово! Лучшая серия: ${bestStreak}.`, `Done! Best streak: ${bestStreak}.`, `Bitti! En iyi seri: ${bestStreak}.`);
        msg.replaceChildren(el('b', S(`Все пары за ${moves} ходов!`, `All pairs in ${moves} moves!`, `Tüm çiftler ${moves} hamlede!`)), rec ? ' ' + S('Новый рекорд!', 'A new best!', 'Yeni rekor!') : '', daily, ' ',
          el('button.btn.small.lum', { onclick: deal }, t('game.again')));
      }
    } else {
      streak = 0;
      if (a.x.special === 'creeper' || b.x.special === 'creeper') { boom(a, b); hud(); return; }
      say.textContent = S('Не пара.', 'Not a pair.', 'Çift değil.');
      setTimeout(() => { a.btn.classList.remove('open'); b.btn.classList.remove('open'); open = []; }, 750);
    }
    hud();
  }
  drawModes();
  deal();
  return () => clearInterval(timer);
}

// ===================================================================== crafting calculator
const PREFER = ['crafting_shaped', 'crafting_shapeless', 'smithing_transform', 'smelting', 'blasting', 'stonecutting'];
async function craft(view) {
  const [it, recipes] = await Promise.all([data('items'), data('recipes')]);
  const byOut = {};
  for (const r of recipes) if (PREFER.includes(r.type)) (byOut[r.out] = byOut[r.out] || []).push(r);
  for (const k in byOut) byOut[k].sort((a, b) => PREFER.indexOf(a.type) - PREFER.indexOf(b.type));
  const inputs = r => {
    const list = r.grid ? r.grid.flat().filter(Boolean) : (r.list || []).filter(Boolean);
    const c = {};
    for (const x of list) if (!(r.type === 'smithing_transform' && /smithing_template$/.test(x))) c[x] = (c[x] || 0) + 1;
    return c;
  };
  const uses = (r, id) => id in inputs(r);
  function recipeFor(id) {
    for (const r of byOut[id] || []) {
      const ins = inputs(r), keys = Object.keys(ins);
      // an unpacking recipe (a block back into nine) of a two-way pair is skipped: the item counts as found
      if (keys.length === 1 && r.n > ins[keys[0]] && (byOut[keys[0]] || []).some(o => uses(o, id))) continue;
      return r;
    }
    return null;
  }
  const items = Object.values(it.items).filter(x => byOut['cosmiccannon:' + x.id]).sort((a, b) => L(a.name).localeCompare(L(b.name)));
  const listId = 'craft-items';
  const input = el('input', { list: listId, placeholder: S('Например: Метеоритный молот', 'For example: Meteor Hammer', 'Örneğin: Meteor Çekici'), 'aria-label': S('Предмет', 'Item', 'Eşya') });
  const amount = el('input', { type: 'number', min: 1, max: 999, value: 1, style: { width: '90px' }, 'aria-label': S('Сколько', 'How many', 'Kaç tane') });
  const out = el('div');
  // 17.12.2026: on a panel of its own (the page's pixel world behind made the tree hard to read)
  view.append(el('datalist', { id: listId }, items.map(x => el('option', { value: L(x.name) }))),
    el('div.panel', el('div.row', input, '×', amount, el('button.btn.lum', { onclick: run }, S('Посчитать', 'Count', 'Hesapla'))), out));
  input.addEventListener('change', run); amount.addEventListener('change', run);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  async function run() {
    const x = items.find(v => L(v.name).toLowerCase() === input.value.trim().toLowerCase()) || items.find(v => L(v.name).toLowerCase().includes(input.value.trim().toLowerCase()) && input.value.trim());
    if (!x) { out.replaceChildren(el('p.muted', S('Выбери предмет мода из списка.', 'Pick a mod item from the list.', 'Listeden bir mod eşyası seç.'))); return; }
    input.value = L(x.name);
    const n = clamp(Math.round(+amount.value || 1), 1, 999);
    const totals = {};
    async function expand(id, need, path, depth) {
      const info = await thing(id);
      const r = !id.startsWith('#') && depth < 9 ? recipeFor(id) : null;
      const ins = r ? inputs(r) : null;
      if (!r || Object.keys(ins).some(k => path.includes(k))) {
        totals[id] = (totals[id] || 0) + need;
        return el('li', await plainSlot(id), el('span', el('b', '×' + need), ' ', info ? info.name : id));
      }
      const crafts = Math.ceil(need / (r.n || 1));
      const kids = [];
      for (const [k, c] of Object.entries(ins)) kids.push(await expand(k, c * crafts, [...path, id], depth + 1));
      return el('li', await plainSlot(id), el('span', el('b', '×' + need), ' ', info ? info.name : id, ' ', el('small.muted', `(${t('rt.' + r.type)}${crafts > 1 ? ' ×' + crafts : ''})`)), el('ul', kids));
    }
    const tree = await expand('cosmiccannon:' + x.id, n, [], 0);
    const raw = [];
    for (const [k, c] of Object.entries(totals)) raw.push(el('div.raw', await plainSlot(k), el('span', el('b', '×' + c), ' ', ((await thing(k)) || {}).name || k)));
    out.replaceChildren(el('h3', S('Всего нужно', 'Total needed', 'Toplam gerekenler')), el('div.raws', raw), el('h3', S('Как делается', 'How it is made', 'Nasıl yapılır')), el('ul.tree', tree),
      el('p.small.muted', S('Считается первый рецепт каждого предмета; остатки от лишних крафтов не учтены. Блок, разобранный обратно на девять слитков, считается добычей.',
        'The first recipe of each item is used; leftovers from extra crafts are not counted. A block unpacked back into nine counts as mined.',
        'Her eşyanın ilk tarifi kullanılır; fazla üretimlerden artanlar sayılmaz.')));
  }
  out.append(el('p.muted', S('Выбери предмет мода — покажу дерево крафта и сколько чего собрать.', 'Pick a mod item: you get its crafting tree and how much of everything to collect.', 'Bir mod eşyası seç: üretim ağacını ve ne kadar toplanacağını gösteririm.')));
}

// ===================================================================== calculators on the code's formulas
const CANNON = [
  ['planet', 60000, 24, 1000, 120, ['Падение планеты', 'Planet Fall', 'Gezegen Düşüşü']], ['stars', 90000, 24, 800, 100, ['Десять звёзд', 'Ten Stars', 'On Yıldız']],
  ['fire', 120000, 16, 1000, 160, ['Огненная сингулярность', 'Fire Singularity', 'Ateş Tekilliği']], ['black_hole', 80000, 8, 400, 80, ['Чёрная дыра', 'Black Hole', 'Kara Delik']],
  ['rift', 50000, 16, 800, 120, ['Разлом реальности', 'Reality Rift', 'Gerçeklik Yarığı']], ['needle', 200000, 4, 48, 8, ['Нейтронная игла', 'Neutron Needle', 'Nötron İğnesi']],
  ['crystals', 1000000, 64, 3000, 400, ['Четыре кристалла', 'Four Crystals', 'Dört Kristal']], ['singularity', 2000000, 64, 3000, 3000, ['Космическая сингулярность', 'Cosmic Singularity', 'Kozmik Tekillik']],
  ['meteors', 150000, 16, 600, 120, ['Метеоритный дождь', 'Meteor Shower', 'Meteor Yağmuru']], ['cryo', 100000, 8, 400, 64, ['Крио-нова', 'Cryo Nova', 'Kriyo Nova']],
  ['storm', 90000, 16, 800, 100, ['Ионная буря', 'Ion Storm', 'İyon Fırtınası']],
];
const FUELS = [['stardust', 6000], ['stardust_block', 54000], ['meteor_fragment', 20000], ['ion_cell', 30000], ['frost_core', 45000], ['moonstone', 60000],
  ['star_core', 150000], ['moonstone_block', 540000], ['reactor_matrix', 600000], ['star_core_block', 1350000], ['reactor_block', 5400000]];
const CAPACITY = [150000, 400000, 1000000, 2500000, 6000000];
const fmt = n => Math.round(n).toLocaleString(lang() === 'en' ? 'en-US' : lang() === 'tr' ? 'tr-TR' : 'ru-RU');
async function calc(view) {
  const it = (await data('items')).items;
  const nm = id => L((it['cosmiccannon:' + id] || {}).name) || id;
  const tabs = [['energy', S('Энергия пушки', 'Cannon energy', 'Top enerjisi')], ['burst', S('Гравитационный удар', 'Gravity Burst', 'Yerçekimi Patlaması')],
    ['hammer', S('Метательный молот', 'Thrown hammer', 'Fırlatılan çekiç')], ['glove', S('Люминитовая перчатка', 'Luminite glove', 'Luminit eldiven')]];
  const bar = el('div.chips', { role: 'tablist' }), body = el('div.calc.panel');
  view.append(bar, body);
  let cur = store.get('calc.tab', 'energy');
  function show(id) {
    cur = id; store.set('calc.tab', id);
    bar.replaceChildren(...tabs.map(([k, n]) => el('button.chip', { role: 'tab', 'aria-selected': String(k === id), 'aria-pressed': String(k === id), onclick: () => show(k) }, n)));
    body.replaceChildren();
    ({ energy, burst, hammerCalc, glove })[id === 'hammer' ? 'hammerCalc' : id]();
  }
  const sl = (label, min, max, step, value, on, f = v => v) => {
    const o = el('output', f(value));
    const i = el('input', { type: 'range', min, max, step, value, oninput: e => { o.textContent = f(+e.target.value); on(+e.target.value); } });
    return el('label.slider', el('span', label), i, o);
  };
  const table = rows => el('table.data', rows.map(([a, b]) => el('tr', el('th', a), el('td', b))));
  function energy() {
    let mode = CANNON[0], radius = mode[4], tier = 0;
    const res = el('div'), rad = el('div');
    const pickMode = el('select', { 'aria-label': S('Режим', 'Mode', 'Mod'), onchange: e => { mode = CANNON[+e.target.value]; radius = mode[4]; drawRadius(); draw(); } },
      CANNON.map((m, k) => el('option', { value: k }, S(...m[5]))));
    function drawRadius() { rad.replaceChildren(sl(S('Радиус', 'Radius', 'Yarıçap'), mode[2], mode[3], 1, radius, v => { radius = v; draw(); }, v => v + ' ' + S('бл.', 'bl.', 'bl.'))); }
    function draw() {
      const cost = mode[1] * (0.6 + 0.4 * radius / mode[4]);
      const cap = CAPACITY[tier], eff = 1 + 0.15 * tier;
      res.replaceChildren(table([
        [S('Энергия на удар', 'Energy per strike', 'Saldırı başına enerji'), fmt(Math.floor(cost))],
        [S('Ещё одна точка залпа (×1,5)', 'One more salvo point (×1.5)', 'Bir salvo noktası daha (×1,5)'), fmt(Math.floor(cost) * 3 / 2)],
        [S('Ёмкость реактора', 'Reactor capacity', 'Reaktör kapasitesi'), fmt(cap) + (cost > cap ? ' — ' + S('не хватит', 'not enough', 'yetmez') : ' — ' + S('хватит', 'enough', 'yeter'))],
        [S('Отдача топлива', 'Fuel efficiency', 'Yakıt verimi'), '×' + eff.toFixed(2)],
      ]), el('h3', S('Сколько топлива на один удар', 'How much fuel for one strike', 'Bir saldırı için ne kadar yakıt')),
      el('div.raws', FUELS.map(([id, e]) => el('div.raw', slot({ img: `img/icon/${id}.png`, name: nm(id) }), el('span', el('b', '×' + Math.ceil(cost / Math.floor(e * eff))), ' ', nm(id))))));
    }
    const tiers = el('div.chips', el('span.small.muted', S('Уровень реактора', 'Reactor tier', 'Reaktör seviyesi')), [0, 1, 2, 3, 4].map(n => el('button.chip', { 'aria-pressed': String(n === tier), onclick: e => {
      tier = n; [...tiers.querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw();
    } }, String(n + 1))));
    body.append(el('div.row', pickMode), rad, tiers, res, el('p.small.muted', S('Формула из CannonMode.java: энергия = стоимость режима × (0,6 + 0,4 × радиус / обычный радиус). Ёмкость и отдача — Reactor.java, топливо — Fuels.java.',
      'The formula of CannonMode.java: energy = mode cost × (0.6 + 0.4 × radius / default radius). Capacity and efficiency: Reactor.java; fuels: Fuels.java.',
      'CannonMode.java formülü: enerji = mod maliyeti × (0,6 + 0,4 × yarıçap / varsayılan yarıçap).')));
    drawRadius(); draw();
  }
  function burst() {
    let speed = 5, lvl = 1;
    const res = el('div'), cv = el('canvas', { width: 640, height: 220, class: 'plot' });
    function draw() {
      const d = speed < 1.5 ? 0 : Math.min(40, speed * (lvl <= 1 ? 1.2 : lvl) * 1.1);
      const vy = Math.min(1, Math.max(0.42, 0.42 + d * 0.012));
      let tAir = 200; { let y = 0, v = vy; for (let k = 1; k < 200; k++) { y += v; v = (v - 0.08) * 0.98; if (y <= 0 && k > 1) { tAir = k; break; } } }
      const h = Math.min(2.6, d * 0.09 / (1 - Math.pow(0.91, tAir)));
      res.replaceChildren(table([
        [S('Отлетишь на', 'You fly back', 'Geri uçarsın'), speed < 1.5 ? S('не отбросит: нужна скорость от 1,5 бл/с', 'no bounce: you need at least 1.5 bl/s', 'sekme yok: en az 1,5 bl/sn gerekir') : d.toFixed(1) + ' ' + S('блоков', 'blocks', 'blok')],
        [S('Толчок вверх', 'Upward push', 'Yukarı itiş'), vy.toFixed(2) + ' ' + S('бл/тик', 'bl/tick', 'bl/tik')],
        [S('Толчок вбок', 'Sideways push', 'Yana itiş'), h.toFixed(2) + ' ' + S('бл/тик', 'bl/tick', 'bl/tik')],
        [S('В воздухе', 'In the air', 'Havada'), (tAir / 20).toFixed(2) + ' ' + S('с', 's', 'sn')],
      ]));
      // the arc, tick by tick, with the game's gravity 0.08, drag 0.98 up and 0.91 sideways
      const ctx = cv.getContext('2d'), Wc = cv.width, Hc = cv.height;
      ctx.clearRect(0, 0, Wc, Hc);
      const ink = css('--ink') || '#eee', muted = css('--muted') || '#999', lum = css('--lum') || '#aaec54';
      const sc = Math.min((Wc - 40) / 42, (Hc - 30) / 8);
      ctx.strokeStyle = muted; ctx.beginPath(); ctx.moveTo(20, Hc - 15); ctx.lineTo(Wc - 10, Hc - 15); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '12px Golos Text, sans-serif';
      for (let b = 0; b <= 40; b += 10) ctx.fillText(b + '', 20 + b * sc - 4, Hc - 2);
      if (speed >= 1.5) {
        let x = 0, y = 0, v = vy, hx = h;
        ctx.strokeStyle = lum; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, Hc - 15);
        for (let k = 0; k < tAir; k++) { x += hx; y += v; v = (v - 0.08) * 0.98; hx *= 0.91; ctx.lineTo(20 + x * sc, Hc - 15 - Math.max(0, y) * sc); }
        ctx.stroke();
        ctx.fillStyle = ink; ctx.fillText(d.toFixed(1), 20 + x * sc + 6, Hc - 22);
      }
    }
    body.append(sl(S('Скорость бега', 'Running speed', 'Koşu hızı'), 0, 12, 0.1, speed, v => { speed = v; draw(); }, v => v.toFixed(1) + ' ' + S('бл/с', 'bl/s', 'bl/sn')),
      sl(S('Уровень чары', 'Enchantment level', 'Büyü seviyesi'), 1, 5, 1, lvl, v => { lvl = v; draw(); }, roman), res, cv,
      el('p.small.muted', S('BurstMath.java: длина = скорость × (1,2 на I, иначе уровень) × 1,1, не больше 40 блоков. Медленнее 1,5 бл/с удар не отбрасывает. Нарисованная дуга — без учёта блоков вокруг.',
        'BurstMath.java: length = speed × (1.2 at I, else the level) × 1.1, at most 40 blocks. Slower than 1.5 bl/s the blow does not bounce. The arc ignores the blocks around.',
        'BurstMath.java: uzunluk = hız × (I\'de 1,2, değilse seviye) × 1,1, en fazla 40 blok.')));
    draw();
  }
  function hammerCalc() {
    let lvl = 1, food = 20, bounces = 0;
    const res = el('div'), bars = el('div.bars');
    function draw() {
      const speed = (3 / 20 + (2 / 20) * clamp(food, 0, 20) / 20) * 20;
      const max = 6 + 2 * lvl, pw = Math.min(bounces, max);
      const dmg = (8 + 4 * pw) * (1 + 0.15 * (lvl - 1));
      res.replaceChildren(table([
        [S('Скорость полёта', 'Flight speed', 'Uçuş hızı'), speed.toFixed(2) + ' ' + S('бл/с', 'bl/s', 'bl/sn')],
        [S('Урон', 'Damage', 'Hasar'), dmg.toFixed(1) + ' (' + (dmg / 2).toFixed(1) + ' ♥)'],
        [S('Огненное кольцо', 'Ring of flame', 'Alev halkası'), pw >= 3 ? S(`да: ${(dmg * 0.4).toFixed(1)} урона всем в 2,8 блока`, `yes: ${(dmg * 0.4).toFixed(1)} damage to all within 2.8 blocks`, `evet: 2,8 blokta herkese ${(dmg * 0.4).toFixed(1)} hasar`) : S('с 3-го отскока', 'from the 3rd bounce', '3. sekmeden itibaren')],
        [S('Поджигает на', 'Sets on fire for', 'Yakma süresi'), (3 + 1.5 * pw).toFixed(1) + ' ' + S('с', 's', 'sn')],
        [S('Отскоков до возврата', 'Bounces before it returns', 'Dönüşe kadar sekme'), max],
        [S('Бросок съедает', 'A throw costs', 'Bir atış'), S('6 сытости (3 окорочка), в творческом — ничего', '6 food points (3 drumsticks), nothing in creative', '6 tokluk puanı, yaratıcı modda hiç')],
      ]));
      bars.replaceChildren(...Array.from({ length: max + 1 }, (_, k) => {
        const v = (8 + 4 * k) * (1 + 0.15 * (lvl - 1)), top = (8 + 4 * max) * 1.3;
        return el('div', { title: `${k}: ${v.toFixed(1)}`, class: k === pw ? 'on' : '' }, el('i', { style: { height: (v / top * 100) + '%' } }), el('small', k));
      }));
    }
    body.append(sl(S('Метание', 'Throwing', 'Fırlatma'), 1, 3, 1, lvl, v => { lvl = v; draw(); }, roman), sl(S('Сытость', 'Food', 'Tokluk'), 0, 20, 1, food, v => { food = v; draw(); }),
      sl(S('Отскоков', 'Bounces', 'Sekme'), 0, 12, 1, bounces, v => { bounces = v; draw(); }), res, el('p.small', S('Урон по числу отскоков:', 'Damage by the number of bounces:', 'Sekme sayısına göre hasar:')), bars,
      el('p.small.muted', S('ThrownHammer.java: урон = (8 + 4 × отскоки) × (1 + 0,15 × (Метание − 1)); 3–5 блоков в секунду по сытости; 6 + 2 × уровень отскоков. Чары на урон (Острота и др.) добавляются сверху.',
        'ThrownHammer.java: damage = (8 + 4 × bounces) × (1 + 0.15 × (Throwing − 1)); 3 to 5 blocks a second by food; 6 + 2 × level bounces. Damage enchantments (Sharpness and so on) add on top.',
        'ThrownHammer.java: hasar = (8 + 4 × sekme) × (1 + 0,15 × (Fırlatma − 1)).')));
    draw();
  }
  function glove() {
    let charge = 30, quick = 0, multi = 0;
    const res = el('div');
    function draw() {
      const f = clamp(charge / 30, 0.15, 1), range = 8 + 24 * f, pull = 0.95 + 0.35 * quick;
      res.replaceChildren(table([
        [S('Дальность линии', 'Line range', 'Hat menzili'), range.toFixed(1) + ' ' + S('блоков', 'blocks', 'blok')],
        [S('Линия долетит за', 'The line gets there in', 'Hat şu sürede ulaşır'), (range / 2.4 / 20).toFixed(2) + ' ' + S('с', 's', 'sn')],
        [S('Линий за раз', 'Lines at once', 'Aynı anda hat'), (1 + multi) + (multi ? S(`, веером через 9°`, `, fanned 9° apart`, `, 9° aralıklı`) : '')],
        [S('Скорость притягивания', 'Pull speed', 'Çekme hızı'), (pull * 20).toFixed(1) + ' ' + S('бл/с', 'bl/s', 'bl/sn')],
        [S('Притянет с края за', 'Pulls in from the far end in', 'Uçtan çekme süresi'), (range / pull / 20).toFixed(2) + ' ' + S('с', 's', 'sn')],
        [S('Держит', 'Holds', 'Tutar'), S('до 10 с; перезарядка 0,5 с; 450 прочности', 'up to 10 s; cooldown 0.5 s; 450 durability', '10 sn\'ye kadar; bekleme 0,5 sn; 450 dayanıklılık')],
      ]));
    }
    body.append(sl(S('Заряд', 'Charge', 'Şarj'), 0, 30, 1, charge, v => { charge = v; draw(); }, v => (v / 20).toFixed(2) + ' ' + S('с', 's', 'sn')),
      sl(S('Быстрое притягивание', 'Quick Pull', 'Hızlı Çekiş'), 0, 3, 1, quick, v => { quick = v; draw(); }, v => (v ? roman(v) : '—')),
      sl(S('Множество линий', 'Multi-Line', 'Çoklu Hat'), 0, 3, 1, multi, v => { multi = v; draw(); }, v => (v ? roman(v) : '—')), res,
      el('p.small.muted', S('Glove215.java: дальность 8 + 24 × заряд (не меньше 15 %), линия летит 2,4 блока за тик, тянет 0,95 + 0,35 за уровень.',
        'Glove215.java: range 8 + 24 × charge (at least 15 %), the line flies 2.4 blocks a tick, pulls at 0.95 + 0.35 per level.',
        'Glove215.java: menzil 8 + 24 × şarj (en az %15), hat tik başına 2,4 blok uçar.')));
    draw();
  }
  show(tabs.some(x => x[0] === cur) ? cur : 'energy');
}

// ===================================================================== pixel editor
const PALETTE = ['#00000000', '#15102b', '#3a2f66', '#6b5bb0', '#9a90c0', '#eeeaff', '#ffffff', '#aaec54', '#4c8a12', '#ffc94a', '#ff8a3d',
  '#e8463a', '#ff7fb3', '#b98cff', '#9ad8ff', '#5fb8f0', '#6fe3ff', '#8a6a4a', '#c9a27a', '#3f8f5a', '#2d6b7a', '#ffe14a', '#7a7a7a', '#2b2b2b'];
async function pixel(view) {
  const N = 16, Z = 30;
  let px = store.get('pixel', null);
  if (!Array.isArray(px) || px.length !== N * N) px = Array(N * N).fill(0);
  let color = 7, tool = 'pen', mirror = false, under = null;
  const undo = [];
  const cv = el('canvas', { width: N * Z, height: N * Z, 'aria-label': S('Холст 16 на 16', 'A 16 by 16 canvas', '16x16 tuval') });
  const ctx = cv.getContext('2d');
  const pal = el('div.palette', PALETTE.map((c, k) => el('button', { 'aria-label': c, 'aria-pressed': String(k === color), style: { background: k ? c : 'repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0 / 10px 10px' },
    onclick: e => { color = k; [...pal.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); if (tool === 'eraser') setTool('pen'); } })));
  const tools = el('div.chips');
  function setTool(x) { tool = x; tools.replaceChildren(...[['pen', S('Карандаш', 'Pencil', 'Kalem')], ['eraser', S('Ластик', 'Eraser', 'Silgi')], ['fill', S('Заливка', 'Fill', 'Doldur')], ['pick', S('Пипетка', 'Picker', 'Damlalık')]]
    .map(([k, n]) => el('button.chip', { 'aria-pressed': String(k === tool), onclick: () => setTool(k) }, n))); }
  setTool('pen');
  function draw() {
    if (px.every(v => v === px[0]) && (px[0] === 1 || px[0] === 23) && found('x_malevich', 'mk9')) toast(S('Чёрный квадрат', 'Black square', 'Siyah kare'), S('Малевич бы одобрил.', 'Malevich would approve.', 'Maleviç onaylardı.'), 'img/icon/graphic_monitor.png');
    ctx.clearRect(0, 0, N * Z, N * Z);
    if (under && under.complete) { ctx.globalAlpha = 0.25; ctx.imageSmoothingEnabled = false; ctx.drawImage(under, 0, 0, N * Z, N * Z); ctx.globalAlpha = 1; }
    for (let i = 0; i < N * N; i++) if (px[i]) { ctx.fillStyle = PALETTE[px[i]]; ctx.fillRect((i % N) * Z, Math.floor(i / N) * Z, Z, Z); }
    ctx.strokeStyle = 'rgba(128,128,160,0.18)';
    for (let k = 1; k < N; k++) { ctx.beginPath(); ctx.moveTo(k * Z, 0); ctx.lineTo(k * Z, N * Z); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, k * Z); ctx.lineTo(N * Z, k * Z); ctx.stroke(); }
    if (mirror) { ctx.strokeStyle = 'rgba(170,236,84,0.6)'; ctx.beginPath(); ctx.moveTo(N * Z / 2, 0); ctx.lineTo(N * Z / 2, N * Z); ctx.stroke(); }
    store.set('pixel', px);
  }
  const cell = e => { const r = cv.getBoundingClientRect(); return [clamp(Math.floor((e.clientX - r.left) / r.width * N), 0, N - 1), clamp(Math.floor((e.clientY - r.top) / r.height * N), 0, N - 1)]; };
  function put(x, y, c) { px[y * N + x] = c; if (mirror) px[y * N + (N - 1 - x)] = c; }
  function fill(x, y, c) {
    const from = px[y * N + x];
    if (from === c) return;
    const q = [[x, y]];
    while (q.length) { const [a, b] = q.pop(); if (a < 0 || b < 0 || a >= N || b >= N || px[b * N + a] !== from) continue; px[b * N + a] = c; q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
  }
  let down = false;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    const [x, y] = cell(e);
    if (tool === 'pick') { color = px[y * N + x]; [...pal.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === color))); setTool('pen'); return; }
    undo.push(px.slice()); if (undo.length > 60) undo.shift();
    if (tool === 'fill') { fill(x, y, color); draw(); return; }
    down = true; put(x, y, tool === 'eraser' ? 0 : color); draw();
  });
  cv.addEventListener('pointermove', e => { if (!down) return; const [x, y] = cell(e); put(x, y, tool === 'eraser' ? 0 : color); draw(); });
  cv.addEventListener('pointerup', () => (down = false));
  const it = (await data('items')).items;
  const traceSel = el('select', { 'aria-label': S('Подложка', 'Tracing image', 'Altlık'), onchange: e => {
    if (!e.target.value) { under = null; draw(); return; }
    under = new Image(); under.onload = draw; under.src = `img/icon/${e.target.value}.png`;
  } }, el('option', { value: '' }, S('Без подложки', 'No tracing image', 'Altlık yok')),
    ['meteor_hammer', 'luminite_glove', 'star_core', 'cannon', 'titanchik', 'luminite', 'moonstone', 'reactor_matrix'].filter(id => it['cosmiccannon:' + id])
      .map(id => el('option', { value: id }, S('Обвести: ', 'Trace: ', 'Çiz: ') + L(it['cosmiccannon:' + id].name))));
  function save(scale) {
    const c = document.createElement('canvas'); c.width = c.height = N * scale;
    const x = c.getContext('2d');
    for (let i = 0; i < N * N; i++) if (px[i]) { x.fillStyle = PALETTE[px[i]]; x.fillRect((i % N) * scale, Math.floor(i / N) * scale, scale, scale); }
    const a = el('a', { href: c.toDataURL('image/png'), download: scale === 1 ? 'my_item.png' : 'my_item_big.png' });
    document.body.append(a); a.click(); a.remove();
    achieve('artist');
  }
  view.append(el('div.pixel', cv, el('div.panel',
    tools, el('h3', S('Цвета мода', 'The mod\'s colours', 'Modun renkleri')), pal,
    el('div.row', { style: { marginTop: '14px' } }, el('label.row', el('input', { type: 'checkbox', onchange: e => { mirror = e.target.checked; draw(); } }), S('Зеркально', 'Mirror', 'Ayna')), traceSel),
    el('div.row', { style: { marginTop: '14px' } }, el('button.btn.ghost.small', { onclick: () => { if (undo.length) { px = undo.pop(); draw(); } } }, S('Отменить', 'Undo', 'Geri al')),
      el('button.btn.ghost.small', { onclick: () => { undo.push(px.slice()); px = Array(N * N).fill(0); draw(); } }, S('Очистить', 'Clear', 'Temizle'))),
    el('div.row', { style: { marginTop: '14px' } }, el('button.btn.lum', { onclick: () => save(1) }, S('Сохранить 16 × 16', 'Save 16 × 16', '16 × 16 kaydet')),
      el('button.btn.ghost', { onclick: () => save(16) }, S('Сохранить крупно', 'Save large', 'Büyük kaydet'))),
    el('p.small.muted', S('Картинка 16 × 16 — это размер текстуры предмета в Minecraft. Рисунок хранится в этом браузере.', 'A 16 × 16 picture is the size of an item texture in Minecraft. The drawing is kept in this browser.', '16 × 16 resim, Minecraft\'ta bir eşya dokusunun boyutudur. Çizim bu tarayıcıda saklanır.')))));
  draw();
}

// ===================================================================== Morse
const LATIN = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.',
  o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----',
  2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--' };
const CYR = { а: '.-', б: '-...', в: '.--', г: '--.', д: '-..', е: '.', ё: '.', ж: '...-', з: '--..', и: '..', й: '.---', к: '-.-', л: '.-..', м: '--', н: '-.', о: '---',
  п: '.--.', р: '.-.', с: '...', т: '-', у: '..-', ф: '..-.', х: '....', ц: '-.-.', ч: '---.', ш: '----', щ: '--.-', ъ: '--.--', ы: '-.--', ь: '-..-', э: '..-..', ю: '..--', я: '.-.-' };
const TRK = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', İ: 'i' };
const toMorse = (text, cyr) => text.toLowerCase().split('').map(ch => ch === ' ' ? '/' : (cyr && CYR[ch]) || LATIN[TRK[ch] || ch] || CYR[ch] || '').filter(Boolean).join(' ');
function fromMorse(code, cyr) {
  const table = Object.entries(cyr ? { ...LATIN, ...CYR } : LATIN);
  return code.trim().split(/\s*\/\s*|\s{2,}/).map(w => w.split(/\s+/).map(c => { const hit = cyr ? table.find(([k, v]) => v === c && /[а-я]/.test(k)) || table.find(([, v]) => v === c) : table.find(([, v]) => v === c); return hit ? hit[0] : (c ? '?' : ''); }).join('')).join(' ');
}
function playCode(code, unit = 0.07, freq = 620) {
  let at = 0;
  for (const s of code) {
    if (s === '.' || s === '-') { const d = s === '.' ? unit : unit * 3; beep(freq, d, at, 'sine', 0.06); at += d + unit; }
    else if (s === ' ') at += unit * 2;
    else if (s === '/') at += unit * 4;
  }
  return at;
}
async function morse(view) {
  const cyr0 = lang() === 'ru';
  let cyr = cyr0;
  // translator
  const text = el('textarea', { rows: 2, placeholder: S('Напиши что-нибудь…', 'Write something…', 'Bir şey yaz…'), 'aria-label': S('Текст', 'Text', 'Metin') });
  const outBox = el('div.morse-out', { 'aria-live': 'polite' });
  const upd = () => (outBox.textContent = toMorse(text.value, cyr).replace(/\./g, '·').replace(/-/g, '–'));
  text.addEventListener('input', upd);
  const abc = el('label.row', el('input', { type: 'checkbox', checked: cyr || null, onchange: e => { cyr = e.target.checked; upd(); } }), S('Русская азбука', 'Russian alphabet', 'Rus alfabesi'));
  // the key: short press a dot, long press a dash; a pause ends the letter
  let pressAt = 0, buf = '', letters = '', gapTimer = 0, osc = null, ac = null;
  const keyOut = el('div.morse-out', { 'aria-live': 'polite' });
  const decoded = el('p.quiz-q');
  function tone(on) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (on) { osc = ac.createOscillator(); const g = ac.createGain(); g.gain.value = 0.06; osc.frequency.value = 620; osc.connect(g).connect(ac.destination); osc.start(); }
      else if (osc) { osc.stop(); osc = null; }
    } catch (e) { /* no sound */ }
  }
  function keyDown() { if (pressAt) return; pressAt = performance.now(); clearTimeout(gapTimer); tone(true); key.classList.add('down'); }
  function keyUp() {
    if (!pressAt) return;
    const d = performance.now() - pressAt; pressAt = 0; tone(false); key.classList.remove('down');
    buf += d < 220 ? '.' : '-';
    keyOut.textContent = (letters + ' ' + buf).trim().replace(/\./g, '·').replace(/-/g, '–');
    gapTimer = setTimeout(() => {
      letters = (letters + ' ' + buf).trim(); buf = '';
      const word = fromMorse(letters, cyr);
      decoded.textContent = word;
      gapTimer = setTimeout(() => { checkStation(fromMorse(letters, false)); letters += ' /'; }, 1400);
    }, 520);
  }
  function checkStation(word) {
    const w = word.replace(/\s+/g, '').toLowerCase();
    if (/(hear|cosmo)$/.test(w)) {
      setTimeout(() => {
        const d = playCode(toMorse('i hear you', false), 0.06, 520);
        decoded.textContent = 'i hear you';
        toast('·· / ···· · ·– ·–· / –·–– ––– ··–', S('Кто-то ответил.', 'Someone answered.', 'Biri cevap verdi.'), 'img/icon/communicator.png');
        found('x_key', 'kq3');
        found('h_cosmo', 'cq7');
        setTimeout(() => (decoded.textContent = ''), d * 1000 + 3000);
      }, 600);
    }
  }
  const key = el('button.morse-key', { 'aria-label': S('Ключ телеграфа', 'Telegraph key', 'Telgraf anahtarı'), onpointerdown: e => { e.preventDefault(); keyDown(); }, onpointerup: keyUp, onpointerleave: keyUp },
    S('Ключ', 'Key', 'Anahtar'));
  const kd = e => { if (e.key === 'Shift' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'INPUT') keyDown(); };
  const ku = e => { if (e.key === 'Shift') keyUp(); };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  // listening game
  const WORDS = ['titan', 'meteor', 'star', 'moon', 'cannon', 'glove', 'rift', 'nova', 'storm', 'void', 'luminite', 'amber', 'rat', 'reactor'];
  let word = null, score = 0;
  const guess = el('input', { placeholder: S('Что прозвучало?', 'What did you hear?', 'Ne duydun?'), 'aria-label': S('Ответ', 'Answer', 'Cevap') });
  const gmsg = el('p.small');
  const play = () => { if (!word) word = pick(WORDS); playCode(toMorse(word, false), 0.08, 600); };
  guess.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !word) return;
    if (guess.value.trim().toLowerCase() === word) { score++; gmsg.textContent = S(`Верно! Это «${word}». Счёт: ${score}`, `Right! It was “${word}”. Score: ${score}`, `Doğru! “${word}” idi. Puan: ${score}`); setBest('morse', score); word = null; guess.value = ''; }
    else gmsg.textContent = S('Не то. Послушай ещё раз.', 'Not quite. Listen again.', 'Olmadı. Tekrar dinle.');
  });
  // 17.12.2026: each part on a panel of its own (readable over the page's pixel world)
  view.append(el('div.panel', el('h2', S('Переводчик', 'Translator', 'Çevirici')), text, abc, outBox,
    el('div.row', { style: { marginTop: '10px' } }, el('button.btn.small', { onclick: () => playCode(toMorse(text.value, cyr)) }, S('Сыграть', 'Play', 'Çal')),
      el('button.btn.ghost.small', { onclick: e => copyText(toMorse(text.value, cyr), e.currentTarget) }, t('copy')))),
    el('div.panel', el('h2', S('Ключ телеграфа', 'Telegraph key', 'Telgraf anahtarı')),
    el('p.small.muted', S('Короткое нажатие — точка, долгое — тире. Пауза заканчивает букву. Можно жать Shift.', 'A short press is a dot, a long one a dash. A pause ends the letter. Shift works too.', 'Kısa basış nokta, uzun basış çizgi. Duraklama harfi bitirir. Shift de olur.')),
    el('div.row', key, el('button.btn.ghost.small', { onclick: () => { letters = ''; buf = ''; keyOut.textContent = ''; decoded.textContent = ''; } }, S('Стереть', 'Clear', 'Temizle'))),
    keyOut, decoded),
    el('div.panel', el('h2', S('На слух', 'By ear', 'Kulaktan')), el('p.small.muted', S('Прозвучит английское слово из мода. Напиши его и нажми Enter.', 'You hear an English word from the mod. Type it and press Enter.', 'Moddan İngilizce bir kelime duyacaksın. Yaz ve Enter\'a bas.')),
    el('div.row', el('button.btn.small', { onclick: play }, S('Послушать', 'Listen', 'Dinle')), guess), gmsg));
  return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); clearTimeout(gapTimer); tone(false); };
}
