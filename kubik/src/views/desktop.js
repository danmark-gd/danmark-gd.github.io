// "ПК-сборка 26.4": build a pack for the newest version (Fabric + mods + resource packs + data packs
// + shaders) and open it on a PC in Prism Launcher or Modrinth App, which install the game the official way.
import * as store from '../core/store.js';
import * as M from '../core/modrinth.js';
import { buildMrpack } from '../core/mrpack.js';
import { loaderVersions, latestStableLoader } from '../core/fabric.js';
import { CURRENT } from '../core/packformat.js';
import { detectContent, checkCompatibility, KINDS } from '../core/detect.js';
import { esc, on, toast, ask, badge, dropzone } from '../ui/dom.js';
import { fetchBytes, formatBytes, downloadBlob, safeFileName } from '../core/util.js';
import { writeZip } from '../core/zip.js';
import { AUTHOR, AUTHOR_PROJECTS } from '../brand/credits.js';

const FOLDER = { mod: 'mods', resourcepack: 'resourcepacks', datapack: 'datapacks', shader: 'shaderpacks' };
const FILE_FOLDER = { 'modern-mod': 'mods', resourcepack: 'resourcepacks', datapack: 'datapacks', shaderpack: 'shaderpacks' };

export function defaultPack() {
  return { name: `Сборка ${CURRENT.drop}`, version: '1.0.0', loaderVersion: null, entries: [] };
}

export async function getPack() {
  return { ...defaultPack(), ...(await store.kvGet('desktopPack', {})) };
}

function entryFrom(version, projectType, title) {
  const file = M.primaryFile(version);
  return {
    projectId: version.project_id,
    title: title ?? version.name,
    versionNumber: version.version_number,
    projectType,
    path: `${FOLDER[projectType] ?? 'mods'}/${file.filename}`,
    url: file.url,
    sha1: file.hashes.sha1,
    sha512: file.hashes.sha512,
    size: file.size,
  };
}

/** Adds a Modrinth project (and its required dependencies) to the PC pack. Returns a message. */
export async function addModrinthToDesktop(hit) {
  const res = await M.resolveForDesktop(hit.project_id, hit.project_type, CURRENT.version);
  if (!res) throw new Error(`У «${hit.title}» нет версии для ${CURRENT.version}${hit.project_type === 'mod' ? ' на Fabric' : ''}`);
  const pack = await getPack();
  const have = new Set(pack.entries.map((e) => e.projectId));
  const added = [];
  const main = entryFrom(res.version, hit.project_type, hit.title);
  if (!have.has(main.projectId)) { pack.entries.push(main); added.push(hit.title); }
  for (const dep of res.deps) {
    if (have.has(dep.project_id) || pack.entries.some((e) => e.projectId === dep.project_id)) continue;
    pack.entries.push({ ...entryFrom(dep, 'mod'), dependency: true });
    added.push(`${dep.name} (зависимость)`);
  }
  await store.kvSet('desktopPack', pack);
  return added.length ? `В ПК-сборку: ${added.join(', ')}` : 'Уже есть в ПК-сборке';
}

