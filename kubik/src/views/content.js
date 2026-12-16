// "Моды и паки": everything added to one instance — jar mods, mods, texture packs, worlds, configs —
// plus the built-in decorative mod, which is shown but cannot be removed or switched off.
import * as store from '../core/store.js';
import { esc, on, toast, ask, askText, badge, dropzone } from '../ui/dom.js';
import { detectContent, checkCompatibility, KINDS } from '../core/detect.js';
import { versionStatus } from '../core/versions.js';
import { CURRENT } from '../core/packformat.js';
import { formatBytes, downloadBlob, safeFileName } from '../core/util.js';
import { runTool, readFile, putFile, instanceHome } from '../core/cheerpj.js';
import { DECOR } from '../brand/decor.js';
import { startGame } from '../ui/start.js';

const LOCK = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z"/></svg>';
const GLOBE = '<svg width="22" height="22" viewBox="0 0 16 16" aria-hidden="true"><path fill="#5fe3a1" d="M3 2h10v2h2v8h-2v2H3v-2H1V4h2z"/><path fill="#3d8fe0" d="M4 4h3v2H5v3H3V5h1zm6 1h3v3h-2v2H9V7h1zm-4 5h3v3H6z"/></svg>';
const FOLDERS = ['config', 'mods', 'coremods', 'lib', 'texturepacks', 'resources', 'screenshots'];

function describe(f, versionId) {
  const d = f.detection ?? {};
  const compat = checkCompatibility(d.kind ? d : { kind: f.kind, notes: [], mcVersions: [] }, { target: 'browser', versionId });
  const bits = [KINDS[f.kind]?.label ?? f.kind];
  if (d.loader) bits.push(d.loader);
  if (d.version) bits.push(d.version);
  if (f.folder) bits.push(`→ .minecraft/${f.folder}/`);
  bits.push(formatBytes(f.size));
  if (f.source === 'modrinth') bits.push('из Modrinth');
  if (f.source === 'studio') bits.push('из Студии');
  return { meta: bits.join(' · '), compat };
}

function fileRow(f, versionId, { order = false, first = false, last = false, radio = null } = {}) {
  const { meta, compat } = describe(f, versionId);
  return `<div class="item ${f.enabled ? '' : 'off'}" data-id="${esc(f.id)}">
    <div class="thumb">${radio ?? `<input type="checkbox" data-act="toggle" ${f.enabled ? 'checked' : ''} aria-label="Включить ${esc(f.name)}">`}</div>
    <div><div class="name">${esc(f.detection?.title && f.detection.title !== f.name.replace(/\.(zip|jar)$/i, '') ? `${f.detection.title} — ${f.name}` : f.name)}</div>
      <div class="meta">${esc(meta)}</div>
      <div class="meta">${badge(compat.level, compat.message)}${(f.detection?.notes ?? []).map((n) => ` ${badge('', n)}`).join('')}</div></div>
    <div class="actions">
      ${order ? `<button class="btn small icon-btn" data-act="up" ${first ? 'disabled' : ''} aria-label="Выше" type="button">↑</button>
      <button class="btn small icon-btn" data-act="down" ${last ? 'disabled' : ''} aria-label="Ниже" type="button">↓</button>` : ''}
      <button class="btn small ghost" data-act="remove" type="button">Удалить</button>
    </div></div>`;
}

function section(title, hint, body) {
  return `<div class="section-head"><h2>${esc(title)}</h2><span class="muted small">${esc(hint)}</span></div>${body}`;
}

