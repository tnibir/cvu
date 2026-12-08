/* CareerVault — app shell: hash router, dashboard, settings, theme */
(function () {
  'use strict';
  const CV = window.CV;
  const U = CV.util;
  const D = CV.data;
  const App = (CV.app = { isEditing: false });
  const VERSION = '1.0.0';

  let cleanup = null;
  App.setCleanup = (fn) => { cleanup = fn; };
  const main = () => document.getElementById('main');

  /* ---------- Theme ---------- */
  App.getThemePref = () => { try { return localStorage.getItem('cv-theme') || 'light'; } catch (e) { return 'light'; } };
  App.applyTheme = (pref) => {
    try { localStorage.setItem('cv-theme', pref); } catch (e) { /* ignore */ }
    const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const lbl = document.querySelector('.theme-label');
    if (lbl) lbl.textContent = dark ? 'Light mode' : 'Dark mode';
  };

  /* ---------- Router ---------- */
  const routes = [
    [/^#\/dashboard$/, 'dashboard', (m, el) => renderDashboard(el)],
    [/^#\/build$/, 'build', (m, el) => CV.builder.renderList(el)],
    [/^#\/build\/new$/, 'build', (m, el) => { CV.builder.renderList(el); CV.builder.newSectionDialog(); }],
    [/^#\/build\/([\w-]+)$/, 'build', (m, el) => CV.builder.renderEditor(el, m[1])],
    [/^#\/update$/, 'update', (m, el) => CV.edit.renderHome(el)],
    [/^#\/update\/([\w-]+)$/, 'update', (m, el) => CV.edit.renderList(el, m[1])],
    [/^#\/update\/([\w-]+)\/([\w-]+)$/, 'update', (m, el) => CV.edit.renderEditor(el, m[1], m[2])],
    [/^#\/view(?:\/([\w-]+))?$/, 'view', (m, el) => CV.view.render(el, m[1])],
    [/^#\/settings$/, 'settings', (m, el) => renderSettings(el)],
    [/^#\/edit(\/.*)?$/, 'update', (m) => { location.replace(`#/update${m[1] || ''}`); }], // old links
  ];

  function setMode(mode) {
    document.body.className = `mode-${mode}`;
    document.querySelectorAll('.nav a[data-nav]').forEach((a) => {
      if (a.dataset.nav === mode) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  async function router() {
    if (cleanup) {
      const fn = cleanup;
      cleanup = null;
      try { await fn(); } catch (e) { console.error(e); }
    }
    App.isEditing = false;
    const hash = location.hash || '#/dashboard';
    const el = main();
    for (const [re, mode, fn] of routes) {
      const m = hash.match(re);
      if (!m) continue;
      setMode(mode);
      window.scrollTo(0, 0);
      try {
        await fn(m, el);
      } catch (e) {
        console.error(e);
        el.innerHTML = `<div class="page"><div class="empty-state panel"><h2>Something went wrong</h2><p class="muted">${U.esc(e.message)}</p><a class="btn" href="#/dashboard">Go to dashboard</a></div></div>`;
      }
      const titles = { dashboard: 'Dashboard', build: 'Build', update: 'Update', view: 'View', settings: 'Settings' };
      document.title = `${titles[mode]} · CareerVault`;
      return;
    }
    location.replace('#/dashboard');
  }
  App.rerender = router;


  /* ---------- Storage warnings ---------- */
  App.renderStorageBanners = async (host) => {
    if (!host) return;
    const S = CV.storage;
    const h = await S.health();
    const out = [];
    if (h.inApp) out.push(`<div class="notice notice-danger">${U.icon('alert')}<span><strong>You are in an in-app browser</strong> (Facebook, Messenger, Instagram…). These browsers usually erase saved data. Open this page in Chrome, Edge or Safari instead.</span></div>`);
    else if (h.likelyPrivate) out.push(`<div class="notice notice-danger">${U.icon('alert')}<span><strong>This looks like a private / incognito window.</strong> Everything you enter is deleted when the window closes. Use a normal window.</span></div>`);
    if (S.status === 'needs-permission') out.push(`<div class="notice notice-warn">${U.icon('alert')}<span>Your data file <strong>${U.esc(S.fileName)}</strong> needs permission again after the browser restarted.</span><button type="button" class="btn btn-sm" data-act="reconnect-file">Reconnect</button></div>`);
    else if (S.status === 'error') out.push(`<div class="notice notice-warn">${U.icon('alert')}<span>Saving to your data file failed${S.lastError ? `: ${U.esc(S.lastError)}` : ''}.</span><a class="btn btn-sm" href="#/settings">Fix</a></div>`);
    else if (S.status !== 'linked' && !h.persisted && D.records.length) {
      out.push(`<div class="notice notice-warn">${U.icon('shield')}<span><strong>Your data is only in this browser and is not protected yet.</strong> Browsers can clear site data on their own. ${S.fileSupported ? 'Turn on automatic saving to a file on your computer.' : 'Install the app and export backups regularly.'}</span><a class="btn btn-sm btn-primary" href="#/settings">Protect my data</a></div>`);
    }
    host.innerHTML = out.join('');
  };

  function updateSidebar() {
    const S = CV.storage;
    const note = document.querySelector('#storage-note span');
    if (note) {
      note.textContent = S.status === 'linked' ? `Auto-saving to ${S.fileName}`
        : S.status === 'needs-permission' ? 'Data file disconnected' : 'Stored only in this browser';
    }
    const ib = document.getElementById('install-btn');
    if (ib) ib.hidden = !S.canInstall();
  }

  /* ---------- Dashboard ---------- */
  async function quickAddPosition() {
    const emp = D.sortedForms().filter((f) => f.kind === 'employment');
    const fin = emp.find((f) => f.status === 'final');
    if (fin) { location.hash = `#/update/${fin.id}/new`; return; }
    if (emp.length) {
      U.toast('Finalize your employment form first', 'info');
      location.hash = `#/build/${emp[0].id}`;
      return;
    }
    const ok = await U.confirm({
      title: 'No employment section yet',
      message: '<p>Create an <strong>Employment History</strong> section from the built-in template? You can customise every field before finalizing it.</p>',
      confirmLabel: 'Create section',
    });
    if (!ok) return;
    const form = CV.builder.formFromTemplate('employment');
    await D.saveForm(form);
    location.hash = `#/build/${form.id}`;
  }

  function renderDashboard(el) {
    const s = D.stats();
    const recent = [...D.records].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
    const forms = D.sortedForms();
    const lastExport = D.settings.lastExportAt;
    const needBackup = D.records.length > 0 && (!lastExport || Date.now() - Date.parse(lastExport) > 14 * 864e5);
    const tile = (label, value, icon, hint = '') => `
      <div class="stat-tile"><div class="stat-icon">${U.icon(icon)}</div><div><div class="stat-value">${value}</div><div class="stat-label">${label}</div>${hint ? `<div class="stat-hint">${hint}</div>` : ''}</div></div>`;

    el.innerHTML = `
      <div class="page">
        <header class="page-head">
          <div><h1>Dashboard</h1><p class="muted">An overview of your career database. Everything is stored locally in this browser.</p></div>
          <div class="page-actions"><button type="button" class="btn" data-act="export">${U.icon('download')} Export backup</button></div>
        </header>
        <div class="storage-banners"></div>
        ${needBackup ? `<div class="notice notice-warn">${U.icon('alert')}<span>${lastExport ? `Your last backup was ${U.relativeTime(lastExport)}.` : 'You have not exported a backup yet.'} Browser storage can be cleared, so export a JSON backup regularly.</span><button type="button" class="btn btn-sm" data-act="export">Export now</button></div>` : ''}
        <section class="stats-grid" aria-label="Statistics">
          ${tile('Employment records', s.employment, 'logo')}
          ${tile('Organizations', s.organizations, 'folder')}
          ${tile('Responsibilities', s.responsibilities, 'check')}
          ${tile('Achievements', s.achievements, 'shield')}
          ${tile('Projects', s.projects, 'build')}
          ${tile('Custom sections', s.sections, 'database', `${U.plural(s.records, 'record')} in total`)}
        </section>
        <div class="dash-grid">
          <section class="panel">
            <h2 class="panel-title">Quick actions</h2>
            <div class="quick-actions">
              <button type="button" class="quick-action qa-build" data-act="new-section">${U.icon('plus')}<span><strong>Create a new section</strong><small>Start from a template or blank</small></span></button>
              <button type="button" class="quick-action qa-edit" data-act="add-position">${U.icon('edit')}<span><strong>Add a new employment position</strong><small>Opens the employment form in Update Mode</small></span></button>
              <a class="quick-action qa-view" href="#/view">${U.icon('eye')}<span><strong>Browse career information</strong><small>Read-only document view</small></span></a>
              <a class="quick-action qa-build" href="#/build">${U.icon('build')}<span><strong>Open the form builder</strong><small>Design sections and fields</small></span></a>
            </div>
          </section>
          <section class="panel">
            <h2 class="panel-title">Recently updated</h2>
            ${recent.length ? `<ul class="recent-list">${recent.map((r) => {
              const f = D.getForm(r.formId);
              if (!f) return '';
              return `<li><a href="#/update/${f.id}/${r.id}"><span class="recent-title">${U.esc(D.recordTitle(r, f))}</span><span class="muted small">${U.esc(f.name)}${r.status === 'draft' ? ' · Draft' : ''}</span></a><span class="muted small nowrap">${U.relativeTime(r.updatedAt)}</span></li>`;
            }).join('')}</ul>` : '<p class="muted">No records yet. Records you add in Update Mode will show up here.</p>'}
          </section>
        </div>
        <section class="panel">
          <div class="panel-title-row"><h2 class="panel-title">Sections</h2><a class="btn btn-sm btn-ghost" href="#/build">Manage</a></div>
          ${forms.length ? `<div class="table-wrap"><table class="table">
            <thead><tr><th>Section</th><th>Status</th><th class="num">Fields</th><th class="num">Records</th><th class="num">Updated</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>${forms.map((f) => `<tr>
              <td><a href="#/build/${f.id}"><strong>${U.esc(f.name)}</strong></a><div class="muted small">${U.esc(CV.KINDS[f.kind] || '')}</div></td>
              <td><span class="badge ${f.status === 'final' ? 'badge-success' : 'badge-neutral'}">${f.status === 'final' ? 'Finalized' : 'Draft'}</span></td>
              <td class="num">${D.dataFields(f).length}</td><td class="num">${D.recordsFor(f.id).length}</td>
              <td class="num muted small">${U.relativeTime(f.updatedAt)}</td>
              <td class="actions"><a class="btn btn-sm btn-ghost" href="#/build/${f.id}">Design</a>${D.editableForms().includes(f) ? `<a class="btn btn-sm btn-ghost" href="#/update/${f.id}">Update data</a>` : ''}${D.recordsFor(f.id).length ? `<a class="btn btn-sm btn-ghost" href="#/view/${f.id}">View</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`
            : `<div class="getting-started">
                <h3>Getting started</h3>
                <ol><li><strong>Build</strong> — create a section (e.g. Employment History) and design its fields.</li>
                <li><strong>Finalize</strong> the form so it becomes available for data entry.</li>
                <li><strong>Edit</strong> — add your positions, responsibilities and achievements.</li>
                <li><strong>View</strong> — read and copy everything in a clean, read-only layout.</li></ol>
                <button type="button" class="btn btn-primary" data-act="new-section">${U.icon('plus')} Create your first section</button></div>`}
        </section>
      </div>`;

    App.renderStorageBanners(el.querySelector('.storage-banners'));
    el.querySelector('.page').addEventListener('click', async (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'reconnect-file') { if (await CV.storage.reconnect()) { U.toast('Data file reconnected', 'success'); router(); } return; }
      if (a.dataset.act === 'export') { await D.exportToFile(); U.toast('Backup downloaded', 'success'); renderDashboard(el); }
      if (a.dataset.act === 'new-section') CV.builder.newSectionDialog();
      if (a.dataset.act === 'add-position') quickAddPosition();
    });
  }

  /* ---------- Settings ---------- */
  async function renderSettings(el) {
    const pref = App.getThemePref();
    el.innerHTML = `
      <div class="page page-narrow">
        <header class="page-head"><div><h1>Settings</h1><p class="muted">Appearance, backups and data safety.</p></div></header>

        <section class="panel settings-block">
          <h2 class="panel-title">Appearance</h2>
          <div class="segmented" role="radiogroup" aria-label="Theme">
            ${['light', 'dark', 'system'].map((t) => `<label class="seg"><input type="radio" name="theme" value="${t}" ${pref === t ? 'checked' : ''}><span>${t[0].toUpperCase() + t.slice(1)}</span></label>`).join('')}
          </div>
        </section>

        <section class="panel settings-block">
          <h2 class="panel-title">${U.icon('download')} Backup &amp; restore</h2>
          <p>Export everything — form definitions and all records — to a single JSON file. Your data lives only in this browser, so keep a recent backup somewhere safe.</p>
          <p class="muted small">Last export: ${D.settings.lastExportAt ? U.formatDateTime(D.settings.lastExportAt) : 'never'} · ${U.plural(D.forms.length, 'section')}, ${U.plural(D.records.length, 'record')}</p>
          <div class="btn-row">
            <button type="button" class="btn btn-primary" data-act="export">${U.icon('download')} Export JSON backup</button>
            <label class="btn file-btn">${U.icon('upload')} Import JSON backup<input type="file" accept="application/json,.json" id="import-file" class="sr-only"></label>
          </div>
        </section>

        <section class="panel settings-block">
          <div class="panel-title-row"><h2 class="panel-title">${U.icon('restore')} Automatic snapshots</h2>
            <button type="button" class="btn btn-sm" data-act="snapshot">Create snapshot now</button></div>
          <p class="muted small">CareerVault keeps up to ${D.MAX_SNAPSHOTS} internal snapshots: one per day, plus one before every import, restore, section deletion, field-type change and erase. They are stored in this browser only — they do not replace exported backups.</p>
          <ul class="snapshot-list" id="snapshot-list"><li class="muted">Loading…</li></ul>
        </section>

        <section class="panel settings-block" id="protect">
          <h2 class="panel-title">${U.icon('shield')} Protect your data</h2>
          <p>CareerVault keeps your data in this browser at <strong class="nowrap">${U.esc(location.origin + location.pathname)}</strong>. Data is tied to this exact address, this browser and this browser profile. Another browser, device, profile or private window will not see it.</p>
          <ul class="health-list" id="health-list"><li class="muted">Checking…</li></ul>
          <div id="file-sync"></div>
        </section>

        <section class="panel settings-block danger-zone">
          <h2 class="panel-title">${U.icon('alert')} Danger zone</h2>
          <p>Erase all sections and records from this browser. A snapshot is taken first so this can be undone from the list above.</p>
          <div class="btn-row">
            <button type="button" class="btn btn-danger" data-act="erase">Erase all data</button>
            <button type="button" class="btn btn-ghost danger" data-act="erase-snapshots">Delete all snapshots</button>
          </div>
        </section>

        <section class="panel settings-block">
          <h2 class="panel-title">About</h2>
          <p class="muted small">CareerVault ${VERSION} · Local-first: no server, no account, no tracking. Data is stored in IndexedDB on this device and is never sent anywhere or committed to Git.</p>
        </section>
      </div>`;

    const snapList = el.querySelector('#snapshot-list');
    const drawSnapshots = async () => {
      const snaps = await D.listSnapshots();
      snapList.innerHTML = snaps.length ? snaps.map((s) => `
        <li data-id="${s.id}">
          <div><strong>${U.esc(U.formatDateTime(s.createdAt))}</strong><div class="muted small">${U.esc(s.reason)} · ${U.plural(s.counts.forms, 'section')}, ${U.plural(s.counts.records, 'record')}</div></div>
          <div class="btn-row"><button type="button" class="btn btn-sm" data-snap="restore">Restore</button>
          <button type="button" class="btn btn-sm btn-ghost" data-snap="download" title="Download as JSON">${U.icon('download')}<span class="sr-only">Download</span></button>
          <button type="button" class="btn btn-sm btn-ghost danger" data-snap="delete" title="Delete snapshot">${U.icon('trash')}<span class="sr-only">Delete</span></button></div>
        </li>`).join('') : '<li class="muted">No snapshots yet. One is created automatically once you have data.</li>';
    };
    drawSnapshots();

    const S = CV.storage;
    const drawProtect = async () => {
      const h = await S.health();
      const row = (state, html) => `<li><span class="${state}">${U.icon(state === 'ok' ? 'check' : state === 'bad' ? 'x' : 'alert')}</span><span>${html}</span></li>`;
      const items = [];
      if (h.inApp) items.push(row('bad', '<strong>In-app browser detected.</strong> Open this page in Chrome, Edge or Safari — in-app browsers erase data.'));
      if (h.likelyPrivate) items.push(row('bad', '<strong>Private / incognito window suspected.</strong> Data is deleted when the window closes.'));
      items.push(h.persisted
        ? row('ok', '<strong>Persistent storage granted.</strong> The browser will not clear this data on its own.')
        : row('warn', `<strong>Persistent storage not granted.</strong> The browser may clear this data under storage pressure${h.safari ? ' — Safari also deletes it after 7 days without a visit unless the app is added to the Home Screen' : ''}. <button type="button" class="btn btn-sm" data-act="persist">Request it</button>`));
      if (h.fileSupported) {
        items.push(S.status === 'linked'
          ? row('ok', `<strong>Automatic data file on.</strong> Every change is saved to <strong>${U.esc(S.fileName)}</strong>${S.lastWrite ? ` (last saved ${U.relativeTime(S.lastWrite)})` : ''}.`)
          : row(S.status === 'needs-permission' ? 'warn' : 'bad', S.status === 'needs-permission' ? `<strong>Data file disconnected.</strong> Click Reconnect to resume saving to ${U.esc(S.fileName)}.` : '<strong>No data file.</strong> Recommended: keep a copy of everything in a file on your computer, saved automatically.'));
      } else {
        items.push(row('warn', '<strong>Automatic data file not available in this browser</strong> (it works in Chrome and Edge on a computer). Export a backup regularly instead.'));
      }
      items.push(h.standalone
        ? row('ok', '<strong>Running as an installed app.</strong>')
        : row('warn', `<strong>Not installed as an app.</strong> Installing makes browsers far less likely to clear your data. ${S.canInstall() ? '<button type="button" class="btn btn-sm" data-act="install">Install app</button>' : h.ios ? 'On iPhone/iPad: Safari → Share → <em>Add to Home Screen</em>.' : 'Use the install icon in the address bar, or the browser menu → <em>Install app</em> / <em>Add to Home screen</em>.'}`));
      if (h.usage !== null) items.push(`<li class="muted small">Using about ${Math.max(1, Math.round(h.usage / 1024))} KB of storage.</li>`);
      el.querySelector('#health-list').innerHTML = items.join('');
      const fs = el.querySelector('#file-sync');
      if (!h.fileSupported) { fs.innerHTML = ''; return; }
      fs.innerHTML = `<div class="btn-row">${S.status === 'linked'
        ? `<button type="button" class="btn btn-sm" data-act="file-save">${U.icon('download')} Save to file now</button><button type="button" class="btn btn-sm btn-ghost" data-act="file-unlink">Stop saving to file</button>`
        : S.status === 'needs-permission'
          ? `<button type="button" class="btn btn-primary btn-sm" data-act="file-reconnect">Reconnect ${U.esc(S.fileName)}</button><button type="button" class="btn btn-sm btn-ghost" data-act="file-unlink">Forget file</button>`
          : `<button type="button" class="btn btn-primary btn-sm" data-act="file-link">${U.icon('download')} Save my data to a file…</button>`}
        <button type="button" class="btn btn-sm" data-act="file-open">${U.icon('upload')} Open a data file…</button></div>
        <p class="muted small" style="margin-top:8px">Tip: save the file inside a Google Drive, OneDrive or Dropbox folder to get an off-device copy too. After a browser restart, Chrome asks for permission again — just click Reconnect.</p>`;
    };
    drawProtect();
    const offStatus = S.onStatus(() => { if (document.body.contains(el.querySelector('#health-list'))) drawProtect(); });
    App.setCleanup(() => offStatus());

    el.querySelectorAll('input[name="theme"]').forEach((r) => r.addEventListener('change', () => App.applyTheme(r.value)));

    el.querySelector('#import-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      let obj;
      try { obj = JSON.parse(await U.readFile(file)); } catch (err) {
        U.toast('That file is not valid JSON', 'error', 4000);
        return;
      }
      const v = D.validateImport(obj);
      if (!v.ok) {
        await U.modal({
          title: 'Cannot import this file',
          body: `<p>The file failed validation:</p><ul class="error-list">${v.errors.map((x) => `<li>${U.esc(x)}</li>`).join('')}</ul><p class="muted small">Your current data has not been changed.</p>`,
          actions: [{ label: 'OK', value: true, variant: 'btn-primary' }],
        });
        return;
      }
      const mode = await U.modal({
        title: 'Import backup',
        body: `<p><strong>${U.esc(file.name)}</strong> contains ${U.plural(v.summary.forms, 'section')} and ${U.plural(v.summary.records, 'record')}${v.summary.exportedAt ? `, exported ${U.esc(U.formatDateTime(v.summary.exportedAt))}` : ''}.</p>
          <fieldset class="radio-cards">
            <label class="radio-card"><input type="radio" name="imode" value="replace" checked><span><strong>Replace all data</strong><small>Your database becomes exactly what is in the file.</small></span></label>
            <label class="radio-card"><input type="radio" name="imode" value="merge"><span><strong>Merge</strong><small>Add items from the file; where both have the same item, keep the most recently updated one.</small></span></label>
          </fieldset>
          <p class="muted small">A snapshot of your current data is saved first.</p>`,
        actions: [{ label: 'Cancel', value: null }, { label: 'Import', variant: 'btn-primary', primary: true, value: (m) => m.querySelector('input[name="imode"]:checked').value }],
      });
      if (!mode) return;
      try {
        await D.importData(obj, mode);
        U.toast(`Imported ${U.plural(v.summary.records, 'record')}`, 'success');
        renderSettings(el);
      } catch (err) {
        U.toast(`Import failed: ${err.message}`, 'error', 5000);
      }
    });

    el.querySelector('.page').addEventListener('click', async (e) => {
      const snapBtn = e.target.closest('[data-snap]');
      if (snapBtn) {
        const id = snapBtn.closest('[data-id]').dataset.id;
        const a = snapBtn.dataset.snap;
        if (a === 'restore') {
          const ok = await U.confirm({ title: 'Restore snapshot?', message: '<p>Your current data will be replaced by this snapshot. A snapshot of the current state is saved first.</p>', confirmLabel: 'Restore' });
          if (!ok) return;
          await D.restoreSnapshot(id);
          U.toast('Snapshot restored', 'success');
          renderSettings(el);
        }
        if (a === 'download') {
          const snap = (await D.listSnapshots()).find((s) => s.id === id);
          U.download(`careervault-snapshot-${snap.createdAt.slice(0, 10)}.json`, JSON.stringify(snap.data, null, 2));
        }
        if (a === 'delete') {
          if (!(await U.confirm({ title: 'Delete snapshot?', message: '<p>This snapshot will be removed.</p>', confirmLabel: 'Delete', danger: true }))) return;
          await D.deleteSnapshot(id);
          drawSnapshots();
        }
        return;
      }
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'export') { await D.exportToFile(); U.toast('Backup downloaded', 'success'); renderSettings(el); }
      if (act === 'snapshot') {
        const s = await D.createSnapshot('Manual snapshot');
        U.toast(s ? 'Snapshot created' : 'Nothing to snapshot yet', s ? 'success' : 'info');
        drawSnapshots();
      }
      if (act === 'persist') {
        const ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false;
        U.toast(ok ? 'Persistent storage granted' : 'The browser declined for now. Chrome usually grants it once the app is installed, bookmarked or used regularly. Firefox shows a prompt.', ok ? 'success' : 'info', 6000);
        drawProtect();
      }
      if (act === 'install') { await S.install(); drawProtect(); }
      try {
        if (act === 'file-link') { if (await S.link()) U.toast(`Saving automatically to ${S.fileName}`, 'success'); drawProtect(); }
        if (act === 'file-open') { if (await S.openFile()) { U.toast('Data loaded from file', 'success'); renderSettings(el); } }
        if (act === 'file-reconnect') { if (await S.reconnect()) U.toast('Data file reconnected', 'success'); drawProtect(); }
        if (act === 'file-save') { await S.writeNow(); U.toast(S.status === 'linked' ? 'Saved to file' : 'Could not save to file', S.status === 'linked' ? 'success' : 'error'); drawProtect(); }
        if (act === 'file-unlink') {
          if (await U.confirm({ title: 'Stop saving to the file?', message: `<p>The file <strong>${U.esc(S.fileName)}</strong> stays on your computer, but CareerVault will stop updating it.</p>`, confirmLabel: 'Stop saving' })) { await S.unlink(); drawProtect(); }
        }
      } catch (err) { U.toast(`File error: ${err.message}`, 'error', 5000); }
      if (act === 'erase') {
        const ok = await U.confirm({
          title: 'Erase all data?',
          message: `<p>This removes <strong>${U.plural(D.forms.length, 'section')}</strong> and <strong>${U.plural(D.records.length, 'record')}</strong> from this browser.</p><p class="muted small">Consider exporting a backup first.</p>`,
          confirmLabel: 'Erase everything', danger: true, requireText: 'ERASE',
        });
        if (!ok) return;
        await D.eraseAll();
        U.toast('All data erased. A snapshot was kept in case you change your mind.');
        renderSettings(el);
      }
      if (act === 'erase-snapshots') {
        const ok = await U.confirm({ title: 'Delete all snapshots?', message: '<p>All internal snapshots will be removed. Exported backup files are not affected.</p>', confirmLabel: 'Delete all', danger: true });
        if (!ok) return;
        await D.deleteAllSnapshots();
        await D.setSetting('lastSnapshotAt', U.now());
        drawSnapshots();
      }
    });
  }

  /* ---------- Boot ---------- */
  async function init() {
    App.applyTheme(App.getThemePref());
    document.getElementById('theme-toggle').addEventListener('click', () => {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      App.applyTheme(dark ? 'light' : 'dark');
      if (location.hash === '#/settings') router();
    });
    try {
      await D.init();
    } catch (e) {
      console.error(e);
      main().innerHTML = `<div class="page"><div class="empty-state panel"><div class="empty-icon">${U.icon('alert')}</div><h2>Storage unavailable</h2>
        <p class="muted">${U.esc(e.message)}</p><p class="muted small">CareerVault stores data in your browser's IndexedDB. Try a normal (non-private) window in a modern browser.</p></div></div>`;
      return;
    }
    await CV.storage.init();
    CV.storage.onStatus(updateSidebar);
    updateSidebar();
    document.getElementById('install-btn').addEventListener('click', () => CV.storage.install());
    D.onChange((src) => {
      if (src !== 'external') return;
      if (App.isEditing) { U.toast('Data was changed in another tab. Reopen this page to see the latest version.', 'info', 5000); return; }
      router();
    });
    window.addEventListener('hashchange', router);
    if (D.records.length || D.forms.length) CV.storage.ensurePersisted();
    router();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
