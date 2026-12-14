// The mod's creatures in three.js: the same boxes, texture layout, joints and face plates as the mod draws them.
import * as THREE from 'three';

export { THREE };
export const MOODS = ['neutral', 'angry', 'happy', 'sad', 'afraid', 'tired', 'love', 'amazed', 'calm', 'hurt'];
const loader = new THREE.TextureLoader();
const texCache = new Map();

export function texture(url) {
  if (!texCache.has(url)) {
    texCache.set(url, new Promise(res => loader.load(url, t => {
      t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
      res(t);
    }, undefined, () => res(null))));
  }
  return texCache.get(url);
}

export async function loadModel(id) {
  const r = await fetch(`data/models/${id}.json`);
  if (!r.ok) throw new Error('model ' + id);
  return r.json();
}

/** One box as the game builds it (ModelPart.Cube): 6 quads with the standard skin layout. */
function cubeGeometry(c, tw, th) {
  let [x, y, z] = c.o, [w, h, d] = c.s;
  const g = Array.isArray(c.g) ? c.g : [c.g || 0, c.g || 0, c.g || 0];
  let x0 = x - g[0], y0 = y - g[1], z0 = z - g[2], x1 = x + w + g[0], y1 = y + h + g[1], z1 = z + d + g[2];
  if (c.m) [x0, x1] = [x1, x0];
  const V = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const [u, v] = c.uv;
  const u0 = u, u1 = u + d, u2 = u + d + w, u3 = u + d + w + w, u4 = u + d + w + d, u5 = u + d + w + d + w;
  const w0 = v, w1 = v + d, w2 = v + d + h;
  const polys = [
    [[5, 4, 0, 1], [u1, w0, u2, w1], [0, -1, 0]],
    [[2, 3, 7, 6], [u2, w1, u3, w0], [0, 1, 0]],
    [[0, 4, 7, 3], [u0, w1, u1, w2], [-1, 0, 0]],
    [[1, 0, 3, 2], [u1, w1, u2, w2], [0, 0, -1]],
    [[5, 1, 2, 6], [u2, w1, u4, w2], [1, 0, 0]],
    [[4, 5, 6, 7], [u4, w1, u5, w2], [0, 0, 1]],
  ];
  const pos = [], uvs = [], nor = [], idx = [];
  for (const [vi, [a, b, cc, dd], n] of polys) {
    let verts = vi.map(i => V[i]);
    let uv = [[cc / tw, b / th], [a / tw, b / th], [a / tw, dd / th], [cc / tw, dd / th]];
    let nn = n;
    if (c.m) { verts = verts.reverse(); uv = uv.reverse(); nn = [-n[0], n[1], n[2]]; }
    const base = pos.length / 3;
    for (let k = 0; k < 4; k++) { pos.push(...verts[k]); uvs.push(...uv[k]); nor.push(...nn); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

function buildPart(p, tw, th, mats, parts, prefix) {
  const node = new THREE.Group();
  node.name = p.name;
  node.position.set(...p.pivot);
  node.rotation.set(p.rot[0], p.rot[1], p.rot[2], 'ZYX');
  node.userData.rest = [...p.rot];
  node.userData.restPos = [...p.pivot];
  for (const c of p.cubes) for (const m of mats) {
    const mesh = new THREE.Mesh(cubeGeometry(c, tw, th), m);
    if (m.userData.glow) mesh.renderOrder = 2;
    node.add(mesh);
  }
  for (const ch of p.children) node.add(buildPart(ch, tw, th, mats, parts, prefix));
  if (!parts[p.name]) parts[p.name] = [];
  parts[p.name].push(node);
  return node;
}

function materials(tex, glow) {
  const out = [new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.1, side: THREE.DoubleSide })];
  if (glow) {
    const g = new THREE.MeshBasicMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide });
    g.userData.glow = true;
    out.push(g);
  }
  return out;
}

/**
 * Builds a creature. Returns { root, parts: {name: [nodes]}, pose(map), mood(i), blink(on), variant(prefix, on), glow(on) }.
 * root stands on y = 0 and faces +z (towards the viewer of a default camera).
 */
