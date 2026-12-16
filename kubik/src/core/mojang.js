// Talks to Mojang's public download servers, straight from the player's browser.
// Kubik never hosts or relays game files: the browser downloads the official client
// from piston-data.mojang.com (these servers allow browser requests) and keeps it locally.
import { fetchBytes, sha1Hex } from './util.js';
import { kvGet, kvSet, cachedBytes, cacheBytes } from './store.js';

export const MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';

export async function fetchManifest() {
  try {
    const res = await fetch(MANIFEST_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    await kvSet('manifest', { at: Date.now(), json });
    return json;
  } catch (err) {
    const cached = await kvGet('manifest');
    if (cached) return cached.json;
    throw new Error(`Не удалось получить список версий с серверов Mojang: ${err.message}`);
  }
}

export async function fetchVersionJson(versionId, manifest) {
  const key = `version:${versionId}`;
  const cached = await kvGet(key);
  if (cached) return cached;
  const m = manifest ?? (await fetchManifest());
  const entry = m.versions.find((v) => v.id === versionId);
  if (!entry) throw new Error(`Версия ${versionId} не найдена в списке Mojang`);
  const res = await fetch(entry.url);
  if (!res.ok) throw new Error(`HTTP ${res.status} для ${versionId}.json`);
  const json = await res.json();
  await kvSet(key, json);
  return json;
}

/**
 * Returns the official client.jar for a version: from this browser's cache, or downloaded
 * from Mojang and checked against the SHA-1 that Mojang publishes for it.
 */
export async function getClientJar(versionId, { onProgress } = {}) {
  const meta = await fetchVersionJson(versionId);
  const client = meta?.downloads?.client;
  if (!client?.url || !client?.sha1) throw new Error(`Для ${versionId} нет ссылки на клиент`);
  const key = `client:${client.sha1}`;
  const cached = await cachedBytes(key);
  if (cached) {
    onProgress?.(cached.length, cached.length, true);
    return { bytes: cached, sha1: client.sha1, meta };
  }
  const bytes = await fetchBytes(client.url, { onProgress, expectedSize: client.size });
  const sha1 = await sha1Hex(bytes);
  if (sha1 !== client.sha1) throw new Error('Файл игры повреждён при загрузке (контрольная сумма не совпала)');
  await cacheBytes(key, bytes);
  return { bytes, sha1, meta };
}
