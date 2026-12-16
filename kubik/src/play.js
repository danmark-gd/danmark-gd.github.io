// The game page: downloads the official client from Mojang (or takes it from this browser's cache),
// applies the player's mods, starts the Java runtime and launches the game.
import config from '../config.js';
import * as store from './core/store.js';
import { getClientJar } from './core/mojang.js';
import { mergeJarMods } from './core/jar.js';
import { initJava, putFile, stageSiteFile, ensureBootJar, BOOT_JAR, BOOT_CLASS, instanceHome } from './core/cheerpj.js';
import { usesLegacySplash, MAIN_CLASS_LEGACY, versionStatus, hasSingleplayerChat, hasDemoMode } from './core/versions.js';
import { DECOR } from './brand/decor.js';
import { formatBytes } from './core/util.js';
import { installVirtualPointerLock, installTouchClickFix } from './touch/input.js';
import { mountTouchControls, loadTouchSettings, saveTouchSettings, touchWanted } from './touch/controls.js';
import { natives as keyNatives, installKeyboardFix, bridge as keyBridge } from './touch/keys.js';

const $ = (id) => document.getElementById(id);
const BROWSER_KINDS = new Set(['mod', 'coremod', 'texturepack', 'file']);

// Touch controls: decided before Java starts, because the game asks for pointer lock early.
const touchSettings = loadTouchSettings();
const touch = { enabled: touchWanted(touchSettings, new URLSearchParams(location.search)), controls: null };
const lock = installVirtualPointerLock(() => touch.enabled, (locked) => touch.controls?.setMode(locked ? 'game' : 'menu'));
document.body.classList.toggle('touch', touch.enabled);
installTouchClickFix();
installKeyboardFix();

function setupTouchSettings() {
  const panel = $('touch-settings');
  const fields = { enabled: $('ts-enabled'), sensitivity: $('ts-sens'), size: $('ts-size'), opacity: $('ts-opacity') };
  const fill = () => {
    fields.enabled.checked = touch.enabled;
    fields.sensitivity.value = touchSettings.sensitivity;
    fields.size.value = touchSettings.size;
    fields.opacity.value = touchSettings.opacity;
  };
  $('controls-btn').addEventListener('click', () => { fill(); panel.hidden = !panel.hidden; });
  $('ts-close').addEventListener('click', () => { panel.hidden = true; });
  panel.addEventListener('input', () => {
    touchSettings.sensitivity = Number(fields.sensitivity.value);
    touchSettings.size = Number(fields.size.value);
    touchSettings.opacity = Number(fields.opacity.value);
    if (touch.enabled !== fields.enabled.checked) {
      touch.enabled = fields.enabled.checked;
      touchSettings.enabled = touch.enabled;
      // Hand pointer lock back to the browser (or take it over) on the next click in the game.
      if (!touch.enabled && lock.element) document.exitPointerLock();
      touch.controls?.setEnabled(touch.enabled);
      document.body.classList.toggle('touch', touch.enabled);
    }
    touch.controls?.applyLook();
    saveTouchSettings(touchSettings);
  });
}

function step(text, detail = '') {
  $('step').textContent = text;
  $('detail').textContent = detail;
}

function progress(fraction) {
  $('bar').style.width = `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`;
}

function fail(err) {
  console.error(err);
  $('loader').hidden = false;
  $('loader-error').hidden = false;
  $('error-text').textContent = err?.message ?? String(err);
  step('Не получилось запустить игру');
}

function watchDisplay(onShown) {
  const display = $('display');
  const done = () => {
    setTimeout(() => {
      $('loader').classList.add('gone');
      $('hud').hidden = false;
      setTimeout(() => { $('loader').hidden = true; }, 600);
      onShown?.();
    }, 400);
  };
  if (display.querySelector('canvas')) return done();
  const obs = new MutationObserver(() => {
    if (display.querySelector('canvas')) {
      obs.disconnect();
      done();
    }
  });
  obs.observe(display, { childList: true, subtree: true });
}

