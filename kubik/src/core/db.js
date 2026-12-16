// IndexedDB storage for the launcher: instances, uploaded content, cached game files, settings.
// Everything stays in this browser on this device.

const DB_NAME = 'kubik';
const DB_VERSION = 1;
let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('instances')) db.createObjectStore('instances', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('files')) {
        const files = db.createObjectStore('files', { keyPath: 'id' });
        files.createIndex('byInstance', 'instanceId');
      }
      if (!db.objectStoreNames.contains('cache')) db.createObjectStore('cache');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function wrap(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function store(name, mode = 'readonly') {
  const db = await open();
  return db.transaction(name, mode).objectStore(name);
}

export async function get(name, key) {
  return wrap((await store(name)).get(key));
}

export async function put(name, value, key) {
  return wrap((await store(name, 'readwrite')).put(value, key));
}

export async function del(name, key) {
  return wrap((await store(name, 'readwrite')).delete(key));
}

export async function all(name) {
  return wrap((await store(name)).getAll());
}

export async function byIndex(name, index, value) {
  return wrap((await store(name)).index(index).getAll(value));
}

export async function estimate() {
  try {
    return await navigator.storage?.estimate?.();
  } catch {
    return null;
  }
}

export async function persist() {
  try {
    return await navigator.storage?.persist?.();
  } catch {
    return false;
  }
}
