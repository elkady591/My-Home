import { locale } from './i18n.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function money(n, opts = {}) {
  const v = Math.round((+n || 0) * 100) / 100;
  const s = Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: opts.dec ?? 2 });
  return (v < 0 ? '−' : opts.sign && v > 0 ? '+' : '') + s;
}
export const CUR = 'ج.م';

const dfDay = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' });
const dfFull = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const dfWeek = new Intl.DateTimeFormat(locale, { weekday: 'long' });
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
// phone "back" closes the open sheet (or the picker inside it) instead of leaving the app
window.addEventListener('popstate', (e) => {
  if (sheetOpen()) {
    const d = { handled: false };
    window.dispatchEvent(new CustomEvent('sheetback', { detail: d }));
    if (d.handled) { history.pushState({ sheet: 1 }, ''); return; }
    closeSheet(true);
  } else if (e.state?.sheet) history.back(); // a leftover marker: skip it
});
// Amount fields show thousands separators while typing (60,000). num() ignores the commas when the value is read.
export function groupDigits(inp) {
  if (inp.dataset.grp) return;
  inp.dataset.grp = '1';
  const fmt = () => {
    let s = String(inp.value).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.');
    const neg = s.trim().startsWith('-') ? '-' : '';
    s = s.replace(/[^0-9.]/g, '');
    const [i, ...r] = s.split('.');
    const dec = r.length ? '.' + r.join('').slice(0, 2) : '';
    inp.value = neg + (i ? Number(i).toLocaleString('en-US') : '') + dec;
  };
  inp.addEventListener('input', fmt);
  fmt();
}
export const groupAll = (root) => root.querySelectorAll('input[inputmode="decimal"]').forEach(groupDigits);

export const sheetHooks = [];
export function openSheet(html, mount) {
  const root = document.getElementById('sheet-root');
  if (!history.state?.sheet) history.pushState({ sheet: 1 }, '');
  root.innerHTML = `<div class="sheet-back"></div><div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  root.classList.add('open');
  document.body.classList.add('noscroll');
  root.querySelector('.sheet-back').onclick = closeSheet;
  root.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeSheet));
  sheetClose = mount?.(root.querySelector('.sheet')) || null;
  groupAll(root);
  for (const h of sheetHooks) h(root.querySelector('.sheet'));
  const first = root.querySelector('[autofocus]');
  if (first) setTimeout(() => first.focus(), 60);
}
export function closeSheet(fromBack) {
  const root = document.getElementById('sheet-root');
  if (fromBack !== true) setTimeout(() => { if (!sheetOpen() && history.state?.sheet) history.back(); }, 0);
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

const PATHS = {
  prev: '<path d="m9 5 7 7-7 7"/>',
  next: '<path d="m15 5-7 7 7 7"/>',
  tag: '<path d="M4 4h8l8 8-8 8-8-8V4Z"/><path d="M8.5 8.5h.01"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  shop: '<path d="M4 9 6 4h12l2 5M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M5 12v8h14v-8"/>',
  repeat: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5"/>',
  note: '<path d="M5 19h4L19 9l-4-4L5 15v4ZM13 7l4 4"/>',
  home: '<path d="M4 11.5 12 4l8 7.5M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18"/><path d="M16 15h2"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11"/><path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
  check: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12.5 2.5 2.5 4.5-5.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  back: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  cash: '<rect x="3" y="7" width="18" height="11" rx="2"/><circle cx="12" cy="12.5" r="2.5"/>',
  bank: '<path d="M3 9 12 4l9 5H3ZM5 10v7M10 10v7M14 10v7M19 10v7M3 20h18"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 17.5h2"/>',
  piggy: '<path d="M5 12a7 6 0 0 1 12-3l3-1v4l1 1v3h-2l-2 2v2h-3v-1h-3v1H8v-3a6 6 0 0 1-3-5Z"/><path d="M15 11h.01"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  chart: '<path d="M5 20V11M12 20V5M19 20v-6M3 20h18"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
  bag: '<path d="M6 8h12l1 12H5L6 8ZM9 8a3 3 0 0 1 6 0"/>',
  file: '<path d="M6 3h8l4 4v14H6V3ZM14 3v4h4M9 13h6M9 17h6"/>',
  save: '<path d="M5 4h11l3 3v13H5V4ZM8 4v5h7V4M8 20v-6h8v6"/>',
  sort: '<path d="M8 4v16M8 4 4.5 7.5M8 4l3.500 3.500M16 20V4M16 20l-3.500-3.500M16 20l3.500-3.500"/>',
  more: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
  star: '<path d="m12 4 2.4 5 5.600.7-4.100 3.800 1.100 5.500L12 16.400 7 19l1.100-5.500L4 9.700 9.600 9z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
};
let icoPack = null; // set by theme.js when an icon pack with interface icons is chosen
export const setIcoResolver = (f) => { icoPack = f; };
export const ico = (n) => icoPack?.(n) || `<svg class="i i-${n}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n] || ''}</svg>`;
const KIND_ICON = { cash: 'cash', bank: 'bank', wallet: 'phone', credit: 'card', savings: 'piggy' };
export const accIcon = (a) => `<span class="ic k-${a.kind}">${ico(KIND_ICON[a.kind] || 'cash')}</span>`;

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

// A short tick and buzz for calculator keys, so a press never feels silent.
// (Phones that can't vibrate, like iPhones, still get the sound.)
let actx;
export function keyFeedback(k) {
  const strong = k === 'OK' || k === 'AC';
  try { navigator.vibrate?.(strong ? 28 : 14); } catch {}
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = 'sine';
    o.frequency.value = k === 'OK' ? 880 : k === 'AC' || k === 'DEL' ? 420 : /[÷×+\-]/.test(k) ? 620 : 520;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.08);
  } catch {}
}

// ---- every date field shows day/month/year, whatever the phone's language says ----
{
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const fmt = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : '');
  const wrap = (i) => {
    if (i.dataset.dw || i.closest('.navlbl')) return;
    i.dataset.dw = '1';
    const w = document.createElement('span'), sh = document.createElement('span');
    w.className = 'dwrap'; sh.className = 'dshow';
    i.parentNode.insertBefore(w, i); w.append(i, sh);
    const upd = () => { const t = fmt(desc.get.call(i)); sh.textContent = t || 'اختار التاريخ'; sh.classList.toggle('empty', !t); };
    Object.defineProperty(i, 'value', { get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); upd(); }, configurable: true });
    i.addEventListener('input', upd); i.addEventListener('change', upd);
    upd();
  };
  let queued = false;
  const scan = () => { queued = false; document.querySelectorAll('input[type=date]:not([data-dw])').forEach(wrap); };
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(scan); } }).observe(document.documentElement, { childList: true, subtree: true });
  scan();
}
