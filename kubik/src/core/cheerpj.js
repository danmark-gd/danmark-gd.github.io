// Glue for CheerpJ, the WebAssembly Java runtime that runs the game in the page.
// Files for Java go into /str/ (in memory, written by JS); the game folder lives in /files/
// (IndexedDB, written by Java only). kubik.Boot moves things between the two.
import config from '../../config.js';
import { fetchBytes } from './util.js';

let loaderPromise = null;
let initPromise = null;

export const BOOT_CLASS = 'kubik.Boot';

/** Site-relative path → CheerpJ path under /app/ (the web server root). */
export function appPath(relative) {
  return `/app${new URL(relative, location.href).pathname}`;
}

export function loadCheerpJ() {
  if (loaderPromise) return loaderPromise;
  loaderPromise = new Promise((resolve, reject) => {
    if (globalThis.cheerpjInit) return resolve();
    const s = document.createElement('script');
    s.src = config.cheerpjLoader;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Не удалось загрузить CheerpJ (проверьте интернет или блокировщик)'));
    document.head.append(s);
  });
  return loaderPromise;
}

/**
 * Starts the Java runtime once per page.
 * @param {{graphics?: boolean, javaProperties?: string[], natives?: object}} opts
 *   natives: JavaScript implementations of Java native methods (CheerpJ "natives").
 */
export async function initJava({ graphics = false, javaProperties = [], natives = null } = {}) {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    await loadCheerpJ();
    globalThis.KUBIK_LWJGL_URL = new URL('lwjgl/liblwjgl.so', location.href).href;
    const options = {
      version: 8,
      status: 'none',
      javaProperties: [`java.library.path=${appPath('lwjgl/')}`, ...javaProperties],
    };
    if (natives) options.natives = natives;
    if (graphics) {
      options.enableX11 = true;
      options.libraries = { 'libGL.so.1': appPath('lwjgl/libgl4es.so') };
    }
    await globalThis.cheerpjInit(options);
  })();
  return initPromise;
}

/** /str/ has no directories: use flat names such as /str/kubik-game.jar. */
export function putFile(path, bytes) {
  if (!/^\/str\/[^/]+$/.test(path)) throw new Error(`Bad /str/ path: ${path}`);
  globalThis.cheerpOSAddStringFile(path, bytes);
}

export async function readFile(path) {
  try {
    const blob = await globalThis.cjFileBlob(path);
    return new Uint8Array(await blob.arrayBuffer());
  } catch {
    return null;
  }
}

/** Fetches a file of this site and puts it into /str/. */
export async function stageSiteFile(relative, strPath, onProgress) {
  const bytes = await fetchBytes(new URL(relative, location.href).href, { onProgress });
  putFile(strPath, bytes);
  return bytes.length;
}

export const BOOT_JAR = '/str/kubik-boot.jar';

export async function ensureBootJar() {
  if (ensureBootJar.done) return;
  await stageSiteFile('runtime/kubik-boot.jar', BOOT_JAR);
  ensureBootJar.done = true;
}

let toolCounter = 0;

/**
 * Runs a kubik.Boot tool command and returns its JSON result.
 * The command's last argument is the result file, added here.
 */
export async function runTool(command, ...args) {
  await initJava();
  await ensureBootJar();
  const result = `/files/kubik/tmp/result-${Date.now()}-${toolCounter++}.json`;
  await globalThis.cheerpjRunMain(BOOT_CLASS, BOOT_JAR, command, ...args, result);
  const bytes = await readFile(result);
  if (!bytes) throw new Error(`Java-помощник не ответил (${command})`);
  const json = JSON.parse(new TextDecoder().decode(bytes));
  if (!json.ok) throw new Error(json.message || `Ошибка: ${command}`);
  return json.data;
}

export function instanceHome(instanceId) {
  return `/files/kubik/i/${instanceId}`;
}
