/* CareerVault — field types and the dynamic form renderer used by Update Mode and Build previews. */
(function () {
  'use strict';
  const CV = window.CV;
  const U = CV.util;

  CV.FIELD_TYPES = {
    text: { label: 'Short text', glyph: 'Aa', hint: 'A single line of text' },
    textarea: { label: 'Long text', glyph: '¶', hint: 'A paragraph of plain text' },
    richtext: { label: 'Rich text', glyph: 'B', hint: 'Formatted text with bold, lists and links' },
    date: { label: 'Date', glyph: '◷', hint: 'Full date, month & year, or year — optionally “Present”' },
    number: { label: 'Number', glyph: '#', hint: 'A numeric value' },
    dropdown: { label: 'Dropdown', glyph: '▾', hint: 'Pick one option from a list', options: true },
    multiselect: { label: 'Multi-select', glyph: '☰', hint: 'Pick several options from a list', options: true },
    checkbox: { label: 'Checkbox', glyph: '✓', hint: 'Yes / no' },
    repeat: { label: 'List (bullets / numbered)', glyph: '≡', hint: 'Unlimited list items, e.g. responsibilities' },
    url: { label: 'URL', glyph: '↗', hint: 'A web link' },
    subsection: { label: 'Section', glyph: '§', hint: 'A heading that groups the fields below it', layout: true },
  };

  /** What the Build palette offers. Several entries are presets of the same underlying type. */
  CV.PALETTE = [
    { key: 'text', type: 'text', label: 'Short text', glyph: 'Aa', hint: 'A single line of text' },
    { key: 'textarea', type: 'textarea', label: 'Long text', glyph: '¶', hint: 'A paragraph of plain text' },
    { key: 'richtext', type: 'richtext', label: 'Rich text', glyph: 'B', hint: 'Bold, italic, bullets, numbering and links' },
    { key: 'fulldate', type: 'date', label: 'Full date', glyph: '31', hint: 'Day, month and year — e.g. 12 March 2024', preset: { precision: 'day' } },
    { key: 'monthyear', type: 'date', label: 'Month & year', glyph: '◷', hint: 'e.g. March 2024', preset: { precision: 'month' } },
    { key: 'year', type: 'date', label: 'Year', glyph: 'YY', hint: 'e.g. 2024', preset: { precision: 'year' } },
    { key: 'bullets', type: 'repeat', label: 'Bullet list', glyph: '•', hint: 'Unlimited bulleted items', preset: { listStyle: 'bulleted', itemLabel: 'item' } },
    { key: 'numbered', type: 'repeat', label: 'Numbered list', glyph: '1.', hint: 'Unlimited numbered items', preset: { listStyle: 'numbered', itemLabel: 'item' } },
    { key: 'number', type: 'number', label: 'Number', glyph: '#', hint: 'A numeric value' },
    { key: 'dropdown', type: 'dropdown', label: 'Dropdown', glyph: '▾', hint: 'Pick one option from a list' },
    { key: 'multiselect', type: 'multiselect', label: 'Multi-select', glyph: '☰', hint: 'Pick several options' },
    { key: 'checkbox', type: 'checkbox', label: 'Checkbox', glyph: '✓', hint: 'Yes / no' },
    { key: 'url', type: 'url', label: 'URL', glyph: '↗', hint: 'A web link' },
    { key: 'section', type: 'subsection', label: 'Section', glyph: '§', hint: 'A heading that groups the fields after it' },
  ];

  CV.WIDTHS = [3, 4, 6, 8, 9, 12];
  CV.WIDTH_LABELS = { 3: '¼', 4: '⅓', 6: '½', 8: '⅔', 9: '¾', 12: 'Full' };
  const SHORT = ['text', 'date', 'number', 'dropdown', 'url', 'checkbox'];
  CV.defaultWidth = (type) => (SHORT.includes(type) ? 6 : 12);
  CV.nearestWidth = (w) => CV.WIDTHS.reduce((best, x) => (Math.abs(x - w) < Math.abs(best - w) ? x : best), 12);

  CV.normalizeField = (fd) => ({
    id: fd.id || U.uid('fld'),
    type: CV.FIELD_TYPES[fd.type] ? fd.type : 'text',
    label: fd.label != null ? String(fd.label) : '',
    placeholder: fd.placeholder || '',
    description: fd.description || '',
    required: !!fd.required,
    hideInView: !!fd.hideInView,
    options: Array.isArray(fd.options) ? fd.options.map(String) : [],
    precision: ['day', 'month', 'year'].includes(fd.precision) ? fd.precision : 'month',
    allowPresent: !!fd.allowPresent,
    multiline: fd.multiline !== false,
    itemLabel: fd.itemLabel || '',
    listStyle: fd.listStyle === 'bulleted' ? 'bulleted' : 'numbered',
    viewHeading: fd.viewHeading || '',
    role: fd.role || '',
    width: CV.WIDTHS.includes(fd.width) ? fd.width : 12,
  });

  CV.newField = (type, overrides = {}) =>
    CV.normalizeField(Object.assign({ width: CV.defaultWidth(type) }, overrides, { id: U.uid('fld'), type, label: overrides.label || CV.FIELD_TYPES[type].label }));

  /** Convert a stored value into the shape a field type expects, without inventing data. */
  CV.coerce = (v, type) => {
    const isArr = Array.isArray(v);
    if (v == null || v === '') {
      if (type === 'repeat' || type === 'multiselect') return [];
      if (type === 'checkbox') return false;
      return '';
    }
    switch (type) {
      case 'repeat':
        if (isArr) return v.map((x) => (x == null ? '' : String(x)));
        if (typeof v === 'boolean') return v ? ['Yes'] : [];
        if (typeof v === 'string' && /<[a-z][\s\S]*>/i.test(v)) return U.htmlToText(v).split('\n').map((s) => s.replace(/^(•|\d+\.)\s*/, '')).filter((s) => s.trim());
        return [String(v)];
      case 'multiselect':
        if (isArr) return v.map(String);
        if (typeof v === 'boolean') return v ? ['Yes'] : [];
        return String(v).split(/\s*,\s*/).filter(Boolean);
      case 'checkbox':
        if (isArr) return v.length > 0;
        return v === true || /^(true|yes|1)$/i.test(String(v));
      case 'richtext':
        if (isArr) return `<ul>${v.map((x) => `<li>${U.esc(x)}</li>`).join('')}</ul>`;
        if (typeof v === 'string' && /<[a-z][\s\S]*>/i.test(v)) return v;
        return U.esc(String(v)).replace(/\n/g, '<br>');
      case 'number':
        if (typeof v === 'number') return v;
        return v !== '' && !Number.isNaN(Number(v)) ? Number(v) : String(isArr ? v.join(', ') : v);
      case 'textarea':
        if (isArr) return v.join('\n');
        if (typeof v === 'string' && /<[a-z][\s\S]*>/i.test(v)) return U.htmlToText(v);
        if (typeof v === 'boolean') return v ? 'Yes' : '';
        return String(v);
      default:
        if (isArr) return v.join(', ');
        if (typeof v === 'boolean') return v ? 'Yes' : '';
        if (typeof v === 'string' && /<[a-z][\s\S]*>/i.test(v)) return U.htmlToText(v).replace(/\n+/g, ' ');
        return String(v);
    }
  };

  const isUrl = (v) => {
    try {
      const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
      return /^https?:$/.test(u.protocol) && u.hostname.includes('.');
    } catch (e) { return false; }
  };
  CV.isUrl = isUrl;

  async function promptLink() {
    return U.modal({
      title: 'Insert link',
      body: '<label class="lbl">URL<input class="input" id="link-url" placeholder="https://example.com" autofocus></label>',
      actions: [
        { label: 'Cancel', value: null },
        {
          label: 'Insert', variant: 'btn-primary', primary: true,
          validate: (m) => {
            const v = m.querySelector('#link-url').value.trim();
            if (!v || !isUrl(v)) { m.querySelector('#link-url').classList.add('invalid'); return false; }
            return true;
          },
          value: (m) => {
            const v = m.querySelector('#link-url').value.trim();
            return /^https?:\/\//i.test(v) ? v : `https://${v}`;
          },
        },
      ],
    });
  }

  function buildControl(field, value, changed) {
    const wrap = document.createElement('div');
    wrap.className = `field field-${field.type}`;
    wrap.dataset.fieldId = field.id;
    const inputId = `f_${field.id}_${Math.random().toString(36).slice(2, 6)}`;
    const labelled = ['text', 'url', 'number', 'textarea', 'dropdown'].includes(field.type) || (field.type === 'date' && field.precision === 'day');
    wrap.innerHTML = `
      <div class="field-head"><label class="field-label" id="${inputId}-label" ${labelled ? `for="${inputId}"` : ''}>${U.esc(field.label || 'Untitled field')}${field.required ? '<span class="req" title="Required">*</span>' : ''}</label></div>
      ${field.description ? `<p class="field-help" id="${inputId}-help">${U.esc(field.description)}</p>` : ''}
      <div class="field-control"></div>
      <p class="field-error" role="alert"></p>`;
    const box = wrap.querySelector('.field-control');
    const errEl = wrap.querySelector('.field-error');
    const ph = U.esc(field.placeholder || '');
    const describedBy = field.description ? `aria-describedby="${inputId}-help"` : '';
    let api;

    switch (field.type) {
      case 'text':
      case 'url':
      case 'number': {
        const t = field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : 'text';
        box.innerHTML = `<input class="input" id="${inputId}" type="${t}" ${t === 'number' ? 'step="any"' : ''} placeholder="${ph}" ${describedBy} ${field.required ? 'aria-required="true"' : ''}>`;
        const inp = box.firstElementChild;
        inp.value = value == null ? '' : value;
        inp.addEventListener('input', changed);
        api = {
          get: () => (t === 'number' ? (inp.value === '' ? '' : Number(inp.value)) : inp.value),
          focus: () => inp.focus(),
        };
        break;
      }
      case 'textarea': {
        box.innerHTML = `<textarea class="input" id="${inputId}" rows="3" placeholder="${ph}" ${describedBy}></textarea>`;
        const ta = box.firstElementChild;
        ta.value = value || '';
        ta.addEventListener('input', () => { U.autoGrow(ta); changed(); });
        requestAnimationFrame(() => U.autoGrow(ta));
        api = { get: () => ta.value, focus: () => ta.focus() };
        break;
      }
      case 'richtext': {
        const tools = [['bold', '<b>B</b>', 'Bold'], ['italic', '<i>I</i>', 'Italic'], ['underline', '<u>U</u>', 'Underline'],
          ['insertUnorderedList', '•&nbsp;List', 'Bulleted list'], ['insertOrderedList', '1.&nbsp;List', 'Numbered list'],
          ['createLink', 'Link', 'Insert link'], ['removeFormat', 'Clear', 'Clear formatting']];
        box.innerHTML = `<div class="rte">
          <div class="rte-toolbar" role="toolbar" aria-label="Formatting">${tools.map(([c, t, l]) =>
            `<button type="button" class="rte-btn" data-cmd="${c}" title="${l}" aria-label="${l}">${t}</button>`).join('')}</div>
          <div class="rte-content" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="${inputId}-label" data-placeholder="${ph}"></div></div>`;
        const ed = box.querySelector('.rte-content');
        ed.innerHTML = U.sanitizeHtml(value || '');
        const bar = box.querySelector('.rte-toolbar');
        bar.addEventListener('mousedown', (e) => e.preventDefault());
        bar.addEventListener('click', async (e) => {
          const b = e.target.closest('[data-cmd]');
          if (!b) return;
          const cmd = b.dataset.cmd;
          if (cmd === 'createLink') {
            const sel = window.getSelection();
            const range = sel.rangeCount && ed.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
            const url = await promptLink();
            if (!url) return;
            ed.focus();
            if (range) { sel.removeAllRanges(); sel.addRange(range); }
            if (!range || range.collapsed) document.execCommand('insertHTML', false, `<a href="${U.esc(url)}">${U.esc(url)}</a>`);
            else document.execCommand('createLink', false, url);
          } else {
            ed.focus();
            document.execCommand(cmd, false, null);
          }
          changed();
        });
        ed.addEventListener('input', changed);
        ed.addEventListener('paste', (e) => {
          const html = e.clipboardData.getData('text/html');
          const text = e.clipboardData.getData('text/plain');
          e.preventDefault();
          if (html) document.execCommand('insertHTML', false, U.sanitizeHtml(html));
          else document.execCommand('insertText', false, text);
        });
        api = {
          get: () => { const c = U.sanitizeHtml(ed.innerHTML); return CV.data.isEmpty(c) ? '' : c; },
          focus: () => ed.focus(),
        };
        break;
      }
      case 'date': {
        const prec = field.precision || 'month';
        const present = value === 'present';
        const v = present ? '' : String(value || '');
        const parts = v.split('-');
        const lbl = U.esc(field.label);
        let html = '';
        if (prec === 'day') html = `<input class="input input-date" type="date" id="${inputId}" ${describedBy}>`;
        else if (prec === 'month') {
          html = `<div class="date-split"><select class="input input-month" aria-label="${lbl} — month"><option value="">Month</option>${
            U.MONTHS.map((m, i) => `<option value="${String(i + 1).padStart(2, '0')}">${m}</option>`).join('')}</select>
            <input class="input input-year" type="number" inputmode="numeric" min="1900" max="2100" placeholder="Year" aria-label="${lbl} — year"></div>`;
        } else {
          html = `<input class="input input-year" type="number" inputmode="numeric" min="1900" max="2100" placeholder="Year" aria-label="${lbl} — year">`;
        }
        if (field.allowPresent) html += '<label class="check-inline present-label"><input type="checkbox" class="present-toggle"> Present / ongoing</label>';
        box.innerHTML = `<div class="date-row">${html}</div>`;
        const dayInp = box.querySelector('.input-date');
        const monSel = box.querySelector('.input-month');
        const yearInp = box.querySelector('.input-year');
        const pres = box.querySelector('.present-toggle');
        if (dayInp) dayInp.value = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : (/^\d{4}$/.test(parts[0] || '') ? `${parts[0]}-${parts[1] || '01'}-01` : '');
        if (monSel) monSel.value = parts[1] || '';
        if (yearInp) yearInp.value = /^\d{4}$/.test(parts[0] || '') ? parts[0] : '';
        if (pres) pres.checked = present;
        const sync = () => { const d = pres && pres.checked; [dayInp, monSel, yearInp].forEach((x) => { if (x) x.disabled = d; }); };
        sync();
        box.addEventListener('input', changed);
        box.addEventListener('change', () => { sync(); changed(); });
        api = {
          get: () => {
            if (pres && pres.checked) return 'present';
            if (dayInp) return dayInp.value || '';
            const y = (yearInp.value || '').trim();
            if (!/^\d{4}$/.test(y)) return '';
            return monSel && monSel.value ? `${y}-${monSel.value}` : y;
          },
          check: () => {
            if (pres && pres.checked) return '';
            const y = yearInp ? (yearInp.value || '').trim() : '';
            if (monSel && monSel.value && !/^\d{4}$/.test(y)) return 'Enter a 4-digit year.';
            if (yearInp && y && !/^\d{4}$/.test(y)) return 'Enter a 4-digit year.';
            return '';
          },
          focus: () => (dayInp || monSel || yearInp).focus(),
        };
        break;
      }
      case 'dropdown': {
        const opts = [...field.options];
        if (value && !opts.includes(value)) opts.push(value); // keep values whose option was removed
        box.innerHTML = `<select class="input" id="${inputId}" ${describedBy}><option value="">${ph || 'Select…'}</option>${
          opts.map((o) => `<option value="${U.esc(o)}">${U.esc(o)}${field.options.includes(o) ? '' : ' (no longer an option)'}</option>`).join('')}</select>`;
        const sel = box.firstElementChild;
        sel.value = value || '';
        sel.addEventListener('change', changed);
        api = { get: () => sel.value, focus: () => sel.focus() };
        break;
      }
      case 'multiselect': {
        const vals = Array.isArray(value) ? value : [];
        const opts = [...field.options, ...vals.filter((x) => !field.options.includes(x))];
        box.innerHTML = `<div class="check-group" role="group" aria-labelledby="${inputId}-label">${opts.length ? opts.map((o) =>
          `<label class="check-chip"><input type="checkbox" value="${U.esc(o)}" ${vals.includes(o) ? 'checked' : ''}> <span>${U.esc(o)}</span></label>`).join('')
          : '<span class="muted small">No options configured.</span>'}</div>`;
        box.addEventListener('change', changed);
        api = {
          get: () => Array.from(box.querySelectorAll('input:checked')).map((i) => i.value),
          focus: () => { const i = box.querySelector('input'); if (i) i.focus(); },
        };
        break;
      }
      case 'checkbox': {
        box.innerHTML = `<label class="check-inline"><input type="checkbox" id="${inputId}" ${value ? 'checked' : ''}> ${U.esc(field.placeholder || 'Yes')}</label>`;
        const cb = box.querySelector('input');
        cb.addEventListener('change', changed);
        api = { get: () => cb.checked, focus: () => cb.focus() };
        break;
      }
      case 'repeat': {
        const items = Array.isArray(value) && value.length ? value : [''];
        const itemName = field.itemLabel || 'entry';
        box.innerHTML = `<ol class="repeat-list" aria-labelledby="${inputId}-label"></ol>
          <button type="button" class="btn btn-sm btn-ghost repeat-add">${U.icon('plus')} Add ${U.esc(itemName)}</button>`;
        const list = box.querySelector('.repeat-list');
        const renumber = () => list.querySelectorAll('.repeat-num').forEach((n, i) => { n.textContent = field.listStyle === 'bulleted' ? '•' : `${i + 1}.`; });
        const addItem = (text = '', focus = false, after = null) => {
          const li = document.createElement('li');
          li.className = 'repeat-item';
          li.innerHTML = `<span class="repeat-num" aria-hidden="true"></span>
            ${field.multiline ? `<textarea class="input" rows="1" placeholder="${ph}" aria-label="${U.esc(itemName)}"></textarea>`
              : `<input class="input" type="text" placeholder="${ph}" aria-label="${U.esc(itemName)}">`}
            <div class="repeat-actions">
              <button type="button" class="icon-btn" data-r="up" title="Move up" aria-label="Move up">${U.icon('arrow-up')}</button>
              <button type="button" class="icon-btn" data-r="down" title="Move down" aria-label="Move down">${U.icon('arrow-down')}</button>
              <button type="button" class="icon-btn danger" data-r="remove" title="Remove" aria-label="Remove ${U.esc(itemName)}">${U.icon('x')}</button>
            </div>`;
          const inp = li.querySelector('.input');
          inp.value = text;
          if (after) after.after(li); else list.appendChild(li);
          if (field.multiline) requestAnimationFrame(() => U.autoGrow(inp));
          renumber();
          if (focus) inp.focus();
        };
        items.forEach((t) => addItem(t));
        box.querySelector('.repeat-add').addEventListener('click', () => { addItem('', true); changed(); });
        list.addEventListener('input', (e) => { if (e.target.tagName === 'TEXTAREA') U.autoGrow(e.target); changed(); });
        list.addEventListener('keydown', (e) => {
          if (e.target.tagName !== 'INPUT') return;
          if (e.key === 'Enter') { e.preventDefault(); addItem('', true, e.target.closest('li')); changed(); }
          if (e.key === 'Backspace' && e.target.value === '' && list.children.length > 1) {
            e.preventDefault();
            const li = e.target.closest('li');
            const next = li.previousElementSibling || li.nextElementSibling;
            li.remove();
            renumber();
            if (next) next.querySelector('.input').focus();
            changed();
          }
        });
        list.addEventListener('click', (e) => {
          const b = e.target.closest('[data-r]');
          if (!b) return;
          const li = b.closest('li');
          const a = b.dataset.r;
          if (a === 'up' && li.previousElementSibling) li.previousElementSibling.before(li);
          if (a === 'down' && li.nextElementSibling) li.nextElementSibling.after(li);
          if (a === 'remove') {
            li.remove();
            if (!list.children.length) addItem('');
          }
          renumber();
          b.focus();
          changed();
        });
        api = {
          get: () => Array.from(list.querySelectorAll('.input')).map((i) => i.value).filter((v) => v.trim() !== ''),
          focus: () => list.querySelector('.input').focus(),
        };
        break;
      }
      default:
        box.textContent = 'Unsupported field type';
        api = { get: () => value, focus: () => {} };
    }

    api.el = wrap;
    api.field = field;
    api.setError = (msg) => {
      errEl.textContent = msg || '';
      wrap.classList.toggle('has-error', !!msg);
    };
    return api;
  }

  function validateField(ctrl) {
    const { field } = ctrl;
    const v = ctrl.get();
    if (ctrl.check) { const m = ctrl.check(); if (m) return m; }
    if (field.required && CV.data.isEmpty(v)) return `${field.label || 'This field'} is required.`;
    if (field.type === 'url' && !CV.data.isEmpty(v) && !isUrl(String(v).trim())) return 'Enter a valid web address, e.g. https://example.com';
    return '';
  }

  CV.renderer = {
    /**
     * Render a dynamic form. Returns { getValues, validate, controls }.
     * opts.fields: render only these fields (used for single-field previews)
     * opts.onChange(fieldId)
     */
    render(container, form, values = {}, opts = {}) {
      container.innerHTML = '';
      const formEl = document.createElement('div');
      formEl.className = `dyn-form ${opts.fields ? 'single' : 'grid-form'}`;
      const controls = [];
      let group = formEl;
      (opts.fields || form.fields).forEach((field) => {
        if (field.type === 'subsection') {
          const sec = document.createElement('section');
          sec.className = 'form-subsection';
          sec.innerHTML = `<h3 class="subsection-title">${U.esc(field.label || 'Subsection')}</h3>${field.description ? `<p class="field-help">${U.esc(field.description)}</p>` : ''}`;
          formEl.appendChild(sec);
          group = sec;
          return;
        }
        const ctrl = buildControl(field, CV.coerce(values[field.id], field.type), () => {
          ctrl.setError('');
          if (opts.onChange) opts.onChange(field.id);
        });
        if (!opts.fields) ctrl.el.style.gridColumn = `span ${field.width || 12}`;
        group.appendChild(ctrl.el);
        controls.push(ctrl);
      });
      container.appendChild(formEl);
      return {
        controls,
        getValues() {
          const out = {};
          controls.forEach((c) => { out[c.field.id] = c.get(); });
          return out;
        },
        validate() {
          const errors = [];
          controls.forEach((c) => {
            const msg = validateField(c);
            c.setError(msg);
            if (msg) errors.push({ field: c.field, msg, ctrl: c });
          });
          if (errors.length) {
            errors[0].ctrl.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
            errors[0].ctrl.focus();
          }
          return errors;
        },
      };
    },
  };
})();
