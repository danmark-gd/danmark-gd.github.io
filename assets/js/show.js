// The welcome show (the owner, 17.12.2026: "when we first come to the site, a welcome show: write your name, how to
// address you - ты or вы - and so on; all of it done by me with my skin: I greet you and say my name, DanmarkGD2050, or
// Danya; and if you write my name as yours, I say: stop fooling around, I asked for YOUR name, not mine; and some jokes").
// The host is the owner's own Minecraft skin, loaded by the visitor's browser from mc-heads.net (our cosmonaut if it
// does not come), on a small 3D figure built here with the game's box layout; he waves, talks, thinks, facepalms,
// points and dances.
import { el, lang, store } from './core.js';
import { sfx } from './audio.js';

const OWNER = 'DanmarkGD2050';
const L = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
let running = false;

// ------------------------------------------------------------------ the host: a player figure from a 64x64 skin
const PARTS = {   // [x, y, z of the box's corner in pixels (y up, the figure's feet at 0), w, h, d, u, v of the skin]
  head: [-4, 24, -4, 8, 8, 8, 0, 0], hat: [-4, 24, -4, 8, 8, 8, 32, 0, 0.5],
  body: [-4, 12, -2, 8, 12, 4, 16, 16], jacket: [-4, 12, -2, 8, 12, 4, 16, 32, 0.25],
  rarm: [-8, 12, -2, 4, 12, 4, 40, 16], rsleeve: [-8, 12, -2, 4, 12, 4, 40, 32, 0.25],
  larm: [4, 12, -2, 4, 12, 4, 32, 48], lsleeve: [4, 12, -2, 4, 12, 4, 48, 48, 0.25],
  rleg: [-4, 0, -2, 4, 12, 4, 0, 16], rpants: [-4, 0, -2, 4, 12, 4, 0, 32, 0.25],
  lleg: [0, 0, -2, 4, 12, 4, 16, 48], lpants: [0, 0, -2, 4, 12, 4, 0, 48, 0.25],
};

