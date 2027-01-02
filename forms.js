import { word } from './i18n.js';
import { glyph, tone, mark, iconPack, loadPackExtra, xSvg } from './theme.js';
import * as D from './store.js';
import { esc, money, CUR, toast, openSheet, closeSheet, confirmSheet, chooseSheet, formData, chips, accIcon, ico, keyFeedback, groupDigits, sheetHooks } from './ui.js';

export function num(v) {
  const s = String(v ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.').replace(/[,،\s]/g, '');
  const n = parseFloat(s);
  return isFinite(n) ? n : NaN;
}

const personChips = (name, sel, withBoth = true, bothLabel = 'الاتنين', bothVal = 'both') => D.solo()
  ? `<input type="hidden" class="solop" name="${name}" value="${esc(bothVal === 'shared' ? D.S.me : D.S.me)}">`
  : chips(name, D.people().map((p) => ({ value: p.id, label: esc(p.name), cls: 'pc-' + p.id })).concat(withBoth ? [{ value: bothVal, label: bothLabel }] : []), sel);

// the bank that obligations, jamias and instalments are normally paid from (matched by name)
const oblAcc = (accs) => (accs.find((a) => /waf+a/i.test(a.name || '')) || {}).id;
const accOptions = (accs, sel) => accs.map((a) => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${D.KINDS[a.kind]?.icon || ''} ${esc(a.name)}${D.solo() ? '' : ' · ' + esc(D.personName(a.owner))}</option>`).join('');

// ---------------- transaction ----------------
// Calculator for the amount field: + - × ÷ with the usual precedence, no eval.
export function calc(expr) {
  const tokens = String(expr).match(/\d+(\.\d+)?|\.\d+|[+\-×÷]/g) || [];
  const nums = [], ops = [];
  const rank = (o) => (o === '+' || o === '-' ? 1 : 2);
  const apply = () => { const b = nums.pop(), a = nums.pop(), o = ops.pop(); nums.push(o === '+' ? a + b : o === '-' ? a - b : o === '×' ? a * b : a / b); };
  let wantNumber = true;
  for (const k of tokens) {
    if (/[\d.]/.test(k)) { if (!wantNumber) return NaN; nums.push(+k); wantNumber = false; }
    else { if (wantNumber) return NaN; while (ops.length && rank(ops.at(-1)) >= rank(k)) apply(); ops.push(k); wantNumber = true; }
  }
  if (wantNumber && ops.length) ops.pop();
  while (ops.length) apply();
  return nums.length ? Math.round(nums[0] * 100) / 100 : NaN;
}

// Every money field in every sheet uses the same small floating keypad as the transaction sheet
sheetHooks.push((s) => {
  const inputs = [...s.querySelectorAll('.amount input[inputmode=decimal]')].filter((i) => !s.querySelector('#tx') && !String(i.value).startsWith('-'));
  if (!inputs.length) return;
  const pad = document.createElement('div');
  pad.className = 'keypad'; pad.hidden = true;
  pad.innerHTML = `<div class="kphandle">⠿ اسحب الأرقام</div><div class="kpexpr"></div>${KEYS.map((k) => `<button type="button" data-k="${k}" class="${k === 'AC' ? 'ac' : k === 'DEL' ? 'del' : k === 'OK' ? 'ok' : k === '0' ? 'zero' : /[÷×+\-]/.test(k) ? 'op' : ''}">${k}</button>`).join('')}`;
  s.appendChild(pad);
  const ex = pad.querySelector('.kpexpr');
  let cur = null, expr = '', fresh = false;
  const sync = () => {
    const v = calc(expr);
    cur.value = expr === '' ? '' : isFinite(v) ? String(v) : cur.value;
    ex.textContent = /[÷×+\-]/.test(expr) ? expr + (isFinite(v) ? ' = ' + v : '') : '';
    cur.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const clampPos = (x, y) => [Math.max(4, Math.min(innerWidth - pad.offsetWidth - 4, x)), Math.max(4, Math.min(innerHeight - pad.offsetHeight - 4, y))];
  const place = (x, y) => { [x, y] = clampPos(x, y); pad.style.left = x + 'px'; pad.style.top = y + 'px'; };
  // opens at the top of the screen (clear of the fields) each time a sheet opens; moving it sticks until the sheet closes
  let here = null;
  const placeSaved = () => { if (pad.hidden) return; place(here ? here.x : 20, here ? here.y : 4); };
  new MutationObserver(placeSaved).observe(pad, { attributes: true, attributeFilter: ['hidden'] });
  const hd = pad.querySelector('.kphandle'); let drag = null;
  hd.onpointerdown = (e) => { const r = pad.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; hd.setPointerCapture(e.pointerId); e.preventDefault(); };
  hd.onpointermove = (e) => { if (drag) place(e.clientX - drag.dx, e.clientY - drag.dy); };
  hd.onpointerup = hd.onpointercancel = () => { if (!drag) return; drag = null; here = { x: parseFloat(pad.style.left), y: parseFloat(pad.style.top) }; };
  for (const i of inputs) {
    i.setAttribute('inputmode', 'none'); i.readOnly = true; i.removeAttribute('autofocus');
    i.addEventListener('click', () => {
      if (cur === i && !pad.hidden) { pad.hidden = true; return; }
      cur = i; expr = String(i.value || ''); fresh = expr !== ''; ex.textContent = ''; pad.hidden = false;
    });
  }
  pad.onclick = (e) => {
    const k = e.target.dataset?.k;
    if (!k || !cur) return;
    keyFeedback(k);
    if (k === 'AC') expr = '';
    else if (k === 'DEL') expr = fresh ? '' : expr.slice(0, -1);
    else if (k === 'OK') { const v = calc(expr); expr = isFinite(v) ? String(v) : ''; sync(); pad.hidden = true; fresh = false; return; }
    else if (/[÷×+\-]/.test(k)) { if (expr) expr = /[÷×+\-]$/.test(expr) ? expr.slice(0, -1) + k : expr + k; }
    else { if (fresh) expr = ''; if (k !== '.' || !/\.\d*$/.test(expr)) expr += k; }
    fresh = false;
    sync();
  };
  const onBack = (e) => { if (!s.isConnected) { window.removeEventListener('sheetback', onBack); return; } if (!pad.hidden) { pad.hidden = true; e.detail.handled = true; } };
  window.addEventListener('sheetback', onBack);
});

// Two columns: main categories on one side, the chosen one's sub-categories on the other.
function catGroups(kind) {
  const groups = new Map();
  for (const c of D.categories(kind)) {
    const [main, sub] = D.splitCat(c.name);
    if (!groups.has(main)) groups.set(main, { main, own: null, subs: [] });
    const g = groups.get(main);
    if (sub) g.subs.push({ c, label: word(sub, c.ar) }); else g.own = c;
  }
  return [...groups.values()];
}
function mostUsed(kind) {
  const n = new Map();
  for (const t of D.txns()) if (t.kind === kind && t.categoryId) n.set(t.categoryId, (n.get(t.categoryId) || 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => D.get(id)).filter((c) => c && !c.deleted).slice(0, 8);
}
const subRow = (c, label, selected) => `<label class="subrow" data-cid="${c.id}"><input type="radio" name="categoryId" value="${c.id}" ${c.id === selected ? 'checked' : ''}><span class="${tone(c)}">${glyph(c)} ${esc(label)}</span></label>`;

function catPicker(kind, selected) {
  const groups = catGroups(kind), used = mostUsed(kind);
  const current = D.get(selected);
  let open = current ? D.splitCat(current.name)[0] : used.length ? '★' : groups.find((g) => g.subs.length)?.main || groups[0]?.main;
  const panes = [];
  if (used.length) panes.push({ key: '★', icon: mark('⭐', 'star'), title: 'الأكتر استخداماً', rows: used.map((c) => [c, D.catName(c)]) });
  for (const g of groups) panes.push({ key: g.main, icon: glyph(g.own || g.subs[0].c) || '🏷️', tone: tone(g.own || g.subs[0].c), title: word(g.main, g.own?.ar), rows: [...(g.own ? [[g.own, g.subs.length ? 'عام' : word(g.main, g.own.ar)]] : []), ...g.subs.map((x) => [x.c, x.label])] });
  if (!panes.some((p) => p.key === open)) open = panes[0]?.key;
  // the selected radio must exist only once, so "most used" does not pre-check
  return `<div class="cols"><div class="mains">${panes.map((p, i) => `<button type="button" data-pane="${i}" data-main="${p.key === '★' ? '' : esc(p.key)}" class="${p.key === open ? 'on' : ''}"><i class="${p.tone || ''}">${p.icon}</i><span>${esc(p.title)}</span></button>`).join('')}</div>
    <div class="subs">${panes.map((p, i) => `<div data-of="${i}" ${p.key === open ? '' : 'hidden'}>${p.rows.map(([c, label]) => subRow(c, label, p.key === '★' ? '' : selected)).join('')}</div>`).join('')}</div></div>`;
}
// put the chosen main/sub in the middle of their lists instead of making me hunt for them
function scrollToChosen(root) {
  const mid = (box, el) => { if (!box || !el) return; const b = box.getBoundingClientRect(), r = el.getBoundingClientRect(); box.scrollTop += (r.top - b.top) - (b.height - r.height) / 2; };
  const on = root.querySelector('.mains button.on');
  mid(root.querySelector('.mains'), on);
  const pane = on && root.querySelector(`.subs [data-of="${on.dataset.pane}"]`);
  mid(root.querySelector('.subs'), pane?.querySelector('input:checked')?.closest('label'));
}

// small Modify / Delete popup that appears under a long press
function pressMenu(x, y, title, onEdit, onDel, onMove) {
  document.querySelector('.pressmenu')?.remove();
  const m = document.createElement('div');
  m.className = 'pressmenu';
  m.innerHTML = `<div class="pt">${esc(title)}</div><button type="button" data-a="e">✏️ تعديل</button>${onMove ? '<button type="button" data-a="m">🔀 نقل</button>' : ''}<button type="button" data-a="d">🗑️ مسح</button>`;
  document.body.appendChild(m);
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(x - w / 2, innerWidth - w - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(y - 10, innerHeight - h - 8)) + 'px';
  const off = () => { m.remove(); document.removeEventListener('pointerdown', away, true); };
  const away = (e) => { if (!m.contains(e.target)) off(); };
  setTimeout(() => document.addEventListener('pointerdown', away, true), 0);
  m.onclick = (e) => { const a = e.target.dataset?.a; if (!a) return; off(); (a === 'e' ? onEdit : a === 'm' ? onMove : onDel)(); };
}

// move a sub-category under another main (or make it a main), or put a main that has no subs under another main
async function moveCat(kind, target, then) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const SEP = D.CAT_SEP, cats = D.categories(kind);
  let c = target.c, main = target.main;
  if (!c) {
    const group = cats.filter((x) => D.splitCat(x.name)[0] === main);
    c = group.find((x) => !D.splitCat(x.name)[1]);
    if (group.some((x) => D.splitCat(x.name)[1]) || !c) { toast('التصنيف ده فيه فرعيات. انقل فرعياته واحدة واحدة'); return; }
  }
  const [curMain, sub] = D.splitCat(c.name), label = sub || curMain;
  const mains = [...new Set(cats.map((x) => D.splitCat(x.name)[0]))].filter((m) => m !== curMain);
  const options = mains.map((m) => ({ label: '📁 ' + word(m), value: 'm:' + m }));
  if (sub) options.push({ label: '⬆️ يبقى تصنيف رئيسي', value: 'top' });
  if (!options.length) { toast('مفيش تصنيف رئيسي تاني'); return; }
  const to = await chooseSheet('🔀 انقله فين؟', `"${word(label)}" ${sub ? 'تحت "' + word(curMain) + '" دلوقتي' : 'هيتحوّل لفرعي تحت التصنيف اللي تختاره'}`, options);
  if (!to) return;
  const name = to === 'top' ? sub : to.slice(2) + SEP + label;
  if (cats.some((x) => x.id !== c.id && x.name === name)) { toast('فيه تصنيف بنفس الاسم هناك'); return; }
  const dest = to === 'top' ? '' : to.slice(2);
  if (dest && !cats.some((x) => x.name === dest)) D.put({ type: 'category', kind, name: dest, icon: D.iconFor(dest) || '🏷️', order: Date.now() });
  await D.put({ ...c, name });
  toast('اتنقل ✓');
  then?.();
}

// full-screen two-column browser (mains | subs) for the budgets page: tap = edit, long press = edit / move / delete
export function categoryBrowser(root, kind, { spent, budgets = true, onChange }) {
  const groups = catGroups(kind);
  const wanted = sessionStorage.getItem('bitna_catpane');
  let open = groups.some((g) => g.main === wanted) ? wanted : groups.find((g) => g.subs.length)?.main || groups[0]?.main;
  const amt = (c) => { const v = spent.get(c.id) || 0; return budgets && (v || c.budget) ? `<small class="muted">${money(v, { dec: 0 })}${c.budget ? ' / ' + money(c.budget, { dec: 0 }) : ''}</small>` : ''; };
  const bar = (c) => (budgets && c.budget ? `<em class="track"><i class="${(spent.get(c.id) || 0) > c.budget ? 'over' : 'bud'}" style="width:${Math.min(100, ((spent.get(c.id) || 0) / c.budget) * 100)}%"></i></em>` : '');
  const paneRows = (g) => [...(g.own ? [[g.own, g.subs.length ? 'عام' : word(g.main, g.own.ar)]] : []), ...g.subs.map((x) => [x.c, x.label])];
  root.innerHTML = `<div class="cols bcols"><div class="mains">${groups.map((g, i) => { const rep = g.own || g.subs[0].c; return `<button type="button" data-pane="${i}" data-main="${esc(g.main)}" class="${g.main === open ? 'on' : ''}"><i class="${tone(rep)}">${glyph(rep) || '🏷️'}</i><span>${esc(word(g.main, g.own?.ar))}${g.own ? '<br>' + amt(g.own) : ''}</span></button>`; }).join('')}</div>
    <div class="subs">${groups.map((g, i) => `<div data-of="${i}" ${g.main === open ? '' : 'hidden'}>${paneRows(g).map(([c, label]) => `<button type="button" class="subrow bsub" data-cid="${c.id}"><span class="${tone(c)}">${glyph(c)} ${esc(label)} ${amt(c)}${bar(c)}</span></button>`).join('')}</div>`).join('')}</div></div>`;
  const redo = () => { onChange?.(); };
  let pressT = 0, swallow = false, sx = 0, sy = 0;
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-pane], .subrow');
    swallow = false;
    if (!el) return;
    sx = e.clientX; sy = e.clientY;
    clearTimeout(pressT);
    pressT = setTimeout(() => {
      swallow = true;
      navigator.vibrate?.(15);
      if (el.dataset.cid) {
        const c = D.get(el.dataset.cid);
        if (!c) return;
        pressMenu(sx, sy, D.catName(c), () => categorySheet(c, redo), async () => { if (await deleteCats(D.catName(c), [c])) redo(); }, () => moveCat(kind, { c }, redo));
      } else if (el.dataset.main) {
        const main = el.dataset.main, group = D.categories(kind).filter((x) => D.splitCat(x.name)[0] === main);
        const own = group.find((x) => !D.splitCat(x.name)[1]);
        pressMenu(sx, sy, main, () => (own ? categorySheet(own, redo) : editMain(kind, main, redo)), async () => { if (await deleteCats(main + (group.length > 1 ? ' وكل فرعياته' : ''), group)) redo(); }, () => moveCat(kind, { main }, redo));
      }
    }, 500);
  });
  const stopPress = () => clearTimeout(pressT);
  root.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8) stopPress(); });
  root.addEventListener('pointerup', stopPress); root.addEventListener('pointercancel', stopPress); root.addEventListener('scroll', stopPress, true);
  root.addEventListener('click', (e) => {
    if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); return; }
    const m = e.target.closest('[data-pane]');
    if (m) {
      root.querySelectorAll('[data-pane]').forEach((x) => x.classList.toggle('on', x === m));
      root.querySelectorAll('[data-of]').forEach((x) => (x.hidden = x.dataset.of !== m.dataset.pane));
      sessionStorage.setItem('bitna_catpane', m.dataset.main);
      return;
    }
    const r = e.target.closest('.subrow');
    if (r) categorySheet(D.get(r.dataset.cid), redo);
  }, true);
}

function editMain(kind, main, then) {
  openSheet(`<form id="mn"><h3>تعديل "${esc(main)}"</h3><div class="field"><label>الاسم الجديد</label><input name="n" value="${esc(main)}" autofocus></div><div class="row gap"><button class="btn pri grow">حفظ</button></div></form>`, (s) => {
    s.querySelector('#mn').onsubmit = (e) => {
      e.preventDefault();
      const n = s.querySelector('[name=n]').value.trim();
      if (!n) return;
      for (const x of D.categories(kind)) { const [m, sb] = D.splitCat(x.name); if (m === main) D.put({ ...x, name: sb ? n + D.CAT_SEP + sb : n }); }
      closeSheet(); toast('اتحفظ ✓');
    };
    return () => setTimeout(then, 0);
  });
}
async function deleteCats(label, cats) {
  const ids = new Set(cats.map((c) => c.id)), list = D.txns().filter((t) => ids.has(t.categoryId));
  const how = await chooseSheet(`تمسح "${label}"؟`, list.length ? `عليه ${list.length} حركة.` : 'مفيش عليه حركات.', list.length ? [
    { value: 'keep', label: 'امسح البند وسيب حركاته زي ما هي', cls: 'pri' },
    { value: 'all', label: 'امسح البند ومعاه حركاته (الفلوس هترجع للحسابات)', cls: 'danger' },
  ] : [{ value: 'all', label: 'امسح', cls: 'danger' }]);
  if (!how) return false;
  if (how === 'keep') for (const c of cats) D.put({ ...D.get(c.id), deleted: true });
  else { for (const t of list) removeTxn(t); for (const c of cats) D.remove(c.id); }
  toast('اتمسح');
  return true;
}
const KEYS = ['AC', 'DEL', 'OK', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '0', '.', '+'];
const WEEK = ['الأحد', 'الإتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

export function txnSheet(t = {}, preset = {}) {
  const now = new Date();
  t = { kind: 'expense', date: D.today(), time: t.id ? '' : now.toTimeString().slice(0, 5), personId: D.S.me, accountId: localStorage.getItem('bitna_lastAcc'), ...preset, ...t };
  if (t.id && !D.canEditTxn(t)) { toast('للقراءة بس 👀 الحركة دي على حساب مش بتاعك'); return; }
  const accs = D.accounts().filter((a) => (!a.archived || a.id === t.accountId || a.id === t.toAccountId) && D.canEditAccount(a));
  // an old movement keeps its account even after that account was deleted
  for (const id of [t.id && t.accountId, t.id && t.toAccountId]) { const a = id && D.get(id); if (a?.deleted) accs.push(a); }
  if (!accs.length) { toast('ضيف حساب الأول (كاش أو بنك)'); location.hash = '#accounts'; return; }
  if (!accs.find((a) => a.id === t.accountId)) t.accountId = (accs.find((a) => a.owner === D.S.me) || accs[0]).id;
  if (!t.toAccountId) t.toAccountId = (accs.find((a) => a.id !== t.accountId) || {}).id;
  const KL = { expense: 'مصروف', income: 'دخل', transfer: 'تحويل' };
  const FE = { tag: '🛒', wallet: '💵', swap: '🔁', user: '👤', shop: '🏪', repeat: '⏰', note: '📝' };
  const row = (icon, label, control, cls = '') => `<div class="frow ${cls}"><span class="fic${FE[icon] ? ' emo' : ''}">${FE[icon] || ico(icon)}</span><span class="fl">${label}</span><div class="fv">${control}</div></div>`;

  openSheet(`
  <form id="tx" data-kind="${t.kind}" autocomplete="off">
    <div class="tabs">${Object.keys(KL).map((k) => `<label><input type="radio" name="kind" value="${k}" ${t.kind === k ? 'checked' : ''}><span>${KL[k]}</span></label>`).join('')}</div>
    <button type="button" class="amountbox" id="amountbox"><b id="shown">0</b><span>${CUR}</span></button>
    <input type="hidden" name="amount" value="${t.amount ?? ''}">
    <div class="keypad" hidden><div class="kphandle">⠿ اسحب الأرقام</div>${KEYS.map((k) => `<button type="button" data-k="${k}" class="${k === 'AC' ? 'ac' : k === 'DEL' ? 'del' : k === 'OK' ? 'ok' : k === '0' ? 'zero' : /[÷×+\-]/.test(k) ? 'op' : ''}">${k}</button>`).join('')}</div>
    <div class="daterow"><button type="button" data-step="-1" aria-label="اليوم اللي قبله">${ico('prev')}</button><input type="date" name="date" value="${t.date}"><input type="time" name="time" value="${t.time || ''}"><button type="button" data-step="1" aria-label="اليوم اللي بعده">${ico('next')}</button></div>
    ${row('tag', 'التصنيف', `<button type="button" class="pick" id="pickcat">اختار</button>`, 'only-cat')}
    <div class="catpick only-cat" hidden>
      <div class="cphead"><button type="button" id="cpback" aria-label="رجوع">${ico('next')}</button><div><b>التصنيف</b><small>اضغط مطوّل على أي بند للتعديل أو المسح</small></div></div>
      <div id="cats">${catPicker(t.kind === 'income' ? 'income' : 'expense', t.categoryId)}</div>
      <button type="button" class="addcat" id="addcat">+ تصنيف جديد</button>
      <div class="newcat" hidden><input id="newmain" list="dl-mains" placeholder="الرئيسي (مثلاً: شخصي)"><input id="newsub" placeholder="الفرعي (اختياري)"><button type="button" class="btn sm" id="savecat">ضيف</button></div>
      <datalist id="dl-mains"></datalist>
    </div>
    ${row('wallet', `<span class="lbl-from">${t.kind === 'income' ? 'في حساب' : 'من حساب'}</span>`, `<select name="accountId">${accOptions(accs, t.accountId)}</select>`)}
    ${row('swap', 'لحساب', `<select name="toAccountId">${accOptions(accs, t.toAccountId)}</select>`, 'only-transfer')}
    ${row('user', 'مين', personChips('personId', t.personId))}
    ${row('shop', 'المكان', `<input name="place" list="dl-places" value="${esc(t.place || '')}" placeholder="—">`)}
    ${t.id ? '' : row('repeat', 'التكرار', `<select name="periodic"><option value="">مرة واحدة</option><option value="weekly">كل أسبوع</option><option value="monthly">كل شهر</option></select>`, 'only-expense')}
    ${row('note', 'ملاحظة', `<input name="note" value="${esc(t.note || '')}" placeholder="—">`)}
    <div class="status">
      <label class="check"><input type="checkbox" name="inBalance" ${t.noBalance ? '' : 'checked'}> يتحسب في رصيد الحساب</label>
      <label class="check only-expense"><input type="checkbox" name="inBudget" ${t.noBudget ? '' : 'checked'}> يتحسب في الميزانية</label>
    </div>
    <datalist id="dl-places">${D.knownPlaces().map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
    <div class="savebar">${t.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : '<button type="submit" class="btn" value="next">حفظ وإضافة كمان</button>'}<button type="submit" class="btn pri grow" value="save">${t.id ? 'حفظ التعديل' : 'حفظ'}</button></div>
  </form>`, (s) => {
    const f = s.querySelector('#tx');
    const pad = s.querySelector('.keypad'), pick = s.querySelector('.catpick'), box = s.querySelector('.newcat');
    let expr = String(t.amount ?? '');
    const showAmount = () => {
      s.querySelector('#shown').textContent = expr ? expr.replace(/\d+(\.\d*)?/g, (m) => { const [ip, dp] = m.split('.'); return Number(ip).toLocaleString('en-US') + (dp === undefined ? '' : '.' + dp); }) : '0';
      const v = calc(expr);
      f.amount.value = isFinite(v) ? v : '';
    };
    showAmount();
    if (!t.id && !t.amount) pad.hidden = false;
    s.querySelector('#amountbox').onclick = () => { pad.hidden = !pad.hidden; };
    {
      // floating keypad: small, draggable, remembers where you left it
      const clampPos = (x, y) => [Math.max(4, Math.min(innerWidth - pad.offsetWidth - 4, x)), Math.max(4, Math.min(innerHeight - pad.offsetHeight - 4, y))];
      const place = (x, y) => { [x, y] = clampPos(x, y); pad.style.left = x + 'px'; pad.style.top = y + 'px'; };
      const placeSaved = () => {
        if (pad.hidden) return;
        let p = null; try { p = JSON.parse(localStorage.getItem('bitna_padpos')); } catch {}
        place(p ? p.x : (innerWidth - pad.offsetWidth) / 2, p ? p.y : Math.min(300, innerHeight - pad.offsetHeight - 90));
      };
      new MutationObserver(placeSaved).observe(pad, { attributes: true, attributeFilter: ['hidden'] });
      placeSaved();
      const hd = pad.querySelector('.kphandle'); let drag = null;
      hd.onpointerdown = (e) => { const r = pad.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; hd.setPointerCapture(e.pointerId); e.preventDefault(); };
      hd.onpointermove = (e) => { if (drag) place(e.clientX - drag.dx, e.clientY - drag.dy); };
      hd.onpointerup = hd.onpointercancel = () => { if (!drag) return; drag = null; try { localStorage.setItem('bitna_padpos', JSON.stringify({ x: parseFloat(pad.style.left), y: parseFloat(pad.style.top) })); } catch {} };
    }
    pad.onclick = (e) => {
      const k = e.target.dataset?.k;
      if (!k) return;
      keyFeedback(k);
      if (k === 'AC') expr = '';
      else if (k === 'DEL') expr = expr.slice(0, -1);
      else if (k === 'OK') { const v = calc(expr); expr = isFinite(v) ? String(v) : ''; pad.hidden = true; }
      else if (/[÷×+\-]/.test(k)) { if (expr) expr = /[÷×+\-]$/.test(expr) ? expr.slice(0, -1) + k : expr + k; }
      else if (k !== '.' || !/\.\d*$/.test(expr)) expr += k;
      showAmount();
    };

    s.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => { f.date.value = D.iso(D.addDays(D.parseISO(f.date.value || D.today()), +b.dataset.step)); }));

    const kindNow = () => (f.dataset.kind === 'income' ? 'income' : 'expense');
    const chosenCat = () => D.get(f.querySelector('input[name=categoryId]:checked')?.value);
    const showCat = () => { const c = chosenCat(); s.querySelector('#pickcat').innerHTML = c ? `${glyph(c)} ${esc(D.catName(c))}` : 'اختار'; };
    const fillMains = () => { s.querySelector('#dl-mains').innerHTML = [...new Set(D.categories(kindNow()).map((c) => D.splitCat(c.name)[0]))].map((m) => `<option value="${esc(m)}">`).join(''); };
    showCat(); fillMains();
    s.querySelector('#cpback').onclick = () => { pick.hidden = true; };
    const onBack = (e) => { if (!s.isConnected) { window.removeEventListener('sheetback', onBack); return; } if (!pick.hidden) { pick.hidden = true; e.detail.handled = true; } else if (!pad.hidden) { pad.hidden = true; e.detail.handled = true; } };
    window.addEventListener('sheetback', onBack);
    s.querySelector('.frow.only-cat').onclick = () => s.querySelector('#pickcat').click();
    s.querySelector('#pickcat').onclick = (e) => { e.stopPropagation(); pick.hidden = !pick.hidden; pad.hidden = true; if (!pick.hidden) requestAnimationFrame(() => scrollToChosen(s)); };
    s.querySelector('#cats').addEventListener('change', () => { showCat(); pick.hidden = true; });
    s.querySelector('#cats').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pane]');
      if (!b) return;
      s.querySelectorAll('[data-pane]').forEach((x) => x.classList.toggle('on', x === b));
      s.querySelectorAll('[data-of]').forEach((x) => (x.hidden = x.dataset.of !== b.dataset.pane));
      scrollToChosen(s);
    });

    // long press on a main or sub category => Modify / Delete (like AndroMoney)
    const reopen = () => {
      const d = formData(f), v = calc(expr);
      const keep = { ...t, kind: f.dataset.kind, date: d.date, time: d.time, accountId: d.accountId, toAccountId: d.toAccountId, personId: d.personId, place: d.place, note: d.note, categoryId: d.categoryId || '', noBalance: !d.inBalance, noBudget: !d.inBudget };
      if (isFinite(v) && v > 0) keep.amount = v; else delete keep.amount;
      txnSheet(keep, {});
    };
    let pressT = 0, swallow = false, sx = 0, sy = 0;
    const cats = s.querySelector('#cats');
    cats.addEventListener('contextmenu', (e) => e.preventDefault());
    cats.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('[data-pane], .subrow');
      swallow = false;
      if (!el) return;
      sx = e.clientX; sy = e.clientY;
      clearTimeout(pressT);
      pressT = setTimeout(() => {
        swallow = true;
        navigator.vibrate?.(15);
        const kind = kindNow();
        if (el.dataset.cid) {
          const c = D.get(el.dataset.cid);
          if (!c) return;
          pressMenu(sx, sy, D.catName(c), () => categorySheet(c, reopen), async () => { await deleteCats(D.catName(c), [c]); reopen(); }, () => moveCat(kind, { c }, reopen));
        } else if (el.dataset.main) {
          const main = el.dataset.main, group = D.categories(kind).filter((x) => D.splitCat(x.name)[0] === main);
          const own = group.find((x) => !D.splitCat(x.name)[1]);
          pressMenu(sx, sy, main, () => (own ? categorySheet(own, reopen) : editMain(kind, main, reopen)), async () => { await deleteCats(main + (group.length > 1 ? ' وكل فرعياته' : ''), group); reopen(); }, () => moveCat(kind, { main }, reopen));
        }
      }, 500);
    });
    const stopPress = () => clearTimeout(pressT);
    cats.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8) stopPress(); });
    cats.addEventListener('pointerup', stopPress); cats.addEventListener('pointercancel', stopPress);
    cats.addEventListener('scroll', stopPress, true);
    // the tap that ends a long press must not also pick the category
    for (const ev of ['click', 'change']) cats.addEventListener(ev, (e) => { if (swallow) { e.stopImmediatePropagation(); e.preventDefault(); if (ev === 'click') swallow = false; } }, true);
    s.querySelector('#addcat').onclick = () => { box.hidden = false; s.querySelector('#newmain').focus(); };
    const saveCat = () => {
      const main = s.querySelector('#newmain').value.trim(), sub = s.querySelector('#newsub').value.trim();
      if (!main) { toast('اكتب اسم التصنيف'); return; }
      if (D.isLimited()) { toast('للقراءة بس 👀 البنود بيعدّلها صاحب البرنامج'); return; }
      const name = sub ? main + D.CAT_SEP + sub : main, kind = kindNow();
      const same = D.categories(kind).find((c) => c.name.trim() === name);
      const id = same?.id || D.uid();
      if (!same) {
        if (sub && !D.categories(kind).some((c) => c.name === main)) D.put({ type: 'category', kind, name: main, icon: D.iconFor(main) || '🏷️', order: Date.now() });
        D.put({ type: 'category', id, kind, name, icon: D.iconFor(sub || main) || '🏷️', order: Date.now() });
      }
      s.querySelector('#cats').innerHTML = catPicker(kind, id);
      s.querySelector('#newmain').value = ''; s.querySelector('#newsub').value = '';
      box.hidden = true; pick.hidden = true;
      showCat(); fillMains();
    };
    s.querySelector('#savecat').onclick = saveCat;
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveCat(); } });

    f.addEventListener('change', (e) => {
      if (e.target.name !== 'kind') return;
      const k = e.target.value;
      const before = f.dataset.kind;
      f.dataset.kind = k;
      s.querySelector('.lbl-from').textContent = k === 'income' ? 'في حساب' : 'من حساب';
      if (k !== 'transfer' && k !== before) { s.querySelector('#cats').innerHTML = catPicker(k, ''); showCat(); fillMains(); }
    });

    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f);
      const amount = calc(expr);
      if (!(amount > 0)) { toast('اكتب المبلغ'); pad.hidden = false; return; }
      if (d.kind === 'transfer' && d.accountId === d.toAccountId) { toast('اختار حسابين مختلفين'); return; }
      const o = {
        type: 'txn', id: t.id || D.uid(), kind: d.kind, amount, accountId: d.accountId, personId: d.personId || D.S.me,
        date: d.date || D.today(), time: d.time || '', place: d.place, note: d.note, project: t.project || '',
        noBalance: !d.inBalance, noBudget: d.kind === 'expense' && !d.inBudget,
      };
      if (d.kind === 'transfer') o.toAccountId = d.toAccountId; else o.categoryId = d.categoryId || '';
      for (const k of ['obligationId', 'importId', 'createdAt']) if (t[k]) o[k] = t[k];
      if (!o.createdAt) o.createdAt = Date.now();
      // a repeating expense also becomes an obligation, already paid for this date
      if (d.periodic && d.kind === 'expense') {
        const oid = D.uid(), day = D.parseISO(o.date);
        D.put({ type: 'obligation', id: oid, name: d.note || D.catName(D.get(o.categoryId)) || 'مصروف متكرر', amount, freq: d.periodic, day: d.periodic === 'weekly' ? day.getDay() : day.getDate(), accountId: o.accountId, categoryId: o.categoryId, personId: o.personId, paused: false, paid: { [o.date]: o.id } });
        o.obligationId = oid;
      }
      const level = D.monthBudget()?.level || 0;
      D.put(o);
      const mb = D.monthBudget();
      localStorage.setItem('bitna_lastAcc', d.accountId);
      const next = e.submitter?.value === 'next';
      closeSheet();
      if (mb && mb.level > level) toast(mb.level === 2 ? 'اتسجل، وعدّيتوا ميزانية الشهر ⚠️' : 'اتسجل، وقربتوا من ميزانية الشهر ⚠️', 4000);
      else toast(t.id ? 'اتعدّل ✓' : 'اتسجل ✓');
      if (next) setTimeout(() => txnSheet({}, { kind: o.kind, date: o.date, accountId: o.accountId, personId: o.personId }), 250);
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح الحركة دي؟', 'امسح'))) return;
      removeTxn(t);
      toast('اتمسحت');
    });
  });
}
// ---------------- account ----------------
const balLabel = (kind, isNew) => (kind === 'credit' ? (isNew ? 'المستحق (المبلغ الافتتاحي)' : 'المستحق عليك دلوقتي') : isNew ? 'المبلغ الافتتاحي' : 'الرصيد دلوقتي');
const day = (v) => { const n = parseInt(v, 10); return n >= 1 && n <= 31 ? n : null; };
export function accountSheet(a = {}) {
  if (a.id && !D.canEditAccount(a)) { toast('للقراءة بس 👀 الحساب ده مش بتاعك'); return; }
  const isNew = !a.id;
  a = { kind: 'cash', owner: D.S.me, ...a };
  const cur = isNew ? 0 : D.balance(a);
  const shown = Math.abs(cur);
  openSheet(`
  <form id="acc" data-k="${a.kind}">
    <h3>${isNew ? 'حساب جديد' : 'تعديل الحساب'}</h3>
    <div class="grid2">
      <div class="field"><label>النوع</label><select name="kind">${Object.entries(D.KINDS).map(([k, v]) => `<option value="${k}" ${k === a.kind ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
      <div class="field"><label>الاسم</label><input name="name" value="${esc(a.name || '')}" placeholder="مثلاً: CIB أو كاش البيت" ${isNew ? 'autofocus' : ''}></div>
    </div>
    <div class="grid2">
      <div class="field"><label class="bal-l">${balLabel(a.kind, isNew)}</label><div class="amount sm"><input name="bal" inputmode="decimal" value="${isNew ? '' : Math.round(shown * 100) / 100}" placeholder="0"><span>${CUR}</span></div></div>
      <label class="check minus"><input type="checkbox" name="minus" ${cur < 0 || (isNew && a.kind === 'credit') ? 'checked' : ''}> بالسالب (علينا)</label>
    </div>
    <div class="grid3 only-credit">
      <div class="field"><label>يوم الفاتورة</label><input name="billDay" type="number" inputmode="numeric" min="1" max="31" value="${a.billDay ?? ''}"></div>
      <div class="field"><label>يوم السداد</label><input name="dueDay" type="number" inputmode="numeric" min="1" max="31" value="${a.dueDay ?? ''}"></div>
      <div class="field"><label>الحد الائتماني</label><input name="limit" inputmode="decimal" value="${a.limit ?? ''}"></div>
    </div>
    <div class="field"><label>ملاحظات</label><textarea name="notes" rows="1">${esc(a.notes || '')}</textarea></div>
    <div class="field"><label>بتاع مين</label>${personChips('owner', a.owner, true, 'مشترك', 'shared')}</div>
    <div class="checks">
      <label class="check"><input type="checkbox" name="included" ${a.excluded ? '' : 'checked'}> يتحسب في الإجمالي</label>
      <label class="check"><input type="checkbox" name="inSpend" ${a.inSpend ?? ['cash', 'bank', 'wallet'].includes(a.kind) ? 'checked' : ''}> يتحسب في "تقدروا تصرفوا كام النهارده"</label>
      ${isNew ? '' : `<label class="check"><input type="checkbox" name="archived" ${a.archived ? 'checked' : ''}> مقفول (يستخبى من القوايم)</label>`}
    </div>
    <div class="row gap sheetbar"><button class="btn pri grow">حفظ</button><button type="button" class="btn" id="cancel">إلغاء</button>${isNew ? '' : '<button type="button" class="btn danger" id="del">مسح</button>'}</div>
  </form>`, (s) => {
    const f = s.querySelector('#acc');
    const spendable = () => ['cash', 'bank', 'wallet'].includes(f.querySelector('[name=kind]').value);
    const followTotal = () => {
      const box = f.querySelector('[name=inSpend]');
      box.disabled = !f.querySelector('[name=included]').checked;
      if (box.disabled) box.checked = false;
    };
    followTotal();
    f.addEventListener('change', (e) => {
      if (e.target.name === 'included') { followTotal(); if (e.target.checked) f.querySelector('[name=inSpend]').checked = spendable(); return; }
      if (e.target.name !== 'kind') return;
      f.dataset.k = e.target.value;
      f.querySelector('.bal-l').textContent = balLabel(e.target.value, isNew);
      f.querySelector('[name=inSpend]').checked = spendable();
      followTotal();
      f.querySelector('[name=minus]').checked = e.target.value === 'credit';
    });
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f);
      if (!d.name) { toast('اكتب اسم الحساب'); return; }
      let target = num(d.bal || 0); if (!isFinite(target)) target = 0;
      if (d.minus) target = -Math.abs(target);
      const opening = (+a.opening || 0) + (target - cur);
      D.put({
        type: 'account', id: a.id, name: d.name, kind: d.kind, owner: D.isLimited() ? D.S.me : d.owner, opening,
        limit: d.kind === 'credit' ? num(d.limit) || null : null, inSpend: d.inSpend, excluded: !d.included, billDay: day(d.billDay), dueDay: day(d.dueDay), notes: (d.notes || '').trim(), archived: !!d.archived, order: a.order ?? Date.now(),
      });
      closeSheet(); toast('اتحفظ ✓');
    };
    s.querySelector('#cancel').onclick = () => closeSheet();
    s.querySelector('#del')?.addEventListener('click', async () => {
      const list = D.txns().filter((t) => t.accountId === a.id || t.toAccountId === a.id);
      const how = await chooseSheet(`تمسح حساب "${a.name}"؟`, list.length ? `عليه ${list.length} حركة.` : 'مفيش عليه حركات.', list.length ? [
        { value: 'keep', label: 'امسح الحساب وسيب حركاته في السجل', cls: 'pri' },
        { value: 'all', label: 'امسح الحساب ومعاه كل حركاته', cls: 'danger' },
      ] : [{ value: 'all', label: 'امسح', cls: 'danger' }]);
      if (!how) return;
      if (how === 'keep') D.put({ ...D.get(a.id), deleted: true });
      else {
        if (list.some((t) => t.kind === 'transfer') && !(await confirmSheet('فيه تحويلات على الحساب ده. مسحها هيغيّر أرصدة الحسابات التانية. متأكد؟', 'امسح الكل'))) return;
        for (const t of list) removeTxn(t);
        D.remove(a.id);
      }
      toast('اتمسح');
    });
  });
}

// removes a movement and un-marks the obligation it had paid
function removeTxn(t) {
  D.remove(t.id);
  const o = t.obligationId && D.get(t.obligationId);
  if (o?.paid) { const p = { ...o.paid }; const part = { ...(o.part || {}) }; for (const k in p) if (p[k] === t.id) delete p[k]; for (const k in part) if (part[k].includes(t.id)) { part[k] = part[k].filter((x) => x !== t.id); delete p[k]; } D.put({ ...o, paid: p, part }); }
}
// ---------------- task ----------------
export function taskSheet(t = {}, preset = {}) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  t = { assignee: D.S.me, ...preset, ...t };
  openSheet(`
  <form id="tk">
    <h3>${t.id ? 'تعديل المهمة' : 'مهمة / مشوار جديد'}</h3>
    <div class="field"><input name="title" class="big" value="${esc(t.title || '')}" placeholder="مثلاً: نحجز الفندق" ${t.id ? '' : 'autofocus'}></div>
    <div class="field"><label>على مين</label>${personChips('assignee', t.assignee)}</div>
    <div class="grid2">
      <div class="field"><label>فين</label><input name="place" list="dl-tp" value="${esc(t.place || '')}" placeholder="المكان"></div>
      <div class="field"><label>تبع إيه</label><input name="list" list="dl-tl" value="${esc(t.list || '')}" placeholder="مثلاً: الإجازة الجاية"></div>
    </div>
    <div class="grid2">
      <div class="field"><label>إمتى</label><input type="date" name="due" value="${t.due || ''}"></div>
      <div class="field"><label>التكلفة المتوقعة</label><input name="cost" inputmode="decimal" value="${t.cost ?? ''}"></div>
    </div>
    <div class="field"><label>تفاصيل</label><textarea name="note" rows="2">${esc(t.note || '')}</textarea></div>
    <datalist id="dl-tp">${D.knownPlaces().map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
    <datalist id="dl-tl">${D.knownLists().map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
    <div class="row gap"><button class="btn pri grow">حفظ</button>${t.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#tk');
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f);
      if (!d.title) { toast('اكتب المهمة'); return; }
      const cost = num(d.cost);
      D.put({ type: 'task', id: t.id, title: d.title, assignee: d.assignee, place: d.place, list: d.list, due: d.due, note: d.note, cost: isFinite(cost) ? cost : null, done: !!t.done, doneAt: t.doneAt || null, createdAt: t.createdAt || Date.now() });
      closeSheet(); toast('اتحفظت ✓');
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح المهمة دي؟', 'امسح'))) return;
      D.remove(t.id); toast('اتمسحت');
    });
  });
}

export function toggleTask(id) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const t = D.get(id);
  if (!t) return;
  D.put({ ...t, done: !t.done, doneAt: t.done ? null : Date.now(), doneBy: D.S.me });
}

// ---------------- obligation ----------------
const WD = ['الأحد', 'الإتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
export function obligationSheet(o = {}) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  o = { freq: 'monthly', day: 1, personId: 'both', ...o };
  const accs = D.accounts().filter((a) => !a.archived || a.id === o.accountId);
  if (!o.id && !o.accountId) o.accountId = oblAcc(accs);
  openSheet(`
  <form id="ob" data-f="${o.freq}">
    <h3>${o.id ? 'تعديل الالتزام' : 'التزام جديد'}</h3>
    <div class="field"><label>الاسم</label><input name="name" value="${esc(o.name || '')}" placeholder="إيجار، قسط العربية، جمعية..." ${o.id ? '' : 'autofocus'}></div>
    <label class="check"><input type="checkbox" name="isBills" ${o.bills?.length ? 'checked' : ''}> 🧾 مبلغه بيتغير كل شهر (فاتورة: كهرباء، مياه، غاز...)</label>
    <p class="muted small only-bills">بتكتب مبلغ الشهر من صفحة الالتزامات أول ما تعرفه.</p>
    <div class="field only-fixed"><label>المبلغ</label><div class="amount sm"><input name="amount" inputmode="decimal" value="${o.amount ?? ''}"><span>${CUR}</span></div></div>
    <div class="field"><label>كل قد إيه</label>${chips('freq', [{ value: 'monthly', label: 'كل شهر' }, { value: 'weekly', label: 'كل أسبوع' }], o.freq)}</div>
    <div class="field only-monthly"><label>يوم كام في الشهر</label><input name="mday" type="number" min="1" max="31" value="${o.freq === 'monthly' ? o.day : 1}"></div>
    <div class="field only-weekly"><label>أنهي يوم</label><select name="wday">${WD.map((w, i) => `<option value="${i}" ${o.freq === 'weekly' && +o.day === i ? 'selected' : ''}>${w}</option>`).join('')}</select></div>
    <div class="field"><label id="obFrom">بيتدفع من</label><select name="accountId">${accOptions(accs, o.accountId)}</select></div>
    <div class="field"><label>نوع الالتزام</label>${chips('otype', [{ value: 'pay', label: '💳 دفع (مصروف)' }, { value: 'transfer', label: '🔁 تحويل بين حساباتي' }], o.toAccountId ? 'transfer' : 'pay', 'seg')}</div>
    <div class="field only-transfer"><label>بيتحوّل لحساب</label><select name="toAccountId">${accOptions(accs, o.toAccountId)}</select></div>
    <div class="field"><label>التصنيف <small class="muted">(عشان يظهر في التقرير)</small></label><select id="obMain"></select></div>
    <div class="field" id="obSubF" hidden><label>التصنيف الفرعي</label><select id="obSub"></select></div>
    <input type="hidden" name="categoryId" value="${o.categoryId || ''}">
    <div class="field"><label>📝 ملاحظة</label><input name="note" value="${esc(o.note || '')}" placeholder="—"></div>
    <div class="field"><label>على مين</label>${personChips('personId', o.personId)}</div>
    <label class="check"><input type="checkbox" name="paused" ${o.paused ? 'checked' : ''}> متوقف مؤقتاً</label>
    <div class="row gap"><button class="btn pri grow">حفظ</button>${o.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#ob');
    // main category first, then its sub-categories (empty sub = the main category itself)
    const cats = D.categories('expense'), SEP = D.CAT_SEP;
    const mains = [...new Set(cats.map((c) => D.splitCat(c.name)[0]))];
    const mainRec = (m) => cats.find((c) => c.name === m);
    const subsOf = (m) => cats.filter((c) => c.name.startsWith(m + SEP));
    const cur = cats.find((c) => c.id === o.categoryId), [curMain, curSub] = cur ? D.splitCat(cur.name) : ['', ''];
    const selMain = f.querySelector('#obMain'), selSub = f.querySelector('#obSub'), hid = f.querySelector('[name="categoryId"]');
    selMain.innerHTML = '<option value="">—</option>' + mains.map((m) => { const r = mainRec(m); return `<option value="${esc(m)}" ${m === curMain ? 'selected' : ''}>${esc((r?.icon || '') + ' ' + (r ? D.catName(r) : m))}</option>`; }).join('');
    const fillSub = (keep) => {
      const m = selMain.value, subs = m ? subsOf(m) : [];
      f.querySelector('#obSubF').hidden = !subs.length;
      selSub.innerHTML = `<option value="">— (من غير فرعي)</option>` + subs.map((c) => `<option value="${c.id}" ${keep && c.id === o.categoryId ? 'selected' : ''}>${esc(c.icon || '')} ${esc(D.splitCat(D.catName(c))[1] || D.catName(c))}</option>`).join('');
      hid.value = selSub.value || mainRec(m)?.id || '';
    };
    fillSub(!!curSub);
    selMain.onchange = () => fillSub(false);
    const toggleTr = () => { const tr = f.otype.value === 'transfer'; f.querySelectorAll('.only-notransfer').forEach((x) => { x.style.display = tr ? 'none' : ''; }); f.querySelectorAll('.only-transfer').forEach((x) => { x.style.display = tr ? '' : 'none'; }); f.querySelector('#obFrom').textContent = tr ? 'بيتحوّل من' : 'بيتدفع من'; };
    f.addEventListener('change', (e) => { if (e.target.name === 'otype') toggleTr(); }); toggleTr();
    const toggleBills = () => { const b = f.isBills.checked; f.querySelectorAll('.only-bills').forEach((x) => { x.style.display = b ? '' : 'none'; }); f.querySelectorAll('.only-fixed').forEach((x) => { x.style.display = b ? 'none' : ''; }); };
    f.isBills.addEventListener('change', toggleBills); toggleBills();
    selSub.onchange = () => { hid.value = selSub.value || mainRec(selMain.value)?.id || ''; };
    f.addEventListener('change', (e) => { if (e.target.name === 'freq') f.dataset.f = e.target.value; });
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f);
      const bills = d.isBills ? (o.bills?.length ? o.bills : ['_']) : [];
      const amount = bills.length ? 0 : num(d.amount);
      if (!d.name || (!bills.length && !(amount > 0))) { toast('اكتب الاسم والمبلغ'); return; }
      if (d.otype === 'transfer' && d.toAccountId === d.accountId) { toast('اختار حساب غير اللي بيتحوّل منه'); return; }
      D.put({ ...o, type: 'obligation', id: o.id, name: d.name, amount, freq: d.freq, day: d.freq === 'weekly' ? +d.wday : Math.min(31, Math.max(1, +d.mday || 1)), accountId: d.accountId, toAccountId: d.otype === 'transfer' && d.toAccountId && d.toAccountId !== d.accountId ? d.toAccountId : '', categoryId: d.categoryId, personId: d.personId, paused: !!d.paused, paid: o.paid || {}, part: o.part || {}, bills, billAmts: o.billAmts || {}, note: (d.note || '').trim() });
      closeSheet(); toast('اتحفظ ✓');
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح الالتزام ده؟ (المدفوعات القديمة هتفضل في الحركات)', 'امسح'))) return;
      D.remove(o.id); toast('اتمسح');
    });
  });
}

