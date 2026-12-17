// The site's launcher (the owner, 15.12.2026: "test the mod itself; keep a copy of the mod on the site and update it every
// time, with versions; a 26.4 launcher; on a phone, joysticks; errors as in the log; use the Kubik project").
// The real Minecraft 26.4 does not run in a browser (Java 25, LWJGL 3, OpenGL 3.2+; Kubik's own README says the same),
// so this launcher does honestly what can be done here: it downloads the real jar of the mod from /mod/, opens it the way
// the Fabric loader starts (fabric.mod.json, versions, entry points, mixins), checks the languages, data files, models
// and textures, and writes the log in the game's latest.log format, with the loader's own wording for a wrong version.
// Then it opens a small test world (the AI lab's engine) with the mod's things: the insomnia potion, coffee, a bed, mobs.
import { el, lang, achieve, toast } from '../core.js';
import { unzipSync, strFromU8 } from '../../vendor/fflate.mjs';
import { sfx } from '../audio.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const LOADER = '0.20.1', API = { '26.4': '0.169.4+26.4', '26.3': '' };   // 26.4: the owner's own profile; 26.3: any Fabric API fits
const pad = n => String(n).padStart(2, '0');
const mb = n => (n / 1048576).toFixed(1).replace('.', lang() === 'en' ? '.' : ',') + (lang() === 'en' ? ' MB' : lang() === 'tr' ? ' MB' : ' МБ');

