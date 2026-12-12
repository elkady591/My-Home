export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function money(n, opts = {}) {
  const v = Math.round((+n || 0) * 100) / 100;
  const s = Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: opts.dec ?? 2 });
  return (v < 0 ? '−' : opts.sign && v > 0 ? '+' : '') + s;
}
export const CUR = 'ج.م';

const dfDay = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' });
const dfFull = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const dfWeek = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long' });
const toDate = (d) => (typeof d === 'string' ? new Date(d + 'T00:00:00') : d);
export const fmtDay = (d) => dfDay.format(toDate(d));
export const fmtFull = (d) => dfFull.format(toDate(d));
export const fmtWeekday = (d) => dfWeek.format(toDate(d));

export function toast(msg, ms = 2600) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), ms);
}

let sheetClose = null;
export function openSheet(html, mount) {
  const root = document.getElementById('sheet-root');
  root.innerHTML = `<div class="sheet-back"></div><div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  root.classList.add('open');
  document.body.classList.add('noscroll');
  root.querySelector('.sheet-back').onclick = closeSheet;
  root.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeSheet));
  sheetClose = mount?.(root.querySelector('.sheet')) || null;
  const first = root.querySelector('[autofocus]');
  if (first) setTimeout(() => first.focus(), 60);
}
export function closeSheet() {
  const root = document.getElementById('sheet-root');
  root.classList.remove('open');
  root.innerHTML = '';
  document.body.classList.remove('noscroll');
  if (typeof sheetClose === 'function') sheetClose();
  sheetClose = null;
}
export const sheetOpen = () => document.getElementById('sheet-root').classList.contains('open');

export function confirmSheet(msg, okText = 'أيوه', danger = true) {
  return new Promise((res) => {
    let done = false;
    openSheet(`<h3>${esc(msg)}</h3><div class="row gap"><button class="btn ${danger ? 'danger' : 'pri'} grow" id="ok">${esc(okText)}</button><button class="btn grow" id="no">لأ</button></div>`, (s) => {
      s.querySelector('#ok').onclick = () => { done = true; closeSheet(); res(true); };
      s.querySelector('#no').onclick = () => { done = true; closeSheet(); res(false); };
      return () => { if (!done) res(false); };
    });
  });
}

// A question with several answers; resolves to the chosen value, or null if dismissed.
export function chooseSheet(msg, note, options) {
  return new Promise((res) => {
    let done = false;
    openSheet(`<h3>${esc(msg)}</h3><p class="muted">${esc(note)}</p>${options.map((o, i) => `<button class="btn full ${o.cls || ''}" data-i="${i}">${esc(o.label)}</button>`).join('')}<button class="btn ghost full" data-i="-1">إلغاء</button>`, (s) => {
      s.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { done = true; closeSheet(); res(options[+b.dataset.i]?.value ?? null); }));
      return () => { if (!done) res(null); };
    });
  });
}

export function formData(form) {
  const o = {};
  for (const [k, v] of new FormData(form)) o[k] = typeof v === 'string' ? v.trim() : v;
  form.querySelectorAll('input[type=checkbox][name]').forEach((c) => (o[c.name] = c.checked));
  return o;
}

export function chips(name, options, selected, cls = '') {
  return `<div class="chips ${cls}">${options.map((o) => `<label class="chip ${o.cls || ''}" ${o.attrs || ''}><input type="radio" name="${name}" value="${esc(o.value)}" ${String(o.value) === String(selected) ? 'checked' : ''}><span>${o.label}</span></label>`).join('')}</div>`;
}

export function download(name, text, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export function csv(rows) {
  const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

export function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const rows = []; let row = []; let cur = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}
