// The April 1st creatures (mod 3.1.0 to 3.2.0) and their things. The mod hides them since 3.3.0, so the wiki, the search, the 3D
// workshop and the assistants no longer know them (26.12.2026, the owner: "their page only by a link"). This page is that link:
// #/april. Nothing on the site leads here. Its data is data/april.json (tools/site/april.py).
import { el, L, data, reduced } from '../core.js';
import { sfx } from '../audio.js';

const MEME = ['spinning_cat', 'knife_duck', 'capybara', 'eyebrow_rock'];
const W = (ru, en, tr) => ({ ru, en, tr });
const TX = {
  title: W('Мобы 1 апреля', 'The April 1st mobs', '1 Nisan yaratıkları'),
  lead: W('Они жили в шуточных версиях мода, с 3.1.0 по 3.2.0. В новых версиях их нет: они не появляются, и достать их нельзя. А в старых мирах они остались целы.',
    'They lived in the mod\'s joke versions, 3.1.0 to 3.2.0. New versions do not have them: they do not appear and cannot be got. In old worlds they are still safe and sound.',
    'Modun şaka sürümlerinde, 3.1.0\'dan 3.2.0\'a kadar yaşadılar. Yeni sürümlerde yoklar: ortaya çıkmazlar ve elde edilemezler. Eski dünyalarda ise hâlâ duruyorlar.'),
  secret: W('Эта страница открывается только по ссылке: в меню и в поиске её нет.', 'This page opens only by its link: it is in no menu and no search.', 'Bu sayfa yalnızca bağlantısıyla açılır: menüde ve aramada yok.'),
  stageHint: W('Нажми на кота, утку, капибару или камень.', 'Click the cat, the duck, the capybara or the rock.', 'Kediye, ördeğe, kapibaraya ya da taşa tıkla.'),
  things: W('Шуточные вещи', 'The joke things', 'Şaka eşyaları'),
  say: {
    spinning_cat: [W('МЯ-А-А-У!', 'MRA-A-A-OW!', 'MİYA-A-A-V!'), W('А-А-А-А!', 'A-A-A-A!', 'A-A-A-A!'), W('КРУЧУСЬ!', 'SPINNING!', 'DÖNÜYORUM!')],
    knife_duck: [W('Кря.', 'Quack.', 'Vak.'), W('…', '…', '…'), W('Кря. (смотрит)', 'Quack. (stares)', 'Vak. (bakıyor)')],
    capybara: [W('Спокойно…', 'Calm…', 'Sakin…'), W('Мандарин не трогай.', 'Leave the mandarin.', 'Mandalinaya dokunma.'), W('Всё хорошо.', 'All is well.', 'Her şey yolunda.')],
    eyebrow_rock: [W('БУМ!', 'BOOM!', 'BUM!'), W('Хм?', 'Hm?', 'Hı?'), W('БУМ!', 'BOOM!', 'BUM!')],
  },
};

export async function april(view) {
  view.classList.add('wide');
  const A = await data('april');
  let stop = null;
  const canvas = el('canvas', { 'aria-label': MEME.map(id => L(A.mobs[id].name)).join(', '), role: 'img' });
  const sayBox = el('div.jk-say.hide');
  view.append(el('section.jk-hero',
    el('div.jk-hero-text', el('h1.jk-title', L(TX.title)), el('p.lead', L(TX.lead)), el('p.jk-note', L(TX.secret))),
    el('figure.jk-stage', canvas, sayBox, el('figcaption', L(TX.stageHint)))));
  let gone = false;
  startStage(canvas, sayBox).then(f => { if (gone) { if (f) f(); } else stop = f; });
  const icon = id => el('img', { src: `img/icon/${id}.png`, alt: '', width: 48, height: 48, onerror: e => (e.target.style.visibility = 'hidden') });
  view.append(el('section.jk-sec', el('div.jk-mobs', Object.values(A.mobs).filter(m => m.name && m.egg).map(m => {
    const lines = m.desc ? L(m.desc).split('·').map(s => s.trim()).filter(Boolean) : [];
    return el('article.jk-mob', icon(m.egg.slice(13)), el('h3', L(m.name)), lines.length ? el('ul', lines.map(s => el('li', s))) : null);
  }))));
  view.append(el('section.jk-sec', el('h2', L(TX.things)), el('div.jk-items', Object.values(A.items).filter(x => x.kind !== 'egg').map(x =>
    el('div.jk-item', { title: x.tip ? L(x.tip) : '' }, el('div.slot', x.icon !== false ? icon(x.id) : null), el('span', L(x.name)))))));
  return () => { gone = true; if (stop) stop(); };
}

