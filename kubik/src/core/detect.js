// Works out what a dropped file is (mod, jar mod, texture pack, resource pack, data pack,
// shader pack, world, modpack ...) and whether it fits a given game version.
// Pure: input is a file name and bytes, output is plain data (tested in test/detect.test.mjs).
import { listZip, readZip, strFromU8 } from './zip.js';
import { parsePackMeta, formatLabel, supportsFormat, CURRENT } from './packformat.js';
import { textureLayout } from './versions.js';

export const KINDS = {
  jarmod: { label: 'Jar-мод', folder: null, hint: 'Вшивается в игру при запуске (как в старых лаунчерах).' },
  mod: { label: 'Мод', folder: 'mods', hint: 'Кладётся в папку mods (ModLoader, ранний Forge).' },
  coremod: { label: 'Coremod', folder: 'coremods', hint: 'Для Forge 1.4–1.5.' },
  texturepack: { label: 'Текстур-пак', folder: 'texturepacks', hint: 'Выбирается в игре: «Mods and Texture Packs».' },
  resourcepack: { label: 'Ресурс-пак', folder: 'resourcepacks', hint: 'Для версий 1.6 и новее.' },
  datapack: { label: 'Дата-пак', folder: 'datapacks', hint: 'Для версий 1.13 и новее, ставится в мир.' },
  shaderpack: { label: 'Шейдер-пак', folder: 'shaderpacks', hint: 'Для Iris или OptiFine на ПК.' },
  world: { label: 'Мир', folder: 'saves', hint: 'Сохранение одиночной игры.' },
  modpack: { label: 'Сборка', folder: null, hint: 'Файл сборки для ПК-лаунчеров.' },
  'modern-mod': { label: 'Мод (новые версии)', folder: 'mods', hint: 'Fabric/Forge/NeoForge для версий 1.13+.' },
  file: { label: 'Файл', folder: null, hint: 'Обычный файл, например конфиг.' },
};

const ZIP_MAGIC = [0x50, 0x4b];

export function isZip(bytes) {
  return bytes && bytes.length >= 4 && bytes[0] === ZIP_MAGIC[0] && bytes[1] === ZIP_MAGIC[1];
}

function safeJson(text) {
  try {
    return JSON.parse(String(text).replace(/^﻿/, ''));
  } catch {
    return null;
  }
}

function tomlValue(text, key) {
  const m = new RegExp(`^\\s*${key}\\s*=\\s*"([^"]*)"`, 'm').exec(text || '');
  return m ? m[1] : null;
}

/** If every entry sits inside one top folder, returns that folder (with trailing slash). */
export function commonRoot(names) {
  const files = names.filter((n) => !n.endsWith('/'));
  if (!files.length) return '';
  const first = files[0].split('/')[0];
  if (files.every((n) => n.includes('/') && n.split('/')[0] === first)) return `${first}/`;
  return '';
}

const OBFUSCATED_ROOT_CLASS = /^[a-z]{1,3}(\$\d+)?\.class$/;

/**
 * @param {string} fileName
 * @param {Uint8Array} bytes
 */