export function payObligation(id, date) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const o = D.get(id);
  if (!o) return;
  const accs = D.accounts().filter((a) => !a.archived || a.id === o.accountId);
  if (!accs.length) { toast('ضيف حساب الأول'); location.hash = '#accounts'; return; }
  const def = D.get(o.accountId) ? o.accountId : (oblAcc(accs) || (accs.find((a) => a.owner === D.S.me) || accs[0]).id);
  const s0 = D.dueState(o, date);
  const left = s0.left;
  openSheet(`
  <form id="pay">
    <h3>${o.toAccountId ? '🔁 تحويل' : 'دفع'} ${esc(o.name)}</h3>${o.toAccountId ? `<p class="muted2">لحساب ${esc(D.get(o.toAccountId)?.name || '—')}</p>` : ''}
    <p class="muted">المستحق يوم ${new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }).format(D.parseISO(date))}</p>
    ${s0.paid ? `<p class="note">دفعت قبل كده ${money(s0.paid, { dec: 0 })} من ${money(o.bills?.length ? D.billsOf(o, date).amount : o.amount, { dec: 0 })}</p>` : ''}
    <div class="amount"><input name="amount" inputmode="decimal" value="${left}"><span>${CUR}</span></div>
    <label class="check" id="partbox" hidden><input type="checkbox" name="partial" checked> ده جزء بس، والباقي لسه عليّا</label>
    <div class="field"><label>${o.toAccountId ? 'هتحوّل من أنهي حساب؟' : 'هتدفع من أنهي حساب؟'}</label>
      <div class="accpick"><button type="button" class="accsel" aria-label="اختار الحساب"></button><div class="acclist" hidden>${accs.map((a) => `<label class="accopt"><input type="radio" name="accountId" value="${a.id}" ${a.id === def ? 'checked' : ''}><span>${accIcon(a)}<b>${esc(a.name)}</b><small>${esc(D.personName(a.owner))} · ${a.kind === 'credit' ? 'مستحق ' + money(-D.balance(a), { dec: 0 }) : money(D.balance(a), { dec: 0 })}</small></span></label>`).join('')}</div></div>
    </div>
    ${o.toAccountId ? '' : `<div class="field"><label>🏷️ التصنيف</label><select id="pyMain"></select></div>
    <div class="field" id="pySubF" hidden><label>🔖 التصنيف الفرعي</label><select id="pySub"></select></div>
    <input type="hidden" name="categoryId" value="${o.categoryId || ''}">`}
    <div class="field"><label>تاريخ الدفع</label><input type="date" name="date" value="${D.today()}"></div>
    <label class="check"><input type="checkbox" name="remember" checked> افتكر الحساب ده للمرة الجاية</label>
    <button class="btn pri full big">${o.toAccountId ? 'حوّل' : 'ادفع'}</button>
  </form>`, (s) => {
    const f = s.querySelector('#pay');
    f.amount.oninput = () => { const a = num(f.amount.value); s.querySelector('#partbox').hidden = !(a > 0 && a < left); };
    if (!o.toAccountId) {
      // main category, then its sub-categories (empty sub = the main itself)
      const cats = D.categories('expense'), SEP = D.CAT_SEP;
      const mains = [...new Set(cats.map((c) => D.splitCat(c.name)[0]))];
      const mainRec = (m) => cats.find((c) => c.name === m);
      const subsOf = (m) => cats.filter((c) => c.name.startsWith(m + SEP));
      const cur = cats.find((c) => c.id === o.categoryId), [curMain, curSub] = cur ? D.splitCat(cur.name) : ['', ''];
      const selMain = f.querySelector('#pyMain'), selSub = f.querySelector('#pySub'), hid = f.querySelector('[name="categoryId"]');
      selMain.innerHTML = '<option value="">—</option>' + mains.map((m) => { const r = mainRec(m); return `<option value="${esc(m)}" ${m === curMain ? 'selected' : ''}>${esc((r?.icon || '') + ' ' + (r ? D.catName(r) : m))}</option>`; }).join('');
      const fillSub = (keep) => {
        const m = selMain.value, subs = m ? subsOf(m) : [];
        f.querySelector('#pySubF').hidden = !subs.length;
        selSub.innerHTML = '<option value="">— (من غير فرعي)</option>' + subs.map((c) => `<option value="${c.id}" ${keep && c.id === o.categoryId ? 'selected' : ''}>${esc(c.icon || '')} ${esc(D.splitCat(D.catName(c))[1] || D.catName(c))}</option>`).join('');
        hid.value = selSub.value || mainRec(m)?.id || '';
      };
      fillSub(!!curSub);
      selMain.onchange = () => fillSub(false);
      selSub.onchange = () => { hid.value = selSub.value || mainRec(selMain.value)?.id || ''; };
    }
    {
      // the account is a tab: tap to open the list, pick one and it folds back
      const sel = f.querySelector('.accsel'), list = f.querySelector('.acclist');
      const show = () => { const c = f.querySelector('[name=accountId]:checked'); sel.innerHTML = (c ? c.nextElementSibling.innerHTML : '<b>اختار الحساب</b>') + '<em class="chev">▾</em>'; };
      show();
      sel.onclick = () => { list.hidden = !list.hidden; sel.classList.toggle('open', !list.hidden); };
      list.addEventListener('change', () => { show(); list.hidden = true; sel.classList.remove('open'); });
    }
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(f);
      const amount = num(d.amount);
      if (!(amount > 0)) { toast('اكتب المبلغ'); return; }
      if (!d.accountId) { toast('اختار الحساب'); return; }
      const acc = D.get(d.accountId);
      if (o.toAccountId && d.accountId === o.toAccountId) { toast('اختار حساب غير اللي بتحوّل له'); return; }
      const t = await D.put({ type: 'txn', time: D.timeFor(d.date || D.today()), kind: o.toAccountId ? 'transfer' : 'expense', ...(o.toAccountId ? { toAccountId: o.toAccountId } : {}), amount, accountId: d.accountId, categoryId: o.toAccountId ? (o.categoryId || '') : (d.categoryId || ''), personId: acc && acc.owner !== 'shared' ? acc.owner : (o.personId || D.S.me), date: d.date || D.today(), note: o.name, obligationId: o.id, createdAt: Date.now() });
      const cur = D.get(o.id) || o;
      const closes = amount >= left || !d.partial;
      const part = { ...(cur.part || {}), [date]: [...(cur.part?.[date] || []), t.id] };
      D.put({ ...cur, ...(!o.toAccountId && !cur.categoryId && d.categoryId ? { categoryId: d.categoryId } : {}), accountId: d.remember ? d.accountId : cur.accountId, paid: closes ? { ...(cur.paid || {}), [date]: t.id } : cur.paid || {}, part });
      closeSheet();
      toast(o.toAccountId ? `اتحوّل ${o.name} من ${acc?.name || ''} ✓` : `اتدفع ${o.name} من ${acc?.name || ''} ✓`);
    };
  });
}
export async function unpayObligation(id, date) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const o = D.get(id);
  if (!o) return;
  const ids = [...new Set([...(o.part?.[date] || []), o.paid?.[date]].filter((x) => x && D.get(x)))];
  if (ids.length > 1 && !(await confirmSheet('تلغي كل الدفعات بتاعة التاريخ ده؟', 'الغي الدفعات'))) return;
  const p = { ...(o.paid || {}) };
  const part = { ...(o.part || {}) };
  delete p[date];
  delete part[date];
  for (const x of ids) D.remove(x);
  D.put({ ...o, paid: p, part });
  toast('اتلغى الدفع');
}

