// The AI lab: the titan's and the meteor thrower's minds on a flat arena, with the goals, priorities and numbers of the
// mod's code (TitanGolem.java, MeteorThrower.java). A simplified model: the world is flat, a tick is 1/20 s.
import { el, t, L, lang, achieve, reduced } from '../core.js';

const W = 960, H = 560, PX = 16;                 // 1 block = 16 px
const tr = o => o[lang()] ?? o.en;

// numbers from TitanGolem.java
const TITAN = { HP: 600, PUNCH: 30, SHOT: 44, SHOT_CHANCE: 0.2, SHOT_COOLDOWN: 60, AIM_TICKS: 16, MELEE_REACH: 4, LEAP_MIN: 5, LEAP_MAX: 14,
  LEAP_COOLDOWN: 80, REACT_MAX: 10, MISS_CHANCE: 0.2, SIGHT_RANGE: 16, FORGET_TICKS: 100, REACH_TICKS: 80, SCAN: 10, SPEED: 0.33, REST_CHANCE: 0.2,
  FLOWER_POUCH: 16 };
// MeteorThrower.java: RangedAttackGoal(this, 1.25, 40, 70, 16f); throw speed min(1.7, 0.9 + d * 0.06), inaccuracy 3.5
const THROWER = { HP: 26, SPEED: 1.25, MIN_INTERVAL: 40, MAX_INTERVAL: 70, RANGE: 16 };

