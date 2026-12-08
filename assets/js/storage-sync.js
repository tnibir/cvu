/* CareerVault — storage protection
 *  1. Persistent storage: asks the browser not to evict this site's data.
 *  2. Data file: (Chrome / Edge on desktop) automatically mirrors the whole database to a
 *     JSON file on the computer after every change, so data survives the browser clearing
 *     its storage. The file can be opened again to restore everything.
 *  3. Health check: detects private windows, in-app browsers and non-persistent storage so
 *     the app can warn before data is lost.
 *  4. Installable app (PWA) support.
 */
(function () {
  'use strict';
  const CV = window.CV;
  const U = CV.util;
  const DB = CV.db;

  const S = (CV.storage = { status: 'off', fileName: '', lastWrite: null, lastError: '' });
  const fsSupported = typeof window.showSaveFilePicker === 'function' && window.isSecureContext;
  S.fileSupported = fsSupported;
  let handle = null;
  let writing = Promise.resolve();
  const listeners = new Set();
  S.onStatus = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  const emit = () => listeners.forEach((fn) => { try { fn(S.status); } catch (e) { console.error(e); } });

  const JSON_TYPES = [{ description: 'CareerVault data', accept: { 'application/json': ['.json'] } }];

  /* ---------- 1. Persistent storage ---------- */
  S.isPersisted = async () => {
    try { return !!(navigator.storage && navigator.storage.persisted && await navigator.storage.persisted()); } catch (e) { return false; }
  };
  let askedPersist = false;
  S.ensurePersisted = async () => {
    if (askedPersist || !navigator.storage || !navigator.storage.persist) return S.isPersisted();
    askedPersist = true;
    try {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    } catch (e) { return false; }
  };

  /* ---------- 3. Health check ---------- */
  S.health = async () => {
    const ua = navigator.userAgent || '';
    const inApp = /FBAN|FBAV|FB_IAB|Instagram|Messenger|MessengerLite|Line\/|LinkedInApp|Snapchat|TikTok|musical_ly|Twitter|; wv\)/i.test(ua);
    const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const safari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    let quota = null;
    let usage = null;
    try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); quota = e.quota; usage = e.usage; } } catch (e) { /* ignore */ }
    const persisted = await S.isPersisted();
    // Private / incognito windows usually report a small quota (well under 1 GB).
    const likelyPrivate = quota !== null && quota < 300 * 1024 * 1024;
    return { inApp, ios, safari, standalone, persisted, quota, usage, likelyPrivate, fileLinked: S.status === 'linked', fileSupported: fsSupported, address: location.origin + location.pathname };
  };

  /* ---------- 2. Data file ---------- */
  async function setHandle(h) {
    handle = h;
    S.fileName = h ? h.name : '';
    if (h) await DB.put('settings', { key: 'syncHandle', value: h });
    else await DB.delete('settings', 'syncHandle');
  }

  S.init = async () => {
    if (!fsSupported) return;
    try {
      const rec = await DB.get('settings', 'syncHandle');
      if (!rec || !rec.value) return;
      handle = rec.value;
      S.fileName = handle.name;
      const p = await handle.queryPermission({ mode: 'readwrite' });
      S.status = p === 'granted' ? 'linked' : 'needs-permission';
      const lw = await DB.get('settings', 'lastFileSyncAt');
      S.lastWrite = lw ? lw.value : null;
    } catch (e) {
      console.warn('Data file unavailable', e);
      S.status = 'error';
      S.lastError = e.message;
    }
    emit();
  };

  async function writeFile() {
    if (!handle || S.status !== 'linked') return;
    // Never replace a file's contents with an empty database (e.g. right after erasing).
    if (!CV.data.forms.length && !CV.data.records.length) return;
    const data = JSON.stringify(Object.assign(CV.data.exportData(), { note: 'CareerVault automatic data file — open it from Settings → Data file to restore.' }), null, 2);
    try {
      const w = await handle.createWritable();
      await w.write(data);
      await w.close();
      S.lastWrite = U.now();
      S.lastError = '';
      await DB.put('settings', { key: 'lastFileSyncAt', value: S.lastWrite });
    } catch (e) {
      console.error('Data file write failed', e);
      S.lastError = e.message;
      if (e.name === 'NotAllowedError' || e.name === 'SecurityError') S.status = 'needs-permission';
      else S.status = 'error';
    }
    emit();
  }
  S.writeNow = () => { writing = writing.then(writeFile, writeFile); return writing; };
  const scheduled = U.debounce(() => S.writeNow(), 1200);
  /** Called by the data manager after every change. */
  S.changed = () => {
    if (S.status === 'linked') scheduled();
    S.ensurePersisted();
  };
  S.flush = () => scheduled.flush();

  async function readCareerVaultFile(h) {
    try {
      const file = await h.getFile();
      if (!file.size) return null;
      const obj = JSON.parse(await file.text());
      return obj && obj.app === CV.data.APP_ID ? obj : null;
    } catch (e) { return null; }
  }

  /** Choose (or create) the file to keep the data in. Returns true when linked. */
  S.link = async () => {
    let h;
    try {
      h = await window.showSaveFilePicker({ suggestedName: 'careervault-data.json', types: JSON_TYPES });
    } catch (e) { if (e.name === 'AbortError') return false; throw e; }
    // If the chosen file already holds CareerVault data, never overwrite it silently.
    const existing = await readCareerVaultFile(h);
    if (existing && existing.records && existing.records.length) {
      const choice = await U.modal({
        title: 'This file already contains data',
        body: `<p><strong>${U.esc(h.name)}</strong> holds ${U.plural(existing.forms.length, 'section')} and ${U.plural(existing.records.length, 'record')}${existing.exportedAt ? `, saved ${U.esc(U.formatDateTime(existing.exportedAt))}` : ''}.</p>
          <p>This browser currently has ${U.plural(CV.data.forms.length, 'section')} and ${U.plural(CV.data.records.length, 'record')}.</p>`,
        actions: [
          { label: 'Cancel', value: null },
          { label: 'Overwrite file with this browser’s data', value: 'overwrite', variant: 'btn-danger' },
          { label: 'Load data from the file', value: 'load', variant: 'btn-primary', primary: true },
        ],
      });
      if (!choice) return false;
      if (choice === 'load') {
        const v = CV.data.validateImport(existing);
        if (!v.ok) { U.toast('The file could not be read as a valid backup', 'error', 5000); return false; }
        await setHandle(h);
        S.status = 'linked';
        await CV.data.importData(existing, 'replace');
        emit();
        return true;
      }
    }
    await setHandle(h);
    S.status = 'linked';
    await S.writeNow();
    S.ensurePersisted();
    return true;
  };

  /** Re-grant permission after a browser restart (needs a click). */
  S.reconnect = async () => {
    if (!handle) return false;
    try {
      const p = await handle.requestPermission({ mode: 'readwrite' });
      S.status = p === 'granted' ? 'linked' : 'needs-permission';
    } catch (e) { S.status = 'error'; S.lastError = e.message; }
    emit();
    if (S.status === 'linked') {
      // If the browser lost its data but the file still has it, offer to restore.
      const obj = await readCareerVaultFile(handle);
      if (obj && obj.records && obj.records.length && !CV.data.records.length) {
        const ok = await U.confirm({ title: 'Restore from your data file?', message: `<p>This browser has no records, but <strong>${U.esc(handle.name)}</strong> has ${U.plural(obj.records.length, 'record')}. Restore them?</p>`, confirmLabel: 'Restore' });
        if (ok) { await CV.data.importData(obj, 'replace'); return true; }
      }
      await S.writeNow();
    }
    return S.status === 'linked';
  };

  /** Open an existing data file / backup, load it and keep saving to it. */
  S.openFile = async () => {
    let h;
    try {
      [h] = await window.showOpenFilePicker({ types: JSON_TYPES, multiple: false });
    } catch (e) { if (e.name === 'AbortError') return false; throw e; }
    const obj = await readCareerVaultFile(h);
    const v = obj ? CV.data.validateImport(obj) : { ok: false };
    if (!v.ok) { U.toast('That file is not a valid CareerVault data file', 'error', 5000); return false; }
    const ok = await U.confirm({
      title: 'Load this data file?',
      message: `<p><strong>${U.esc(h.name)}</strong> contains ${U.plural(v.summary.forms, 'section')} and ${U.plural(v.summary.records, 'record')}. It will replace the data in this browser (a snapshot is saved first), and future changes will be saved back to this file.</p>`,
      confirmLabel: 'Load and keep saving to it',
    });
    if (!ok) return false;
    const p = await h.requestPermission({ mode: 'readwrite' });
    await CV.data.importData(obj, 'replace');
    if (p === 'granted') { await setHandle(h); S.status = 'linked'; S.ensurePersisted(); }
    emit();
    return true;
  };

  S.unlink = async () => { await setHandle(null); S.status = 'off'; S.lastWrite = null; emit(); };

  /* ---------- 4. Installable app ---------- */
  let installEvent = null;
  S.canInstall = () => !!installEvent;
  S.install = async () => {
    if (!installEvent) return false;
    installEvent.prompt();
    const r = await installEvent.userChoice;
    installEvent = null;
    emit();
    return r.outcome === 'accepted';
  };
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; emit(); });
  window.addEventListener('appinstalled', () => { installEvent = null; S.ensurePersisted(); emit(); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker not registered', e)); });
  }

  window.addEventListener('pagehide', () => { S.flush(); });
})();