// ---------------- category ----------------
const EMOJI = ['🛒','🍔','🍕','🍗','🥩','🥦','🍎','🍞','☕','🍵','🥤','🍰','🍽️','🧃','💧','🔥','⚡','💡','🌐','📶','📱','📺','📞','🏠','🏡','🛋️','🧹','🧺','🔧','🛠️','🪑','🛏️','🚗','🚕','🚌','🚇','⛽','🅿️','🛣️','🚲','✈️','🧳','🏖️','🏨','🎓','📚','✏️','🏫','🎒','🧸','👶','👦','👧','👨','👩','👕','👖','👗','👟','👜','💄','💇','🧴','🪥','💊','💉','🏥','🩺','🦷','👓','🐶','🐱','🎁','🎉','🎂','🎮','🎬','🎵','🎧','🏋️','⚽','🏊','🎨','📷','💰','💵','💳','🏦','🪙','💎','💍','📈','📉','🧾','📅','📦','📮','🔑','🛡️','⚖️','🕌','🤲','❤️','⭐','🚬','🧼','🔌','🖥️','💼','📝','🔔','🧩','🌱','🌳','🐑','🍼','🧓','🤝','💸','🏷️'];
export function categorySheet(c = {}, onDone) {
  if (D.isLimited()) { toast('للقراءة بس 👀 البنود بيعدّلها صاحب البرنامج'); onDone?.(); return; }
  c = { kind: 'expense', icon: '📦', ...c };
  const [main0, sub0] = D.splitCat(c.name || '');
  const mains = [...new Set(D.categories(c.kind).map((x) => D.splitCat(x.name)[0]))];
  openSheet(`
  <form id="ct">
    <h3>${c.id ? 'تعديل البند' : 'بند جديد'}</h3>
    <div class="grid2" style="grid-template-columns:80px 1fr">
      <div class="field"><label>رمز</label><input name="icon" value="${esc(c.icon)}" maxlength="4" style="text-align:center;font-size:22px"></div>
      <div class="field"><label>التصنيف الرئيسي</label><input name="main" list="ct-mains" value="${esc(main0)}" ${c.id ? '' : 'autofocus'}></div>
    </div>
    <input type="hidden" name="ik" value="${esc(c.ik || '')}"><div class="emobox"><div class="emotabs"></div><input class="emosearch" type="search" placeholder="🔎 دوّر على رمز (عربي أو English)"><div class="emopick"></div></div>
    <div class="field"><label>الفرعي (سيبه فاضي لو ده رئيسي)</label><input name="sub" value="${esc(sub0)}"></div>
    
    <datalist id="ct-mains">${mains.map((m) => `<option value="${esc(m)}">`).join('')}</datalist>
    <div class="field"><label>النوع</label>${chips('kind', [{ value: 'expense', label: 'مصروف' }, { value: 'income', label: 'دخل' }], c.kind)}</div>
    <div class="field"><label>الميزانية في الشهر (اختياري)</label><div class="amount sm"><input name="budget" inputmode="decimal" value="${c.budget ?? ''}"><span>${CUR}</span></div></div>
    <div class="row gap"><button class="btn pri grow">حفظ</button>${c.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#ct');
    // full emoji picker: tabs + search (list loads on demand)
    const grid = s.querySelector('.emopick'), tabsEl = s.querySelector('.emotabs'), searchEl = s.querySelector('.emosearch');
    const AR = { 'أكل': 'food|meal', 'اكل': 'food|meal', 'عربية': 'car', 'سيارة': 'car', 'بيت': 'house|home', 'فلوس': 'money|coin|dollar', 'دكتور': 'doctor|health|hospital', 'مدرسة': 'school|book|graduation', 'بنزين': 'fuel', 'لبس': 'shirt|clothes|dress', 'موبايل': 'mobile|phone', 'كهربا': 'light bulb|electric', 'مياه': 'droplet|water', 'غاز': 'fire', 'نت': 'globe|wifi', 'هدية': 'gift', 'طفل': 'baby|child', 'سفر': 'airplane|luggage', 'قهوة': 'coffee', 'سوبرماركت': 'shopping|cart', 'كلب': 'dog', 'قطة': 'cat', 'دواء': 'pill|medicine', 'ذهب': 'ring|gem|coin', 'تعليم': 'school|book', 'رياضة': 'sport|ball', 'سينما': 'movie|film' };
    let groups = [['⭐', 'شائعة', EMOJI.map((e) => [e, ''])]], tab = 0, packList = null;
    const hasPack = !!iconPack;
    if (hasPack) { groups.unshift(['🎨', 'أيقونات الشكل اللي اخترته', []]); loadPackExtra().then((x) => { packList = Object.entries(x).sort((a, b) => a[0].localeCompare(b[0])); draw(); }); }
    const draw = () => {
      const q = searchEl.value.trim().toLowerCase();
      let list;
      if (hasPack && tab === 0) {
        const cur = f.ik.value;
        const ws = q ? [q, ...Object.entries(AR).filter(([k]) => q.includes(k) || k.includes(q)).flatMap(([, v]) => v.split('|'))].map((w) => new RegExp('(^|-)' + w.replace(/[^a-z0-9]/g, ''))) : null;
        grid.innerHTML = packList ? packList.filter(([n]) => !ws || ws.some((r) => r.test(n))).map(([n, e]) => `<button type="button" data-k="${esc(n)}" title="${esc(n)}" class="pkb ${n === cur ? 'on' : ''}">${xSvg(e)}</button>`).join('') || '<p class="muted small" style="grid-column:1/-1;text-align:center">الشكل ده مفيش فيه أيقونات إضافية</p>' : '<p class="muted small" style="grid-column:1/-1;text-align:center">⏳ بيحمّل...</p>';
        tabsEl.innerHTML = groups.map((g, i) => `<button type="button" data-t="${i}" class="${i === tab ? 'on' : ''}" title="${esc(g[1])}">${g[0]}</button>`).join('');
        return;
      }
      if (q) {
        const words = Object.entries(AR).filter(([k]) => q.includes(k) || k.includes(q)).flatMap(([, v]) => v.split('|'));
        const whole = words.map((w) => new RegExp(`\\b${w}s?\\b`)), start = /^[a-z ]+$/.test(q) ? new RegExp(`\\b${q.replace(/[^a-z ]/g, '')}`) : null;
        list = groups.slice(hasPack ? 2 : 1).flatMap((g) => g[2]).filter(([e, n]) => e === q || (start && start.test(n)) || whole.some((r) => r.test(n)));
      } else list = groups[tab][2];
      const cur = f.icon.value;
      grid.innerHTML = list.slice(0, 400).map(([e, n]) => `<button type="button" data-e="${e}" title="${esc(n)}" class="${e === cur ? 'on' : ''}">${e}</button>`).join('') || '<p class="muted small" style="grid-column:1/-1;text-align:center">مفيش نتيجة 🤷</p>';
      tabsEl.innerHTML = groups.map((g, i) => `<button type="button" data-t="${i}" class="${!q && i === tab ? 'on' : ''}" title="${esc(g[1])}">${g[0]}</button>`).join('');
    };
    draw();
    import('./icons/emojis.js').then((m) => { groups = [...groups.slice(0, hasPack ? 2 : 1), ...m.default.map(([ic, name, rows]) => [ic, name, rows.split('\n').map((r) => r.split('|'))])]; draw(); }).catch(() => {});
    tabsEl.onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = +b.dataset.t; searchEl.value = ''; draw(); grid.scrollTop = 0; } };
    searchEl.oninput = draw;
    grid.onclick = (e) => {
      const k = e.target.closest('[data-k]');
      if (k) { f.ik.value = k.dataset.k; grid.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); k.classList.add('on'); return; }
      const b = e.target.closest('[data-e]'); if (!b) return; f.ik.value = ''; f.icon.value = b.dataset.e; grid.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); b.classList.add('on');
    };
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f);
      const main = d.main.trim(), sub = d.sub.trim();
      if (!main) { toast('اكتب التصنيف الرئيسي'); return; }
      const name = sub ? main + D.CAT_SEP + sub : main;
      const b = num(d.budget);
      // renaming a main category carries its sub-categories with it
      if (c.id && !sub0 && !sub && main !== main0) {
        for (const x of D.categories(c.kind)) if (D.splitCat(x.name)[1] && D.splitCat(x.name)[0] === main0) D.put({ ...x, name: main + D.CAT_SEP + D.splitCat(x.name)[1] });
      }
      if (sub && !D.categories(d.kind).some((x) => x.name === main && x.id !== c.id)) D.put({ type: 'category', kind: d.kind, name: main, icon: D.iconFor(main) || '🏷️', order: Date.now() });
      if (d.ik) localStorage.setItem('bitna_ik', '1');
      D.put({ type: 'category', id: c.id, name, ar: c.ar, icon: d.icon, ik: d.ik || '', kind: d.kind, budget: b > 0 ? b : null, order: c.order ?? Date.now() });
      closeSheet(); toast('اتحفظ ✓');
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      const list = D.txns().filter((t) => t.categoryId === c.id);
      const how = await chooseSheet(`تمسح بند "${D.catName(c)}"؟`, list.length ? `عليه ${list.length} حركة.` : 'مفيش عليه حركات.', list.length ? [
        { value: 'keep', label: 'امسح البند وسيب حركاته زي ما هي', cls: 'pri' },
        { value: 'all', label: 'امسح البند ومعاه حركاته (الفلوس هترجع للحسابات)', cls: 'danger' },
      ] : [{ value: 'all', label: 'امسح', cls: 'danger' }]);
      if (!how) { onDone?.(); return; }
      if (how === 'keep') D.put({ ...D.get(c.id), deleted: true });
      else { for (const t of list) removeTxn(t); D.remove(c.id); }
      toast('اتمسح');
      onDone?.();
    });
    return onDone ? () => setTimeout(onDone, 0) : undefined;
  });
}
export { money };

// ---------- loans (سلف) ----------
// dir 'out' = I lent someone; dir 'in' = I borrowed from someone.
export function loanSheet(l = {}) {
  if (D.isLimited() && l.accountId && !D.canEditAccount(D.get(l.accountId))) { toast('للقراءة بس 👀'); return; }
  l = { date: D.today(), dir: sessionStorage.getItem('bitna_loantab') === 'in' ? 'in' : 'out', ...l };
  const accs = D.accounts().filter((a) => (!a.archived && D.canEditAccount(a)) || a.id === l.accountId);
  const paid = !!l.repaid, b = l.dir === 'in';
  openSheet(`
  <form id="ln">
    <h3 id="lnT">${l.id ? (b ? 'تعديل الاستلاف' : 'تعديل السلفة') : (b ? '🤲 استلفت من حد' : '💸 سلّفت حد')}</h3>
    ${l.id ? '' : `<div class="field">${chips('dir', [{ value: 'out', label: '💸 سلّفت حد' }, { value: 'in', label: '🤲 استلفت من حد' }], l.dir, 'seg')}</div>`}
    <div class="field"><label id="lnW">${b ? 'استلفت من مين' : 'اتسلّف مين'}</label><input name="who" value="${esc(l.who || '')}" placeholder="اسم الشخص" ${l.id ? '' : 'autofocus'}></div>
    <div class="field"><label>المبلغ</label><div class="amount sm"><input name="amount" inputmode="decimal" value="${l.amount ?? ''}"><span>${CUR}</span></div></div>
    <div class="field"><label id="lnA">${b ? 'دخلت على حساب' : 'طلعت من حساب'}</label><select name="accountId"><option value="" ${l.id && !l.accountId ? 'selected' : ''}>🕰️ من غير حساب (قديمة)</option>${accOptions(accs, l.id ? l.accountId : (l.accountId || localStorage.getItem('bitna_lastAcc')))}</select></div>
    <div class="field"><label>التاريخ</label><input type="date" name="date" value="${l.date}"></div>
    <div class="field"><label>ملاحظة</label><input name="note" value="${esc(l.note || '')}" placeholder="اختياري"></div>
    ${paid ? `<p class="muted2">✅ اتسدّدت ${esc(l.repaidDate || '')} ${b ? 'من' : 'في'} ${esc(D.get(l.repaidAccountId ?? l.accountId)?.name || 'من غير حساب')}</p>` : ''}
    <div class="row gap"><button class="btn pri grow">حفظ</button>${l.id && !paid ? `<button type="button" class="btn" id="back">${b ? '✅ رجّعتها' : '✅ رجّعها'}</button>` : ''}${l.id && paid ? '<button type="button" class="btn" id="undo">↩️ الغي السداد</button>' : ''}${l.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#ln');
    // the wording follows the chosen type, also when it is switched inside the sheet
    f.addEventListener('change', (e) => {
      if (e.target.name !== 'dir') return;
      const bb = e.target.value === 'in';
      s.querySelector('#lnT').textContent = bb ? '🤲 استلفت من حد' : '💸 سلّفت حد';
      s.querySelector('#lnW').textContent = bb ? 'استلفت من مين' : 'اتسلّف مين';
      s.querySelector('#lnA').textContent = bb ? 'دخلت على حساب' : 'طلعت من حساب';
    });
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f); const amount = num(d.amount);
      if (!d.who || !(amount > 0)) { toast('اكتب الاسم والمبلغ'); return; }
      if (d.accountId) localStorage.setItem('bitna_lastAcc', d.accountId);
      D.put({ ...l, type: 'loan', dir: l.id ? l.dir : (d.dir === 'in' ? 'in' : 'out'), who: d.who, amount, accountId: d.accountId, date: d.date || D.today(), note: d.note, personId: l.personId || D.S.me });
      closeSheet(); toast('اتحفظ ✓');
    };
    s.querySelector('#back')?.addEventListener('click', () => repaySheet(l));
    s.querySelector('#undo')?.addEventListener('click', () => { D.put({ ...l, repaid: false, repaidDate: '', repaidAccountId: '' }); closeSheet(); toast('اتلغى السداد'); });
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح ده؟ (الفلوس هترجع للحساب كأنها ما اتحركتش)', 'امسح'))) return;
      D.remove(l.id); toast('اتمسح');
    });
  });
}