let uid = 0;
function ent(kind, x, y, extra = {}) {
  const base = { titan: { hp: TITAN.HP, r: 1.1, speed: 0.11 }, player: { hp: 20, r: 0.4 }, villager: { hp: 20, r: 0.4, speed: 0.05 },
    zombie: { hp: 20, r: 0.4, speed: 0.07 }, creeper: { hp: 20, r: 0.4, speed: 0.06 }, skeleton: { hp: 20, r: 0.4, speed: 0.06 },
    thrower: { hp: THROWER.HP, r: 0.45, speed: 0.06 }, flower: { hp: 1, r: 0.3 }, tree: { hp: 1, r: 1.4 }, ore: { hp: 1, r: 0.5 } }[kind];
  return { id: ++uid, kind, x, y, vx: 0, vy: 0, maxHp: base.hp, ...base, hurtBy: null, hurtAt: -999, target: null, swell: 0, cool: 0, ...extra };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function stepTo(e, x, y, speed) {
  const d = Math.hypot(x - e.x, y - e.y);
  if (d < 0.05) return true;
  const s = Math.min(d, speed);
  e.x += (x - e.x) / d * s; e.y += (y - e.y) / d * s;
  e.face = Math.atan2(y - e.y, x - e.x);
  return d <= speed;
}

export async function lab(view, which) {
  view.classList.add('wide');
  const mode = which === 'thrower' ? 'thrower' : 'titan';
  view.append(el('h1', t('ai.title')), el('p.lead', t('ai.lead')),
    el('div.chips', el('a.chip', { href: '#/ai/titan', 'aria-pressed': String(mode === 'titan') }, tr({ ru: 'Титан-голем', en: 'Titan golem', tr: 'Titan golem' })),
      el('a.chip', { href: '#/ai/thrower', 'aria-pressed': String(mode === 'thrower') }, tr({ ru: 'Метатель метеоритов', en: 'Meteor thrower', tr: 'Göktaşı fırlatıcı' }))));
  achieve('scientist');
  const canvas = el('canvas', { width: W, height: H, 'aria-label': tr({ ru: 'Арена', en: 'Arena', tr: 'Arena' }) });
  const goalsBox = el('div.goals'), valuesBox = el('div.small'), scoreBox = el('div');
  let tool = mode === 'titan' ? 'zombie' : null;
  const tools = mode === 'titan' ? ['zombie', 'creeper', 'skeleton', 'villager', 'flower'] : [];
  const toolName = { zombie: { ru: 'зомби', en: 'zombie', tr: 'zombi' }, creeper: { ru: 'крипер', en: 'creeper', tr: 'creeper' }, skeleton: { ru: 'скелет', en: 'skeleton', tr: 'iskelet' },
    villager: { ru: 'житель', en: 'villager', tr: 'köylü' }, flower: { ru: 'цветок', en: 'flower', tr: 'çiçek' } };
  const toolBar = el('div.lab-tools', tools.length ? el('span.small.muted', t('ai.add')) : null, tools.map(k => el('button.chip', { 'aria-pressed': String(tool === k), onclick: e => { tool = k; [...toolBar.querySelectorAll('.chip')].forEach(b => b.setAttribute('aria-pressed', String(b === e.target))); } }, tr(toolName[k]))));
  let running = !reduced(), speed = 1;
  const playBtn = el('button.btn.small', { onclick: () => { running = !running; playBtn.textContent = running ? t('ai.pause') : t('ai.play'); } }, running ? t('ai.pause') : t('ai.play'));
  const stepBtn = el('button.btn.ghost.small', { onclick: () => { tick(); render(); } }, t('ai.step'));
  const speedSel = el('select', { onchange: e => (speed = +e.target.value), 'aria-label': t('ai.speed') }, [0.25, 0.5, 1, 2, 4].map(s => el('option', { value: s, selected: s === 1 || null }, '×' + s)));
  const resetBtn = el('button.btn.ghost.small', { onclick: () => setup() }, t('ai.reset'));
  const orderSel = mode === 'titan' ? el('select', { onchange: e => (world.order = e.target.value), 'aria-label': 'order' },
    el('option', { value: 'follow' }, tr({ ru: 'приказ: ходить за мной', en: 'order: follow me', tr: 'emir: beni takip et' })),
    el('option', { value: 'guard' }, tr({ ru: 'приказ: охранять пост', en: 'order: guard the post', tr: 'emir: nöbet tut' })),
    el('option', { value: 'stay' }, tr({ ru: 'приказ: стоять', en: 'order: stay', tr: 'emir: dur' }))) : null;
  view.append(el('div.lab', el('div', el('div.row', playBtn, stepBtn, speedSel, resetBtn, orderSel), toolBar, el('div.arena', canvas),
    el('p.small.muted', mode === 'titan' ? t('ai.click') : tr({ ru: 'Тяни игрока мышкой. Нажми на летящий метеорит — отобьёшь его, как в игре.', en: 'Drag the player. Click a flying meteorite to bat it back, as in the game.', tr: 'Oyuncuyu sürükle. Uçan göktaşına tıkla: oyundaki gibi geri vur.' }))),
    el('div', el('h3', { style: { marginTop: 0 } }, t('ai.goals')), goalsBox, el('h3', t('ai.values')), valuesBox, mode === 'titan' ? el('h3', t('ai.target')) : null, scoreBox)));
  view.append(el('h2', t('ai.how')), explain(mode));

  // ---------------------------------------------------------------- the world
  let world;
  function setup() {
    uid = 0;
    world = { t: 0, ents: [], shots: [], fx: [], order: orderSel ? orderSel.value : 'follow', log: [] };
    const P = ent('player', 22, 18);
    world.player = P;
    world.ents.push(P);
    if (mode === 'titan') {
      const T = ent('titan', 26, 20, { goal: {}, cool: { leap: 0, shot: 0, react: 0, aim: 0 }, flowers: 0, restLeft: 0, noticed: 0, progress: 0, closest: 99, scan: 0, mood: 'calm' });
      world.titan = T;
      world.ents.push(T, ent('villager', 34, 12), ent('villager', 40, 26), ent('tree', 48, 8), ent('flower', 12, 8), ent('flower', 14, 30), ent('flower', 52, 30), ent('zombie', 6, 24));
      world.post = { x: 30, y: 18 };
    } else {
      const M = ent('thrower', 48, 18, { seeTime: 0, attackTime: -1 });
      world.thrower = M;
      world.ents.push(M);
    }
  }
  setup();

  // ---------------------------------------------------------------- input
  let dragging = false;
  const toArena = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W / PX, y: (e.clientY - r.top) / r.height * H / PX }; };
  canvas.addEventListener('pointerdown', e => {
    const p = toArena(e);
    if (dist(p, world.player) < 1.6) { dragging = true; canvas.setPointerCapture(e.pointerId); return; }
    if (mode === 'thrower') {
      const m = world.shots.find(s => Math.hypot(s.x - p.x, s.y - p.y) < 1.4 && !s.back);
      if (m) { m.back = true; const a = Math.atan2(world.thrower.y - m.y, world.thrower.x - m.x); const v = Math.hypot(m.vx, m.vy) * 1.2; m.vx = Math.cos(a) * v; m.vy = Math.sin(a) * v; world.fx.push({ x: m.x, y: m.y, t: 0, kind: 'ring' }); }
      return;
    }
    if (tool) world.ents.push(ent(tool, p.x, p.y));
  });
  canvas.addEventListener('pointermove', e => { if (dragging) { const p = toArena(e); world.player.x = Math.max(1, Math.min(W / PX - 1, p.x)); world.player.y = Math.max(1, Math.min(H / PX - 1, p.y)); } });
  canvas.addEventListener('pointerup', () => (dragging = false));

  // ---------------------------------------------------------------- the titan's mind
  const T = () => world.titan;
  function protects(e) { return e.kind === 'villager' || e.kind === 'player'; }
  function hostile(e) { return ['zombie', 'creeper', 'skeleton'].includes(e.kind) && e.hp > 0; }
  function goingFor(e) { const tg = e.target; return tg && protects(tg) && (dist(e, tg) <= 2 || (e.kind === 'skeleton' && e.aiming > 0)); }
  function foes() { return world.ents.filter(e => hostile(e) && e.hurt && world.t - e.hurtAt <= 100 && protects(e.hurt)); }
  function scoreOf(e) {
    const ti = T(), parts = [];
    let d = dist(ti, e);
    parts.push([tr({ ru: 'расстояние', en: 'distance', tr: 'mesafe' }), d]);
    if (e.hitTitan && world.t - e.hitTitan < 100) { d -= 2; parts.push([tr({ ru: 'бил меня', en: 'hit me lately', tr: 'bana vurdu' }), -2]); }
    if (goingFor(e)) { d -= 10; parts.push([tr({ ru: 'вот-вот ударит своего', en: 'about to strike someone it protects', tr: 'korunana vuracak' }), -10]); }
    else if (e.target && protects(e.target)) { d -= 5; parts.push([tr({ ru: 'охотится на своего', en: 'after someone it protects', tr: 'korunanın peşinde' }), -5]); }
    if (e.kind === 'creeper' && e.swell > 0) { d -= 8; parts.push([tr({ ru: 'шипящий крипер', en: 'hissing creeper', tr: 'tıslayan creeper' }), -8]); }
    if (e.hp < 8) { d -= 2; parts.push([tr({ ru: 'почти мёртв', en: 'nearly dead', tr: 'ölmek üzere' }), -2]); }
    return { e, score: d, parts };
  }
  function worth(e, fs) { return dist(T(), e) <= TITAN.SIGHT_RANGE && (fs.includes(e) || goingFor(e) || (e.target && protects(e.target) && dist(e, e.target) < 6)); }
  const GOALS = [
    { id: 'flight', pri: -1, flags: 'MOVE LOOK JUMP', name: { ru: 'Полёт стаей', en: 'Flock flight', tr: 'Sürü uçuşu' }, can: () => false, why: { ru: 'нет стаи', en: 'no flock', tr: 'sürü yok' } },
    { id: 'still', pri: -1, flags: 'MOVE', name: { ru: 'Стоять по приказу', en: 'Stay (order)', tr: 'Dur (emir)' }, can: () => world.order === 'stay' && !T().target },
    { id: 'leap', pri: 0, flags: 'MOVE JUMP', name: { ru: 'Прыжок на врага', en: 'Leap at the enemy', tr: 'Düşmana sıçra' },
      can: () => { const ti = T(), tg = ti.target; if (!tg || ti.cool.leap > 0) return false; const d = dist(ti, tg); return d >= TITAN.LEAP_MIN && d <= TITAN.LEAP_MAX; } },
    { id: 'shoot', pri: 0, flags: 'LOOK', name: { ru: 'Выстрел из мега-лука', en: 'Mega bow shot', tr: 'Mega yay atışı' },
      can: () => { const ti = T(), tg = ti.target; return tg && ti.cool.shot <= 0 && dist(ti, tg) > TITAN.MELEE_REACH && Math.random() < TITAN.SHOT_CHANCE / 10; } },
    { id: 'melee', pri: 1, flags: 'MOVE LOOK', name: { ru: 'Ближний бой (кулаки, 4 блока)', en: 'Melee (fists, 4 blocks)', tr: 'Yakın dövüş (yumruk, 4 blok)' }, can: () => !!T().target },
    { id: 'heed', pri: 1, flags: 'MOVE LOOK', name: { ru: 'Слушает хозяина (зов)', en: 'Heeds the owner (call)', tr: 'Sahibini dinler' }, can: () => world.order !== 'stay' && dist(T(), world.player) > 24 },
    { id: 'pack', pri: 1, flags: 'MOVE', name: { ru: 'Поднять рюкзак', en: 'Pick up its backpack', tr: 'Sırt çantasını al' }, can: () => false, why: { ru: 'рюкзака нет', en: 'no backpack', tr: 'çanta yok' } },
    { id: 'follow', pri: 2, flags: 'MOVE LOOK', name: { ru: 'Идти за хозяином', en: 'Follow the owner', tr: 'Sahibini takip et' }, can: () => world.order === 'follow' && dist(T(), world.player) > 7 },
    { id: 'prospect', pri: 2, flags: 'MOVE', name: { ru: 'Вести к руде', en: 'Lead to ore', tr: 'Cevhere götür' }, can: () => false, why: { ru: 'не под землёй', en: 'not underground', tr: 'yeraltında değil' } },
    { id: 'patrol', pri: 3, flags: 'MOVE', name: { ru: 'Обход деревни / поста', en: 'Village / post patrol', tr: 'Köy / nöbet devriyesi' }, can: () => world.order === 'guard' && dist(T(), world.post) > 6 },
    { id: 'rest', pri: 4, flags: 'MOVE LOOK', name: { ru: 'Отдых под деревом', en: 'Rest under a tree', tr: 'Ağaç altında dinlen' }, can: () => T().restWant > 0 && !T().target },
    { id: 'flowers', pri: 5, flags: 'MOVE LOOK', name: { ru: 'Собирать цветы', en: 'Gather flowers', tr: 'Çiçek topla' },
      can: () => !T().target && T().flowers < TITAN.FLOWER_POUCH && world.ents.some(e => e.kind === 'flower' && dist(e, T()) < 16) },
    { id: 'mine', pri: 5, flags: 'MOVE LOOK', name: { ru: 'Копать руду', en: 'Mine ore', tr: 'Cevher kaz' }, can: () => false, why: { ru: 'нет кирки', en: 'no pickaxe', tr: 'kazma yok' } },
  ];
  const running_ = new Set();
  function selectGoals() {
    // the game's goal selector: running goals stop if they can no longer run or a higher one takes their flags;
    // then, by priority, a goal starts if it can and its flags are free
    const taken = {};
    const order = GOALS.slice().sort((a, b) => a.pri - b.pri);
    for (const g of order) g.state = 'idle';
    for (const g of order) {
      const flags = g.flags.split(' ');
      const can = g.can();
      if (!can) { running_.delete(g.id); g.state = 'no'; continue; }
      if (flags.some(f => taken[f] !== undefined && taken[f] < g.pri)) { running_.delete(g.id); g.state = 'blocked'; continue; }
      if (flags.some(f => taken[f] !== undefined)) { g.state = 'blocked'; continue; }
      flags.forEach(f => (taken[f] = g.pri));
      running_.add(g.id);
      g.state = 'run';
    }
  }
  function pickTarget() {
    const ti = T();
    if (--ti.scan > 0) return;
    ti.scan = TITAN.SCAN;
    const fs = foes();
    const cands = world.ents.filter(e => hostile(e) && worth(e, fs)).map(scoreOf).sort((a, b) => a.score - b.score);
    world.cands = cands;
    if (ti.target && (ti.target.hp <= 0 || dist(ti, ti.target) > TITAN.SIGHT_RANGE + 8 || world.t - ti.noticed > TITAN.FORGET_TICKS)) ti.target = null;
    if (ti.target) { if (dist(ti, ti.target) <= TITAN.SIGHT_RANGE) ti.noticed = world.t; return; }
    if (cands.length) { ti.target = cands[0].e; ti.noticed = world.t; ti.cool.react = 1 + Math.floor(Math.random() * TITAN.REACT_MAX); }
  }
  function titanTick() {
    const ti = T();
    for (const k in ti.cool) if (ti.cool[k] > 0) ti.cool[k]--;
    if (ti.restLeft > 0) ti.restLeft--;
    if (world.t % 200 === 0 && !ti.target && Math.random() < TITAN.REST_CHANCE) ti.restWant = 160;
    if (ti.restWant > 0) ti.restWant--;
    pickTarget();
    selectGoals();
    const sp = 0.33 * 0.5;
    const tg = ti.target;
    if (running_.has('leap') && tg) {
      ti.cool.leap = TITAN.LEAP_COOLDOWN;
      const a = Math.atan2(tg.y - ti.y, tg.x - ti.x);
      const d = dist(ti, tg) - 2;
      ti.x += Math.cos(a) * d; ti.y += Math.sin(a) * d;
      world.fx.push({ x: ti.x, y: ti.y, t: 0, kind: 'slam' });
      for (const e of world.ents) if (hostile(e) && dist(e, ti) < 3.5) hurt(e, 12, ti);
    }
    if (running_.has('shoot') && tg) {
      ti.cool.shot = TITAN.SHOT_COOLDOWN;
      world.shots.push({ x: ti.x, y: ti.y, tx: tg.x, ty: tg.y, vx: (tg.x - ti.x) / 10, vy: (tg.y - ti.y) / 10, life: 10, from: 'titan', dmg: TITAN.SHOT, target: tg });
    }
    if (running_.has('melee') && tg) {
      if (dist(ti, tg) > TITAN.MELEE_REACH - 0.5) stepTo(ti, tg.x, tg.y, sp * 1.2);
      else if (ti.cool.react <= 0 && (ti.cool.punch || 0) <= 0) {
        ti.cool.punch = 20;
        if (Math.random() >= TITAN.MISS_CHANCE) { hurt(tg, TITAN.PUNCH, ti); world.fx.push({ x: tg.x, y: tg.y, t: 0, kind: 'hit' }); }
        else world.fx.push({ x: tg.x, y: tg.y, t: 0, kind: 'miss' });
      }
    } else if (running_.has('heed') || running_.has('follow')) stepTo(ti, world.player.x + 2, world.player.y + 1, sp);
    else if (running_.has('patrol')) stepTo(ti, world.post.x, world.post.y, sp * 0.7);
    else if (running_.has('rest')) { const tree = world.ents.find(e => e.kind === 'tree'); if (tree && stepTo(ti, tree.x - 1.5, tree.y + 1.5, sp * 0.6)) ti.resting = true; }
    else if (running_.has('flowers')) {
      const f = world.ents.filter(e => e.kind === 'flower').sort((a, b) => dist(a, ti) - dist(b, ti))[0];
      if (f && stepTo(ti, f.x, f.y, sp * 0.7)) { f.hp = 0; ti.flowers++; }
    }
    ti.resting = running_.has('rest') && ti.resting;
  }
  // ---------------------------------------------------------------- the other creatures
  function hurt(e, dmg, by) {
    e.hp -= dmg; e.hurtBy = by; e.hurtAt = world.t;
    if (by) { by.hurt = e; by.hurtAt = world.t; }
    if (e.kind === 'titan' && by) by.hitTitan = world.t;
  }
  function mobTick(e) {
    if (e.kind === 'villager') {
      if (!e.goal || world.t % 120 === e.id % 120) e.goal = { x: e.x + (Math.random() - 0.5) * 10, y: e.y + (Math.random() - 0.5) * 10 };
      stepTo(e, Math.max(2, Math.min(W / PX - 2, e.goal.x)), Math.max(2, Math.min(H / PX - 2, e.goal.y)), e.speed * 0.6);
      return;
    }
    if (!hostile(e)) return;
    const victims = world.ents.filter(v => protects(v) && v.hp > 0);
    if (!e.target || e.target.hp <= 0) e.target = victims.sort((a, b) => dist(a, e) - dist(b, e))[0] || null;
    const tg = e.target;
    if (!tg) return;
    const d = dist(e, tg);
    if (e.kind === 'zombie') { if (d > 1.6) stepTo(e, tg.x, tg.y, e.speed); else if ((e.cool -= 1) <= 0) { e.cool = 20; hurt(tg, 3, e); } }
    if (e.kind === 'creeper') {
      if (d > 2.6 && e.swell <= 0) stepTo(e, tg.x, tg.y, e.speed);
      else { e.swell++; if (e.swell > 30) { e.hp = 0; world.fx.push({ x: e.x, y: e.y, t: 0, kind: 'boom' }); for (const v of world.ents) if (v !== e && dist(v, e) < 3 && v.hp > 0) hurt(v, 15, e); } }
      if (d > 4.5 && e.swell > 0) e.swell = Math.max(0, e.swell - 2);
    }
    if (e.kind === 'skeleton') {
      if (d > 10) stepTo(e, tg.x, tg.y, e.speed); else if (d < 6) stepTo(e, e.x - (tg.x - e.x), e.y - (tg.y - e.y), e.speed * 0.8);
      e.aiming = (e.aiming || 0) + 1;
      if (e.aiming > 40) { e.aiming = 0; world.shots.push({ x: e.x, y: e.y, vx: (tg.x - e.x) / 18, vy: (tg.y - e.y) / 18, life: 18, from: 'skeleton', dmg: 3, target: tg }); }
    }
  }
  // ---------------------------------------------------------------- the meteor thrower's mind (RangedAttackGoal)
  function throwerTick() {
    const M = world.thrower, P = world.player;
    if (M.hp <= 0) { if (world.t % 100 === 0) { M.hp = M.maxHp; M.x = 48; M.y = 18; } return; }
    const d = dist(M, P);
    const sees = d <= 40;
    M.seeTime = sees ? Math.max(0, M.seeTime) + 1 : Math.min(0, M.seeTime) - 1;
    // the game's RangedAttackGoal: stand still once it has seen the target for 20 ticks within range, else walk closer
    if (d <= THROWER.RANGE && M.seeTime >= 20) M.moving = false;
    else { stepTo(M, P.x, P.y, M.speed); M.moving = true; }
    if (--M.attackTime === 0) {
      if (!sees) return;
      const f = Math.min(1, d / THROWER.RANGE);
      const sp = Math.min(1.7, 0.9 + d * 0.06);
      const r = Math.random(), kind = r < 0.7 ? 'normal' : r < 0.85 ? 'frost' : 'storm';
      const err = (Math.random() - 0.5) * 3.5 * 0.0172 * 6;
      const a = Math.atan2(P.y - M.y, P.x - M.x) + err;
      world.shots.push({ x: M.x, y: M.y, vx: Math.cos(a) * sp * 0.5, vy: Math.sin(a) * sp * 0.5, life: 120, from: 'thrower', kind, dmg: 4 });
      M.attackTime = Math.floor(f * (THROWER.MAX_INTERVAL - THROWER.MIN_INTERVAL) + THROWER.MIN_INTERVAL);
      M.lastF = f; M.lastSpeed = sp; M.lastKind = kind;
    } else if (M.attackTime < 0) {
      M.attackTime = Math.floor(Math.min(1, d / THROWER.RANGE) * (THROWER.MAX_INTERVAL - THROWER.MIN_INTERVAL) + THROWER.MIN_INTERVAL);
    }
  }
  // ---------------------------------------------------------------- one tick and the picture
  function tick() {
    world.t++;
    if (mode === 'titan') {
      for (const e of world.ents) if (e.kind !== 'titan' && e.kind !== 'player') mobTick(e);
      titanTick();
      if (world.t % 600 === 0 && world.ents.filter(e => e.kind === 'zombie' && e.hp > 0).length < 2) world.ents.push(ent('zombie', 2, 2 + Math.random() * 30));
    } else throwerTick();
    for (const s of world.shots) {
      s.x += s.vx; s.y += s.vy; s.life--;
      if (s.from === 'thrower') {
        const hitP = !s.back && dist(s, world.player) < 0.9, hitM = s.back && dist(s, world.thrower) < 1;
        if (hitP || hitM || s.life <= 0) { s.life = 0; world.fx.push({ x: s.x, y: s.y, t: 0, kind: s.kind === 'frost' ? 'frost' : s.kind === 'storm' ? 'storm' : 'boom' }); if (hitM) hurt(world.thrower, 10, world.player); }
      } else if (s.target && dist(s, s.target) < 1) { s.life = 0; hurt(s.target, s.dmg, s.from === 'titan' ? T() : null); }
    }
    world.shots = world.shots.filter(s => s.life > 0);
    world.ents = world.ents.filter(e => e.hp > 0 || e.kind === 'player' || e.kind === 'titan' || e.kind === 'villager' || e.kind === 'thrower');
    for (const e of world.ents) if ((e.kind === 'player' || e.kind === 'villager') && e.hp <= 0) e.hp = e.maxHp;
    for (const f of world.fx) f.t++;
    world.fx = world.fx.filter(f => f.t < 24);
  }
  const ctx = canvas.getContext('2d');
  const COL = { titan: '#9be04f', player: '#ffd84a', villager: '#c79a6b', zombie: '#5aa05a', creeper: '#8fd15a', skeleton: '#d8d8d8', thrower: '#ff7a3c',
    flower: '#ff6fb0', tree: '#3d7a2e', ore: '#9ad8ff' };
  function render() {
    const dark = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    ctx.fillStyle = dark || '#1b1536'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(160,140,220,0.08)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += PX) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += PX) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    if (mode === 'titan') {
      const ti = T();
      ctx.strokeStyle = 'rgba(155,224,79,0.25)'; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(ti.x * PX, ti.y * PX, TITAN.SIGHT_RANGE * PX, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      if (world.order === 'guard') { ctx.fillStyle = 'rgba(95,184,240,0.25)'; ctx.fillRect(world.post.x * PX - 6, world.post.y * PX - 6, 12, 12); }
      if (ti.target) { ctx.strokeStyle = '#ff5c7a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ti.x * PX, ti.y * PX); ctx.lineTo(ti.target.x * PX, ti.target.y * PX); ctx.stroke(); }
    } else {
      const M = world.thrower;
      ctx.strokeStyle = 'rgba(255,122,60,0.3)'; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(M.x * PX, M.y * PX, THROWER.RANGE * PX, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const e of world.ents) {
      if (e.hp <= 0 && e.kind !== 'player') continue;
      const r = Math.max(6, e.r * PX * 1.3);
      ctx.fillStyle = COL[e.kind];
      if (e.kind === 'tree') { ctx.beginPath(); ctx.arc(e.x * PX, e.y * PX, r, 0, 7); ctx.fill(); continue; }
      if (e.kind === 'flower') { ctx.beginPath(); ctx.arc(e.x * PX, e.y * PX, 5, 0, 7); ctx.fill(); continue; }
      if (e.kind === 'creeper' && e.swell > 0 && world.t % 6 < 3) ctx.fillStyle = '#ffffff';
      ctx.fillRect(e.x * PX - r, e.y * PX - r, r * 2, r * 2);
      if (e.kind === 'titan') { ctx.fillStyle = '#ffe14a'; ctx.fillRect(e.x * PX - r * 0.55, e.y * PX - r * 0.35, r * 0.35, r * 0.3); ctx.fillRect(e.x * PX + r * 0.2, e.y * PX - r * 0.35, r * 0.35, r * 0.3); }
      if (e.maxHp > 1) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(e.x * PX - 12, e.y * PX - r - 8, 24, 3); ctx.fillStyle = '#ff5c7a'; ctx.fillRect(e.x * PX - 12, e.y * PX - r - 8, 24 * Math.max(0, e.hp) / e.maxHp, 3); }
      if (e.kind === 'titan' && e.resting) { ctx.fillStyle = '#eeeaff'; ctx.font = '600 12px Golos Text, sans-serif'; ctx.fillText('z z', e.x * PX + 12, e.y * PX - 14); }
    }
    for (const s of world.shots) {
      ctx.fillStyle = s.from === 'thrower' ? (s.kind === 'frost' ? '#9ad8ff' : s.kind === 'storm' ? '#ffd84a' : '#ff7a3c') : s.from === 'titan' ? '#9be04f' : '#eeeeee';
      ctx.beginPath(); ctx.arc(s.x * PX, s.y * PX, s.from === 'thrower' ? 5 : 3, 0, 7); ctx.fill();
    }
    for (const f of world.fx) {
      const k = 1 - f.t / 24;
      ctx.strokeStyle = { slam: `rgba(155,224,79,${k})`, hit: `rgba(255,92,122,${k})`, miss: `rgba(200,200,200,${k})`, boom: `rgba(255,150,60,${k})`, frost: `rgba(154,216,255,${k})`, storm: `rgba(255,216,74,${k})`, ring: `rgba(255,255,255,${k})` }[f.kind];
      ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x * PX, f.y * PX, (1 - k) * 40 + 6, 0, 7); ctx.stroke();
      if (f.kind === 'miss') { ctx.fillStyle = `rgba(220,220,220,${k})`; ctx.font = '600 13px Golos Text, sans-serif'; ctx.fillText(tr({ ru: 'мимо', en: 'miss', tr: 'ıska' }), f.x * PX + 8, f.y * PX - 10); }
    }
    drawPanels();
  }
  function drawPanels() {
    if (mode === 'titan') {
      const ti = T();
      goalsBox.replaceChildren(...GOALS.map(g => el('div.goal' + (g.state === 'run' ? '.run' : g.state === 'blocked' ? '.blocked' : ''), el('span.pri', g.pri),
        el('div', tr(g.name), el('div', el('small', g.flags))), el('small', g.state === 'run' ? '▶' : g.state === 'blocked' ? tr({ ru: 'занято', en: 'blocked', tr: 'meşgul' }) : g.why ? tr(g.why) : '—'))));
      valuesBox.replaceChildren(el('div', `HP ${Math.max(0, ti.hp)} / ${TITAN.HP} · ${tr({ ru: 'тик', en: 'tick', tr: 'tik' })} ${world.t}`),
        el('div', `${tr({ ru: 'цель', en: 'target', tr: 'hedef' })}: ${ti.target ? ti.target.kind + ' #' + ti.target.id + ' (' + dist(ti, ti.target).toFixed(1) + ')' : '—'}`),
        el('div', `${tr({ ru: 'задержка реакции', en: 'reaction delay', tr: 'tepki gecikmesi' })}: ${ti.cool.react} · ${tr({ ru: 'прыжок через', en: 'leap in', tr: 'sıçrama' })} ${ti.cool.leap} · ${tr({ ru: 'выстрел через', en: 'shot in', tr: 'atış' })} ${ti.cool.shot}`),
        el('div', `${tr({ ru: 'цветов в кармане', en: 'flowers in the pouch', tr: 'cepte çiçek' })}: ${ti.flowers} / ${TITAN.FLOWER_POUCH} · ${tr({ ru: 'приказ', en: 'order', tr: 'emir' })}: ${world.order}`));
      const c = world.cands || [];
      scoreBox.replaceChildren(c.length ? el('table.data.score-table', el('tr', el('th', tr({ ru: 'кто', en: 'who', tr: 'kim' })), el('th', tr({ ru: 'счёт', en: 'score', tr: 'puan' })), el('th', tr({ ru: 'из чего', en: 'made of', tr: 'neden' }))),
        c.map((x, i) => el('tr' + (i === 0 ? '.best' : ''), el('td', x.e.kind + ' #' + x.e.id), el('td', x.score.toFixed(1)), el('td.small', x.parts.map(p => `${p[0]} ${p[1] > 0 ? '+' : ''}${p[1].toFixed ? p[1].toFixed(1) : p[1]}`).join('; ')))))
        : el('p.small.muted', tr({ ru: 'Сейчас драться не с кем: монстр, который просто стоит, титана не волнует.', en: 'Nobody to fight now: a monster that just stands about does not bother the titan.', tr: 'Şu an dövüşecek kimse yok: öylece duran canavar titanı ilgilendirmez.' })));
    } else {
      const M = world.thrower;
      goalsBox.replaceChildren(
        el('div.goal' + (M.moving ? '.run' : ''), el('span.pri', '2'), el('div', tr({ ru: 'Подойти ближе (в 16 блоков)', en: 'Get closer (within 16 blocks)', tr: 'Yaklaş (16 blok)' }), el('div', el('small', 'MOVE'))), el('small', M.moving ? '▶' : '—')),
        el('div.goal' + (!M.moving ? '.run' : ''), el('span.pri', '2'), el('div', tr({ ru: 'Стоять и бросать (видит цель 20+ тиков)', en: 'Stand and throw (target seen 20+ ticks)', tr: 'Dur ve fırlat (hedef 20+ tik görülür)' }), el('div', el('small', 'MOVE LOOK'))), el('small', !M.moving ? '▶' : '—')));
      valuesBox.replaceChildren(el('div', `HP ${Math.max(0, M.hp)} / ${THROWER.HP} · ${tr({ ru: 'видит цель', en: 'sees the target', tr: 'hedefi görüyor' })}: ${M.seeTime} ${tr({ ru: 'тиков', en: 'ticks', tr: 'tik' })}`),
        el('div', `${tr({ ru: 'до броска', en: 'to the next throw', tr: 'sonraki atışa' })}: ${Math.max(0, M.attackTime)} ${tr({ ru: 'тиков', en: 'ticks', tr: 'tik' })} (40…70)`),
        el('div', M.lastSpeed ? `${tr({ ru: 'последний бросок', en: 'last throw', tr: 'son atış' })}: ${M.lastKind}, ${tr({ ru: 'скорость', en: 'speed', tr: 'hız' })} ${M.lastSpeed.toFixed(2)}` : ''));
    }
  }
  let alive = true, acc = 0, last = performance.now();
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (running) { acc += dt * 20 * speed; let n = 0; while (acc >= 1 && n < 40) { tick(); acc -= 1; n++; } }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => { alive = false; };
}

