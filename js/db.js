// Residency Log — on-device storage (IndexedDB). Schema is shared with Design 1 (/v1/), so both read the same data.
// Never bump the version: Design 1 opens version 1 and would fail on a newer one.
let dbp;
function open() {
  return dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('residency-log', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      if (!d.objectStoreNames.contains('acts')) d.createObjectStore('acts', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Database blocked'));
  });
}
export async function tx(store, mode, fn) {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store); let out;
    const r = fn(s); if (r) r.onsuccess = () => (out = r.result);
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
}
export const kvGet = k => tx('kv', 'readonly', s => s.get(k));
export const kvSet = (k, v) => tx('kv', 'readwrite', s => s.put(v, k));
export const all = st => tx(st, 'readonly', s => s.getAll());
export const put = (st, v) => tx(st, 'readwrite', s => s.put(v));
export const del = (st, k) => tx(st, 'readwrite', s => s.delete(k));
export const clear = st => tx(st, 'readwrite', s => s.clear());