function repaySheet(l) {
  const b = l.dir === 'in';
  const accs = D.accounts().filter((a) => (!a.archived && D.canEditAccount(a)) || a.id === l.accountId);
  openSheet(`
  <form id="rp">
    <h3>${b ? '✅ رجّعت لـ' : '✅ رجّعها'} ${esc(l.who)}</h3>
    <p class="muted2">${money(l.amount, { dec: 0 })} ${CUR}</p>
    <div class="field"><label>${b ? 'الفلوس طلعت من حساب' : 'الفلوس رجعت على حساب'}</label><select name="accountId">${accOptions(accs, l.accountId || accs[0]?.id)}</select></div>
    <div class="field"><label>${b ? 'تاريخ السداد' : 'تاريخ الرد'}</label><input type="date" name="date" value="${D.today()}"></div>
    <div class="row gap"><button class="btn pri grow">${b ? 'تأكيد السداد' : 'تأكيد الرد'}</button></div>
  </form>`, (s) => {
    const f = s.querySelector('#rp');
    f.onsubmit = (e) => {
      e.preventDefault(); const d = formData(f);
      D.put({ ...l, repaid: true, repaidDate: d.date || D.today(), repaidAccountId: d.accountId });
      closeSheet(); toast('اتسجّل ✓');
    };
  });
}