/** Minecraft-style version ranges as Fabric writes them: "~26.4-", ">=0.19.3", "*". */
function fits(range, v) {
  if (!range || range === '*') return true;
  const num = s => s.replace(/[-+].*$/, '').split('.').map(x => +x || 0);
  const cmp = (a, b) => { for (let i = 0; i < 3; i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
  return String(range).split(' ').every(r => {
    const m = r.match(/^(~|\^|>=|<=|>|<|=)?(.+)$/); if (!m) return true;
    const [, op = '=', ver] = m, a = num(v), b = num(ver);
    if (op === '~') return cmp(a, b) >= 0 && a[0] === b[0] && a[1] === b[1];
    if (op === '^') return cmp(a, b) >= 0 && a[0] === b[0];
    if (op === '>=') return cmp(a, b) >= 0; if (op === '>') return cmp(a, b) > 0;
    if (op === '<=') return cmp(a, b) <= 0; if (op === '<') return cmp(a, b) < 0;
    return cmp(a, b) === 0;
  });
}

export async function launcher(view) {
  view.classList.add('wide');
  let info;
  try { info = await (await fetch('mod/versions.json', { cache: 'no-cache' })).json(); } catch (e) { info = null; }
  view.append(el('h1', S('Лаунчер 26.4', 'Launcher 26.4', 'Başlatıcı 26.4')),
    el('p.lead', S('Настоящий jar мода прямо в браузере: лаунчер скачивает его с сайта, проверяет так, как это делает загрузчик Fabric, пишет лог как в latest.log и открывает тестовый мир. Сам Minecraft 26.4 в браузере не запускается (Java 25, LWJGL 3, OpenGL 3.2), поэтому проверка — настоящая, а мир — упрощённый.',
      'The mod\'s real jar right in the browser: the launcher downloads it from the site, checks it the way the Fabric loader does, writes the log like latest.log and opens a test world. Minecraft 26.4 itself does not run in a browser (Java 25, LWJGL 3, OpenGL 3.2), so the check is real and the world is a simple one.',
      'Modun gerçek jar dosyası tarayıcıda: başlatıcı onu indirir, Fabric yükleyicisi gibi denetler, latest.log gibi kayıt yazar ve bir deneme dünyası açar. Minecraft 26.4\'ün kendisi tarayıcıda çalışmaz, bu yüzden denetim gerçek, dünya basittir.')));
  if (!info) { view.append(el('p.panel', S('Файл версий не открылся. Попробуй обновить страницу.', 'The versions file did not open. Try reloading the page.', 'Sürüm dosyası açılmadı. Sayfayı yenile.'))); return; }

  // ------------------------------------------------------------------ the profile: game version + the mod's file
  let game = '26.4', file = info.files.find(f => f.mc === game) || info.files[0];
  const gameSeg = el('div.seg', ['26.4', '26.3'].map(v => el('button', { type: 'button', 'aria-pressed': String(v === game), onclick: () => { game = v; file = info.files.find(f => f.mc === v) || file; paint(); } }, 'Minecraft ' + v)));
  const fileSel = el('select', { 'aria-label': S('Файл мода', 'The mod file', 'Mod dosyası'), onchange: e => { file = info.files[+e.target.value]; paint(); } },
    info.files.map((f, i) => el('option', { value: i }, f.file)));
  const card = el('div.lx-card');
  const playBtn = el('button.lx-play', { type: 'button', onclick: () => run(true) }, S('Играть', 'Play', 'Oyna'));
  const checkBtn = el('button.btn.ghost', { type: 'button', onclick: () => run(false) }, S('Только проверить', 'Only check', 'Yalnızca denetle'));
  const dl = el('a.btn.ghost', { download: '' }, S('Скачать jar', 'Download the jar', 'Jar\'ı indir'));
  const bar = el('div.lx-bar', el('i'));
  const status = el('div.lx-status');
  const log = el('pre.lx-log', { tabindex: '0', 'aria-label': 'latest.log' });
  const gameBox = el('div.lx-game');
  view.append(el('div.lx',
    el('div.lx-top', el('img', { src: 'img/icon/cannon.png', alt: '' }), el('div', el('b', 'Cosmic Cannon ' + info.latest), el('small', S('копия последней версии мода на сайте · ', 'a copy of the mod\'s latest version on the site · ', 'modun son sürümünün sitedeki kopyası · ') + info.date))),
    el('div.lx-row', el('label', S('Версия игры', 'Game version', 'Oyun sürümü')), gameSeg),
    el('div.lx-row', el('label', S('Мод', 'Mod', 'Mod')), fileSel),
    card, el('div.lx-actions', playBtn, checkBtn, dl), bar, status, log), gameBox);
  function paint() {
    gameSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent.endsWith(game))));
    fileSel.value = String(info.files.indexOf(file));
    dl.href = 'mod/' + encodeURIComponent(file.file);
    card.replaceChildren(el('table.data',
      el('tr', el('th', 'Fabric Loader'), el('td', LOADER)), el('tr', el('th', 'Fabric API'), el('td', API[game] || S('любая для 26.3', 'any for 26.3', '26.3 için herhangi biri'))),
      el('tr', el('th', 'Java'), el('td', '25')),
      el('tr', el('th', S('Файл', 'File', 'Dosya')), el('td', `${file.file} · ${mb(file.size)}`)),
      el('tr', el('th', 'SHA-256'), el('td', el('code', file.sha256.slice(0, 16) + '…')))));
  }
  paint();

  // ------------------------------------------------------------------ the log
  const t0 = new Date();
  const stamp = () => { const d = new Date(); return `[${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}]`; };
  function line(thread, level, msg) {
    const span = el('span.lx-' + level.toLowerCase(), `${stamp()} [${thread}/${level}]: ${msg}\n`);
    log.append(span); log.scrollTop = log.scrollHeight;
    return level;
  }
  const plain = (msg, cls = '') => { log.append(el('span' + (cls ? '.' + cls : ''), msg + '\n')); log.scrollTop = log.scrollHeight; };

  let busy = false, stopWorld = null;
  async function run(play) {
    if (busy) return;
    busy = true; playBtn.disabled = checkBtn.disabled = true;
    if (stopWorld) { stopWorld(); stopWorld = null; gameBox.replaceChildren(); }
    log.replaceChildren(); sfx('click');
    let errors = 0, warns = 0;
    const E = (t, m) => { errors++; return line(t, 'ERROR', m); }, W = (t, m) => { warns++; return line(t, 'WARN', m); }, I = (t, m) => line(t, 'INFO', m);
    try {
      I('Launcher', S('Проверка в браузере: jar настоящий, игра — нет (Minecraft 26.4 не работает в браузере).', 'A check in the browser: the jar is real, the game is not (Minecraft 26.4 does not run in a browser).', 'Tarayıcıda denetim: jar gerçek, oyun değil.'));
      I('Launcher', S(`Скачиваю ${file.file} (${mb(file.size)})…`, `Downloading ${file.file} (${mb(file.size)})…`, `${file.file} indiriliyor (${mb(file.size)})…`));
      const bytes = await fetchJar('mod/' + encodeURIComponent(file.file), (got, total) => {
        bar.firstChild.style.width = (total ? got / total * 100 : 50) + '%';
        status.textContent = `${mb(got)} / ${mb(total || file.size)}`;
      });
      const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (sum === file.sha256) I('Launcher', S('SHA-256 совпадает с versions.json — файл целый.', 'SHA-256 matches versions.json: the file is whole.', 'SHA-256 eşleşiyor: dosya sağlam.'));
      else E('Launcher', S('SHA-256 не совпадает: файл скачался не полностью или испорчен.', 'SHA-256 does not match: the file is incomplete or damaged.', 'SHA-256 eşleşmiyor.'));
      status.textContent = S('Открываю jar…', 'Opening the jar…', 'Jar açılıyor…');
      await new Promise(r => setTimeout(r, 30));
      const names = [];
      const want = n => n === 'fabric.mod.json' || n.endsWith('.mixins.json') || /\.(json|mcmeta)$/.test(n) || /textures\/(mob_effect\/insomnia|item\/coffee_cup)\.png$/.test(n);
      let files;
      try { files = unzipSync(bytes, { filter: f => { names.push(f.name); return want(f.name); } }); }
      catch (e) { E('main', `java.util.zip.ZipException: ${e.message}`); throw new Error('zip'); }
      const has = new Set(names);
      const json = n => JSON.parse(strFromU8(files[n]));
      // what the Fabric loader prints first
      let fm;
      try { fm = json('fabric.mod.json'); } catch (e) { E('main', 'fabric.mod.json: ' + e.message); throw new Error('fmj'); }
      I('main', `Loading Minecraft ${game} with Fabric Loader ${LOADER}`);
      plain(`${stamp()} [main/INFO]: Loading 5 mods:\n\t- ${fm.id} ${fm.version}\n\t- fabric-api ${API[game] || '*'}\n\t- fabricloader ${LOADER}\n\t   \\-- mixinextras 0.5.5\n\t- java 25\n\t- minecraft ${game}`);
      const dep = fm.depends || {};
      if (!fits(dep.minecraft, game)) {
        E('main', 'Incompatible mods found!');
        plain(`net.fabricmc.loader.impl.FormattedException: Some of your mods are incompatible with the game or each other!\nA potential solution has been determined, this may resolve your problem:\n\t - Replace mod '${fm.name}' (${fm.id}) ${fm.version} with a version that is compatible with ${game}.\nMore details:\n\t - Mod '${fm.name}' (${fm.id}) ${fm.version} requires version ${dep.minecraft} of 'Minecraft' (minecraft), but only the wrong version is present: ${game}!`, 'lx-error');
        plain(S(`\nПо-русски: этот jar сделан для Minecraft ${String(dep.minecraft).replace(/[~-]/g, '')}, а в сборке ${game}. Выбери файл …+${game}.jar.`, `\nIn short: this jar is made for Minecraft ${String(dep.minecraft).replace(/[~-]/g, '')}, but the profile is ${game}. Pick the …+${game}.jar file.`, `\nKısaca: bu jar Minecraft ${String(dep.minecraft).replace(/[~-]/g, '')} için, profil ise ${game}. …+${game}.jar dosyasını seç.`), 'lx-hint');
      }
      if (!fits(dep.fabricloader, LOADER)) E('main', `Mod '${fm.name}' (${fm.id}) requires version ${dep.fabricloader} of 'Fabric Loader' (fabricloader), but only the wrong version is present: ${LOADER}!`);
      if (dep['fabric-api'] && API[game] && !fits(dep['fabric-api'], API[game])) E('main', `Mod '${fm.name}' (${fm.id}) requires version ${dep['fabric-api']} of 'Fabric API' (fabric-api), but only the wrong version is present: ${API[game]}!`);
      // entry points and the class files' Java version
      const ep = fm.entrypoints || {};
      let firstClass = null;
      for (const [kind, list] of Object.entries(ep)) for (const e of [].concat(list)) {
        const cls = (typeof e === 'string' ? e : e.value).split('::')[0];
        const path = cls.replace(/\./g, '/') + '.class';
        if (!has.has(path)) E('main', `Entrypoint '${kind}': class ${cls} is not in the jar`); else firstClass = firstClass || path;
      }
      I('main', S(`Точки входа: ${Object.keys(ep).join(', ')} — классы на месте.`, `Entry points: ${Object.keys(ep).join(', ')}: the classes are there.`, `Giriş noktaları: ${Object.keys(ep).join(', ')}.`));
      if (firstClass) {
        const cb = unzipSync(bytes, { filter: f => f.name === firstClass })[firstClass];
        const major = cb ? (cb[6] << 8) | cb[7] : 0;
        if (major) { const jv = major - 44; if (!fits(dep.java || '*', String(jv))) W('main', `Classes are built for Java ${jv}, fabric.mod.json asks for ${dep.java}`); else I('main', S(`Классы собраны для Java ${jv} (версия класса ${major}).`, `The classes are built for Java ${jv} (class version ${major}).`, `Sınıflar Java ${jv} için derlenmiş.`)); }
      }
      // mixins: every class the config lists must be in the jar
      for (const mc of [].concat(fm.mixins || [])) {
        const name = typeof mc === 'string' ? mc : mc.config;
        if (!files[name]) { E('main', `Mixin config ${name} does not exist`); continue; }
        let cfg; try { cfg = json(name); } catch (e) { E('main', `Mixin config ${name}: ${e.message}`); continue; }
        const all = [...(cfg.mixins || []), ...(cfg.client || []), ...(cfg.server || [])];
        const miss = all.filter(m => !has.has((cfg.package + '.' + m).replace(/\./g, '/') + '.class'));
        if (miss.length) miss.forEach(m => E('main', `Mixin ${cfg.package}.${m} from ${name} is not in the jar`));
        else I('main', S(`Миксины ${name}: ${all.length}, все классы на месте (совместимость ${cfg.compatibilityLevel || '?'}).`, `Mixins in ${name}: ${all.length}, every class is there (compatibility ${cfg.compatibilityLevel || '?'}).`, `${name} içinde ${all.length} mixin, hepsi yerinde.`));
      }
      I('Render thread', `Setting user: Player${Math.floor(Math.random() * 900 + 100)}`);
      I('Render thread', `Backend library: LWJGL version 3.3.6 — ${S('в браузере недоступна, дальше только проверка файлов', 'not available in a browser; only the files are checked from here', 'tarayıcıda yok; buradan sonra yalnızca dosyalar denetlenir')}`);
      // languages: every key of en_us should be in the others
      const langs = names.filter(n => /^assets\/[^/]+\/lang\/[a-z_]+\.json$/.test(n));
      const L = {};
      for (const n of langs) { try { L[n.split('/').pop().replace('.json', '')] = json(n); } catch (e) { E('Worker-Main-1', `Failed to load translations from ${n}: ${e.message}`); } }
      if (L.en_us) {
        const keys = Object.keys(L.en_us);
        for (const [code, tbl] of Object.entries(L)) {
          if (code === 'en_us') continue;
          const miss = keys.filter(k => !(k in tbl)).length;
          if (miss && ['ru_ru', 'tr_tr'].includes(code)) W('Render thread', S(`${code}: нет ${miss} из ${keys.length} строк — в игре они будут по-английски.`, `${code}: ${miss} of ${keys.length} lines are missing; the game shows them in English.`, `${code}: ${keys.length} satırdan ${miss} eksik.`));
        }
        I('Render thread', S(`Языки: ${Object.keys(L).join(', ')} (${keys.length} строк в en_us).`, `Languages: ${Object.keys(L).join(', ')} (${keys.length} lines in en_us).`, `Diller: ${Object.keys(L).join(', ')}.`));
      }
      // data files and resource files must be valid JSON, as the game reads them
      let bad = 0, nData = 0, nAssets = 0;
      const parsed = {};
      for (const n of Object.keys(files)) {
        if (!/\.(json|mcmeta)$/.test(n) || n === 'fabric.mod.json') continue;
        try { parsed[n] = JSON.parse(strFromU8(files[n])); if (n.startsWith('data/')) nData++; else nAssets++; }
        catch (e) { bad++; if (bad <= 12) E(n.startsWith('data/') ? 'Worker-Main-2' : 'Render thread', `Couldn't parse data file '${n}': ${e.message}`); }
      }
      I('Worker-Main-2', S(`Файлов данных: ${nData}, файлов ресурсов: ${nAssets}${bad ? `, с ошибкой: ${bad}` : ', все читаются'}.`, `Data files: ${nData}, resource files: ${nAssets}${bad ? `, broken: ${bad}` : ', all readable'}.`, `Veri dosyası: ${nData}, kaynak dosyası: ${nAssets}.`));
      // models: textures and parents that do not exist (the game's "Missing textures in model")
      const ns = fm.id;
      const texOk = ref => { const [n2, p] = ref.includes(':') ? ref.split(':') : ['minecraft', ref]; return n2 !== ns || has.has(`assets/${ns}/textures/${p}.png`); };
      const modelOk = ref => { if (typeof ref !== 'string' || ref.startsWith('#') || ref.startsWith('builtin/')) return true; const [n2, p] = ref.includes(':') ? ref.split(':') : ['minecraft', ref]; return n2 !== ns || has.has(`assets/${ns}/models/${p}.json`); };
      let missTex = 0, missModel = 0;
      for (const [n, j] of Object.entries(parsed)) {
        if (!n.startsWith(`assets/${ns}/`)) continue;
        if (n.includes('/models/')) {
          for (const v of Object.values(j.textures || {})) if (typeof v === 'string' && !v.startsWith('#') && !texOk(v)) { if (++missTex <= 8) W('Worker-Main-3', `Missing textures in model ${ns}:${n.split('/models/')[1].replace('.json', '')}: ${v}`); }
          if (j.parent && !modelOk(j.parent)) { if (++missModel <= 8) W('Worker-Main-3', `Unable to resolve parent ${j.parent} of model ${n}`); }
        } else if (n.includes('/blockstates/') || n.includes('/items/')) {
          const walk = o => { if (!o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (k === 'model' && typeof v === 'string' && !modelOk(v)) { if (++missModel <= 8) W('Worker-Main-3', `Missing model ${v} referenced from ${n}`); } else walk(v); } };
          walk(j);
        }
      }
      const pngs = names.filter(n => n.endsWith('.png')).length, oggs = names.filter(n => n.endsWith('.ogg')).length, classes = names.filter(n => n.endsWith('.class')).length;
      I('Worker-Main-3', S(`Текстур: ${pngs}, звуков: ${oggs}, классов: ${classes}. Ссылок на несуществующие текстуры: ${missTex}, модели: ${missModel}.`, `Textures: ${pngs}, sounds: ${oggs}, classes: ${classes}. References to missing textures: ${missTex}, models: ${missModel}.`, `Doku: ${pngs}, ses: ${oggs}, sınıf: ${classes}.`));
      const brewing = names.filter(n => /^data\/[^/]+\/recipe\/brewing\/.+\.json$/.test(n)).length;
      I('Server thread', S(`Рецептов зельеварения мода: ${brewing}. Новое в ${info.latest}: зелье бессонницы и кофе.`, `The mod's brewing recipes: ${brewing}. New in ${info.latest}: the insomnia potion and coffee.`, `Mod demleme tarifleri: ${brewing}.`));
      bar.firstChild.style.width = '100%';
      if (errors) {
        line('main', 'ERROR', S(`Игра не запустилась бы: ошибок ${errors}. Исправь то, что выше, и нажми «Играть» снова.`, `The game would not start: ${errors} error(s). Fix what is above and press Play again.`, `Oyun başlamazdı: ${errors} hata.`));
        status.textContent = S(`Ошибок: ${errors}, предупреждений: ${warns}`, `Errors: ${errors}, warnings: ${warns}`, `Hata: ${errors}, uyarı: ${warns}`);
        sfx('error');
        return;
      }
      I('Launcher', S(`Проверка пройдена${warns ? `, предупреждений: ${warns}` : ' без ошибок'}.`, `The check passed${warns ? `, warnings: ${warns}` : ' with no errors'}.`, `Denetim geçti.`));
      status.textContent = S(`Ошибок нет, предупреждений: ${warns}`, `No errors, warnings: ${warns}`, `Hata yok, uyarı: ${warns}`);
      if (!play) { sfx('coin'); return; }
      // the test world, with the mod's own words and pictures from the jar
      const blob = n => files[n] ? URL.createObjectURL(new Blob([files[n]], { type: 'image/png' })) : null;
      const tr = L[{ ru: 'ru_ru', en: 'en_us', tr: 'tr_tr' }[lang()]] || L.en_us || {};
      const words = k => tr[k] || (L.en_us || {})[k] || k;
      I('Server thread', S('Открываю тестовый мир: пустоши, ночь, кровать, мобы мода, зелье бессонницы и кофе.', 'Opening the test world: the wastes, night, a bed, the mod\'s mobs, the insomnia potion and coffee.', 'Deneme dünyası açılıyor.'));
      achieve('sandbox');
      const { lab } = await import('./ai.js');
      gameBox.replaceChildren();
      stopWorld = await lab(gameBox, null, { sandbox: {
        game, words,
        insomniaIcon: blob(`assets/${ns}/textures/mob_effect/insomnia.png`), coffeeIcon: blob(`assets/${ns}/textures/item/coffee_cup.png`),
        log: (lvl, msg) => line('Server thread', lvl, msg),
        onAchieve: id => achieve(id),
      } });
      // 16.12.2026: the big sandbox of the site, our own engine in the spirit of Minecraft, with the mod's blocks and mobs
      gameBox.prepend(el('p', el('a.btn', { href: '#/world' }, S('Открыть Космический мир', 'Open the Cosmic World', 'Kozmik Dünya\'yı aç')), ' ',
        el('span.small.muted', S('— большая песочница сайта в духе Майнкрафта: копать, строить, крафтить, мобы мода, пушка на Луну.', '— the site\'s big Minecraft-style sandbox: dig, build, craft, the mod\'s mobs, the cannon to the Moon.', '— sitenin büyük kum havuzu.'))));
      gameBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      if (!['zip', 'fmj'].includes(e.message)) { line('main', 'ERROR', String(e && e.message || e)); }
      status.textContent = S('Не получилось: ', 'It failed: ', 'Olmadı: ') + (e.message || e);
    } finally {
      busy = false; playBtn.disabled = checkBtn.disabled = false;
    }
  }
  return () => { if (stopWorld) stopWorld(); };
}

async function fetchJar(url, progress) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || 0;
  if (!r.body || !r.body.getReader) { const b = new Uint8Array(await r.arrayBuffer()); progress(b.length, b.length); return b; }
  const reader = r.body.getReader(), parts = [];
  let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; progress(got, total); }
  const out = new Uint8Array(got);
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