export async function buildCreature(model) {
  const base = model.base;
  const [tex, glow] = await Promise.all([texture('img/entity/' + model.tex), model.glow ? texture('img/entity/' + model.glow) : null]);
  const mats = materials(tex, glow);
  const parts = {};
  const holder = new THREE.Group();          // model space: pixels, y down
  for (const p of base.root.children) holder.add(buildPart(p, base.tex[0], base.tex[1], mats, parts));
  if (model.pieces) {
    const [ptex, pglow] = await Promise.all([texture('img/entity/' + model.piecesTex), model.piecesGlow ? texture('img/entity/' + model.piecesGlow) : null]);
    const pm = materials(ptex, pglow);
    for (const p of model.pieces.root.children) holder.add(buildPart(p, model.pieces.tex[0], model.pieces.tex[1], pm, parts));
  }
  // the face plate with feelings: a quad just in front of the head, the atlas cell of the mood
  let faceMats = null;
  if (model.face) {
    const [fatlas, fglow] = await Promise.all([texture(`img/faces/${model.face.atlas}.png`), texture(`img/faces/${model.face.atlas}_glow.png`)]);
    if (fatlas) {
      const [x, y, z] = model.face.at, [w, h] = model.face.size;
      const geo = new THREE.BufferGeometry();
      const zz = z - 0.03;
      geo.setAttribute('position', new THREE.Float32BufferAttribute([x, y, zz, x + w, y, zz, x + w, y + h, zz, x, y + h, zz], 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      geo.setIndex([0, 2, 1, 0, 3, 2]);
      const at = fatlas.clone(); at.needsUpdate = true; at.repeat.set(1 / 10, 1 / 2);
      const fm = new THREE.MeshLambertMaterial({ map: at, alphaTest: 0.1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
      faceMats = [at];
      const headPath = model.face.path;
      const heads = parts[headPath[headPath.length - 1]] || [];
      const head = heads[0];
      if (head) {
        head.add(new THREE.Mesh(geo, fm));
        if (fglow) {
          const gt = fglow.clone(); gt.needsUpdate = true; gt.repeat.set(1 / 10, 1 / 2);
          const gm = new THREE.MeshBasicMaterial({ map: gt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
            polygonOffset: true, polygonOffsetFactor: -3 });
          gm.userData.glow = true;
          head.add(new THREE.Mesh(geo, gm));
          faceMats.push(gt);
        }
      }
    }
  }
  // the game's entity transform: flip x and y, turn to face the viewer, feet on the ground; then the creature's size
  const root = new THREE.Group();
  holder.scale.set(-1 / 16, -1 / 16, 1 / 16);
  holder.rotation.y = Math.PI;
  holder.position.y = 1.501;
  const scaled = new THREE.Group();
  scaled.add(holder);
  scaled.scale.setScalar(model.scale || 1);
  root.add(scaled);
  // groups of variants: g<group>o<option>_..., standalone pieces toggled by name
  const groups = {}, toggles = [];
  for (const name of Object.keys(parts)) {
    const m = name.match(/^g(\d+)o(\d+)_/);
    if (m) (groups[m[1]] = groups[m[1]] || new Set()).add(+m[2]);
  }
  for (const v of model.variants || []) if (!/^g\d+o\d+_/.test(v)) toggles.push(v);
  let state = { mood: 0, blink: false };
  const api = {
    root, parts, model, groups, toggles, hasFace: !!faceMats,
    rest() {
      for (const nodes of Object.values(parts)) for (const n of nodes) {
        n.rotation.set(n.userData.rest[0], n.userData.rest[1], n.userData.rest[2], 'ZYX');
        n.position.set(...n.userData.restPos);
      }
      holder.position.y = 1.501; root.rotation.set(0, root.rotation.y, 0); scaled.position.set(0, 0, 0);
    },
    /** {part: [dx, dy, dz]} added to the rest rotation (radians). */
    pose(map, mix = 1) {
      for (const [name, r] of Object.entries(map)) {
        if (name === '_lift') { scaled.position.y = r * mix; continue; }
        if (name === '_lie') { root.rotation.z = r * mix; continue; }
        for (const n of parts[name] || []) {
          const rr = n.userData.rest;
          n.rotation.set(rr[0] + r[0] * mix, rr[1] + r[1] * mix, rr[2] + r[2] * mix, 'ZYX');
        }
      }
    },
    mood(i) { state.mood = i; api._face(); },
    blink(on) { state.blink = on; api._face(); },
    _face() {
      if (!faceMats) return;
      for (const t of faceMats) t.offset.set(state.mood / 10, state.blink ? 0.5 : 0);
    },
    show(prefixOrName, on) {
      for (const [name, nodes] of Object.entries(parts)) if (name === prefixOrName || name.startsWith(prefixOrName + '_')) nodes.forEach(n => (n.visible = on));
    },
    option(group, opt) {
      for (const [name, nodes] of Object.entries(parts)) {
        const m = name.match(/^g(\d+)o(\d+)_/);
        if (m && m[1] === String(group)) nodes.forEach(n => (n.visible = +m[2] === opt));
      }
    },
    glow(on) { root.traverse(o => { if (o.material && o.material.userData && o.material.userData.glow) o.visible = on; }); },
    height() { const b = new THREE.Box3().setFromObject(root); return b.max.y - b.min.y; },
    dispose() {
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    },
  };
  for (const [g, opts] of Object.entries(groups)) api.option(g, Math.min(...opts));
  api._face();
  return api;
}

// ------------------------------------------------------------------ poses and moves, by body plan
const D = Math.PI / 180;
export const POSES = {
  humanoid: {
    stand: {},
    walk: { right_arm: [-35 * D, 0, 0], left_arm: [35 * D, 0, 0], right_leg: [30 * D, 0, 0], left_leg: [-30 * D, 0, 0] },
    attack: { right_arm: [-125 * D, 15 * D, 0], body: [0, -15 * D, 0], head: [0, -10 * D, 0] },
    wave: { right_arm: [0, 0, 150 * D], head: [0, 0, -8 * D] },
    zombie: { right_arm: [-90 * D, 0, 0], left_arm: [-90 * D, 0, 0] },
    cheer: { right_arm: [0, 0, 160 * D], left_arm: [0, 0, -160 * D], head: [-15 * D, 0, 0] },
    sit: { right_leg: [-80 * D, 10 * D, 0], left_leg: [-80 * D, -10 * D, 0], _lift: -0.58 },
    think: { right_arm: [-120 * D, -35 * D, 0], head: [12 * D, 0, 10 * D] },
    sad: { head: [35 * D, 0, 0], right_arm: [8 * D, 0, 6 * D], left_arm: [8 * D, 0, -6 * D] },
    t: { right_arm: [0, 0, 90 * D], left_arm: [0, 0, -90 * D] },
    hero: { right_arm: [0, 0, 40 * D], left_arm: [0, 0, -40 * D], right_leg: [0, 0, 12 * D], left_leg: [0, 0, -12 * D], head: [-10 * D, 0, 0] },
    dab: { right_arm: [-60 * D, -50 * D, 0], left_arm: [-120 * D, 30 * D, 0], head: [25 * D, 30 * D, 0] },
  },
};
// the titan: two-part arms and legs
POSES.titan = {
  stand: {},
  walk: { right_arm: [-30 * D, 0, 0], left_arm: [30 * D, 0, 0], right_leg: [25 * D, 0, 0], left_leg: [-25 * D, 0, 0], right_shin: [15 * D, 0, 0], left_shin: [20 * D, 0, 0] },
  attack: { right_arm: [-140 * D, 0, 0], right_forearm: [-30 * D, 0, 0], body: [0, -20 * D, 0] },
  wave: { right_arm: [0, 0, 150 * D], right_forearm: [0, 0, 20 * D], head: [0, 0, -8 * D] },
  zombie: { right_arm: [-90 * D, 0, 0], left_arm: [-90 * D, 0, 0] },
  cheer: { right_arm: [0, 0, 160 * D], left_arm: [0, 0, -160 * D], head: [-15 * D, 0, 0] },
  sit: { right_leg: [-80 * D, 0, 0], left_leg: [-80 * D, 0, 0], right_shin: [80 * D, 0, 0], left_shin: [80 * D, 0, 0], _lift: -0.62 },
  think: { right_arm: [-110 * D, 0, -20 * D], right_forearm: [-70 * D, 0, 0], head: [12 * D, 0, 10 * D] },
  sad: { head: [30 * D, 0, 0], body: [12 * D, 0, 0] },
  t: { right_arm: [0, 0, 90 * D], left_arm: [0, 0, -90 * D] },
  hero: { right_arm: [0, 0, 35 * D], left_arm: [0, 0, -35 * D], right_forearm: [-60 * D, 0, 0], left_forearm: [-60 * D, 0, 0], head: [-10 * D, 0, 0] },
  dab: { right_arm: [-60 * D, -50 * D, 0], left_arm: [-120 * D, 30 * D, 0], head: [25 * D, 30 * D, 0] },
};
POSES.creeper = { stand: {}, walk: { right_hind_leg: [30 * D, 0, 0], left_front_leg: [30 * D, 0, 0], left_hind_leg: [-30 * D, 0, 0], right_front_leg: [-30 * D, 0, 0] },
  sad: { head: [25 * D, 0, 0] }, think: { head: [0, 0, 20 * D] }, cheer: { head: [-25 * D, 0, 0] } };
POSES.quad = { stand: {}, walk: { front_left_leg: [30 * D, 0, 0], back_right_leg: [30 * D, 0, 0], front_right_leg: [-30 * D, 0, 0], back_left_leg: [-30 * D, 0, 0] },
  sad: { head: [30 * D, 0, 0], neck: [20 * D, 0, 0] }, cheer: { head: [-30 * D, 0, 0], neck: [-25 * D, 0, 0] }, think: { head: [0, 0, 25 * D] } };
POSES.spider = { stand: {}, sad: { head: [25 * D, 0, 0] }, cheer: { head: [-20 * D, 0, 0] }, think: { head: [0, 0, 20 * D] } };

/** A move at time t (seconds): {part: [dx, dy, dz]}. */
export function move(kind, plan, t) {
  const s = Math.sin, a = t * Math.PI * 2;
  const legs = plan === 'titan' || plan === 'humanoid';
  switch (kind) {
    case 'idle': return { head: [s(a * 0.3) * 0.05, s(a * 0.21) * 0.12, 0], body: [s(a * 0.25) * 0.02, 0, 0], right_arm: [s(a * 0.25) * 0.05, 0, 0.03], left_arm: [-s(a * 0.25) * 0.05, 0, -0.03] };
    case 'walk':
    case 'run': {
      const k = kind === 'run' ? 1.1 : 0.6, f = kind === 'run' ? 1.6 : 1;
      if (plan === 'quad') return { front_left_leg: [s(a * f) * k, 0, 0], back_right_leg: [s(a * f) * k, 0, 0], front_right_leg: [-s(a * f) * k, 0, 0], back_left_leg: [-s(a * f) * k, 0, 0], head: [s(a * f * 2) * 0.05, 0, 0] };
      if (plan === 'creeper') return { right_hind_leg: [s(a * f) * k, 0, 0], left_front_leg: [s(a * f) * k, 0, 0], left_hind_leg: [-s(a * f) * k, 0, 0], right_front_leg: [-s(a * f) * k, 0, 0] };
      if (plan === 'spider') { const o = {}; ['right_hind_leg', 'left_middle_hind_leg', 'right_middle_front_leg', 'left_front_leg'].forEach(n => (o[n] = [0, s(a * f) * 0.4, 0])); ['left_hind_leg', 'right_middle_hind_leg', 'left_middle_front_leg', 'right_front_leg'].forEach(n => (o[n] = [0, -s(a * f) * 0.4, 0])); return o; }
      return { right_arm: [-s(a * f) * k, 0, 0], left_arm: [s(a * f) * k, 0, 0], right_leg: [s(a * f) * k, 0, 0], left_leg: [-s(a * f) * k, 0, 0],
        right_shin: [Math.max(0, -s(a * f)) * k * 0.8, 0, 0], left_shin: [Math.max(0, s(a * f)) * k * 0.8, 0, 0], body: [kind === 'run' ? 0.12 : 0.03, 0, 0], _lift: Math.abs(s(a * f)) * 0.04 };
    }
    case 'attack': {
      const p = (t * 1.4) % 1, sw = p < 0.35 ? -p / 0.35 * 2.3 : -2.3 + (p - 0.35) / 0.65 * 2.3;
      return legs ? { right_arm: [sw, 0, 0], right_forearm: [Math.min(0, sw * 0.3), 0, 0], body: [0, s(p * Math.PI) * -0.3, 0] } : { head: [-Math.abs(s(p * Math.PI)) * 0.4, 0, 0] };
    }
    case 'dance': return { right_arm: [0, 0, 1.4 + s(a * 1.5) * 1.2], left_arm: [0, 0, -1.4 - s(a * 1.5 + 1) * 1.2], body: [0, s(a * 0.75) * 0.3, s(a * 1.5) * 0.08],
      head: [0, s(a * 1.5) * 0.3, s(a * 0.75) * 0.15], right_leg: [s(a * 1.5) * 0.3, 0, 0], left_leg: [-s(a * 1.5) * 0.3, 0, 0], _lift: Math.abs(s(a * 1.5)) * 0.08 };
    case 'sleep': return { _lie: Math.PI / 2 * 0.98, head: [0.15 + s(a * 0.2) * 0.03, 0, 0], right_arm: [0, 0, 0.2], left_arm: [0, 0, -0.2], _lift: 0.25 };
    case 'jump': { const p = (t * 1.2) % 1; return { _lift: Math.max(0, s(p * Math.PI)) * 1.1, right_arm: [0, 0, 1.2 * s(p * Math.PI)], left_arm: [0, 0, -1.2 * s(p * Math.PI)], right_leg: [-0.3 * s(p * Math.PI), 0, 0], left_leg: [-0.3 * s(p * Math.PI), 0, 0] }; }
    default: return {};
  }
}

/** A scene with soft light, ready for a creature. */
export function stage(canvas, { transparent = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
  scene.add(new THREE.HemisphereLight(0xeee8ff, 0x3a2f66, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xa6e86a, 0.6);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(10, r.width), h = Math.max(10, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  return { renderer, scene, camera, resize, sun, rim };
}