// ---------- jamias (جمعيات) ----------
export function jamiaSheet(j = {}) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  j = { start: D.today(), months: 10, turn: 1, ...j };
  openSheet(`
  <form id="jm">
    <h3>${j.id ? 'تعديل الجمعية' : '🤝 جمعية جديدة'}</h3>
    <div class="field"><label>اسم الجمعية</label><input name="name" value="${esc(j.name || '')}" placeholder="جمعية وسام، جمعية العيلة..." ${j.id ? '' : 'autofocus'}></div>
    <div class="field"><label>القسط الشهري</label><div class="amount sm"><input name="monthly" inputmode="decimal" value="${j.monthly ?? ''}"><span>${CUR}</span></div></div>
    <div class="field"><label>عدد الشهور</label><input name="months" type="number" min="1" max="120" value="${j.months}"></div>
    <div class="field"><label>تاريخ أول قسط</label><input type="date" name="start" value="${j.start}"></div>
    <div class="field"><label>دورك: تقبض في أنهي شهر؟ <small class="muted">(رقم الشهر، 1 = أول شهر)</small></label><input name="turn" type="number" min="1" max="120" value="${j.turn}"></div>
    <div class="field"><label>هتقبض كام؟ <small class="muted">(سيبه فاضي = القسط × الشهور)</small></label><div class="amount sm"><input name="collect" inputmode="decimal" value="${j.collect ?? ''}"><span>${CUR}</span></div></div>
    ${j.id ? '' : `<div class="field"><label>الباقي عليّا دلوقتي <small class="muted">(لو الجمعية شغالة من قبل، سيبه فاضي لو لسه هتبدأ)</small></label><div class="amount sm"><input name="left" inputmode="decimal" value="${j.left ?? ''}"><span>${CUR}</span></div></div>`}
    <label class="check"><input type="checkbox" name="collectedPre" ${j.collectedPre ? 'checked' : ''}> اتقبضت قبل كده</label>
    ${j.fromAccountId ? `<label class="check"><input type="checkbox" name="closeOld" checked> اقفل الحساب القديم (${esc(D.get(j.fromAccountId)?.name || '')}) وخلّيه في المقفولة</label>` : ''}
    <div class="row gap"><button class="btn pri grow">حفظ</button>${j.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#jm');
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f), monthly = num(d.monthly), months = Math.round(num(d.months));
      if (!d.name || !(monthly > 0) || !(months > 0)) { toast('اكتب الاسم والقسط وعدد الشهور'); return; }
      const collect = num(d.collect);
      const total = monthly * months, rest = num(d.left);
      const { left: _l, fromAccountId, ...keep } = j;
      D.put({ ...keep, type: 'jamia', name: d.name.trim(), monthly, months, start: d.start || D.today(), turn: Math.min(Math.max(1, Math.round(num(d.turn)) || 1), months), collect: collect > 0 ? collect : '', collectedPre: !!d.collectedPre, ...(j.id ? {} : { prePaid: rest >= 0 ? Math.max(0, total - rest) : 0 }), ...(fromAccountId ? { fromAccountId } : {}) });
      const old = fromAccountId && d.closeOld && D.get(fromAccountId);
      if (old) D.put({ ...old, archived: true });
      closeSheet(); toast('اتحفظت ✓');
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح الجمعية دي؟ (الدفعات اللي اتسجّلت هتفضل في الحركات)', 'امسح'))) return;
      D.remove(j.id); toast('اتمسحت');
    });
  });
}

// kind 'pay' = an instalment (money out), 'collect' = my turn (money in)
export function jamiaMove(j, kind) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const st = D.jamiaState(j), pay = kind === 'pay';
  const accs = D.accounts().filter((a) => !a.archived && D.canEditAccount(a));
  if (!accs.length) { toast('ضيف حساب الأول'); return; }
  const amount = pay ? Math.min(+j.monthly || 0, st.left) || +j.monthly : st.collectAmount;
  openSheet(`
  <form id="jv">
    <h3>${pay ? '💸 قسط ' : '💰 قبضت '}${esc(j.name)}</h3>
    <div class="field"><label>المبلغ</label><div class="amount sm"><input name="amount" inputmode="decimal" value="${amount}"><span>${CUR}</span></div></div>
    <div class="field"><label>${pay ? 'دفعته من حساب' : 'دخل على حساب'}</label><select name="accountId">${accOptions(accs, j.accountId || oblAcc(accs) || localStorage.getItem('bitna_lastAcc'))}</select></div>
    <div class="field"><label>التاريخ</label><input type="date" name="date" value="${D.today()}"></div>
    <div class="row gap"><button class="btn pri grow">تأكيد</button></div>
  </form>`, (s) => {
    const f = s.querySelector('#jv');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(f), a = num(d.amount);
      if (!(a > 0)) { toast('اكتب المبلغ'); return; }
      const acc = D.get(d.accountId);
      localStorage.setItem('bitna_lastAcc', d.accountId);
      await D.put({ type: 'txn', time: D.timeFor(d.date || D.today()), kind: pay ? 'expense' : 'income', amount: a, accountId: d.accountId, categoryId: '', personId: acc && acc.owner !== 'shared' ? acc.owner : D.S.me, date: d.date || D.today(), note: `${pay ? 'قسط' : 'قبض'} ${j.name}`, jamiaId: j.id, noBudget: true, createdAt: Date.now() });
      D.put({ ...D.get(j.id), accountId: d.accountId });
      closeSheet(); toast(pay ? 'اتسجّل القسط ✓' : 'اتسجّل القبض ✓');
    };
  });
}

// pick an existing account that was standing in for a jamia and turn it into a real one
export function jamiaFromAccount() {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const accs = D.accounts().filter((a) => !a.archived).sort((a, b) => (a.excluded ? 0 : 1) - (b.excluded ? 0 : 1));
  openSheet(`<h3>📥 انقل جمعية من حساب</h3><p class="muted small">اختار الحساب اللي كنت بتتابع بيه الجمعية، والباقي عليك هيتحسب من رصيده.</p>
  <div class="acclist">${accs.map((a) => `<button type="button" class="accopt" data-acc="${a.id}"><span>${accIcon(a)}<b>${esc(a.name)}</b><small>${a.excluded ? 'خارج الإجمالي · ' : ''}${money(D.balance(a), { dec: 0 })}</small></span></button>`).join('')}</div>`, (s) => {
    s.querySelectorAll('[data-acc]').forEach((b) => (b.onclick = () => {
      const a = D.get(b.dataset.acc), bal = D.balance(a);
      closeSheet();
      setTimeout(() => jamiaSheet({ name: a.name, left: bal < 0 ? -bal : '', fromAccountId: a.id }), 80);
    }));
  });
}

// ================= INSTALMENT COMPANIES (شركات التقسيط) =================
export function instCoSheet(co = {}) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  openSheet(`
  <form id="ic">
    <h3>${co.id ? 'تعديل الشركة' : '🏢 شركة تقسيط جديدة'}</h3>
    <div class="field"><label>الاسم</label><input name="name" value="${esc(co.name || '')}" placeholder="أمان، فاليو، سهولة، حالا..." ${co.id ? '' : 'autofocus'}></div>
    <div class="field"><label>الرصيد (الحد الائتماني)</label><div class="amount sm"><input name="limit" inputmode="decimal" value="${co.limit ?? ''}"><span>${CUR}</span></div></div>
    <div class="field"><label>اللوجو <small class="muted">(اختياري · سهولة وأمان وحالا بيتحطوا لوحدهم)</small></label><div class="row gap"><label class="btn sm grow" for="cologo">🖼️ اختار صورة</label><input type="file" id="cologo" accept="image/*" hidden><button type="button" class="btn sm" id="clogo" ${co.logo ? '' : 'hidden'}>شيل اللوجو</button><img id="logoprev" class="logoprev" ${co.logo ? `src="${co.logo}"` : 'hidden'} alt=""></div></div>
    <div class="field"><label>لون الكارت</label><div class="row gap cosw">${['#f7c948', '#14a38b', '#3b82f6', '#8b5cf6', '#f97316', '#ec4899'].map((c, i) => `<label class="sw"><input type="radio" name="color" value="${i}" ${String(co.color ?? '') === String(i) ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}<label class="sw auto"><input type="radio" name="color" value="" ${co.color === undefined || co.color === '' ? 'checked' : ''}><span>تلقائي</span></label></div></div>
    <div class="row gap"><button class="btn pri grow">حفظ</button>${co.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#ic');
    let logo = co.logo || '';
    s.querySelector('#cologo').onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const img = new Image();
      img.onload = () => {
        const h = 96, w = Math.max(24, Math.round(img.width * h / img.height)), cv = document.createElement('canvas');
        cv.width = Math.min(w, 320); cv.height = h;
        const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, h); cx.drawImage(img, 0, 0, cv.width, h);
        logo = cv.toDataURL('image/jpeg', 0.85);
        const pv = s.querySelector('#logoprev'); pv.src = logo; pv.hidden = false; s.querySelector('#clogo').hidden = false;
      };
      img.src = URL.createObjectURL(file);
    };
    s.querySelector('#clogo').onclick = () => { logo = ''; s.querySelector('#logoprev').hidden = true; s.querySelector('#clogo').hidden = true; };
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f), limit = num(d.limit);
      if (!d.name || !(limit > 0)) { toast('اكتب الاسم والرصيد'); return; }
      D.put({ ...co, type: 'instco', name: d.name.trim(), limit, color: d.color === undefined ? '' : d.color, logo });
      closeSheet(); toast('اتحفظت ✓');
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح الشركة دي؟ (العمليات والدفعات هتفضل)', 'امسح'))) return;
      D.remove(co.id); closeSheet(); toast('اتمسحت');
    });
  });
}

export function instPlanSheet(p = {}) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const cos = D.instCos();
  if (!cos.length) { toast('ضيف شركة تقسيط الأول 🏢'); setTimeout(() => instCoSheet(), 80); return; }
  p = { start: D.today(), months: 12, personId: 'both', ...p };
  const accs = D.accounts().filter((a) => !a.archived && D.canEditAccount(a));
  openSheet(`
  <form id="ip">
    <h3>${p.id ? 'تعديل العملية' : '🛒 عملية تقسيط جديدة'}</h3>
    <div class="field"><label>الشركة</label><select name="coId">${cos.map((c) => `<option value="${c.id}" ${c.id === p.coId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
    <div class="field"><label>المنتج</label><input name="item" value="${esc(p.item || '')}" placeholder="موبايل، تلاجة، سفر..." ${p.id ? '' : 'autofocus'}></div>
    <div class="field"><label>سعر المنتج</label><div class="amount sm"><input name="price" inputmode="decimal" value="${p.price ?? ''}"><span>${CUR}</span></div></div>
    <label class="check"><input type="checkbox" name="t000" ${p.t000 ? 'checked' : ''}> تريبل زيرو (من غير مقدّم ولا مصاريف ولا فايدة)</label>
    <div class="field only-fee"><label>المقدّم</label><div class="amount sm"><input name="down" inputmode="decimal" value="${p.down || ''}"><span>${CUR}</span></div></div>
    <div class="field only-fee"><label>مصاريف إدارية / فايدة <small class="muted">(إجمالي المبلغ)</small></label><div class="amount sm"><input name="fee" inputmode="decimal" value="${p.fee || ''}"><span>${CUR}</span></div></div>
    <div class="field"><label>عدد الشهور</label><input name="months" type="number" min="1" max="120" value="${p.months}"></div>
    <div class="field"><label>تاريخ أول قسط</label><input type="date" name="start" value="${p.start}"></div>
    <div class="field"><label>التصنيف</label><select id="ipMain"></select></div>
    <div class="field" id="ipSubF" hidden><label>التصنيف الفرعي</label><select id="ipSub"></select></div>
    <input type="hidden" name="categoryId" value="${p.categoryId || ''}">
    ${p.id ? '' : `<div class="field only-fee"><label>المقدّم اتدفع من</label><select name="accountId">${accOptions(accs, oblAcc(accs) || localStorage.getItem('bitna_lastAcc'))}</select></div>`}
    <div class="field"><label>📝 ملاحظة</label><input name="note" value="${esc(p.note || '')}" placeholder="—"></div>
    <div class="field"><label>على مين</label>${personChips('personId', p.personId)}</div>
    <div class="row gap"><button class="btn pri grow">حفظ</button>${p.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#ip');
    const cats = D.categories('expense'), SEP = D.CAT_SEP;
    const mains = [...new Set(cats.map((c) => D.splitCat(c.name)[0]))];
    const mainRec = (m) => cats.find((c) => c.name === m);
    const subsOf = (m) => cats.filter((c) => c.name.startsWith(m + SEP));
    const cur = cats.find((c) => c.id === p.categoryId), [curMain, curSub] = cur ? D.splitCat(cur.name) : ['', ''];
    const selMain = f.querySelector('#ipMain'), selSub = f.querySelector('#ipSub'), hid = f.querySelector('[name="categoryId"]');
    selMain.innerHTML = '<option value="">—</option>' + mains.map((m) => { const r = mainRec(m); return `<option value="${esc(m)}" ${m === curMain ? 'selected' : ''}>${esc((r?.icon || '') + ' ' + (r ? D.catName(r) : m))}</option>`; }).join('');
    const fillSub = (keep) => {
      const m = selMain.value, subs = m ? subsOf(m) : [];
      f.querySelector('#ipSubF').hidden = !subs.length;
      selSub.innerHTML = `<option value="">— (من غير فرعي)</option>` + subs.map((c) => `<option value="${c.id}" ${keep && c.id === p.categoryId ? 'selected' : ''}>${esc(c.icon || '')} ${esc(D.splitCat(D.catName(c))[1] || D.catName(c))}</option>`).join('');
      hid.value = selSub.value || mainRec(m)?.id || '';
    };
    fillSub(!!curSub);
    selMain.onchange = () => fillSub(false);
    selSub.onchange = () => { hid.value = selSub.value || mainRec(selMain.value)?.id || ''; };
    const tog = () => { const z = f.t000.checked; f.querySelectorAll('.only-fee').forEach((x) => { x.style.display = z ? 'none' : ''; }); };
    f.t000.addEventListener('change', tog); tog();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(f), price = num(d.price), months = Math.round(num(d.months));
      if (!d.item || !(price > 0) || !(months > 0)) { toast('اكتب المنتج والسعر وعدد الشهور'); return; }
      const z = !!d.t000, down = z ? 0 : Math.max(0, num(d.down)), fee = z ? 0 : Math.max(0, num(d.fee));
      if (down > price + fee) { toast('المقدّم أكبر من الإجمالي'); return; }
      const rec = { ...p, type: 'instplan', coId: d.coId, item: d.item.trim(), price, down, fee, months, start: d.start || D.today(), categoryId: d.categoryId || '', personId: d.personId, t000: z, note: (d.note || '').trim() };
      const saved = await D.put(rec);
      const id = p.id || saved?.id || rec.id;
      if (!p.id && down > 0 && d.accountId) {
        const acc = D.get(d.accountId);
        localStorage.setItem('bitna_lastAcc', d.accountId);
        const pid = id || [...D.all('instplan')].pop()?.id;
        await D.put({ type: 'txn', time: D.timeFor(rec.start), kind: 'expense', amount: down, accountId: d.accountId, categoryId: rec.categoryId, personId: acc && acc.owner !== 'shared' ? acc.owner : D.S.me, date: rec.start, note: `مقدّم ${rec.item}`, instId: pid, instDown: true, createdAt: Date.now() });
      }
      closeSheet(); toast('اتحفظت ✓');
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح العملية دي؟ (الدفعات اللي اتسجّلت هتفضل في الحركات)', 'امسح'))) return;
      D.remove(p.id); closeSheet(); toast('اتمسحت');
    });
  });
}

export function instPay(p) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const st = D.instState(p);
  const accs = D.accounts().filter((a) => !a.archived && D.canEditAccount(a));
  if (!accs.length) { toast('ضيف حساب الأول'); return; }
  const amount = Math.round(Math.min(st.monthly, st.left) * 100) / 100;
  openSheet(`
  <form id="ipay">
    <h3>💸 قسط ${esc(p.item)}</h3>
    <div class="field"><label>المبلغ</label><div class="amount sm"><input name="amount" inputmode="decimal" value="${amount}"><span>${CUR}</span></div></div>
    <div class="field"><label>دفعته من حساب</label><select name="accountId">${accOptions(accs, p.accountId || oblAcc(accs) || localStorage.getItem('bitna_lastAcc'))}</select></div>
    <div class="field"><label>التاريخ</label><input type="date" name="date" value="${D.today()}"></div>
    <div class="row gap"><button class="btn pri grow">تأكيد</button></div>
  </form>`, (s) => {
    const f = s.querySelector('#ipay');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(f), a = num(d.amount);
      if (!(a > 0)) { toast('اكتب المبلغ'); return; }
      const acc = D.get(d.accountId);
      localStorage.setItem('bitna_lastAcc', d.accountId);
      await D.put({ type: 'txn', time: D.timeFor(d.date || D.today()), kind: 'expense', amount: a, accountId: d.accountId, categoryId: p.categoryId || '', personId: acc && acc.owner !== 'shared' ? acc.owner : D.S.me, date: d.date || D.today(), note: `قسط ${p.item}`, instId: p.id, createdAt: Date.now() });
      D.put({ ...D.get(p.id), accountId: d.accountId });
      closeSheet(); toast('اتسجّل القسط ✓');
    };
  });
}

// the amount of one bill for one due date (any time it becomes known; empty = not known yet)
export function billSheet(o, date, name) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const key = date.slice(0, 7), cur = o.billAmts?.[key]?.[name];
  openSheet(`
  <form id="bl">
    <h3>🧾 ${name === '_' ? esc(o.name) : esc(name) + ' · ' + esc(o.name)}</h3>
    <p class="muted2">شهر ${esc(key)}</p>
    <div class="field"><label>مبلغ الفاتورة</label><div class="amount sm"><input name="amount" inputmode="decimal" value="${cur ?? ''}" autofocus><span>${CUR}</span></div></div>
    <p class="muted small">سيبه فاضي لو لسه ماعرفتش المبلغ.</p>
    <div class="row gap"><button class="btn pri grow">حفظ</button></div>
  </form>`, (s) => {
    const f = s.querySelector('#bl');
    f.onsubmit = (e) => {
      e.preventDefault();
      const raw = String(formData(f).amount || '').trim(), n = num(raw);
      const cu = D.get(o.id) || o, all = { ...(cu.billAmts || {}) }, m = { ...(all[key] || {}) };
      if (raw === '') delete m[name]; else m[name] = n;
      all[key] = m;
      D.put({ ...cu, billAmts: all });
      closeSheet(); toast('اتحفظ ✓');
    };
  });
}

// "I paid everything before this date outside the app": obligations are only tracked from here on
export function oblFromSheet() {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const cur = D.settings().oblFrom || '';
  openSheet(`
  <form id="of">
    <h3>📌 الالتزامات بتبدأ من</h3>
    <p class="muted small">اللي ميعاده قبل التاريخ ده اعتبره اتدفع قبل البرنامج، فمش هيظهر ولا هيتخصم.</p>
    <div class="field"><input type="date" name="from" value="${cur}"></div>
    <div class="row gap"><button class="btn pri grow">حفظ</button>${cur ? '<button type="button" class="btn danger" id="clr">شيل التاريخ</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#of');
    const save = (v) => { D.put({ ...D.settings(), type: 'settings', id: 'settings', oblFrom: v }); closeSheet(); toast('اتحفظ ✓'); };
    f.onsubmit = (e) => { e.preventDefault(); save(formData(f).from || ''); };
    s.querySelector('#clr')?.addEventListener('click', () => save(''));
  });
}

// ================= OUTINGS / TRIPS (bill split) =================
export function tripSheet(t = {}) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const others = (t.members || []).filter((m) => m.id !== 'me').map((m) => m.name).join('\n');
  openSheet(`
  <form id="tr">
    <h3>${t.id ? '✏️ تعديل الخروجة' : '🏖️ خروجة أو رحلة جديدة'}</h3>
    <div class="field"><label>الاسم</label><input name="name" value="${esc(t.name || '')}" placeholder="رحلة الساحل، عشا الشلة..." ${t.id ? '' : 'autofocus'}></div>
    <div class="field"><label>👥 مين معاك؟ <small class="muted">(اسم في كل سطر، وأنت موجود تلقائي)</small></label><textarea name="members" rows="4" placeholder="محمد&#10;سارة">${esc(others)}</textarea></div>
    <div class="row gap"><button class="btn pri grow">حفظ ✅</button>${t.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#tr');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(f);
      if (!d.name) { toast('اكتب اسم الخروجة'); return; }
      const names = [...new Set(String(d.members || '').split(/\n|،|,/).map((x) => x.trim()).filter(Boolean))];
      const old = (t.members || []).filter((m) => m.id !== 'me');
      let n = Date.now();
      const members = [{ id: 'me', name: 'أنت' }, ...names.map((nm) => old.find((m) => m.name === nm) || { id: 'm' + (n++).toString(36), name: nm })];
      const saved = await D.put({ ...t, type: 'trip', name: d.name, members, date: t.date || D.today(), settled: t.settled || {} });
      closeSheet(); toast('اتحفظت ✓');
      if (!t.id && saved?.id) { sessionStorage.setItem('bitna_tripid', saved.id); location.hash = 'trip'; }
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح الخروجة دي بكل مصاريفها؟', 'امسح'))) return;
      D.tripExps(t.id).forEach((x) => D.remove(x.id)); D.remove(t.id); closeSheet(); location.hash = 'trips'; toast('اتمسحت');
    });
  });
}

export function tripExpSheet(trip, e = {}) {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const ms = trip.members || [];
  e = { paidBy: 'me', shares: ms.map((m) => m.id), date: D.today(), ...e };
  openSheet(`
  <form id="te">
    <h3>${e.id ? '✏️ تعديل المصروف' : '🧾 مصروف جديد في الخروجة'}</h3>
    <div class="field"><label>📝 إيه ده؟</label><input name="name" value="${esc(e.name || '')}" placeholder="عشا، بنزين، فندق..." ${e.id ? '' : 'autofocus'}></div>
    <div class="field"><label>💰 المبلغ</label><div class="amount sm"><input name="amount" inputmode="decimal" value="${e.amount ?? ''}"><span>${CUR}</span></div></div>
    <div class="field"><label>💳 مين اللي دفع؟</label><div class="chips seg">${ms.map((m) => `<label class="chip"><input type="radio" name="paidBy" value="${esc(m.id)}" ${m.id === e.paidBy ? 'checked' : ''}><span>${m.id === 'me' ? '🙋' : '👤'} ${esc(m.name)}</span></label>`).join('')}</div></div>
    <div class="field"><label>👥 مين اشترك في البند ده؟</label><div class="chips">${ms.map((m) => `<label class="chip"><input type="checkbox" name="sh" value="${esc(m.id)}" ${e.shares.includes(m.id) ? 'checked' : ''}><span>${m.id === 'me' ? '🙋' : '👤'} ${esc(m.name)}</span></label>`).join('')}</div></div>
    <p class="muted small" id="tehint"></p>
    <div class="field"><label>التاريخ</label><input type="date" name="date" value="${e.date}"></div>
    <div class="row gap"><button class="btn pri grow">حفظ ✅</button>${e.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#te');
    const hint = () => {
      const n = f.querySelectorAll('[name=sh]:checked').length, a = num(f.amount.value);
      s.querySelector('#tehint').textContent = n && a > 0 ? `⚖️ بالتساوي: ${money(a / n, { dec: 0 })} لكل واحد من ${n}` : '';
    };
    f.addEventListener('input', hint); f.addEventListener('change', hint); hint();
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const d = formData(f), amount = num(d.amount);
      const shares = [...f.querySelectorAll('[name=sh]:checked')].map((x) => x.value);
      if (!d.name || !(amount > 0)) { toast('اكتب الاسم والمبلغ'); return; }
      if (!shares.length) { toast('اختار حد واحد على الأقل يشترك'); return; }
      D.put({ ...e, type: 'tripexp', tripId: trip.id, name: d.name, amount, paidBy: d.paidBy || 'me', shares, date: d.date || D.today() });
      closeSheet(); toast('اتحفظ ✓');
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح المصروف ده؟', 'امسح'))) return;
      D.remove(e.id); closeSheet(); toast('اتمسح');
    });
  });
}
