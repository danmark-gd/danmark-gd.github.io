// "Каталог": search Modrinth and install files into a browser instance or into the PC pack.
import * as store from '../core/store.js';
import * as M from '../core/modrinth.js';
import { esc, on, toast } from '../ui/dom.js';
import { detectContent, checkCompatibility } from '../core/detect.js';
import { CURRENT } from '../core/packformat.js';
import { fetchBytes, downloadBlob } from '../core/util.js';
import { addModrinthToDesktop } from './desktop.js';

const SORTS = [
  ['relevance', 'По совпадению'],
  ['downloads', 'По скачиваниям'],
  ['updated', 'Недавно обновлённые'],
  ['newest', 'Новые'],
];

function compact(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace('.', ',')} млн`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} тыс.`;
  return String(n);
}

export default async function catalog(root) {
  const instances = await store.listInstances();
  const current = await store.selectedInstance();
  const saved = await store.kvGet('catalogState', {});
  const state = { q: '', type: 'mod', target: 'desktop', sort: 'relevance', offset: 0, ...saved, hits: [] };

  root.innerHTML = `
    <h1 class="page-title">Каталог Modrinth</h1>
    <p class="lead muted">Моды, ресурс-паки, дата-паки, шейдеры и сборки с <a href="https://modrinth.com" target="_blank" rel="noopener">modrinth.com</a>.
      Файлы скачиваются прямо с Modrinth, у каждого проекта своя лицензия — она указана на его странице.</p>
    <form id="search" class="card stack">
      <div class="grid-2">
        <label>Что ищем <input name="q" value="${esc(state.q)}" placeholder="Например: minimap, shaders, ice"></label>
        <label>Тип <select name="type">${M.PROJECT_TYPES.map((t) => `<option value="${t.id}" ${t.id === state.type ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select></label>
        <label>Куда <select name="target">
          <option value="desktop" ${state.target === 'desktop' ? 'selected' : ''}>ПК-сборка ${esc(CURRENT.version)} «${esc(CURRENT.drop)}»</option>
          ${instances.map((i) => `<option value="i:${esc(i.id)}" ${state.target === `i:${i.id}` ? 'selected' : ''}>Браузер: ${esc(i.name)} (${esc(i.versionId)})</option>`).join('')}
        </select></label>
        <label>Сортировка <select name="sort">${SORTS.map(([id, l]) => `<option value="${id}" ${id === state.sort ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <div class="row"><button class="btn primary" type="submit">Найти</button><span class="muted small" id="total"></span></div>
    </form>
    <div class="list" id="results" style="margin-top:16px"></div>
    <div class="row" style="justify-content:center;margin-top:14px"><button class="btn" id="more" type="button" hidden>Показать ещё</button></div>`;

  const form = root.querySelector('#search');
  const results = root.querySelector('#results');
  const more = root.querySelector('#more');

  function targetInfo(target = state.target) {
    if (target === 'desktop') return { kind: 'desktop', versionId: CURRENT.version };
    const inst = instances.find((i) => `i:${i.id}` === target) ?? current;
    return { kind: 'browser', versionId: inst.versionId, instance: inst };
  }

  function row(hit) {
    const t = targetInfo();
    const action = hit.project_type === 'modpack'
      ? (t.kind === 'desktop' ? '<button class="btn small" data-act="mrpack" type="button">Скачать .mrpack</button>' : '')
      : `<button class="btn small primary" data-act="add" type="button">${t.kind === 'desktop' ? 'В ПК-сборку' : 'Установить'}</button>`;
    return `<div class="item" data-id="${esc(hit.project_id)}" data-target="${esc(state.target)}">
      <div class="thumb">${hit.icon_url ? `<img src="${esc(hit.icon_url)}" alt="" loading="lazy">` : ''}</div>
      <div><div class="name">${esc(hit.title)} <span class="muted small">от ${esc(hit.author)}</span></div>
        <div class="meta">${esc(hit.description)}</div>
        <div class="meta">${esc(compact(hit.downloads))} скачиваний · ${esc((hit.categories ?? []).slice(0, 4).join(', '))}${hit.license ? ` · лицензия ${esc(hit.license)}` : ''}</div></div>
      <div class="actions">${action}<a class="btn small ghost" href="${esc(M.projectUrl(hit))}" target="_blank" rel="noopener">Страница</a></div>
    </div>`;
  }

  let seq = 0;
  async function run(append = false) {
    const t = targetInfo();
    const ticket = ++seq;
    if (!append) {
      state.offset = 0;
      state.hits = [];
      results.innerHTML = '<div class="empty">Ищу…</div>';
    }
    try {
      const res = await M.search({
        query: state.q,
        projectType: state.type,
        versionId: t.versionId,
        loaders: M.loadersFor(state.type, t.kind),
        index: state.sort,
        offset: state.offset,
      });
      if (ticket !== seq) return; // a newer search started meanwhile
      state.hits.push(...res.hits);
      state.offset += res.hits.length;
      root.querySelector('#total').textContent = `Найдено: ${res.total_hits}`;
      results.innerHTML = state.hits.length ? state.hits.map(row).join('')
        : `<div class="empty">Ничего не нашлось для версии ${esc(t.versionId)}. Для старых версий выбирайте «Моды» — там есть моды ModLoader и раннего Forge.</div>`;
      more.hidden = state.offset >= res.total_hits;
    } catch (err) {
      if (ticket === seq) results.innerHTML = `<div class="notice">${esc(err.message)}</div>`;
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form);
    Object.assign(state, { q: String(f.get('q')), type: String(f.get('type')), target: String(f.get('target')), sort: String(f.get('sort')) });
    store.kvSet('catalogState', { q: state.q, type: state.type, target: state.target, sort: state.sort });
    run();
  });
  more.addEventListener('click', () => run(true));

  on(results, 'click', '[data-act]', async (e, el) => {
    const item = el.closest('[data-id]');
    const hit = state.hits.find((h) => h.project_id === item.dataset.id);
    const t = targetInfo(item.dataset.target);
    el.disabled = true;
    const label = el.textContent;
    el.textContent = 'Скачиваю…';
    try {
      if (el.dataset.act === 'mrpack') {
        const res = await M.resolveForDesktop(hit.project_id, 'modpack', CURRENT.version);
        const file = M.primaryFile(res?.version);
        if (!file) throw new Error(`Нет версии для ${CURRENT.version}`);
        downloadBlob(await fetchBytes(file.url), file.filename);
        toast('Откройте файл в Prism Launcher или Modrinth App');
      } else if (t.kind === 'desktop') {
        const added = await addModrinthToDesktop(hit);
        toast(added);
      } else {
        const versions = await M.projectVersions(hit.project_id, {
          gameVersions: [t.versionId],
          loaders: hit.project_type === 'mod' ? M.loadersFor('mod', 'browser') : undefined,
        });
        const file = M.primaryFile(versions[0]);
        if (!file) throw new Error(`У «${hit.title}» нет файла для ${t.versionId}`);
        const bytes = await fetchBytes(file.url);
        const det = detectContent(file.filename, bytes);
        const compat = checkCompatibility(det, { target: 'browser', versionId: t.versionId });
        if (compat.level === 'no') throw new Error(compat.message);
        await store.addFile({ instanceId: t.instance.id, name: file.filename, bytes, detection: det, source: 'modrinth', sourceUrl: M.projectUrl(hit) });
        toast(`«${hit.title}» добавлен в «${t.instance.name}»${compat.level === 'warn' ? `. ${compat.message}` : ''}`);
      }
      el.textContent = 'Готово';
    } catch (err) {
      toast(err.message, { error: true });
      el.textContent = label;
      el.disabled = false;
    }
  });

  run();
}