export function detectContent(fileName, bytes) {
  const result = {
    kind: 'file',
    loader: null,
    title: fileName.replace(/\.(zip|jar|mrpack)$/i, ''),
    version: null,
    mcVersions: [],
    pack: null,
    layout: null,
    nested: false,
    notes: [],
  };
  if (!isZip(bytes)) return result;

  let names;
  try {
    names = listZip(bytes);
  } catch {
    result.notes.push('Архив повреждён или не является zip.');
    return result;
  }
  // Treat a single top folder as a wrapper only if the real content starts inside it
  // (so a pack made only of "shaders/…" or "gui/…" is not mistaken for a nested one).
  const top = commonRoot(names);
  const MARKERS = ['pack.mcmeta', 'pack.txt', 'level.dat', 'fabric.mod.json', 'quilt.mod.json', 'mcmod.info', 'modrinth.index.json', 'terrain.png'];
  const root = top && names.some((n) => {
    const r = n.slice(top.length);
    return MARKERS.includes(r) || ['shaders/', 'data/', 'assets/', 'textures/'].some((d) => r.startsWith(d));
  }) ? top : '';
  const rel = names.map((n) => (root && n.startsWith(root) ? n.slice(root.length) : n));
  const has = (p) => rel.includes(p);
  const hasDir = (d) => rel.some((n) => n.startsWith(d));
  const want = new Set(
    ['fabric.mod.json', 'quilt.mod.json', 'mcmod.info', 'pack.mcmeta', 'pack.txt', 'META-INF/MANIFEST.MF',
      'META-INF/mods.toml', 'META-INF/neoforge.mods.toml', 'modrinth.index.json', 'manifest.json'].map((p) => root + p),
  );
  const texts = {};
  for (const [name, data] of Object.entries(readZip(bytes, (n) => want.has(n)))) {
    texts[name.slice(root.length)] = strFromU8(data);
  }

  // Worlds: level.dat at the root or inside one folder.
  if (has('level.dat') || names.some((n) => /^[^/]+\/level\.dat$/.test(n))) {
    result.kind = 'world';
    result.title = root ? root.slice(0, -1) : result.title;
    return result;
  }
  if (texts['modrinth.index.json']) {
    const idx = safeJson(texts['modrinth.index.json']);
    result.kind = 'modpack';
    result.loader = 'modrinth';
    result.title = idx?.name ?? result.title;
    result.mcVersions = idx?.dependencies?.minecraft ? [idx.dependencies.minecraft] : [];
    return result;
  }
  if (texts['manifest.json'] && hasDir('overrides/')) {
    const m = safeJson(texts['manifest.json']);
    if (m?.manifestType === 'minecraftModpack') {
      result.kind = 'modpack';
      result.loader = 'curseforge';
      result.title = m.name ?? result.title;
      result.mcVersions = m.minecraft?.version ? [m.minecraft.version] : [];
      return result;
    }
  }
  if (texts['fabric.mod.json'] || texts['quilt.mod.json']) {
    const fabric = safeJson(texts['fabric.mod.json'] ?? '{}');
    const quilt = safeJson(texts['quilt.mod.json'] ?? '{}');
    result.kind = 'modern-mod';
    result.loader = texts['quilt.mod.json'] ? 'quilt' : 'fabric';
    result.title = fabric?.name ?? quilt?.quilt_loader?.metadata?.name ?? result.title;
    result.version = fabric?.version ?? quilt?.quilt_loader?.version ?? null;
    const dep = fabric?.depends?.minecraft;
    if (dep) result.mcVersions = Array.isArray(dep) ? dep : [dep];
    return result;
  }
  if (texts['META-INF/neoforge.mods.toml'] || texts['META-INF/mods.toml']) {
    const toml = texts['META-INF/neoforge.mods.toml'] ?? texts['META-INF/mods.toml'];
    result.kind = 'modern-mod';
    result.loader = texts['META-INF/neoforge.mods.toml'] ? 'neoforge' : 'forge';
    result.title = tomlValue(toml, 'displayName') ?? result.title;
    result.version = tomlValue(toml, 'version');
    return result;
  }
  if (texts['pack.mcmeta']) {
    const meta = parsePackMeta(texts['pack.mcmeta']);
    result.pack = meta;
    result.kind = hasDir('data/') ? 'datapack' : 'resourcepack';
    if (meta?.description) result.version = meta.description.slice(0, 80);
    if (meta) result.notes.push(formatLabel(result.kind === 'datapack' ? 'data' : 'resource', meta.max));
    result.nested = !!root;
    if (root) result.notes.push('Файлы лежат во вложенной папке — игра такой пак не увидит.');
    return result;
  }
  if (hasDir('shaders/') && rel.some((n) => /^shaders\/.*\.(fsh|vsh|glsl|properties)$/.test(n))) {
    result.kind = 'shaderpack';
    return result;
  }

  const classes = rel.filter((n) => n.endsWith('.class'));
  const rootClasses = classes.filter((n) => !n.includes('/'));
  const manifest = texts['META-INF/MANIFEST.MF'] ?? '';

  if (!classes.length && (has('pack.txt') || has('terrain.png') || hasDir('gui/') || hasDir('textures/blocks/')
    || hasDir('environment/') || hasDir('mob/') || hasDir('title/'))) {
    result.kind = 'texturepack';
    result.layout = hasDir('textures/blocks/') || hasDir('textures/items/') ? 'v15' : 'classic';
    if (texts['pack.txt']) result.version = texts['pack.txt'].split(/\r?\n/).filter(Boolean).join(' · ').slice(0, 80);
    result.nested = !!root;
    if (root) result.notes.push('Файлы лежат во вложенной папке — игра такой пак не увидит.');
    return result;
  }
  if (!classes.length) return result;

  if (/FMLCorePlugin\s*:/i.test(manifest)) {
    result.kind = 'coremod';
    result.loader = 'forge-legacy';
    return result;
  }
  const replacesGame = rootClasses.some((n) => OBFUSCATED_ROOT_CLASS.test(n))
    || has('ModLoader.class') || has('BaseMod.class')
    || has('net/minecraft/client/Minecraft.class');
  const modLoaderStyle = classes.some((n) => /(^|\/)mod_[^/]+\.class$/.test(n));
  const info = texts['mcmod.info'] ? safeJson(texts['mcmod.info']) : null;
  const infoList = Array.isArray(info) ? info : Array.isArray(info?.modList) ? info.modList : [];

  if (replacesGame) {
    result.kind = 'jarmod';
    result.loader = has('ModLoader.class') ? 'modloader' : null;
    if (has('ModLoader.class')) result.title = result.title || 'ModLoader';
  } else {
    result.kind = 'mod';
    result.loader = infoList.length ? 'forge-legacy' : modLoaderStyle ? 'modloader' : null;
  }
  if (infoList[0]) {
    result.title = infoList[0].name ?? result.title;
    result.version = infoList[0].version ?? null;
    if (infoList[0].mcversion) result.mcVersions = [String(infoList[0].mcversion)];
  }
  if (result.kind === 'mod' && result.loader === 'modloader') {
    result.notes.push('Нужен ModLoader (ставится как jar-мод).');
  }
  return result;
}

