// The front page: the titan in the hero, what the site has, the latest update.
import { el, t, L, lang, data, isDark, reduced, pick } from '../core.js';

const FEATURES = [
  ['#/jokes', 'capybara_spawn_egg', { ru: 'Шуточное обновление', en: 'The joke update', tr: 'Şaka güncellemesi' }, { ru: 'казино, 300 вопросов, мемные мобы', en: 'a casino, 300 questions, meme mobs', tr: 'kumarhane, 300 soru, mim yaratıklar' }],
  ['#/weapons', 'meteor_hammer', { ru: 'Всё оружие', en: 'Every weapon', tr: 'Tüm silahlar' }, { ru: 'молоты, бластеры, перчатка, метеориты', en: 'hammers, blasters, the glove, meteorites', tr: 'çekiçler, blasterlar, eldiven, göktaşları' }],
  ['#/wiki', 'bunker_chest', { ru: 'Каталог 623 вещей', en: 'Catalog of 623 things', tr: '623 şeyin kataloğu' }, { ru: 'фильтры по виду и обновлению', en: 'filters by kind and update', tr: 'türe ve güncellemeye göre süzgeç' }],
  ['#/mobs', 'titan_golem_spawn_egg', { ru: 'Существа', en: 'Creatures', tr: 'Yaratıklar' }, { ru: 'добыча, яйца, модели', en: 'drops, eggs, models', tr: 'ganimet, yumurtalar, modeller' }],
  ['#/biomes', 'biome_locator', { ru: 'Биомы и руды', en: 'Biomes and ores', tr: 'Biyomlar ve cevherler' }, { ru: 'где что копать', en: 'where to mine what', tr: 'neyi nerede kazmalı' }],
  ['#/ores', 'metal_detector', { ru: 'Руды по высотам', en: 'Ores by height', tr: 'Yüksekliğe göre cevherler' }, { ru: 'ползунок Y', en: 'a Y slider', tr: 'Y kaydırıcısı' }],
  ['#/enchants', 'star_bookshelf', { ru: '31 чара', en: '31 enchantments', tr: '31 büyü' }, { ru: 'уровни и где найти', en: 'levels and where to find', tr: 'seviyeler ve nerede bulunur' }],
  ['#/guide', 'guide', { ru: 'Справочник мода', en: 'The guidebook', tr: 'Mod rehberi' }, { ru: '68 глав на трёх языках', en: '68 chapters in three languages', tr: 'üç dilde 68 bölüm' }],
  ['#/updates', 'holiday_tree', { ru: 'История обновлений', en: 'Update history', tr: 'Güncelleme geçmişi' }, { ru: 'от первых бет до 2.15', en: 'from the first betas to 2.15', tr: 'ilk betalardan 2.15\'e' }],
  ['#/titanchik', 'titanchik', { ru: 'Чат с Титанчиком', en: 'Chat with Titanchik', tr: 'Titançik ile sohbet' }, { ru: 'все четыре мозга', en: 'all four brains', tr: 'dört beynin hepsi' }],
  ['#/titanchik/how', 'computer', { ru: 'Как думает Титанчик', en: 'How Titanchik thinks', tr: 'Titançik nasıl düşünür' }, { ru: 'поиск фактов по шагам', en: 'his search, step by step', tr: 'adım adım arama' }],
  ['#/workshop', 'figurine_titan', { ru: '3D-мастерская', en: '3D workshop', tr: '3D atölye' }, { ru: '13 мобов, эмоции, позы, PNG', en: '13 mobs, feelings, poses, PNG', tr: '13 yaratık, duygular, pozlar, PNG' }],
  ['#/ai', 'computer', { ru: 'ИИ Титана', en: 'The titan\'s AI', tr: 'Titanın yapay zekâsı' }, { ru: 'цели, приоритеты, счёт врагов', en: 'goals, priorities, enemy scores', tr: 'hedefler, öncelikler, puanlar' }],
  ['#/ai/thrower', 'throwing_meteorite', { ru: 'ИИ метателя', en: 'The thrower\'s AI', tr: 'Fırlatıcının YZ\'si' }, { ru: 'дальний бой по тикам', en: 'ranged combat, tick by tick', tr: 'tik tik menzilli dövüş' }],
  ['#/play/quiz', 'star_candy', { ru: 'Викторина', en: 'Quiz', tr: 'Bilgi yarışması' }, { ru: 'проверь, как знаешь мод', en: 'how well do you know the mod', tr: 'modu ne kadar biliyorsun' }],
  ['#/play/memory', 'moonstone', { ru: 'Мемори', en: 'Memory', tr: 'Hafıza oyunu' }, { ru: 'пары текстур мода', en: 'pairs of mod textures', tr: 'mod dokusu çiftleri' }],
  ['#/play/cannon', 'cannon', { ru: 'Симулятор пушки', en: 'Cannon simulator', tr: 'Top simülatörü' }, { ru: 'попади по целям', en: 'hit the targets', tr: 'hedefleri vur' }],
  ['#/play/glove', 'luminite_glove', { ru: 'Перчатка', en: 'The glove', tr: 'Eldiven' }, { ru: 'притягивай мобов линией', en: 'pull mobs with the line', tr: 'yaratıkları çizgiyle çek' }],
  ['#/play/meteors', 'meteorite', { ru: 'Звездопад', en: 'Star shower', tr: 'Yıldız yağmuru' }, { ru: 'лови осколки метеоритов', en: 'catch meteorite shards', tr: 'göktaşı parçalarını yakala' }],
  ['#/play/moon', 'sleepy_moon_block', { ru: 'Сонный лунный блок', en: 'Sleepy moon block', tr: 'Uykulu ay bloğu' }, { ru: '10 лун до утра', en: '10 moons to morning', tr: 'sabaha 10 ay' }],
  ['#/play/craft', 'bunker_chest', { ru: 'Калькулятор крафта', en: 'Crafting calculator', tr: 'Üretim hesaplayıcı' }, { ru: 'сколько сырья нужно', en: 'how much raw material', tr: 'ne kadar hammadde' }],
  ['#/play/pixel', 'photo_camera', { ru: 'Пиксельный редактор', en: 'Pixel editor', tr: 'Piksel düzenleyici' }, { ru: 'нарисуй свой предмет', en: 'draw your own item', tr: 'kendi eşyanı çiz' }],
  ['#/play/morse', 'communicator', { ru: 'Азбука Морзе', en: 'Morse code', tr: 'Mors alfabesi' }, { ru: 'как станция в рации', en: 'like the radio station', tr: 'telsizdeki istasyon gibi' }],
  ['#/play/bounce', 'moon_trampoline', { ru: 'Батут и молот', en: 'Trampoline and hammer', tr: 'Trambolin ve çekiç' }, { ru: 'расчёты по формулам мода', en: 'the mod\'s own formulas', tr: 'modun formülleri' }],
  ['#/achievements', 'titan_star', { ru: 'Достижения сайта', en: 'Site achievements', tr: 'Site başarımları' }, { ru: 'и несколько скрытых', en: 'and some hidden ones', tr: 've birkaç gizli' }],
];