// ------------------------------------------------------------------ the 3D scene
async function startStage(canvas, sayBox) {
  let alive = true;
  let mod;
  try { mod = await import('../mc3d.js'); } catch (e) { canvas.closest('figure').classList.add('no3d'); return null; }
  const { THREE, stage, loadModel, buildCreature } = mod;
  let built;
  try { built = await Promise.all(MEME.map(async id => buildCreature(await loadModel(id)))); } catch (e) { canvas.closest('figure').classList.add('no3d'); return null; }
  if (!canvas.isConnected) { built.forEach(b => b.dispose()); return null; }
  const st = stage(canvas);
  const [cat, duck, capy, rock] = built;
  const mobs = { spinning_cat: cat, knife_duck: duck, capybara: capy, eyebrow_rock: rock };
  // the capybara in the middle with the duck on its back, the cat in front on the left, the rock on the right
  capy.root.position.set(0.05, 0, 0); capy.root.rotation.y = -0.55;
  duck.root.position.set(0.12, 0.6, 0.12); duck.root.rotation.y = -0.35;
  cat.root.position.set(-1.25, 0, 0.75);
  rock.root.position.set(1.45, 0, 0.1); rock.root.rotation.y = -0.25;
  built.forEach(b => st.scene.add(b.root));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2.7, 64), new THREE.MeshBasicMaterial({ color: 0xff5fa2, transparent: true, opacity: 0.12 }));
  ground.rotation.x = -Math.PI / 2;
  st.scene.add(ground);
  const eye = new THREE.Vector3(0.35, 1.55, 5.6), look = new THREE.Vector3(0.05, 0.62, 0);
  const place = () => { st.camera.position.copy(eye); st.camera.lookAt(look); };
  place();
  st.resize();
  const ro = new ResizeObserver(() => st.resize());
  ro.observe(canvas);
  let catSpin = 0, catBoost = 0, brow = 0, browUntil = 0, nextBrow = performance.now() + 4000, zoomAt = 0, duckHop = 0;
  const browParts = rock.parts.raised_brow || [], flatParts = rock.parts.flat_brow || [];
  let sayTimer = 0, sayOn = null;
  function say(id) {
    const lines = TX.say[id];
    sayBox.textContent = L(lines[Math.floor(Math.random() * lines.length)]);
    sayBox.classList.remove('hide');
    sayOn = id;
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { sayBox.classList.add('hide'); sayOn = null; }, 1800);
  }
  const head = new THREE.Vector3();
  function placeSay() {
    if (!sayOn) return;
    const m = mobs[sayOn];
    const box = new THREE.Box3().setFromObject(m.root);
    head.set((box.min.x + box.max.x) / 2, box.max.y + 0.05, (box.min.z + box.max.z) / 2).project(st.camera);
    const r = canvas.getBoundingClientRect(), half = sayBox.offsetWidth / 2 + 8;
    sayBox.style.left = Math.max(half, Math.min(r.width - half, (head.x + 1) / 2 * r.width)) + 'px';
    sayBox.style.top = Math.max(sayBox.offsetHeight + 18, (1 - head.y) / 2 * r.height) + 'px';
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function onClick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, st.camera);
    const hit = ray.intersectObjects(built.map(b => b.root), true)[0];
    if (!hit) return;
    let o = hit.object;
    const id = MEME.find(k => { let p = o; while (p) { if (p === mobs[k].root) return true; p = p.parent; } return false; });
    if (!id) return;
    say(id);
    if (id === 'spinning_cat') { catBoost = 2.2; sfx('meow'); }
    else if (id === 'knife_duck') { duckHop = 1; sfx('quack'); }
    else if (id === 'capybara') sfx('purr');
    else { raiseBrow(true); }
  }
  function raiseBrow(byClick) {
    browUntil = performance.now() + 1500;
    if (byClick) { sfx('boom'); if (!reduced()) zoomAt = performance.now(); }
  }
  canvas.addEventListener('click', onClick);
  let visible = true;
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) requestAnimationFrame(frame); });
  io.observe(canvas);
  const t0 = performance.now();
  let prev = t0;
  function frame(now) {
    if (!alive || !visible) return;
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const tt = (now - t0) / 1000;
    const calm = reduced();
    // the cat spins as in client/MemeMobs (yRot = age * 0.75 a tick, so 15 a second), faster after a click
    catBoost = Math.max(0, catBoost - dt);
    if (!calm) catSpin += dt * (catBoost > 0 ? 24 : 7);
    cat.root.rotation.y = catSpin;
    cat.pose({ head: [-0.35, 0, 0] });
    // the duck stares, its head bobs a little; a click makes it hop
    duckHop = Math.max(0, duckHop - dt * 2.5);
    duck.root.position.y = 0.6 + Math.sin(duckHop * Math.PI) * 0.35;
    duck.pose({ head: [calm ? 0 : Math.sin(tt * 2.1) * 0.06, 0, 0], left_wing: [0, 0, duckHop ? -0.6 * duckHop : 0], right_wing: [0, 0, duckHop ? 0.6 * duckHop : 0] });
    // the capybara breathes
    capy.pose({ head: [calm ? 0 : Math.sin(tt * 0.9) * 0.04, 0, 0] });
    // the rock raises its brow now and then (as EyebrowRock), with the boom only when clicked
    if (!calm && now > nextBrow) { nextBrow = now + 5000 + Math.random() * 5000; raiseBrow(false); }
    const want = now < browUntil ? 1 : 0;
    brow += (want - brow) * Math.min(1, dt * 14);
    for (const n of browParts) { n.position.y = n.userData.restPos[1] - 2.2 * brow; n.rotation.z = n.userData.rest[2] + 0.45 * brow; }
    for (const n of flatParts) n.rotation.z = n.userData.rest[2] - 0.12 * brow;
    // the rock's zoom: the camera rushes at it and back (JokeWorld.zoom in the game)
    if (zoomAt) {
      const k = (now - zoomAt) / 900;
      if (k >= 1) { zoomAt = 0; place(); }
      else {
        const p = Math.sin(Math.min(1, k) * Math.PI);
        const target = new THREE.Vector3(1.45, 0.62, 0.1);
        st.camera.position.lerpVectors(eye, target.clone().add(new THREE.Vector3(0, 0.1, 1.6)), p * 0.85);
        st.camera.lookAt(new THREE.Vector3().lerpVectors(look, target, p));
      }
    }
    placeSay();
    st.renderer.setClearColor(0x000000, 0);
    st.renderer.render(st.scene, st.camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => { alive = false; ro.disconnect(); io.disconnect(); clearTimeout(sayTimer); canvas.removeEventListener('click', onClick); built.forEach(b => b.dispose()); st.renderer.dispose(); try { st.renderer.forceContextLoss(); } catch (e) { /* fine */ } };
}