export default async function content(root, ctx) {
  const instances = await store.listInstances();
  const inst = await store.selectedInstance();
  const files = await store.listFiles(inst.id);
  const jar = store.orderedJarMods(inst, files);
  const mods = files.filter((f) => f.kind === 'mod' || f.kind === 'coremod');
  const packs = files.filter((f) => f.kind === 'texturepack');
  const other = files.filter((f) => !['jarmod', 'mod', 'coremod', 'texturepack'].includes(f.kind));
  const v = inst.versionId;

  root.innerHTML = `
    <h1 class="page-title">Моды и паки</h1>
    <div class="row" style="margin-bottom:16px">
      <label style="min-width:min(100%,320px)">Сборка
        <select id="inst">${instances.map((i) => `<option value="${esc(i.id)}" ${i.id === inst.id ? 'selected' : ''}>${esc(i.name)} — ${esc(i.versionId)}</option>`).join('')}</select></label>
      ${versionStatus(v) === 'verified' ? badge('ok', `${v} · проверено`) : badge('warn', `${v} · экспериментально`)}
      <button class="btn primary" id="start" type="button" style="margin-left:auto">Играть</button>
    </div>
    <div class="drop" id="drop" tabindex="0" role="button">
      <b>Перетащите сюда файлы или нажмите, чтобы выбрать</b>
      <span class="muted small">Jar-моды, моды ModLoader/Forge, coremods, текстур-паки, миры (.zip) и конфиги. Kubik сам поймёт, что это и куда положить.</span>
    </div>
    <p class="muted small" style="margin-top:8px">Добавляйте файлы, скачанные со страниц их авторов. Всё хранится только в этом браузере и никуда не загружается.
      Ресурс-паки, дата-паки и моды для новых версий можно отправить в <a href="#desktop">ПК-сборку ${esc(CURRENT.version)}</a>.</p>

    ${section('Встроенный мод', 'Всегда включён, удалить нельзя', `
      <div class="item card locked">
        <div class="thumb" style="color:var(--gold)">${LOCK}</div>
        <div><div class="name">${esc(DECOR.title)} ${esc(DECOR.version)}</div>
          <div class="meta">${esc(DECOR.description)}</div>
          <div class="meta">${badge('gold', 'Часть лаунчера')} ${badge('', 'Свой экран загрузки')} ${badge('', 'Надписи в меню')}</div></div>
        <div class="actions"><span class="badge gold">${LOCK} Встроен</span></div>
      </div>`)}

    ${section('Jar-моды', 'Вшиваются в игру по порядку: нижние перекрывают верхние', jar.length
      ? `<div class="list" id="jar">${jar.map((f, i) => fileRow(f, v, { order: true, first: i === 0, last: i === jar.length - 1 })).join('')}</div>`
      : '<div class="empty">Нет jar-модов. Например, ModLoader для 1.2.5 ставится именно так.</div>')}

    ${section('Моды', 'Папки mods и coremods', mods.length
      ? `<div class="list">${mods.map((f) => fileRow(f, v)).join('')}</div>`
      : '<div class="empty">Нет модов.</div>')}

    ${section('Текстур-паки', 'Активный пак включится при запуске', `<div class="list" id="packs">
      <label class="item"><div class="thumb"><input type="radio" name="pack" value="" ${inst.texturePack ? '' : 'checked'}></div>
        <div><div class="name">Стандартные текстуры</div><div class="meta">Как в игре</div></div><div></div></label>
      ${packs.map((f) => fileRow(f, v, { radio: `<input type="radio" name="pack" value="${esc(f.id)}" ${inst.texturePack === f.id ? 'checked' : ''} aria-label="Сделать активным">` })).join('')}
    </div>
    <p class="small" style="margin-top:8px"><a href="#studio">Сделать свой текстур-пак в Студии</a></p>`)}

    ${section('Миры', 'Хранятся в браузере', `
      <div class="row"><button class="btn" id="worlds-load" type="button">Показать миры</button>
      <span class="muted small">Чтобы добавить мир, перетащите его .zip в поле выше. Перед экспортом выйдите из мира в игре.</span></div>
      <div class="list" id="worlds" style="margin-top:10px"></div>`)}

    ${section('Другие файлы', 'Конфиги и всё остальное', other.length
      ? `<div class="list">${other.map((f) => fileRow(f, v)).join('')}</div>`
      : '<div class="empty">Нет файлов.</div>')}
  `;

  root.querySelector('#start').addEventListener('click', () => startGame(inst.id, ctx));
  root.querySelector('#inst').addEventListener('change', async (e) => {
    await store.kvSet('selectedInstance', e.target.value);
    ctx.refresh();
  });

  dropzone(root.querySelector('#drop'), async (list) => {
    let added = 0;
    for (const file of list) {
      try {
        added += await addOne(file, inst);
      } catch (err) {
        toast(`${file.name}: ${err.message}`, { error: true });
      }
    }
    if (added) {
      toast(`Добавлено: ${added}`);
      ctx.refresh();
    }
  });

  on(root, 'change', '[data-act="toggle"]', async (e, el) => {
    const rec = files.find((f) => f.id === el.closest('[data-id]').dataset.id);
    rec.enabled = el.checked;
    await store.updateFile(rec);
    el.closest('.item').classList.toggle('off', !rec.enabled);
  });
  on(root, 'change', 'input[name="pack"]', async (e, el) => {
    inst.texturePack = el.value || null;
    await store.saveInstance(inst);
    toast(el.value ? 'Текстур-пак включится при следующем запуске' : 'Будут стандартные текстуры');
  });
  on(root, 'click', '[data-act="remove"], [data-act="up"], [data-act="down"]', async (e, el) => {
    e.preventDefault();
    const id = el.closest('[data-id]').dataset.id;
    const rec = files.find((f) => f.id === id);
    if (el.dataset.act === 'remove') {
      if (!(await ask(`Удалить «${rec.name}» из сборки?`, { ok: 'Удалить', danger: true }))) return;
      await store.deleteFile(id);
      return ctx.refresh();
    }
    const order = jar.map((f) => f.id);
    const i = order.indexOf(id);
    const j = el.dataset.act === 'up' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    inst.jarModOrder = order;
    await store.saveInstance(inst);
    ctx.refresh();
  });

  const worldsEl = root.querySelector('#worlds');
  const home = instanceHome(inst.id);
  async function showWorlds() {
    worldsEl.innerHTML = '<div class="empty">Запускаю Java в браузере… (первый раз до 20 секунд)</div>';
    try {
      const list = await runTool('list-worlds', home);
      worldsEl.innerHTML = list.length ? list.map((w) => `<div class="item" data-world="${esc(w.name)}">
        <div class="thumb">${GLOBE}</div>
        <div><div class="name">${esc(w.name)}</div><div class="meta">${esc(formatBytes(w.size))} · ${esc(new Date(w.modified).toLocaleString('ru-RU'))}</div></div>
        <div class="actions"><button class="btn small" data-wact="export" type="button">Скачать .zip</button>
          <button class="btn small ghost" data-wact="delete" type="button">Удалить</button></div></div>`).join('')
        : '<div class="empty">Миров пока нет. Создайте мир в игре или перетащите .zip с миром.</div>';
    } catch (err) {
      worldsEl.innerHTML = `<div class="notice">${esc(err.message)}</div>`;
    }
  }
  root.querySelector('#worlds-load').addEventListener('click', showWorlds);
  on(worldsEl, 'click', '[data-wact]', async (e, el) => {
    const name = el.closest('[data-world]').dataset.world;
    try {
      if (el.dataset.wact === 'export') {
        el.disabled = true;
        const out = `/files/kubik/tmp/export-${Date.now()}.zip`;
        await runTool('export-dir', home, `saves/${name}`, out);
        const bytes = await readFile(out);
        if (!bytes) throw new Error('Архив мира не найден');
        downloadBlob(bytes, `${safeFileName(name)}.zip`, 'application/zip');
        el.disabled = false;
      } else {
        if (!(await ask(`Удалить мир «${name}» навсегда? Сначала можно скачать его копию.`, { ok: 'Удалить мир', danger: true }))) return;
        await runTool('delete-world', home, name);
        toast('Мир удалён');
        showWorlds();
      }
    } catch (err) {
      toast(err.message, { error: true });
      el.disabled = false;
    }
  });

  async function addOne(file, instance) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const det = detectContent(file.name, bytes);
    if (det.kind === 'world') {
      toast(`Импортирую мир «${det.title}»…`);
      const strPath = `/str/kubik-import-${Date.now()}.zip`;
      const { initJava } = await import('../core/cheerpj.js');
      await initJava();
      putFile(strPath, bytes);
      const res = await runTool('import-world', instanceHome(instance.id), strPath, det.title || 'Imported World');
      toast(`Мир «${res.name}» добавлен в сборку`);
      showWorlds();
      return 0;
    }
    const compat = checkCompatibility(det, { target: 'browser', versionId: instance.versionId });
    if (compat.level === 'no') {
      const forPc = checkCompatibility(det, { target: 'desktop', versionId: CURRENT.version }).level !== 'no';
      if (forPc && (await ask(`«${file.name}»: ${compat.message}`, { ok: `В ПК-сборку ${CURRENT.version}`, cancel: 'Не добавлять' }))) {
        await store.addFile({ instanceId: store.DESKTOP, name: file.name, bytes, detection: det });
        toast(`«${file.name}» добавлен в ПК-сборку`);
        return 0;
      }
      if (!forPc) toast(`«${file.name}»: ${compat.message}`, { error: true });
      return 0;
    }
    let folder;
    if (det.kind === 'file') {
      folder = await askText(`Куда положить «${file.name}» внутри .minecraft?`, { value: 'config', options: FOLDERS });
      if (!folder) return 0;
      folder = folder.replace(/^[/\\]+|[/\\]+$/g, '').replace(/\.\.+/g, '');
      if (!folder) return 0;
    }
    const rec = await store.addFile({ instanceId: instance.id, name: file.name, bytes, detection: det, folder });
    if (det.kind === 'texturepack' && !instance.texturePack) {
      instance.texturePack = rec.id;
      await store.saveInstance(instance);
    }
    return 1;
  }
}