export default async function desktop(root, ctx) {
  const pack = await getPack();
  const files = await store.listFiles(store.DESKTOP);
  const total = pack.entries.reduce((s, e) => s + e.size, 0) + files.reduce((s, f) => s + f.size, 0);

  root.innerHTML = `
    <h1 class="page-title">ПК-сборка ${esc(CURRENT.version)} «${esc(CURRENT.drop)}»</h1>
    <p class="lead">Новейшая версия Java Edition. В браузере она пока не запускается, поэтому Kubik собирает для неё
      сборку — Fabric, моды, ресурс-паки, дата-паки и шейдеры — и отдаёт файлом <b>.mrpack</b>. Его открывают
      Prism Launcher и Modrinth App на ПК: они скачают игру официальным способом и всё установят.</p>

    <form class="card grid-2" id="settings">
      <label>Название сборки <input name="name" value="${esc(pack.name)}" maxlength="60"></label>
      <label>Версия сборки <input name="version" value="${esc(pack.version)}" maxlength="20"></label>
      <label>Fabric Loader <select name="loader" id="loader"><option value="">Последняя стабильная</option></select>
        <span class="hint">Cosmic Cannon требует Fabric Loader 0.19.3 или новее.</span></label>
      <label>Версия игры <input value="${esc(CURRENT.version)} (${esc(CURRENT.drop)})" disabled></label>
    </form>

    <div class="section-head"><h2>Из каталога Modrinth</h2><a href="#catalog">Найти моды и паки</a></div>
    ${pack.entries.length ? `<div class="list">${pack.entries.map((e, i) => `<div class="item" data-i="${i}">
      <div class="thumb">${badge(e.dependency ? '' : 'ok', e.projectType === 'mod' ? 'мод' : e.projectType)}</div>
      <div><div class="name">${esc(e.title)}</div><div class="meta">${esc(e.versionNumber)} · ${esc(e.path)} · ${esc(formatBytes(e.size))}${e.dependency ? ' · нужен другим модам' : ''}</div></div>
      <div class="actions"><button class="btn small ghost" data-act="rm-entry" type="button">Убрать</button></div></div>`).join('')}</div>`
      : '<div class="empty">Пока пусто. Откройте <a href="#catalog">Каталог</a>, выберите «ПК-сборка» и нажмите «В ПК-сборку».</div>'}

    <div class="section-head"><h2>Ваши файлы</h2><span class="muted small">Моды с CurseForge, паки из Студии, свои архивы</span></div>
    <div class="drop" id="drop" tabindex="0" role="button"><b>Перетащите сюда .jar моды, ресурс-паки, дата-паки, шейдеры</b>
      <span class="muted small">Например, файл Cosmic Cannon, скачанный с CurseForge</span></div>
    <div class="list" style="margin-top:10px">${files.map((f) => {
      const compat = checkCompatibility(f.detection ?? { kind: f.kind, notes: [], mcVersions: [] }, { target: 'desktop', versionId: CURRENT.version });
      return `<div class="item" data-id="${esc(f.id)}"><div class="thumb">${badge(compat.level, KINDS[f.kind]?.label ?? f.kind)}</div>
        <div><div class="name">${esc(f.detection?.title ?? f.name)}</div><div class="meta">${esc(f.name)} · ${esc(formatBytes(f.size))} · ${esc(compat.message)}</div></div>
        <div class="actions"><button class="btn small ghost" data-act="rm-file" type="button">Убрать</button></div></div>`;
    }).join('')}</div>

    <div class="section-head"><h2>Моды ${esc(AUTHOR.name)}</h2></div>
    <div class="card stack">
      <p style="margin:0">Cosmic Cannon выходит на CurseForge. Скачайте файл для ${esc(CURRENT.version)} на странице мода и перетащите его в поле выше — он войдёт в сборку.
        Ему нужен Fabric API: найдите «Fabric API» в <a href="#catalog">Каталоге</a> и добавьте.</p>
      <div class="row">${AUTHOR_PROJECTS.map((p) => `<a class="btn small" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>`).join('')}</div>
    </div>

    <div class="section-head"><h2>Готово? Скачайте сборку</h2><span class="muted small">${esc(formatBytes(total))}</span></div>
    <div class="card stack">
      <div class="row">
        <button class="btn primary" id="mrpack" type="button">Скачать .mrpack</button>
        <button class="btn" id="zip" type="button">Скачать всё одним .zip</button>
      </div>
      <ol class="steps">
        <li><span>Установите <a href="https://prismlauncher.org" target="_blank" rel="noopener">Prism Launcher</a> или <a href="https://modrinth.com/app" target="_blank" rel="noopener">Modrinth App</a> и войдите в аккаунт Microsoft с купленной игрой.</span></li>
        <li><span>Prism: «Добавить сборку» → «Импорт» → выберите .mrpack. Modrinth App: «+» → «Import from file».</span></li>
        <li><span>Дата-паки лежат в папке <code>datapacks</code> сборки: скопируйте нужные в <code>saves/&lt;мир&gt;/datapacks</code> или выберите их при создании мира.</span></li>
      </ol>
      <p class="muted small" style="margin:0">Ваши собственные файлы попадают внутрь .mrpack. Делитесь такой сборкой, только если у вас есть разрешение авторов этих модов.</p>
    </div>`;

  const sel = root.querySelector('#loader');
  loaderVersions().then((list) => {
    sel.insertAdjacentHTML('beforeend', list.filter((v) => v.stable).slice(0, 25)
      .map((v) => `<option value="${esc(v.version)}" ${v.version === pack.loaderVersion ? 'selected' : ''}>${esc(v.version)}</option>`).join(''));
  }).catch(() => {});

  root.querySelector('#settings').addEventListener('change', async (e) => {
    const f = new FormData(e.currentTarget);
    Object.assign(pack, { name: String(f.get('name')), version: String(f.get('version')), loaderVersion: String(f.get('loader')) || null });
    await store.kvSet('desktopPack', pack);
  });

  dropzone(root.querySelector('#drop'), async (list) => {
    for (const file of list) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const det = detectContent(file.name, bytes);
      const compat = checkCompatibility(det, { target: 'desktop', versionId: CURRENT.version });
      if (compat.level === 'no' || !FILE_FOLDER[det.kind]) {
        toast(`«${file.name}»: ${compat.message}`, { error: true });
        continue;
      }
      await store.addFile({ instanceId: store.DESKTOP, name: file.name, bytes, detection: det, folder: FILE_FOLDER[det.kind] });
    }
    ctx.refresh();
  });

  on(root, 'click', '[data-act]', async (e, el) => {
    if (el.dataset.act === 'rm-entry') {
      pack.entries.splice(Number(el.closest('[data-i]').dataset.i), 1);
      await store.kvSet('desktopPack', pack);
    } else if (el.dataset.act === 'rm-file') {
      if (!(await ask('Убрать файл из ПК-сборки?', { ok: 'Убрать', danger: true }))) return;
      await store.deleteFile(el.closest('[data-id]').dataset.id);
    }
    ctx.refresh();
  });

  root.querySelector('#mrpack').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const overrides = {};
      for (const f of files) overrides[`${f.folder ?? FILE_FOLDER[f.kind] ?? 'mods'}/${f.name}`] = await store.fileBytes(f);
      const loader = pack.loaderVersion || (await latestStableLoader());
      const bytes = buildMrpack({
        name: pack.name,
        versionId: pack.version,
        summary: `Сборка для ${CURRENT.version} «${CURRENT.drop}», собрана в Kubik`,
        minecraft: CURRENT.version,
        loader: pack.entries.some((x) => x.projectType === 'mod') || files.some((f) => f.kind === 'modern-mod') ? { id: 'fabric-loader', version: loader } : null,
        files: pack.entries,
        overrides,
      });
      downloadBlob(bytes, `${safeFileName(pack.name)}.mrpack`, 'application/x-modrinth-modpack+zip');
    } catch (err) {
      toast(err.message, { error: true });
    }
    btn.disabled = false;
  });

  root.querySelector('#zip').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const out = {
        'README.txt': `${pack.name}\nMinecraft ${CURRENT.version} «${CURRENT.drop}» + Fabric Loader\n\nmods/ → папка mods игры\nresourcepacks/ → папка resourcepacks\nshaderpacks/ → папка shaderpacks (нужен Iris)\ndatapacks/ → saves/<мир>/datapacks\n`,
      };
      for (const [i, entry] of pack.entries.entries()) {
        btn.textContent = `Скачиваю ${i + 1} из ${pack.entries.length}…`;
        out[entry.path] = await fetchBytes(entry.url);
      }
      for (const f of files) out[`${f.folder ?? FILE_FOLDER[f.kind] ?? 'mods'}/${f.name}`] = await store.fileBytes(f);
      downloadBlob(writeZip(out), `${safeFileName(pack.name)}.zip`, 'application/zip');
    } catch (err) {
      toast(err.message, { error: true });
    }
    btn.textContent = 'Скачать всё одним .zip';
    btn.disabled = false;
  });
}
