// Domain-level storage: instances (сборки), their content files, the account, the PC pack.
import * as db from './db.js';
import { uid, sha1Hex, safeFileName } from './util.js';
import { KINDS } from './detect.js';

export const DESKTOP = 'desktop';

export async function kvGet(key, fallback = null) {
  return (await db.get('kv', key)) ?? fallback;
}

export async function kvSet(key, value) {
  await db.put('kv', value, key);
  return value;
}

// ---------------------------------------------------------------- instances

export async function listInstances() {
  const list = await db.all('instances');
  return list.sort((a, b) => (b.lastPlayed ?? b.createdAt) - (a.lastPlayed ?? a.createdAt));
}

export async function getInstance(id) {
  return id ? (await db.get('instances', id)) ?? null : null;
}

export async function saveInstance(instance) {
  await db.put('instances', instance);
  return instance;
}

export async function createInstance({ name, versionId }) {
  const instance = {
    id: uid('i'),
    name: name || `Сборка ${versionId}`,
    versionId,
    createdAt: Date.now(),
    lastPlayed: null,
    texturePack: null,
    jarModOrder: [],
  };
  return saveInstance(instance);
}

export async function deleteInstance(id) {
  for (const f of await listFiles(id)) await db.del('files', f.id);
  await db.del('instances', id);
  if ((await kvGet('selectedInstance')) === id) await kvSet('selectedInstance', null);
}

export async function ensureDefaultInstance(versionId = '1.2.5') {
  const list = await listInstances();
  if (list.length) return list;
  await createInstance({ name: 'Классика 1.2.5', versionId });
  return listInstances();
}

/** The instance a guest plays: the selected one if it has the demo mode, otherwise a guest instance. */
export async function guestInstance(selectedId, { hasDemoMode, version }) {
  const list = await listInstances();
  const selected = list.find((i) => i.id === selectedId);
  if (selected && hasDemoMode(selected.versionId)) return selected;
  return list.find((i) => i.guest && i.versionId === version)
    ?? saveInstance({ ...(await createInstance({ name: 'Гостевая игра', versionId: version })), guest: true });
}

export async function selectedInstance() {
  const list = await listInstances();
  const id = await kvGet('selectedInstance');
  return list.find((i) => i.id === id) ?? list[0] ?? null;
}

// ---------------------------------------------------------------- files

export async function listFiles(instanceId) {
  const files = await db.byIndex('files', 'byInstance', instanceId);
  return files.sort((a, b) => a.addedAt - b.addedAt);
}

/**
 * Adds a content file. `detection` comes from detectContent(); `folder` decides where it lands
 * inside .minecraft (null for jar mods, which are merged into the game jar at launch).
 */
export async function addFile({ instanceId, name, bytes, detection, folder, source = 'upload', sourceUrl = null }) {
  const kind = detection?.kind ?? 'file';
  const target = folder !== undefined ? folder : kind in KINDS ? KINDS[kind].folder : 'config';
  // Two files with the same name in one folder would overwrite each other in the game folder.
  const taken = new Set((await listFiles(instanceId)).filter((f) => f.folder === target).map((f) => f.name.toLowerCase()));
  let fileName = safeFileName(name);
  for (let n = 2; taken.has(fileName.toLowerCase()); n++) {
    fileName = safeFileName(name).replace(/(\.[^.]+)?$/, (ext) => ` (${n})${ext}`);
  }
  const record = {
    id: uid('f'),
    instanceId,
    kind,
    name: fileName,
    folder: target,
    size: bytes.length,
    sha1: await sha1Hex(bytes),
    enabled: true,
    addedAt: Date.now(),
    detection: detection ?? null,
    source,
    sourceUrl,
    blob: new Blob([bytes]),
  };
  await db.put('files', record);
  if (kind === 'jarmod') {
    const inst = await getInstance(instanceId);
    if (inst) {
      inst.jarModOrder = [...(inst.jarModOrder ?? []), record.id];
      await saveInstance(inst);
    }
  }
  return record;
}

export async function updateFile(record) {
  await db.put('files', record);
  return record;
}

export async function deleteFile(id) {
  const rec = await db.get('files', id);
  await db.del('files', id);
  if (rec?.instanceId && rec.instanceId !== DESKTOP) {
    const inst = await getInstance(rec.instanceId);
    if (inst) {
      inst.jarModOrder = (inst.jarModOrder ?? []).filter((x) => x !== id);
      if (inst.texturePack === id) inst.texturePack = null;
      await saveInstance(inst);
    }
  }
}

export async function fileBytes(record) {
  return new Uint8Array(await record.blob.arrayBuffer());
}

/** Jar mods in the order the player chose. */
export function orderedJarMods(instance, files) {
  const jar = files.filter((f) => f.kind === 'jarmod');
  const order = instance.jarModOrder ?? [];
  return [...jar].sort((a, b) => {
    const ia = order.indexOf(a.id);
    const ib = order.indexOf(b.id);
    return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib) || a.addedAt - b.addedAt;
  });
}

// ---------------------------------------------------------------- game file cache

export async function cachedBytes(key) {
  const blob = await db.get('cache', key);
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

export async function cacheBytes(key, bytes) {
  await db.put('cache', new Blob([bytes]), key);
}

// ---------------------------------------------------------------- account

export async function getAccount() {
  return kvGet('account');
}

export async function setAccount(account) {
  return kvSet('account', account);
}

export async function clearAccount() {
  await db.del('kv', 'account');
}

export function ownershipValid(account, days) {
  if (!account?.owns || !account.verifiedAt) return false;
  return Date.now() - account.verifiedAt < days * 86_400_000;
}
