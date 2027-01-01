import * as D from './store.js';
import * as L from './lock.js';
import { lang, setLang, cleanName } from './i18n.js';
import { THEMES, theme, setTheme, MODES, mode, setMode } from './theme.js';
import { esc, money, CUR, toast, download, csv, parseCSV, confirmSheet, formData, fmtDay, ico } from './ui.js';
import { num } from './forms.js';

const top = (t) => `<header class="top"><a class="ib" href="#more" aria-label="رجوع">${ico('back')}</a><h1>${t}</h1><div class="acts"></div></header>`;

// ================= AndroMoney import =================
let imp = null;

function guessKind(name) {
  const n = name.toLowerCase();
  if (/credit|visa|master|كريدت|فيزا|ائتمان/.test(n)) return 'credit';
  if (/wallet|vodafone|فودافون|محفظ|instapay|انستا|etisalat|orange|we pay/.test(n)) return 'wallet';
  if (/save|saving|توفير|شهاد|وديعة/.test(n)) return 'savings';
  if (/bank|بنك|cib|nbe|qnb|hsbc|banque|misr|alex|adib|aaib|fab|الأهلي|مصر/.test(n)) return 'bank';
  return 'cash';
}
function parseDate(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

// Android may write an emoji as two separate halves, which a normal UTF-8 reader rejects.
export function decodeText(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  const out = [];
  for (let i = 0; i < b.length; i++) {
    if (b[i] === 0xed && (b[i + 1] & 0xf0) === 0xa0 && b[i + 3] === 0xed && (b[i + 4] & 0xf0) === 0xb0) {
      const cp = 0x10000 + (((b[i + 1] & 0x0f) << 6 | (b[i + 2] & 0x3f)) << 10) + ((b[i + 4] & 0x0f) << 6 | (b[i + 5] & 0x3f));
      out.push(0xf0 | cp >> 18, 0x80 | (cp >> 12 & 0x3f), 0x80 | (cp >> 6 & 0x3f), 0x80 | (cp & 0x3f));
      i += 5;
    } else out.push(b[i]);
  }
  // "Mac Numbers" export: characters under U+0100 are one byte, every other one is two bytes (big endian, emoji as surrogate pairs)
  if (b[0] === 0x22 && b[1] === 0xfe && b[2] === 0xff) return decodeMacNumbers(b);
  const text = new TextDecoder('utf-8').decode(new Uint8Array(out));
  // the same file after Excel opened it as Windows-1252 and saved it again as CSV UTF-8: undo that, then read it as above
  if (/^\ufeff?"þÿ/.test(text)) return decodeMacNumbers(Uint8Array.from(text.replace(/^\ufeff/, ''), (ch) => { const c = ch.charCodeAt(0); return c < 0x100 ? c : CP1252[c] ?? 0x3f; }));
  // an old Arabic (windows-1256) file is mostly unreadable as UTF-8
  const bad = text.split('�').length - 1;
  const good = (text.match(/[^\x00-\x7f�]/g) || []).length;
  return bad > good ? new TextDecoder('windows-1256').decode(buf) : text;
}

const CP1252 = { 0x20ac: 0x80, 0x201a: 0x82, 0x192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x2c6: 0x88, 0x2030: 0x89, 0x160: 0x8a, 0x2039: 0x8b, 0x152: 0x8c, 0x17d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x2dc: 0x98, 0x2122: 0x99, 0x161: 0x9a, 0x203a: 0x9b, 0x153: 0x9c, 0x17e: 0x9e, 0x178: 0x9f };
function decodeMacNumbers(b) {
  const out = [];
  for (let i = 4; i < b.length;) { // skip the odd opening quote, the byte-order mark and one quote
    const c = b[i];
    if (c >= 0xd8 && c <= 0xdb && i + 3 < b.length && b[i + 2] >= 0xdc && b[i + 2] <= 0xdf) {
      out.push(String.fromCharCode((c << 8) | b[i + 1], (b[i + 2] << 8) | b[i + 3])); i += 4;
    } else if (c < 0x20 && c !== 0x0a && c !== 0x0d && c !== 0x09 && i + 1 < b.length) {
      out.push(String.fromCharCode((c << 8) | b[i + 1])); i += 2; // Arabic and other letters: U+06xx
    } else if (c >= 0x20 && c < 0x80 && i + 1 < b.length && b[i + 1] >= 0x80 && !(b[i + 1] >= 0xd8 && b[i + 1] <= 0xdb)) {
      out.push(String.fromCharCode((c << 8) | b[i + 1])); i += 2; // symbols such as U+26FD
    } else if (c < 0x80) { out.push(String.fromCharCode(c)); i++; }
    else if (i + 1 < b.length) { out.push(String.fromCharCode((c << 8) | b[i + 1])); i += 2; }
    else { out.push('\ufffd'); i++; }
  }
  return out.join('').replace(/\ufeff/g, '');
}

// Tries the usual ways a CSV can be encoded until one of them has the Amount column; if none does, says what the file starts with.
export function parseAnyEncoding(buf) {
  const tries = [() => decodeText(buf), () => new TextDecoder('utf-16').decode(buf), () => new TextDecoder('utf-16be').decode(buf), () => new TextDecoder('windows-1256').decode(buf), () => new TextDecoder('utf-8').decode(buf)];
  let first = null;
  for (const t of tries) {
    try { return parseAndroMoney(t()); } catch (err) { first = first || err; if (/فاضي/.test(err.message)) throw err; }
  }
  const head = [...new Uint8Array(buf.slice(0, 24))].map((x) => x.toString(16).padStart(2, '0')).join(' ');
  throw new Error(`${first.message} (أول بايتات الملف: ${head} · الحجم ${buf.byteLength})`);
}

export function parseAndroMoney(text) {
  const rows = parseCSV(text);
  const hi = rows.findIndex((r) => r.some((c) => /^amount$|المبلغ/i.test(c.trim())));
  if (hi < 0) throw new Error('مش لاقي عمود Amount في الملف. اتأكد إنه ملف CSV متصدّر من AndroMoney.');
  const H = rows[hi].map((c) => c.trim().toLowerCase());
  const col = (...res) => H.findIndex((h) => res.some((r) => r.test(h)));
  const C = {
    id: col(/^id$/), uid: col(/^uid$/), amount: col(/^amount$/, /المبلغ/), cat: col(/^category$/, /^التصنيف$|^الفئة$/),
    sub: col(/sub.?category/, /الفرعي/), date: col(/^date$/, /التاريخ/),
    out: col(/^expense/, /transfer out/, /^out$/, /مصروف|من حساب/), in: col(/^income/, /transfer in/, /^in$/, /دخل|إلى حساب/),
    note: col(/^note/, /remark/, /ملاحظ/), payee: col(/payee|payer/, /المستلم/), project: col(/^project/, /مشروع/), time: col(/^time$/, /الوقت/), status: col(/^status$/), currency: col(/^currency/, /العملة/),
  };
  if (C.date < 0 || (C.out < 0 && C.in < 0)) throw new Error('شكل الملف مختلف عن المتوقع. ابعت الملف لـ Claude يظبط الاستيراد عليه.');
  const g = (r, i) => (i >= 0 ? (r[i] || '').trim() : '');
  const out = [];
  const opening = new Map();
  const accts = new Map();
  const cats = new Map();
  let skipped = 0;
  for (const r of rows.slice(hi + 1)) {
    const signed = num(g(r, C.amount));
    const amount = Math.abs(signed);
    const date = parseDate(g(r, C.date));
    if (!(amount >= 0) || !date) { skipped++; continue; }
    let from = g(r, C.out), to = g(r, C.in);
    const cat = cleanName(g(r, C.cat)), sub = cleanName(g(r, C.sub));
    for (const a of [from, to]) if (a) accts.set(a, (accts.get(a) || 0) + 1);
    if (/system/i.test(cat) || /init_amount/i.test(sub)) {
      const a = to || from;
      // an account can start below zero, written as a negative amount
      if (a) opening.set(a, (opening.get(a) || 0) + (to ? signed : -signed));
      continue;
    }
    if (!amount) { skipped++; continue; }
    if (signed < 0) [from, to] = [to, from]; // a negative movement goes the other way
    let kind;
    if (from && to) kind = 'transfer'; else if (from) kind = 'expense'; else if (to) kind = 'income'; else { skipped++; continue; }
    const catName = kind === 'transfer' ? '' : (cat ? (sub && D.normName(sub) !== D.normName(cat) ? `${cat}${D.CAT_SEP}${sub}` : cat) : 'تانية');
    if (catName) cats.set(kind + '|' + catName, (cats.get(kind + '|' + catName) || 0) + 1);
    const note = g(r, C.note), project = g(r, C.project), status = g(r, C.status);
    const hm = g(r, C.time).replace(/\D/g, ''), time = hm.length >= 3 ? hm.padStart(4, '0').replace(/^(\d\d)(\d\d).*/, '$1:$2') : '';
    out.push({ kind, amount, date, from, to, catName, note, project, time, noBalance: /noBalance/.test(status), noBudget: /noBudget/.test(status), place: g(r, C.payee), importId: 'am:' + (g(r, C.uid) || g(r, C.id) || `${date}|${amount}|${from}|${to}|${note}`) });
  }
  if (!out.length && rows.slice(hi + 1).length && C.amount >= 0 && !rows.slice(hi + 1).some((r) => g(r, C.amount))) throw new Error('عمود Amount فاضي في الملف ده، يعني مفيش مبالغ تتستورد. صدّر الملف من AndroMoney تاني وهو فيه المبالغ.');
  return { txns: out, accts: [...accts.keys()], opening, cats, skipped };
}

export function toAndroMoney() {
  const name = (id) => D.get(id)?.name || '';
  const ymd = (d) => d.replace(/-/g, '');
  // exactly the layout AndroMoney itself writes: a title row, then 14 columns
  const hex32 = (str) => { let out = ''; for (let k = 0; k < 4; k++) { let h = 2166136261 ^ (k * 16777619); for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } out += h.toString(16).padStart(8, '0'); } return out.toUpperCase(); };
  const rows = [['Windows Excel', 'AndroMoney', ymd(D.today()), '', '', '', '', '', '', '', '', '', '', ''], ['Id', 'Currency', 'Amount', 'Category', 'Sub-Category', 'Date', 'Expense(Transfer Out)', 'Income(Transfer In)', 'Note', 'Periodic', 'Project', 'Payee/Payer', 'uid', 'Time']];
  let n = 0;
  const add = (amount, cat, sub, date, from, to, note, place, uid, x = {}) => rows.push([++n, 'EGP', amount, cat, sub, ymd(date), from, to, note, D.get(x.obligationId)?.freq || '', x.project || '', place, /^[0-9A-F]{32}$/i.test(uid) ? uid.toUpperCase() : hex32(uid), (x.time || '').replace(':', '')]);
  const txns = D.txns().sort((a, b) => a.date.localeCompare(b.date));
  // opening balances, written the way AndroMoney writes them
  const first = '1010-01-01'; // the date AndroMoney gives opening balances
  for (const a of D.all('account')) {
    const o = +a.opening || 0;
    if (o) add(Math.abs(o), 'SYSTEM', 'INIT_AMOUNT', first, o < 0 ? a.name : '', o > 0 ? a.name : '', '', '', 'open:' + a.id);
  }
  for (const t of txns) {
    const full = t.kind === 'transfer' ? '' : name(t.categoryId), cut = full.indexOf(' - ');
    add(t.amount, cut < 0 ? full : full.slice(0, cut), cut < 0 ? '' : full.slice(cut + 3), t.date, t.kind === 'income' ? '' : name(t.accountId), t.kind === 'income' ? name(t.accountId) : t.kind === 'transfer' ? name(t.toAccountId) : '', t.note || '', t.place || '', t.importId?.replace(/^am:/, '') || t.id, t);
  }
  return csv(rows);
}

export function importView(root) {
  root.innerHTML = `${top('تصدير واستيراد CSV')}
  <section class="card">
    <h2>تصدير</h2>
    <p class="muted">ملف فيه كل الحسابات والحركات بنفس أعمدة AndroMoney، ويتفتح على Excel. <b>الملف مش متشفّر</b>.</p>
    <button class="btn pri full" id="ex">⬇︎ صدّر CSV</button>
  </section>
  <section class="card">
    <h2>إزاي تطلّع الملف من AndroMoney</h2>
    <ol class="steps"><li>افتح AndroMoney ← <b>الإعدادات</b> (أو More)</li><li>اختار <b>Backup / Restore</b> أو <b>Export</b></li><li>اختار <b>Export CSV</b> وابعت الملف لنفسك (إيميل أو درايف)</li><li>اختاره من هنا ⬇︎</li></ol>
    <label class="btn pri full file"><input type="file" id="file" accept=".csv,text/csv,text/plain" hidden>اختار ملف CSV</label>
  </section>
  <div id="prev"></div>
  <div id="undo"></div>`;
  undoCard(root);  root.querySelector('#ex').onclick = () => download(`my-home-${D.today()}.csv`, toAndroMoney(), 'text/csv;charset=utf-8');
  root.querySelector('#file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    try { imp = parseAnyEncoding(buf); } catch (err) { root.querySelector('#prev').innerHTML = `<section class="card"><p class="bad">${esc(err.message)}</p></section>`; return; }
    preview(root);
  };
  if (imp) preview(root);
}

// Everything an import brought in: its movements, and the accounts and categories it created.
// Earlier imports did not mark those, but they were all created within the same few minutes.
export function importedData() {
  const txns = D.txns().filter((t) => t.importId);
  const times = txns.map((t) => t.createdAt || 0);
  const born = (x) => x.imported || (typeof x.order === 'number' && times.some((c) => Math.abs(c - x.order) < 5 * 60 * 1000));
  const own = D.txns().filter((t) => !t.importId);
  const obl = D.obligations();
  const accounts = D.all('account').filter((a) => born(a) && !own.some((t) => t.accountId === a.id || t.toAccountId === a.id) && !obl.some((o) => o.accountId === a.id));
  const cats = D.all('category').filter((c) => born(c) && !own.some((t) => t.categoryId === c.id) && !obl.some((o) => o.categoryId === c.id));
  return { txns, accounts, cats };
}

const downloadBackup = () => download(`bitna-backup-${D.today()}.json`, JSON.stringify({ app: 'bitna', v: 1, at: new Date().toISOString(), items: D.allItems() }), 'application/json');

function undoCard(root) {
  const { txns, accounts, cats } = importedData();
  if (!txns.length) return;
  const names = (list) => list.map((x) => esc(x.name)).join('، ');
  root.querySelector('#undo').innerHTML = `
  <section class="card">
    <h2>امسح المستورد</h2>
    <p class="muted">هيمسح اللي دخل من ملفات CSV بس: <b class="num">${txns.length}</b> حركة، و<b class="num">${accounts.length}</b> حساب، و<b class="num">${cats.length}</b> تصنيف اتعملوا مع الاستيراد. اللي سجلته بإيدك مش هيتمسح.</p>
    ${accounts.length ? `<p class="small"><b>الحسابات:</b> ${names(accounts)}</p>` : ''}
    <button class="btn full" id="bk">نزّل نسخة احتياطية الأول</button>
    <button class="btn danger full" id="wipe">امسح المستورد</button>
  </section>`;
  root.querySelector('#bk').onclick = downloadBackup;
  root.querySelector('#wipe').onclick = async (e) => {
    if (!(await confirmSheet(`تمسح ${txns.length} حركة مستوردة من الموبايلين؟ مفيش رجوع غير من نسخة احتياطية.`, 'امسح'))) return;
    e.target.disabled = true;
    await D.removeMany([...txns, ...accounts, ...cats].map((x) => x.id));
    toast('اتمسح المستورد ✓');
    importView(root);
  };
}

// Adds the main categories that are missing and matches names regardless of case and emoji.
export function planCategories(keys, existing, now = Date.now()) {
  const byKey = new Map(), made = [];
  const keyOf = (kind, name) => kind + '|' + name.split(D.CAT_SEP).map(D.normName).join('|');
  for (const c of existing) byKey.set(keyOf(c.kind, c.name), c);
  const create = (kind, name, label, fallback) => {
    const c = { type: 'category', id: D.uid(), kind, name, icon: D.iconFor(label) || fallback || (kind === 'income' ? '💵' : '🏷️'), order: now, imported: true };
    made.push(c); byKey.set(keyOf(kind, name), c);
    return c;
  };
  const ids = new Map();
  for (const key of keys) {
    const cut = key.indexOf('|'), kind = key.slice(0, cut), full = key.slice(cut + 1);
    const [main, sub] = D.splitCat(full);
    const parent = byKey.get(keyOf(kind, main)) || create(kind, main, main);
    const c = !sub ? parent : byKey.get(keyOf(kind, parent.name + D.CAT_SEP + sub)) || create(kind, parent.name + D.CAT_SEP + sub, sub, parent.icon);
    ids.set(key, c.id);
  }
  return { ids, made };
}

function preview(root) {
  const { txns, accts, opening, cats, skipped } = imp;
  const existing = D.accounts();
  const done = new Set(D.txns().map((t) => t.importId).filter(Boolean));
  const fresh = txns.filter((t) => !done.has(t.importId));
  const dates = txns.map((t) => t.date).sort();
  const sameName = (a) => existing.find((x) => D.normName(x.name) === D.normName(a));
  const guessOwner = (a) => (/joint|shared|مشترك/i.test(a) ? 'shared' : D.people().find((p) => D.normName(a).includes(D.normName(p.name)))?.id || D.S.me);
  const ownerOpts = (sel) => [...D.people().map((p) => [p.id, p.name]), ['shared', 'مشترك']].map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
  root.querySelector('#prev').innerHTML = `
  <section class="card">
    <h2>لقيت في الملف</h2>
    <p><b class="num">${txns.length}</b> حركة${dates.length ? ` من ${fmtDay(dates[0])} ${dates[0].slice(0, 4)} لـ ${fmtDay(dates.at(-1))} ${dates.at(-1).slice(0, 4)}` : ''}</p>
    <p><b class="num">${accts.length}</b> حساب · <b class="num">${cats.size}</b> تصنيف${skipped ? ` · ${skipped} سطر مش مفهوم هيتساب` : ''}</p>
    ${fresh.length < txns.length ? `<p class="muted">${txns.length - fresh.length} حركة متستوردة قبل كده ومش هتتكرر.</p>` : ''}
  </section>
  <section class="card"><h2>الحسابات</h2><p class="muted">حدد كل حساب بتاع مين، ونوعه إيه.</p>
    <div class="field"><label>كل الحسابات بتاعة</label><select id="allowner"><option value="">كل حساب لوحده</option>${ownerOpts('')}</select></div>
    ${accts.map((a, i) => {
      const match = sameName(a);
      return `<div class="impacc" data-i="${i}"><b>${esc(a)}</b>${opening.has(a) ? ` <small class="muted">(رصيد بداية ${money(opening.get(a))})</small>` : ''}
      <div class="grid3"><label>بتاع مين<select name="owner">${ownerOpts(match?.owner || guessOwner(a))}</select></label>
      <label>نوعه<select name="kind">${Object.entries(D.KINDS).map(([k, v]) => `<option value="${k}" ${guessKind(a) === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
      <label>يتحط فين<select name="target"><option value="">حساب جديد</option>${existing.map((x) => `<option value="${x.id}" ${match?.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div></div>`;
    }).join('')}
  </section>
  <button class="btn pri full" id="go">استورد ${fresh.length} حركة</button>
  <p class="muted center" id="prog"></p>`;
  root.querySelector('#allowner').onchange = (e) => {
    if (e.target.value) root.querySelectorAll('.impacc [name=owner]').forEach((s) => (s.value = e.target.value));
  };
  root.querySelector('#go').onclick = async (ev) => {
    ev.target.disabled = true;
    const prog = root.querySelector('#prog');
    prog.textContent = 'بيتشفّر ويترفع...';
    const newItems = [];
    const now = Date.now();
    // accounts
    const accMap = new Map();
    const owners = new Map();
    root.querySelectorAll('.impacc').forEach((el) => {
      const name = accts[+el.dataset.i];
      const target = el.querySelector('[name=target]').value;
      const owner = el.querySelector('[name=owner]').value;
      if (target) { accMap.set(name, target); owners.set(name, D.get(target)?.owner || owner); return; }
      const kind = el.querySelector('[name=kind]').value;
      const id = D.uid();
      newItems.push({ type: 'account', id, name, kind, owner, opening: opening.get(name) || 0, inSpend: ['cash', 'bank', 'wallet'].includes(kind), order: now, imported: true });
      accMap.set(name, id); owners.set(name, owner);
    });
    // categories, as main and sub
    const plan = planCategories(imp.cats.keys(), D.categories(), now);
    newItems.push(...plan.made);
    for (const t of fresh) {
      const acc = t.kind === 'income' ? t.to : t.from;
      const owner = owners.get(acc);
      const o = { type: 'txn', kind: t.kind, amount: t.amount, date: t.date, accountId: accMap.get(acc), personId: owner && owner !== 'shared' ? owner : D.S.me, note: t.note, project: t.project, time: t.time, noBalance: t.noBalance, noBudget: t.noBudget, place: t.place, importId: t.importId, createdAt: now };
      if (t.kind === 'transfer') o.toAccountId = accMap.get(t.to); else o.categoryId = plan.ids.get(t.kind + '|' + t.catName) || '';
      newItems.push(o);
    }
    try {
      await D.putMany(newItems, (n) => (prog.textContent = `اتجهز ${n} من ${newItems.length}...`));
      D.cleanOldCategories();
      imp = null;
      toast(`اتستورد ${fresh.length} حركة ✓`);
      location.hash = '#accounts';
    } catch (err) {
      console.error(err);
      prog.textContent = 'حصلت مشكلة في الرفع: ' + err.message;
      ev.target.disabled = false;
    }
  };
}
// ================= Backup =================
export function backupView(root) {
  root.innerHTML = `${top('نسخة احتياطية')}
  <section class="card">
    <h2>نزّل نسخة</h2>
    <p class="muted">ملف فيه كل بياناتكم. <b>الملف ده مش متشفّر</b>، فخلّيه في مكان آمن ومتبعتوش لحد.</p>
    <button class="btn pri full" id="dl">نزّل النسخة</button>
  </section>
  <section class="card">
    <h2>رجّع من نسخة</h2>
    <p class="muted">بيضيف اللي في الملف على البيانات الحالية (اللي ليه نفس الرقم بيتحدّث).</p>
    <label class="btn full file"><input type="file" id="up" accept=".json,application/json" hidden>اختار ملف النسخة</label>
  </section>`;
  root.querySelector('#dl').onclick = () => {
    downloadBackup();
  };
  root.querySelector('#up').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== 'bitna' || !Array.isArray(j.items)) throw new Error();
      if (!(await confirmSheet(`ترجّع ${j.items.length} عنصر من النسخة؟`, 'رجّع', false))) return;
      await D.putMany(j.items);
      D.cleanOldCategories();
      toast('اترجعت ✓');
    } catch { toast('الملف ده مش نسخة من التطبيق'); }
  };
}

// ================= Settings =================
export function settingsView(root, { onLock, onSignOut }) {
  const s = D.settings();
  const online = D.S.backend.mode === 'github';
  root.innerHTML = `${top('الإعدادات')}
  <section class="card"><h2>الشكل</h2><div class="seg">${Object.entries(THEMES).map(([k, v]) => `<button type="button" data-theme-pick="${k}" class="${theme === k ? 'on' : ''}">${v}</button>`).join('')}</div><label class="muted small">الإضاءة</label><div class="seg">${Object.entries(MODES).map(([k, v]) => `<button type="button" data-mode-pick="${k}" class="${mode === k ? 'on' : ''}">${v}</button>`).join('')}</div><p class="muted small">تغيير الشكل بيتحفظ على الموبايل ده بس.</p></section>
  <section class="card"><h2>اللغة · Language</h2><div class="seg"><button type="button" data-lang="ar" class="${lang === 'ar' ? 'on' : ''}">العربية</button><button type="button" data-lang="en" class="${lang === 'en' ? 'on' : ''}">English</button></div></section>
  <form class="card" id="st"><fieldset ${D.isLimited() ? 'disabled' : ''} style="border:0;padding:0;margin:0;min-width:0">
    <h2>إحنا${D.isLimited() ? ' 👀 (للقراءة بس)' : ''}</h2>
    <label class="check"><input type="checkbox" name="solo" ${D.solo() ? 'checked' : ''}> 👤 حساب واحد بس (أنا بس، من غير شريك ولا "مشترك")</label>
    <p class="muted small">لو شلتها بيرجع شكل الاتنين (أحمد وأسماء والمشترك) زي ما كان.</p>
    ${s.people.map((p, i) => `<div class="field"><label>${i === 0 ? 'الاسم الأول' : 'الاسم التاني'}</label><input name="n${i}" value="${esc(p.name)}"></div>`).join('')}
    ${s.people.length > 1 ? `<div class="field"><label>متفرج (بيتحكم في حساباته بس)</label>${s.people.map((p, i) => `<label class="check"><input type="checkbox" name="lim${i}" ${p.limited ? 'checked' : ''} ${p.id === D.S.me ? 'disabled' : ''}> ${esc(p.name)} 👀</label>`).join('')}<p class="muted small">اللي يتعلّم متفرج يقدر يضيف ويعدّل حركات حساباته هو بس (الحسابات اللي صاحبها هو)، والباقي قراءة بس. ده قفل في البرنامج مش حماية تقنية.</p></div>` : ''}
    <div class="field"><label>يوم القبض في الشهر</label><input name="payday" type="number" min="1" max="31" value="${s.payday || 1}"></div>
    <p class="muted small">لو حد فيكم بيقبض أو بياخد مصروف البيت في يوم مختلف، اكتبه هنا (المصروف اليومي بتاعه هيتحسب لحد اليوم ده):</p>
    <div class="grid2">${s.people.map((p, i) => `<div class="field"><label>يوم ${esc(p.name)}</label><input name="pd${i}" type="number" min="1" max="31" placeholder="زي فوق" value="${p.payday || ''}"></div>`).join('')}</div>
    <button class="btn pri full">حفظ</button>
  </fieldset></form>
  ${online ? `<section class="card"><h2>المزامنة</h2><p class="muted">البيانات في ريبو Private على GitHub، متشفّرة: <b dir="ltr">${esc(D.S.household.id)}</b></p><button class="btn full" id="sync">زامن دلوقتي</button></section>` : `<section class="card"><h2>وضع التجربة</h2><p class="muted">البيانات دلوقتي على الجهاز ده بس. عشان تبقى بينكم انتم الاتنين، اعمل خروج واتصل بـ GitHub.</p></section>`}
  <section class="card">
    <h2>الأمان</h2>
    <p class="muted">كل بياناتكم متشفّرة على الموبايل قبل ما تترفع. من غير كلمة السر محدش يقدر يقراها، ولا حتى إحنا.</p>
    <h3>قفل برقم سري (للموبايل ده بس)</h3>
    <form id="pinf" autocomplete="off">
      <div class="grid2"><div class="field"><label>${L.hasPin() ? 'رقم جديد' : 'رقم سري'}</label><input name="p1" type="password" inputmode="numeric" maxlength="8" placeholder="4 لـ 8 أرقام"></div>
      <div class="field"><label>اكتبه تاني</label><input name="p2" type="password" inputmode="numeric" maxlength="8"></div></div>
      <button class="btn pri full">${L.hasPin() ? 'غيّر الرقم' : 'شغّل القفل'}</button>
    </form>
    ${L.hasPin() ? `<button class="btn full" id="bio" hidden>${L.hasBio() ? 'الغي الفتح بالبصمة' : 'افتح بالبصمة كمان'}</button><button class="btn full" id="nopin">الغي الرقم السري</button>` : ''}
    <button class="btn full" id="lock">اقفل التطبيق على الجهاز ده</button>
    <button class="btn danger full" id="out">خروج</button>
  </section>`;
  root.querySelector('#st').onsubmit = (e) => {
    e.preventDefault();
    const d = formData(e.target);
    D.put({ ...s, type: 'settings', id: 'settings', solo: !!d.solo, people: s.people.map((p, i) => ({ ...p, limited: !!d['lim' + i], name: d['n' + i] || p.name, payday: +d['pd' + i] ? Math.min(31, Math.max(1, +d['pd' + i])) : null })), payday: Math.min(31, Math.max(1, +d.payday || 1)) });
    toast('اتحفظ ✓');
  };
  root.querySelector('#sync')?.addEventListener('click', async () => { await D.S.backend.sync(); toast(document.body.dataset.sync === 'ok' ? 'اتزامن ✓' : 'ماتزامنش، اتأكد من النت'); });
  root.querySelectorAll('[data-mode-pick]').forEach((b) => (b.onclick = () => { setMode(b.dataset.modePick); root.querySelectorAll('[data-mode-pick]').forEach((x) => x.classList.toggle('on', x === b)); }));
  root.querySelectorAll('[data-theme-pick]').forEach((b) => (b.onclick = () => { if (b.dataset.themePick !== theme) setTheme(b.dataset.themePick); }));
  root.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => { if (b.dataset.lang !== lang) setLang(b.dataset.lang); }));
  root.querySelector('#lock').onclick = onLock;
  const again = () => settingsView(root, { onLock, onSignOut });
  root.querySelector('#pinf').onsubmit = async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    if (!/^\d{4,8}$/.test(d.p1)) { toast('الرقم لازم يبقى من 4 لـ 8 أرقام'); return; }
    if (d.p1 !== d.p2) { toast('الرقمين مش زي بعض'); return; }
    await L.setPin(d.p1);
    toast('القفل اشتغل ✓');
    again();
  };
  root.querySelector('#nopin')?.addEventListener('click', async () => {
    if (!(await confirmSheet('تلغي الرقم السري؟', 'الغيه'))) return;
    L.clearPin();
    again();
  });
  const bio = root.querySelector('#bio');
  if (bio) {
    L.bioAvailable().then((ok) => (bio.hidden = !ok && !L.hasBio()));
    bio.onclick = async () => {
      try { if (L.hasBio()) L.disableBio(); else await L.enableBio(); again(); }
      catch { toast('البصمة ماتفعّلتش'); }
    };
  }
  root.querySelector('#out').onclick = onSignOut;
}