const LINES = {
  ru: ['Я титан. Маленький — в мастерской, большой — в игре.', 'Не тыкай так сильно, у меня кристалл на голове!', 'Звёздное ядро? Где? Я люблю звёздные ядра.',
    'Хочешь увидеть, как я думаю? Загляни в лабораторию ИИ.', 'Ещё раз — и я обижусь. Шучу.', 'Я охраняю этот сайт. От криперов.'],
  en: ['I am a titan. Small here, big in the game.', 'Not so hard, I have a crystal on my head!', 'A star core? Where? I love star cores.',
    'Want to see how I think? Visit the AI lab.', 'Once more and I will be upset. Joking.', 'I guard this site. From creepers.'],
  tr: ['Ben bir titanım. Burada küçük, oyunda büyük.', 'Bu kadar sert değil, başımda kristal var!', 'Yıldız çekirdeği mi? Nerede? Bayılırım.',
    'Nasıl düşündüğümü görmek ister misin? YZ laboratuvarına bak.', 'Bir daha yaparsan küserim. Şaka.', 'Bu siteyi koruyorum. Creeper\'lardan.'],
};

export async function home(view) {
  const site = await data('site');
  const c = site.counts;
  const stage = el('div.titan-stage', el('canvas', { 'aria-label': t('home.titan.hi'), role: 'img' }), el('div.say.hide'));
  // 3.1.0: the joke update first (a casino before every world, 300 questions, joke languages, meme mobs)
  view.append(el('a.jk-banner', { href: '#/jokes' },
    el('span.jk-banner-eggs', ['spinning_cat', 'knife_duck', 'capybara', 'eyebrow_rock'].map(id => el('img', { src: `img/icon/${id}_spawn_egg.png`, alt: '' }))),
    el('span.jk-banner-text', el('b', L({ ru: 'Шуточное обновление 3.1.0', en: 'The joke update 3.1.0', tr: 'Şaka güncellemesi 3.1.0' })),
      el('span', L({ ru: 'Казино мира, 300 вопросов «Что выберешь?», шуточные языки и мемные мобы. Можно включить шутки и на сайте.',
        en: 'The world casino, 300 "Would you rather?" questions, joke languages and meme mobs. The site can joke too.',
        tr: 'Dünya kumarhanesi, 300 "Hangisini seçersin?" sorusu, şaka dilleri ve mim yaratıklar. Site de şaka yapabilir.' }))),
    el('span.jk-banner-go', L({ ru: 'Открыть', en: 'Open', tr: 'Aç' }))));
  view.append(el('section.home-hero',
    el('div', el('h1', 'Cosmic', el('span.line2', 'Cannon')), el('p.lead', t('home.lead')),
      el('div.row', el('a.btn.lum', { href: '#/wiki' }, el('img', { src: 'img/icon/guide.png', alt: '' }), t('home.open')),
        el('a.btn.ghost', { href: '#/titanchik' }, el('img', { src: 'img/icon/titanchik.png', alt: '' }), t('home.talk')))),
    stage));
  const nums = [[c.items, 'count.items'], [c.blocks, 'count.blocks'], [c.mobs, 'count.mobs'], [c.biomes, 'count.biomes'], [c.recipes, 'count.recipes'],
    [c.chapters, 'count.chapters'], [c.facts, 'count.facts']];
  view.append(el('div.counts', nums.map(([n, k]) => el('div', el('b', n), el('span', t(k))))));
  // the latest update: the newest release in the history, its new items and its own words (no longer written by hand)
  const [it, hist] = await Promise.all([data('items'), data('history')]);
  const lastRel = hist.releases[hist.releases.length - 1];
  const minor = lastRel.split('.').slice(0, 2).join('.');
  const newest = Object.values(it.items).filter(x => String(x.since || '').startsWith(minor + '.')).slice(0, 9);
  const upd = [...hist.timeline].reverse().find(e => /^update/.test(e.id));
  const words = upd ? L(upd.text).replace(/^Beta [\d.]+:\s*/, '') : '';
  const cut = words.length > 260 ? words.slice(0, words.lastIndexOf(' ', 250)) + '…' : words;
  const short = cut.charAt(0).toUpperCase() + cut.slice(1);
  const icons = newest.map(x => `img/icon/${x.id}.png`);
  if (minor === '2.16') icons.push('img/mob_effect/insomnia.png');
  view.append(el('a.latest', { href: '#/updates', style: { textDecoration: 'none', color: 'var(--ink)' } },
    el('div.icons', icons.map(src => el('div.slot.sm', el('img', { src, alt: '' })))),
    el('div', el('b', { style: { fontFamily: 'var(--f-display)', fontSize: '20px' } }, t('home.latest') + ': ' + lastRel),
      el('p', { style: { margin: '6px 0 0' } }, short))));
  view.append(el('h2', t('home.inside')),
    el('div.features', FEATURES.map(([href, ico, name, sub]) => el('a.feature', { href }, el('img', { src: `img/icon/${ico}.png`, alt: '', loading: 'lazy' }),
      el('div', el('b', L(name)), el('span', L(sub)))))));
  return startTitan(stage);
}