function boxGeo(THREE, [x, y, z, w, h, d, u, v, g = 0]) {
  const x0 = x - g, y0 = y - g, z0 = z - g, x1 = x + w + g, y1 = y + h + g, z1 = z + d + g;
  const T = 64;
  // the game's box layout; the figure faces +z (the camera), its right side is -x
  const F = [
    [[[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], [u + d, v + d, u + d + w, v + d + h], [0, 0, 1]],              // front
    [[[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], [u + 2 * d + w, v + d, u + 2 * d + 2 * w, v + d + h], [0, 0, -1]], // back
    [[[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], [u, v + d, u + d, v + d + h], [-1, 0, 0]],                    // right side
    [[[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], [u + d + w, v + d, u + 2 * d + w, v + d + h], [1, 0, 0]],      // left side
    [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [u + d, v, u + d + w, v + d], [0, 1, 0]],                      // top
    [[[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], [u + d + w, v, u + 2 * w + d, v + d], [0, -1, 0]],            // bottom
  ];
  const pos = [], uv = [], nor = [], idx = [];
  for (const [[a, b, c, dd], [u0, v0, u1, v1], n] of F) {
    const k = pos.length / 3;
    pos.push(...a, ...b, ...c, ...dd);
    uv.push(u0 / T, 1 - v0 / T, u1 / T, 1 - v0 / T, u1 / T, 1 - v1 / T, u0 / T, 1 - v1 / T);
    for (let i = 0; i < 4; i++) nor.push(...n);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

/** Our cosmonaut as a skin (when the owner's skin does not load): never the game's own characters. */
function cosmonautSkin() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e6f2'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#1b1736'; g.fillRect(8, 9, 8, 5);              // the visor
  g.fillStyle = '#aaec54'; g.fillRect(9, 10, 2, 1);
  g.fillStyle = '#7a5cc7'; g.fillRect(16, 20, 24, 2); g.fillRect(0, 20, 16, 2); g.fillRect(40, 20, 16, 2);
  return c;
}

async function host(canvas) {
  const { THREE, stage } = await import('./mc3d.js');
  const st = stage(canvas, { transparent: true });
  const img = await new Promise(res => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => res(cosmonautSkin());
    im.src = `https://mc-heads.net/skin/${OWNER}`;
    setTimeout(() => res(cosmonautSkin()), 6000);
  });
  const tex = new THREE.Texture(img);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const solid = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  const over = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide });
  const fig = new THREE.Group();
  const joints = {};
  // pivots: the head at the neck, the arms at the shoulders, the legs at the hips
  const pivots = { head: [0, 24, 0], rarm: [-6, 22, 0], larm: [6, 22, 0], rleg: [-2, 12, 0], lleg: [2, 12, 0], body: [0, 12, 0] };
  const group = { head: ['head', 'hat'], body: ['body', 'jacket'], rarm: ['rarm', 'rsleeve'], larm: ['larm', 'lsleeve'], rleg: ['rleg', 'rpants'], lleg: ['lleg', 'lpants'] };
  for (const [j, names] of Object.entries(group)) {
    const p = new THREE.Group();
    const [px, py, pz] = pivots[j];
    p.position.set(px, py, pz);
    for (const n of names) {
      const geo = boxGeo(THREE, PARTS[n]);
      geo.translate(-px, -py, -pz);
      p.add(new THREE.Mesh(geo, PARTS[n][8] ? over : solid));
    }
    fig.add(p);
    joints[j] = p;
  }
  fig.scale.setScalar(1 / 16);
  st.scene.add(fig);
  st.camera.position.set(0, 1.25, 4.1);
  st.camera.lookAt(0, 1.05, 0);
  let pose = 'idle', poseAt = performance.now(), alive = true;
  function frame(now) {
    if (!alive) return;
    st.resize();
    const t = now / 1000, k = (now - poseAt) / 1000;
    const J = joints;
    for (const j of Object.values(J)) j.rotation.set(0, 0, 0);
    fig.rotation.y = Math.sin(t * 0.6) * 0.18;
    fig.position.y = 0;
    J.head.rotation.x = Math.sin(t * 1.7) * 0.04;
    J.rarm.rotation.x = Math.sin(t * 1.4) * 0.05;
    J.larm.rotation.x = -Math.sin(t * 1.4) * 0.05;
    if (pose === 'wave') { J.rarm.rotation.z = -2.6 + Math.sin(t * 9) * 0.35; J.head.rotation.z = 0.1; }
    if (pose === 'talk') { J.head.rotation.x = Math.sin(t * 9) * 0.07; J.rarm.rotation.x = -0.35 + Math.sin(t * 3) * 0.2; }
    if (pose === 'think') { J.rarm.rotation.x = -2.0; J.rarm.rotation.z = 0.55; J.head.rotation.x = 0.18; J.head.rotation.y = 0.25; }
    if (pose === 'facepalm') { J.larm.rotation.x = -2.3; J.larm.rotation.z = -0.5; J.head.rotation.x = 0.35; fig.rotation.y = 0; }
    if (pose === 'point') { J.rarm.rotation.x = -1.5; J.rarm.rotation.y = -0.6; fig.rotation.y = -0.45; }
    if (pose === 'shrug') { J.rarm.rotation.z = -0.6; J.larm.rotation.z = 0.6; J.head.rotation.z = Math.sin(t * 3) * 0.1; }
    if (pose === 'dance') {
      fig.position.y = Math.abs(Math.sin(t * 6)) * 0.12; fig.rotation.y = Math.sin(t * 3) * 0.6;
      J.rarm.rotation.z = -2.2 + Math.sin(t * 6) * 0.6; J.larm.rotation.z = 2.2 - Math.sin(t * 6) * 0.6;
      J.rleg.rotation.x = Math.sin(t * 6) * 0.5; J.lleg.rotation.x = -Math.sin(t * 6) * 0.5;
    }
    if (pose === 'jump') { fig.position.y = Math.max(0, Math.sin(Math.min(Math.PI, k * 5))) * 0.4; J.rarm.rotation.z = -2.8; J.larm.rotation.z = 2.8; }
    st.renderer.render(st.scene, st.camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { pose(p) { pose = p; poseAt = performance.now(); }, stop() { alive = false; st.renderer.dispose(); try { st.renderer.forceContextLoss(); } catch (e) { /* fine */ } } };
}

// ------------------------------------------------------------------ the show
const OWN_NAMES = /^(danmark|данмарк|danmarkgd|danmarkgd2050|данмаркгд|данмаркгд2050|даня|данька|данил|данила|danya|dania|дань)$/i;

export function startShow() {
  if (running) return;
  running = true;
  const user = store.get('user', {}) || {};
  const fig = el('canvas.show-host', { 'aria-hidden': 'true' });
  const bubble = el('p.show-say', { 'aria-live': 'polite' });
  const answer = el('div.show-answer');
  const skip = el('button.show-skip', { type: 'button' }, L('Пропустить', 'Skip', 'Geç'));
  const box = el('div#show', { role: 'dialog', 'aria-modal': 'true', 'aria-label': L('Шоу приветствия', 'The welcome show', 'Karşılama şovu') },
    el('div.show-stage', fig, el('div.show-talk', el('b.show-name', OWNER), bubble, answer)), skip);
  document.body.append(box);
  let h = null, stopped = false;
  host(fig).then(x => { h = x; if (stopped) x.stop(); });
  const pose = p => h && h.pose(p);
  const end = () => { stopped = true; running = false; if (h) h.stop(); box.remove(); };
  skip.addEventListener('click', () => { store.set('show.done', true); end(); });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // a click on the bubble shows the whole line at once
  let rush = false;
  bubble.addEventListener('click', () => { rush = true; });
  async function say(text, p = 'talk', after = 500) {
    if (stopped) throw new Error('stopped');
    pose(p);
    bubble.textContent = '';
    rush = false;
    for (let i = 0; i < text.length && !rush; i++) {
      if (stopped) throw new Error('stopped');
      bubble.textContent = text.slice(0, i + 1);
      if (i % 3 === 0) sfx('tick');
      await wait(text[i] === '.' || text[i] === '!' || text[i] === '?' ? 140 : 22);
    }
    bubble.textContent = text;
    await wait(rush ? 250 : after);
  }
  function choose(options) {
    return new Promise(res => {
      answer.replaceChildren(...options.map(([label, value]) => el('button.btn', { type: 'button', onclick: () => { answer.replaceChildren(); sfx('select'); res(value); } }, label)));
    });
  }
  function ask(placeholder) {
    return new Promise(res => {
      const inp = el('input.show-input', { type: 'text', maxlength: 24, placeholder, autocomplete: 'off', 'aria-label': placeholder });
      const ok = el('button.btn', { type: 'button' }, L('Готово', 'Done', 'Tamam'));
      const go = () => { const v = inp.value.trim(); answer.replaceChildren(); sfx('select'); res(v); };
      ok.addEventListener('click', go);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      answer.replaceChildren(inp, ok);
      setTimeout(() => inp.focus(), 50);
    });
  }
  (async () => {
    await say(L('Привет! Добро пожаловать на сайт Cosmic Cannon!', 'Hi! Welcome to the Cosmic Cannon site!', 'Merhaba! Cosmic Cannon sitesine hoş geldin!'), 'wave', 700);
    await say(L(`Меня зовут ${OWNER}. Можно просто Даня. Я придумал этот мод и этот сайт.`, `My name is ${OWNER}. Just Danya is fine. I made this mod and this site.`,
      `Benim adım ${OWNER}. Kısaca Danya. Bu modu ve bu siteyi ben yaptım.`), 'talk', 600);
    let name = '';
    for (let tries = 0; ; tries++) {
      await say(tries ? L('Ну так как тебя зовут? По-настоящему.', 'So what is your name? For real.', 'Peki adın ne? Gerçekten.') : L('А тебя как зовут?', 'And what is your name?', 'Peki senin adın ne?'), 'talk', 100);
      name = await ask(L('Твоё имя', 'Your name', 'Adın'));
      const flat = name.replace(/\s+/g, '').toLowerCase();
      if (OWN_NAMES.test(flat)) {
        await say(L('Хватит дурачиться! Я просил твоё имя, а не своё.', 'Stop fooling around! I asked for YOUR name, not mine.', 'Dalga geçmeyi bırak! Senin adını sordum, benimkini değil.'), 'facepalm', 900);
        if (tries >= 2) { await say(L('Ладно, буду звать тебя Двойник.', 'Fine, I will call you Double.', 'Peki, sana İkiz diyeceğim.'), 'shrug', 500); name = L('Двойник', 'Double', 'İkiz'); break; }
        continue;
      }
      if (!flat) { await say(L('Стесняешься? Ладно, будешь Незнакомцем. Таинственно!', 'Shy? Fine, you will be the Stranger. Mysterious!', 'Utandın mı? Peki, Yabancı olursun. Gizemli!'), 'shrug', 500); name = L('Незнакомец', 'Stranger', 'Yabancı'); break; }
      if (/^(steve|стив|alex|алекс)$/i.test(flat)) await say(L('Серьёзно? Ладно… но я знаю, что это ник по умолчанию.', 'Really? Fine… but I know that is the default name.', 'Cidden mi? Peki… ama bunun varsayılan ad olduğunu biliyorum.'), 'think', 500);
      else if (/^(титанчик|titanchik|зондик|zondik|космо|cosmo)$/i.test(flat)) await say(L('Это имя уже занято! Но ладно, пусть будет.', 'That name is taken! But fine, let it be.', 'Bu ad alınmış! Ama peki, olsun.'), 'shrug', 500);
      else if (flat.length > 14) await say(L('Ого. Это имя или пароль от сервера?', 'Wow. Is that a name or a server password?', 'Vay. Bu bir ad mı yoksa sunucu şifresi mi?'), 'think', 500);
      break;
    }
    await say(L(`${name}! Отличное имя.`, `${name}! A great name.`, `${name}! Harika bir ad.`), 'jump', 500);
    await say(L('Как к тебе обращаться — на «ты» или на «вы»?', 'How should I talk to you: casual or formal?', 'Sana nasıl hitap edeyim: sen mi, siz mi?'), 'talk', 100);
    const formal = await choose([[L('На «ты»', 'Casual', 'Sen'), false], [L('На «вы»', 'Formal', 'Siz'), true]]);
    store.set('user', { ...user, name, formal });
    const T = (ty, vy) => (formal ? vy : ty);
    if (formal) await say(L(`Как официально! Хорошо, ${name}, позвольте показать вам сайт.`, `How formal! Very well, ${name}, allow me to show you the site.`, `Ne kadar resmi! Peki ${name}, size siteyi göstereyim.`), 'talk', 400);
    else await say(L(`Договорились, ${name}! Сейчас всё покажу.`, `Deal, ${name}! Let me show you around.`, `Anlaştık, ${name}! Hemen göstereyim.`), 'talk', 400);
    await say(L(`Слева меню: вики мода, мобы, биомы, чары. Там ${T('ты найдёшь', 'вы найдёте')} всё про мод.`, 'On the left is the menu: the mod\'s wiki, mobs, biomes, enchantments.', 'Solda menü: modun vikisi, moblar, biyomlar, büyüler.'), 'point', 500);
    await say(L('Ещё там игры — их много, и в каждой есть свои достижения. И Титанчик: с ним можно поболтать.', 'There are games too, each with its achievements. And Titanchik: you can chat with him.', 'Oyunlar da var, her birinin başarımları var. Ve Titançik: onunla sohbet edebilirsin.'), 'talk', 500);
    await say(L(`А ещё на сайте спрятано 38 секретов. Нет, я не скажу где. Ну ладно, одну подсказку… нет. ${T('Ищи сам', 'Ищите сами')}!`,
      'And 38 secrets are hidden on the site. No, I will not say where. Well, one hint… no. Look for them yourself!', 'Sitede 38 sır saklı. Hayır, nerede olduğunu söylemem. Kendin ara!'), 'shrug', 600);
    await say(L('Кстати, если увидишь в небе летающую пушку — не стой под ней.', 'By the way, if you see a flying cannon in the sky, do not stand under it.', 'Bu arada, gökte uçan bir top görürsen altında durma.'), 'think', 500);
    await say(L(`Хочешь напарника? Это Зондик — маленький зонд. Он ${T('тебе', 'вам')} всё покажет, найдёт и даже прочитает вслух.`,
      'Want a sidekick? That is Zondik, a little probe. He will show you everything, find things and even read aloud.', 'Bir yardımcı ister misin? Bu Zondik, küçük bir sonda.'), 'talk', 100);
    const zond = await choose([[L('Включить Зондика', 'Turn Zondik on', 'Zondik\'i aç'), true], [L('Не сейчас', 'Not now', 'Şimdi değil'), false]]);
    if (zond) { store.set('zond.on', true); import('./zond.js').then(m => m.startZond && m.startZond(true)).catch(() => {}); }
    await say(L(`Удачи, ${name}! ${T('Приятной игры', 'Приятной игры')}!`, `Good luck, ${name}! Have fun!`, `Bol şans, ${name}! İyi oyunlar!`), 'dance', 1600);
    sfx('win');
    store.set('show.done', true);
    end();
  })().catch(() => end());
}

/** On the first visit: a small card offering the show. */
export function offerShow() {
  if (store.get('show.done', false)) return;
  try { if (sessionStorage.getItem('cc.show.later')) return; } catch (e) { /* fine */ }
  if (new URLSearchParams(location.search).has('film')) return;
  // not over a game or the block world: there the card would cover the controls and take their taps (bots, 17.12)
  if (/^#\/(play\/|world)/.test(location.hash) || document.querySelector('.gbox')) return;
  const card = el('div.show-offer', { role: 'dialog', 'aria-label': L('Шоу приветствия', 'The welcome show', 'Karşılama şovu') },
    el('p', el('b', L('Привет! Ты здесь впервые?', 'Hi! First time here?', 'Merhaba! İlk kez mi buradasın?'))),
    el('p.small', L('Пройди шоу приветствия — это минута.', 'Take the welcome show: one minute.', 'Karşılama şovunu izle: bir dakika.')),
    el('div.row', el('button.btn', { type: 'button', onclick: () => { card.remove(); startShow(); } }, L('Давай!', 'Let\'s go!', 'Hadi!')),
      el('button.btn.ghost', { type: 'button', onclick: () => { card.remove(); try { sessionStorage.setItem('cc.show.later', '1'); } catch (e) { /* fine */ } } }, L('Потом', 'Later', 'Sonra'))));
  document.body.append(card);
}
