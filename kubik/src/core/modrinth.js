// Modrinth catalogue (https://modrinth.com): mods, resource packs, data packs, shaders, modpacks.
// Its public API and file CDN allow requests from browsers, and every file is downloaded
// from Modrinth itself, so Kubik never re-hosts anyone's work.
const API = 'https://api.modrinth.com/v2';

export const PROJECT_TYPES = [
  { id: 'mod', label: 'Моды' },
  { id: 'resourcepack', label: 'Ресурс-паки' },
  { id: 'datapack', label: 'Дата-паки' },
  { id: 'shader', label: 'Шейдеры' },
  { id: 'modpack', label: 'Сборки' },
];

/** Loader filter Modrinth uses for each project type, for a given target. */
export function loadersFor(projectType, target) {
  if (projectType === 'resourcepack') return ['minecraft'];
  if (projectType === 'datapack') return ['datapack'];
  if (projectType === 'shader') return ['iris', 'optifine'];
  if (projectType === 'modpack') return ['fabric'];
  return target === 'desktop' ? ['fabric'] : ['modloader', 'forge'];
}

async function api(path) {
  const res = await fetch(`${API}${path}`, { headers: { Accept: 'application/json' } });
  if (res.status === 429) throw new Error('Modrinth просит подождать минуту (слишком много запросов)');
  if (!res.ok) throw new Error(`Modrinth: HTTP ${res.status}`);
  return res.json();
}

export function buildSearchUrl({ query = '', projectType = 'mod', versionId, loaders, index = 'relevance', offset = 0, limit = 20 }) {
  const facets = [[`project_type:${projectType}`]];
  if (versionId) facets.push([`versions:${versionId}`]);
  if (loaders?.length && projectType === 'mod') facets.push(loaders.map((l) => `categories:${l}`));
  const params = new URLSearchParams({ query, limit: String(limit), offset: String(offset), index, facets: JSON.stringify(facets) });
  return `/search?${params}`;
}

export async function search(opts) {
  return api(buildSearchUrl(opts));
}

export async function projectVersions(idOrSlug, { gameVersions, loaders } = {}) {
  const params = new URLSearchParams();
  if (gameVersions?.length) params.set('game_versions', JSON.stringify(gameVersions));
  if (loaders?.length) params.set('loaders', JSON.stringify(loaders));
  return api(`/project/${encodeURIComponent(idOrSlug)}/version?${params}`);
}

export async function project(idOrSlug) {
  return api(`/project/${encodeURIComponent(idOrSlug)}`);
}

export function primaryFile(version) {
  return version?.files?.find((f) => f.primary) ?? version?.files?.[0] ?? null;
}

export function projectUrl(hit) {
  const type = hit.project_type === 'resourcepack' ? 'resourcepack' : hit.project_type;
  return `https://modrinth.com/${type}/${hit.slug ?? hit.project_id}`;
}

/**
 * Picks the best version of a project for a target, then resolves required dependencies
 * (one level deep is enough for most Fabric mods: Fabric API and libraries).
 */
export async function resolveForDesktop(projectId, projectType, gameVersion) {
  const loaders = loadersFor(projectType, 'desktop');
  const versions = await projectVersions(projectId, { gameVersions: [gameVersion], loaders });
  const best = versions.find((v) => v.version_type === 'release') ?? versions[0];
  if (!best) return null;
  const deps = [];
  for (const d of best.dependencies ?? []) {
    if (d.dependency_type !== 'required' || !d.project_id) continue;
    try {
      const dv = d.version_id ? await api(`/version/${d.version_id}`)
        : (await projectVersions(d.project_id, { gameVersions: [gameVersion], loaders: ['fabric'] }))[0];
      if (dv) deps.push(dv);
    } catch {
      // A missing dependency is reported to the user later; it does not stop the main install.
    }
  }
  return { version: best, deps };
}
