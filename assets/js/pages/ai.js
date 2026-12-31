// The AI lab, made anew (16.12.2026, the owner: "the AI of the mobs more exact, take it from the game, real 3D models,
// each mob its own AI, all the mod's mobs, and their numbers; grass, dirt, flowers, and myself that I can move; now the
// titan just flickers between me and the enemy"). A small 3D world of blocks with the mod's mobs (their real models),
// each with its own mind from the mod's code (goals and numbers below, with the file each comes from), and you: walk with
// WASD or the stick, hit with a click or the button. The titan keeps its target until it is beaten or far away (the
// flickering came from picking the nearest enemy every tick), and never attacks you.
import { el, lang, achieve } from '../core.js';
import { found } from '../eggs.js';
import { playerHead, tile } from '../sprites.js';
import { sfx } from '../audio.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const N = (ru, en, tr) => ({ ru, en, tr });
// numbers from the mod's code; speed in blocks a second (the game's speed attribute × 10), damage in half-hearts
const KIND = {
  titan_golem: { name: N('Титан-голем', 'Titan golem', 'Titan golem'), hp: 600, dmg: 30, speed: 3.3, reach: 4, ai: 'titan', team: 'friend', sight: 24, size: 2.2, src: 'TitanGolem.java',
    goals: N('Охраняет тебя; цель держит, пока она жива и ближе 24 блоков; удар 30 на 4 блока; мега-лук 44 (шанс 0,2, перезарядка 3 с); прыжок на врага в 5–14 блоках раз в 4 с; реакция до 0,5 с и 20 % промахов. Без врагов идёт за тобой.',
      'Guards you; keeps its target while it lives and is within 24 blocks; a punch of 30 at 4 blocks; the mega bow 44 (chance 0.2, 3 s cooldown); a leap at enemies 5–14 blocks away every 4 s; reacts within 0.5 s and misses 20 %. With no enemies it follows you.', 'Seni korur; hedefini tutar; 4 blokta 30 yumruk; mega yay 44; 5–14 blokta sıçrama.') },
  little_titan: { name: N('Маленький титан', 'Little titan', 'Küçük titan'), hp: 120, dmg: 12, speed: 3, reach: 2.5, ai: 'titan', team: 'friend', sight: 24, src: 'LittleTitan.java',
    goals: N('Как титан, но 120 здоровья, удар 12, без лука, игрока не трогает никогда.', 'Like the titan but 120 health, a punch of 12, no bow, never a player.', 'Titan gibi ama 120 can, 12 yumruk, yay yok, oyuncuya asla.') },
  radioactive_zombie: { name: N('Радиоактивный зомби', 'Radioactive zombie', 'Radyoaktif zombi'), hp: 20, dmg: 3, speed: 2.3, reach: 1.6, ai: 'pounce', team: 'foe', src: 'RadZombie.java',
    goals: N('Ближний бой как у зомби; PounceGoal — прыжок на цель с 2–5 блоков.', 'Melee like a zombie; PounceGoal: a leap at the target from 2–5 blocks.', 'Zombi gibi yakın dövüş; 2–5 bloktan sıçrama.') },
  irradiated_brute: { name: N('Облучённый громила', 'Irradiated brute', 'Işınlanmış iri'), hp: 60, dmg: 9, speed: 2, reach: 2.2, ai: 'melee', team: 'foe', armor: 6, kb: 0.8, size: 1.3, src: 'RadBrute.java',
    goals: N('Медленный, 60 здоровья, удар 9, броня 6, почти не отлетает (0,8).', 'Slow, 60 health, a hit of 9, armor 6, hardly knocked back (0.8).', 'Yavaş, 60 can, 9 vuruş, zırh 6.') },
  wastes_stalker: { name: N('Сталкер пустошей', 'Wastes stalker', 'Çorak takipçisi'), hp: 18, dmg: 4, speed: 2.6, reach: 1.6, ai: 'melee', team: 'foe', sight: 32, src: 'WastesStalker.java',
    goals: N('18 здоровья, удар 4, замечает с 32 блоков.', '18 health, a hit of 4, sees you from 32 blocks.', '18 can, 4 vuruş, 32 bloktan görür.') },
  frost_skeleton: { name: N('Морозный скелет', 'Frost skeleton', 'Buz iskeleti'), hp: 26, dmg: 4, speed: 2.7, reach: 15, ai: 'archer', team: 'foe', src: 'FrostSkeleton.java',
    goals: N('Лук: держит дистанцию 6–12 блоков, стрела замедляет.', 'A bow: keeps 6–12 blocks away; its arrow slows you.', 'Yay: 6–12 blok uzak durur; oku yavaşlatır.') },
  radioactive_spider: { name: N('Радиоактивный паук', 'Radioactive spider', 'Radyoaktif örümcek'), hp: 22, dmg: 3, speed: 3.2, reach: 1.5, ai: 'pounce', team: 'foe', size: 1.5, src: 'RadSpider.java',
    goals: N('Быстрый (0,32), прыгает на цель.', 'Fast (0.32), leaps at its target.', 'Hızlı (0,32), hedefe sıçrar.') },
  radioactive_creeper: { name: N('Радиоактивный крипер', 'Radioactive creeper', 'Radyoaktif creeper'), hp: 24, dmg: 20, speed: 2.5, reach: 3, ai: 'creeper', team: 'foe', src: 'RadCreeper.java',
    goals: N('Подходит на 3 блока, раздувается 1,5 с и взрывается (радиус 3).', 'Comes within 3 blocks, swells for 1.5 s and blows up (radius 3).', '3 bloğa gelir, 1,5 sn şişer ve patlar.') },
  radioactive_rat: { name: N('Радиоактивная крыса', 'Radioactive rat', 'Radyoaktif sıçan'), hp: 10, dmg: 2, speed: 3.2, reach: 1.2, ai: 'melee', team: 'foe', alert: true, src: 'RadRat.java',
    goals: N('MeleeAttackGoal 1.1; ударили одну — нападают все (HurtByTarget, alertOthers).', 'MeleeAttackGoal 1.1; hit one and they all come (HurtByTarget, alertOthers).', 'Birine vur, hepsi gelir.') },
  glowhorn: { name: N('Сияющий рог', 'Glowhorn', 'Parlak boynuz'), hp: 40, dmg: 6, speed: 2.4, reach: 2, ai: 'neutral', team: 'neutral', armor: 4, alert: true, size: 1.4, src: 'Glowhorn.java',
    goals: N('Нейтральный: бродит, смотрит на игрока; ударили — укус 6 и зовёт своих.', 'Neutral: strolls, looks at players; hit it and it bites (6) and calls its own.', 'Tarafsız: vurursan ısırır (6) ve sürüsünü çağırır.') },
  temple_guardian: { name: N('Страж храма', 'Temple guardian', 'Tapınak muhafızı'), hp: 40, dmg: 5, speed: 2.4, reach: 16, ai: 'ranged', team: 'foe', armor: 6, every: [1.5, 2.5], src: 'TempleGuardian.java',
    goals: N('RangedAttackGoal(1.0, 30, 50, 16): выстрел раз в 1,5–2,5 с на 16 блоков; держится у храма.', 'RangedAttackGoal(1.0, 30, 50, 16): a shot every 1.5–2.5 s up to 16 blocks; stays by its temple.', 'Her 1,5–2,5 sn 16 bloğa atış.') },
  meteor_thrower: { name: N('Метатель метеоритов', 'Meteor thrower', 'Göktaşı fırlatıcı'), hp: 26, dmg: 3, speed: 2.5, reach: 16, ai: 'ranged', team: 'foe', armor: 4, every: [2, 3.5], src: 'MeteorThrower.java',
    goals: N('RangedAttackGoal(1.25, 40, 70, 16): метеорит раз в 2–3,5 с, скорость броска 0,9 + 0,06 × расстояние.', 'RangedAttackGoal(1.25, 40, 70, 16): a meteorite every 2–3.5 s, thrown at 0.9 + 0.06 × distance.', 'Her 2–3,5 sn bir göktaşı.') },
  void_tyrant: { name: N('Тиран Бездны', 'Void Tyrant', 'Boşluk Tiranı'), hp: 400, dmg: 12, speed: 3, reach: 14, ai: 'tyrant', team: 'foe', fly: true, every: [1.2, 2], src: 'VoidTyrant.java',
    goals: N('Босс: 400 здоровья, летает, сферы тёмной материи, удар 12.', 'A boss: 400 health, flies, dark matter orbs, a hit of 12.', 'Patron: 400 can, uçar, karanlık madde küreleri.') },
};
const ORDER = Object.keys(KIND);

