/* CareerVault — IndexedDB wrapper
 * Stores:
 *   forms     – form/section definitions (fields are dynamic JSON, no schema changes needed)
 *   records   – career records, indexed by formId; values keyed by field id
 *   settings  – small key/value app settings
 *   snapshots – automatic internal backups
 */
(function () {
  'use strict';
  const CV = (window.CV = window.CV || {});
  const DB_NAME = 'careervault';
  const DB_VERSION = 1;
  let dbPromise = null;

  const reqP = (r) => new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const txDone = (t) => new Promise((res, rej) => {
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('Transaction aborted'));
  });

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window) || !window.indexedDB) {
        reject(new Error('IndexedDB is not available in this browser (private browsing can disable it).'));
        return;
      }
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('forms')) db.createObjectStore('forms', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('records')) {
          const s = db.createObjectStore('records', { keyPath: 'id' });
          s.createIndex('formId', 'formId', { unique: false });
        }
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('snapshots')) db.createObjectStore('snapshots', { keyPath: 'id' });
      };
      r.onsuccess = () => {
        const db = r.result;
        db.onversionchange = () => { db.close(); location.reload(); };
        resolve(db);
      };
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('The database is blocked by another open CareerVault tab. Close other tabs and reload.'));
    });
    dbPromise.catch(() => { dbPromise = null; });
    return dbPromise;
  }

  CV.db = {
    open,
    async getAll(store) {
      const db = await open();
      return reqP(db.transaction(store).objectStore(store).getAll());
    },
    async get(store, key) {
      const db = await open();
      return reqP(db.transaction(store).objectStore(store).get(key));
    },
    async put(store, value) {
      const db = await open();
      const t = db.transaction(store, 'readwrite');
      t.objectStore(store).put(value);
      await txDone(t);
      return value;
    },
    async putMany(store, values) {
      const db = await open();
      const t = db.transaction(store, 'readwrite');
      const s = t.objectStore(store);
      values.forEach((v) => s.put(v));
      await txDone(t);
    },
    async delete(store, key) {
      const db = await open();
      const t = db.transaction(store, 'readwrite');
      t.objectStore(store).delete(key);
      await txDone(t);
    },
    async deleteMany(store, keys) {
      const db = await open();
      const t = db.transaction(store, 'readwrite');
      const s = t.objectStore(store);
      keys.forEach((k) => s.delete(k));
      await txDone(t);
    },
    /** Atomically delete a form and all its records. */
    async deleteFormCascade(formId, recordIds) {
      const db = await open();
      const t = db.transaction(['forms', 'records'], 'readwrite');
      t.objectStore('forms').delete(formId);
      const rs = t.objectStore('records');
      recordIds.forEach((id) => rs.delete(id));
      await txDone(t);
    },
    /** Atomically replace all forms and records (used by import / restore). */
    async replaceAll({ forms = [], records = [] }) {
      const db = await open();
      const t = db.transaction(['forms', 'records'], 'readwrite');
      const fs = t.objectStore('forms');
      const rs = t.objectStore('records');
      fs.clear();
      rs.clear();
      forms.forEach((f) => fs.put(f));
      records.forEach((r) => rs.put(r));
      await txDone(t);
    },
    async clear(store) {
      const db = await open();
      const t = db.transaction(store, 'readwrite');
      t.objectStore(store).clear();
      await txDone(t);
    },
  };
})();