function explain(mode) {
  const p = (ru, en, trk) => el('p', tr({ ru, en, tr: trk }));
  if (mode === 'thrower') return el('div',
    p('Метатель — зомби с целью дальнего боя из игры (RangedAttackGoal) с числами из MeteorThrower.java: скорость 1,25, броски раз в 40–70 тиков, дальность 16 блоков.',
      'The thrower is a zombie with the game\'s ranged attack goal (RangedAttackGoal) and numbers from MeteorThrower.java: speed 1.25, a throw every 40 to 70 ticks, range 16 blocks.',
      'Fırlatıcı, oyunun menzilli saldırı hedefine (RangedAttackGoal) sahip bir zombi: hız 1,25, 40-70 tikte bir atış, menzil 16 blok.'),
    p('Пока цель дальше 16 блоков или он видит её меньше 20 тиков — идёт ближе. Потом стоит и бросает. Пауза до следующего броска зависит от расстояния: чем дальше цель, тем ближе к 70 тикам.',
      'While the target is farther than 16 blocks or seen for less than 20 ticks, it walks closer. Then it stands and throws. The pause before the next throw depends on the distance: the farther, the closer to 70 ticks.',
      'Hedef 16 bloktan uzaksa ya da 20 tikten az görüldüyse yaklaşır. Sonra durur ve fırlatır. Bekleme mesafeye bağlıdır: uzaklık arttıkça 70 tike yaklaşır.'),
    p('Скорость броска — min(1,7; 0,9 + расстояние × 0,06), разброс 3,5. Из бросков 70 % — обычные, 15 % — ледяные, 15 % — грозовые; у метателя взрыв слабее (сила 2) и блоки не ломаются. Летящий метеорит можно отбить ударом — как здесь щелчком.',
      'Throw speed is min(1.7, 0.9 + distance × 0.06), spread 3.5. Of the throws 70% are normal, 15% frost, 15% storm; the thrower\'s blasts are weaker (power 2) and break no blocks. A flying meteorite can be batted back with a blow, here with a click.',
      'Atış hızı min(1,7; 0,9 + mesafe × 0,06), sapma 3,5. Atışların %70\'i normal, %15 buz, %15 fırtına; fırlatıcının patlaması zayıftır (güç 2) ve blok kırmaz. Uçan göktaşı vurularak geri gönderilebilir.'));
  return el('div',
    p('У каждого моба в Minecraft есть список целей (goals) с приоритетами: чем меньше число, тем важнее. Каждый тик игра проверяет цели по порядку: цель запускается, если может (canUse) и её «флаги» свободны — MOVE (ноги), LOOK (взгляд), JUMP. Более важная цель забирает флаги у менее важной, и та останавливается.',
      'Every Minecraft mob has a list of goals with priorities: the smaller the number, the more important. Every tick the game checks the goals in order: a goal starts if it can (canUse) and its flags are free: MOVE (legs), LOOK (eyes), JUMP. A more important goal takes the flags from a less important one, which stops.',
      'Her Minecraft yaratığının öncelikli bir hedef listesi vardır: sayı küçüldükçe önemi artar. Oyun her tik hedefleri sırayla dener: hedef çalışabiliyorsa ve bayrakları (MOVE, LOOK, JUMP) boşsa başlar. Daha önemli hedef bayrakları alır.'),
    p('Отдельно работает выбор цели (target selector). У титана он один — PickTargetGoal: раз в 10 тиков смотрит на всех, кого видит в 16 блоках (с тремя матрицами реактора — в 24), и считает каждому счёт: расстояние, минус 10, если монстр вот-вот ударит жителя или хозяина, минус 5, если охотится на них, минус 8 шипящему криперу, минус 2 тому, кто бил титана или почти мёртв, плюс 8, если с ним уже дерётся другой титан. Берёт того, у кого счёт меньше всех, и держит его, пока тот жив, не ушёл дальше 24 блоков и не пропал из вида на 100 тиков.',
      'Picking the target is separate (the target selector). The titan has one: PickTargetGoal. Every 10 ticks it looks at everyone it sees within 16 blocks (24 with three reactor matrices) and scores each: the distance, minus 10 if the monster is about to strike a villager or the owner, minus 5 if it is after them, minus 8 for a hissing creeper, minus 2 for whoever hit the titan or is nearly dead, plus 8 if another titan already fights it. It takes the lowest score and keeps it while it lives, stays within 24 blocks and is not out of sight for 100 ticks.',
      'Hedef seçimi ayrıdır. Titanda tek bir tane vardır: PickTargetGoal. 10 tikte bir 16 blokta (üç reaktör matrisiyle 24) gördüğü herkese puan verir: mesafe, köylüye ya da sahibine vurmak üzereyse -10, onların peşindeyse -5, tıslayan creeper -8, titana vuran ya da ölmek üzere olan -2, başka titan dövüşüyorsa +8. En düşük puanlıyı alır.'),
    p('Числа из TitanGolem.java: 300 сердец (600 здоровья), удар кулаком 30 на 4 блока, выстрел мега-лука 44 (шанс 0,2, перезарядка 60 тиков), прыжок на врага в 5–14 блоках раз в 80 тиков, задержка реакции до 10 тиков и 20 % промахов — чтобы его можно было победить. Без врагов он идёт за хозяином, охраняет пост, отдыхает под деревом и собирает цветы (до 16 в кармане).',
      'Numbers from TitanGolem.java: 300 hearts (600 health), a punch of 30 at 4 blocks, a mega bow shot of 44 (chance 0.2, cooldown 60 ticks), a leap at enemies 5 to 14 blocks away every 80 ticks, a reaction delay of up to 10 ticks and 20% misses, so that it can be beaten. With no enemies it follows its owner, guards its post, rests under a tree and gathers flowers (up to 16 in its pouch).',
      'TitanGolem.java\'dan sayılar: 300 kalp (600 can), 4 blokta 30 yumruk, 44 mega yay atışı (şans 0,2, bekleme 60 tik), 5-14 bloktaki düşmana 80 tikte bir sıçrama, 10 tike kadar tepki gecikmesi ve %20 ıska. Düşman yoksa sahibini izler, nöbet tutar, ağaç altında dinlenir ve çiçek toplar.'),
    p('Упрощения: арена плоская, нет блоков и путей, рюкзака, стаи и шахт; цели «прыжок» и «выстрел» здесь срабатывают чуть по-другому, но их условия и числа — из кода.',
      'Simplifications: the arena is flat, with no blocks or paths, backpack, flock or mines; the leap and shot goals fire a little differently here, but their conditions and numbers are the code\'s.',
      'Basitleştirmeler: arena düz; blok, yol, sırt çantası, sürü ve maden yok; sıçrama ve atış biraz farklı tetiklenir ama koşulları ve sayıları koddandır.'));
}