export async function lab(view, which, opts = {}) {
  // opts.sandbox: the site launcher's test world (launcher.js): night in the wastes, a bed, the insomnia potion and coffee
  const sb = opts.sandbox || null;
  if (!sb) { view.classList.add('wide'); achieve('scientist'); }
  const { THREE, loadModel, buildCreature, move } = await import('../mc3d.js');
  const { OrbitControls } = await import('../../vendor/OrbitControls.js');
  if (!sb) view.append(el('h1', S('Лаборатория ИИ мобов', 'Mob AI lab', 'Yaratık YZ laboratuvarı')),
    el('p.lead', S('Все мобы мода в 3D, у каждого — свой ИИ и числа из кода мода. Ты тоже здесь: WASD/стрелки или джойстик — идти (Shift — бег), пробел — прыжок, клик или кнопка — бить, мышь — повернуть камеру.',
      'Every mob of the mod in 3D, each with its own AI and the numbers of the mod\'s code. You are here too: WASD/arrows or the stick to walk, a click or the button to hit, drag to turn the camera.',
      'Modun bütün yaratıkları 3D, her birinin kendi YZ\'si ve koddaki sayıları. Sen de buradasın: WASD ile yürü, tıkla ve vur.')));
  const canvas = el('canvas', { 'aria-label': S('Арена', 'Arena', 'Arena') });
  const overlay = el('div.lab-tags');
  const hud = el('div.lab-hud');
  const stick = el('div.lab-stick', el('i'));
  const hitBtn = el('button.lab-hit', { type: 'button' }, S('Удар', 'Hit', 'Vur'));
  const box = el('div.lab-box' + (sb ? '.sandbox' : ''), canvas, overlay, hud, stick, hitBtn);
  // the sandbox's own things: the hotbar, the effects, the bed button and the sleep screen
  const effectsBox = el('div.sb-effects'), sleepBox = el('div.sb-sleep', el('p')), useBtn = el('button.sb-use', { type: 'button', hidden: true }), barBox = el('div.sb-bar');
  if (sb) box.append(effectsBox, sleepBox, useBtn, barBox);
  const spawns = el('div.lab-spawn', ORDER.map(id => el('button.chip', { type: 'button', title: KIND[id].goals[lang()] || KIND[id].goals.en, onclick: () => spawn(id) },
    el('img', { src: `img/icon/${id}_spawn_egg.png`, alt: '', onerror: e => (e.target.style.display = 'none') }), KIND[id].name[lang()] || KIND[id].name.en)));
  const tools = el('div.row',
    el('button.btn.small', { type: 'button', onclick: () => wave() }, S('Волна врагов', 'Enemy wave', 'Düşman dalgası')),
    el('button.btn.ghost.small', { type: 'button', onclick: () => clearAll() }, S('Убрать всех', 'Clear all', 'Hepsini kaldır')),
    el('button.btn.ghost.small', { type: 'button', onclick: () => { me.hp = 20; me.dead = false; } }, S('Вылечиться', 'Heal', 'İyileş')));
  const info = el('div.lab-info');
  if (sb) tools.append(el('button.btn.ghost.small', { type: 'button', onclick: () => setNight(true) }, S('Снова ночь', 'Night again', 'Yine gece')));
  if (sb) view.append(el('p.small.muted', S('Управление: WASD/джойстик — идти, Shift — бег, пробел — прыжок, клик — удар, 1–4 — выбрать в хотбаре, R или правая кнопка — пить/бросить, E у кровати — лечь. На телефоне: нажми на ячейку хотбара.',
    'Controls: WASD/the stick to walk, Shift to run, Space to jump, click to hit, 1–4 to pick in the hotbar, R or the right button to drink/throw, E by the bed to lie down. On a phone: tap a hotbar slot.',
    'Kontroller: WASD yürü, Shift koş, boşluk zıpla, tıkla vur, 1–4 hotbar, R iç/at, yatakta E.')));
  view.append(box, el('h3', S('Призвать', 'Summon', 'Çağır')), spawns, tools, info,
    el('p.small.muted', S('Модель упрощена: мир маленький, физика простая, цели и числа — из файлов мода, указанных у каждого моба.', 'A simplified model: a small world, simple physics; the goals and numbers come from the mod\'s files named for each mob.', 'Basitleştirilmiş model: küçük dünya, basit fizik; hedefler ve sayılar modun dosyalarından.')));

  // ---------------------------------------------------------------- the world: blocks with grass, dirt, flowers and trees
  const SIZE = 36;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const FILM = /[?&]film\b/.test(location.search);       // the Shorts film the lab frame by frame (tools/video25)
  renderer.setPixelRatio(FILM ? Math.min(3, devicePixelRatio || 1) : Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const DAY = new THREE.Color(0x8fb8ff), NIGHT = new THREE.Color(0x141838);
  scene.background = (sb ? NIGHT : DAY).clone();
  scene.fog = new THREE.Fog(scene.background, 30, 70);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x556644, sb ? 0.75 : 1.4); scene.add(hemi);
  const sunL = new THREE.DirectionalLight(sb ? 0xb8c4ff : 0xffffff, sb ? 0.8 : 1.6); sunL.position.set(20, 40, 10); scene.add(sunL);
  let night = !!sb;
  function setNight(on) {
    night = on;
    scene.background.copy(on ? NIGHT : DAY); scene.fog.color.copy(scene.background);
    hemi.intensity = on ? 0.75 : 1.4; sunL.intensity = on ? 0.8 : 1.6; sunL.color.set(on ? 0xb8c4ff : 0xffffff);
    if (stars) stars.visible = on;
  }
  let stars = null;
  if (sb) {
    const pts = [];
    for (let i = 0; i < 400; i++) { const a = Math.random() * Math.PI * 2, e = 0.15 + Math.random() * 1.3, r = 90; pts.push(Math.cos(a) * Math.cos(e) * r + 18, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r + 18); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }));
    scene.add(stars);
  }
  const H = [], trees = new Set();
  const n2 = (x, z) => Math.sin(x * 0.21) * 1.2 + Math.cos(z * 0.17) * 1.2 + Math.sin((x + z) * 0.11) * 0.8;
  // the middle is flatter, so the fight is in the open
  for (let x = 0; x < SIZE; x++) { H[x] = []; for (let z = 0; z < SIZE; z++) { const d = Math.hypot(x - SIZE / 2, z - SIZE / 2), f = Math.min(1, Math.max(0.2, (d - 4) / 9)); H[x][z] = Math.max(1, Math.round(2 + n2(x, z) * f)); } }
  // the sandbox's bed: two flat blocks next to where you appear
  const BED = sb ? { x: Math.floor(SIZE / 2) - 3, z: Math.floor(SIZE / 2) - 1 } : null;
  if (BED) H[BED.x][BED.z + 1] = H[BED.x][BED.z];
  // trees around the edge, where they do not stand between the camera and you
  for (let i = 0; i < 40 && trees.size < 10; i++) { const x = 3 + Math.floor(Math.random() * (SIZE - 6)), z = 3 + Math.floor(Math.random() * (SIZE - 6)); if (Math.hypot(x - SIZE / 2, z - SIZE / 2) > 12) trees.add(x + ',' + z); }
  const tex = c => { const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t; };
  const grassTop = document.createElement('canvas'); grassTop.width = grassTop.height = 16;
  { const g = grassTop.getContext('2d'); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.random(); g.fillStyle = r < 0.3 ? '#5a9a2c' : r < 0.6 ? '#6cae34' : '#64a430'; g.fillRect(x, y, 1, 1); } }
  if (sb) { const g = grassTop.getContext('2d'); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.random(); g.fillStyle = r < 0.3 ? '#6a4a9a' : r < 0.6 ? '#7c58b0' : '#7250a6'; g.fillRect(x, y, 1, 1); } }
  const mats = { top: new THREE.MeshLambertMaterial({ map: tex(grassTop) }), side: new THREE.MeshLambertMaterial({ map: tex(tile(sb ? 'wastes_grass' : 'grass', 16, 5)) }), dirt: new THREE.MeshLambertMaterial({ map: tex(tile('dirt', 16, 6)) }),
    log: new THREE.MeshLambertMaterial({ map: tex(tile('wood', 16, 7)) }), leaves: new THREE.MeshLambertMaterial({ map: tex(tile('leaves', 16, 8)), color: sb ? 0xc49cff : 0xffffff }) };
  const geo = { top: [], side: [], dirt: [], log: [], leaves: [] };
  const quad = (arr, a, b, c, d) => arr.push([a, b, c, d]);
  const solid = new Set();
  const key = (x, y, z) => x + ',' + y + ',' + z;
  for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) for (let y = 0; y < H[x][z]; y++) solid.add(key(x, y, z));
  for (const t of trees) { const [x, z] = t.split(',').map(Number); const b = H[x][z]; for (let y = b; y < b + 4; y++) solid.add(key(x, y, z)); }
  const leafSet = new Set();
  for (const t of trees) { const [x, z] = t.split(',').map(Number); const b = H[x][z] + 3; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 0; dy < 3; dy++) { if (Math.abs(dx) + Math.abs(dz) > (dy === 2 ? 1 : 3)) continue; const k = key(x + dx, b + dy, z + dz); if (!solid.has(k)) { leafSet.add(k); } } }
  const isSolid = (x, y, z) => solid.has(key(x, y, z)) || leafSet.has(key(x, y, z));
  function addBlock(x, y, z, kind) {
    const faces = [[0, 1, 0, 'top'], [0, -1, 0, 'bottom'], [1, 0, 0, 's'], [-1, 0, 0, 's'], [0, 0, 1, 's'], [0, 0, -1, 's']];
    for (const [dx, dy, dz, f] of faces) {
      if (isSolid(x + dx, y + dy, z + dz)) continue;
      const m = kind === 'grass' ? (f === 'top' ? 'top' : f === 'bottom' ? 'dirt' : 'side') : kind;
      const v = [];
      if (dy === 1) v.push([x, y + 1, z + 1], [x + 1, y + 1, z + 1], [x + 1, y + 1, z], [x, y + 1, z]);
      else if (dy === -1) v.push([x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]);
      else if (dx === 1) v.push([x + 1, y, z + 1], [x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1]);
      else if (dx === -1) v.push([x, y, z], [x, y, z + 1], [x, y + 1, z + 1], [x, y + 1, z]);
      else if (dz === 1) v.push([x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]);
      else v.push([x + 1, y, z], [x, y, z], [x, y + 1, z], [x + 1, y + 1, z]);
      quad(geo[m], ...v);
    }
  }
  for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) { const h = H[x][z]; addBlock(x, h - 1, z, 'grass'); if (h > 1) for (let y = Math.max(0, h - 3); y < h - 1; y++) addBlock(x, y, z, 'dirt'); }
  for (const t of trees) { const [x, z] = t.split(',').map(Number); for (let y = H[x][z]; y < H[x][z] + 4; y++) addBlock(x, y, z, 'log'); }
  for (const k of leafSet) { const [x, y, z] = k.split(',').map(Number); addBlock(x, y, z, 'leaves'); }
  for (const [m, quads] of Object.entries(geo)) {
    if (!quads.length) continue;
    const pos = [], uv = [], idx = [];
    quads.forEach((q, i) => { q.forEach(p => pos.push(...p)); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mats[m]); if (m === 'leaves') { mats.leaves.transparent = false; } scene.add(mesh);
  }
  // flowers: two crossed pictures on the grass
  const FL = sb ? ['#aaec54', '#b478ff', '#62e0ff'] : ['#ffd23f', '#ff5a6e', '#b478ff', '#78c8ff', '#ffffff'];
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(Math.random() * SIZE), z = Math.floor(Math.random() * SIZE);
    if (trees.has(x + ',' + z)) continue;
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
    g.fillStyle = '#3c8a2a'; g.fillRect(7, 6, 2, 10); g.fillStyle = FL[i % FL.length]; g.fillRect(5, 2, 6, 5); g.fillStyle = '#fff6'; g.fillRect(6, 3, 2, 2);
    const m = new THREE.MeshLambertMaterial({ map: tex(c), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    for (const r of [Math.PI / 4, -Math.PI / 4]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), m); p.position.set(x + 0.5, H[x][z] + 0.4, z + 0.5); p.rotation.y = r; scene.add(p); }
  }
  const ground = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z); if (xi < 0 || zi < 0 || xi >= SIZE || zi >= SIZE) return -10; return trees.has(xi + ',' + zi) ? H[xi][zi] + 4 : H[xi][zi]; };

  // ---------------------------------------------------------------- you: a body in the suit of the wastes and your own head
  const meG = new THREE.Group();
  const bodyM = new THREE.MeshLambertMaterial({ color: 0x7a5cc7 }), legM = new THREE.MeshLambertMaterial({ color: 0x3d2a78 });
  const headTex = tex(playerHead());
  const headM = [new THREE.MeshLambertMaterial({ color: 0x9a90c0 }), new THREE.MeshLambertMaterial({ color: 0x9a90c0 }), new THREE.MeshLambertMaterial({ color: 0xc9c6d6 }), new THREE.MeshLambertMaterial({ color: 0x9a90c0 }), new THREE.MeshLambertMaterial({ map: headTex }), new THREE.MeshLambertMaterial({ color: 0x9a90c0 })];
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), headM); head.position.y = 1.55;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.25), bodyM); body.position.y = 0.95;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.6, 0.24), legM), legR = legL.clone(); legL.position.set(-0.13, 0.3, 0); legR.position.set(0.13, 0.3, 0);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, 0.22), bodyM), armR = armL.clone(); armL.position.set(-0.37, 0.95, 0); armR.position.set(0.37, 0.95, 0);
  meG.add(head, body, legL, legR, armL, armR); scene.add(meG);
  for (const ms of [800, 1600, 3000, 6000]) setTimeout(() => { headTex.needsUpdate = true; }, ms);
  const me = { x: SIZE / 2, z: SIZE / 2, y: 0, vy: 0, yaw: 0, hp: 20, max: 20, dead: false, cool: 0, hurtT: 0, slow: 0, isMe: true, kind: 'me', team: 'me' };
  me.y = ground(me.x, me.z);

  // ---------------------------------------------------------------- the sandbox: a bed, the potions, coffee and sleep
  // As in the mod (Content216, PlayerSleepMixin): the potion gives 3:00 of insomnia, coffee 0:30 of speed and 1:00 of
  // insomnia; with insomnia the sleep counter stops at 50 of 100 (the screen half dark) and the line is repeated every
  // 2 seconds until you get up or the effect ends; then the sleep goes on to the morning.
  const fx = { insomnia: 0, speed: 0 };
  let sleeping = false, sleepCount = 0, tellT = 0, slot = 0, drinking = 0, drinkWhat = null, toldInsomnia = false;
  const W = k => (sb && sb.words ? sb.words(k) : k);
  const say = (text, secs = 2.5) => { const p = sleepBox.firstChild; p.textContent = text; p.style.opacity = 1; clearTimeout(say.t); say.t = setTimeout(() => (p.style.opacity = 0), secs * 1000); };
  function bottle(splash) {
    // our own little bottle (the game's potion picture is not copied): glass, a cork, the insomnia colour 0x7A5CC7
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    px(6, 1, 4, 2, '#8a5a32'); px(6, 3, 4, 2, '#cfe8ff');
    if (splash) { px(4, 5, 8, 1, '#cfe8ff'); px(3, 6, 10, 8, '#cfe8ff'); px(4, 7, 8, 6, '#7a5cc7'); px(5, 8, 2, 2, '#b9a4ff'); px(3, 14, 10, 1, '#9fb8d8'); }
    else { px(4, 5, 8, 2, '#cfe8ff'); px(3, 7, 10, 7, '#cfe8ff'); px(4, 8, 8, 5, '#7a5cc7'); px(5, 9, 2, 2, '#b9a4ff'); px(4, 14, 8, 1, '#9fb8d8'); }
    return c.toDataURL();
  }
  const ITEMS = sb ? [
    { id: 'hand', name: S('Рука', 'Hand', 'El'), icon: 'img/icon/luminite_glove.png' },
    { id: 'potion', name: W('item.minecraft.potion.effect.insomnia'), icon: bottle(false) },
    { id: 'splash', name: W('item.minecraft.splash_potion.effect.insomnia'), icon: bottle(true) },
    { id: 'coffee', name: W('item.cosmiccannon.coffee_cup'), icon: sb.coffeeIcon || 'img/icon/coffee_cup.png' },
  ] : [];
  function paintBar() {
    barBox.replaceChildren(...ITEMS.map((it, i) => el('button.sb-slot' + (i === slot ? '.on' : ''), { type: 'button', title: it.name, 'aria-label': it.name, onclick: () => { slot = i; paintBar(); useItem(); } },
      el('img', { src: it.icon, alt: '' }), el('small', String(i + 1)))));
  }
  function useItem() {
    const it = ITEMS[slot];
    if (!it || me.dead || sleeping) return;
    if (it.id === 'hand') { attack(); return; }
    if (it.id === 'splash') { throwSplash(); return; }
    if (drinking > 0) return;
    drinking = 1.6; drinkWhat = it.id; say(S('Пьёшь…', 'Drinking…', 'İçiyorsun…'), 1.6); sfx('select');
  }
  function drunk(what) {
    if (what === 'potion') { fx.insomnia = Math.max(fx.insomnia, 180); sb.log('INFO', `${S('Игрок выпил', 'The player drank', 'Oyuncu içti')}: ${W('item.minecraft.potion.effect.insomnia')} → ${W('effect.cosmiccannon.insomnia')} 3:00`); }
    if (what === 'coffee') { fx.speed = Math.max(fx.speed, 30); fx.insomnia = Math.max(fx.insomnia, 60); sb.log('INFO', `${S('Игрок выпил', 'The player drank', 'Oyuncu içti')}: ${W('item.cosmiccannon.coffee_cup')} → ${S('Скорость', 'Speed', 'Hız')} 0:30, ${W('effect.cosmiccannon.insomnia')} 1:00`); }
    sfx('power');
  }
  function throwSplash() {
    const fxx = Math.sin(me.yaw), fzz = Math.cos(me.yaw);
    const to = { x: me.x + fxx * 5, z: me.z + fzz * 5 }; to.y = ground(to.x, to.z) - 1;
    shoot({ x: me.x, y: me.y - 0.2, z: me.z, team: 'me', isMe: true }, to, 'splash', 0, 9);
    sfx('shoot');
  }
  function splashAt(x, y, z) {
    puff(x, y + 0.5, z, 0x9c7cff, 40, 0.18, 1.3); puff(x, y + 0.5, z, 0xd8ccff, 30, 0.12, 1.6); sfx('splash');
    // the cloud of the splash potion: a sphere that grows to its reach (4 blocks) and fades
    const ring = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: 0xa88cff, transparent: true, opacity: 0.45, depthWrite: false }));
    ring.position.set(x, y + 0.3, z); ring.scale.setScalar(0.2); scene.add(ring);
    rings.push({ m: ring, t: 0 });
    let n = 0;
    for (const o of [me, ...mobs]) {
      if (o.isMe ? o.dead : !o.alive) continue;
      const d = Math.hypot(o.x - x, o.z - z);
      if (d > 4) continue;
      const secs = Math.round(180 * 0.75 * (1 - d / 4));       // the game: 3/4 of the time at the centre, less further away
      if (secs <= 0) continue;
      if (o.isMe) fx.insomnia = Math.max(fx.insomnia, secs); else { o.insomnia = Math.max(o.insomnia || 0, secs); n++; }
    }
    sb.log('INFO', `${W('item.minecraft.splash_potion.effect.insomnia')}: ${S('задело мобов', 'mobs hit', 'etkilenen yaratık')} ${n}`);
  }
  let bedMesh = null;
  if (BED) {
    const top = H[BED.x][BED.z];
    bedMesh = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 2), new THREE.MeshLambertMaterial({ map: tex(tile('wood', 16, 3)) }));
    frame.position.set(0.5, 0.15, 1);
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.26, 1.5), new THREE.MeshLambertMaterial({ color: 0x7a5cc7 }));
    sheet.position.set(0.5, 0.43, 1.25);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.3, 0.5), new THREE.MeshLambertMaterial({ color: 0xf2f0fa }));
    pillow.position.set(0.5, 0.45, 0.25);
    bedMesh.add(frame, sheet, pillow);
    bedMesh.position.set(BED.x, top, BED.z);
    scene.add(bedMesh);
  }
  const nearBed = () => BED && Math.hypot(me.x - (BED.x + 0.5), me.z - (BED.z + 1)) < 2.6;
  function lie() {
    if (!BED || me.dead) return;
    if (sleeping) { getUp(); return; }
    if (!night) { say(S('Спать можно только ночью', 'You can sleep only at night', 'Sadece gece uyuyabilirsin')); return; }
    if (mobs.some(m => m.alive && m.team === 'foe' && Math.hypot(m.x - me.x, m.z - me.z) < 8)) { say(S('Сейчас нельзя отдыхать: рядом монстры', 'You may not rest now; there are monsters nearby', 'Şimdi dinlenemezsin; yakında canavarlar var')); return; }
    sleeping = true; sleepCount = 0; tellT = 0;
    me.x = BED.x + 0.5; me.z = BED.z + 1.85; me.y = H[BED.x][BED.z] + 0.56; me.vy = 0;
    sb.log('INFO', S('Игрок лёг в кровать', 'The player lay down in the bed', 'Oyuncu yatağa yattı'));
    if (fx.insomnia > 0 && !toldInsomnia) { toldInsomnia = true; sb.onAchieve('insomniac'); }
  }
  function getUp() {
    if (!sleeping) return;
    sleeping = false; sleepCount = 0; sleepBox.style.background = '';
    me.x = BED.x + 1.6; me.z = BED.z + 1; me.y = ground(me.x, me.z);
  }
  if (sb) {
    paintBar();
    useBtn.addEventListener('click', lie);
    canvas.addEventListener('contextmenu', e => { e.preventDefault(); useItem(); });
    say(S('Ночь в пустошах. Кровать рядом, в хотбаре — зелья бессонницы и кофе.', 'Night in the wastes. The bed is next to you; the hotbar has insomnia potions and coffee.', 'Çoraklarda gece. Yatak yanında; hotbarda uykusuzluk iksirleri ve kahve var.'), 5);
  }
  const sbKeys = e => {
    if (!sb || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code];
    if (n != null) { slot = n; paintBar(); }
    else if (e.code === 'KeyE' && (nearBed() || sleeping)) lie();
    else if (e.code === 'KeyR') useItem();
  };
  addEventListener('keydown', sbKeys);
  function sandboxTick(dt) {
    fx.insomnia = Math.max(0, fx.insomnia - dt); fx.speed = Math.max(0, fx.speed - dt);
    for (const m of mobs) if (m.insomnia > 0) { m.insomnia -= dt; if (Math.random() < dt * 4) puff(m.x, m.y + (m.h || 2), m.z, 0x9c7cff, 1); }
    if (fx.insomnia > 0 && Math.random() < dt * 5) puff(me.x + (Math.random() - 0.5) * 0.6, me.y + 1 + Math.random() * 0.8, me.z + (Math.random() - 0.5) * 0.6, 0x9c7cff, 1, 0.1, 0.4);   // the effect's swirl, as the game shows it
    if (drinking > 0) { drinking -= dt; if (drinking <= 0) drunk(drinkWhat); }
    // the sleep counter: 20 a second to 100, stopped at 50 by insomnia (the mod's HALF_DARK)
    if (sleeping) {
      me.x = BED.x + 0.5; me.z = BED.z + 1.85; me.y = H[BED.x][BED.z] + 0.56;
      sleepCount = Math.min(fx.insomnia > 0 ? 50 : 100, sleepCount + dt * 20);
      if (fx.insomnia > 0 && sleepCount >= 50) { tellT -= dt; if (tellT <= 0) { tellT = 2; say(W('message.cosmiccannon.insomnia'), 2.2); } }
      sleepBox.style.background = `rgba(6, 4, 20, ${(sleepCount / 100).toFixed(3)})`;
      if (sleepCount >= 100) {
        getUp(); setNight(false);
        say(S('Утро! Ночь прошла.', 'Morning! The night is over.', 'Sabah! Gece bitti.'), 3); sfx('win');
        sb.log('INFO', S('Ночь пропущена: игрок выспался', 'The night was skipped: the player slept', 'Gece atlandı'));
      }
    }
    useBtn.hidden = !(sleeping || nearBed());
    useBtn.textContent = sleeping ? S('Встать', 'Leave bed', 'Yataktan kalk') : S('Лечь (E)', 'Lie down (E)', 'Yat (E)');
    const rows = [];
    if (fx.insomnia > 0) rows.push(el('div', el('img', { src: sb.insomniaIcon || 'img/icon/coffee_cup.png', alt: '' }), el('span', `${W('effect.cosmiccannon.insomnia')} ${Math.floor(fx.insomnia / 60)}:${String(Math.floor(fx.insomnia % 60)).padStart(2, '0')}`)));
    if (fx.speed > 0) rows.push(el('div', el('b', '»'), el('span', `${S('Скорость', 'Speed', 'Hız')} 0:${String(Math.floor(fx.speed)).padStart(2, '0')}`)));
    effectsBox.replaceChildren(...rows);
  }

  const orbit = new OrbitControls(camera, canvas);
  orbit.enablePan = false; orbit.minDistance = 5; orbit.maxDistance = 26; orbit.maxPolarAngle = Math.PI * 0.42;
  camera.position.set(me.x + 3, me.y + 9, me.z + 11); orbit.target.set(me.x, me.y + 1, me.z); orbit.update();

  // ---------------------------------------------------------------- the mobs
  const mobs = [], shots = [];
  let battle = null, running = true, camLook = null;
  async function spawn(id, at) {
    if (mobs.length >= 30) return;
    const K = KIND[id];
    const a = Math.random() * Math.PI * 2, r = 9 + Math.random() * 5;
    const x = at ? at.x : Math.max(2, Math.min(SIZE - 3, me.x + Math.cos(a) * r)), z = at ? at.z : Math.max(2, Math.min(SIZE - 3, me.z + Math.sin(a) * r));
    const m = { id, K, x, z, y: ground(x, z) + (K.fly ? 4 : 0), vy: 0, yaw: 0, hp: K.hp, max: K.hp, team: K.team, target: null, lostT: 0, cool: 1, react: 0, swell: 0, leapCool: 2, t: Math.random() * 3, state: '', hurtBy: null, alive: true, tag: el('div.lab-tag') };
    mobs.push(m);
    overlay.append(m.tag);
    try {
      const model = await loadModel(id); const api = await buildCreature(model);
      if (!m.alive || !running) { api.dispose(); return; }
      m.api = api; m.plan = model.poses || 'humanoid'; m.h = api.height(); scene.add(api.root);
    } catch (e) { m.api = null; m.h = 2; }
    if (battle && K.team === 'foe') battle.count++;
    sfx('pickup');
  }
  function wave() {
    battle = { count: 0, scratch: false };
    for (const id of ['radioactive_zombie', 'radioactive_zombie', 'radioactive_spider', 'frost_skeleton', 'radioactive_rat', 'radioactive_rat']) spawn(id);
    if (!mobs.some(m => m.id === 'titan_golem' && m.alive)) spawn('titan_golem', { x: me.x + 2, z: me.z + 2 });
  }
  function clearAll() { for (const m of mobs) remove(m); mobs.length = 0; shots.length = 0; battle = null; }
  function remove(m) { m.alive = false; if (m.api) { scene.remove(m.api.root); m.api.dispose(); } m.tag.remove(); }

  // ---------------------------------------------------------------- minds
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const enemiesOf = m => {
    if (m.team === 'friend') return mobs.filter(o => o.alive && (o.team === 'foe' || (o.team === 'neutral' && o.target && (o.target === me || o.target.team === 'friend'))));
    if (m.team === 'foe') return [me.dead ? null : me, ...mobs.filter(o => o.alive && o.team === 'friend')].filter(Boolean);
    return [];
  };
  function hurt(v, dmg, by) {
    if (v.isMe) {
      if (v.dead || v.hurtT > 0) return;
      v.hp -= dmg; v.hurtT = 0.5; sfx('hurt'); if (battle) battle.scratch = true;
      if (by && by.team !== 'friend') for (const f of mobs) if (f.alive && f.team === 'friend' && !f.target) { f.target = by; f.lostT = 0; }
      if (v.hp <= 0) { v.dead = true; v.hp = 0; sfx('lose'); }
      return;
    }
    const armor = v.K.armor || 0;
    const d = dmg * (1 - Math.min(20, armor) * 0.04);
    v.hp -= d; v.hurtT = 0.3; v.hurtBy = by;
    if (by && by !== v && (v.team !== 'friend' ? true : !v.target && !by.isMe)) { v.target = by; v.lostT = 0; }
    if (by && v.K.alert) for (const o of mobs) if (o.alive && o.id === v.id && o !== v && dist(o, v) < 16) { o.target = by; o.lostT = 0; }
    const kb = 1 - (v.K.kb || 0);
    if (by) { const L = dist(v, by) || 1; v.x += (v.x - by.x) / L * 0.6 * kb; v.z += (v.z - by.z) / L * 0.6 * kb; }
    if (v.hp <= 0) { v.alive = false; sfx('hit'); setTimeout(() => remove(v), 600); }
  }
  function stepTo(m, tx, tz, speed, dt) {
    const L = Math.hypot(tx - m.x, tz - m.z);
    if (L < 0.05) return true;
    const s = Math.min(L, speed * dt), nx = m.x + (tx - m.x) / L * s, nz = m.z + (tz - m.z) / L * s;
    m.yaw = Math.atan2(tx - m.x, tz - m.z);
    if (m.K && m.K.fly) { m.x = nx; m.z = nz; return false; }
    m.moving = true;
    walkTo(m, nx, nz);
    return false;
  }
  // one step: a block one higher is hopped onto (like the game's jump control), a taller one (a tree) is walked around
  function walkTo(o, nx, nz) {
    const gy = ground(nx, nz);
    if (gy <= o.y + 0.05) { o.x = nx; o.z = nz; return; }
    if (gy - o.y <= 1.1) { if (o.vy === 0) o.vy = 6.5; return; }
    o.side = o.side || (Math.random() < 0.5 ? 1 : -1);
    const dx = nx - o.x, dz = nz - o.z, sx = o.x - dz * o.side, sz = o.z + dx * o.side;
    if (ground(sx, sz) <= o.y + 0.05) { o.x = sx; o.z = sz; } else o.side = -o.side;
  }
  function shoot(from, to, kind, dmg, speed = 14) {
    const sx = from.x, sy = from.y + 1.5, sz = from.z, L = Math.hypot(to.x - sx, (to.y + 1) - sy, to.z - sz) || 1;
    const t = L / speed;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(kind === 'orb' ? 0.35 : kind === 'splash' ? 0.2 : 0.15, 8, 6), new THREE.MeshBasicMaterial({ color: kind === 'arrow' ? 0x9ad8ff : kind === 'orb' ? 0x9c3cff : kind === 'mega' ? 0xffd23f : kind === 'splash' ? 0xb9a4ff : 0xff8a3c }));
    mesh.position.set(sx, sy, sz); scene.add(mesh);
    shots.push({ x: sx, y: sy, z: sz, vx: (to.x - sx) / t, vy: ((to.y + 1) - sy) / t + 4.9 * t * (kind === 'orb' ? 0 : 1), vz: (to.z - sz) / t, kind, dmg, from, mesh, life: 4, g: kind === 'orb' ? 0 : 9.8 });
  }
  function think(m, dt) {
    const K = m.K;
    m.cool -= dt; m.leapCool -= dt; m.moving = false;
    // the target: kept while it lives and is near (this is what stops the titan flickering between you and a zombie)
    if (m.target && (!(m.target.isMe ? !m.target.dead : m.target.alive) || dist(m, m.target) > (K.sight || 24) * 1.25)) m.target = null;
    if (!m.target && K.ai !== 'neutral') {
      m.react -= dt;
      if (m.react <= 0) {
        m.react = K.ai === 'titan' ? Math.random() * 0.5 : 0.25;
        const list = enemiesOf(m).filter(o => dist(m, o) < (K.sight || 16));
        list.sort((a, b) => dist(m, a) - dist(m, b));
        m.target = list[0] || null;
      }
    }
    const tg = m.target;
    if (K.ai === 'titan') {
      if (!tg) { m.state = S('Идёт за тобой', 'Follows you', 'Seni takip ediyor'); if (dist(m, me) > 5) stepTo(m, me.x, me.z, K.speed * 0.8, dt); return; }
      const d = dist(m, tg);
      if (m.id === 'titan_golem' && d > K.reach + 1 && d < 14 && m.cool <= 0 && Math.random() < 0.2 * dt * 10) { m.state = S('Мега-лук', 'Mega bow', 'Mega yay'); shoot(m, tg, 'mega', 44, 22); m.cool = 3; return; }
      if (d >= 5 && d <= 14 && m.leapCool <= 0 && m.vy === 0) { m.state = S('Прыжок на врага', 'Leaps at the enemy', 'Düşmana sıçrıyor'); m.vy = 7; m.leap = { tx: tg.x, tz: tg.z }; m.leapCool = 4; return; }
      if (d > K.reach) { m.state = S('Идёт к цели: ', 'Goes for: ', 'Hedefe gidiyor: ') + nameOf(tg); stepTo(m, tg.x, tg.z, K.speed, dt); return; }
      m.state = S('Бьёт: ', 'Punches: ', 'Vuruyor: ') + nameOf(tg);
      if (m.cool <= 0) { m.cool = 1.2; m.swing = 0.4; if (Math.random() > 0.2) hurt(tg, K.dmg, m); else m.state = S('Промах!', 'Missed!', 'Iska!'); }
      return;
    }
    if (K.ai === 'neutral' && !tg) { m.state = S('Бродит', 'Strolls', 'Geziyor'); wander(m, dt); return; }
    if (!tg) { m.state = S('Бродит', 'Strolls', 'Geziyor'); wander(m, dt); return; }
    const d = dist(m, tg);
    m.yaw = Math.atan2(tg.x - m.x, tg.z - m.z);
    if (K.ai === 'creeper') {
      if (d < 3) { m.swell += dt; m.state = S('Раздувается…', 'Swelling…', 'Şişiyor…'); if (m.swell >= 1.5) { explode(m); } return; }
      m.swell = Math.max(0, m.swell - dt); m.state = S('Подкрадывается', 'Creeps up', 'Sinsice yaklaşıyor'); stepTo(m, tg.x, tg.z, K.speed, dt); return;
    }
    if (K.ai === 'archer' || K.ai === 'ranged' || K.ai === 'tyrant') {
      const want = K.ai === 'archer' ? [6, 12] : [5, 14];
      if (d > want[1]) { stepTo(m, tg.x, tg.z, K.speed, dt); m.state = S('Сближается', 'Closes in', 'Yaklaşıyor'); }
      else if (d < want[0] && !K.fly) { stepTo(m, m.x - (tg.x - m.x), m.z - (tg.z - m.z), K.speed, dt); m.state = S('Отходит', 'Backs off', 'Geri çekiliyor'); }
      else m.state = S('Целится', 'Aims', 'Nişan alıyor');
      if (m.cool <= 0 && d <= K.reach) {
        const e = K.every || [1.5, 2.5]; m.cool = e[0] + Math.random() * (e[1] - e[0]); m.swing = 0.3;
        shoot(m, tg, K.ai === 'archer' ? 'arrow' : K.ai === 'tyrant' ? 'orb' : 'meteor', K.ai === 'archer' ? 4 : K.dmg, K.ai === 'ranged' && m.id === 'meteor_thrower' ? Math.min(17, 9 + d * 0.6) : 14);
        sfx('shoot');
      }
      return;
    }
    // melee and pounce
    if (K.ai === 'pounce' && d > 2 && d < 5 && m.leapCool <= 0 && m.vy === 0) { m.vy = 6; m.leap = { tx: tg.x, tz: tg.z }; m.leapCool = 2.5; m.state = S('Прыжок!', 'Pounce!', 'Sıçrama!'); return; }
    if (d > K.reach) { m.state = S('Гонится за: ', 'Chases: ', 'Kovalıyor: ') + nameOf(tg); stepTo(m, tg.x, tg.z, K.speed, dt); return; }
    m.state = S('Атакует: ', 'Attacks: ', 'Saldırıyor: ') + nameOf(tg);
    if (m.cool <= 0) { m.cool = 1; m.swing = 0.3; hurt(tg, K.dmg, m); }
  }
  function wander(m, dt) {
    m.t += dt;
    if (!m.wp || m.t > 4) { m.t = 0; m.wp = { x: Math.max(1, Math.min(SIZE - 2, m.x + (Math.random() - 0.5) * 10)), z: Math.max(1, Math.min(SIZE - 2, m.z + (Math.random() - 0.5) * 10)) }; }
    if (dist(m, m.wp) > 0.5) stepTo(m, m.wp.x, m.wp.z, m.K.speed * 0.5, dt);
  }
  function explode(m) {
    sfx('boom');
    for (const o of [me, ...mobs]) { if (o === m || (o.isMe ? o.dead : !o.alive)) continue; const d = dist(m, o); if (d < 3.5) hurt(o, m.K.dmg * (1 - d / 4), m); }
    m.hp = 0; m.alive = false; puff(m.x, m.y + 1, m.z, 0x9cff6a, 40); setTimeout(() => remove(m), 50);
  }
  const puffs = [], rings = [];
  function puff(x, y, z, color, n = 16, size = 0.12, speed = 1) { for (let i = 0; i < n; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshBasicMaterial({ color })); p.position.set(x, y, z); scene.add(p); puffs.push({ p, vx: (Math.random() - 0.5) * 6 * speed, vy: Math.random() * 5 * speed, vz: (Math.random() - 0.5) * 6 * speed, life: 0.8 }); } }
  const nameOf = o => o.isMe ? S('тебя', 'you', 'seni') : (o.K.name[lang()] || o.K.name.en);

  // ---------------------------------------------------------------- your controls
  const keys = {};
  const kd = e => { if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; keys[e.code] = true; if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code) && box.matches(':hover')) e.preventDefault(); };
  const ku = e => { keys[e.code] = false; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  let downAt = 0, downXY = [0, 0];
  canvas.addEventListener('pointerdown', e => { downAt = performance.now(); downXY = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => { if (performance.now() - downAt < 300 && Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) < 6) attack(); });
  hitBtn.addEventListener('pointerdown', e => { e.preventDefault(); attack(); });
  const joy = { x: 0, y: 0, id: null };
  stick.addEventListener('pointerdown', e => { joy.id = e.pointerId; stick.setPointerCapture(e.pointerId); moveJoy(e); });
  stick.addEventListener('pointermove', e => { if (joy.id === e.pointerId) moveJoy(e); });
  const endJoy = () => { joy.id = null; joy.x = joy.y = 0; stick.firstChild.style.transform = ''; };
  stick.addEventListener('pointerup', endJoy); stick.addEventListener('pointercancel', endJoy);
  function moveJoy(e) { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } joy.x = x; joy.y = y; stick.firstChild.style.transform = `translate(${x * 30}px, ${y * 30}px)`; }
  function attack() {
    if (me.dead || me.cool > 0) return;
    me.cool = 0.45; me.swing = 0.3; sfx('shoot');
    const near = mobs.filter(m => m.alive && m.team !== 'friend' && dist(m, me) < 3.2 && Math.abs(m.y - me.y) < 3).sort((a, b) => dist(a, me) - dist(b, me))[0];
    if (near) { me.yaw = Math.atan2(near.x - me.x, near.z - me.z); hurt(near, 6, me); puff(near.x, near.y + 1.2, near.z, 0xffffff, 8); }
  }

  // ---------------------------------------------------------------- the loop
  function resize() { const r = box.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(box); resize();
  let last = performance.now(), infoT = 0;
  const v3 = new THREE.Vector3();
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // you
    me.cool -= dt; me.hurtT -= dt; me.slow -= dt;
    if (sb) sandboxTick(dt);
    if (me.goal && !me.dead && !sleeping) {                 // a walk set from outside (the Shorts' film)
      const dx = me.goal.x - me.x, dz = me.goal.z - me.z, L = Math.hypot(dx, dz);
      if (L < 0.08) me.goal = null;
      else {
        const sp = (me.goal.run ? 5.6 : 4.3) * (fx.speed > 0 ? 1.2 : 1), k = Math.min(L, sp * dt) / L;
        walkTo(me, me.x + dx * k, me.z + dz * k); me.yaw = Math.atan2(dx, dz); me.walk = (me.walk || 0) + dt * (me.goal.run ? 11 : 8);
      }
    }
    if (!me.dead && !sleeping) {
      let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y;
      const L = Math.hypot(ix, iz);
      if (L > 0.1) {
        const cy = Math.atan2(camera.position.x - orbit.target.x, camera.position.z - orbit.target.z);
        const mx = (ix * Math.cos(cy) + iz * Math.sin(cy)) / Math.max(1, L), mz = (-ix * Math.sin(cy) + iz * Math.cos(cy)) / Math.max(1, L);
        const sprint = keys.ShiftLeft || keys.ShiftRight || Math.hypot(joy.x, joy.y) > 0.92;
        const sp = (sprint ? 5.6 : 4.3) * (me.slow > 0 ? 0.6 : 1) * (fx.speed > 0 ? 1.2 : 1);
        const nx = Math.max(0.3, Math.min(SIZE - 0.3, me.x + mx * sp * dt)), nz = Math.max(0.3, Math.min(SIZE - 0.3, me.z + mz * sp * dt));
        walkTo(me, nx, nz);
        me.yaw = Math.atan2(mx, mz); me.walk = (me.walk || 0) + dt * 8;
      }
      if (keys.Space && me.vy === 0 && me.y <= ground(me.x, me.z) + 0.01) me.vy = 6.5;
    }
    for (const o of [me, ...mobs]) {
      if (o.isMe && sleeping) continue;
      if (o.isMe || o.alive) {
        const gy = ground(o.x, o.z) + (o.K && o.K.fly ? 4 + Math.sin(now / 600) * 0.5 : 0);
        if (o.K && o.K.fly) { o.y += (gy - o.y) * Math.min(1, dt * 3); }
        else { o.vy -= 18 * dt; o.y += o.vy * dt; if (o.y <= gy) { o.y = gy; o.vy = 0; o.leap = null; } else if (o.leap) { stepTo(o, o.leap.tx, o.leap.tz, 9, dt); } }
      }
    }
    for (const m of mobs) if (m.alive) think(m, dt);
    const bodies = [me, ...mobs.filter(m => m.alive && !(m.K && m.K.fly))];
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i], c = bodies[j];
      if (a.isMe && a.dead) continue;
      const ra = a.isMe ? 0.35 : 0.45 * (a.K.size || 1), rc = c.isMe ? 0.35 : 0.45 * (c.K.size || 1);
      const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz), min = ra + rc;
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2, ux = dx / d, uz = dz / d;
        const wa = a.isMe ? 0.5 : (a.K.kb || 0), wc = c.K.kb || 0;
        if (ground(a.x - ux * push, a.z - uz * push) <= a.y + 0.05) { a.x -= ux * push * (1 - wa * 0.5); a.z -= uz * push * (1 - wa * 0.5); }
        if (ground(c.x + ux * push, c.z + uz * push) <= c.y + 0.05) { c.x += ux * push * (1 - wc * 0.5); c.z += uz * push * (1 - wc * 0.5); }
      }
    }
    // shots
    for (const s of shots) {
      s.life -= dt; s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.mesh.position.set(s.x, s.y, s.z);
      if (s.y < ground(s.x, s.z)) { s.life = 0; if (s.kind === 'splash') splashAt(s.x, ground(s.x, s.z), s.z); }
      for (const o of [me, ...mobs]) {
        if (s.life <= 0 || o === s.from || (o.isMe ? o.dead : !o.alive) || s.kind === 'splash') continue;
        if (s.from.team === o.team || (s.from.team === 'friend' && o.isMe) || (s.from.isMe && o.team === 'friend')) continue;
        if (Math.hypot(o.x - s.x, o.z - s.z) < 0.8 && s.y > o.y && s.y < o.y + 2.6) { hurt(o, s.dmg, s.from); if (s.kind === 'arrow' && o.isMe) me.slow = 2; s.life = 0; puff(s.x, s.y, s.z, 0xffffff, 6); }
      }
    }
    for (const s of shots) if (s.life <= 0 && s.mesh) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh = null; }
    for (let i = shots.length - 1; i >= 0; i--) if (!shots[i].mesh) shots.splice(i, 1);
    for (const p of puffs) { p.life -= dt; p.vy -= 12 * dt; p.p.position.x += p.vx * dt; p.p.position.y += p.vy * dt; p.p.position.z += p.vz * dt; if (p.life <= 0 && p.p.parent) scene.remove(p.p); }
    for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].life <= 0) puffs.splice(i, 1);
    for (const r of rings) { r.t += dt; const k = Math.min(1, r.t / 0.45); r.m.scale.setScalar(0.2 + 3.8 * (1 - (1 - k) * (1 - k))); r.m.material.opacity = 0.45 * (1 - k); if (k >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.done = true; } }
    for (let i = rings.length - 1; i >= 0; i--) if (rings[i].done) rings.splice(i, 1);
    // a battle won without a scratch
    if (battle && battle.count >= 3 && !mobs.some(m => m.alive && m.team === 'foe')) {
      if (!battle.scratch && !me.dead) found('x_lab', 'lb6');
      sfx('win'); battle = null;
    }
    // draw: you and the mobs in their poses
    meG.position.set(me.x, me.y, me.z);
    if (sleeping) meG.rotation.set(-Math.PI / 2, 0, 0); else meG.rotation.set(0, me.yaw, 0);
    const sw = Math.sin(me.walk || 0) * 0.6;
    legL.rotation.x = sw; legR.rotation.x = -sw; armL.rotation.x = -sw * 0.8; armR.rotation.x = (me.swing > 0 ? -2.2 : sw * 0.8);
    me.swing = Math.max(0, (me.swing || 0) - dt);
    meG.visible = !(me.hurtT > 0 && Math.floor(now / 80) % 2);
    box.classList.toggle('hurt', me.hurtT > 0.3);
    for (const m of mobs) {
      if (!m.api) continue;
      m.api.root.position.set(m.x, m.y, m.z); m.api.root.rotation.y = m.yaw;
      m.api.rest();
      m.t += dt;
      const mv = m.swing > 0 ? move('attack', m.plan, 1 - m.swing) : m.moving ? move('walk', m.plan, m.t * 1.4) : move('idle', m.plan, m.t);
      m.api.pose(mv); m.swing = Math.max(0, (m.swing || 0) - dt);
      if (m.id === 'radioactive_creeper') m.api.root.scale.setScalar(1 + Math.min(0.25, m.swell * 0.16));
      m.api.mood(!m.alive ? 9 : m.hurtT > 0 ? 9 : m.insomnia > 0 ? 5 : m.target ? 1 : 0); m.hurtT = (m.hurtT || 0) - dt;
    }
    if (camLook) orbit.target.set(camLook.x, camLook.y, camLook.z); else orbit.target.lerp(v3.set(me.x, me.y + 1.2, me.z), 0.2);
    orbit.update();
    renderer.render(scene, camera);
    // tags over heads: name, health, what it is doing
    const r = canvas.getBoundingClientRect();
    for (const m of mobs) {
      if (!m.alive) { m.tag.style.display = 'none'; continue; }
      v3.set(m.x, m.y + (m.h || 2) + 0.3, m.z).project(camera);
      if (v3.z > 1) { m.tag.style.display = 'none'; continue; }
      m.tag.style.display = '';
      m.tag.style.left = ((v3.x + 1) / 2 * r.width) + 'px'; m.tag.style.top = ((1 - v3.y) / 2 * r.height) + 'px';
      m.tag.replaceChildren(el('i', { style: { width: Math.max(0, m.hp / m.max * 100) + '%', background: m.team === 'friend' ? '#aaec54' : m.team === 'neutral' ? '#ffd23f' : '#ff5470' } }), el('span', m.state || ''));
    }
    hud.textContent = (me.dead ? S('Ты погиб. «Вылечиться» — снова в бой.', 'You died. "Heal" to fight again.', 'Öldün. "İyileş" ile tekrar.') : '♥'.repeat(Math.ceil(me.hp / 2))) + (battle ? '   ' + S('Волна: ', 'Wave: ', 'Dalga: ') + mobs.filter(m => m.alive && m.team === 'foe').length : '');
    infoT -= dt;
    if (infoT <= 0) {
      infoT = 0.5;
      const kinds = [...new Set(mobs.filter(m => m.alive).map(m => m.id))];
      info.replaceChildren(...kinds.map(id => {
        const K = KIND[id], here = mobs.filter(m => m.alive && m.id === id);
        return el('div.lab-row', el('b', K.name[lang()] || K.name.en), el('small.muted', ' ' + K.src),
          el('div.lab-goal', K.goals[lang()] || K.goals.en),
          el('div.lab-now', here.slice(0, 4).map(m => el('span', `${Math.ceil(m.hp)}/${m.max} · ${m.state || '…'}`))));
      }));
    }
  }
  requestAnimationFrame(frame);
  if (FILM) window.__lab = { me, mobs, fx, BED, camera, orbit, spawn, wave, attack, lie, getUp, setNight, throwSplash, ground,
    pick: i => { slot = i; paintBar(); }, use: () => useItem(), state: () => ({ sleeping, sleepCount, drinking }), puff,
    goTo: (x, z, run = false) => { me.goal = { x, z, run }; }, look: p => { camLook = p; }, clear: () => clearAll() };
  if (FILM) orbit.minDistance = 1;
  spawn('titan_golem', { x: SIZE / 2 + 2, z: SIZE / 2 + 2 });
  return () => { running = false; ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('keydown', sbKeys); clearAll(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* fine */ } orbit.dispose(); };
}
