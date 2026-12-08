/* CareerVault — data manager
 * Keeps an in-memory cache of forms and records (write-through to IndexedDB),
 * plus helpers for titles, periods, sorting, statistics, export/import and snapshots.
 */
(function () {
  'use strict';
  const CV = window.CV;
  const U = CV.util;
  const DB = CV.db;

  const APP_ID = 'CareerVault';
  const SCHEMA_VERSION = 1;
  const MAX_SNAPSHOTS = 15;

  const D = (CV.data = { forms: [], records: [], settings: {}, listeners: new Set(), APP_ID, SCHEMA_VERSION, MAX_SNAPSHOTS });
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('careervault') : null;
  const broadcast = () => {
    if (channel) channel.postMessage('changed');
    if (CV.storage) CV.storage.changed();
  };

  async function load() {
    const [forms, records, settings] = await Promise.all([
      DB.getAll('forms'), DB.getAll('records'), DB.getAll('settings'),
    ]);
    D.forms = forms.map(normalizeForm);
    D.records = records.map(normalizeRecord);
    D.settings = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  }

  D.init = async () => {
    await load();
    if (channel) {
      channel.onmessage = async (e) => {
        if (e.data === 'changed') { await load(); D.emit('external'); }
      };
    }
    try { await D.maybeDailySnapshot(); } catch (e) { console.warn('Snapshot failed', e); }
  };
  D.reload = load;
  D.onChange = (fn) => { D.listeners.add(fn); return () => D.listeners.delete(fn); };
  D.emit = (src) => D.listeners.forEach((fn) => { try { fn(src); } catch (e) { console.error(e); } });

  /* ---------- Normalisation ---------- */
  function normalizeForm(f) {
    return {
      id: f.id,
      name: f.name || 'Untitled section',
      description: f.description || '',
      kind: f.kind || 'custom',
      status: f.status === 'final' ? 'final' : 'draft',
      order: typeof f.order === 'number' ? f.order : 0,
      display: Object.assign({ titleField: '', subtitleField: '', startField: '', endField: '', periodLabel: '' }, f.display || {}),
      fields: (f.fields || []).map((x) => CV.normalizeField(x)),
      archivedFields: (f.archivedFields || []).map((x) => CV.normalizeField(x)),
      createdAt: f.createdAt || U.now(),
      updatedAt: f.updatedAt || U.now(),
      finalizedAt: f.finalizedAt || null,
    };
  }
  function normalizeRecord(r) {
    return {
      id: r.id,
      formId: r.formId,
      values: r.values && typeof r.values === 'object' ? r.values : {},
      fieldMeta: r.fieldMeta && typeof r.fieldMeta === 'object' ? r.fieldMeta : {},
      status: r.status === 'complete' ? 'complete' : 'draft',
      createdAt: r.createdAt || U.now(),
      updatedAt: r.updatedAt || U.now(),
    };
  }
  D.normalizeForm = normalizeForm;

  /* ---------- Generic value helpers ---------- */
  D.isEmpty = (v) => {
    if (v == null) return true;
    if (typeof v === 'string') return v.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() === '';
    if (Array.isArray(v)) return v.every((x) => D.isEmpty(x));
    if (typeof v === 'boolean') return v === false;
    if (typeof v === 'number') return Number.isNaN(v);
    return false;
  };

  D.valueToText = (v, field) => {
    if (D.isEmpty(v)) return '';
    const type = field ? field.type : (Array.isArray(v) ? 'repeat' : 'text');
    switch (type) {
      case 'date': return U.formatDate(v, field && field.precision);
      case 'checkbox': return v ? 'Yes' : 'No';
      case 'richtext': return U.htmlToText(String(v));
      case 'multiselect': return (Array.isArray(v) ? v : [v]).filter((x) => !D.isEmpty(x)).join(', ');
      case 'repeat': return (Array.isArray(v) ? v : [v]).filter((x) => !D.isEmpty(x)).join('\n');
      default: return Array.isArray(v) ? v.join(', ') : String(v);
    }
  };

  /* ---------- Forms ---------- */
  D.getForm = (id) => D.forms.find((f) => f.id === id) || null;
  D.sortedForms = () => [...D.forms].sort((a, b) => (a.order - b.order) || a.name.localeCompare(b.name));
  D.finalForms = () => D.sortedForms().filter((f) => f.status === 'final');
  /** Forms usable in Update Mode: finalized ones, plus drafts that already hold records. */
  D.editableForms = () => D.sortedForms().filter((f) => f.status === 'final' || D.recordsFor(f.id).length > 0);
  D.dataFields = (form) => form.fields.filter((f) => f.type !== 'subsection');

  D.saveForm = async (form) => {
    form.updatedAt = U.now();
    const copy = U.clone(form);
    await DB.put('forms', copy);
    const i = D.forms.findIndex((f) => f.id === form.id);
    if (i >= 0) D.forms[i] = U.clone(copy); else D.forms.push(U.clone(copy));
    broadcast();
    return copy;
  };

  D.deleteForm = async (id) => {
    await D.createSnapshot('Before deleting a section');
    const recIds = D.records.filter((r) => r.formId === id).map((r) => r.id);
    await DB.deleteFormCascade(id, recIds);
    D.forms = D.forms.filter((f) => f.id !== id);
    D.records = D.records.filter((r) => r.formId !== id);
    broadcast();
  };

  D.duplicateForm = async (id) => {
    const f = U.clone(D.getForm(id));
    f.id = U.uid('form');
    f.name = `${f.name} (copy)`;
    f.status = 'draft';
    f.finalizedAt = null;
    f.createdAt = U.now();
    f.order = Math.max(0, ...D.forms.map((x) => x.order)) + 1;
    return D.saveForm(f);
  };

  D.reorderForm = async (id, dir) => {
    const list = D.sortedForms();
    const i = list.findIndex((f) => f.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const changed = [];
    list.forEach((f, idx) => { if (f.order !== idx) { f.order = idx; changed.push(f); } });
    for (const f of changed) await D.saveForm(U.clone(f));
  };

  const fieldExists = (form, id, types) => {
    const f = id && form.fields.find((x) => x.id === id);
    return f && (!types || types.includes(f.type)) ? f : null;
  };
  const TITLE_TYPES = ['text', 'dropdown', 'number', 'url'];
  D.titleFieldId = (form) => {
    const f = fieldExists(form, form.display.titleField, TITLE_TYPES) || form.fields.find((x) => x.type === 'text');
    return f ? f.id : null;
  };
  D.subtitleFieldId = (form) => {
    const f = fieldExists(form, form.display.subtitleField, TITLE_TYPES);
    return f && f.id !== D.titleFieldId(form) ? f.id : null;
  };
  D.startFieldId = (form) => { const f = fieldExists(form, form.display.startField, ['date']); return f ? f.id : null; };
  D.endFieldId = (form) => { const f = fieldExists(form, form.display.endField, ['date']); return f ? f.id : null; };

  /* ---------- Records ---------- */
  D.recordsFor = (formId) => D.records.filter((r) => r.formId === formId);
  D.getRecord = (id) => D.records.find((r) => r.id === id) || null;
  D.newRecord = (formId) => normalizeRecord({ id: U.uid('rec'), formId, values: {}, status: 'draft' });

  D.saveRecord = async (rec) => {
    const form = D.getForm(rec.formId);
    rec.updatedAt = U.now();
    rec.fieldMeta = rec.fieldMeta || {};
    if (form) {
      form.fields.forEach((f) => {
        if (f.type !== 'subsection' && rec.values[f.id] !== undefined) rec.fieldMeta[f.id] = { label: f.label, type: f.type };
      });
    }
    const copy = U.clone(rec);
    await DB.put('records', copy);
    const i = D.records.findIndex((r) => r.id === rec.id);
    if (i >= 0) D.records[i] = U.clone(copy); else D.records.push(U.clone(copy));
    broadcast();
    return copy;
  };

  D.deleteRecord = async (id) => {
    await DB.delete('records', id);
    D.records = D.records.filter((r) => r.id !== id);
    broadcast();
  };

  D.duplicateRecord = async (id) => {
    const src = D.getRecord(id);
    const form = D.getForm(src.formId);
    const r = U.clone(src);
    r.id = U.uid('rec');
    r.createdAt = U.now();
    r.status = 'draft';
    const tf = form && D.titleFieldId(form);
    if (tf && typeof r.values[tf] === 'string' && r.values[tf].trim()) r.values[tf] += ' (copy)';
    return D.saveRecord(r);
  };

  D.recordTitle = (rec, form) => {
    const tf = form && D.titleFieldId(form);
    const v = tf ? rec.values[tf] : '';
    return D.isEmpty(v) ? 'Untitled entry' : String(v);
  };
  D.recordSubtitle = (rec, form) => {
    const sf = form && D.subtitleFieldId(form);
    return sf && !D.isEmpty(rec.values[sf]) ? String(rec.values[sf]) : '';
  };
  D.recordPeriod = (rec, form) => {
    const s = D.startFieldId(form);
    const e = D.endFieldId(form);
    if (!s && !e) return '';
    const sf = s && form.fields.find((f) => f.id === s);
    const ef = e && form.fields.find((f) => f.id === e);
    const sv = s ? U.formatDate(rec.values[s], sf.precision) : '';
    const ev = e ? U.formatDate(rec.values[e], ef.precision) : '';
    if (sv && ev) return sv === ev ? sv : `${sv} – ${ev}`;
    return sv || ev;
  };
  D.recordText = (rec, form) => {
    const parts = [];
    form.fields.forEach((f) => { if (f.type !== 'subsection') parts.push(D.valueToText(rec.values[f.id], f)); });
    Object.keys(rec.values).forEach((k) => {
      if (!form.fields.some((f) => f.id === k)) parts.push(D.valueToText(rec.values[k], (rec.fieldMeta || {})[k]));
    });
    return parts.join(' \n ').toLowerCase();
  };

  D.sortRecords = (records, form, mode = 'date-desc') => {
    const s = D.startFieldId(form) || (form.fields.find((f) => f.type === 'date') || {}).id;
    const e = D.endFieldId(form);
    const key = (r) => U.dateSortKey(s ? r.values[s] : '');
    const endKey = (r) => U.dateSortKey(e ? r.values[e] : '');
    const list = [...records];
    const byTitle = (a, b) => D.recordTitle(a, form).localeCompare(D.recordTitle(b, form));
    switch (mode) {
      case 'date-asc': return list.sort((a, b) => key(a).localeCompare(key(b)) || endKey(a).localeCompare(endKey(b)) || byTitle(a, b));
      case 'updated': return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      case 'title': return list.sort(byTitle);
      default: return list.sort((a, b) => key(b).localeCompare(key(a)) || endKey(b).localeCompare(endKey(a)) || b.updatedAt.localeCompare(a.updatedAt));
    }
  };

  /* ---------- Statistics ---------- */
  D.stats = () => {
    const empIds = new Set(D.forms.filter((f) => f.kind === 'employment').map((f) => f.id));
    const empRecords = D.records.filter((r) => empIds.has(r.formId));
    const orgs = new Set();
    empRecords.forEach((r) => {
      const f = D.getForm(r.formId);
      const of = f.fields.find((x) => x.role === 'organization')
        || f.fields.find((x) => ['text', 'dropdown'].includes(x.type) && /organi[sz]ation|company|employer|institution/i.test(x.label));
      const v = of && r.values[of.id];
      if (v && String(v).trim()) orgs.add(String(v).trim().toLowerCase());
    });
    let achievements = 0;
    let responsibilities = 0;
    let projects = 0;
    D.records.forEach((r) => {
      const f = D.getForm(r.formId);
      if (!f) return;
      f.fields.forEach((fd) => {
        if (fd.type !== 'repeat') return;
        const arr = Array.isArray(r.values[fd.id]) ? r.values[fd.id] : [];
        const n = arr.filter((x) => !D.isEmpty(x)).length;
        if (/achiev|accomplish/i.test(fd.label)) achievements += n;
        else if (/responsib|dut(y|ies)/i.test(fd.label)) responsibilities += n;
        else if (/project/i.test(fd.label)) projects += n;
      });
    });
    projects += D.records.filter((r) => (D.getForm(r.formId) || {}).kind === 'projects').length;
    return {
      employment: empRecords.length,
      organizations: orgs.size,
      achievements,
      responsibilities,
      projects,
      sections: D.forms.length,
      records: D.records.length,
      drafts: D.records.filter((r) => r.status === 'draft').length,
    };
  };

  /* ---------- Settings ---------- */
  D.setSetting = async (key, value) => {
    D.settings[key] = value;
    await DB.put('settings', { key, value });
  };

  /* ---------- Export / import ---------- */
  D.exportData = () => ({
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: U.now(),
    counts: { forms: D.forms.length, records: D.records.length },
    forms: U.clone(D.forms),
    records: U.clone(D.records),
  });

  D.exportToFile = async () => {
    const data = D.exportData();
    const stamp = new Date().toISOString().slice(0, 10);
    U.download(`careervault-backup-${stamp}.json`, JSON.stringify(data, null, 2));
    await D.setSetting('lastExportAt', U.now());
  };

  D.validateImport = (obj) => {
    const errors = [];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['The file does not contain a CareerVault backup object.'] };
    if (obj.app !== APP_ID) errors.push('This file was not exported from CareerVault (missing "app": "CareerVault").');
    if (!Array.isArray(obj.forms)) errors.push('The backup has no "forms" list.');
    if (!Array.isArray(obj.records)) errors.push('The backup has no "records" list.');
    if (errors.length) return { ok: false, errors };
    if (typeof obj.schemaVersion === 'number' && obj.schemaVersion > SCHEMA_VERSION) {
      errors.push(`This backup uses a newer format (v${obj.schemaVersion}) than this version of CareerVault (v${SCHEMA_VERSION}).`);
    }
    const formIds = new Set();
    obj.forms.forEach((f, i) => {
      if (!f || typeof f.id !== 'string' || !f.id) { errors.push(`Section #${i + 1} has no id.`); return; }
      if (formIds.has(f.id)) errors.push(`Section id "${f.id}" appears twice.`);
      formIds.add(f.id);
      if (!Array.isArray(f.fields)) { errors.push(`Section "${f.name || f.id}" has no field list.`); return; }
      const fids = new Set();
      f.fields.forEach((fd, j) => {
        if (!fd || typeof fd.id !== 'string' || !CV.FIELD_TYPES[fd.type]) errors.push(`Section "${f.name || f.id}": field #${j + 1} is invalid.`);
        else if (fids.has(fd.id)) errors.push(`Section "${f.name || f.id}": duplicate field id "${fd.id}".`);
        else fids.add(fd.id);
      });
    });
    const recIds = new Set();
    obj.records.forEach((r, i) => {
      if (!r || typeof r.id !== 'string' || !r.id) { errors.push(`Record #${i + 1} has no id.`); return; }
      if (recIds.has(r.id)) errors.push(`Record id "${r.id}" appears twice.`);
      recIds.add(r.id);
      if (!r.values || typeof r.values !== 'object') errors.push(`Record "${r.id}" has no values object.`);
      if (!formIds.has(r.formId)) errors.push(`Record "${r.id}" belongs to a section that is not in the file.`);
    });
    return {
      ok: errors.length === 0,
      errors: errors.slice(0, 12).concat(errors.length > 12 ? [`…and ${errors.length - 12} more problems.`] : []),
      summary: { forms: obj.forms.length, records: obj.records.length, exportedAt: obj.exportedAt || null },
    };
  };

  D.importData = async (obj, mode = 'replace') => {
    await D.createSnapshot('Before import');
    const forms = obj.forms.map(normalizeForm);
    const records = obj.records.map(normalizeRecord);
    if (mode === 'replace') {
      await DB.replaceAll({ forms, records });
    } else {
      // Merge: add new items; for matching ids keep whichever was updated most recently.
      const newer = (incoming, existing) => !existing || (incoming.updatedAt || '') >= (existing.updatedAt || '');
      const f2 = forms.filter((f) => newer(f, D.getForm(f.id)));
      const r2 = records.filter((r) => newer(r, D.getRecord(r.id)));
      await DB.putMany('forms', f2);
      await DB.putMany('records', r2);
    }
    await load();
    broadcast();
  };

  /* ---------- Snapshots (internal automatic backups) ---------- */
  D.createSnapshot = async (reason = 'Manual snapshot') => {
    if (!D.forms.length && !D.records.length) return null;
    const snap = {
      id: U.uid('snap'),
      createdAt: U.now(),
      reason,
      counts: { forms: D.forms.length, records: D.records.length },
      data: D.exportData(),
    };
    await DB.put('snapshots', snap);
    await D.setSetting('lastSnapshotAt', snap.createdAt);
    const all = (await DB.getAll('snapshots')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (all.length > MAX_SNAPSHOTS) await DB.deleteMany('snapshots', all.slice(MAX_SNAPSHOTS).map((s) => s.id));
    return snap;
  };
  D.listSnapshots = async () => (await DB.getAll('snapshots')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  D.deleteSnapshot = (id) => DB.delete('snapshots', id);
  D.deleteAllSnapshots = () => DB.clear('snapshots');
  D.restoreSnapshot = async (id) => {
    const snap = await DB.get('snapshots', id);
    if (!snap) throw new Error('Snapshot not found');
    await D.createSnapshot('Before restoring a snapshot');
    await DB.replaceAll({ forms: snap.data.forms.map(normalizeForm), records: snap.data.records.map(normalizeRecord) });
    await load();
    broadcast();
  };
  D.maybeDailySnapshot = async () => {
    const last = D.settings.lastSnapshotAt;
    if (!last || Date.now() - Date.parse(last) > 864e5) await D.createSnapshot('Daily automatic snapshot');
  };

  D.eraseAll = async () => {
    await D.createSnapshot('Before erasing all data');
    await DB.replaceAll({ forms: [], records: [] });
    await load();
    broadcast();
  };
})();
