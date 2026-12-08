/* CareerVault — VIEW MODE: strictly read-only, document-style display with copy tools.
 * This module renders no inputs, textareas, selects or contenteditable regions inside the
 * document area — only text, plus copy / expand buttons that never modify data.
 */
(function () {
  'use strict';
  const CV = window.CV;
  const U = CV.util;
  const D = CV.data;

  const state = { query: '', collapsed: new Set() };
  let models = new Map(); // recordId -> model
  let sectionsModel = []; // [{ form, records:[model] }]

  /* ---------- Model building ---------- */
  function itemFor(field, raw) {
    const v = CV.coerce(raw, field.type);
    if (D.isEmpty(v)) return null;
    const heading = field.viewHeading || field.label || 'Untitled field';
    switch (field.type) {
      case 'textarea': return { kind: 'para', label: heading, text: String(v) };
      case 'richtext': {
        const html = U.sanitizeHtml(String(v));
        return { kind: 'rich', label: heading, html, text: U.htmlToText(html) };
      }
      case 'repeat': return { kind: 'list', label: heading, ordered: field.listStyle !== 'bulleted', items: v.filter((x) => !D.isEmpty(x)).map(String) };
      case 'url': {
        const s = String(v).trim();
        return { kind: 'row', label: field.label, text: s, href: CV.isUrl(s) ? (/^https?:\/\//i.test(s) ? s : `https://${s}`) : null };
      }
      default: return { kind: 'row', label: field.label, text: D.valueToText(v, field) };
    }
  }

  function buildModel(rec, form) {
    const titleId = D.titleFieldId(form);
    const startId = D.startFieldId(form);
    const endId = D.endFieldId(form);
    const groups = [];
    let cur = { heading: null, items: [] };
    groups.push(cur);
    form.fields.forEach((f) => {
      if (f.type === 'subsection') { cur = { heading: f.label, items: [] }; groups.push(cur); return; }
      if (f.hideInView || f.id === titleId) return;
      if (startId && f.id === endId) return;
      if (f.id === startId) {
        const p = D.recordPeriod(rec, form);
        if (p) cur.items.push({ kind: 'row', label: form.display.periodLabel || 'Period', text: p });
        return;
      }
      const it = itemFor(f, rec.values[f.id]);
      if (it) cur.items.push(it);
    });
    // Data from fields that were removed from the form is still shown, never silently lost.
    const known = new Set(form.fields.map((f) => f.id));
    const orphanKeys = Object.keys(rec.values).filter((k) => !known.has(k) && !D.isEmpty(rec.values[k]));
    if (orphanKeys.length) {
      const g = { heading: 'Archived fields', archived: true, items: [] };
      orphanKeys.forEach((k) => {
        const meta = form.archivedFields.find((a) => a.id === k) || (rec.fieldMeta || {})[k]
          || { label: 'Removed field', type: Array.isArray(rec.values[k]) ? 'repeat' : 'text' };
        const it = itemFor(CV.normalizeField(Object.assign({}, meta, { id: k })), rec.values[k]);
        if (it) g.items.push(it);
      });
      groups.push(g);
    }
    return {
      id: rec.id,
      formId: form.id,
      title: D.recordTitle(rec, form),
      summary: [D.recordSubtitle(rec, form), D.recordPeriod(rec, form)].filter(Boolean).join(' · '),
      status: rec.status,
      groups: groups.filter((g) => g.items.length),
      search: D.recordText(rec, form),
    };
  }

  /* ---------- Plain text & HTML serialisers (for copying) ---------- */
  function listText(it) { return it.items.map((x, i) => `${it.ordered ? `${i + 1}.` : '•'} ${x}`).join('\n'); }
  function listHtml(it) { const t = it.ordered ? 'ol' : 'ul'; return `<${t}>${it.items.map((x) => `<li>${U.esc(x).replace(/\n/g, '<br>')}</li>`).join('')}</${t}>`; }

  function modelText(m) {
    const out = [m.title];
    m.groups.forEach((g) => {
      if (g.heading) out.push('', g.heading);
      let prevRow = true;
      g.items.forEach((it) => {
        if (it.kind === 'row') {
          if (!prevRow) out.push('');
          out.push(g.heading ? `- ${it.label}: ${it.text}` : `${it.label}: ${it.text}`);
          prevRow = true;
        } else {
          out.push('', it.label, it.kind === 'list' ? listText(it) : it.text);
          prevRow = false;
        }
      });
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function modelHtml(m, level = 3) {
    let h = `<h${level}>${U.esc(m.title)}</h${level}>`;
    m.groups.forEach((g) => {
      if (g.heading) h += `<h${level + 1}>${U.esc(g.heading)}</h${level + 1}>`;
      let bullets = [];
      const flush = () => { if (bullets.length) { h += `<ul>${bullets.join('')}</ul>`; bullets = []; } };
      g.items.forEach((it) => {
        const val = it.href ? `<a href="${U.esc(it.href)}">${U.esc(it.text)}</a>` : U.esc(it.text);
        if (it.kind === 'row') {
          if (g.heading) bullets.push(`<li><strong>${U.esc(it.label)}:</strong> ${val}</li>`);
          else h += `<p><strong>${U.esc(it.label)}:</strong> ${val}</p>`;
          return;
        }
        flush();
        h += `<p><strong>${U.esc(it.label)}</strong></p>`;
        if (it.kind === 'list') h += listHtml(it);
        else if (it.kind === 'rich') h += it.html;
        else h += `<p>${U.esc(it.text).replace(/\n/g, '<br>')}</p>`;
      });
      flush();
    });
    return h;
  }

  const sectionText = (s) => [s.form.name.toUpperCase(), ...s.records.map(modelText)].join('\n\n');
  const sectionHtml = (s) => `<h2>${U.esc(s.form.name.toUpperCase())}</h2>${s.records.map((m) => modelHtml(m)).join('')}`;

  /* ---------- DOM rendering ---------- */
  const copyBtn = (attrs, label, cls = '') =>
    `<button type="button" class="copy-btn ${cls}" ${attrs} title="${U.esc(label)}" aria-label="${U.esc(label)}">${U.icon('copy')}<span class="copy-label">${U.esc(label)}</span></button>`;
  const miniCopy = (attrs, label) =>
    `<button type="button" class="copy-mini" ${attrs} title="${U.esc(label)}" aria-label="${U.esc(label)}">${U.icon('copy')}</button>`;

  function recordDom(m) {
    const collapsed = state.collapsed.has(m.id) && !state.query;
    const bodyId = `rb-${m.id}`;
    const groupsHtml = m.groups.map((g, gi) => {
      let h = `<div class="doc-group ${g.archived ? 'is-archived' : ''}">`;
      if (g.heading) h += `<h4 class="doc-group-title">${U.esc(g.heading)}</h4>`;
      let rows = [];
      const flushRows = () => {
        if (!rows.length) return;
        h += g.heading ? `<ul class="doc-bullets">${rows.join('')}</ul>` : `<dl class="doc-rows">${rows.join('')}</dl>`;
        rows = [];
      };
      g.items.forEach((it, ii) => {
        const ref = `data-g="${gi}" data-i="${ii}"`;
        if (it.kind === 'row') {
          const val = it.href ? `<a href="${U.esc(it.href)}" target="_blank" rel="noopener noreferrer">${U.esc(it.text)}</a>` : U.esc(it.text);
          rows.push(g.heading
            ? `<li><span class="doc-label">${U.esc(it.label)}:</span> <span class="doc-value">${val}</span>${miniCopy(`data-copy="field" ${ref}`, `Copy ${it.label}`)}</li>`
            : `<div class="doc-row"><dt>${U.esc(it.label)}</dt><dd><span class="doc-value">${val}</span>${miniCopy(`data-copy="field" ${ref}`, `Copy ${it.label}`)}</dd></div>`);
          return;
        }
        flushRows();
        if (it.kind === 'list') {
          const tag = it.ordered ? 'ol' : 'ul';
          h += `<div class="doc-block">
            <div class="doc-block-head"><h4>${U.esc(it.label)}</h4>${copyBtn(`data-copy="list" ${ref}`, 'Copy list', 'sm')}</div>
            <${tag} class="doc-list">${it.items.map((x, j) => `<li><span class="li-text">${U.esc(x)}</span>${miniCopy(`data-copy="item" ${ref} data-j="${j}"`, 'Copy this item')}</li>`).join('')}</${tag}></div>`;
        } else {
          h += `<div class="doc-block">
            <div class="doc-block-head"><h4>${U.esc(it.label)}</h4>${copyBtn(`data-copy="field" ${ref}`, 'Copy', 'sm')}</div>
            ${it.kind === 'rich' ? `<div class="doc-rich">${it.html}</div>` : `<p class="doc-para">${U.esc(it.text)}</p>`}</div>`;
        }
      });
      flushRows();
      return `${h}</div>`;
    }).join('');

    return `
      <article class="doc-record ${collapsed ? 'collapsed' : ''}" data-record-id="${m.id}">
        <header class="doc-record-head">
          <button type="button" class="collapse-btn" data-toggle aria-expanded="${!collapsed}" aria-controls="${bodyId}" title="${collapsed ? 'Expand' : 'Collapse'}">${U.icon('chevron-down')}<span class="sr-only">Toggle details</span></button>
          <div class="doc-record-titles">
            <h3 class="doc-record-title">${U.esc(m.title)}${m.status === 'draft' ? ' <span class="badge badge-warn badge-xs no-highlight">Draft</span>' : ''}</h3>
            ${m.summary ? `<p class="doc-record-summary">${U.esc(m.summary)}</p>` : ''}
          </div>
          ${copyBtn('data-copy="record"', 'Copy record')}
        </header>
        <div class="doc-record-body" id="${bodyId}">${groupsHtml || '<p class="muted">No details recorded.</p>'}</div>
      </article>`;
  }

  /* ---------- Page ---------- */
  function render(main, filterFormId) {
    const forms = D.sortedForms().filter((f) => D.recordsFor(f.id).length);
    if (filterFormId && !D.getForm(filterFormId)) filterFormId = null;
    main.innerHTML = `
      <div class="page view-page">
        <header class="page-head">
          <div>
            <span class="mode-badge">View mode · Read-only</span>
            <h1>Career information</h1>
            <p class="muted">A read-only record of everything you have stored. Nothing on this page can be changed.</p>
          </div>
          <div class="page-actions no-print">
            <button type="button" class="btn" data-copy="all">${U.icon('copy')} Copy all</button>
            <button type="button" class="btn" data-act="print">${U.icon('printer')} Print</button>
          </div>
        </header>
        <div class="view-toolbar no-print">
          <label class="search-box">${U.icon('search')}<span class="sr-only">Search</span>
            <input type="search" class="input" id="view-search" placeholder="Search your career information…" value="${U.esc(state.query)}"></label>
          <div class="toolbar-right">
            <button type="button" class="btn btn-sm btn-ghost" data-act="expand">${U.icon('expand')} Expand all</button>
            <button type="button" class="btn btn-sm btn-ghost" data-act="collapse">${U.icon('collapse')} Collapse all</button>
          </div>
        </div>
        <nav class="chips no-print" aria-label="Filter by category">
          <a href="#/view" class="chip ${!filterFormId ? 'active' : ''}">All <span>${forms.reduce((n, f) => n + D.recordsFor(f.id).length, 0)}</span></a>
          ${forms.map((f) => `<a href="#/view/${f.id}" class="chip ${f.id === filterFormId ? 'active' : ''}">${U.esc(f.name)} <span>${D.recordsFor(f.id).length}</span></a>`).join('')}
        </nav>
        <p class="search-summary muted small no-print" aria-live="polite"></p>
        <div id="view-content" class="view-content doc" aria-readonly="true"></div>
      </div>`;

    const content = main.querySelector('#view-content');
    const summary = main.querySelector('.search-summary');

    const draw = () => {
      const q = state.query.trim().toLowerCase();
      models = new Map();
      sectionsModel = [];
      const show = forms.filter((f) => !filterFormId || f.id === filterFormId);
      show.forEach((form) => {
        const recs = D.sortRecords(D.recordsFor(form.id), form, 'date-desc').map((r) => buildModel(r, form));
        const visible = q ? recs.filter((m) => m.search.includes(q) || m.title.toLowerCase().includes(q)) : recs;
        visible.forEach((m) => models.set(m.id, m));
        if (visible.length) sectionsModel.push({ form, records: visible });
      });
      if (!forms.length) {
        content.innerHTML = `<div class="empty-state panel no-print"><div class="empty-icon">${U.icon('eye')}</div><h2>Nothing to show yet</h2>
          <p class="muted">Records you add in Update Mode will appear here as a clean, read-only document.</p><a class="btn" href="#/update">Go to Update Mode</a></div>`;
        summary.textContent = '';
        return;
      }
      if (!sectionsModel.length) {
        content.innerHTML = '<p class="muted empty-line">No information matches your search.</p>';
        summary.textContent = q ? 'No matches.' : '';
        return;
      }
      content.innerHTML = sectionsModel.map((s) => `
        <section class="doc-section" data-form-id="${s.form.id}">
          <header class="doc-section-head">
            <h2>${U.esc(s.form.name)}</h2>
            <span class="muted small no-highlight">${U.plural(s.records.length, 'entry', 'entries')}</span>
            ${copyBtn('data-copy="section"', 'Copy section')}
          </header>
          ${s.records.map(recordDom).join('')}
        </section>`).join('');
      if (q) {
        const hits = U.highlight(content, state.query.trim());
        const recCount = sectionsModel.reduce((n, s) => n + s.records.length, 0);
        summary.textContent = `${U.plural(hits, 'match', 'matches')} in ${U.plural(recCount, 'record')}`;
      } else {
        summary.textContent = '';
      }
    };
    draw();

    const search = main.querySelector('#view-search');
    search.addEventListener('input', U.debounce(() => { state.query = search.value; draw(); }, 150));

    const flash = (btn, ok) => {
      if (!btn) return;
      btn.classList.add(ok ? 'copied' : 'copy-failed');
      const lbl = btn.querySelector('.copy-label');
      const old = lbl ? lbl.textContent : null;
      if (lbl) lbl.textContent = ok ? 'Copied' : 'Failed';
      setTimeout(() => { btn.classList.remove('copied', 'copy-failed'); if (lbl) lbl.textContent = old; }, 1400);
    };

    main.querySelector('.view-page').addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.dataset.act;
        if (a === 'print') window.print();
        if (a === 'expand') { state.collapsed.clear(); content.querySelectorAll('.doc-record').forEach(setOpen(true)); }
        if (a === 'collapse') { content.querySelectorAll('.doc-record').forEach((el) => state.collapsed.add(el.dataset.recordId)); content.querySelectorAll('.doc-record').forEach(setOpen(false)); }
        return;
      }
      const tog = e.target.closest('[data-toggle]');
      if (tog) {
        const art = tog.closest('.doc-record');
        const open = art.classList.contains('collapsed');
        if (open) state.collapsed.delete(art.dataset.recordId); else state.collapsed.add(art.dataset.recordId);
        setOpen(open)(art);
        return;
      }
      const cb = e.target.closest('[data-copy]');
      if (!cb) return;
      const kind = cb.dataset.copy;
      let text = '';
      let html = null;
      let what = '';
      if (kind === 'all') {
        const all = D.sortedForms().filter((f) => D.recordsFor(f.id).length).map((form) => ({
          form, records: D.sortRecords(D.recordsFor(form.id), form, 'date-desc').map((r) => buildModel(r, form)),
        }));
        text = all.map(sectionText).join('\n\n\n');
        html = all.map(sectionHtml).join('');
        what = 'All career information';
      } else if (kind === 'section') {
        const s = sectionsModel.find((x) => x.form.id === cb.closest('[data-form-id]').dataset.formId);
        text = sectionText(s); html = sectionHtml(s); what = 'Section';
      } else {
        const m = models.get(cb.closest('[data-record-id]').dataset.recordId);
        if (kind === 'record') { text = modelText(m); html = modelHtml(m); what = 'Record'; } else {
          const it = m.groups[+cb.dataset.g].items[+cb.dataset.i];
          if (kind === 'item') { text = it.items[+cb.dataset.j]; what = 'Item'; }
          else if (kind === 'list') { text = listText(it); html = `<p><strong>${U.esc(it.label)}</strong></p>${listHtml(it)}`; what = it.label; }
          else if (it.kind === 'rich') { text = it.text; html = it.html; what = it.label; }
          else { text = it.text; what = it.label; }
        }
      }
      const ok = await U.copy(text, html);
      flash(cb, ok);
      U.toast(ok ? `${what} copied to clipboard` : 'Copy failed — select the text and copy manually', ok ? 'success' : 'error');
    });
  }

  function setOpen(open) {
    return (art) => {
      art.classList.toggle('collapsed', !open);
      const b = art.querySelector('[data-toggle]');
      b.setAttribute('aria-expanded', String(open));
      b.title = open ? 'Collapse' : 'Expand';
    };
  }

  CV.view = { render, buildModel, modelText, modelHtml };
})();
