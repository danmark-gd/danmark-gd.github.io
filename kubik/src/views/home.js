// "Играть": choose an instance and start the game; manage instances; newest version; the author's mods.
import config from '../../config.js';
import * as store from '../core/store.js';
import { esc, on, toast, ask, badge } from '../ui/dom.js';
import { versionStatus } from '../core/versions.js';
import { KINDS } from '../core/detect.js';
import { AUTHOR, AUTHOR_PROJECTS, OFFICIAL } from '../brand/credits.js';
import { isConfigured } from '../core/auth.js';
import { CURRENT } from '../core/packformat.js';
import { startGame } from '../ui/start.js';

function versionOptions(browser, selected) {
  const groups = [
    ['Проверено в браузере', browser.filter((v) => v.status === 'verified')],
    ['Release 1.0–1.5.2 (экспериментально)', browser.filter((v) => v.status !== 'verified' && v.era === 'Release')],
    ['Beta (экспериментально)', browser.filter((v) => v.era === 'Beta')],
    ['Alpha (экспериментально)', browser.filter((v) => v.era === 'Alpha')],
  ];
  return groups.filter(([, list]) => list.length).map(([label, list]) => `<optgroup label="${esc(label)}">
    ${list.map((v) => `<option value="${esc(v.id)}" ${v.id === selected ? 'selected' : ''}>${esc(v.id)}</option>`).join('')}
  </optgroup>`).join('');
}

function summary(files) {
  const counts = {};
  for (const f of files) counts[f.kind] = (counts[f.kind] ?? 0) + 1;
  const parts = Object.entries(counts).map(([k, n]) => `${KINDS[k]?.label ?? k}: ${n}`);
  return parts.length ? parts.join(' · ') : 'Без модов';
}

function formatDate(iso) {
  try {
    const d = new Date(iso);
    return `${d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })} ${d.getFullYear()} года`;
  } catch {
    return iso;
  }
}

