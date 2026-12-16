// "Играть" everywhere in the launcher: the Microsoft sign-in comes first; without it a guest plays
// Mojang's own demo mode (where the site allows guests).
import config from '../../config.js';
import * as store from '../core/store.js';
import { isConfigured } from '../core/auth.js';
import { hasDemoMode, GUEST_VERSION } from '../core/versions.js';

/**
 * Asks how to start when nobody has signed in: with Microsoft (the full game) or as a guest
 * (Mojang's own demo mode). Resolves to 'signin', 'guest' or null.
 */
export function beforePlay() {
  const configured = isConfigured();
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'card gate';
    d.innerHTML = `<h2>Как играть?</h2>
      <p><b>С аккаунтом Microsoft</b> — полная игра: Kubik проверит, что на аккаунте куплена
        Minecraft: Java Edition. Пароль вводится только на сайте Microsoft.</p>
      ${config.allowDemo ? `<p><b>Как гость</b> — без аккаунта: официальный демо-режим Minecraft. Демо-мир на 5 игровых дней
        (около 100 минут), потом его можно начать заново.</p>` : ''}
      ${configured ? '' : `<p class="notice small">Вход через Microsoft на этом сайте ещё не включён: его один раз настраивает владелец сайта.${config.allowDemo ? ' Пока можно играть как гость.' : ''}</p>`}
      <div class="row">
        ${configured ? '<button class="btn primary" value="signin" type="button">Войти через Microsoft</button>' : ''}
        ${config.allowDemo ? `<button class="btn ${configured ? '' : 'primary'}" value="guest" type="button">Играть как гость</button>` : ''}
        <button class="btn ghost" value="" type="button">Отмена</button>
      </div>`;
    const done = (v) => { d.close(); d.remove(); resolve(v || null); };
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) done(b.value); });
    d.addEventListener('cancel', (e) => { e.preventDefault(); done(null); });
    document.body.append(d);
    d.showModal();
  });
}

/**
 * Starts an instance: straight away for a verified owner; otherwise after the question above.
 * Guests play in the demo mode, so a version without it is swapped for a guest instance.
 */
export async function startGame(id, ctx) {
  await store.kvSet('selectedInstance', id);
  const account = await store.getAccount();
  if (store.ownershipValid(account, config.ownershipValidDays)) {
    location.href = `play.html?i=${encodeURIComponent(id)}`;
    return;
  }
  const choice = await beforePlay();
  if (choice === 'signin') {
    ctx.go('account');
  } else if (choice === 'guest') {
    const guest = await store.guestInstance(id, { hasDemoMode, version: GUEST_VERSION });
    location.href = `play.html?i=${encodeURIComponent(guest.id)}`;
  }
}