// Names that came in from an export as "???" can't be recovered, so list them and let the user retype them once.
export function fixNamesView(root) {
  const bad = (x) => typeof x === 'string' && x.includes('?');
  const cats = D.all('category').filter((c) => !c.deleted && bad(c.name));
  const used = (id) => D.txns().filter((t) => t.categoryId === id).length;
  const groups = new Map();
  for (const t of D.txns()) {
    for (const f of ['note', 'place']) {
      if (!bad(t[f])) continue;
      const k = f + '|' + t[f];
      const g = groups.get(k) || { f, text: t[f], ids: [], sample: t };
      g.ids.push(t.id);
      groups.set(k, g);
    }
  }
  const list = [...groups.values()].sort((a, b) => b.ids.length - a.ids.length).slice(0, 150);
  const sample = (t) => `${fmtDay(t.date)} · ${money(t.amount, { dec: 0 })} ${CUR}${D.get(t.categoryId) ? ' · ' + esc(D.catName(D.get(t.categoryId))) : ''}`;
  const row = (kind, key, label, text, hint) => `<div class="fixrow"><div class="muted small">${label}<br><span dir="auto">${hint}</span></div><div class="row gap"><input dir="auto" data-fix="${kind}" data-key="${esc(key)}" value="${esc(text)}"><button class="btn sm" data-save="1">احفظ</button></div></div>`;
  root.innerHTML = `${top('تصليح الأسماء')}
  <section class="card"><h2>رجّع الأسماء من ملف</h2>
    <p class="muted">صدّر من AndroMoney بخيار <b>Mac Numbers</b> (العربي بيظهر فيه سليم) وارفعه هنا. الأسماء بتتطابق مع حركاتك بالرقم المميز، والأرقام في الملف مش بتتغيّر عندك.</p>
    <label class="btn pri full file"><input type="file" id="restore" accept=".csv,text/csv,text/plain" hidden>اختار ملف CSV</label>
    <div id="restoreOut"></div></section>
  <p class="muted sub">الأسماء اللي فيها علامة <b>؟</b> الحروف العربي فيها ضاعت في ملف التصدير. اكتب الاسم الصح وهيتصلّح في كل الحركات مرة واحدة. ${cats.length + list.length ? '' : '<br><b>مفيش أسماء مكسورة 🎉</b>'}</p>
  ${cats.length ? `<section class="card"><h2>البنود</h2>${cats.map((c) => row('cat', c.id, `${used(c.id)} حركة`, c.name, '')).join('')}</section>` : ''}
  ${list.length ? `<section class="card"><h2>الملاحظات والأماكن</h2>${list.map((g) => row(g.f, g.f + '|' + g.text, `${g.ids.length} حركة · ${g.f === 'note' ? 'ملاحظة' : 'مكان'}`, g.text, sample(g.sample))).join('')}</section>` : ''}`;
  root.querySelector('#restore').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const out = root.querySelector('#restoreOut');
    try {
      const imp = parseAndroMoney(decodeText(await f.arrayBuffer()));
      const plan = planRestore(imp.txns);
      const n = plan.length;
      out.innerHTML = n ? `<p class="center"><b>هيتصلّح ${plan.notes} ملاحظة/مكان و ${plan.cats} بند</b></p><button class="btn pri full" id="applyRestore">صلّحهم</button>` : '<p class="muted center">مفيش حاجة محتاجة تتصلّح من الملف ده.</p>';
      out.querySelector('#applyRestore')?.addEventListener('click', async (ev) => {
        ev.target.disabled = true;
        await D.putMany(plan);
        toast('اتصلّحت الأسماء ✅'); fixNamesView(root);
      });
    } catch (err) { out.innerHTML = `<p class="bad center">${esc(err.message)}</p>`; }
  };
  root.querySelectorAll('[data-save]').forEach((b) => (b.onclick = async () => {
    const inp = b.parentElement.querySelector('input');
    const val = inp.value.trim();
    if (!val || val === inp.defaultValue) return toast('اكتب الاسم الصح الأول');
    if (inp.dataset.fix === 'cat') await D.put({ ...D.get(inp.dataset.key), name: val });
    else {
      const g = groups.get(inp.dataset.key);
      await D.putMany(g.ids.map((id) => ({ ...D.get(id), [g.f]: val })));
    }
    toast('اتصلّح ✅');
  }));
}

