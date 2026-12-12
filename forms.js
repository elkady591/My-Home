import * as D from './store.js';
import { esc, money, CUR, toast, openSheet, closeSheet, confirmSheet, chooseSheet, formData, chips } from './ui.js';

export function num(v) {
  const s = String(v ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.').replace(/[,،\s]/g, '');
  const n = parseFloat(s);
  return isFinite(n) ? n : NaN;
}

const personChips = (name, sel, withBoth = true, bothLabel = 'الاتنين', bothVal = 'both') =>
  chips(name, D.people().map((p) => ({ value: p.id, label: esc(p.name), cls: 'pc-' + p.id })).concat(withBoth ? [{ value: bothVal, label: bothLabel }] : []), sel);

const accOptions = (accs, sel) => accs.map((a) => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${D.KINDS[a.kind]?.icon || ''} ${esc(a.name)} · ${esc(D.personName(a.owner))}</option>`).join('');

// ---------------- transaction ----------------
export function txnSheet(t = {}, preset = {}) {
  t = { kind: 'expense', date: D.today(), personId: D.S.me, accountId: localStorage.getItem('bitna_lastAcc'), ...preset, ...t };
  const accs = D.accounts().filter((a) => !a.archived || a.id === t.accountId || a.id === t.toAccountId);
  // an old movement keeps its account even after that account was deleted
  for (const id of [t.id && t.accountId, t.id && t.toAccountId]) { const a = id && D.get(id); if (a?.deleted) accs.push(a); }
  if (!accs.length) { toast('ضيف حساب الأول (كاش أو بنك)'); location.hash = '#accounts'; return; }
  if (!accs.find((a) => a.id === t.accountId)) t.accountId = (accs.find((a) => a.owner === D.S.me) || accs[0]).id;
  if (t.kind === 'transfer' && !t.toAccountId) t.toAccountId = (accs.find((a) => a.id !== t.accountId) || {}).id;
  const catOpts = (kind) => D.categories(kind).map((c) => ({ value: c.id, label: `${c.icon || ''} ${esc(c.name)}`, cls: 'k-' + kind }));
  const KL = { expense: 'مصروف', income: 'دخل', transfer: 'تحويل' };

  openSheet(`
  <form id="tx" data-kind="${t.kind}" autocomplete="off">
    <div class="seg">${Object.keys(KL).map((k) => `<label><input type="radio" name="kind" value="${k}" ${t.kind === k ? 'checked' : ''}><span>${KL[k]}</span></label>`).join('')}</div>
    <div class="amount"><input name="amount" inputmode="decimal" placeholder="0" value="${t.amount ?? ''}" autofocus><span>${CUR}</span></div>
    <div class="field only-cat"><label>التصنيف</label>${chips('categoryId', [...catOpts('expense'), ...catOpts('income')], t.categoryId, 'wrap')}</div>
    <div class="field"><label class="lbl-from">${t.kind === 'income' ? 'دخل في حساب' : 'من حساب'}</label><select name="accountId">${accOptions(accs, t.accountId)}</select></div>
    <div class="field only-transfer"><label>لحساب</label><select name="toAccountId">${accOptions(accs, t.toAccountId)}</select></div>
    <div class="field"><label>مين</label>${personChips('personId', t.personId)}</div>
    <div class="grid2">
      <div class="field"><label>التاريخ</label><input type="date" name="date" value="${t.date}"></div>
      <div class="field"><label>المكان</label><input name="place" list="dl-places" value="${esc(t.place || '')}" placeholder="مثلاً: كارفور"></div>
    </div>
    <div class="field"><label>ملاحظة</label><input name="note" value="${esc(t.note || '')}"></div>
    <datalist id="dl-places">${D.knownPlaces().map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
    <div class="row gap"><button class="btn pri grow">${t.id ? 'حفظ التعديل' : 'سجّل'}</button>${t.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#tx');
    f.addEventListener('change', (e) => {
      if (e.target.name !== 'kind') return;
      const k = e.target.value;
      f.dataset.kind = k;
      f.querySelectorAll('input[name=categoryId]').forEach((r) => { if (!r.closest('.k-' + k)) r.checked = false; });
      f.querySelector('.lbl-from').textContent = k === 'income' ? 'دخل في حساب' : 'من حساب';
    });
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f);
      const amount = num(d.amount);
      if (!(amount > 0)) { toast('اكتب المبلغ'); return; }
      if (d.kind === 'transfer' && d.accountId === d.toAccountId) { toast('اختار حسابين مختلفين'); return; }
      const o = {
        type: 'txn', id: t.id, kind: d.kind, amount, accountId: d.accountId, personId: d.personId || D.S.me,
        date: d.date || D.today(), place: d.place, note: d.note,
      };
      if (d.kind === 'transfer') o.toAccountId = d.toAccountId; else o.categoryId = d.categoryId || '';
      for (const k of ['obligationId', 'importId', 'createdAt']) if (t[k]) o[k] = t[k];
      if (!o.createdAt) o.createdAt = Date.now();
      D.put(o);
      localStorage.setItem('bitna_lastAcc', d.accountId);
      closeSheet();
      toast(t.id ? 'اتعدّل ✓' : 'اتسجل ✓');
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
  const isNew = !a.id;
  a = { kind: 'cash', owner: D.S.me, ...a };
  const cur = isNew ? 0 : D.balance(a);
  const shown = Math.abs(cur);
  openSheet(`
  <form id="acc" data-k="${a.kind}">
    <h3>${isNew ? 'حساب جديد' : 'تعديل الحساب'}</h3>
    <div class="field"><label>النوع</label><select name="kind">${Object.entries(D.KINDS).map(([k, v]) => `<option value="${k}" ${k === a.kind ? 'selected' : ''}>${v.icon} ${v.label}</option>`).join('')}</select></div>
    <div class="field"><label>الاسم</label><input name="name" value="${esc(a.name || '')}" placeholder="مثلاً: CIB أو كاش البيت" ${isNew ? 'autofocus' : ''}></div>
    <div class="field"><label class="bal-l">${balLabel(a.kind, isNew)}</label><div class="amount sm"><input name="bal" inputmode="decimal" value="${isNew ? '' : Math.round(shown * 100) / 100}" placeholder="0"><span>${CUR}</span></div></div>
    <label class="check"><input type="checkbox" name="minus" ${cur < 0 || (isNew && a.kind === 'credit') ? 'checked' : ''}> الرصيد بالسالب (فلوس علينا)</label>
    <div class="grid2">
      <div class="field"><label>يوم الفاتورة</label><input name="billDay" type="number" inputmode="numeric" min="1" max="31" value="${a.billDay ?? ''}"></div>
      <div class="field"><label>يوم السداد</label><input name="dueDay" type="number" inputmode="numeric" min="1" max="31" value="${a.dueDay ?? ''}"></div>
    </div>
    <div class="field only-credit"><label>الحد الائتماني</label><input name="limit" inputmode="decimal" value="${a.limit ?? ''}"></div>
    <div class="field"><label>ملاحظات</label><textarea name="notes" rows="3">${esc(a.notes || '')}</textarea></div>
    <div class="field"><label>بتاع مين</label>${personChips('owner', a.owner, true, 'مشترك', 'shared')}</div>
    <label class="check"><input type="checkbox" name="included" ${a.excluded ? '' : 'checked'}> يتحسب في الإجمالي</label>
    <label class="check"><input type="checkbox" name="inSpend" ${a.inSpend ?? ['cash', 'bank', 'wallet'].includes(a.kind) ? 'checked' : ''}> يتحسب في "تقدروا تصرفوا كام النهارده"</label>
    ${isNew ? '' : `<label class="check"><input type="checkbox" name="archived" ${a.archived ? 'checked' : ''}> مقفول (يستخبى من القوايم)</label>`}
    <div class="row gap"><button class="btn pri grow">حفظ</button><button type="button" class="btn" id="cancel">إلغاء</button>${isNew ? '' : '<button type="button" class="btn danger" id="del">مسح</button>'}</div>
  </form>`, (s) => {
    const f = s.querySelector('#acc');
    f.addEventListener('change', (e) => {
      if (e.target.name !== 'kind') return;
      f.dataset.k = e.target.value;
      f.querySelector('.bal-l').textContent = balLabel(e.target.value, isNew);
      f.querySelector('[name=inSpend]').checked = ['cash', 'bank', 'wallet'].includes(e.target.value);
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
        type: 'account', id: a.id, name: d.name, kind: d.kind, owner: d.owner, opening,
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
  if (o?.paid) { const p = { ...o.paid }; for (const k in p) if (p[k] === t.id) delete p[k]; D.put({ ...o, paid: p }); }
}
// ---------------- task ----------------
export function taskSheet(t = {}, preset = {}) {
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
  const t = D.get(id);
  if (!t) return;
  D.put({ ...t, done: !t.done, doneAt: t.done ? null : Date.now(), doneBy: D.S.me });
}

// ---------------- obligation ----------------
const WD = ['الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
export function obligationSheet(o = {}) {
  o = { freq: 'monthly', day: 1, personId: 'both', ...o };
  const accs = D.accounts().filter((a) => !a.archived || a.id === o.accountId);
  openSheet(`
  <form id="ob" data-f="${o.freq}">
    <h3>${o.id ? 'تعديل الالتزام' : 'التزام جديد'}</h3>
    <div class="field"><label>الاسم</label><input name="name" value="${esc(o.name || '')}" placeholder="إيجار، قسط العربية، جمعية..." ${o.id ? '' : 'autofocus'}></div>
    <div class="field"><label>المبلغ</label><div class="amount sm"><input name="amount" inputmode="decimal" value="${o.amount ?? ''}"><span>${CUR}</span></div></div>
    <div class="field"><label>كل قد إيه</label>${chips('freq', [{ value: 'monthly', label: 'كل شهر' }, { value: 'weekly', label: 'كل أسبوع' }], o.freq)}</div>
    <div class="field only-monthly"><label>يوم كام في الشهر</label><input name="mday" type="number" min="1" max="31" value="${o.freq === 'monthly' ? o.day : 1}"></div>
    <div class="field only-weekly"><label>أنهي يوم</label><select name="wday">${WD.map((w, i) => `<option value="${i}" ${o.freq === 'weekly' && +o.day === i ? 'selected' : ''}>${w}</option>`).join('')}</select></div>
    <div class="field"><label>بيتدفع من</label><select name="accountId">${accOptions(accs, o.accountId)}</select></div>
    <div class="field"><label>التصنيف</label><select name="categoryId"><option value="">—</option>${D.categories('expense').map((c) => `<option value="${c.id}" ${c.id === o.categoryId ? 'selected' : ''}>${c.icon || ''} ${esc(c.name)}</option>`).join('')}</select></div>
    <div class="field"><label>على مين</label>${personChips('personId', o.personId)}</div>
    <label class="check"><input type="checkbox" name="paused" ${o.paused ? 'checked' : ''}> متوقف مؤقتاً</label>
    <div class="row gap"><button class="btn pri grow">حفظ</button>${o.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#ob');
    f.addEventListener('change', (e) => { if (e.target.name === 'freq') f.dataset.f = e.target.value; });
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f);
      const amount = num(d.amount);
      if (!d.name || !(amount > 0)) { toast('اكتب الاسم والمبلغ'); return; }
      D.put({ type: 'obligation', id: o.id, name: d.name, amount, freq: d.freq, day: d.freq === 'weekly' ? +d.wday : Math.min(31, Math.max(1, +d.mday || 1)), accountId: d.accountId, categoryId: d.categoryId, personId: d.personId, paused: !!d.paused, paid: o.paid || {} });
      closeSheet(); toast('اتحفظ ✓');
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await confirmSheet('تمسح الالتزام ده؟ (المدفوعات القديمة هتفضل في الحركات)', 'امسح'))) return;
      D.remove(o.id); toast('اتمسح');
    });
  });
}

export function payObligation(id, date) {
  const o = D.get(id);
  if (!o) return;
  const accs = D.accounts().filter((a) => !a.archived || a.id === o.accountId);
  if (!accs.length) { toast('ضيف حساب الأول'); location.hash = '#accounts'; return; }
  const def = D.get(o.accountId) ? o.accountId : (accs.find((a) => a.owner === D.S.me) || accs[0]).id;
  openSheet(`
  <form id="pay">
    <h3>دفع ${esc(o.name)}</h3>
    <p class="muted">المستحق يوم ${new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }).format(D.parseISO(date))}</p>
    <div class="amount"><input name="amount" inputmode="decimal" value="${o.amount}"><span>${CUR}</span></div>
    <div class="field"><label>هتدفع من أنهي حساب؟</label>
      <div class="acclist">${accs.map((a) => `<label class="accopt"><input type="radio" name="accountId" value="${a.id}" ${a.id === def ? 'checked' : ''}><span><i>${D.KINDS[a.kind]?.icon || ''}</i><b>${esc(a.name)}</b><small>${esc(D.personName(a.owner))} · ${a.kind === 'credit' ? 'مستحق ' + money(-D.balance(a), { dec: 0 }) : money(D.balance(a), { dec: 0 })}</small></span></label>`).join('')}</div>
    </div>
    <div class="field"><label>تاريخ الدفع</label><input type="date" name="date" value="${D.today()}"></div>
    <label class="check"><input type="checkbox" name="remember" checked> افتكر الحساب ده للمرة الجاية</label>
    <button class="btn pri full big">ادفع</button>
  </form>`, (s) => {
    const f = s.querySelector('#pay');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(f);
      const amount = num(d.amount);
      if (!(amount > 0)) { toast('اكتب المبلغ'); return; }
      if (!d.accountId) { toast('اختار الحساب'); return; }
      const acc = D.get(d.accountId);
      const t = await D.put({ type: 'txn', kind: 'expense', amount, accountId: d.accountId, categoryId: o.categoryId || '', personId: acc && acc.owner !== 'shared' ? acc.owner : (o.personId || D.S.me), date: d.date || D.today(), note: o.name, obligationId: o.id, createdAt: Date.now() });
      const cur = D.get(o.id) || o;
      D.put({ ...cur, accountId: d.remember ? d.accountId : cur.accountId, paid: { ...(cur.paid || {}), [date]: t.id } });
      closeSheet();
      toast(`اتدفع ${o.name} من ${acc?.name || ''} ✓`);
    };
  });
}
export function unpayObligation(id, date) {
  const o = D.get(id);
  if (!o?.paid?.[date]) return;
  const p = { ...o.paid };
  const tid = p[date];
  delete p[date];
  if (D.get(tid)) D.remove(tid);
  D.put({ ...o, paid: p });
}

// ---------------- category ----------------
export function categorySheet(c = {}) {
  c = { kind: 'expense', icon: '📦', ...c };
  openSheet(`
  <form id="ct">
    <h3>${c.id ? 'تعديل البند' : 'بند جديد'}</h3>
    <div class="grid2" style="grid-template-columns:80px 1fr">
      <div class="field"><label>رمز</label><input name="icon" value="${esc(c.icon)}" maxlength="4" style="text-align:center;font-size:22px"></div>
      <div class="field"><label>الاسم</label><input name="name" value="${esc(c.name || '')}" ${c.id ? '' : 'autofocus'}></div>
    </div>
    <div class="field"><label>النوع</label>${chips('kind', [{ value: 'expense', label: 'مصروف' }, { value: 'income', label: 'دخل' }], c.kind)}</div>
    <div class="field"><label>الميزانية في الشهر (اختياري)</label><div class="amount sm"><input name="budget" inputmode="decimal" value="${c.budget ?? ''}"><span>${CUR}</span></div></div>
    <div class="row gap"><button class="btn pri grow">حفظ</button>${c.id ? '<button type="button" class="btn danger" id="del">مسح</button>' : ''}</div>
  </form>`, (s) => {
    const f = s.querySelector('#ct');
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = formData(f);
      if (!d.name) { toast('اكتب الاسم'); return; }
      const b = num(d.budget);
      D.put({ type: 'category', id: c.id, name: d.name, icon: d.icon, kind: d.kind, budget: b > 0 ? b : null, order: c.order ?? Date.now() });
      closeSheet(); toast('اتحفظ ✓');
    };
    s.querySelector('#del')?.addEventListener('click', async () => {
      const list = D.txns().filter((t) => t.categoryId === c.id);
      const how = await chooseSheet(`تمسح بند "${c.name}"؟`, list.length ? `عليه ${list.length} حركة.` : 'مفيش عليه حركات.', list.length ? [
        { value: 'keep', label: 'امسح البند وسيب حركاته زي ما هي', cls: 'pri' },
        { value: 'all', label: 'امسح البند ومعاه حركاته (الفلوس هترجع للحسابات)', cls: 'danger' },
      ] : [{ value: 'all', label: 'امسح', cls: 'danger' }]);
      if (!how) return;
      if (how === 'keep') D.put({ ...D.get(c.id), deleted: true });
      else { for (const t of list) removeTxn(t); D.remove(c.id); }
      toast('اتمسح');
    });
  });
}
export { money };