/** Strips "1.2.5", ">=1.2", "1.2.x" style constraints down to something comparable. */
function versionMentioned(list, id) {
  return list.some((v) => {
    const s = String(v).replace(/^[\s><=~^]+/, '').replace(/\.x$/, '');
    return s === id || id.startsWith(`${s}.`) || s.startsWith(id);
  });
}

/**
 * @param {ReturnType<typeof detectContent>} det
 * @param {{target: 'browser'|'desktop', versionId: string}} where
 * @returns {{level: 'ok'|'warn'|'no', message: string}}
 */
export function checkCompatibility(det, { target, versionId }) {
  const ok = (message = 'Подходит') => ({ level: 'ok', message });
  const warn = (message) => ({ level: 'warn', message });
  const no = (message) => ({ level: 'no', message });

  if (target === 'desktop') {
    switch (det.kind) {
      case 'resourcepack':
        return supportsFormat(det.pack, CURRENT.resource) ? ok(`Подходит для ${CURRENT.version}`)
          : warn(`Сделан под другую версию (${det.notes[0] ?? 'формат неизвестен'}); игра покажет предупреждение.`);
      case 'datapack':
        return supportsFormat(det.pack, CURRENT.data) ? ok(`Подходит для ${CURRENT.version}`)
          : warn(`Сделан под другую версию (${det.notes[0] ?? 'формат неизвестен'}).`);
      case 'modern-mod':
        if (det.loader !== 'fabric') return warn(`Мод для ${det.loader}; ПК-сборка Kubik использует Fabric.`);
        return det.mcVersions.length && !versionMentioned(det.mcVersions, versionId)
          ? warn(`Мод указывает версии: ${det.mcVersions.join(', ')}`) : ok();
      case 'shaderpack':
        return ok('Нужен мод Iris (Fabric)');
      default:
        return no(`${KINDS[det.kind]?.label ?? 'Этот файл'} не подходит для ${versionId}.`);
    }
  }

  // Browser instances: Alpha, Beta, 1.0 – 1.5.2.
  switch (det.kind) {
    case 'jarmod':
    case 'mod':
    case 'coremod':
      if (det.mcVersions.length && !versionMentioned(det.mcVersions, versionId)) {
        return warn(`Мод сделан для ${det.mcVersions.join(', ')}, а сборка — ${versionId}.`);
      }
      if (det.kind === 'coremod' && !/^1\.[45]/.test(versionId)) return warn('Coremods работают с Forge 1.4–1.5.');
      return det.loader === null && det.kind === 'mod'
        ? warn('Не удалось понять, для какого загрузчика этот мод.') : ok();
    case 'texturepack': {
      if (det.nested) return warn('Пак упакован во вложенную папку — перепакуйте без неё.');
      const layout = textureLayout(versionId);
      if (det.layout === 'v15' && layout !== 'v15') return warn('Текстур-пак для 1.5.x — в этой версии почти не сработает.');
      if (det.layout !== 'v15' && layout === 'v15') return warn('Текстур-пак для 1.4 и старше — в 1.5 сработает частично.');
      return ok();
    }
    case 'world':
      return ok('Импортируется в папку saves');
    case 'resourcepack':
      return no('Ресурс-паки появились в 1.6. Добавьте его в ПК-сборку (26.4) или скачайте для ПК.');
    case 'datapack':
      return no('Дата-паки появились в 1.13. Добавьте его в ПК-сборку (26.4) или скачайте для ПК.');
    case 'shaderpack':
      return no('Шейдеры работают только в ПК-версии с Iris или OptiFine.');
    case 'modern-mod':
      return no('Мод для современных версий (Fabric/Forge 1.13+) — в браузере не запускается. Он пойдёт в ПК-сборку.');
    case 'modpack':
      return no('Файл сборки открывается в ПК-лаунчерах (Prism, Modrinth App, CurseForge).');
    default:
      return ok('Будет скопирован в выбранную папку игры');
  }
}
