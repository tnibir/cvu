/* CareerVault — BUILD MODE: section list and form designer */
(function () {
  'use strict';
  const CV = window.CV;
  const U = CV.util;
  const D = CV.data;

  const KINDS = {
    employment: 'Employment history',
    education: 'Academic qualifications',
    training: 'Professional training',
    projects: 'Projects & research',
    publications: 'Publications',
    skills: 'Skills & competencies',
    awards: 'Awards & recognition',
    references: 'Professional references',
    custom: 'Custom section',
  };
  CV.KINDS = KINDS;

  const F = (label, type, extra = {}) => Object.assign({ label, type }, extra);
  const TEMPLATES = {
    employment: {
      name: 'Employment History', kind: 'employment', description: 'Positions held, with responsibilities and achievements.',
      fields: [
        F('Organization', 'text', { required: true, role: 'organization', placeholder: 'e.g. Organization A' }),
        F('Designation', 'text', { required: true, placeholder: 'e.g. Research and Documentation Officer' }),
        F('Start Date', 'date', { precision: 'month', required: true }),
        F('End Date', 'date', { precision: 'month', allowPresent: true }),
        F('Location', 'text', { placeholder: 'City, Country' }),
        F('Employment Type', 'dropdown', { options: ['Full-time', 'Part-time', 'Contract', 'Consultancy', 'Internship', 'Volunteer', 'Freelance'] }),
        F('Brief Description', 'textarea', { placeholder: 'A short overview of the position' }),
        F('Responsibilities', 'repeat', { multiline: true, itemLabel: 'responsibility', viewHeading: 'Key Responsibilities' }),
        F('Achievements', 'repeat', { multiline: true, itemLabel: 'achievement', viewHeading: 'Key Achievements' }),
        F('Additional Information', 'subsection'),
        F('Supervisor', 'text'),
        F('Reason for Leaving', 'textarea'),
        F('Additional Details', 'richtext'),
      ],
      display: { title: 'Designation', subtitle: 'Organization', start: 'Start Date', end: 'End Date', periodLabel: 'Employment Period' },
    },
    education: {
      name: 'Academic Qualifications', kind: 'education', description: 'Degrees, diplomas and certificates.',
      fields: [
        F('Degree / Qualification', 'text', { required: true, placeholder: 'e.g. Master of Social Science' }),
        F('Institution', 'text', { required: true, role: 'organization' }),
        F('Major / Field of Study', 'text'),
        F('Start Year', 'date', { precision: 'year' }),
        F('Completion Year', 'date', { precision: 'year', allowPresent: true }),
        F('Result / Grade', 'text', { placeholder: 'e.g. CGPA 3.75 / 4.00' }),
        F('Location', 'text'),
        F('Thesis / Dissertation', 'textarea'),
        F('Notable Coursework', 'repeat', { multiline: false, itemLabel: 'course', listStyle: 'bulleted' }),
        F('Achievements', 'repeat', { multiline: true, itemLabel: 'achievement' }),
      ],
      display: { title: 'Degree / Qualification', subtitle: 'Institution', start: 'Start Year', end: 'Completion Year', periodLabel: 'Period' },
    },
    training: {
      name: 'Professional Training', kind: 'training', description: 'Courses, workshops and certifications.',
      fields: [
        F('Training Title', 'text', { required: true }),
        F('Provider', 'text'),
        F('Start Date', 'date', { precision: 'day' }),
        F('End Date', 'date', { precision: 'day' }),
        F('Duration', 'text', { placeholder: 'e.g. 5 days / 40 hours' }),
        F('Location', 'text'),
        F('Mode', 'dropdown', { options: ['In-person', 'Online', 'Hybrid'] }),
        F('Certificate Obtained', 'checkbox', { placeholder: 'A certificate was awarded' }),
        F('Certificate Link', 'url'),
        F('Key Learnings', 'repeat', { multiline: true, itemLabel: 'learning' }),
      ],
      display: { title: 'Training Title', subtitle: 'Provider', start: 'Start Date', end: 'End Date', periodLabel: 'Dates' },
    },
    projects: {
      name: 'Projects and Research', kind: 'projects', description: 'Projects, research and assignments.',
      fields: [
        F('Project Title', 'text', { required: true }),
        F('Role', 'text'),
        F('Organization / Client', 'text'),
        F('Start Date', 'date', { precision: 'month' }),
        F('End Date', 'date', { precision: 'month', allowPresent: true }),
        F('Funding / Donor', 'text'),
        F('Summary', 'textarea'),
        F('Key Activities', 'repeat', { multiline: true, itemLabel: 'activity' }),
        F('Outcomes', 'repeat', { multiline: true, itemLabel: 'outcome' }),
        F('Link', 'url'),
      ],
      display: { title: 'Project Title', subtitle: 'Role', start: 'Start Date', end: 'End Date', periodLabel: 'Period' },
    },
    publications: {
      name: 'Publications', kind: 'publications', description: 'Articles, papers, reports and books.',
      fields: [
        F('Title', 'text', { required: true }),
        F('Authors', 'text'),
        F('Publication / Venue', 'text'),
        F('Publication Date', 'date', { precision: 'month' }),
        F('Type', 'dropdown', { options: ['Journal article', 'Conference paper', 'Book', 'Book chapter', 'Report', 'Policy brief', 'Article', 'Other'] }),
        F('DOI / Link', 'url'),
        F('Abstract', 'textarea'),
      ],
      display: { title: 'Title', subtitle: 'Publication / Venue', start: 'Publication Date', end: '', periodLabel: 'Published' },
    },
    skills: {
      name: 'Skills and Competencies', kind: 'skills', description: 'Skill areas and proficiency.',
      fields: [
        F('Skill Area', 'text', { required: true, placeholder: 'e.g. Research & Documentation' }),
        F('Proficiency', 'dropdown', { options: ['Beginner', 'Intermediate', 'Advanced', 'Expert'] }),
        F('Years of Experience', 'number'),
        F('Skills', 'repeat', { multiline: false, itemLabel: 'skill', listStyle: 'bulleted' }),
        F('Notes', 'textarea'),
      ],
      display: { title: 'Skill Area', subtitle: 'Proficiency', periodLabel: '' },
    },
    awards: {
      name: 'Awards and Recognition', kind: 'awards', description: 'Awards, honours and recognition.',
      fields: [
        F('Award Title', 'text', { required: true }),
        F('Awarding Body', 'text'),
        F('Date', 'date', { precision: 'month' }),
        F('Description', 'textarea'),
        F('Link', 'url'),
      ],
      display: { title: 'Award Title', subtitle: 'Awarding Body', start: 'Date', periodLabel: 'Date' },
    },
    references: {
      name: 'Professional References', kind: 'references', description: 'People who can vouch for your work.',
      fields: [
        F('Name', 'text', { required: true }),
        F('Designation', 'text'),
        F('Organization', 'text'),
        F('Relationship', 'text', { placeholder: 'e.g. Former supervisor' }),
        F('Email', 'text'),
        F('Phone', 'text'),
        F('Notes', 'textarea'),
      ],
      display: { title: 'Name', subtitle: 'Designation', periodLabel: '' },
    },
  };
  CV.TEMPLATES = TEMPLATES;

  function formFromTemplate(key, name) {
    const t = TEMPLATES[key];
    const fields = t ? t.fields.map((f) => CV.newField(f.type, f)) : [];
    const byLabel = (l) => (l && (fields.find((f) => f.label === l) || {}).id) || '';
    const display = t
      ? { titleField: byLabel(t.display.title), subtitleField: byLabel(t.display.subtitle), startField: byLabel(t.display.start), endField: byLabel(t.display.end), periodLabel: t.display.periodLabel || '' }
      : {};
    return D.normalizeForm({
      id: U.uid('form'),
      name: name || (t ? t.name : 'Untitled section'),
      description: t ? t.description : '',
      kind: t ? t.kind : 'custom',
      status: 'draft',
      order: D.forms.length ? Math.max(...D.forms.map((f) => f.order)) + 1 : 0,
      display,
      fields,
    });
  }
  CV.formFromTemplate = formFromTemplate;

  async function newSectionDialog(preset = '') {
    const opts = Object.entries(TEMPLATES).map(([k, t]) => `<option value="${k}">${U.esc(t.name)} template</option>`).join('');
    const result = await U.modal({
      title: 'Create a new section',
      body: `<div class="form-grid">
          <label class="lbl">Start from<select class="input" id="ns-template"><option value="">Blank form</option>${opts}</select></label>
          <label class="lbl">Section name<input class="input" id="ns-name" placeholder="e.g. Employment History" autofocus></label>
          <p class="muted small">Templates are only a starting point — every field can be renamed, removed or reordered afterwards.</p>
        </div>`,
      onOpen: (m) => {
        const sel = m.querySelector('#ns-template');
        const nm = m.querySelector('#ns-name');
        if (preset && TEMPLATES[preset]) { sel.value = preset; nm.value = TEMPLATES[preset].name; }
        sel.addEventListener('change', () => { if (!nm.dataset.touched) nm.value = sel.value ? TEMPLATES[sel.value].name : ''; });
        nm.addEventListener('input', () => { nm.dataset.touched = '1'; nm.classList.remove('invalid'); });
      },
      actions: [
        { label: 'Cancel', value: null },
        {
          label: 'Create section', variant: 'btn-primary', primary: true,
          validate: (m) => {
            const nm = m.querySelector('#ns-name');
            if (!nm.value.trim()) { nm.classList.add('invalid'); nm.focus(); return false; }
            return true;
          },
          value: (m) => ({ template: m.querySelector('#ns-template').value, name: m.querySelector('#ns-name').value.trim() }),
        },
      ],
    });
    if (!result) return null;
    const form = formFromTemplate(result.template, result.name);
    await D.saveForm(form);
    U.toast(`Section “${form.name}” created`, 'success');
    location.hash = `#/build/${form.id}`;
    return form;
  }

  /* ================= Section list ================= */
  function renderList(main) {
    const forms = D.sortedForms();
    main.innerHTML = `
      <div class="page">
        <header class="page-head">
          <div>
            <span class="mode-badge">Build mode</span>
            <h1>Form designer</h1>
            <p class="muted">Design the sections of your career database and the fields each one collects.</p>
          </div>
          <div class="page-actions"><button type="button" class="btn btn-primary" data-act="new">${U.icon('plus')} New section</button></div>
        </header>
        ${forms.length ? `<div class="section-list">${forms.map((f, i) => sectionCard(f, i, forms.length)).join('')}</div>` : `
          <div class="empty-state panel">
            <div class="empty-icon">${U.icon('build')}</div>
            <h2>No sections yet</h2>
            <p class="muted">Create your first section from scratch, or start from a template.</p>
            <div class="template-grid">${Object.entries(TEMPLATES).map(([k, t]) =>
              `<button type="button" class="template-btn" data-template="${k}"><strong>${U.esc(t.name)}</strong><span class="muted small">${t.fields.filter((x) => x.type !== 'subsection').length} fields</span></button>`).join('')}
              <button type="button" class="template-btn" data-act="new"><strong>Blank form</strong><span class="muted small">Start empty</span></button>
            </div>
          </div>`}
      </div>`;

    main.querySelector('.page').addEventListener('click', async (e) => {
      const t = e.target.closest('[data-template]');
      if (t) { await newSectionDialog(t.dataset.template); return; }
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const id = a.dataset.id;
      const act = a.dataset.act;
      if (act === 'new') await newSectionDialog();
      if (act === 'dup') {
        const f = await D.duplicateForm(id);
        U.toast(`Duplicated as “${f.name}” (records are not copied)`, 'success');
        renderList(main);
      }
      if (act === 'up' || act === 'down') { await D.reorderForm(id, act === 'up' ? -1 : 1); renderList(main); }
      if (act === 'del') {
        const f = D.getForm(id);
        const n = D.recordsFor(id).length;
        const ok = await U.confirm({
          title: 'Delete section?',
          message: `<p>This permanently deletes the section <strong>${U.esc(f.name)}</strong>${n ? ` and its <strong>${U.plural(n, 'record')}</strong>` : ''}.</p>
            <p class="muted small">A snapshot is saved first, so you can undo this from Settings → Automatic snapshots.</p>`,
          confirmLabel: 'Delete section', danger: true, requireText: n ? 'DELETE' : null,
        });
        if (!ok) return;
        await D.deleteForm(id);
        U.toast('Section deleted');
        renderList(main);
      }
    });
  }

  function sectionCard(f, i, total) {
    const n = D.recordsFor(f.id).length;
    const fields = D.dataFields(f).length;
    return `
      <article class="section-card">
        <div class="order-btns">
          <button type="button" class="icon-btn" data-act="up" data-id="${f.id}" title="Move up" aria-label="Move ${U.esc(f.name)} up" ${i === 0 ? 'disabled' : ''}>${U.icon('arrow-up')}</button>
          <button type="button" class="icon-btn" data-act="down" data-id="${f.id}" title="Move down" aria-label="Move ${U.esc(f.name)} down" ${i === total - 1 ? 'disabled' : ''}>${U.icon('arrow-down')}</button>
        </div>
        <div class="section-card-main">
          <h3><a href="#/build/${f.id}">${U.esc(f.name)}</a></h3>
          ${f.description ? `<p class="muted">${U.esc(f.description)}</p>` : ''}
          <p class="meta">${U.esc(KINDS[f.kind] || 'Custom section')} · ${U.plural(fields, 'field')} · ${U.plural(n, 'record')} · updated ${U.relativeTime(f.updatedAt)}</p>
        </div>
        <div class="section-card-side">
          <span class="badge ${f.status === 'final' ? 'badge-success' : 'badge-neutral'}">${f.status === 'final' ? 'Finalized' : 'Draft'}</span>
          <div class="btn-row">
            <a class="btn btn-sm" href="#/build/${f.id}">${U.icon('edit')} Design</a>
            <button type="button" class="btn btn-sm btn-ghost" data-act="dup" data-id="${f.id}" title="Duplicate form design">${U.icon('copy')}<span class="sr-only">Duplicate</span></button>
            <button type="button" class="btn btn-sm btn-ghost danger" data-act="del" data-id="${f.id}" title="Delete section">${U.icon('trash')}<span class="sr-only">Delete</span></button>
          </div>
        </div>
      </article>`;
  }

  /* ================= Form designer ================= */
  function renderEditor(main, formId) {
    const stored = D.getForm(formId);
    if (!stored) {
      main.innerHTML = `<div class="page"><div class="empty-state panel"><h2>Section not found</h2><p class="muted">It may have been deleted.</p><a class="btn" href="#/build">Back to sections</a></div></div>`;
      return;
    }
    const form = U.clone(stored);
    const st = { selectedId: (form.fields[0] || {}).id || null, tab: 'design', settingsOpen: form.fields.length === 0, collapsed: new Set() };
    CV.app.isEditing = true;

    main.innerHTML = `
      <div class="builder">
        <header class="builder-head">
          <div class="builder-head-left">
            <a class="btn btn-ghost btn-sm" href="#/build">${U.icon('chevron-left')} Sections</a>
            <div class="builder-title">
              <span class="mode-badge">Build mode</span>
              <h1 class="builder-name"></h1>
              <span class="badge builder-status"></span>
            </div>
          </div>
          <div class="builder-head-right">
            <div class="tabs" role="tablist" aria-label="Designer view">
              <button type="button" class="tab" role="tab" data-tab="design">Design</button>
              <button type="button" class="tab" role="tab" data-tab="preview">Preview</button>
            </div>
            <span class="save-state" aria-live="polite">All changes saved</span>
            <div class="finalize-area"></div>
          </div>
        </header>
        <div class="builder-body"></div>
      </div>`;

    const $ = (s) => main.querySelector(s);
    const body = $('.builder-body');
    const saveState = $('.save-state');
    const recordsWithData = (fid) => D.recordsFor(form.id).filter((r) => !D.isEmpty(r.values[fid])).length;
    const selected = () => form.fields.find((x) => x.id === st.selectedId) || null;
    const idxOf = (id) => form.fields.findIndex((f) => f.id === id);
    /** End index (exclusive) of the group that starts at subsection index i. */
    const groupEnd = (i) => { let j = i + 1; while (j < form.fields.length && form.fields[j].type !== 'subsection') j++; return j; };

    const doSave = async () => {
      saveState.textContent = 'Saving…';
      try {
        await D.saveForm(form);
        saveState.textContent = 'All changes saved';
      } catch (err) {
        saveState.textContent = 'Save failed';
        U.toast(`Could not save: ${err.message}`, 'error', 5000);
      }
    };
    const save = U.debounce(doSave, 400);
    const changed = () => { saveState.textContent = 'Saving…'; save(); };
    const onHide = () => { save.flush(); };
    const onBeforeUnload = (e) => { if (save.pending()) { save.flush(); e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onHide);
    CV.app.setCleanup(async () => {
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onHide);
      await save.flush();
    });

    function renderHead() {
      $('.builder-name').textContent = form.name || 'Untitled section';
      const b = $('.builder-status');
      b.textContent = form.status === 'final' ? 'Finalized' : 'Draft';
      b.className = `badge builder-status ${form.status === 'final' ? 'badge-success' : 'badge-neutral'}`;
      main.querySelectorAll('.tab').forEach((t) => {
        const on = t.dataset.tab === st.tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
      });
      $('.finalize-area').innerHTML = form.status === 'final'
        ? `<button type="button" class="btn btn-ghost btn-sm" data-act="unfinalize" title="Return the form to draft">Revert to draft</button>
           <a class="btn btn-primary" href="#/update/${form.id}">${U.icon('edit')} Update data</a>`
        : `<button type="button" class="btn btn-primary" data-act="finalize">${U.icon('check')} Finalize form</button>`;
    }

    function fieldOptions(filterFn, selectedId, autoLabel) {
      return `<option value="">${autoLabel}</option>${form.fields.filter((f) => f.type !== 'subsection' && filterFn(f))
        .map((f) => `<option value="${f.id}" ${f.id === selectedId ? 'selected' : ''}>${U.esc(f.label || 'Untitled field')}</option>`).join('')}`;
    }

    function renderSettings() {
      const host = body.querySelector('.settings-body');
      if (!host) return;
      if (host.contains(document.activeElement)) return; // don't disturb typing
      const d = form.display;
      const textish = (f) => ['text', 'dropdown', 'number', 'url'].includes(f.type);
      const dateish = (f) => f.type === 'date';
      host.innerHTML = `
        <div class="form-grid two">
          <label class="lbl">Section name<input class="input" data-s="name" value="${U.esc(form.name)}"></label>
          <label class="lbl">Section type<select class="input" data-s="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${form.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
            <span class="hint">Used for dashboard statistics.</span></label>
          <label class="lbl span-2">Description<textarea class="input" rows="2" data-s="description">${U.esc(form.description)}</textarea></label>
          <label class="lbl">Record title<select class="input" data-s="display.titleField">${fieldOptions(textish, d.titleField, '(First short-text field)')}</select>
            <span class="hint">Heading of each record in lists and View Mode.</span></label>
          <label class="lbl">Record subtitle<select class="input" data-s="display.subtitleField">${fieldOptions(textish, d.subtitleField, '(None)')}</select></label>
          <label class="lbl">Period start date<select class="input" data-s="display.startField">${fieldOptions(dateish, d.startField, '(None)')}</select>
            <span class="hint">Used for date sorting and the combined period line.</span></label>
          <label class="lbl">Period end date<select class="input" data-s="display.endField">${fieldOptions(dateish, d.endField, '(None)')}</select></label>
          <label class="lbl">Period label in View Mode<input class="input" data-s="display.periodLabel" value="${U.esc(d.periodLabel)}" placeholder="e.g. Employment Period"></label>
        </div>`;
    }

    /* ----- Canvas: a 12-column grid of field cards ----- */
    function mock(f) {
      const ph = U.esc(f.placeholder || '');
      switch (f.type) {
        case 'textarea': return `<div class="mock-input tall">${ph}</div>`;
        case 'richtext': return '<div class="mock-rte"><span>B</span><span>I</span><span>• List</span><span>1. List</span></div><div class="mock-input tall flat-top"></div>';
        case 'date':
          if (f.precision === 'day') return '<div class="mock-row"><div class="mock-input mock-date">dd / mm / yyyy</div></div>';
          if (f.precision === 'year') return `<div class="mock-row"><div class="mock-input mock-year">Year</div>${f.allowPresent ? '<span class="mock-check">☐ Present</span>' : ''}</div>`;
          return `<div class="mock-row"><div class="mock-input mock-month">Month ▾</div><div class="mock-input mock-year">Year</div>${f.allowPresent ? '<span class="mock-check">☐ Present</span>' : ''}</div>`;
        case 'dropdown': return `<div class="mock-input mock-select">${U.esc(f.options[0] || 'Select…')}<span>▾</span></div>`;
        case 'multiselect': return `<div class="mock-chips">${f.options.slice(0, 4).map((o) => `<span>${U.esc(o)}</span>`).join('')}</div>`;
        case 'checkbox': return `<span class="mock-check">☐ ${U.esc(f.placeholder || 'Yes')}</span>`;
        case 'repeat': {
          const m = (i) => (f.listStyle === 'bulleted' ? '•' : `${i}.`);
          return `<div class="mock-list"><div><span>${m(1)}</span><i></i></div><div><span>${m(2)}</span><i></i></div><small>+ Add ${U.esc(f.itemLabel || 'item')}</small></div>`;
        }
        default: return `<div class="mock-input">${ph}</div>`;
      }
    }

    function renderCanvas() {
      const grid = body.querySelector('.canvas-grid');
      if (!grid) return;
      body.querySelector('.field-count').textContent = `(${D.dataFields(form).length})`;
      const titleId = D.titleFieldId(form);
      if (!form.fields.length) {
        grid.innerHTML = '<div class="canvas-empty">Click a field type on the left — or drag it here — to start building the form.</div>';
      } else {
        let hidden = false;
        grid.innerHTML = form.fields.map((f, i) => {
          const t = CV.FIELD_TYPES[f.type];
          if (f.type === 'subsection') {
            hidden = st.collapsed.has(f.id);
            const n = groupEnd(i) - i - 1;
            return `
              <div class="cv-card cv-section ${f.id === st.selectedId ? 'selected' : ''} ${hidden ? 'is-collapsed' : ''}" data-id="${f.id}" draggable="true" tabindex="0" role="listitem" aria-label="Section ${U.esc(f.label)}">
                <span class="drag-handle" title="Drag to move this whole section">${U.icon('grip')}</span>
                <button type="button" class="icon-btn" data-fa="toggle" title="${hidden ? 'Expand section' : 'Collapse section'}" aria-expanded="${!hidden}">${U.icon('chevron-down', 'chev')}</button>
                <div class="cv-section-main"><span class="cv-section-label">${U.esc(f.label || 'Untitled section')}</span><span class="muted small">${U.plural(n, 'field')}${f.description ? ` · ${U.esc(f.description)}` : ''}</span></div>
                <div class="cv-actions">
                  <button type="button" class="icon-btn" data-fa="add-in" title="Add a short-text field to this section">${U.icon('plus')}</button>
                  <button type="button" class="icon-btn danger" data-fa="del" title="Delete section heading (its fields stay)">${U.icon('trash')}</button>
                </div>
              </div>`;
          }
          const meta = [f.type === 'date' ? ({ day: 'Full date', month: 'Month & year', year: 'Year' })[f.precision] : f.type === 'repeat' ? (f.listStyle === 'bulleted' ? 'Bullet list' : 'Numbered list') : t.label];
          if (f.required) meta.push('Required');
          if (f.hideInView) meta.push('Hidden in View');
          if (f.id === titleId) meta.push('Record title');
          return `
            <div class="cv-card ${f.id === st.selectedId ? 'selected' : ''}" data-id="${f.id}" draggable="true" tabindex="0" role="listitem"
              style="grid-column: span ${f.width}" ${hidden ? 'hidden' : ''} aria-label="${U.esc(f.label)}, width ${CV.WIDTH_LABELS[f.width]}">
              <div class="cv-card-top">
                <span class="drag-handle" title="Drag to move">${U.icon('grip')}</span>
                <span class="glyph" aria-hidden="true">${(CV.PALETTE.find((p) => p.type === f.type && (!p.preset || Object.entries(p.preset).every(([k, v]) => k === 'itemLabel' || f[k] === v))) || t).glyph}</span>
                <span class="cv-label">${U.esc(f.label || 'Untitled field')}${f.required ? '<span class="req">*</span>' : ''}</span>
                <div class="cv-actions">
                  <button type="button" class="icon-btn" data-fa="dup" title="Duplicate field">${U.icon('copy')}</button>
                  <button type="button" class="icon-btn danger" data-fa="del" title="Delete field">${U.icon('trash')}</button>
                </div>
              </div>
              <div class="cv-meta">${meta.map(U.esc).join(' · ')}</div>
              <div class="cv-mock" aria-hidden="true">${mock(f)}</div>
              <span class="width-tag">${CV.WIDTH_LABELS[f.width]}</span>
              <span class="resize-handle" title="Drag to resize" aria-hidden="true"></span>
            </div>`;
        }).join('');
      }
      const aw = body.querySelector('.archived-wrap');
      aw.innerHTML = form.archivedFields.length ? `
        <details class="archived">
          <summary>${U.icon('archive')} Archived fields (${form.archivedFields.length}) — their data is kept in existing records</summary>
          <ul>${form.archivedFields.map((f) => `
            <li><span><strong>${U.esc(f.label || 'Untitled')}</strong> <span class="muted small">${U.esc((CV.FIELD_TYPES[f.type] || {}).label || f.type)} · ${U.plural(recordsWithData(f.id), 'record')} with data</span></span>
            <button type="button" class="btn btn-sm" data-restore="${f.id}">${U.icon('restore')} Restore</button></li>`).join('')}</ul>
        </details>` : '';
    }

    function renderInspector() {
      const box = body.querySelector('.inspector');
      if (!box) return;
      const f = selected();
      if (!f) {
        box.innerHTML = '<h2 class="panel-title">Field settings</h2><p class="muted">Select a field on the canvas to configure it.</p>';
        return;
      }
      const t = f.type;
      const isSub = t === 'subsection';
      const hasOpts = CV.FIELD_TYPES[t].options;
      const phLabel = t === 'checkbox' ? 'Checkbox text' : t === 'dropdown' ? 'Empty-option text' : 'Placeholder';
      const i = idxOf(f.id);
      const seg = (prop, opts, cur) => `<div class="seg-btns" role="group">${opts.map(([v, l]) =>
        `<button type="button" class="seg-btn ${String(cur) === String(v) ? 'on' : ''}" data-seg="${prop}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
      box.innerHTML = `
        <h2 class="panel-title">${isSub ? 'Section' : 'Field'} settings</h2>
        <div class="form-grid">
          <label class="lbl">${isSub ? 'Section heading' : 'Label'}<input class="input" data-p="label" value="${U.esc(f.label)}"></label>
          ${!isSub ? `<div class="lbl">Width on the form${seg('width', CV.WIDTHS.map((w) => [w, CV.WIDTH_LABELS[w]]), f.width)}<span class="hint">Or drag the right edge of the card on the canvas.</span></div>` : ''}
          <label class="lbl">Field type<select class="input" data-p="type">${Object.entries(CV.FIELD_TYPES).map(([k, v]) => `<option value="${k}" ${k === t ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
          ${t === 'date' ? `<div class="lbl">Date format${seg('precision', [['day', 'Full date'], ['month', 'Month & year'], ['year', 'Year']], f.precision)}</div>
            <label class="check-inline"><input type="checkbox" data-p="allowPresent" ${f.allowPresent ? 'checked' : ''}> Allow “Present” (ongoing)</label>` : ''}
          ${t === 'repeat' ? `<div class="lbl">List style${seg('listStyle', [['bulleted', '• Bullets'], ['numbered', '1. Numbered']], f.listStyle)}</div>
            <label class="check-inline"><input type="checkbox" data-p="multiline" ${f.multiline ? 'checked' : ''}> Allow multi-line items</label>
            <label class="lbl">Item name<input class="input" data-p="itemLabel" value="${U.esc(f.itemLabel)}" placeholder="e.g. responsibility"><span class="hint">Shown on the “Add …” button.</span></label>` : ''}
          ${!isSub && !['date', 'multiselect'].includes(t) ? `<label class="lbl">${phLabel}<input class="input" data-p="placeholder" value="${U.esc(f.placeholder)}"></label>` : ''}
          <label class="lbl">${isSub ? 'Description' : 'Help text'}<textarea class="input" rows="2" data-p="description">${U.esc(f.description)}</textarea></label>
          ${hasOpts ? `<label class="lbl">Options <span class="hint">One per line</span><textarea class="input" rows="5" data-p="options">${U.esc(f.options.join('\n'))}</textarea></label>` : ''}
          ${['textarea', 'richtext', 'repeat'].includes(t) ? `<label class="lbl">Heading in View Mode<input class="input" data-p="viewHeading" value="${U.esc(f.viewHeading)}" placeholder="${U.esc(f.label)}"></label>` : ''}
          ${!isSub ? `
            <div class="check-stack">
              <label class="check-inline"><input type="checkbox" data-p="required" ${f.required ? 'checked' : ''}> Required</label>
              <label class="check-inline"><input type="checkbox" data-p="hideInView" ${f.hideInView ? 'checked' : ''}> Hide in View Mode</label>
            </div>` : ''}
          <div class="lbl">Position<div class="btn-row">
            <button type="button" class="btn btn-sm" data-move="-1" ${i === 0 ? 'disabled' : ''}>${U.icon('arrow-up')} Move up</button>
            <button type="button" class="btn btn-sm" data-move="1" ${i === form.fields.length - 1 ? 'disabled' : ''}>${U.icon('arrow-down')} Move down</button></div>
            <span class="hint">Keyboard: select a card and press Alt + ↑ / ↓.</span></div>
        </div>
        ${!isSub ? '<div class="mini-preview-wrap"><h3 class="mini-title">Live preview</h3><div class="mini-preview"></div></div>' : ''}`;
      renderMini();
    }

    function renderMini() {
      const host = body.querySelector('.mini-preview');
      const f = selected();
      if (host && f) CV.renderer.render(host, form, {}, { fields: [f] });
    }

    function clearDisplayRefs(id) {
      ['titleField', 'subtitleField', 'startField', 'endField'].forEach((k) => { if (form.display[k] === id) form.display[k] = ''; });
    }

    function refreshAll() { renderCanvas(); renderInspector(); renderSettings(); changed(); }

    function addField(paletteKey, index = form.fields.length) {
      const p = CV.PALETTE.find((x) => x.key === paletteKey) || { type: paletteKey, label: CV.FIELD_TYPES[paletteKey].label };
      const f = CV.newField(p.type, Object.assign({ label: p.label }, p.preset || {}));
      if (CV.FIELD_TYPES[p.type].options) f.options = ['Option 1', 'Option 2', 'Option 3'];
      if (p.type === 'repeat' && !f.itemLabel) f.itemLabel = 'item';
      form.fields.splice(index, 0, f);
      st.selectedId = f.id;
      refreshAll();
      const inp = body.querySelector('.inspector [data-p="label"]');
      if (inp) { inp.focus(); inp.select(); }
      const card = body.querySelector(`.cv-card[data-id="${f.id}"]`);
      if (card) card.scrollIntoView({ block: 'nearest' });
    }

    /** Move a block [start, end) so it begins at index `to` (index in the list before removal). */
    function moveBlock(start, end, to) {
      if (to >= start && to <= end) return false;
      const block = form.fields.splice(start, end - start);
      if (to > start) to -= block.length;
      form.fields.splice(to, 0, ...block);
      return true;
    }

    function moveItem(id, to) {
      const i = idxOf(id);
      const f = form.fields[i];
      const end = f.type === 'subsection' ? groupEnd(i) : i + 1;
      if (f.type === 'subsection' && to < form.fields.length && form.fields[to].type !== 'subsection') {
        // A whole section can only land on a section boundary, so it never splits another section.
        while (to < form.fields.length && form.fields[to].type !== 'subsection') to++;
      }
      if (moveBlock(i, end, to)) { renderCanvas(); renderInspector(); changed(); }
    }

    function moveBy(id, dir) {
      const i = idxOf(id);
      const j = i + dir;
      if (j < 0 || j >= form.fields.length) return;
      [form.fields[i], form.fields[j]] = [form.fields[j], form.fields[i]];
      renderCanvas();
      renderInspector();
      changed();
      const card = body.querySelector(`.cv-card[data-id="${id}"]`);
      if (card) card.focus();
    }

    function dupField(id) {
      const i = idxOf(id);
      const copy = CV.normalizeField(Object.assign(U.clone(form.fields[i]), { id: U.uid('fld'), label: `${form.fields[i].label} (copy)` }));
      form.fields.splice(i + 1, 0, copy);
      st.selectedId = copy.id;
      refreshAll();
    }

    async function deleteField(id) {
      const f = form.fields.find((x) => x.id === id);
      const n = f.type === 'subsection' ? 0 : recordsWithData(id);
      const ok = n
        ? await U.confirm({
          title: 'Remove field?',
          message: `<p><strong>${U.plural(n, 'record')}</strong> contain data in “${U.esc(f.label)}”.</p>
            <p>The field will be removed from the form, but its data is <strong>kept</strong> and the field is moved to “Archived fields”, where you can restore it at any time.</p>`,
          confirmLabel: 'Remove and archive',
        })
        : await U.confirm({
          title: f.type === 'subsection' ? 'Delete section heading?' : 'Delete field?',
          message: f.type === 'subsection' ? `<p>Delete the heading “${U.esc(f.label)}”? The fields under it stay on the form.</p>` : `<p>Delete “${U.esc(f.label || 'Untitled field')}” from this form?</p>`,
          confirmLabel: 'Delete', danger: true,
        });
      if (!ok) return;
      form.fields = form.fields.filter((x) => x.id !== id);
      if (n) form.archivedFields.push(f);
      clearDisplayRefs(id);
      st.collapsed.delete(id);
      if (st.selectedId === id) st.selectedId = (form.fields[0] || {}).id || null;
      refreshAll();
    }

    function restoreField(id) {
      const i = form.archivedFields.findIndex((f) => f.id === id);
      if (i < 0) return;
      const [f] = form.archivedFields.splice(i, 1);
      form.fields.push(f);
      st.selectedId = f.id;
      refreshAll();
      U.toast(`“${f.label}” restored at the end of the form`, 'success');
    }

    async function changeType(f, newType, sel) {
      const n = recordsWithData(f.id);
      if (n) {
        const ok = await U.confirm({
          title: 'Change field type?',
          message: `<p><strong>${U.plural(n, 'record')}</strong> contain data in “${U.esc(f.label)}”. Stored values are left untouched and are converted for display where possible.</p>
            <p class="muted small">A snapshot of your database is saved first, so you can always roll back from Settings.</p>`,
          confirmLabel: 'Change type',
        });
        if (!ok) { sel.value = f.type; return; }
        await D.createSnapshot(`Before changing the type of “${f.label}”`);
      }
      const oldDefault = CV.FIELD_TYPES[f.type].label;
      f.type = newType;
      if (!f.label || f.label === oldDefault) f.label = CV.FIELD_TYPES[newType].label;
      if (CV.FIELD_TYPES[newType].options && !f.options.length) f.options = ['Option 1', 'Option 2'];
      if (newType !== 'date') { if (form.display.startField === f.id) form.display.startField = ''; if (form.display.endField === f.id) form.display.endField = ''; }
      if (!['text', 'dropdown', 'number', 'url'].includes(newType)) { if (form.display.titleField === f.id) form.display.titleField = ''; if (form.display.subtitleField === f.id) form.display.subtitleField = ''; }
      refreshAll();
    }

    function validateForm() {
      const errs = [];
      if (!form.name.trim()) errs.push('The section needs a name.');
      if (!D.dataFields(form).length) errs.push('Add at least one data field (section headings alone are not enough).');
      form.fields.forEach((f, i) => {
        if (!f.label.trim()) errs.push(`Field #${i + 1} (${CV.FIELD_TYPES[f.type].label}) has no label.`);
        if (CV.FIELD_TYPES[f.type].options && !f.options.length) errs.push(`“${f.label}” needs at least one option.`);
      });
      const labels = D.dataFields(form).map((f) => f.label.trim().toLowerCase()).filter(Boolean);
      const dup = labels.filter((l, i) => labels.indexOf(l) !== i);
      if (dup.length) errs.push(`Two or more fields share the label “${dup[0]}”. Give each field a distinct label.`);
      return errs;
    }

    function renderBody() {
      if (st.tab === 'preview') {
        body.innerHTML = `
          <div class="preview-wrap">
            <div class="notice">${U.icon('eye')} This is how the data-entry form will look in Update Mode. Anything typed here is not saved.</div>
            <div class="panel preview-panel">
              <h2 class="preview-title">${U.esc(form.name)}</h2>
              ${form.description ? `<p class="muted">${U.esc(form.description)}</p>` : ''}
              <div class="preview-form"></div>
            </div>
          </div>`;
        const host = body.querySelector('.preview-form');
        if (!form.fields.length) host.innerHTML = '<p class="muted">No fields yet. Switch to Design to add some.</p>';
        else CV.renderer.render(host, form, {}, {});
        return;
      }
      body.innerHTML = `
        <div class="builder-grid">
          <aside class="panel palette" aria-label="Field types">
            <h2 class="panel-title">Add a field</h2>
            <p class="muted small palette-hint">Click to add, or drag onto the canvas.</p>
            <div class="palette-list">${CV.PALETTE.map((p) =>
              `<button type="button" class="palette-item ${p.type === 'subsection' ? 'is-section' : ''}" draggable="true" data-add="${p.key}" title="${U.esc(p.hint)}"><span class="glyph" aria-hidden="true">${p.glyph}</span><span>${p.label}</span></button>`).join('')}</div>
          </aside>
          <section class="canvas">
            <details class="panel settings-panel" ${st.settingsOpen ? 'open' : ''}>
              <summary><span class="summary-title">Section settings</span><span class="muted small">Name, type, record title and period</span>${U.icon('chevron-down', 'summary-chev')}</summary>
              <div class="settings-body"></div>
            </details>
            <div class="panel canvas-panel">
              <div class="panel-title-row">
                <h2 class="panel-title">Form canvas <span class="field-count muted"></span></h2>
                <div class="btn-row">
                  <span class="muted small hide-sm">Drag cards to arrange · drag a card's right edge to resize</span>
                  <button type="button" class="btn btn-sm" data-act="add-section">${U.icon('plus')} Section</button>
                </div>
              </div>
              <div class="canvas-grid" role="list" aria-label="Form fields"></div>
              <div class="archived-wrap"></div>
            </div>
          </section>
          <aside class="panel inspector" aria-label="Field settings"></aside>
        </div>`;
      body.querySelector('.settings-panel').addEventListener('toggle', (e) => { st.settingsOpen = e.target.open; });
      renderSettings();
      renderCanvas();
      renderInspector();
      wireDesign();
    }

    function wireDesign() {
      const palette = body.querySelector('.palette');
      const grid = body.querySelector('.canvas-grid');
      const inspector = body.querySelector('.inspector');
      const settings = body.querySelector('.settings-body');
      let drag = null;
      let resizing = false;

      palette.addEventListener('click', (e) => { const b = e.target.closest('[data-add]'); if (b) addField(b.dataset.add); });
      palette.addEventListener('dragstart', (e) => {
        const b = e.target.closest('[data-add]');
        if (!b) return;
        drag = { kind: 'new', key: b.dataset.add };
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', b.dataset.add);
      });

      /* --- 2-D drag and drop --- */
      const cards = () => Array.from(grid.querySelectorAll('.cv-card:not([hidden])'));
      const clearMarks = () => {
        grid.querySelectorAll('.drop-before, .drop-after').forEach((c) => c.classList.remove('drop-before', 'drop-after', 'drop-h'));
        grid.classList.remove('drop-target');
      };
      const target = (x, y) => {
        const arr = cards();
        if (!arr.length) return null;
        let best = null;
        let bestD = Infinity;
        for (const c of arr) {
          const r = c.getBoundingClientRect();
          const horizontal = !c.classList.contains('cv-section') && r.width < grid.clientWidth * 0.9;
          if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
            return { el: c, id: c.dataset.id, horizontal, before: horizontal ? x < r.left + r.width / 2 : y < r.top + r.height / 2 };
          }
          const dx = Math.max(r.left - x, 0, x - r.right);
          const dy = Math.max(r.top - y, 0, y - r.bottom);
          const d = dx * dx + dy * dy * 4;
          if (d < bestD) { bestD = d; best = { el: c, id: c.dataset.id, horizontal, before: y < r.top || (y <= r.bottom && x < r.left) }; }
        }
        return best;
      };
      const indexFor = (t) => {
        if (!t) return form.fields.length;
        let i = idxOf(t.id);
        if (!t.before) {
          const f = form.fields[i];
          i = f.type === 'subsection' && st.collapsed.has(f.id) ? groupEnd(i) : i + 1;
        }
        return i;
      };

      grid.addEventListener('dragstart', (e) => {
        const c = e.target.closest('.cv-card');
        if (!c || resizing) { e.preventDefault(); return; }
        drag = { kind: 'move', id: c.dataset.id };
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', c.dataset.id);
        setTimeout(() => {
          c.classList.add('dragging');
          if (c.classList.contains('cv-section')) {
            const i = idxOf(c.dataset.id);
            form.fields.slice(i + 1, groupEnd(i)).forEach((f) => { const el = grid.querySelector(`[data-id="${f.id}"]`); if (el) el.classList.add('dragging'); });
          }
        }, 0);
      });
      body.addEventListener('dragend', () => { drag = null; clearMarks(); grid.querySelectorAll('.dragging').forEach((c) => c.classList.remove('dragging')); });
      grid.addEventListener('dragover', (e) => {
        if (!drag) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = drag.kind === 'new' ? 'copy' : 'move';
        clearMarks();
        const t = target(e.clientX, e.clientY);
        if (!t) { grid.classList.add('drop-target'); return; }
        t.el.classList.add(t.before ? 'drop-before' : 'drop-after');
        if (t.horizontal) t.el.classList.add('drop-h');
      });
      grid.addEventListener('dragleave', (e) => { if (!grid.contains(e.relatedTarget)) clearMarks(); });
      grid.addEventListener('drop', (e) => {
        if (!drag) return;
        e.preventDefault();
        const d = drag;
        drag = null;
        const t = target(e.clientX, e.clientY);
        clearMarks();
        const to = indexFor(t);
        if (d.kind === 'move') moveItem(d.id, to); else addField(d.key, to);
      });

      /* --- resize by dragging the right edge --- */
      grid.addEventListener('pointerdown', (e) => {
        const h = e.target.closest('.resize-handle');
        if (!h) return;
        e.preventDefault();
        e.stopPropagation();
        const card = h.closest('.cv-card');
        const f = form.fields.find((x) => x.id === card.dataset.id);
        const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
        const colW = (grid.clientWidth + gap) / 12;
        const startX = e.clientX;
        const startW = f.width;
        resizing = true;
        card.draggable = false;
        card.classList.add('resizing');
        h.setPointerCapture(e.pointerId);
        const tag = card.querySelector('.width-tag');
        const onMove = (ev) => {
          const w = CV.nearestWidth(Math.max(2, Math.min(12, startW + (ev.clientX - startX) / colW)));
          if (w !== f.width) {
            f.width = w;
            card.style.gridColumn = `span ${w}`;
            tag.textContent = CV.WIDTH_LABELS[w];
          }
        };
        const onUp = () => {
          h.removeEventListener('pointermove', onMove);
          h.removeEventListener('pointerup', onUp);
          h.removeEventListener('pointercancel', onUp);
          resizing = false;
          card.draggable = true;
          card.classList.remove('resizing');
          if (f.width !== startW) {
            st.selectedId = f.id;
            renderCanvas();
            renderInspector();
            changed();
          }
        };
        h.addEventListener('pointermove', onMove);
        h.addEventListener('pointerup', onUp);
        h.addEventListener('pointercancel', onUp);
      });

      const select = (id) => {
        if (st.selectedId === id) return;
        st.selectedId = id;
        grid.querySelectorAll('.cv-card').forEach((x) => x.classList.toggle('selected', x.dataset.id === id));
        renderInspector();
      };
      grid.addEventListener('click', (e) => {
        const c = e.target.closest('.cv-card');
        if (!c) return;
        const btn = e.target.closest('[data-fa]');
        const id = c.dataset.id;
        if (btn) {
          const a = btn.dataset.fa;
          if (a === 'dup') dupField(id);
          if (a === 'del') deleteField(id);
          if (a === 'toggle') { if (st.collapsed.has(id)) st.collapsed.delete(id); else st.collapsed.add(id); renderCanvas(); }
          if (a === 'add-in') addField('text', groupEnd(idxOf(id)));
          return;
        }
        select(id);
      });
      grid.addEventListener('keydown', (e) => {
        const c = e.target.closest('.cv-card');
        if (!c || e.target !== c) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(c.dataset.id); }
        if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); moveBy(c.dataset.id, -1); }
        if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); moveBy(c.dataset.id, 1); }
        if (e.key === 'Delete') { e.preventDefault(); deleteField(c.dataset.id); }
      });
      body.querySelector('.archived-wrap').addEventListener('click', (e) => {
        const b = e.target.closest('[data-restore]');
        if (b) restoreField(b.dataset.restore);
      });

      inspector.addEventListener('click', (e) => {
        const f = selected();
        if (!f) return;
        const sb = e.target.closest('[data-seg]');
        if (sb) {
          const prop = sb.dataset.seg;
          f[prop] = prop === 'width' ? parseInt(sb.dataset.v, 10) : sb.dataset.v;
          renderCanvas();
          renderInspector();
          changed();
          return;
        }
        const mv = e.target.closest('[data-move]');
        if (mv) moveBy(f.id, parseInt(mv.dataset.move, 10));
      });
      const onProp = async (e) => {
        const el = e.target.closest('[data-p]');
        if (!el || el.closest('.mini-preview')) return;
        const isToggle = el.type === 'checkbox' || el.tagName === 'SELECT';
        if (isToggle ? e.type !== 'change' : e.type !== 'input') return;
        const f = selected();
        if (!f) return;
        const p = el.dataset.p;
        if (p === 'type') { await changeType(f, el.value, el); return; }
        let v = el.type === 'checkbox' ? el.checked : el.value;
        if (p === 'options') v = el.value.split('\n').map((s) => s.trim()).filter(Boolean);
        f[p] = v;
        renderCanvas();
        if (p === 'multiline') renderInspector(); else renderMini();
        if (p === 'label') renderSettings();
        changed();
      };
      inspector.addEventListener('input', onProp);
      inspector.addEventListener('change', onProp);

      const onSetting = (e) => {
        const el = e.target.closest('[data-s]');
        if (!el) return;
        const isSel = el.tagName === 'SELECT';
        if (isSel ? e.type !== 'change' : e.type !== 'input') return;
        const key = el.dataset.s;
        if (key.startsWith('display.')) form.display[key.slice(8)] = el.value;
        else form[key] = el.value;
        if (key === 'name') renderHead();
        if (key === 'display.titleField') renderCanvas();
        changed();
      };
      settings.addEventListener('input', onSetting);
      settings.addEventListener('change', onSetting);
    }

    main.querySelector('.builder').addEventListener('click', async (e) => {
      const tab = e.target.closest('[data-tab]');
      if (tab) { st.tab = tab.dataset.tab; renderHead(); renderBody(); return; }
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'add-section') addField('section');
      if (a.dataset.act === 'finalize') {
        const errs = validateForm();
        if (errs.length) {
          await U.modal({
            title: 'The form needs a few fixes',
            body: `<p>Please fix the following before finalizing:</p><ul class="error-list">${errs.map((x) => `<li>${U.esc(x)}</li>`).join('')}</ul>`,
            actions: [{ label: 'OK', value: true, variant: 'btn-primary' }],
          });
          return;
        }
        form.status = 'final';
        form.finalizedAt = U.now();
        save.cancel();
        await doSave();
        renderHead();
        U.toast('Form finalized — it is now available in Update Mode', 'success');
      }
      if (a.dataset.act === 'unfinalize') {
        const n = D.recordsFor(form.id).length;
        const ok = await U.confirm({
          title: 'Revert to draft?',
          message: `<p>New records can't be added in Update Mode until you finalize the form again.</p>${n ? `<p>Its ${U.plural(n, 'existing record')} stay accessible in Update and View Mode.</p>` : ''}`,
          confirmLabel: 'Revert to draft',
        });
        if (!ok) return;
        form.status = 'draft';
        save.cancel();
        await doSave();
        renderHead();
      }
    });

    renderHead();
    renderBody();
  }

  CV.builder = { renderList, renderEditor, newSectionDialog, formFromTemplate };
})();