// Works out which notes, places and category names to correct from a clean export, matching by the transaction's own id.
function planRestore(fileTxns) {
  const byId = new Map(fileTxns.filter((t) => t.importId).map((t) => [t.importId, t]));
  const bad = (x) => typeof x === 'string' && x.includes('?');
  const changed = new Map();
  const put = (o) => changed.set(o.id, { ...(changed.get(o.id) || o), ...o });
  let notes = 0;
  const mine = D.txns().filter((t) => !t.deleted && byId.has(t.importId));
  for (const t of mine) {
    const f = byId.get(t.importId), patch = {};
    if (bad(t.note) && f.note && f.note !== t.note) patch.note = f.note;
    if (bad(t.place) && f.place && f.place !== t.place) patch.place = f.place;
    if (Object.keys(patch).length) { put({ ...t, ...patch }); notes++; }
  }
  // categories: take the clean name from the file's transactions that use them
  const cats = D.categories();
  const mainFix = new Map();
  let nc = 0;
  for (const c of cats.filter((x) => bad(x.name) && D.splitCat(x.name)[1] !== undefined)) {
    const names = new Set(mine.filter((t) => t.categoryId === c.id).map((t) => byId.get(t.importId).catName).filter(Boolean));
    if (names.size !== 1) continue;
    const name = [...names][0];
    if (bad(name) || name === c.name) continue;
    const twin = cats.find((x) => x.id !== c.id && x.kind === c.kind && x.name === name);
    if (twin) mine.filter((t) => t.categoryId === c.id).forEach((t) => put({ ...(changed.get(t.id) || t), categoryId: twin.id }));
    else put({ ...c, name });
    const [om] = D.splitCat(c.name), [nm] = D.splitCat(name);
    if (om !== nm) mainFix.set(c.kind + '|' + om, nm);
    nc++;
  }
  for (const [k, nm] of mainFix) {
    const [kind, om] = k.split('|');
    const parent = cats.find((x) => x.kind === kind && x.name === om);
    if (parent && !cats.some((x) => x.kind === kind && x.name === nm)) put({ ...parent, name: nm });
  }
  const list = [...changed.values()];
  list.notes = notes; list.cats = nc;
  return list;
}
