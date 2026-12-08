/* CareerVault — EDIT MODE: record lists and dynamic data-entry forms */
(function () {
  'use strict';
  const CV = window.CV;
  const U = CV.util;
  const D = CV.data;

  const listState = { query: '', sort: 'date-desc', status: '' };

  const addLabel = (form) => (form.kind === 'employment' ? 'Add new position' : 'Add new entry');

  function sectionNav(activeId) {
    const forms = D.editableForms();
    return `
      <nav class="panel edit-nav" aria-label="Sections">
        <h2 class="panel-title">Sections</h2>
        <ul>${forms.map((f) => `
          <li><a href="#/update/${f.id}" class="${f.id === activeId ? 'active' : ''}" ${f.id === activeId ? 'aria-current="page"' : ''}>
            <span>${U.esc(f.name)}${f.status !== 'final' ? ' <span class="badge badge-neutral badge-xs">Draft form</span>' : ''}</span>
            <span class="count-pill">${D.recordsFor(f.id).length}</span></a></li>`).join('')}</ul>
        <a class="btn btn-ghost btn-sm btn-block" href="#/build">${U.icon('build')} Design forms</a>
      </nav>`;
  }

  function renderHome(main) {
    const forms = D.editableForms();
    if (forms.length) { location.replace(`#/update/${forms[0].id}`); return; }
    const drafts = D.forms.length;
    main.innerHTML = `
      <div class="page">
        <header class="page-head"><div><span class="mode-badge">Update mode</span><h1>Data entry</h1>
          <p class="muted">Enter and maintain your career information using the forms you designed.</p></div></header>
        <div class="empty-state panel">
          <div class="empty-icon">${U.icon('edit')}</div>
          <h2>No finalized forms yet</h2>
          <p class="muted">${drafts ? 'You have draft forms. Finalize one in Build Mode to start entering data.' : 'Create a section in Build Mode, finalize it, and it will appear here.'}</p>
          <a class="btn btn-primary" href="#/build">${U.icon('build')} Go to Build Mode</a>
        </div>
      </div>`;
  }

  /* ---------- Record list ---------- */
  function renderList(main, formId) {
    const form = D.getForm(formId);
    if (!form) { renderHome(main); return; }
    const canAdd = form.status === 'final';
    main.innerHTML = `
      <div class="page edit-layout">
        ${sectionNav(form.id)}
        <section class="edit-main">
          <header class="page-head">
            <div><span class="mode-badge">Update mode</span><h1>${U.esc(form.name)}</h1>
              ${form.description ? `<p class="muted">${U.esc(form.description)}</p>` : ''}</div>
            <div class="page-actions">
              ${canAdd ? `<a class="btn btn-primary" href="#/update/${form.id}/new" data-testid="add-record">${U.icon('plus')} ${addLabel(form)}</a>` : ''}
            </div>
          </header>
          ${!canAdd ? `<div class="notice notice-warn">${U.icon('alert')} This form is a draft. Existing records can still be edited, but new ones can be added only after you <a href="#/build/${form.id}">finalize the form</a>.</div>` : ''}
          <div class="toolbar">
            <label class="search-box">${U.icon('search')}<span class="sr-only">Search records</span>
              <input type="search" class="input" id="rec-search" placeholder="Search records…" value="${U.esc(listState.query)}"></label>
            <label class="sr-only" for="rec-sort">Sort</label>
            <select class="input input-auto" id="rec-sort">
              <option value="date-desc">Date — newest first</option>
              <option value="date-asc">Date — oldest first</option>
              <option value="updated">Recently updated</option>
              <option value="title">Title A–Z</option>
            </select>
            <label class="sr-only" for="rec-status">Status</label>
            <select class="input input-auto" id="rec-status">
              <option value="">All records</option>
              <option value="complete">Saved</option>
              <option value="draft">Drafts</option>
            </select>
          </div>
          <div class="record-list" id="rec-list"></div>
        </section>
      </div>`;
    const listEl = main.querySelector('#rec-list');
    main.querySelector('#rec-sort').value = listState.sort;
    main.querySelector('#rec-status').value = listState.status;

    const draw = () => {
      const all = D.recordsFor(form.id);
      const q = listState.query.trim().toLowerCase();
      let recs = all.filter((r) => (!listState.status || r.status === listState.status) && (!q || D.recordText(r, form).includes(q)));
      recs = D.sortRecords(recs, form, listState.sort);
      if (!all.length) {
        listEl.innerHTML = `<div class="empty-state panel compact"><h2>No records yet</h2><p class="muted">Each entry is stored as an independent record.</p>
          ${canAdd ? `<a class="btn btn-primary" href="#/update/${form.id}/new">${U.icon('plus')} ${addLabel(form)}</a>` : ''}</div>`;
        return;
      }
      if (!recs.length) { listEl.innerHTML = '<p class="muted empty-line">No records match your search or filter.</p>'; return; }
      listEl.innerHTML = `<p class="muted small list-count">${U.plural(recs.length, 'record')}${recs.length !== all.length ? ` of ${all.length}` : ''}</p>` + recs.map((r) => {
        const sub = [D.recordSubtitle(r, form), D.recordPeriod(r, form)].filter(Boolean).join(' · ');
        return `
          <article class="record-row" data-id="${r.id}">
            <a class="record-row-main" href="#/update/${form.id}/${r.id}">
              <h3>${U.esc(D.recordTitle(r, form))}</h3>
              ${sub ? `<p class="muted">${U.esc(sub)}</p>` : ''}
            </a>
            <div class="record-row-side">
              ${r.status === 'draft' ? '<span class="badge badge-warn">Draft</span>' : ''}
              <span class="muted small" title="${U.esc(U.formatDateTime(r.updatedAt))}">Updated ${U.relativeTime(r.updatedAt)}</span>
              <div class="btn-row">
                <a class="btn btn-sm" href="#/update/${form.id}/${r.id}">${U.icon('edit')} Update</a>
                <button type="button" class="btn btn-sm btn-ghost" data-act="dup" title="Duplicate record">${U.icon('copy')}<span class="sr-only">Duplicate</span></button>
                <button type="button" class="btn btn-sm btn-ghost danger" data-act="del" title="Delete record">${U.icon('trash')}<span class="sr-only">Delete</span></button>
              </div>
            </div>
          </article>`;
      }).join('');
    };
    draw();

    const search = main.querySelector('#rec-search');
    search.addEventListener('input', U.debounce(() => { listState.query = search.value; draw(); }, 150));
    main.querySelector('#rec-sort').addEventListener('change', (e) => { listState.sort = e.target.value; draw(); });
    main.querySelector('#rec-status').addEventListener('change', (e) => { listState.status = e.target.value; draw(); });
    listEl.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = b.closest('[data-id]').dataset.id;
      const rec = D.getRecord(id);
      if (b.dataset.act === 'dup') {
        const copy = await D.duplicateRecord(id);
        U.toast('Record duplicated as a draft', 'success');
        location.hash = `#/update/${form.id}/${copy.id}`;
      }
      if (b.dataset.act === 'del') {
        const ok = await U.confirm({
          title: 'Delete record?',
          message: `<p>Permanently delete <strong>${U.esc(D.recordTitle(rec, form))}</strong>?</p><p class="muted small">This cannot be undone unless you restore a backup or snapshot.</p>`,
          confirmLabel: 'Delete record', danger: true,
        });
        if (!ok) return;
        await D.deleteRecord(id);
        U.toast('Record deleted');
        draw();
        const pill = main.querySelector('.edit-nav a.active .count-pill');
        if (pill) pill.textContent = D.recordsFor(form.id).length;
      }
    });
  }

  /* ---------- Record editor ---------- */
  function renderEditor(main, formId, recordId) {
    const form = D.getForm(formId);
    if (!form) { renderHome(main); return; }
    const isNew = recordId === 'new';
    if (isNew && form.status !== 'final') { location.replace(`#/update/${form.id}`); return; }
    const existing = isNew ? null : D.getRecord(recordId);
    if (!isNew && (!existing || existing.formId !== form.id)) {
      main.innerHTML = `<div class="page"><div class="empty-state panel"><h2>Record not found</h2><p class="muted">It may have been deleted.</p><a class="btn" href="#/update/${form.id}">Back to ${U.esc(form.name)}</a></div></div>`;
      return;
    }
    let rec = isNew ? D.newRecord(form.id) : U.clone(existing);
    let persisted = !isNew;
    CV.app.isEditing = true;

    main.innerHTML = `
      <div class="page page-narrow editor-page">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="#/update">Update</a><span>/</span><a href="#/update/${form.id}">${U.esc(form.name)}</a><span>/</span><span class="crumb-current"></span></nav>
        <header class="page-head">
          <div>
            <span class="mode-badge">Update mode</span>
            <h1 class="editor-title"></h1>
            <div class="editor-meta"><span class="badge editor-status"></span><span class="save-state muted small" aria-live="polite"></span></div>
          </div>
          <div class="page-actions editor-actions"></div>
        </header>
        <div class="panel form-panel"><div class="form-host"></div></div>
        <div class="archived-host"></div>
        <div class="editor-footer">
          <a class="btn btn-ghost" href="#/update/${form.id}">${U.icon('chevron-left')} Back to list</a>
          <span class="spacer"></span>
          <button type="button" class="btn" data-act="draft">Save as draft</button>
          <button type="button" class="btn btn-primary" data-act="save">${U.icon('check')} Save record</button>
        </div>
      </div>`;

    const $ = (s) => main.querySelector(s);
    const saveState = $('.save-state');
    const titleField = D.titleFieldId(form);

    const updateHeader = () => {
      const liveTitle = titleField && !D.isEmpty(rec.values[titleField]) ? String(rec.values[titleField]) : '';
      $('.editor-title').textContent = liveTitle || (persisted ? 'Untitled entry' : `New ${form.kind === 'employment' ? 'position' : 'entry'}`);
      $('.crumb-current').textContent = persisted ? (liveTitle || 'Untitled entry') : 'New';
      const b = $('.editor-status');
      b.textContent = !persisted ? 'Not saved yet' : rec.status === 'complete' ? 'Saved' : 'Draft';
      b.className = `badge editor-status ${!persisted ? 'badge-neutral' : rec.status === 'complete' ? 'badge-success' : 'badge-warn'}`;
      $('.editor-actions').innerHTML = persisted ? `
        <button type="button" class="btn btn-sm" data-act="dup">${U.icon('copy')} Duplicate</button>
        <button type="button" class="btn btn-sm btn-ghost danger" data-act="del">${U.icon('trash')} Delete</button>` : '';
    };

    const api = CV.renderer.render($('.form-host'), form, rec.values, {
      onChange: (fid) => {
        saveState.textContent = 'Unsaved changes…';
        autosave();
        if (fid === titleField) { collect(); updateHeader(); }
      },
    });

    const collect = () => { rec.values = Object.assign({}, rec.values, api.getValues()); };
    const hasAnyValue = () => Object.values(rec.values).some((v) => !D.isEmpty(v));

    const persist = async (status) => {
      if (status) rec.status = status;
      const saved = await D.saveRecord(rec);
      rec.updatedAt = saved.updatedAt;
      rec.fieldMeta = saved.fieldMeta;
      if (!persisted) {
        persisted = true;
        history.replaceState(null, '', `#/update/${form.id}/${rec.id}`);
      }
      updateHeader();
    };

    const autosave = U.debounce(async () => {
      collect();
      if (!persisted && !hasAnyValue()) { saveState.textContent = ''; return; }
      try {
        await persist();
        saveState.textContent = `Autosaved at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      } catch (err) {
        saveState.textContent = 'Autosave failed';
        U.toast(`Autosave failed: ${err.message}`, 'error', 5000);
      }
    }, 700);

    const onHide = () => { autosave.flush(); };
    const onBeforeUnload = (e) => { if (autosave.pending()) { autosave.flush(); e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onHide);
    CV.app.setCleanup(async () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      await autosave.flush();
    });

    function renderArchived() {
      const host = $('.archived-host');
      const known = new Set(form.fields.map((f) => f.id));
      const keys = Object.keys(rec.values).filter((k) => !known.has(k) && !D.isEmpty(rec.values[k]));
      if (!keys.length) { host.innerHTML = ''; return; }
      host.innerHTML = `
        <div class="panel archived-data">
          <h2 class="panel-title">${U.icon('archive')} Data from removed fields</h2>
          <p class="muted small">These fields were removed from the form, but their data is kept safely. Restore a field in Build Mode to edit it again, or discard the data here.</p>
          <dl>${keys.map((k) => {
            const meta = form.archivedFields.find((a) => a.id === k) || rec.fieldMeta[k] || { label: 'Removed field', type: Array.isArray(rec.values[k]) ? 'repeat' : 'text' };
            return `<div class="archived-item"><dt>${U.esc(meta.label)}</dt><dd><span class="pre">${U.esc(D.valueToText(rec.values[k], meta))}</span>
              <button type="button" class="btn btn-sm btn-ghost danger" data-discard="${U.esc(k)}">Discard</button></dd></div>`;
          }).join('')}</dl>
        </div>`;
    }

    main.querySelector('.editor-page').addEventListener('click', async (e) => {
      const disc = e.target.closest('[data-discard]');
      if (disc) {
        const ok = await U.confirm({ title: 'Discard archived data?', message: '<p>This removes the value from this record permanently.</p>', confirmLabel: 'Discard', danger: true });
        if (!ok) return;
        collect();
        delete rec.values[disc.dataset.discard];
        await persist();
        renderArchived();
        return;
      }
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'save') {
        autosave.cancel();
        collect();
        const errors = api.validate();
        if (errors.length) {
          U.toast(`Please fix ${U.plural(errors.length, 'field')} before saving`, 'error');
          return;
        }
        await persist('complete');
        U.toast('Record saved', 'success');
        location.hash = `#/update/${form.id}`;
      }
      if (act === 'draft') {
        autosave.cancel();
        collect();
        if (!persisted && !hasAnyValue()) { U.toast('Nothing to save yet'); return; }
        await persist('draft');
        saveState.textContent = 'Draft saved';
        U.toast('Draft saved', 'success');
      }
      if (act === 'dup') {
        autosave.cancel();
        collect();
        await persist();
        const copy = await D.duplicateRecord(rec.id);
        U.toast('Duplicated — you are now editing the copy', 'success');
        location.hash = `#/update/${form.id}/${copy.id}`;
      }
      if (act === 'del') {
        const ok = await U.confirm({
          title: 'Delete record?',
          message: `<p>Permanently delete <strong>${U.esc(D.recordTitle(rec, form))}</strong>?</p>`,
          confirmLabel: 'Delete record', danger: true,
        });
        if (!ok) return;
        autosave.cancel();
        await D.deleteRecord(rec.id);
        persisted = false;
        rec.values = {};
        U.toast('Record deleted');
        location.hash = `#/update/${form.id}`;
      }
    });

    updateHeader();
    renderArchived();
    if (form.status !== 'final') {
      $('.form-panel').insertAdjacentHTML('beforebegin', `<div class="notice notice-warn">${U.icon('alert')} This form is currently a draft in Build Mode. You can still edit this record.</div>`);
    }
    const first = $('.form-host .input, .form-host [contenteditable]');
    if (first && isNew) first.focus();
  }

  CV.edit = { renderHome, renderList, renderEditor, addLabel };
})();
