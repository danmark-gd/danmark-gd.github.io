// Which game versions can run in the browser, and how they differ.
// Pure functions: no network, no DOM (tested in test/versions.test.mjs).

/** Game-drop names of recent Java Edition releases (shown next to the version number). */
export const DROP_NAMES = {
  '26.4': 'Deep Freeze',
  '26.3': 'Wilderness Bound',
};

/**
 * Browser play needs the classic LWJGL 2 + OpenGL 1.x/2.x stack, Java 8 and a client that only needs
 * LWJGL as a library: Alpha 1.x, Beta 1.x and releases 1.0 – 1.5.2. From 1.6 on the game needs
 * libraries that Mojang's library server does not share with browsers, and from 1.17 on it needs
 * OpenGL 3.2+, which no browser JVM provides yet.
 */
const BROWSER_ID = /^(a1\.|b1\.|1\.[0-5](\.|$))/;

/** Versions confirmed to reach gameplay in the browser (CheerpJ + LWJGL 2 + gl4es): world created and entered. */
export const VERIFIED = new Set(['1.2.5', '1.5.2']);

export const MAIN_CLASS_LEGACY = 'net.minecraft.client.Minecraft';

export function isBrowserCapable(v) {
  return ['release', 'old_beta', 'old_alpha'].includes(v.type) && BROWSER_ID.test(v.id);
}

export function versionStatus(id) {
  return VERIFIED.has(id) ? 'verified' : 'experimental';
}

/** Single player has chat (and commands) from 1.3 on, when it started to run on a built-in server. */
export function hasSingleplayerChat(id) {
  const m = /^1\.(\d+)(\.|$)/.exec(id);
  return m ? Number(m[1]) >= 3 : false;
}

/**
 * Mojang's own demo mode (the game's --demo flag) exists from 1.3 on: a demo world for 5 in-game
 * days (about 100 minutes), as the official launcher gives to players without the game.
 */
export function hasDemoMode(id) {
  return hasSingleplayerChat(id);
}

/** The version guests play when their selected one has no demo mode. */
export const GUEST_VERSION = '1.5.2';

/** Alpha/Beta up to b1.7.3 used a 128×128 startup image; Beta 1.8+ uses 256×256. */
export function usesLegacySplash(id) {
  return /^a1\./.test(id) || /^b1\.[0-7](\.|_|$)/.test(id);
}

/**
 * Where a version keeps the textures a texture pack can replace.
 *  - 'beta':    terrain/sun.png, terrain/moon.png
 *  - 'classic': terrain/sun.png, terrain/moon_phases.png (1.0 – 1.4.7)
 *  - 'v15':     environment/sun.png, environment/moon_phases.png, textures/blocks/* (1.5.x)
 */
export function textureLayout(id) {
  if (/^1\.5(\.|$)/.test(id)) return 'v15';
  if (/^(a1\.|b1\.)/.test(id)) return 'beta';
  return 'classic';
}

export function eraOf(v) {
  if (v.type === 'old_alpha') return 'Alpha';
  if (v.type === 'old_beta') return 'Beta';
  return 'Release';
}

export function dropName(id) {
  return DROP_NAMES[id] ?? null;
}

export function displayName(id) {
  const drop = dropName(id);
  return drop ? `${id} «${drop}»` : id;
}

/**
 * Splits Mojang's version manifest into what the browser can run and what needs a PC.
 * @param {{latest: {release: string, snapshot: string}, versions: {id: string, type: string, url: string, releaseTime: string}[]}} manifest
 */
export function classifyVersions(manifest) {
  const versions = manifest?.versions ?? [];
  const browser = versions
    .filter(isBrowserCapable)
    .map((v) => ({ ...v, status: versionStatus(v.id), era: eraOf(v) }));
  const releases = versions.filter((v) => v.type === 'release');
  const latestId = manifest?.latest?.release ?? releases[0]?.id;
  const newest = versions.find((v) => v.id === latestId) ?? releases[0] ?? null;
  const desktop = releases
    .filter((v) => !isBrowserCapable(v))
    .slice(0, 40)
    .map((v) => ({ ...v, drop: dropName(v.id) }));
  return {
    newest: newest ? { ...newest, drop: dropName(newest.id) } : null,
    browser,
    desktop,
  };
}

/** 1.2.5 is the default: verified, light and quick to start. */
export const DEFAULT_VERSION = '1.2.5';

export function defaultBrowserVersion(classified) {
  return classified.browser.find((v) => v.id === DEFAULT_VERSION)
    ?? classified.browser.find((v) => v.status === 'verified') ?? classified.browser[0] ?? null;
}
