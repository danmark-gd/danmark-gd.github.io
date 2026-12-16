// "О проекте": how it works, what is legal and why, credits, links and licences.
import { AUTHOR, AUTHOR_PROJECTS, GAME_CREDITS, OFFICIAL, DISCLAIMER } from '../brand/credits.js';
import { esc } from '../ui/dom.js';

export default async function about(root) {
  root.innerHTML = `
    <h1 class="page-title">О проекте Kubik</h1>
    <p class="lead">Kubik — открытый браузерный лаунчер для Minecraft: Java Edition. Автор — <b>${esc(AUTHOR.name)}</b>.
      Код открыт по лицензии MIT: его можно читать, менять и публиковать свои версии.</p>

    <div class="section-head"><h2>Как он запускает настоящую игру</h2></div>
    <ol class="steps card">
      <li><span>Ваш браузер сам скачивает официальный <code>client.jar</code> с серверов Mojang и сверяет контрольную сумму.</span></li>
      <li><span><a href="https://cheerpj.com" target="_blank" rel="noopener">CheerpJ</a> — Java-машина на WebAssembly — запускает этот файл без изменений. LWJGL и gl4es переводят графику игры в WebGL.</span></li>
      <li><span>Моды, текстур-паки и миры хранятся в вашем браузере. Jar-моды вшиваются в вашу копию игры прямо у вас, как в MultiMC.</span></li>
    </ol>

    <div class="section-head"><h2>Почему это законно</h2></div>
    <div class="grid-2">
      <div class="card stack"><h3>Что Kubik делает</h3>
        <ul>
          <li>Не хранит, не раздаёт и не пересылает файлы игры: их скачивает браузер игрока с серверов Mojang.</li>
          <li>Полная игра — только после входа через Microsoft с купленной Java Edition. Гость без аккаунта играет в официальный демо-режим Minecraft (с версии 1.3), в старых версиях — короткое демо.</li>
          <li>Не использует логотипы и шрифты Minecraft. Вся графика лаунчера и встроенного мода нарисована его кодом.</li>
          <li>Моды и паки берёт у авторов: с Modrinth по их ссылкам, с CurseForge — через страницы авторов.</li>
          <li>Не продаётся и не показывает рекламу.</li>
        </ul></div>
      <div class="card stack"><h3>Чего Kubik не делает</h3>
        <ul>
          <li>Не декомпилирует и не перекомпилирует игру — так делают порты вроде Eaglercraft, которые Mojang удаляет по DMCA.</li>
          <li>Не обходит проверку покупки и не даёт играть «пиратски».</li>
          <li>Не называет себя Minecraft и не выдаёт себя за продукт Mojang.</li>
        </ul>
        <p class="muted small">Это не юридическая консультация. Подробно — в файле <code>docs/LEGAL.md</code> проекта.</p></div>
    </div>

    <div class="section-head"><h2>Спасибо создателям Minecraft</h2></div>
    <div class="card"><dl class="kv">
      ${GAME_CREDITS.map((c) => `<dt>${esc(c.name)}</dt><dd>${esc(c.role)}</dd>`).join('')}
    </dl><p class="muted small" style="margin:12px 0 0">Minecraft — товарный знак Mojang Studios / Microsoft. Kubik не связан с Mojang и Microsoft и не одобрен ими.</p></div>

    <div class="section-head"><h2>Ссылки</h2></div>
    <div class="links">
      <a class="link-card" href="${esc(AUTHOR.curseforge)}" target="_blank" rel="noopener"><b>${esc(AUTHOR.name)} на CurseForge</b><span>Все проекты автора</span></a>
      ${AUTHOR_PROJECTS.map((p) => `<a class="link-card" href="${esc(p.url)}" target="_blank" rel="noopener"><b>${esc(p.title)}</b><span>${esc(p.platform)}</span></a>`).join('')}
      <a class="link-card" href="${esc(OFFICIAL.site)}" target="_blank" rel="noopener"><b>Официальный Minecraft</b><span>minecraft.net</span></a>
      <a class="link-card" href="${esc(OFFICIAL.eula)}" target="_blank" rel="noopener"><b>Лицензия Minecraft (EULA)</b><span>Правила использования игры</span></a>
      <a class="link-card" href="${esc(OFFICIAL.guidelines)}" target="_blank" rel="noopener"><b>Правила использования бренда</b><span>Minecraft Usage Guidelines</span></a>
    </div>

    <div class="section-head"><h2>Открытые компоненты</h2></div>
    <div class="card"><dl class="kv">
      <dt>CheerpJ 5</dt><dd>Java для браузера от Leaning Technologies. Бесплатно для некоммерческих открытых проектов с подписью «Built with CheerpJ».</dd>
      <dt>LWJGL 2.9.3</dt><dd>BSD-3-Clause</dd>
      <dt>gl4es</dt><dd>MIT; WebAssembly-сборки LWJGL и gl4es — из репозитория leaningtech/cheerpj-wasm-libs</dd>
      <dt>Browsercraft</dt><dd>Apache-2.0 — пример запуска, на который опирается Kubik</dd>
      <dt>fflate</dt><dd>MIT — работа с zip/jar</dd>
      <dt>Press Start 2P</dt><dd>SIL Open Font License 1.1</dd>
    </dl></div>

    <p class="notice small" style="margin-top:24px">${esc(DISCLAIMER)}</p>`;
}
