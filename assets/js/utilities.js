/* CareerVault — shared utilities (no dependencies) */
(function () {
  'use strict';
  const CV = (window.CV = window.CV || {});
  const U = (CV.util = {});

  U.uid = (prefix = 'id') =>
    `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

  U.now = () => new Date().toISOString();

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);

  U.icon = (name, cls = '') =>
    `<svg class="icon ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;

  U.clone = (o) =>
    typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o));

  /** Debounce with flush / cancel / pending helpers. */
  U.debounce = (fn, ms) => {
    let timer = null;
    let args = [];
    const d = (...a) => {
      args = a;
      clearTimeout(timer);
      timer = setTimeout(() => { timer = null; fn(...args); }, ms);
    };
    d.flush = () => {
      if (timer) { clearTimeout(timer); timer = null; return fn(...args); }
      return undefined;
    };
    d.cancel = () => { clearTimeout(timer); timer = null; };
    d.pending = () => timer !== null;
    return d;
  };

  U.plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;

  /* ---------- Dates ---------- */
  U.MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];

  /** value: 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' | 'present' */
  U.formatDate = (value, precision) => {
    if (!value) return '';
    if (value === 'present') return 'Present';
    const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(String(value));
    if (!m) return String(value);
    const [, y, mo, d] = m;
    if (!mo || precision === 'year') return y;
    const month = U.MONTHS[parseInt(mo, 10) - 1] || mo;
    if (d && precision === 'day') return `${parseInt(d, 10)} ${month} ${y}`;
    return `${month} ${y}`;
  };

  U.dateSortKey = (v) => (v === 'present' ? '9999-12-31' : String(v || ''));

  U.relativeTime = (iso) => {
    if (!iso) return '';
    const diff = (Date.now() - Date.parse(iso)) / 1000;
    if (diff < 45) return 'just now';
    if (diff < 3600) return `${Math.round(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.round(diff / 3600)} h ago`;
    if (diff < 86400 * 7) return `${Math.round(diff / 86400)} d ago`;
    return U.formatDateTime(iso, true);
  };

  U.formatDateTime = (iso, dateOnly = false) => {
    if (!iso) return '';
    const d = new Date(iso);
    const opts = dateOnly
      ? { year: 'numeric', month: 'short', day: 'numeric' }
      : { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return d.toLocaleString(undefined, opts);
  };

  /* ---------- HTML sanitising (rich text) ---------- */
  const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'P', 'BR', 'UL', 'OL', 'LI', 'A',
    'H3', 'H4', 'BLOCKQUOTE', 'DIV', 'SPAN', 'SUB', 'SUP', 'CODE', 'PRE']);
  const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'TITLE',
    'HEAD', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA',
    'SELECT', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS']);

  U.sanitizeHtml = (html) => {
    if (!html) return '';
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === 1) {
          const tag = child.tagName.toUpperCase();
          if (DROP.has(tag)) { child.remove(); return; }
          walk(child);
          if (!ALLOWED.has(tag)) {
            let repl;
            if (/^H[1-6]$/.test(tag)) repl = doc.createElement('h4');
            else repl = doc.createDocumentFragment();
            while (child.firstChild) repl.appendChild(child.firstChild);
            child.replaceWith(repl);
            return;
          }
          Array.from(child.attributes).forEach((a) => {
            if (!(tag === 'A' && a.name === 'href')) child.removeAttribute(a.name);
          });
          if (tag === 'A') {
            const href = (child.getAttribute('href') || '').trim();
            if (!/^(https?:|mailto:)/i.test(href)) child.removeAttribute('href');
            else { child.setAttribute('target', '_blank'); child.setAttribute('rel', 'noopener noreferrer'); }
          }
        } else if (child.nodeType !== 3) {
          child.remove();
        }
      });
    };
    walk(doc.body);
    return doc.body.innerHTML.trim();
  };

  /** Convert (sanitised) HTML to readable plain text, keeping list structure. */
  U.htmlToText = (html) => {
    if (!html) return '';
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
    const out = [];
    const BLOCK = /^(P|DIV|H\d|BLOCKQUOTE|PRE)$/;
    const walk = (node, ctx) => {
      node.childNodes.forEach((n) => {
        if (n.nodeType === 3) { out.push(n.textContent.replace(/\s+/g, ' ')); return; }
        if (n.nodeType !== 1) return;
        const t = n.tagName;
        if (t === 'BR') { out.push('\n'); return; }
        if (t === 'UL' || t === 'OL') { out.push('\n'); walk(n, { ordered: t === 'OL', n: 0 }); out.push('\n'); return; }
        if (t === 'LI') {
          ctx.n = (ctx.n || 0) + 1;
          out.push('\n' + (ctx.ordered ? `${ctx.n}. ` : '• '));
          walk(n, {});
          return;
        }
        if (BLOCK.test(t)) { out.push('\n'); walk(n, ctx); out.push('\n'); return; }
        walk(n, ctx);
      });
    };
    walk(doc.body, {});
    return out.join('')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  };

  /* ---------- Clipboard ---------- */
  function legacyCopy(text, html) {
    const el = document.createElement(html ? 'div' : 'textarea');
    el.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;white-space:pre-wrap;';
    if (html) { el.setAttribute('contenteditable', 'true'); el.innerHTML = html; } else { el.value = text; }
    document.body.appendChild(el);
    let ok = false;
    try {
      if (html) {
        const r = document.createRange();
        r.selectNodeContents(el);
        const s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
      } else {
        el.select();
      }
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    el.remove();
    try { window.getSelection().removeAllRanges(); } catch (e) { /* ignore */ }
    return ok;
  }

  /** Copies plain text (and optionally HTML so formatting survives pasting into Word/Docs). */
  U.copy = async (text, html) => {
    try {
      if (html && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        })]);
        return true;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall back below */ }
    return legacyCopy(text, html);
  };

  /* ---------- Toasts ---------- */
  U.toast = (msg, type = 'info', ms = 2800) => {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const icon = type === 'error' ? 'alert' : type === 'success' ? 'check' : 'clock';
    t.innerHTML = `${U.icon(icon)}<span>${U.esc(msg)}</span>`;
    root.appendChild(t);
    while (root.children.length > 3) root.firstElementChild.remove();
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 250);
    }, ms);
  };

  /* ---------- Modals ---------- */
  /**
   * actions: [{ label, value, variant, primary, validate(modal) }]
   * value may be a function(modal) => result.
   */
  U.modal = ({ title, body = '', actions = [{ label: 'Close', value: null }], size = '', onOpen } = {}) =>
    new Promise((resolve) => {
      const root = document.getElementById('modal-root');
      const prevFocus = document.activeElement;
      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop';
      wrap.innerHTML = `
        <div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div class="modal-head">
            <h2 id="modal-title">${U.esc(title)}</h2>
            <button type="button" class="icon-btn" data-close aria-label="Close">${U.icon('x')}</button>
          </div>
          <div class="modal-body">${body}</div>
          <div class="modal-foot">${actions.map((a, i) =>
            `<button type="button" class="btn ${a.variant || ''}" data-action-index="${i}">${U.esc(a.label)}</button>`).join('')}</div>
        </div>`;
      root.appendChild(wrap);
      const modal = wrap.querySelector('.modal');
      let closed = false;
      const close = (val) => {
        if (closed) return;
        closed = true;
        wrap.remove();
        document.removeEventListener('keydown', onKey, true);
        if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus();
        resolve(val);
      };
      const trigger = async (i) => {
        const a = actions[i];
        if (a.validate && !(await a.validate(modal))) return;
        close(typeof a.value === 'function' ? a.value(modal) : a.value);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); close(null); return; }
        if (e.key === 'Tab') {
          const f = modal.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])');
          if (!f.length) return;
          const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
        if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'file' && e.target.type !== 'checkbox') {
          const p = actions.findIndex((a) => a.primary);
          if (p >= 0) { e.preventDefault(); trigger(p); }
        }
      };
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(null); });
      modal.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]')) { close(null); return; }
        const b = e.target.closest('[data-action-index]');
        if (b) trigger(parseInt(b.dataset.actionIndex, 10));
      });
      document.addEventListener('keydown', onKey, true);
      if (onOpen) onOpen(modal, close);
      const focusEl = modal.querySelector('[autofocus]') || modal.querySelector('.modal-body input, .modal-body select, .modal-body textarea')
        || modal.querySelector('.modal-foot .btn:last-child');
      setTimeout(() => focusEl && focusEl.focus(), 0);
    });

  /** message is trusted HTML — callers must escape user content. */
  U.confirm = ({ title = 'Are you sure?', message = '', confirmLabel = 'Confirm', danger = false, requireText = null } = {}) =>
    U.modal({
      title,
      body: `<div class="confirm-msg">${message}</div>${requireText ? `
        <label class="lbl" for="confirm-text">Type <strong>${U.esc(requireText)}</strong> to confirm
          <input id="confirm-text" class="input" autocomplete="off" spellcheck="false"></label>` : ''}`,
      actions: [
        { label: 'Cancel', value: false },
        {
          label: confirmLabel, value: true, primary: true,
          variant: danger ? 'btn-danger' : 'btn-primary',
          validate: requireText ? (m) => {
            const inp = m.querySelector('#confirm-text');
            const ok = inp.value.trim() === requireText;
            if (!ok) { inp.classList.add('invalid'); inp.focus(); }
            return ok;
          } : null,
        },
      ],
    }).then((v) => v === true);

  /* ---------- Files ---------- */
  U.download = (filename, content, mime = 'application/json') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  U.readFile = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });

  /* ---------- Search highlighting ---------- */
  U.highlight = (root, query) => {
    if (!query) return 0;
    const q = query.toLowerCase();
    let count = 0;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        if (n.parentElement && n.parentElement.closest('button, .no-highlight')) return NodeFilter.FILTER_REJECT;
        return n.nodeValue.toLowerCase().includes(q) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const text = node.nodeValue;
      const lower = text.toLowerCase();
      const frag = document.createDocumentFragment();
      let i = 0;
      let j;
      while ((j = lower.indexOf(q, i)) !== -1) {
        frag.appendChild(document.createTextNode(text.slice(i, j)));
        const m = document.createElement('mark');
        m.textContent = text.slice(j, j + q.length);
        frag.appendChild(m);
        count++;
        i = j + q.length;
      }
      frag.appendChild(document.createTextNode(text.slice(i)));
      node.replaceWith(frag);
    });
    return count;
  };

  U.autoGrow = (ta) => {
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight + 2, 640) + 'px';
  };
})();
