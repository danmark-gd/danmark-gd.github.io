// The 3D workshop: the mod's mobs with their own models, feelings on their faces, poses, moves, variants, pictures.
import { el, t, L, lang, data, achieve, store, reduced } from '../core.js';

const ORDER = ['titan_golem', 'little_titan', 'meteor_thrower', 'radioactive_zombie', 'irradiated_brute', 'wastes_stalker', 'frost_skeleton',
  'radioactive_creeper', 'radioactive_spider', 'radioactive_rat', 'glowhorn', 'temple_guardian', 'void_tyrant', 'enderlord', 'infected_drowned',
  // 3.5.0: the winter wastes, and the mannequin
  'frozen_zombie_villager', 'zombie_vindicator', 'zombie_pillager', 'zombie_evoker', 'frost_vex', 'training_dummy'];
const ANIMS = ['none', 'idle', 'walk', 'run', 'attack', 'dance', 'jump', 'sleep'];
const BGS = { studio: null, wastes: [0x2a1a4a, 0x9be04f], night: [0x0d0a20, 0x5fb8f0], day: [0xbfe3ff, 0x6fb422] };

export async function workshop(view, id) {
  const w = await data('world');
  const items = (await data('items')).items;
  view.classList.add('wide');
  const mods = await import('../mc3d.js');
  const { THREE, stage, loadModel, buildCreature, MOODS, POSES, move } = mods;
  let cur = [id, store.get('ws.mob', '')].find(m => ORDER.includes(m)) || 'titan_golem';
  view.append(el('h1', t('ws.title')), el('p.lead', t('ws.lead')));
  const list = el('div.mob-list', { role: 'listbox', 'aria-label': t('nav.mobs') });
  const canvas = el('canvas', { 'aria-label': '3D', role: 'img' });
  const viewer = el('div.viewer', canvas, el('div.hint', t('ws.hint')));
  const controls = el('div.controls');
  view.append(el('div.workshop', list, viewer, controls));
  const egg = m => (w.mobs[m] && w.mobs[m].egg ? `img/icon/${w.mobs[m].egg.slice(13)}.png` : m === 'training_dummy' ? 'img/icon/training_dummy.png' : 'img/icon/figurine_titan.png');
  function drawList() {
    list.replaceChildren(...ORDER.map(m => el('button', { 'aria-pressed': String(m === cur), onclick: () => { location.hash = '#/workshop/' + m; } },
      el('img', { src: egg(m), alt: '' }), L((w.mobs[m] || {}).name) || m)));
  }
  drawList();
  // scene
  const st = stage(canvas);
  const { OrbitControls } = await import('../../vendor/OrbitControls.js');
  const orbit = new OrbitControls(st.camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.08;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshLambertMaterial({ color: 0x3a2f66, transparent: true, opacity: 0.5 }));
  ground.rotation.x = -Math.PI / 2;
  st.scene.add(ground);
  const ro = new ResizeObserver(() => st.resize());
  ro.observe(viewer);
  let mob = null, state = { mood: 0, pose: 'stand', anim: 'idle', spin: false, glow: true, bg: store.get('ws.bg', 'studio'), transparent: false, joints: {} };
  let alive = true;
  async function load(m) {
    cur = m;
    store.set('ws.mob', m);
    drawList();
    if (mob) { st.scene.remove(mob.root); mob.dispose(); }
    const model = await loadModel(m);
    if (cur !== m) return;
    mob = await buildCreature(model);
    st.scene.add(mob.root);
    const h = mob.height();
    // wide, low creatures are framed by their width too, not only by their height
    const size = new THREE.Box3().setFromObject(mob.root).getSize(new THREE.Vector3());
    const tv = Math.tan(st.camera.fov * Math.PI / 360), th = tv * Math.max(0.3, st.camera.aspect || 1);
    const dist = Math.max((h * 1.3 / 2) / tv, (Math.max(size.x, size.z) * 1.2 / 2) / th) + h * 0.3;
    st.camera.position.set(dist * 0.55, h * 0.75, dist * 0.85);
    orbit.target.set(0, h * 0.48, 0);
    orbit.minDistance = h * 0.6; orbit.maxDistance = dist * 3;
    orbit.update();
    state.joints = {};
    mob.mood(state.mood);
    mob.glow(state.glow);
    drawControls();
  }
  function plan() { return mob ? mob.model.poses : 'humanoid'; }
  function drawControls() {
    // a hidden thing: a dab with love
    if (state.pose === 'dab' && state.mood === 6) import('../eggs.js').then(m => { if (m.found('x_dab', 'db4')) import('../core.js').then(c => c.toast('♥ ♥ ♥', ({ ru: 'Самый влюблённый дэб на свете.', en: 'The most loving dab in the world.', tr: 'Dünyanın en sevgi dolu dabı.' })[c.lang()] || '♥', 'img/icon/figurine_titan.png')); });
    if (!mob) return;
    const c = [];
    // feelings
    c.push(el('div', el('h3', t('ws.mood')), mob.hasFace ? el('div.moods', MOODS.map((md, i) => {
      const b = el('button', { 'aria-pressed': String(state.mood === i), title: t('mood.' + md), onclick: () => { state.mood = i; mob.mood(i); drawControls(); } },
        faceThumb(mob.model.face, i), el('span', t('mood.' + md)));
      return b;
    })) : el('p.small.muted', t('ws.noface'))));
    // poses
    const poses = Object.keys(POSES[plan()] || POSES.humanoid);
    c.push(el('div', el('h3', t('ws.pose')), el('div.poses', poses.map(p => el('button.chip', { 'aria-pressed': String(state.pose === p), onclick: () => { state.pose = p; state.anim = 'none'; drawControls(); } }, t('pose.' + p))))));
    c.push(el('div', el('h3', t('ws.anim')), el('div.poses', ANIMS.map(a => el('button.chip', { 'aria-pressed': String(state.anim === a), onclick: () => { state.anim = a; drawControls(); } }, t('anim.' + a))))));
    // variants
    const groups = Object.entries(mob.groups);
    if (groups.length || mob.toggles.length) {
      c.push(el('div', el('h3', t('ws.parts')), ...groups.map(([g, opts]) => el('div.poses', [...opts].sort().map(o => {
        const names = Object.keys(mob.parts).filter(n => n.startsWith(`g${g}o${o}_`)).map(n => n.replace(/^g\d+o\d+_/, '').replace(/_/g, ' '));
        return el('button.chip', { onclick: () => { mob.option(g, o); } }, names.join(' + '));
      }), el('button.chip', { onclick: () => mob.option(g, -1) }, '—'))),
      ...mob.toggles.map(n => el('label.small', { style: { display: 'flex', gap: '8px' } }, el('input', { type: 'checkbox', checked: true, onchange: e => mob.show(n, e.target.checked) }), n.replace(/_/g, ' ')))));
    }
    // joints
    const jointNames = Object.keys(mob.parts).filter(n => !/^g\d+o\d+_/.test(n) && !['hat', 'shards'].includes(n)).slice(0, 10);
    c.push(el('details', el('summary', t('ws.joints')), ...jointNames.map(n => el('div.joint', el('span', n.replace(/_/g, ' ')),
      el('input', { type: 'range', min: -180, max: 180, value: Math.round(((state.joints[n] || [0])[0]) * 180 / Math.PI), oninput: e => { state.joints[n] = [e.target.value * Math.PI / 180, 0, 0]; state.anim = 'none'; } })))));
    // look and picture
    c.push(el('div', el('h3', t('ws.bg')), el('div.poses', Object.keys(BGS).map(b => el('button.chip', { 'aria-pressed': String(state.bg === b), onclick: () => { state.bg = b; store.set('ws.bg', b); applyBg(); drawControls(); } }, t('bg.' + b))))),
      el('label.small', { style: { display: 'flex', gap: '8px' } }, el('input', { type: 'checkbox', checked: state.glow || null, onchange: e => { state.glow = e.target.checked; mob.glow(state.glow); } }), t('ws.glow')),
      el('label.small', { style: { display: 'flex', gap: '8px' } }, el('input', { type: 'checkbox', checked: state.spin || null, onchange: e => (state.spin = e.target.checked) }), t('ws.spin')),
      el('label.small', { style: { display: 'flex', gap: '8px' } }, el('input', { type: 'checkbox', checked: state.transparent || null, onchange: e => (state.transparent = e.target.checked) }), t('ws.transparent')),
      el('div.row', el('button.btn.lum', { onclick: save }, t('ws.save')), el('button.btn.ghost.small', { onclick: () => { state.pose = 'stand'; state.anim = 'idle'; state.joints = {}; state.mood = 0; mob.mood(0); drawControls(); } }, t('ws.reset'))));
    controls.replaceChildren(...c);
  }
  function faceThumb(face, i) {
    const cv = el('canvas', { width: face.size[0], height: face.size[1] });
    const img = new Image();
    img.onload = () => cv.getContext('2d').drawImage(img, i * face.size[0], 0, face.size[0], face.size[1], 0, 0, face.size[0], face.size[1]);
    img.src = `img/faces/${face.atlas}.png`;
    return cv;
  }
  function applyBg() {
    const b = BGS[state.bg];
    if (!b) { st.scene.background = null; st.scene.fog = null; ground.material.color.set(0x3a2f66); return; }
    st.scene.background = new THREE.Color(b[0]);
    st.scene.fog = new THREE.Fog(b[0], 8, 30);
    ground.material.color.set(b[1]);
  }
  applyBg();
  function save() {
    const prevBg = st.scene.background, prevGround = ground.visible;
    if (state.transparent) { st.scene.background = null; ground.visible = false; st.renderer.setClearColor(0, 0); }
    st.renderer.render(st.scene, st.camera);
    canvas.toBlob(b => {
      const a = el('a', { href: URL.createObjectURL(b), download: `cosmic-cannon-${cur}.png` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
    st.scene.background = prevBg; ground.visible = prevGround;
    achieve('sculptor');
  }
  // the loop
  const t0 = performance.now();
  let blinkAt = t0 + 2000;
  function frame(now) {
    if (!alive) return;
    const tt = (now - t0) / 1000;
    if (mob) {
      mob.rest();
      const P = (POSES[plan()] || POSES.humanoid)[state.pose] || {};
      mob.pose(P);
      if (state.anim !== 'none' && !reduced()) {
        const mv = move(state.anim, plan(), tt);
        const sum = {};
        for (const [k, v] of Object.entries(mv)) sum[k] = Array.isArray(v) && P[k] ? [v[0] + P[k][0], v[1] + P[k][1], v[2] + P[k][2]] : v;
        mob.pose(sum);
      }
      for (const [k, v] of Object.entries(state.joints)) mob.pose({ [k]: [v[0] + ((P[k] || [0])[0]), (P[k] || [0, 0])[1] || 0, (P[k] || [0, 0, 0])[2] || 0] });
      if (state.spin) mob.root.rotation.y += 0.01;
      if (mob.hasFace && now > blinkAt) { mob.blink(true); if (now > blinkAt + 120) { mob.blink(false); blinkAt = now + 2200 + Math.random() * 3000; } }
    }
    orbit.update();
    st.renderer.render(st.scene, st.camera);
    requestAnimationFrame(frame);
  }
  await load(cur);
  requestAnimationFrame(frame);
  return () => { alive = false; ro.disconnect(); orbit.dispose(); if (mob) mob.dispose(); st.renderer.dispose(); try { st.renderer.forceContextLoss(); } catch (e) { /* fine */ } };
}
