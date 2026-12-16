// Launcher entry point: loads the version list from Mojang, then renders the view for the URL hash.
import { fetchManifest } from './core/mojang.js';
import { classifyVersions } from './core/versions.js';
import * as store from './core/store.js';
import { esc } from './ui/dom.js';
import home from './views/home.js';
import content from './views/content.js';
import catalog from './views/catalog.js';
import desktop from './views/desktop.js';
import studio from './views/studio.js';
import account from './views/account.js';
import about from './views/about.js';

const ROUTES = {
  play: { view: home, title: 'Играть' },
  content: { view: content, title: 'Моды и паки' },
  catalog: { view: catalog, title: 'Каталог' },
  desktop: { view: desktop, title: 'ПК-сборка 26.4' },
  studio: { view: studio, title: 'Студия паков' },
  account: { view: account, title: 'Аккаунт' },
  about: { view: about, title: 'О проекте' },
};

const FALLBACK_VERSIONS = {
  newest: { id: '26.4', type: 'release', drop: 'Deep Freeze', releaseTime: '2026-12-08T09:53:28+00:00' },
  browser: [{ id: '1.2.5', type: 'release', status: 'verified', era: 'Release' }],
  desktop: [],
};

const ctx = {
  classified: null,
  manifestError: null,
  go(hash) {
    if (location.hash === `#${hash}`) render();
    else location.hash = hash;
  },
  refresh: () => render(),
};

let rendering = 0;

async function render() {
  const ticket = ++rendering;
  const name = (location.hash.slice(1) || 'play').split(/[?&]/)[0];
  const route = ROUTES[name] ?? ROUTES.play;
  for (const a of document.querySelectorAll('.nav a')) {
    a.toggleAttribute('aria-current', a.getAttribute('href') === `#${name}`);
    if (a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'page');
  }
  document.title = `Kubik — ${route.title}`;
  const main = document.getElementById('view');
  const fresh = document.createElement('div');
  try {
    await route.view(fresh, ctx);
  } catch (err) {
    console.error(err);
    fresh.innerHTML = `<div class="notice"><b>Что-то пошло не так.</b> ${esc(err.message)}</div>`;
  }
  if (ticket !== rendering) return;
  main.replaceChildren(fresh);
  window.scrollTo({ top: 0 });
}

async function boot() {
  await store.ensureDefaultInstance();
  try {
    ctx.classified = classifyVersions(await fetchManifest());
  } catch (err) {
    ctx.manifestError = err.message;
    ctx.classified = FALLBACK_VERSIONS;
  }
  window.addEventListener('hashchange', render);
  await render();
}

boot();
