/** Minimal IndexedDB key/value helpers for the service worker. */
const DB_NAME = "neurolearn";
const STORES = ["files"] as const;
type Store = (typeof STORES)[number];

let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function idbPut(store: Store, key: string, value: unknown) {
  const tx = (await open()).transaction(store, "readwrite");
  tx.objectStore(store).put(value, key);
  await done(tx);
}

export async function idbDelete(store: Store, key: string) {
  const tx = (await open()).transaction(store, "readwrite");
  tx.objectStore(store).delete(key);
  await done(tx);
}

export async function idbGetAll<T>(store: Store): Promise<{ key: string; value: T }[]> {
  const tx = (await open()).transaction(store, "readonly");
  const os = tx.objectStore(store);
  const [keys, values] = await Promise.all([
    new Promise<IDBValidKey[]>((res, rej) => {
      const r = os.getAllKeys();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }),
    new Promise<T[]>((res, rej) => {
      const r = os.getAll();
      r.onsuccess = () => res(r.result as T[]);
      r.onerror = () => rej(r.error);
    }),
  ]);
  return keys.map((k, i) => ({ key: String(k), value: values[i] }));
}

/** Deletes everything (used by "Alle Daten löschen" in the browser version). */
export async function idbClear() {
  const db = await open();
  const tx = db.transaction([...STORES], "readwrite");
  for (const s of STORES) tx.objectStore(s).clear();
  await done(tx);
}
