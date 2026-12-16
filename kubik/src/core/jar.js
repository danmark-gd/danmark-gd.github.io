// "Jar mods": the classic way old versions were modded (ModLoader, early Forge, OptiFine for 1.2.5 ...).
// The merge runs only inside the player's browser on the player's own copy of the game,
// the same thing MultiMC/Prism do on desktop. Nothing produced here is uploaded or shared.
import { readZip, writeZip, strFromU8, strToU8 } from './zip.js';

const SIGNATURE_FILE = /^META-INF\/[^/]+\.(SF|RSA|DSA|EC)$/i;

export function isSignatureFile(name) {
  return SIGNATURE_FILE.test(name);
}

/** Keeps only the main section of a manifest, dropping per-entry digests. */
export function stripManifestDigests(bytes) {
  const text = strFromU8(bytes).replace(/\r\n/g, '\n');
  const main = text.split('\n\n')[0].trim();
  return strToU8(`${main}\n\n`);
}

/**
 * @param {Uint8Array} clientBytes the official client.jar, downloaded from Mojang by this browser
 * @param {{name: string, bytes: Uint8Array}[]} mods jar mods in load order (later ones win)
 * @returns {{bytes: Uint8Array, report: {name: string, replaced: number, added: number}[]}}
 */
export function mergeJarMods(clientBytes, mods) {
  const out = {};
  for (const [name, data] of Object.entries(readZip(clientBytes))) {
    if (name.endsWith('/') || isSignatureFile(name)) continue;
    out[name] = name === 'META-INF/MANIFEST.MF' ? stripManifestDigests(data) : data;
  }
  const report = [];
  for (const mod of mods) {
    let replaced = 0;
    let added = 0;
    for (const [name, data] of Object.entries(readZip(mod.bytes))) {
      if (name.endsWith('/') || name.startsWith('META-INF/')) continue;
      if (Object.prototype.hasOwnProperty.call(out, name)) replaced++;
      else added++;
      out[name] = data;
    }
    report.push({ name: mod.name, replaced, added });
  }
  return { bytes: writeZip(out, { level: 1 }), report };
}
