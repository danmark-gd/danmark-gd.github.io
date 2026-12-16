// The built-in decorative mod "DanMarkGD 2050 Decor".
//
// It contains no game code and no game files: only Kubik's own startup picture and splash lines.
// The launcher puts it first on the game's classpath, so the game reads these two resources
// from it instead of from its own jar. It is part of the site itself, has no switch and no
// delete button in the launcher, and is added to every browser launch.
import { encodePNG } from '../art/png.js';
import { startupScreen, PALETTES } from '../art/designs.js';
import { SPLASHES, AUTHOR, GAME_CREDITS, DISCLAIMER } from './credits.js';
import { writeZip } from '../core/zip.js';

export const DECOR = {
  id: 'danmarkgd-decor',
  title: 'DanMarkGD 2050 Decor',
  version: '1.0.0',
  description: 'Декоративный мод: свой экран загрузки игры и надписи с именем DanMarkGD 2050 и создателями Minecraft.',
  files: {
    modern: 'builtin/danmarkgd-decor.jar',
    legacy: 'builtin/danmarkgd-decor-legacy.jar',
  },
};

export function decorFiles({ legacy = false } = {}) {
  const info = [
    `${DECOR.title} ${DECOR.version}`,
    `Author: ${AUTHOR.name}`,
    '',
    'Thanks to the people who made the game:',
    ...GAME_CREDITS.map((c) => `  ${c.name}`),
    '',
    DISCLAIMER,
    '',
  ].join('\n');
  return {
    'META-INF/MANIFEST.MF': 'Manifest-Version: 1.0\nCreated-By: Kubik Launcher\n\n',
    'title/mojang.png': encodePNG(startupScreen(legacy ? 128 : 256, PALETTES.brand)),
    'title/splashes.txt': `${SPLASHES.join('\n')}\n`,
    'kubik/decor.txt': info,
  };
}

export function buildDecorJar(opts) {
  return writeZip(decorFiles(opts));
}
