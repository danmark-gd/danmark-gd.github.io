// "Аккаунт": Microsoft sign-in to confirm the purchase of Minecraft: Java Edition.
import config from '../../config.js';
import * as store from '../core/store.js';
import { signIn, resumeRedirectSignIn, isConfigured, redirectUri } from '../core/auth.js';
import { esc, toast } from '../ui/dom.js';

export default async function account(root, ctx) {
  const acc = await store.getAccount();
  const valid = store.ownershipValid(acc, config.ownershipValidDays);
  const configured = isConfigured();

  root.innerHTML = `
    <h1 class="page-title">Аккаунт</h1>
    <div class="grid-2" style="align-items:start">
      <section class="card stack">
        ${valid ? `
          <h2>Вы вошли</h2>
          <dl class="kv">
            <dt>Ник</dt><dd>${esc(acc.name)}</dd>
            <dt>UUID</dt><dd><code>${esc(acc.uuid)}</code></dd>
            <dt>Покупка</dt><dd>Minecraft: Java Edition подтверждена</dd>
            <dt>Проверено</dt><dd>${esc(new Date(acc.verifiedAt).toLocaleString('ru-RU'))}</dd>
          </dl>
          <p class="muted small">Через ${config.ownershipValidDays} дней после проверки лаунчер попросит войти снова.</p>
          <div class="row"><button class="btn" id="out" type="button">Выйти</button>
            ${configured ? '<button class="btn ghost" id="in" type="button">Проверить снова</button>' : ''}</div>`
        : `
          <h2>Вход через Microsoft</h2>
          <p>Войдите в аккаунт Microsoft, на котором куплена Minecraft: Java Edition, — и играйте без ограничения по времени.
            ${config.allowDemo ? 'Без входа можно играть как гость: официальный демо-режим Minecraft (5 игровых дней на демо-мир).' : ''}</p>
          ${configured
            ? '<div class="row"><button class="btn primary" id="in" type="button">Войти через Microsoft</button><button class="btn ghost" id="cancel" type="button" hidden>Отмена</button></div>'
            : `<div class="notice"><b>Вход на этом сайте ещё не настроен.</b> Владельцу сайта нужно зарегистрировать приложение Microsoft
                и получить разрешение Mojang — инструкция в <code>docs/DEPLOY.md</code>. Адрес возврата для регистрации:
                <code>${esc(redirectUri())}</code></div>`}
          <p id="step" class="muted small" aria-live="polite"></p>`}
      </section>
      <section class="card stack">
        <h2>Что происходит при входе</h2>
        <ol class="steps">
          <li><span>Вы входите на сайте Microsoft — пароль Kubik не видит.</span></li>
          <li><span>Kubik спрашивает у Xbox и Minecraft только ваш ник, UUID и есть ли у вас Java Edition.</span></li>
          <li><span>Ключи доступа сразу забываются. В браузере остаются ник, UUID и дата проверки.</span></li>
        </ol>
        <p class="muted small" style="margin:0">Нет игры? Её можно купить на <a href="https://www.minecraft.net/" target="_blank" rel="noopener">minecraft.net</a>.
          Kubik — неофициальный лаунчер и не связан с Mojang или Microsoft.</p>
      </section>
    </div>`;

  const step = root.querySelector('#step');
  const say = (t) => { if (step) step.textContent = t; };
  let controller = null;

  async function finish(promise) {
    try {
      const result = await promise;
      if (!result) return;
      await store.setAccount(result);
      toast(`Готово: ${result.name}, игра подтверждена`);
      ctx.refresh();
    } catch (err) {
      say('');
      toast(err.message, { error: true, ms: 9000 });
    }
  }

  root.querySelector('#out')?.addEventListener('click', async () => {
    await store.clearAccount();
    toast('Вы вышли');
    ctx.refresh();
  });
  root.querySelector('#in')?.addEventListener('click', async () => {
    controller = new AbortController();
    root.querySelector('#cancel')?.removeAttribute('hidden');
    await finish(signIn(say, controller.signal));
    root.querySelector('#cancel')?.setAttribute('hidden', '');
  });
  root.querySelector('#cancel')?.addEventListener('click', () => controller?.abort());

  if (configured && sessionStorage.getItem('kubik-auth-result')) {
    say('Завершаю вход…');
    finish(resumeRedirectSignIn(say));
  }
}
