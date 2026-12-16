// Fabric Loader versions (for the PC pack). meta.fabricmc.net allows browser requests.
const META = 'https://meta.fabricmc.net/v2';

export async function loaderVersions() {
  const res = await fetch(`${META}/versions/loader`);
  if (!res.ok) throw new Error(`Fabric meta: HTTP ${res.status}`);
  return (await res.json()).map((v) => ({ version: v.version, stable: !!v.stable }));
}

export async function latestStableLoader(fallback = '0.20.1') {
  try {
    return (await loaderVersions()).find((v) => v.stable)?.version ?? fallback;
  } catch {
    return fallback;
  }
}