function startDemoTimer(minutes) {
  let left = Math.round(minutes * 60);
  const el = $('timer');
  el.hidden = false;
  const tick = () => {
    el.textContent = `Демо: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (left-- <= 0) {
      clearInterval(id);
      document.exitPointerLock?.();
      $('display').remove();
      $('hud').hidden = true;
      $('demo-end').hidden = false;
    }
  };
  const id = setInterval(tick, 1000);
  tick();
}

$('fullscreen').addEventListener('click', async () => {
  try {
    await document.documentElement.requestFullscreen?.();
    // Phones: try to keep landscape while in fullscreen (allowed only there).
    await screen.orientation?.lock?.('landscape');
  } catch {
    // Fullscreen or orientation lock is not available on every phone.
  }
});
setupTouchSettings();

async function main() {
  const params = new URLSearchParams(location.search);
  await store.ensureDefaultInstance();
  const instance = (await store.getInstance(params.get('i'))) ?? (await store.selectedInstance());
  if (!instance) throw new Error('Сборка не найдена. Создайте её в лаунчере.');

  const account = await store.getAccount();
  const owner = store.ownershipValid(account, config.ownershipValidDays);
  if (!owner && !config.allowDemo) {
    throw new Error('Войдите в лаунчере через аккаунт Microsoft, на котором куплена Minecraft: Java Edition.');
  }
  // Guests play Mojang's own demo mode where the version has it (1.3+); older versions get a short demo.
  const demoMode = !owner && hasDemoMode(instance.versionId);
  const username = owner ? account.name : 'Guest';
  const who = owner ? ` · ${username}` : demoMode ? ' · гость, демо-режим Mojang' : ' · гость, демо';
  $('hud-info').textContent = `${instance.name} · ${instance.versionId}${versionStatus(instance.versionId) === 'experimental' ? ' · экспериментально' : ''}${who}`;

  step('Запуск Java в браузере…', 'CheerpJ — виртуальная машина Java на WebAssembly');
  progress(0.05);
  await initJava({ graphics: true, natives: keyNatives });

  step('Загрузка игры с серверов Mojang…', `Minecraft ${instance.versionId}`);
  const { bytes: client } = await getClientJar(instance.versionId, {
    onProgress(got, total, cached) {
      progress(0.1 + 0.5 * (total ? got / total : 0));
      $('detail').textContent = cached ? 'Взято из кэша браузера' : `${formatBytes(got)} из ${formatBytes(total)}`;
    },
  });

  const files = await store.listFiles(instance.id);
  const jarMods = store.orderedJarMods(instance, files).filter((f) => f.enabled);
  let gameJar = client;
  if (jarMods.length) {
    step('Встраиваю jar-моды…', jarMods.map((f) => f.name).join(', '));
    const mods = [];
    for (const f of jarMods) mods.push({ name: f.name, bytes: await store.fileBytes(f) });
    gameJar = mergeJarMods(client, mods).bytes;
  }
  progress(0.65);
  putFile('/str/kubik-game.jar', gameJar);

  step('Подготовка LWJGL и встроенного мода DanMarkGD 2050 Decor…');
  await ensureBootJar();
  const decor = usesLegacySplash(instance.versionId) ? DECOR.files.legacy : DECOR.files.modern;
  await stageSiteFile(decor, '/str/kubik-decor.jar');
  await stageSiteFile('lwjgl/lwjgl-2.9.3.jar', '/str/kubik-lwjgl.jar');
  await stageSiteFile('lwjgl/lwjgl_util-2.9.3.jar', '/str/kubik-lwjgl_util.jar');
  progress(0.8);

  step('Копирую моды и текстур-паки в папку игры…');
  const lines = [];
  let n = 0;
  for (const f of files) {
    if (!f.enabled || !f.folder || !BROWSER_KINDS.has(f.kind)) continue;
    const src = `/str/kubik-sync-${n++}`;
    putFile(src, await store.fileBytes(f));
    lines.push(['F', src, `${f.folder}/${f.name}`, f.sha1].join('\t'));
  }
  const pack = files.find((f) => f.id === instance.texturePack && f.kind === 'texturepack' && f.enabled);
  lines.push(['O', 'skin', pack ? pack.name : 'Default'].join('\t'));
  putFile('/str/kubik-sync.tsv', `${lines.join('\n')}\n`);
  progress(0.9);

  step('Запуск игры…', 'Первый запуск занимает до минуты');
  await globalThis.cheerpjCreateDisplay(-1, -1, $('display'));
  touch.controls = mountTouchControls({
    display: $('display'),
    lock,
    settings: touchSettings,
    enabled: touch.enabled,
    chat: hasSingleplayerChat(instance.versionId),
  });
  // Handy for debugging and for people who script their own controls.
  globalThis.kubik = { touch, lock, keys: keyBridge };
  // The demo clock starts when the game window appears, so loading time does not count.
  watchDisplay(() => { if (!owner && !demoMode) startDemoTimer(config.demoMinutes); });
  instance.lastPlayed = Date.now();
  await store.saveInstance(instance);
  await store.kvSet('selectedInstance', instance.id);

  // Classpath order matters: the decorative mod comes first, so the game reads
  // its startup picture and splash lines from it.
  const classpath = ['/str/kubik-decor.jar', BOOT_JAR, '/str/kubik-lwjgl.jar', '/str/kubik-lwjgl_util.jar', '/str/kubik-game.jar'].join(':');
  progress(1);
  await globalThis.cheerpjRunMain(BOOT_CLASS, classpath, 'launch', instanceHome(instance.id), '/str/kubik-sync.tsv',
    MAIN_CLASS_LEGACY, username, '-', 'maximize', ...(demoMode ? ['--demo'] : []));
}

main().catch(fail);