export default async function home(root, ctx) {
  const instances = await store.listInstances();
  const current = await store.selectedInstance();
  const account = await store.getAccount();
  const owner = store.ownershipValid(account, config.ownershipValidDays);
  const filesByInstance = Object.fromEntries(await Promise.all(instances.map(async (i) => [i.id, await store.listFiles(i.id)])));
  const newest = ctx.classified.newest;
  const browser = ctx.classified.browser;

  const status = owner
    ? `<span class="status"><span class="dot ok"></span>Вы вошли как ${esc(account.name)} — полная игра</span>`
    : `<span class="status"><span class="dot"></span>${config.allowDemo ? 'Без входа — гость: официальный демо-режим' : 'Нужен вход'}
       ${isConfigured() ? '<a href="#account">Войти через Microsoft</a>' : '· вход через Microsoft на этом сайте ещё не настроен'}</span>`;

  root.innerHTML = `
  <section class="hero band">
    <div class="hero-in">
      <img class="hero-art pixel" src="icons/startup.png" width="256" height="256"
        alt="Экран загрузки Kubik: пиксельный кубик, слева DanMarkGD 2050, справа KUBIK LAUNCHER">
      <div>
        <h1>Настоящий Minecraft в&nbsp;браузере</h1>
        <p>Официальный клиент скачивается с серверов Mojang прямо в ваш браузер и запускается в Java на WebAssembly.
          Kubik не хранит и не раздаёт файлы игры — только помогает их запустить.</p>
        ${ctx.manifestError ? `<p class="notice small">${esc(ctx.manifestError)}</p>` : ''}
        <div class="pickers">
          <label>Сборка
            <select id="pick">${instances.map((i) => `<option value="${esc(i.id)}" ${i.id === current?.id ? 'selected' : ''}>${esc(i.name)} — ${esc(i.versionId)}</option>`).join('')}</select>
          </label>
          <button class="btn big primary" id="play" type="button">Играть</button>
        </div>
        <p class="row" style="margin-top:14px">${status}</p>
        <p class="muted small" style="margin:8px 0 0">На телефоне и планшете — сенсорное управление: джойстик, кнопки, хотбар и строка ввода для чата.</p>
      </div>
    </div>
  </section>

  <div class="section-head"><h2>Сборки</h2><span class="muted small">Каждая сборка — своя версия, свои моды и миры</span></div>
  <div class="grid-2" style="align-items:start">
    ${instances.map((i) => `
      <article class="card stack">
        <div class="row" style="justify-content:space-between">
          <h3 style="margin:0">${esc(i.name)}</h3>
          ${versionStatus(i.versionId) === 'verified' ? badge('ok', `${i.versionId} · проверено`) : badge('warn', `${i.versionId} · эксперимент`)}
        </div>
        <p class="muted small" style="margin:0">${esc(summary(filesByInstance[i.id]))}</p>
        <div class="row">
          <button class="btn primary small" data-act="play" data-id="${esc(i.id)}" type="button">Играть</button>
          <button class="btn small" data-act="content" data-id="${esc(i.id)}" type="button">Моды и паки</button>
          <button class="btn small ghost" data-act="rename" data-id="${esc(i.id)}" type="button">Переименовать</button>
          <button class="btn small ghost" data-act="delete" data-id="${esc(i.id)}" type="button">Удалить</button>
        </div>
      </article>`).join('')}
    <form class="card stack" id="new">
      <h3 style="margin:0">Новая сборка</h3>
      <label>Название <input name="name" maxlength="40" placeholder="Например: Бета с модами"></label>
      <label>Версия игры <select name="version">${versionOptions(browser, '1.2.5')}</select>
        <span class="hint">В браузере работают Alpha, Beta и 1.0–1.5.2. Полностью проверены 1.2.5 и 1.5.2.</span></label>
      <button class="btn" type="submit">Создать сборку</button>
    </form>
  </div>

  ${newest ? `
  <div class="section-head"><h2>Новейшая версия: ${esc(newest.id)}${newest.drop ? ` «${esc(newest.drop)}»` : ''}</h2></div>
  <div class="card grid-2" style="align-items:center">
    <div>
      <p class="lead">Вышла ${esc(formatDate(newest.releaseTime))}. Запустить её в браузере сегодня нельзя ни одним
        честным способом: ей нужны Java 25, LWJGL 3 и современный OpenGL, которых нет у браузерной Java.
        Порты, которые всё же показывают новые версии в браузере, перекомпилируют код игры — их и удаляет Mojang.</p>
      <p>Зато здесь можно собрать для ${esc(newest.id)} сборку с модами, ресурс- и дата-паками и открыть её на ПК в один клик.</p>
    </div>
    <div class="stack">
      <a class="btn primary" href="#desktop">ПК-сборка ${esc(CURRENT.version)}</a>
      <a class="btn" href="#studio">Студия: ресурс- и дата-паки</a>
      <a class="btn ghost" href="${esc(OFFICIAL.site)}" target="_blank" rel="noopener">Официальный Minecraft</a>
    </div>
  </div>` : ''}

  <div class="section-head"><h2>Моды ${esc(AUTHOR.name)}</h2><a href="${esc(AUTHOR.curseforge)}" target="_blank" rel="noopener">Профиль на CurseForge</a></div>
  <div class="links">
    ${AUTHOR_PROJECTS.map((p) => `<a class="link-card" href="${esc(p.url)}" target="_blank" rel="noopener">
      <b>${esc(p.title)}</b><span>${esc(p.summary)}</span><span class="badge gold" style="justify-self:start">${esc(p.platform)}</span></a>`).join('')}
    <a class="link-card" href="${esc(OFFICIAL.site)}" target="_blank" rel="noopener">
      <b>Официальный сайт Minecraft</b><span>Купить игру, скачать официальный лаунчер, новости и правила Mojang.</span></a>
  </div>`;

  root.querySelector('#pick').addEventListener('change', (e) => store.kvSet('selectedInstance', e.target.value));
  const play = (id) => startGame(id, ctx);
  root.querySelector('#play').addEventListener('click', () => play(root.querySelector('#pick').value));
  root.querySelector('#new').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const versionId = String(f.get('version'));
    const inst = await store.createInstance({ name: String(f.get('name') || '').trim() || `Сборка ${versionId}`, versionId });
    await store.kvSet('selectedInstance', inst.id);
    toast(`Сборка «${inst.name}» создана`);
    ctx.refresh();
  });
  on(root, 'click', '[data-act]', async (e, el) => {
    const inst = instances.find((i) => i.id === el.dataset.id);
    if (!inst) return;
    if (el.dataset.act === 'play') {
      play(inst.id);
    } else if (el.dataset.act === 'content') {
      await store.kvSet('selectedInstance', inst.id);
      ctx.go('content');
    } else if (el.dataset.act === 'rename') {
      const card = el.closest('.card');
      const h3 = card.querySelector('h3');
      const input = document.createElement('input');
      input.value = inst.name;
      input.maxLength = 40;
      h3.replaceWith(input);
      input.focus();
      const save = async () => {
        inst.name = input.value.trim() || inst.name;
        await store.saveInstance(inst);
        ctx.refresh();
      };
      input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') save(); if (ev.key === 'Escape') ctx.refresh(); });
      input.addEventListener('blur', save);
    } else if (el.dataset.act === 'delete') {
      if (instances.length === 1) return toast('Нельзя удалить последнюю сборку', { error: true });
      const yes = await ask(`Удалить сборку «${inst.name}» и все добавленные в неё файлы? Миры внутри игры останутся в браузере, но будут недоступны из лаунчера.`, { ok: 'Удалить', danger: true });
      if (!yes) return;
      await store.deleteInstance(inst.id);
      toast('Сборка удалена');
      ctx.refresh();
    }
  });
}
