// Builds a Modrinth modpack (.mrpack) for PC launchers (Prism Launcher, Modrinth App, ATLauncher …).
// Files from Modrinth are listed by URL and hash (the launcher downloads them from Modrinth),
// the player's own files go into overrides/. Format: https://support.modrinth.com/en/articles/8802351
import { writeZip } from './zip.js';

const ALLOWED_HOSTS = ['cdn.modrinth.com', 'github.com', 'raw.githubusercontent.com', 'gitlab.com'];

export function isAllowedDownload(url) {
  try {
    return ALLOWED_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * @param {{
 *   name: string, versionId: string, summary?: string,
 *   minecraft: string, loader?: {id: 'fabric-loader', version: string} | null,
 *   files: {path: string, url: string, sha1: string, sha512: string, size: number}[],
 *   overrides?: Record<string, Uint8Array>
 * }} pack
 */
export function buildMrpack(pack) {
  const files = pack.files.map((f) => {
    if (!isAllowedDownload(f.url)) throw new Error(`Нельзя добавить ссылку ${f.url} в .mrpack`);
    if (!/^(mods|resourcepacks|shaderpacks|datapacks|config)\/[^/]+$/.test(f.path)) throw new Error(`Неверный путь ${f.path}`);
    return {
      path: f.path,
      hashes: { sha1: f.sha1, sha512: f.sha512 },
      env: { client: 'required', server: f.path.startsWith('mods/') ? 'optional' : 'unsupported' },
      downloads: [f.url],
      fileSize: f.size,
    };
  });
  const dependencies = { minecraft: pack.minecraft };
  if (pack.loader) dependencies[pack.loader.id] = pack.loader.version;
  const index = {
    formatVersion: 1,
    game: 'minecraft',
    versionId: pack.versionId || '1.0.0',
    name: pack.name || 'Kubik pack',
    summary: pack.summary ?? '',
    files,
    dependencies,
  };
  const zip = { 'modrinth.index.json': JSON.stringify(index, null, 2) };
  for (const [path, bytes] of Object.entries(pack.overrides ?? {})) zip[`overrides/${path}`] = bytes;
  return writeZip(zip);
}