async function startTitan(stage) {
  let alive = true;
  const canvas = stage.querySelector('canvas'), say = stage.querySelector('.say');
  let mod;
  try { mod = await import('../mc3d.js'); } catch (e) { stage.remove(); return; }
  const { THREE, stage: makeStage, loadModel, buildCreature, MOODS, move } = mod;
  const st = makeStage(canvas);
  const model = await loadModel('titan_golem');
  if (!alive) return;
  const titan = await buildCreature(model);
  st.scene.add(titan.root);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshBasicMaterial({ color: 0x9be04f, transparent: true, opacity: 0.14 }));
  ground.rotation.x = -Math.PI / 2;
  st.scene.add(ground);
  // frame the whole titan: its height with a little air, seen slightly from the side
  const h = titan.height();
  const dist = (h * 1.18 / 2) / Math.tan(st.camera.fov * Math.PI / 360);
  st.camera.position.set(dist * 0.16, h * 0.56, dist);
  st.camera.lookAt(0, h * 0.5, 0);
  st.resize();
  const ro = new ResizeObserver(() => st.resize());
  ro.observe(canvas);
  let target = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, mood = 0, moodUntil = 0, blinkAt = performance.now() + 2500, spin = 0, spinV = 0, drag = null;
  const onMove = e => {
    const r = canvas.getBoundingClientRect();
    target.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.9)));
    target.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.25)) / (r.height * 0.9)));
    if (drag) { spinV = (e.clientX - drag) * 0.01; drag = e.clientX; }
  };
  addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', e => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  let pokes = [], lastTouch = performance.now(), asleep = false;
  addEventListener('pointerdown', () => { lastTouch = performance.now(); }, { passive: true });
  addEventListener('keydown', () => { lastTouch = performance.now(); });
  canvas.addEventListener('pointerup', e => {
    const now = performance.now();
    if (asleep) { asleep = false; titan.mood(7); moodUntil = now + 2500; showSay({ ru: 'А? Что? Я не спал! Я… охранял.', en: 'Huh? What? I wasn\'t asleep! I was… on guard.', tr: 'Ha? Ne? Uyumuyordum! Ben… nöbetteydim.' }[lang()] || 'Huh?'); import('../eggs.js').then(m => m.found('x_snore', 'zz5')); drag = null; return; }
    pokes = pokes.filter(x => now - x < 10000); pokes.push(now);
    if (pokes.length >= 20) { pokes = []; titan.mood(1); moodUntil = now + 4000; showSay({ ru: 'ХВАТИТ ТЫКАТЬ В ТИТАНА!', en: 'STOP POKING THE TITAN!', tr: 'TİTANI DÜRTMEYİ BIRAK!' }[lang()] || '!'); import('../audio.js').then(a => a.sfx('boom')); const sh = document.getElementById('shell'); sh.classList.remove('egg-shake'); void sh.offsetWidth; sh.classList.add('egg-shake'); import('../eggs.js').then(m => m.found('x_angry', 'an3')); drag = null; return; }
    if (drag !== null && Math.abs(spinV) < 0.02) {
      mood = 1 + Math.floor(Math.random() * 8);
      moodUntil = performance.now() + 2600;
      titan.mood(mood);
      showSay(pick(LINES[lang()] || LINES.en));
    }
    drag = null;
  });
  let sayTimer = 0;
  function showSay(text) { say.textContent = text; say.classList.remove('hide'); clearTimeout(sayTimer); sayTimer = setTimeout(() => say.classList.add('hide'), 3600); }
  setTimeout(() => alive && showSay(t('home.titan.hi')), 900);
  const t0 = performance.now();
  function frame(now) {
    if (!alive) return;
    const tt = (now - t0) / 1000;
    cur.x += (target.x - cur.x) * 0.08; cur.y += (target.y - cur.y) * 0.08;
    spin += spinV; spinV *= 0.93;
    titan.root.rotation.y = spin + (reduced() ? 0 : Math.sin(tt * 0.3) * 0.08);
    const idle = reduced() ? {} : move('idle', 'titan', tt);
    idle.head = [cur.y * 0.45 + (idle.head ? idle.head[0] : 0), -cur.x * 0.9, 0];
    titan.pose(idle);
    if (moodUntil && now > moodUntil) { moodUntil = 0; titan.mood(0); }
    if (!asleep && now - lastTouch > 60000) { asleep = true; titan.mood(5); showSay('Z z z…'); sayTimer && clearTimeout(sayTimer); }
    if (asleep) { titan.blink(true); if (Math.floor(tt) % 4 === 0 && say.classList.contains('hide')) { say.textContent = 'Z z z…'; say.classList.remove('hide'); } }
    else if (now > blinkAt) { titan.blink(true); if (now > blinkAt + 130) { titan.blink(false); blinkAt = now + 2200 + Math.random() * 3000; } }
    st.renderer.setClearColor(0x000000, 0);
    st.renderer.render(st.scene, st.camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => { alive = false; ro.disconnect(); removeEventListener('pointermove', onMove); titan.dispose(); st.renderer.dispose(); };
}
