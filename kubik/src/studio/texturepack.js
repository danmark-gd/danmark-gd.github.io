// Texture packs for the browser versions (Alpha, Beta, 1.0 – 1.5.2), made only of Kubik's own art:
// menu background, sun, moon and clouds. Everything else stays as in the game.
import { encodePNG } from '../art/png.js';
import { palette, packIcon, menuTile, sun, moon, moonPhases, clouds } from '../art/designs.js';
import { hex } from '../art/raster.js';
import { textureLayout } from '../core/versions.js';
import { writeZip } from '../core/zip.js';

export const TEXTURE_PARTS = [
  { id: 'menu', label: 'Фон меню' },
  { id: 'sun', label: 'Солнце' },
  { id: 'moon', label: 'Луна (все фазы)' },
  { id: 'clouds', label: 'Облака' },
];

const CLOUD_TINT = { brand: '#ffe3ef', frost: '#ffffff', cosmic: '#e6dcff' };

/**
 * @param {{line1?: string, line2?: string, theme?: string, versionId: string, parts?: Record<string, boolean>, seed?: number}} o
 * @returns {Record<string, Uint8Array|string>}
 */
export function texturePackFiles(o) {
  const pal = palette(o.theme);
  const parts = o.parts ?? { menu: true, sun: true, moon: true, clouds: true };
  const layout = textureLayout(o.versionId);
  const files = {
    // Old versions show the first two lines of pack.txt under the pack name.
    'pack.txt': `${(o.line1 ?? 'Kubik').slice(0, 40)}\n${(o.line2 ?? 'by DanMarkGD 2050').slice(0, 40)}\n`,
    'pack.png': encodePNG(packIcon(pal, 128)),
  };
  if (parts.menu) files['gui/background.png'] = encodePNG(menuTile(pal, o.seed ?? 3));
  if (parts.sun) files[layout === 'v15' ? 'environment/sun.png' : 'terrain/sun.png'] = encodePNG(sun(pal));
  if (parts.moon) {
    if (layout === 'v15') files['environment/moon_phases.png'] = encodePNG(moonPhases(pal));
    else {
      files['terrain/moon.png'] = encodePNG(moon(pal));
      if (layout === 'classic') files['terrain/moon_phases.png'] = encodePNG(moonPhases(pal));
    }
  }
  if (parts.clouds) files['environment/clouds.png'] = encodePNG(clouds(o.seed ?? 5, hex(CLOUD_TINT[o.theme] ?? '#ffffff')));
  return files;
}

export function texturePackZip(o) {
  return writeZip(texturePackFiles(o));
}
