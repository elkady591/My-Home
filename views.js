import * as D from './store.js';
import { esc, money, CUR, fmtDay, fmtFull, fmtWeekday, toast, chips, download, csv, openSheet, closeSheet, chooseSheet, ico, accIcon, groupAll } from './ui.js';
import * as F from './forms.js';
import { VERSION } from './version.js';
import { locale, word } from './i18n.js';
import { glyph, glyphFor, tone, mark, badge, homeBlock, reportBlock, theme, iconPack, setIconPack, builtinSvg, packSvg } from './theme.js';

const catOf = (id) => D.get(id);
const catLabel = (id) => { const c = catOf(id); return c ? `${glyph(c)} ${esc(D.catName(c))}` : `${mark('📦', 'box')} من غير تصنيف`; };
const accName = (id) => esc(D.get(id)?.name || '—');
const pTag = (id) => (D.solo() ? '' : `<span class="ptag pc-${esc(id)}">${esc(D.personName(id))}</span>`);
const amt = (n, cls = '') => `<b class="num ${cls}">${money(n)}</b>`;

function top(title, { back = false, actions = '' } = {}) {
  return `<header class="top">${back ? `<a class="ib" href="${back === true ? '#more' : back}" aria-label="رجوع">${ico('back')}</a>` : ''}<h1>${title}</h1><div class="acts">${actions}</div></header>`;
}

function txnRow(t, short = false, withDate = false) {
  let icon, hue = '', title, sub, cls;
  if (t.kind === 'transfer') {
    icon = mark('🔁', 'swap'); title = `تحويل: ${accName(t.accountId)} ← ${accName(t.toAccountId)}`; cls = 'tr';
  } else {
    const c = catOf(t.categoryId);
    icon = c?.icon ? glyphFor(c, t.note) : mark(t.kind === 'income' ? '➕' : '📦', t.kind === 'income' ? 'plus' : 'box');
    hue = c ? tone(c) : '';
    const cn = short && c ? (D.splitCat(D.catName(c))[1] || D.catName(c)) : D.catName(c);
    title = esc(t.note || cn || (t.kind === 'income' ? 'دخل' : 'مصروف'));
    cls = t.kind === 'income' ? 'in' : 'out';
  }
  sub = [t.kind !== 'transfer' && t.note && catOf(t.categoryId) ? esc(short ? (D.splitCat(D.catName(catOf(t.categoryId)))[1] || D.catName(catOf(t.categoryId))) : D.catName(catOf(t.categoryId))) : '', t.kind !== 'transfer' ? accName(t.accountId) : '', t.place ? '📍' + esc(t.place) : ''].filter(Boolean).join(' · ');
  return `<button class="item" data-txn="${t.id}"><span class="ic ${hue}">${icon}</span><span class="grow"><span class="t">${title}</span><span class="s">${sub} ${pTag(t.personId)}</span></span>${withDate ? `<span class="amtcol"><span class="num ${cls}">${t.kind === 'income' ? '+' : t.kind === 'expense' ? '−' : ''}${money(t.amount)}</span><small class="dt">${esc(fmtDay(t.date))}${t.date.slice(0, 4) !== D.today().slice(0, 4) ? ' ' + t.date.slice(0, 4) : ''}</small></span>` : `<span class="num ${cls}">${t.kind === 'income' ? '+' : t.kind === 'expense' ? '−' : ''}${money(t.amount)}</span>`}</button>`;
}

function taskRow(t) {
  const overdue = !t.done && t.due && t.due < D.today();
  const meta = [pTag(t.assignee), t.place ? `<span>📍${esc(t.place)}</span>` : '', t.list ? `<span class="tag">${esc(t.list)}</span>` : '', t.due ? `<span class="${overdue ? 'bad' : ''}">📅 ${fmtDay(t.due)}</span>` : '', t.cost ? `<span>${money(t.cost)} ${CUR}</span>` : ''].join('');
  return `<div class="item task ${t.done ? 'done' : ''}"><button class="cb" data-toggle="${t.id}" aria-label="تم">${t.done ? '✓' : ''}</button><button class="grow tbody" data-task="${t.id}"><span class="t">${esc(t.title)}</span><span class="s meta">${meta}</span></button></div>`;
}

function bars(rows, total, budgets = {}, budgetUsed) {
  if (!rows.length) return '<p class="empty">مفيش مصاريف في الفترة دي</p>';
  return rows.map(([id, v]) => {
    const b = budgets[id];
    const used = budgetUsed ? budgetUsed.get(id) || 0 : v;
    const pct = b ? Math.min(100, (used / b) * 100) : total ? (v / total) * 100 : 0;
    const over = b && used > b;
    return `<div class="bar"><div class="bl"><span>${catLabel(id)}</span><span class="num">${money(v, { dec: 0 })}${b ? ` <small class="muted">/ ${money(b, { dec: 0 })}</small>` : ''}</span></div><div class="track"><i class="${over ? 'over' : b ? 'bud' : ''}" style="width:${pct}%"></i></div></div>`;
  }).join('');
}

function budgetBox(mb) {
  if (!mb) return '';
  return `<div class="bar"><div class="bl"><span>ميزانية الشهر</span><span class="num">${money(mb.used, { dec: 0 })} <small class="muted">/ ${money(mb.limit, { dec: 0 })}</small></span></div><div class="track"><i class="${mb.level === 2 ? 'over' : mb.level === 1 ? 'near' : 'bud'}" style="width:${Math.min(100, mb.pct)}%"></i></div><div class="small muted">${mb.left >= 0 ? `باقي ${money(mb.left, { dec: 0 })} ${CUR}` : `عدّيتوها بـ ${money(-mb.left, { dec: 0 })} ${CUR}`}</div></div>`;
}

// a tap does one thing, holding the finger for half a second does another
function onPress(el, tap, hold) {
  let timer, held = false, x = 0, y = 0;
  const stop = () => clearTimeout(timer);
  el.onpointerdown = (e) => {
    held = false; x = e.clientX; y = e.clientY;
    stop();
    if (e.button) return;
    timer = setTimeout(() => { held = true; navigator.vibrate?.(30); hold(); }, 500);
  };
  el.onpointermove = (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); };
  el.onpointerup = el.onpointercancel = el.onpointerleave = stop;
  el.oncontextmenu = (e) => e.preventDefault();
  el.onclick = () => { if (held) { held = false; return; } tap(); };
}


// ---- how one item (a category, place, person, account...) moved over the last 12 months ----
const mainOfTxn = (t) => { const c = catOf(t.categoryId); return c ? D.splitCat(D.catName(c))[0] : ''; };
const nameOfTxn = (t) => (t.note || t.place || D.catName(catOf(t.categoryId)) || '').trim().toLowerCase();
function trendMatcher(spec) {
  const i = spec.indexOf(':'), kind = spec.slice(0, i), key = spec.slice(i + 1);
  if (kind === 'main') return (t) => mainOfTxn(t) === key;
  if (kind === 'cat') return (t) => (t.categoryId || '') === key;
  if (kind === 'place') return (t) => (t.place || '') === key;
  if (kind === 'person') return (t) => (t.personId || '') === key;
  if (kind === 'account') return (t) => (t.accountId || '') === key;
  if (kind === 'name') return (t) => nameOfTxn(t) === key;
  return null;
}
function trendChart(spec) {
  const match = spec && trendMatcher(spec);
  if (!match) return '';
  const now = new Date();
  const rows = [];
  for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); rows.push({ key: D.iso(d).slice(0, 7), label: d.toLocaleDateString('ar-EG', { month: 'short' }), v: 0, now: i === 0 }); }
  const by = new Map(rows.map((r) => [r.key, r]));
  for (const t of D.txns()) { if (t.kind !== 'expense' || t.deleted || !match(t)) continue; const r = by.get(t.date.slice(0, 7)); if (r) r.v += +t.amount || 0; }
  const done = rows.filter((r) => !r.now && r.v > 0);
  const avg = done.length ? D.sum(done.map((r) => r.v)) / done.length : 0;
  const max = Math.max(1, ...rows.map((r) => r.v));
  const top = rows.reduce((a, r) => (r.v > a.v ? r : a), rows[0]);
  if (!rows.some((r) => r.v)) return '';
  return `<div class="trend"><div class="ch"><b>تطوّره عبر الشهور</b><small class="muted">متوسط الشهر <span class="num">${money(avg, { dec: 0 })}</span></small></div>
    <div class="mbars tr12">${rows.map((r) => `<div class="mcol"><div class="mpair"><i class="${r.now ? 'soft' : 'exp'}" style="height:${Math.max(r.v ? 3 : 1, (r.v / max) * 100)}%"></i></div><b class="num xs">${r.v ? short(r.v) : ''}</b><span class="muted xs">${r.label}</span></div>`).join('')}</div>
    <p class="muted small center">أعلى شهر: <b>${top.label}</b> · <span class="num">${money(top.v, { dec: 0 })}</span> ${CUR}${rows[11].v ? ' · الشهر الحالي لسه ماخلصش' : ''}</p></div>`;
}

// a tapped category block: ask for the full list or the totals per sub-category
function bindTiles(root) {
  root.querySelectorAll('[data-ids]').forEach((b) => (b.onclick = async (e) => {
    e.preventDefault();
    const list = b.dataset.ids.split(',').map((id) => D.get(id)).filter((t) => t && !t.deleted).sort((x, y) => y.date.localeCompare(x.date) || (y.createdAt || 0) - (x.createdAt || 0));
    const label = b.dataset.label;
    const how = await chooseSheet(label, 'عايز تشوف المصاريف إزاي؟', [{ label: '🧾 بالتفصيل (كل حركة)', value: 'detail', cls: 'pri' }, { label: '📊 مجمّعة (حسب البند الفرعي)', value: 'group' }]);
    const trend = b.dataset.trend || '';
    if (how === 'detail') showSpendDetail(label, list, true, null, trend);
    else if (how === 'group') showSpendGroups(label, list, trend);
  }));
}
const spendTotal = (list) => `<div class="total">الإجمالي <b class="num">${money(D.sum(list.map((t) => t.amount)), { dec: 0 })} ${CUR}</b> · ${list.length} حركة</div>`;
function showSpendDetail(label, list, short, back, trend = '') {
  openSheet(`<div class="ch"><h3>${esc(label)}</h3>${back ? '<button class="btn sm" id="bk">رجوع</button>' : ''}</div>${spendTotal(list)}${trendChart(trend)}
    <div class="list">${list.map((t) => txnRow(t, short)).join('') || '<p class="empty">—</p>'}</div>`, (s) => {
    s.querySelectorAll('[data-txn]').forEach((x) => (x.onclick = () => F.txnSheet(D.get(x.dataset.txn))));
    if (back) s.querySelector('#bk').onclick = back;
  });
}
function showSpendGroups(label, list, trend = '') {
  const m = new Map();
  for (const t of list) { const k = t.categoryId || ''; (m.get(k) || m.set(k, []).get(k)).push(t); }
  const total = D.sum(list.map((t) => t.amount));
  const groups = [...m.entries()].map(([k, l]) => ({ k, l, v: D.sum(l.map((t) => t.amount)), c: catOf(k) })).sort((a, b) => b.v - a.v);
  const nameOf = (g) => (g.c ? D.splitCat(D.catName(g.c))[1] || D.catName(g.c) : 'من غير تصنيف');
  openSheet(`<div class="ch"><h3>${esc(label)}</h3></div>${spendTotal(list)}${trendChart(trend)}
    <div class="list">${groups.map((g, i) => `<button class="item" data-g="${i}"><span class="ic ${g.c ? tone(g.c) : ''}">${g.c ? glyph(g.c) : mark('📦', 'box')}</span><span class="grow"><span class="t">${esc(nameOf(g))}</span><span class="s">${g.l.length} حركة · ${total ? Math.round((g.v / total) * 100) : 0}%</span></span><span class="num out">−${money(g.v, { dec: 0 })}</span></button>`).join('')}</div>`, (s) => {
    s.querySelectorAll('[data-g]').forEach((x) => (x.onclick = () => { const g = groups[+x.dataset.g]; showSpendDetail(nameOf(g), g.l, true, () => showSpendGroups(label, list, trend), g.k ? 'cat:' + g.k : ''); }));
  });
}

function bindLists(root) {
  root.querySelectorAll('[data-loan]').forEach((x) => (x.onclick = () => F.loanSheet(D.get(x.dataset.loan))));
  bindTiles(root);
  root.querySelectorAll('[data-txn]').forEach((b) => (b.onclick = () => F.txnSheet(D.get(b.dataset.txn))));
  root.querySelectorAll('[data-task]').forEach((b) => (b.onclick = () => F.taskSheet(D.get(b.dataset.task))));
  root.querySelectorAll('[data-toggle]').forEach((b) => (b.onclick = () => F.toggleTask(b.dataset.toggle)));
  root.querySelectorAll('[data-pay]').forEach((b) => (b.onclick = () => { const [id, d] = b.dataset.pay.split('|'); F.payObligation(id, d); }));
}

// ================= HOME =================
export function home(root) {
  const me = D.people().find((p) => p.id === D.S.me);
  const h = new Date().getHours();
  const hi = h < 12 ? 'صباح الخير' : 'مساء الخير';
  const who = spendWho();
  const si = D.spendInfo(who);
  const siAll = who === 'all' ? si : D.spendInfo('all');
  const c = D.cycle();
  const cyc = D.txns().filter((t) => D.isSpend(t) && D.inRange(t, D.iso(c.start), D.iso(c.end)));
  const cycTotal = D.sum(cyc.map((t) => t.amount));
  const budgets = Object.fromEntries(D.categories('expense').filter((x) => x.budget).map((x) => [x.id, x.budget]));
  const accs = D.accounts().filter((a) => !a.archived && !a.excluded);
  const owners = [...D.people().map((p) => p.id), 'shared'];
  const perOwner = D.solo() ? (() => { const l = accs.filter((a) => a.kind !== 'credit'); return l.length ? [{ o: 'solo', v: D.sum(l.map(D.balance)), n: l.length }] : []; })() : owners.map((o) => {
    const l = accs.filter((a) => a.owner === o && a.kind !== 'credit');
    return { o, v: D.sum(l.map(D.balance)), n: l.length };
  }).filter((x) => x.n);
  const owed = -D.sum(accs.filter((a) => a.kind === 'credit').map(D.balance));
  const upcoming = D.tasks().filter((t) => !t.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 4);
  const recent = D.txns().sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
  const daily = si.daily0;
  const usedPct = daily > 0 ? Math.min(100, (si.spentToday / daily) * 100) : 100;
  // went over today's limit: show by how much and what tomorrow's limit becomes
  const over = si.hasAccounts && si.left < 0;
  const tomorrow = over ? (si.days > 1 ? Math.max(0, (si.liquid - si.obl) / (si.days - 1)) : 0) : 0;
  const drop = over ? Math.max(0, daily - tomorrow) : 0;
  const okPct = over && si.spentToday > 0 ? Math.max(0, Math.min(100, (Math.max(0, daily) / si.spentToday) * 100)) : 100;

  const mb = D.monthBudget();
  root.innerHTML = `
  ${top(`${hi} يا ${esc(me?.name || '')}`, { actions: `<a class="ib" href="#more" aria-label="المزيد">${ico('menu')}</a>` })}
  <p class="muted sub">${fmtFull(new Date())}</p>
  ${mb?.level ? `<a class="budwarn l${mb.level}" href="#budgets">${mb.level === 2 ? `عدّيتوا ميزانية الشهر بـ ${money(-mb.left, { dec: 0 })} ${CUR}` : `قربتوا من ميزانية الشهر: باقي ${money(mb.left, { dec: 0 })} ${CUR}`}</a>` : ''}
  <section class="hero vp${over ? ' over' : ''}">
    ${D.solo() ? '' : `<div class="whotabs">${whoOptions().map((o) => `<button data-who="${o.value}" class="${o.value === who ? 'on' : ''}">${esc(o.label)}</button>`).join('')}</div>`}
    ${si.hasAccounts ? `
    ${over ? `<div class="hl">⚠️ عدّيت حد النهارده</div>
    <div class="big num">${money(-si.left, { dec: 0 })} <small>${CUR} زيادة</small></div>
    <div class="muted2">اتصرف ${money(si.spentToday, { dec: 0 })} من ${money(Math.max(0, daily), { dec: 0 })} النهارده</div>
    <div class="track light overbar"><i style="width:${okPct}%"></i><b style="width:${100 - okPct}%"></b></div>
    <div class="nextday">🌅 ${si.days > 1 ? `بكرة هتقدر تصرف <b class="num">${money(tomorrow, { dec: 0 })}</b> ${CUR} بس${drop >= 1 ? ` <small>(أقل بـ ${money(drop, { dec: 0 })} ${CUR} كل يوم لحد القبض)</small>` : ''}` : 'النهارده آخر يوم قبل القبض'}</div>` : `
    <div class="hl">${who === 'all' ? 'تقدروا تصرفوا النهارده' : who === 'shared' ? 'من الفلوس المشتركة تقدروا تصرفوا' : who === D.S.me ? 'تقدر تصرف النهارده' : `${esc(D.personName(who))} تقدر تصرف النهارده`}</div>
    <div class="big num ${si.left < 0 ? 'neg' : ''}">${money(si.left, { dec: 0 })} <small>${CUR}</small></div>
    <div class="muted2">اتصرف ${money(si.spentToday, { dec: 0 })} من ${money(Math.max(0, daily), { dec: 0 })} النهارده</div>
    <div class="track light"><i style="width:${usedPct}%"></i></div>`}
    <div class="muted2">باقي <b>${si.days}</b> يوم على القبض (${fmtDay(si.cycle.next)})</div>
    <div class="mini">
      <div><span>فلوس متاحة</span><b class="num">${money(si.liquid, { dec: 0 })}</b></div>
      <div><span>التزامات لسه</span><b class="num">${money(si.obl, { dec: 0 })}</b></div>
    </div>` : `<div class="hl">${who === 'all' ? 'ابدأ بإضافة حساباتكم' : 'مفيش حسابات صرف هنا'}</div><p class="muted2">${who === 'all' ? 'ضيف الكاش اللي معاك ومعاها والبنوك والكريدت، وهنحسبلكم تقدروا تصرفوا كام كل يوم.' : 'ضيف حساب (كاش أو بنك أو محفظة) ليه صاحب، أو اختار "الاتنين".'}</p><a class="btn acc" href="#accounts">ضيف حساب</a>`}
  </section>
  ${homeBlock(cyc)}

  ${perOwner.length || owed ? `<section class="owners">${perOwner.map((x) => `<a href="#accounts" class="own pc-${x.o}"><span>${x.o === 'solo' ? 'فلوسي 💰' : x.o === 'shared' ? 'مشترك' : 'مع ' + esc(D.personName(x.o))}</span><b class="num">${money(x.v, { dec: 0 })}</b></a>`).join('')}${owed > 0 ? `<a href="#accounts" class="own credit"><span>كريدت مستحق</span><b class="num">${money(owed, { dec: 0 })}</b></a>` : ''}</section>` : ''}

  ${siAll.pending.length ? `<section class="card"><div class="ch"><h2>التزامات الدورة دي</h2><a href="#obligations">الكل</a></div>
    ${siAll.pending.slice(0, 4).map((p) => `<div class="item"><span class="ic">${mark('📅', 'calendar')}</span><span class="grow"><span class="t">${esc(p.o.name)}</span><span class="s ${p.date < D.today() ? 'bad' : ''}">${fmtDay(p.date)}${p.date < D.today() ? ' · متأخر' : ''}</span></span><span class="num">${money(p.amount, { dec: 0 })}</span><button class="btn sm" data-pay="${p.o.id}|${p.date}">ادفع</button></div>`).join('')}
  </section>` : ''}

  <section class="card"><div class="ch"><h2>المهام الجاية</h2><a href="#tasks">الكل</a></div>
    ${upcoming.length ? upcoming.map(taskRow).join('') : '<p class="empty">مفيش مهام مفتوحة 🎉</p>'}
    <button class="btn ghost full" id="addTask">+ مهمة</button>
  </section>

  <section class="card"><div class="ch"><h2>الفلوس راحت فين</h2><span class="muted">${fmtDay(c.start)} – ${fmtDay(c.end)}</span></div>
    <div class="total">إجمالي المصاريف <b class="num">${money(cycTotal, { dec: 0 })} ${CUR}</b></div>
    ${budgetBox(mb)}
    ${bars(D.byCategory(cyc).slice(0, 6), cycTotal, budgets, D.withSubs(new Map(D.byCategory(cyc.filter((t) => !t.noBudget)))))}
    <a class="btn ghost full" href="#report">التقرير الكامل</a>
  </section>

  ${loansCard()}
  <section class="card"><div class="ch"><h2>آخر الحركات</h2><a href="#txns">الكل</a></div>
    ${recent.length ? recent.map((t) => txnRow(t, false, true)).join('') : '<p class="empty">لسه مفيش حركات</p>'}
  </section>`;
  bindLists(root);
  root.querySelector('#addLoan')?.addEventListener('click', () => { sessionStorage.setItem('bitna_loantab', 'out'); F.loanSheet(); });
  root.querySelectorAll('a[data-ltab]').forEach((x) => x.addEventListener('click', () => sessionStorage.setItem('bitna_loantab', x.dataset.ltab)));
  root.querySelectorAll('[data-quick]').forEach((b) => (b.onclick = () => F.txnSheet({}, { kind: 'expense', categoryId: b.dataset.quick })));
  root.querySelector('#addTask').onclick = () => F.taskSheet();
  root.querySelectorAll('[data-who]').forEach((b) => (b.onclick = () => { localStorage.setItem('bitna_who', b.dataset.who); home(root); }));
}

function whoOptions() {
  const opts = D.people().map((p) => ({ value: p.id, label: p.name }));
  if (D.accounts().some((a) => !a.archived && D.isLiquid(a) && (a.owner || 'shared') === 'shared')) opts.push({ value: 'shared', label: 'المشترك' });
  opts.push({ value: 'all', label: 'الاتنين' });
  return opts;
}
export function spendWho() {
  if (D.solo()) return 'all';
  const w = localStorage.getItem('bitna_who') || D.S.me;
  return whoOptions().some((o) => o.value === w) ? w : D.S.me;
}

// ================= ACCOUNTS =================
export function accounts(root) {
  const all = D.accounts();
  const showArch = sessionStorage.getItem('bitna_arch') === '1';
  const accs = all.filter((a) => showArch || !a.archived);
  // each person has their own total; shared accounts are listed separately
  const tabs = [...D.people().map((p) => ({ id: p.id, name: p.name })), { id: 'shared', name: 'المشترك' }, { id: 'all', name: 'الكل' }];
  const saved = sessionStorage.getItem('bitna_accwho');
  const who = D.solo() ? 'all' : tabs.some((x) => x.id === saved) ? saved : D.S.me;
  const ownerOf = (a) => a.owner || 'shared';
  const personal = who !== 'all' && who !== 'shared';
  const mine = accs.filter((a) => who === 'all' || ownerOf(a) === who);
  const shared = personal ? accs.filter((a) => ownerOf(a) === 'shared') : [];
  const counted = mine.filter((a) => !a.excluded);
  const sharedCounted = shared.filter((a) => !a.excluded);
  const outside = [...mine, ...shared].filter((a) => a.excluded);
  const sharedTotal = D.sum(sharedCounted.filter((a) => !a.archived).map(D.balance));
  const bals = counted.filter((a) => !a.archived).map(D.balance);
  const assets = D.sum(bals.filter((b) => b > 0));
  const debts = D.sum(bals.filter((b) => b < 0));
  const amount = (v) => `<span dir="ltr">${money(v, { dec: 0 })}</span> ${CUR}`;
  const row = (a) => {
    const b = D.balance(a);
    const who = D.solo() ? D.KINDS[a.kind]?.label || '' : a.owner === 'shared' || !a.owner ? 'مشترك' : D.personName(a.owner);
    return `<button class="accrow ${a.archived ? 'arch' : ''}" data-acc="${a.id}">${accIcon(a)}<span class="grow"><span class="t">${esc(a.name)}</span><span class="s">${esc(who)}${a.kind === 'credit' && a.limit ? ` · متاح ${money(a.limit + b, { dec: 0 })}` : ''}${a.dueDay ? ` · السداد يوم ${a.dueDay}` : ''}${a.archived ? ' · مقفول' : ''}</span></span><b class="num ${b < 0 ? 'neg' : 'pos'}">${amount(b)}</b></button>`;
  };
  root.innerHTML = `
  ${top('فلوسنا', { actions: `<button class="ib" id="srt" aria-label="ترتيب الحسابات">${ico('sort')}</button><button class="ib" id="tr" aria-label="تحويل">${ico('swap')}</button><button class="ib pri" id="add" aria-label="حساب جديد">${ico('plus')}</button>` })}
  ${D.solo() ? '' : `<div class="seg">${tabs.map((x) => `<button data-acc-who="${x.id}" class="${x.id === who ? 'on' : ''}">${esc(x.name)}</button>`).join('')}</div>`}
  <section class="hero vp acctot">
    <div class="hl">الرصيد</div>
    <div class="big num ${assets + debts < 0 ? 'neg' : ''}">${money(assets + debts, { dec: 0 })} <small>${CUR}</small></div>
    <div class="mini">
      <div><span>إجمالي الفلوس</span><b class="num">${money(assets, { dec: 0 })}</b></div>
      <div><span>إجمالي اللي علينا</span><b class="num">${money(debts, { dec: 0 })}</b></div>
    </div>
    ${(D.solo() || who === 'all') && (D.loansOut() || D.loansIn() || D.spendInfo('all').obl) ? `<div class="mini loanrow">
      <a href="#loans"><span>🤝 لينا عند الناس</span><b class="num">${money(D.loansOut(), { dec: 0 })}</b></a>
      <a href="#loans"><span>💸 علينا للناس</span><b class="num">${money(D.loansIn(), { dec: 0 })}</b></a>
      <a href="#obligations"><span>📅 التزامات لسه</span><b class="num">${money(D.spendInfo('all').obl, { dec: 0 })}</b></a>
    </div><p class="vpnote">السلف والالتزامات دي مش داخلة في الرصيد فوق</p>` : ''}
  </section>
  ${counted.length ? `<section class="card acclist2">${counted.map(row).join('')}</section>` : ''}
  ${sharedCounted.length ? `<h3 class="outhead">حسابات مشتركة · ${amount(sharedTotal)} (مش داخلة في الإجمالي فوق)</h3><section class="card acclist2">${sharedCounted.map(row).join('')}</section>` : ''}
  ${outside.length ? `<h3 class="outhead">خارج الإجمالي</h3><section class="card acclist2">${outside.map(row).join('')}</section>` : ''}
  ${mine.length || shared.length ? '' : '<section class="card"><p class="empty">لسه مفيش حسابات. ابدأ بالكاش اللي معاك ومعاها، وبعدين البنوك والكريدت.</p></section>'}
  ${all.some((a) => a.archived) ? `<button class="btn ghost full" id="arch">${showArch ? 'خبّي الحسابات المقفولة' : 'اعرض الحسابات المقفولة'}</button>` : ''}`;
  root.querySelector('#add').onclick = () => F.accountSheet(who === 'all' ? {} : { owner: who });
  root.querySelectorAll('[data-acc-who]').forEach((b) => (b.onclick = () => { sessionStorage.setItem('bitna_accwho', b.dataset.accWho); accounts(root); }));
  root.querySelector('#tr').onclick = () => F.txnSheet({}, { kind: 'transfer' });
  root.querySelector('#srt').onclick = reorderAccounts;
  root.querySelector('#arch')?.addEventListener('click', () => { sessionStorage.setItem('bitna_arch', showArch ? '0' : '1'); accounts(root); });
  root.querySelectorAll('[data-acc]').forEach((b) => onPress(b, () => accountDetail(D.get(b.dataset.acc)), () => F.accountSheet(D.get(b.dataset.acc))));
}
function accountDetail(a) {
  const b = D.balance(a);
  const list = D.txns().filter((t) => t.accountId === a.id || t.toAccountId === a.id).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 30);
  openSheet(`
    <div class="ch"><h3>${D.KINDS[a.kind]?.icon || ''} ${esc(a.name)}</h3><button class="btn sm" id="edit">تعديل</button></div>
    <p class="muted">${D.KINDS[a.kind]?.label} · ${a.owner === 'shared' ? 'مشترك' : esc(D.personName(a.owner))}</p>
    <div class="total">${a.kind === 'credit' ? 'المستحق' : 'الرصيد'} <b class="num">${money(a.kind === 'credit' ? -b : b)} ${CUR}</b></div>
    <div class="row gap"><button class="btn grow" id="exp">− مصروف</button><button class="btn grow" id="inc">+ دخل</button><button class="btn grow" id="trf">🔁 تحويل</button></div>
    <h4>آخر الحركات</h4>
    <div class="list">${list.length ? list.map((t) => txnRow(t, false, true)).join('') : '<p class="empty">مفيش حركات</p>'}</div>
  `, (s) => {
    s.querySelector('#edit').onclick = () => F.accountSheet(a);
    s.querySelector('#exp').onclick = () => F.txnSheet({}, { kind: 'expense', accountId: a.id });
    s.querySelector('#inc').onclick = () => F.txnSheet({}, { kind: 'income', accountId: a.id });
    s.querySelector('#trf').onclick = () => F.txnSheet({}, { kind: 'transfer', accountId: a.id });
    s.querySelectorAll('[data-txn]').forEach((x) => (x.onclick = () => F.txnSheet(D.get(x.dataset.txn))));
  });
}

// ================= TRANSACTIONS =================
export const txFilter = { period: 'cycle', from: '', to: '', kind: '', person: '', account: '', category: '', subcat: '', place: '', project: '', q: '', view: 'period', day: '', month: '' };

export function periodRange(p, from, to) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const c = D.cycle();
  switch (p) {
    case 'cycle': return [D.iso(c.start), D.iso(c.end)];
    case 'prevcycle': { const pc = D.cycle(D.addDays(c.start, -1)); return [D.iso(pc.start), D.iso(pc.end)]; }
    case 'month': return [D.iso(new Date(y, m, 1)), D.iso(new Date(y, m + 1, 0))];
    case 'prevmonth': return [D.iso(new Date(y, m - 1, 1)), D.iso(new Date(y, m, 0))];
    case '3m': return [D.iso(new Date(y, m - 2, 1)), D.iso(new Date(y, m + 1, 0))];
    case 'year': return [D.iso(new Date(y, 0, 1)), D.iso(new Date(y, 11, 31))];
    case 'custom': return [from || '', to || ''];
    default: return ['', ''];
  }
}
export const PERIODS = { cycle: 'الدورة دي (من القبض للقبض)', prevcycle: 'الدورة اللي فاتت', month: 'الشهر ده', prevmonth: 'الشهر اللي فات', '3m': 'آخر 3 شهور', year: 'السنة دي', all: 'كل الوقت', custom: 'فترة مخصصة' };

// main category (+ optional sub): no sub picked = everything under the main
function catMatch(t, f) {
  if (!f.category) return true;
  const c = catOf(t.categoryId);
  if (f.category === '-') return !c;
  if (!c) return false;
  const [m, sb] = D.splitCat(D.catName(c));
  return m === f.category && (!f.subcat || sb === f.subcat);
}

export function filterTxns(f) {
  const [from, to] = periodRange(f.period, f.from, f.to);
  const q = (f.q || '').toLowerCase();
  return D.txns().filter((t) => D.inRange(t, from, to)
    && (!f.kind || t.kind === f.kind)
    && (!f.person || t.personId === f.person)
    && (!f.account || t.accountId === f.account || t.toAccountId === f.account)
    && catMatch(t, f)
    && (!f.place || t.place === f.place)
    && (!f.accs?.length || f.accs.includes(t.accountId) || f.accs.includes(t.toAccountId))
    && (!f.places?.length || f.places.includes(t.place || '-'))
    && (!f.cats?.length || (() => { const c = catOf(t.categoryId); return c ? f.cats.includes(D.splitCat(D.catName(c))[0]) : f.cats.includes('-'); })())
    && (!f.project || t.project === f.project)
    && (!q || [t.note, t.place, t.project, catOf(t.categoryId)?.name, D.catName(catOf(t.categoryId)), D.get(t.accountId)?.name, D.get(t.toAccountId)?.name, D.personName(t.personId), String(t.amount)]
      .some((x) => (x || '').toLowerCase().includes(q))));
}

function filterBar(f, { kinds = true, period = true } = {}) {
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${l}</option>`;
  return `<div class="filters">
    <input name="q" type="search" placeholder="ابحث بكلمة أو مبلغ أو مكان..." value="${esc(f.q)}">
    ${period ? `<select name="period">${Object.entries(PERIODS).map(([k, v]) => opt(k, v, f.period)).join('')}</select>` : ''}
    ${period && f.period === 'custom' ? `<div class="grid2"><input type="date" name="from" value="${f.from}"><input type="date" name="to" value="${f.to}"></div>` : ''}
    <details class="moref" ${['kind', 'person', 'account', 'category', 'place'].some((k) => (kinds || k !== 'kind') && f[k]) ? 'open' : ''}><summary>فلاتر أكتر${(() => { const n = ['kind', 'person', 'account', 'category', 'place'].filter((k) => (kinds || k !== 'kind') && f[k]).length; return n ? ` (${n})` : ''; })()}</summary>
    <div class="grid2">
      ${kinds ? `<select name="kind">${opt('', 'كل الأنواع', f.kind)}${opt('expense', 'مصاريف', f.kind)}${opt('income', 'دخل', f.kind)}${opt('transfer', 'تحويلات', f.kind)}</select>` : ''}
      ${D.solo() ? '' : `<select name="person">${opt('', 'الكل (مين)', f.person)}${D.people().map((p) => opt(p.id, esc(p.name), f.person)).join('')}${opt('both', 'الاتنين', f.person)}</select>`}
      <select name="account">${opt('', 'كل الحسابات', f.account)}${D.accounts().map((a) => opt(a.id, esc(a.name), f.account)).join('')}</select>
      ${(() => {
        const mains = [...new Set(D.categories().map((c) => D.splitCat(D.catName(c))[0]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
        const subs = f.category && f.category !== '-' ? [...new Set(D.categories().filter((c) => D.splitCat(D.catName(c))[0] === f.category).map((c) => D.splitCat(D.catName(c))[1]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar')) : [];
        return `<select name="category">${opt('', 'كل البنود 🗂️', f.category)}${mains.map((m) => opt(m, esc(m), f.category)).join('')}${opt('-', 'من غير تصنيف', f.category)}</select>
      <select name="subcat" ${subs.length ? '' : 'disabled'}>${opt('', subs.length ? 'كل الفرعي 🧩' : 'من غير فرعي', f.subcat)}${subs.map((m) => opt(m, esc(m), f.subcat)).join('')}</select>`;
      })()}
      <select name="place">${opt('', 'كل الأماكن', f.place)}${D.knownPlaces().map((p) => opt(p, esc(p), f.place)).join('')}</select>
    </div></details>
  </div>`;
}

function bindFilters(root, f, rerender) {
  root.querySelectorAll('.filters [name]').forEach((el) => {
    el.addEventListener(el.name === 'q' ? 'input' : 'change', () => {
      f[el.name] = el.value;
      if (el.name === 'category') f.subcat = '';
      rerender();
      // the page is rebuilt on every letter, so give the search box the cursor back
      if (el.name === 'q') { const q = root.querySelector('.filters [name=q]'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    });
  });
}

export function exportTxns(list, name) {
  const KL = { expense: 'مصروف', income: 'دخل', transfer: 'تحويل' };
  const rows = [['التاريخ', 'النوع', 'المبلغ', 'التصنيف', 'الحساب', 'لحساب', 'مين', 'المكان', 'ملاحظة']];
  for (const t of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
    rows.push([t.date, KL[t.kind], t.kind === 'expense' ? -t.amount : t.amount, D.catName(catOf(t.categoryId)), D.get(t.accountId)?.name || '', D.get(t.toAccountId)?.name || '', D.personName(t.personId), t.place || '', t.note || '']);
  }
  download(name, csv(rows), 'text/csv;charset=utf-8');
}

export function txnsView(root) {
  const f = txFilter;
  // view mode: one day, one month, or the chosen period (cycle, year...)
  const mode = f.view || 'period';
  if (mode === 'day' && !f.day) f.day = D.today();
  if (mode === 'month' && !f.month) f.month = D.today().slice(0, 7);
  let ff = f;
  if (mode === 'day') ff = { ...f, period: 'custom', from: f.day, to: f.day };
  else if (mode === 'month') { const [y, m] = f.month.split('-').map(Number); ff = { ...f, period: 'custom', from: `${f.month}-01`, to: D.iso(new Date(y, m, 0)) }; }
  // searching looks through all time, not only the chosen period
  const list = filterTxns(f.q ? { ...ff, period: 'all' } : ff).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  const exp = D.sum(list.filter((t) => t.kind === 'expense').map((t) => t.amount));
  const inc = D.sum(list.filter((t) => t.kind === 'income').map((t) => t.amount));
  const shown = list.slice(0, 300);
  const byDay = new Map();
  for (const t of shown) { if (!byDay.has(t.date)) byDay.set(t.date, []); byDay.get(t.date).push(t); }
  root.innerHTML = `
  ${top('الحركات', { actions: `<a class="ib" href="#calendar" aria-label="النتيجة الشهرية">${ico('calendar')}</a><button class="ib wide" id="xl" aria-label="Excel">${ico('download')}<b>Excel</b></button>` })}
  <div class="seg tvmode">${[['day', '📅 يوم'], ['month', '🗓️ شهر'], ['period', '📚 فترة']].map(([k, l]) => `<button type="button" data-txv="${k}" class="${mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  ${mode === 'day' ? `<div class="daynav"><button type="button" data-tvstep="-1" aria-label="اليوم اللي قبله">${ico('prev')}</button><label class="navlbl"><b>${fmtWeekday(f.day)} ${fmtDay(f.day)}${f.day.slice(0, 4) !== D.today().slice(0, 4) ? ' ' + f.day.slice(0, 4) : ''}</b><input type="date" id="tvday" value="${f.day}"></label><button type="button" data-tvstep="1" aria-label="اليوم اللي بعده">${ico('next')}</button></div>` : ''}
  ${mode === 'month' ? `<div class="daynav"><button type="button" data-tvstep="-1" aria-label="الشهر اللي قبله">${ico('prev')}</button><label class="navlbl"><b>${new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }).format(D.parseISO(f.month + '-01'))}</b><input type="month" id="tvmonth" value="${f.month}"></label><button type="button" data-tvstep="1" aria-label="الشهر اللي بعده">${ico('next')}</button></div>` : ''}
  ${filterBar(f, { period: mode === 'period' })}
  ${f.q ? `<p class="muted sub">البحث في كل الوقت · ${list.length} نتيجة</p>` : ''}
  <section class="hero slim"><div class="mini">
    <div><span>مصاريف</span><b class="num">${money(exp, { dec: 0 })}</b></div>
    <div><span>دخل</span><b class="num">${money(inc, { dec: 0 })}</b></div>
    <div><span>الفرق</span><b class="num">${money(inc - exp, { dec: 0, sign: true })}</b></div>
  </div></section>
  ${[...byDay.entries()].map(([d, l]) => `<section class="card day"><div class="ch"><h2>${fmtWeekday(d)} ${fmtDay(d)}</h2><span class="num muted">${money(-D.sum(l.filter((t) => t.kind === 'expense').map((t) => t.amount)), { dec: 0 })}</span></div>${l.map((t) => txnRow(t)).join('')}</section>`).join('') || '<section class="card"><p class="empty">مفيش حركات بالفلاتر دي</p></section>'}
  ${list.length > shown.length ? `<p class="muted center">بيظهر أول ${shown.length} من ${list.length}. ضيّق الفلاتر أو نزّل Excel.</p>` : ''}`;
  bindFilters(root, f, () => txnsView(root));
  root.querySelectorAll('[data-txv]').forEach((b) => (b.onclick = () => { f.view = b.dataset.txv; txnsView(root); }));
  root.querySelectorAll('[data-tvstep]').forEach((b) => (b.onclick = () => {
    const n = +b.dataset.tvstep;
    if (mode === 'day') f.day = D.iso(D.addDays(D.parseISO(f.day), n));
    else { const [y, m] = f.month.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); f.month = D.iso(d).slice(0, 7); }
    txnsView(root);
  }));
  root.querySelector('#tvday')?.addEventListener('change', (e) => { if (e.target.value) { f.day = e.target.value; txnsView(root); } });
  root.querySelector('#tvmonth')?.addEventListener('change', (e) => { if (e.target.value) { f.month = e.target.value; txnsView(root); } });
  bindLists(root);
  root.querySelector('#xl').onclick = () => exportTxns(list, `حركات-${D.today()}.csv`);
}

// ================= CALENDAR =================
const calState = { y: 0, m: 0, day: '' };
export function calendarView(root) {
  if (!calState.y) { const n = new Date(); calState.y = n.getFullYear(); calState.m = n.getMonth(); calState.day = D.today(); }
  const { y, m } = calState;
  const first = new Date(y, m, 1), last = new Date(y, m + 1, 0);
  const list = D.txns().filter((t) => D.inRange(t, D.iso(first), D.iso(last)));
  const days = new Map();
  for (const t of list) {
    if (!days.has(t.date)) days.set(t.date, { out: 0, in: 0, list: [] });
    const d = days.get(t.date);
    d.list.push(t);
    if (t.kind === 'expense') d.out += +t.amount || 0;
    else if (t.kind === 'income') d.in += +t.amount || 0;
  }
  // the week starts on Saturday
  const lead = (first.getDay() + 1) % 7;
  const cells = Array.from({ length: lead }, () => '<span></span>');
  for (let i = 1; i <= last.getDate(); i++) {
    const key = D.iso(new Date(y, m, i));
    const d = days.get(key);
    cells.push(`<button data-day="${key}" class="${key === calState.day ? 'on' : ''} ${key === D.today() ? 'today' : ''}"><b>${i}</b>${d?.out ? `<small class="out num">${money(d.out, { dec: 0 })}</small>` : ''}${d?.in ? `<small class="in num">${money(d.in, { dec: 0 })}</small>` : ''}</button>`);
  }
  const sel = days.get(calState.day);
  const all = [...days.values()];
  root.innerHTML = `
  ${top('النتيجة الشهرية', { back: '#txns' })}
  <div class="calnav"><button class="ib" data-month="-1" aria-label="الشهر اللي قبله">${ico('prev')}</button><b>${new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(first)}</b><button class="ib" data-month="1" aria-label="الشهر اللي بعده">${ico('next')}</button></div>
  <section class="hero slim"><div class="mini">
    <div><span>مصاريف</span><b class="num">${money(D.sum(all.map((d) => d.out)), { dec: 0 })}</b></div>
    <div><span>دخل</span><b class="num">${money(D.sum(all.map((d) => d.in)), { dec: 0 })}</b></div>
  </div></section>
  <section class="card cal">
    ${['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة'].map((w) => `<i>${w}</i>`).join('')}
    ${cells.join('')}
  </section>
  ${calState.day.startsWith(D.iso(first).slice(0, 7)) ? `<section class="card day"><div class="ch"><h2>${fmtWeekday(calState.day)} ${fmtDay(calState.day)}</h2></div>${sel ? sel.list.map((t) => txnRow(t)).join('') : '<p class="empty">مفيش حركات في اليوم ده</p>'}</section>` : ''}`;
  root.querySelectorAll('[data-month]').forEach((b) => (b.onclick = () => {
    const d = new Date(y, m + +b.dataset.month, 1);
    calState.y = d.getFullYear(); calState.m = d.getMonth(); calState.day = '';
    calendarView(root);
  }));
  root.querySelectorAll('[data-day]').forEach((b) => (b.onclick = () => { calState.day = b.dataset.day; calendarView(root); }));
  bindLists(root);
}

// ================= TASKS =================
const tkFilter = { who: '', list: '', place: '', done: false };
export function tasksView(root) {
  const f = tkFilter;
  const all = D.tasks();
  const list = all.filter((t) => (f.done ? t.done : !t.done)
    && (!f.who || t.assignee === f.who || (f.who !== 'both' && t.assignee === 'both'))
    && (!f.list || (t.list || '') === (f.list === '-' ? '' : f.list))
    && (!f.place || t.place === f.place))
    .sort((a, b) => f.done ? (b.doneAt || 0) - (a.doneAt || 0) : (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt || 0) - (b.createdAt || 0));
  const lists = D.knownLists();
  const places = [...new Set(all.map((t) => t.place).filter(Boolean))].sort();
  const cost = D.sum(list.map((t) => t.cost));
  root.innerHTML = `
  ${top('المهام والمشاوير', { actions: `<button class="ib pri" id="add" aria-label="مهمة جديدة">${ico('plus')}</button>` })}
  <div class="filters">
    ${D.solo() ? '' : chips('who', [{ value: '', label: 'الكل' }, ...D.people().map((p) => ({ value: p.id, label: esc(p.name) })), { value: 'both', label: 'الاتنين' }], f.who)}
    ${lists.length ? chips('list', [{ value: '', label: 'كل القوايم' }, ...lists.map((l) => ({ value: l, label: '🗂 ' + esc(l) })), { value: '-', label: 'من غير قايمة' }], f.list, 'scroll') : ''}
    ${places.length ? chips('place', [{ value: '', label: 'كل الأماكن' }, ...places.map((p) => ({ value: p, label: '📍 ' + esc(p) }))], f.place, 'scroll') : ''}
    ${chips('done', [{ value: '', label: 'لسه' }, { value: '1', label: 'خلصت' }], f.done ? '1' : '')}
  </div>
  <section class="card">
    ${f.list && f.list !== '-' && cost ? `<div class="total">التكلفة المتوقعة لـ ${esc(f.list)} <b class="num">${money(cost, { dec: 0 })} ${CUR}</b></div>` : ''}
    ${list.length ? list.map(taskRow).join('') : `<p class="empty">${f.done ? 'مفيش مهام خلصت لسه' : 'مفيش مهام هنا'}</p>`}
  </section>`;
  root.querySelectorAll('.filters input').forEach((el) => el.addEventListener('change', () => {
    f[el.name] = el.name === 'done' ? el.value === '1' : el.value; tasksView(root);
  }));
  root.querySelector('#add').onclick = () => F.taskSheet({}, { list: f.list && f.list !== '-' ? f.list : '', place: f.place, assignee: f.who || D.S.me });
  bindLists(root);
}

// ================= MORE =================
export function more(root) {
  const tiles = [
    ['#calendar', 'calendar', 'النتيجة الشهرية', 'مصروف كل يوم على التقويم'],
    ['#report', 'chart', 'التقارير', 'صرفتوا إيه وفين في أي فترة'],
    ['#obligations', 'repeat', 'الالتزامات', 'إيجار، أقساط، جمعيات'],
    ['#loans', 'swap', 'السلف', 'اللي سلّفته واللي استلفته'],
    ['#trips', 'bag', 'الخروجات والرحلات', 'قسّم الفاتورة: مين دفع ومين يدي لمين'],
    ['#budgets', 'target', 'البنود والميزانيات', 'حد لكل بند في الشهر'],
    ['#wish', 'bag', 'عايز أشتري', 'تساوي كام يوم من مصروفكم؟'],
    ['#import', 'file', 'تصدير واستيراد CSV', 'ملف Excel، أو هات بياناتك من AndroMoney'],
    ['#iconpacks', 'star', 'Icon Packs', 'اختار شكل أيقونات البنود'],
    ['#fixnames', 'note', 'تصليح الأسماء', 'الأسماء اللي فيها علامات ؟'],
    ['#backup', 'save', 'نسخة احتياطية', 'نزّل أو رجّع كل البيانات'],
    ['#settings', 'gear', 'الإعدادات', 'الأسماء، يوم القبض، الأمان'],
  ];
  root.innerHTML = `${top('المزيد', { back: '#home' })}<section class="tiles">${tiles.filter(([h]) => !D.isLimited() || !['#import', '#backup', '#fixnames'].includes(h)).map(([h, i, t, s]) => `<a class="tile" href="${h}"><span class="ic">${ico(i)}</span><b>${t}</b><small>${s}</small></a>`).join('')}</section><p class="appver" dir="ltr">My Home · v${VERSION}</p>`;
}

// ================= REPORT =================

// ---- report blocks ----
const short = (v) => (v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(Math.round(v)));
const WEEKDAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

function monthlyChart(f) {
  const all = filterTxns({ ...f, period: 'all', kind: '' });
  const now = new Date();
  const rows = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); rows.push({ key: D.iso(d).slice(0, 7), label: d.toLocaleDateString('ar-EG', { month: 'short' }), I: 0, E: 0 }); }
  const by = new Map(rows.map((r) => [r.key, r]));
  for (const t of all) { const r = by.get(t.date.slice(0, 7)); if (!r) continue; if (D.isSpend(t)) r.E += +t.amount || 0; else if (t.kind === 'income') r.I += +t.amount || 0; }
  const max = Math.max(1, ...rows.flatMap((r) => [r.I, r.E]));
  return `<section class="card"><div class="ch"><h2>شهر بشهر</h2><small class="muted">آخر 6 شهور</small></div>
    <div class="mbars">${rows.map((r) => `<div class="mcol"><div class="mpair"><i class="inc" style="height:${(r.I / max) * 100}%"></i><i class="exp" style="height:${(r.E / max) * 100}%"></i></div><b class="num small">${short(r.E)}</b><span class="muted small">${r.label}</span><span class="num small ${r.I - r.E < 0 ? 'out' : 'in'}">${r.I || r.E ? (r.I - r.E < 0 ? '-' : '+') + short(Math.abs(r.I - r.E)) : ''}</span></div>`).join('')}</div>
    <div class="legend2"><span><i class="inc"></i>دخل</span><span><i class="exp"></i>مصروف</span><span class="muted">تحت الشهر: الفرق</span></div></section>`;
}

function summaryCards(E, I, from, to) {
  const td = D.today();
  const last = to && to < td ? to : td;
  const days = from ? Math.max(1, D.daysBetween(D.parseISO(from), D.parseISO(last)) + 1) : 0;
  const cell = (l, v) => `<div><span>${l}</span><b class="num">${v}</b></div>`;
  const rate = I > 0 ? Math.round(((I - E) / I) * 100) : null;
  const cells = [cell('نسبة التوفير', rate == null ? '—' : rate + '%')];
  if (days) {
    cells.push(cell('متوسط اليوم', money(E / days, { dec: 0 })), cell('متوسط الأسبوع', money((E / days) * 7, { dec: 0 })), cell('متوسط الشهر', money((E / days) * 30.4, { dec: 0 })));
    if (to && to >= td && from <= td) cells.push(cell('توقّع آخر الفترة', money((E / days) * (D.daysBetween(D.parseISO(from), D.parseISO(to)) + 1), { dec: 0 })));
  }
  return `<section class="card"><div class="ch"><h2>ملخص</h2></div><div class="sumgrid">${cells.join('')}</div></section>`;
}

function donutCard(rows, total, label = 'صرف الفترة') {
  if (!total) return '';
  const COLORS = ['#0b5d4f', '#f2a93b', '#e2643c', '#2d7fd3', '#b4547a', '#7fb69e', '#b9b2a4'];
  const slices = rows.length <= 6 ? rows : [...rows.slice(0, 5), { k: 'تانية', rest: true, v: D.sum(rows.slice(5).map((r) => r.v)), ids: rows.slice(5).flatMap((r) => r.ids) }];
  let at = 0;
  const parts = slices.map((r, i) => `${COLORS[i]} ${(at / total) * 100}% ${((at += r.v) / total) * 100}%`);
  return `<section class="card donutbox"><div class="donut" style="background:conic-gradient(${parts.join(',')})"><div><span>${label}</span><b class="num">${money(total, { dec: 0 })}</b></div></div>
    <div class="legend">${slices.map((r, i) => `<button type="button" class="lg" data-ids="${r.ids.join(',')}" data-label="${esc(r.k || 'من غير تصنيف')}" ${r.rest ? '' : `data-trend="${esc('main:' + r.k)}"`}><i style="background:${COLORS[i]}"></i><span>${esc(r.k || 'من غير تصنيف')}</span><b class="num">${money(r.v, { dec: 0 })}</b></button>`).join('')}</div></section>`;
}

function dayCharts(exp, from, to) {
  if (!from) return '';
  const td = D.today();
  const last = to && to < td ? to : td;
  const n = D.daysBetween(D.parseISO(from), D.parseISO(last)) + 1;
  if (n < 2 || n > 92) return '';
  const per = new Array(n).fill(0);
  for (const t of exp) { const i = D.daysBetween(D.parseISO(from), D.parseISO(t.date)); if (i >= 0 && i < n) per[i] += +t.amount || 0; }
  const max = Math.max(1, ...per);
  const top = per.indexOf(Math.max(...per));
  const dayOf = (i) => D.iso(D.addDays(D.parseISO(from), i));
  const wdSum = new Array(7).fill(0), wdCnt = new Array(7).fill(0);
  per.forEach((v, i) => { const w = D.parseISO(dayOf(i)).getDay(); wdSum[w] += v; wdCnt[w]++; });
  const wdAvg = wdSum.map((v, w) => (wdCnt[w] ? v / wdCnt[w] : 0));
  const wmax = Math.max(1, ...wdAvg), wtop = wdAvg.indexOf(Math.max(...wdAvg));
  const order = [6, 0, 1, 2, 3, 4, 5];
  return `<section class="card"><div class="ch"><h2>مصروف كل يوم</h2></div>
    <div class="dbars">${per.map((v, i) => `<i class="${i === top ? 'hi' : ''}" style="height:${Math.max(2, (v / max) * 100)}%"></i>`).join('')}</div>
    <p class="muted small center">أكتر يوم صرفتوا فيه: <b>${fmtDay(dayOf(top))}</b> · <span class="num">${money(per[top], { dec: 0 })}</span> ${CUR}</p></section>
  <section class="card"><div class="ch"><h2>أيام الأسبوع</h2><small class="muted">متوسط المصروف</small></div>
    <div class="wbars">${order.map((w) => `<div class="mcol"><div class="mpair"><i class="${w === wtop ? 'exp' : 'soft'}" style="height:${Math.max(2, (wdAvg[w] / wmax) * 100)}%"></i></div><b class="num small">${short(wdAvg[w])}</b><span class="muted small">${WEEKDAYS[w]}</span></div>`).join('')}</div>
    <p class="muted small center">أكتر يوم في الأسبوع بتصرفوا فيه: <b>${WEEKDAYS[wtop]}</b></p></section>`;
}

function recurringCard(exp) {
  const m = new Map();
  for (const t of exp) {
    const name = (t.note || t.place || D.catName(catOf(t.categoryId)) || '').trim();
    if (!name) continue;
    const k = name.toLowerCase();
    const r = m.get(k) || { name, n: 0, v: 0, ids: [] };
    r.n++; r.v += +t.amount || 0; r.ids.push(t.id); m.set(k, r);
  }
  const rows = [...m.values()].filter((r) => r.n >= 3).sort((a, b) => b.v - a.v).slice(0, 8);
  if (!rows.length) return '';
  return `<section class="card"><div class="ch"><h2>مصاريف بتتكرر</h2><small class="muted">3 مرات أو أكتر</small></div>${rows.map((r) => `<button type="button" class="item" data-ids="${r.ids.join(',')}" data-label="${esc(r.name)}" data-trend="${esc('name:' + r.name.toLowerCase())}"><span class="grow"><span class="t">${esc(r.name)}</span><span class="s">${r.n} مرة · متوسط ${money(r.v / r.n, { dec: 0 })}</span></span><span class="num out">−${money(r.v, { dec: 0 })}</span></button>`).join('')}</section>`;
}

const rpFilter = { period: 'month', from: '', to: '', person: '', account: '', category: '', subcat: '', place: '', q: '', kind: 'expense', view: 'pie', transfers: false, accs: [], cats: [], places: [] };
function multiFilterSheet(f, done) {
  const mains = [...new Set(D.categories().map((c) => D.splitCat(D.catName(c))[0]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
  const sec = (title, name, items, sel) => `<div class="field"><label>${title}</label><div class="mfwrap">${items.map(([v, l]) => `<label class="mf"><input type="checkbox" name="${name}" value="${esc(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>`;
  openSheet(`<h3>☑️ فلتر متعدد</h3><div id="mfs">
    ${sec('🏦 الحسابات', 'accs', D.accounts().map((a) => [a.id, esc(a.name)]), f.accs)}
    ${sec('🗂️ البنود', 'cats', [...mains.map((m) => [m, esc(m)]), ['-', 'من غير تصنيف']], f.cats)}
    ${sec('🏪 الأماكن', 'places', [...D.knownPlaces().map((p) => [p, esc(p)]), ['-', 'من غير مكان']], f.places)}
    <p class="muted small">📝 للملاحظات استعمل خانة البحث اللي فوق.</p>
    <div class="row gap"><button class="btn pri grow" id="mfok">OK ✅</button><button class="btn" id="mfall">الكل 🔄</button></div></div>`, (s) => {
    const get = (n) => [...s.querySelectorAll(`[name=${n}]:checked`)].map((x) => x.value);
    s.querySelector('#mfok').onclick = () => { f.accs = get('accs'); f.cats = get('cats'); f.places = get('places'); closeSheet(); done(); };
    s.querySelector('#mfall').onclick = () => { f.accs = []; f.cats = []; f.places = []; closeSheet(); done(); };
  });
}
export function report(root) {
  const f = rpFilter;
  const [from, to] = periodRange(f.period, f.from, f.to);
  const list = filterTxns({ ...f, kind: '' });
  const exp = list.filter((t) => D.isSpend(t));
  const inc = list.filter((t) => t.kind === 'income');
  const E = D.sum(exp.map((t) => t.amount)), I = D.sum(inc.map((t) => t.amount));
  // previous equal period for comparison
  let prevE = null;
  if (from && to) {
    const len = D.daysBetween(D.parseISO(from), D.parseISO(to)) + 1;
    const pTo = D.iso(D.addDays(D.parseISO(from), -1)), pFrom = D.iso(D.addDays(D.parseISO(from), -len));
    prevE = D.sum(filterTxns({ ...f, kind: 'expense', period: 'custom', from: pFrom, to: pTo }).map((t) => t.amount));
  }
  const mainOf = (t) => { const c = catOf(t.categoryId); return c ? D.splitCat(D.catName(c))[0] : (t.jamiaId ? 'جمعيات 🤝' : ''); };
  const plainText = (h) => String(h).replace(/<[^>]*>/g, '');
  const base = f.kind === 'income' ? inc : exp, T = f.kind === 'income' ? I : E;
  const groupRows = (key, src = base) => {
    const m = new Map();
    for (const t of src) { const k = key(t) || ''; const r = m.get(k) || { k, v: 0, ids: [] }; r.v += +t.amount || 0; r.ids.push(t.id); m.set(k, r); }
    return [...m.values()].sort((a, b) => b.v - a.v);
  };
  const group = (key, label, kind, src = base, tot = T) => groupRows(key, src).map((r) => `<button type="button" class="bar" data-ids="${r.ids.join(',')}" data-label="${esc(plainText(label(r.k)))}" data-trend="${esc(kind + ':' + r.k)}"><div class="bl"><span>${label(r.k)}</span><span class="num">${money(r.v, { dec: 0 })} <small class="muted">${tot ? Math.round((r.v / tot) * 100) : 0}%</small></span></div><div class="track"><i style="width:${tot ? (r.v / tot) * 100 : 0}%"></i></div></button>`).join('') || '<p class="empty">—</p>';
  const days = from && to ? D.daysBetween(D.parseISO(from), D.parseISO(to < D.today() ? to : D.today())) + 1 : null;
  const delta = prevE != null && prevE > 0 ? Math.round(((E - prevE) / prevE) * 100) : null;
  root.innerHTML = `
  ${top('التقارير', { back: true, actions: `<button class="ib wide" id="xl">${ico('download')}<b>Excel</b></button>` })}
  <div class="rtabs">${[['expense', '💸 مصروف'], ['income', '💰 دخل'], ['both', '⚖️ الاتنين']].map(([k, l]) => `<button type="button" data-rk="${k}" class="${f.kind === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  ${filterBar(f, { kinds: false })}
  <div class="rtools"><button type="button" class="pill" id="rmulti">☑️ فلتر متعدد${f.accs.length + f.cats.length + f.places.length ? ` (${f.accs.length + f.cats.length + f.places.length})` : ''}</button><label class="check"><input type="checkbox" id="rtr" ${f.transfers ? 'checked' : ''}> 🔁 حركات التحويل</label></div>
  <section class="hero slim">
    <div class="mini">
      <div><span>مصاريف</span><b class="num">${money(E, { dec: 0 })}</b></div>
      <div><span>دخل</span><b class="num">${money(I, { dec: 0 })}</b></div>
      <div><span>الفرق</span><b class="num">${money(I - E, { dec: 0, sign: true })}</b></div>
    </div>
    ${from ? `<p class="muted2 center">${fmtDay(from)} – ${fmtDay(to || D.today())}${days > 0 ? ` · متوسط اليوم ${money(E / days, { dec: 0 })}` : ''}</p>` : ''}
    ${delta != null ? `<p class="muted2 center">${delta > 0 ? `صرفتوا ${delta}% أكتر من الفترة اللي قبلها` : delta < 0 ? `صرفتوا ${-delta}% أقل من الفترة اللي قبلها 👏` : 'نفس الفترة اللي قبلها'} (${money(prevE, { dec: 0 })})</p>` : ''}
  </section>
  <div class="rviews">${[['pie', '🥧', 'دونات'], ['trend', '📈', 'اتجاه'], ['bar', '📊', 'أعمدة']].map(([k, e, l]) => `<button type="button" data-rv="${k}" class="${f.view === k ? 'on' : ''}"><i>${e}</i><span>${l}</span></button>`).join('')}</div>
  ${f.view === 'pie' ? `${donutCard(groupRows(mainOf), T, f.kind === 'income' ? 'دخل الفترة' : 'صرف الفترة')}
  <section class="card"><div class="ch"><h2>حسب البند</h2><small class="muted">دوس على بند تشوف تفاصيله</small></div>${group(mainOf, (k) => esc(k || 'من غير تصنيف'), 'main')}</section>
  ${f.kind === 'both' ? `<section class="card"><div class="ch"><h2>الدخل حسب البند</h2></div>${group(mainOf, (k) => esc(k || 'من غير تصنيف'), 'main', inc, I)}</section>` : ''}` : ''}
  ${f.view === 'trend' ? `${monthlyChart(f)}${dayCharts(base, from, to)}` : ''}
  ${f.view === 'bar' ? `<section class="card"><div class="ch"><h2>حسب البند</h2></div>${group(mainOf, (k) => esc(k || 'من غير تصنيف'), 'main')}</section>
  <section class="card"><div class="ch"><h2>حسب المكان</h2></div>${group((t) => t.place, (k) => (k ? '📍 ' + esc(k) : 'من غير مكان'), 'place')}</section>
  <section class="card"><div class="ch"><h2>حسب مين</h2></div>${group((t) => t.personId, (k) => esc(D.personName(k)), 'person')}</section>
  <section class="card"><div class="ch"><h2>حسب الحساب</h2></div>${group((t) => t.accountId, (k) => accName(k), 'account')}</section>` : ''}
  ${summaryCards(E, I, from, to)}
  ${theme === 'circles' ? '' : reportBlock(base)}
  ${f.transfers ? (() => { const tr = list.filter((t) => t.kind === 'transfer'); return `<section class="card"><div class="ch"><h2>🔁 حركات التحويل</h2><small class="muted num">${money(D.sum(tr.map((t) => t.amount)), { dec: 0 })} · ${tr.length}</small></div>${[...tr].sort((a, b) => b.date.localeCompare(a.date)).map(txnRow).join('') || '<p class="empty">مفيش تحويلات في الفترة دي</p>'}<p class="muted small">دي للعرض بس، مش داخلة في إجمالي المصاريف (غير اللي ليه تصنيف).</p></section>`; })() : ''}
  ${f.kind === 'income' ? '' : recurringCard(exp)}
  <section class="card"><div class="ch"><h2>${f.kind === 'income' ? 'أكبر 10 دخل' : 'أكبر 10 مصاريف'}</h2></div>${[...base].sort((a, b) => b.amount - a.amount).slice(0, 10).map(txnRow).join('') || '<p class="empty">—</p>'}</section>`;
  bindFilters(root, f, () => report(root));
  root.querySelectorAll('[data-rk]').forEach((b) => (b.onclick = () => { f.kind = b.dataset.rk; report(root); }));
  root.querySelectorAll('[data-rv]').forEach((b) => (b.onclick = () => { f.view = b.dataset.rv; report(root); }));
  root.querySelector('#rmulti').onclick = () => multiFilterSheet(f, () => report(root));
  root.querySelector('#rtr').onchange = (e) => { f.transfers = e.target.checked; report(root); };
  bindLists(root);
  root.querySelector('#xl').onclick = () => exportTxns(list, `تقرير-${from || 'كل'}-${to || D.today()}.csv`);
}

// ================= OBLIGATIONS =================
export function obligationsView(root) {
  const from = D.settings().oblFrom || '';
  // if the start date is in a coming cycle, show that cycle (so the buttons say e.g. "ادفع 1 يناير")
  let c = D.cycle();
  if (from && D.parseISO(from) > c.end) c = D.cycle(D.parseISO(from));
  if (sessionStorage.getItem('bitna_oblsort') === '1') { oblSortView(root); return; }
  const list = sortedObl();
  const WD = ['الأحد', 'الإتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
  const tot = D.obligationTotals(c);
  const flt = ['paid', 'left'].includes(sessionStorage.getItem('bitna_oblflt')) ? sessionStorage.getItem('bitna_oblflt') : 'all';
  const matchOb = (o) => { if (flt === 'all') return true; const sts = D.occurrences(o, c.start, c.end).map((d) => D.dueState(o, d)); return flt === 'paid' ? sts.some((s) => s.done || s.paid > 0) : sts.some((s) => !s.done); };
  const extra = flt === 'all' ? null : new Set(D.cycleInstalments(c).filter((x) => (flt === 'paid') === x.paid).map((x) => x.id));
  const due = (o, d) => {
    const s = D.dueState(o, d);
    if (o.bills?.length && !s.done && !(s.left > 0)) return '';
    if (s.done) return `<button class="pill ok" data-unpay="${o.id}|${d}">✓ ${fmtDay(d)}</button>`;
    const btn = `<button class="pill ${d < D.today() ? 'bad' : ''}" data-pay="${o.id}|${d}">${s.paid ? 'كمّل الدفع' : 'ادفع'} ${fmtDay(d)}</button>`;
    return s.paid ? `<span class="partial">اتدفع ${money(s.paid, { dec: 0 })} · باقي ${money(s.left, { dec: 0 })}</span>${btn}` : btn;
  };
  const oblCard = `<section class="card">
  ${list.filter(matchOb).map((o) => {
    const occ = D.occurrences(o, c.start, c.end);
    return `<div class="ob ${o.paused ? 'arch' : ''}"><button class="item" data-ob="${o.id}"><span class="ic">${mark('📅', 'calendar')}</span><span class="grow"><span class="t">${esc(o.name)}</span><span class="s">${o.freq === 'weekly' ? 'كل ' + WD[o.day] : 'يوم ' + o.day + ' في الشهر'} · ${accName(o.accountId)}${o.toAccountId ? ' ← ' + accName(o.toAccountId) : ''} ${pTag(o.personId)}${o.paused ? ' · متوقف' : ''}${o.note ? ' · 📝 ' + esc(o.note) : ''}</span></span><span class="num">${money(o.bills?.length ? D.sum(occ.map((d) => D.billsOf(o, d).amount)) : o.amount, { dec: 0 })}</span></button>
      ${o.bills?.length && !o.paused ? occ.map((d) => `<div class="occ">${D.billsOf(o, d).list.map((b) => `<button class="pill ${b.amount === null ? 'bad' : ''}" data-bill="${o.id}|${d}|${esc(b.name)}">${b.name === '_' ? (b.amount === null ? '⚠️ اكتب مبلغ الشهر' : '✏️ ' + money(b.amount, { dec: 0 })) : (b.amount === null ? '⚠️ ' + esc(b.name) + ' · اكتب المبلغ' : esc(b.name) + ' ' + money(b.amount, { dec: 0 }))}</button>`).join('')}</div>`).join('') : ''}
      ${o.paused ? '' : `<div class="occ">${occ.map((d) => due(o, d)).join('')}</div>`}</div>`;
  }).join('') || '<p class="empty">ضيف الحاجات اللي بتدفعوها كل شهر أو كل أسبوع، وهتتخصم من المصروف اليومي لحد ما تدفعوها.</p>'}
  </section>`;
  root.innerHTML = `
  ${top('الالتزامات', { back: true })}
  <section class="hero slim"><div class="mini three"><div data-flt="all" class="${flt === 'all' ? 'on' : ''}"><span>الإجمالي</span><b class="num">${money(tot.total, { dec: 0 })}</b></div><div data-flt="paid" class="${flt === 'paid' ? 'on' : ''}"><span>اتدفع</span><b class="num">${money(tot.paid, { dec: 0 })}</b></div><div data-flt="left" class="${flt === 'left' ? 'on' : ''}"><span>الباقي</span><b class="num">${money(tot.left, { dec: 0 })}</b></div></div><p class="muted2 small">${flt === 'paid' ? '✅ بتشوف اللي اتدفع بس · دوس على الإجمالي ترجع للكل' : flt === 'left' ? '⏳ بتشوف الباقي بس · دوس على الإجمالي ترجع للكل' : 'دوس على اتدفع أو الباقي عشان تفلتر'}<br>الدورة دي: ${fmtDay(D.iso(c.start))} – ${fmtDay(D.iso(c.end))}</p></section>
  <div class="row gap"><button class="pill" id="oblsort">↕️ ترتيب</button><button class="pill" id="oblfrom">📌 الالتزامات بتبدأ من ${from ? esc(fmtDay(from)) + jamYear(from) : 'أول ما أسجّل'} ✏️</button></div>
  ${secOrder().map((k) => k === 'obl' ? oblCard : k === 'jam' ? jamiasSection(extra) : instSection(extra)).join('')}`;
  bindJamiasSection(root);
  bindInstSection(root);
  root.querySelectorAll('[data-ob]').forEach((b) => (b.onclick = () => F.obligationSheet(D.get(b.dataset.ob))));
  root.querySelectorAll('[data-flt]').forEach((b) => (b.onclick = () => { sessionStorage.setItem('bitna_oblflt', b.dataset.flt); obligationsView(root); }));
  root.querySelector('#oblsort')?.addEventListener('click', () => { sessionStorage.setItem('bitna_oblsort', '1'); obligationsView(root); });
  root.querySelector('#oblfrom')?.addEventListener('click', () => F.oblFromSheet());
  root.querySelectorAll('[data-bill]').forEach((b) => (b.onclick = () => { const [id, d, n] = b.dataset.bill.split('|'); F.billSheet(D.get(id), d, n); }));
  root.querySelectorAll('[data-unpay]').forEach((b) => (b.onclick = () => { const [id, d] = b.dataset.unpay.split('|'); F.unpayObligation(id, d); }));
  bindLists(root);
}

// ================= LOANS (سلف) =================
function loansCard() {
  const sumBy = (list) => { const m = new Map(); for (const l of list) m.set(l.who, (m.get(l.who) || 0) + (+l.amount || 0)); return m; };
  const people = (list) => [...list].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 3).map((l) => `<button type="button" class="item" data-loan="${l.id}"><span class="ic">${mark('🤝', 'swap')}</span><span class="grow"><span class="t">${esc(l.who)}</span>${l.note ? `<span class="s">${esc(l.note)}</span>` : ''}</span><span class="amtcol"><span class="num out">${money(l.amount, { dec: 0 })}</span><small class="dt">${esc(fmtDay(l.date))}${l.date.slice(0, 4) !== D.today().slice(0, 4) ? ' ' + l.date.slice(0, 4) : ''}</small></span></button>`).join('');
  const stats = (total, n, p) => `<div class="hero slim"><div class="mini three"><div><span>الإجمالي</span><b class="num">${money(total, { dec: 0 })}</b></div><div><span>عدد السلف</span><b class="num">${n}</b></div><div><span>أشخاص</span><b class="num">${p}</b></div></div></div>`;
  const lent = D.loans().filter((l) => !l.repaid && l.dir !== 'in'), lm = sumBy(lent);
  const borrowed = D.loans().filter((l) => !l.repaid && l.dir === 'in'), bm = sumBy(borrowed);
  const a = `<section class="card"><div class="ch"><h2>💸 سلف عند الناس</h2><span><button class="pill" id="addLoan">+ سلفة</button> <a href="#loans" data-ltab="out">الكل</a></span></div>
    ${lent.length ? stats(D.loansOut(), lent.length, lm.size) + people(lent) : '<p class="empty">مفيش سلف مفتوحة 🎉</p>'}
  </section>`;
  const b = borrowed.length ? `<section class="card"><div class="ch"><h2>🤲 استلفت من الناس</h2><a href="#loans" data-ltab="in">الكل</a></div>
    ${stats(D.loansIn(), borrowed.length, bm.size)}${people(borrowed)}
  </section>` : '';
  return a + b;
}

export function loansView(root) {
  const tab = sessionStorage.getItem('bitna_loantab') === 'in' ? 'in' : 'out';
  const all = D.loans().filter((l) => (l.dir === 'in' ? 'in' : 'out') === tab).sort((a, b) => b.date.localeCompare(a.date));
  const open = all.filter((l) => !l.repaid), done = all.filter((l) => l.repaid);
  const b = tab === 'in';
  const row = (l) => `<button class="item" data-loan="${l.id}"><span class="ic">${mark(l.repaid ? '✅' : (b ? '🤲' : '💸'), l.repaid ? 'star' : 'swap')}</span><span class="grow"><span class="t">${esc(l.who)}</span><span class="s">${l.accountId ? accName(l.accountId) : '🕰️ من غير حساب'}${l.note ? ' · ' + esc(l.note) : ''}</span></span><span class="amtcol"><span class="num ${l.repaid ? 'in' : 'out'}">${money(l.amount, { dec: 0 })}</span><small class="dt">${esc(fmtDay(l.repaid ? l.repaidDate : l.date))}</small></span></button>`;
  root.innerHTML = `
  ${top('السلف', { back: true })}
  <div class="seg">${[['out', '💸 ليّا عند الناس'], ['in', '🤲 عليّا للناس']].map(([k, t]) => `<button data-ltab="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div>
  <section class="hero slim"><div class="mini three"><div><span>${b ? 'عليّا' : 'عند الناس'}</span><b class="num">${money(b ? D.loansIn() : D.loansOut(), { dec: 0 })}</b></div><div><span>مفتوحة</span><b class="num">${open.length}</b></div><div><span>اتسدّدت</span><b class="num">${done.length}</b></div></div></section>
  <section class="card"><div class="ch"><h2>${b ? 'لسه ماسدّدتهاش' : 'لسه ماتردّتش'}</h2></div>${open.map(row).join('') || `<p class="empty">${b ? 'مفيش حاجة عليك 🎉' : 'مفيش سلف مفتوحة 🎉 لما تسلّف حد، سجّلها هنا وهتفضل ظاهرة لحد ما يرجّعها.'}</p>`}</section>
  ${done.length ? `<section class="card"><div class="ch"><h2>اتسدّدت ✅</h2></div>${done.map(row).join('')}</section>` : ''}`;
  root.querySelectorAll('[data-ltab]').forEach((x) => (x.onclick = () => { sessionStorage.setItem('bitna_loantab', x.dataset.ltab); loansView(root); }));
  root.querySelectorAll('[data-loan]').forEach((x) => (x.onclick = () => F.loanSheet(D.get(x.dataset.loan))));
}

// ================= JAMIAS (جمعيات) =================
const monthsAr = (n) => (n === 1 ? 'شهر' : n === 2 ? 'شهرين' : n >= 3 && n <= 10 ? n + ' شهور' : n + ' شهر');
const fmtDayY = (d) => (d ? fmtDay(d) + jamYear(d) : '');
const jamYear = (d) => (d.slice(0, 4) !== D.today().slice(0, 4) ? ' ' + d.slice(0, 4) : '');
// compact list shown at the bottom of the obligations page; tapping one opens its page
function jamiasSection(only) {
  const list = sortedJam().filter((j) => !only || only.has(j.id));
  const rows = list.map((j) => {
    const s = D.jamiaState(j);
    const lastD = D.addMonths(j.start || D.today(), (+j.months || 1) - 1);
    const sub = s.left ? `${money(j.monthly, { dec: 0 })} × ${j.months} · فاضل ${monthsAr(s.leftMonths)} · آخر قسط ${fmtDayY(lastD)}` : '✅ خلّصت الأقساط';
    const dt = s.left ? `قسط ${fmtDayY(s.nextDate)}` : (s.collected ? 'اتقبضت' : `قبض ${fmtDayY(s.collectDate)}`);
    return `<button class="item" data-jamgo="${j.id}"><span class="ic">${mark('🤝', 'swap')}</span><span class="grow"><span class="t">${esc(j.name)}</span><span class="s">${sub}</span></span><span class="amtcol"><span class="num ${s.left ? 'out' : 'in'}">${money(s.left, { dec: 0 })}</span><small class="dt">${esc(dt)}</small></span></button>`;
  }).join('');
  if (only && !list.length) return '';
  return `<section class="card"><div class="ch"><h2>🤝 الجمعيات</h2><small class="muted">الباقي عليّا ${money(D.sum(list.map((j) => D.jamiaState(j).left)), { dec: 0 })}</small></div>${rows || '<p class="empty">لسه مفيش جمعيات. دوس + وسجّل جمعية.</p>'}<button class="btn full" id="jfrom">📥 انقل جمعية من حساب</button></section>`;
}
function bindJamiasSection(root) {
  root.querySelector('#jfrom')?.addEventListener('click', () => F.jamiaFromAccount());
  root.querySelectorAll('[data-jamgo]').forEach((b) => (b.onclick = () => jamiaDetailSheet(D.get(b.dataset.jamgo))));
}

// ---- manual order (the "ترتيب" button on the obligations page) ----
const ordOf = (a, b) => (a.order ?? 1e9) - (b.order ?? 1e9);
const SECTIONS = { obl: '📅 الالتزامات', jam: '🤝 الجمعيات', inst: '🛒 شركات التقسيط' };
const secOrder = () => { const s = D.settings().oblSections; const base = ['obl', 'jam', 'inst']; return Array.isArray(s) ? [...s.filter((k) => base.includes(k)), ...base.filter((k) => !s.includes(k))] : base; };
const sortedObl = () => D.obligations().sort((a, b) => (a.paused ? 1 : 0) - (b.paused ? 1 : 0) || ordOf(a, b) || a.name.localeCompare(b.name, 'ar'));
const sortedJam = () => D.jamias().sort((a, b) => ordOf(a, b) || (a.name || '').localeCompare(b.name || '', 'ar'));
const sortedCos = () => D.instCos().sort((a, b) => ordOf(a, b) || (a.name || '').localeCompare(b.name || '', 'ar'));
const sortedPlans = (coId) => D.instPlans().filter((p) => p.coId === coId).sort((a, b) => ordOf(a, b) || (a.item || '').localeCompare(b.item || '', 'ar'));
function moveInList(list, id, dir) {
  const i = list.findIndex((x) => x.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  list.forEach((x, k) => { if (x.order !== k) D.put({ ...D.get(x.id), order: k }); });
}
function oblSortView(root) {
  if (D.isLimited()) { sessionStorage.removeItem('bitna_oblsort'); toast('للقراءة بس 👀'); obligationsView(root); return; }
  const grip = '<span class="handle" aria-label="اسحب">☰</span>';
  const row = (g, o, label, sub = '', cls = '') => `<div class="item sortrow ${cls}" data-g="${g}" data-id="${o.id}"><span class="grow"><span class="t">${esc(label)}</span>${sub ? `<span class="s">${sub}</span>` : ''}</span>${grip}</div>`;
  const body = { obl: () => sortedObl().map((o) => row('obl', o, o.name, `${money(o.bills?.length ? 0 : o.amount, { dec: 0 })}${o.paused ? ' · متوقف' : ''}`)).join('') || '<p class="empty">مفيش التزامات</p>',
    jam: () => sortedJam().map((j) => row('jam', j, j.name)).join('') || '<p class="empty">مفيش جمعيات</p>',
    inst: () => sortedCos().map((co) => `<div class="cogrp" data-g="co" data-id="${co.id}">${row('co-self', co, '🏢 ' + co.name)}${sortedPlans(co.id).map((p) => row('plan:' + co.id, p, p.item, '', 'sub')).join('')}</div>`).join('') || '<p class="empty">مفيش شركات تقسيط</p>' };
  const order = secOrder();
  root.innerHTML = `${top('ترتيب الالتزامات', { back: false, actions: '<button class="btn sm pri" id="sortdone">تم ✅</button>' })}
  <p class="muted sub">اسحب ☰ لفوق أو تحت عشان ترتّب أي حاجة. تقدر ترتّب الأقسام نفسها وما بداخلها.</p>
  <div id="secs">${order.map((k) => `<section class="card" data-g="sec" data-id="${k}"><div class="ch"><h2>${SECTIONS[k]}</h2>${grip}</div>${body[k]()}</section>`).join('')}</div>`;
  root.querySelector('#sortdone').onclick = () => { sessionStorage.removeItem('bitna_oblsort'); obligationsView(root); };
  const save = (g, ids) => {
    if (g === 'sec') D.put({ ...D.settings(), type: 'settings', id: 'settings', oblSections: ids });
    else ids.forEach((id, k) => { const r = D.get(id); if (r && r.order !== k) D.put({ ...r, order: k }); });
  };
  root.querySelectorAll('.handle').forEach((h) => {
    h.onpointerdown = (e) => {
      const el = h.closest('[data-g]'); if (!el) return;
      const g = el.dataset.g === 'co-self' ? 'co' : el.dataset.g;
      const node = g === 'co' && el.dataset.g === 'co-self' ? el.parentElement : el;
      const parent = node.parentElement, same = () => [...parent.children].filter((c) => c.dataset.g === node.dataset.g);
      e.preventDefault(); node.classList.add('dragging');
      let lastY = e.clientY;
      const move = (ev) => {
        lastY = ev.clientY;
        const sibs = same().filter((c) => c !== node);
        const next = sibs.find((c) => { const r = c.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; });
        if (next) { if (node.nextElementSibling !== next) parent.insertBefore(node, next); }
        else if (sibs.length) { const last = sibs[sibs.length - 1]; if (last.nextElementSibling !== node) parent.insertBefore(node, last.nextElementSibling); }
        if (ev.clientY < 90) scrollBy(0, -14); else if (ev.clientY > innerHeight - 110) scrollBy(0, 14);
      };
      const tick = setInterval(() => { if (lastY < 90) scrollBy(0, -10); else if (lastY > innerHeight - 110) scrollBy(0, 10); }, 30);
      const up = () => {
        clearInterval(tick); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        node.classList.remove('dragging');
        save(node.dataset.g === 'co' ? 'co' : node.dataset.g, same().map((c) => c.dataset.id));
        const y = scrollY; oblSortView(root); scrollTo(0, y);
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    };
  });
}

// ================= INSTALMENT COMPANIES =================
const CO_COLORS = [['#f7c948', '#f2a93b', '#3a2c00'], ['#14a38b', '#0b6f63', '#fff'], ['#3b82f6', '#1d4ed8', '#fff'], ['#8b5cf6', '#6d28d9', '#fff'], ['#f97316', '#c2410c', '#fff'], ['#ec4899', '#be185d', '#fff']];
const coColor = (co) => CO_COLORS[Number.isInteger(+co.color) && co.color !== '' && co.color != null ? +co.color % CO_COLORS.length : [...(co.id || co.name || '')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % CO_COLORS.length];
const CO_LOGOS = [[/sou?hoola|سهولة|سهوله/i, 'souhoola'], [/aman|أمان|امان/i, 'aman'], [/halan|حالا/i, 'halan']];
const coLogo = (co) => co.logo || (CO_LOGOS.find(([re]) => re.test(co.name || '')) ? `img/co/${CO_LOGOS.find(([re]) => re.test(co.name || ''))[1]}.png` : '');
// a card per company: name, what is still available, the bar (full = nothing used) and the total limit
function coCardHTML(co, cs) {
  const [c1, c2, fg] = coColor(co), pct = co.limit ? Math.min(100, Math.max(0, (cs.avail / co.limit) * 100)) : 0;
  return `<div class="cocard" data-instview="${co.id}" style="background:linear-gradient(135deg,${c1},${c2});color:${fg}">${coLogo(co) ? `<img class="cologo" src="${coLogo(co)}" alt="">` : ''}<span class="copill">${esc(co.name)}</span><small class="colbl">المتاح</small><div class="coamt"><b class="num">${money(Math.max(0, cs.avail), { dec: 0 })}</b></div><div class="cobar"><i style="width:${pct}%"></i></div><div class="corow"><span>الليمت الكلي</span><span class="num">${money(co.limit, { dec: 0 })}</span></div><div class="corow"><span>المستخدم</span><span class="num">${money(cs.used, { dec: 0 })}</span></div></div>`;
}
function instSection(only) {
  const cos = sortedCos().filter((co) => !only || D.instPlans().some((p) => p.coId === co.id && only.has(p.id)));
  const card = (co) => {
    const cs = D.instCoState(co), pct = co.limit ? Math.min(100, Math.max(0, (cs.avail / co.limit) * 100)) : 0, usedPct = co.limit ? Math.min(100, Math.max(0, (cs.used / co.limit) * 100)) : 0;
    const rows = sortedPlans(co.id).filter((p) => !only || only.has(p.id)).map((p) => {
      const s = D.instState(p);
      const sub = s.left > 0.5 ? `${money(s.monthly, { dec: 0 })} × ${s.months} · فاضل ${s.leftMonths} شهر${p.t000 ? ' · 000' : ''}` : '✅ خلّص';
      return `<button class="item" data-instgo="${p.id}"><span class="ic">${mark('🛒', 'box')}</span><span class="grow"><span class="t">${esc(p.item)}</span><span class="s">${sub}</span></span><span class="amtcol"><span class="num ${s.left > 0.5 ? 'out' : 'in'}">${money(s.left, { dec: 0 })}</span><small class="dt">${s.nextDate ? 'قسط ' + esc(fmtDay(s.nextDate)) : ''}</small></span></button>`;
    }).join('');
    return `<section class="card jam">${coCardHTML(co, cs)}<div class="row gap coact"><button class="btn sm pri grow" data-instadd="${co.id}">+ شراء</button><button class="btn sm grow" data-instco="${co.id}">✏️ تعديل</button></div>
      ${rows || '<p class="empty">مفيش عمليات على الشركة دي</p>'}</section>`;
  };
  if (only && !cos.length) return '';
  return cos.length ? cos.map(card).join('') : '<section class="card"><div class="ch"><h2>🛒 التقسيط</h2></div><p class="empty">لسه مفيش شركات تقسيط. دوس ➕ اللي تحت وضيف شركة.</p></section>';
}
function bindInstSection(root) {
  root.querySelectorAll('[data-instadd]').forEach((b) => (b.onclick = () => F.instPlanSheet({ coId: b.dataset.instadd })));
  root.querySelectorAll('[data-instview]').forEach((b) => (b.onclick = () => instCoDetailSheet(D.get(b.dataset.instview))));
  root.querySelectorAll('[data-instco]').forEach((b) => (b.onclick = () => F.instCoSheet(D.get(b.dataset.instco))));
  root.querySelectorAll('[data-instgo]').forEach((b) => (b.onclick = () => instDetailSheet(D.get(b.dataset.instgo))));
}
function instCoDetailSheet(co) {
  const cs = D.instCoState(co), pct = co.limit ? Math.min(100, Math.max(0, (cs.avail / co.limit) * 100)) : 0, usedPct = co.limit ? Math.min(100, Math.max(0, (cs.used / co.limit) * 100)) : 0;
  const sts = sortedPlans(co.id).map((p) => ({ p, s: D.instState(p) }));
  const active = sts.filter((x) => x.s.left > 0.5);
  const monthly = D.sum(active.map((x) => Math.min(x.s.monthly, x.s.left)));
  const nextD = active.map((x) => x.s.nextDate).sort()[0];
  const rows = sts.map(({ p, s }) => {
    const pp = s.financed ? Math.min(100, ((s.paid - (+p.down || 0)) / s.financed) * 100) : 100;
    return `<button class="item col" data-instgo="${p.id}"><span class="row"><span class="ic">${mark('🛒', 'box')}</span><span class="grow"><span class="t">${esc(p.item)}</span><span class="s">${s.left > 0.5 ? `${money(s.monthly, { dec: 0 })} × ${s.months} · فاضل ${monthsAr(s.leftMonths)}` : '✅ خلّص'}</span></span><span class="amtcol"><span class="num ${s.left > 0.5 ? 'out' : 'in'}">${money(s.left, { dec: 0 })}</span><small class="dt">${s.nextDate ? 'قسط ' + esc(fmtDayY(s.nextDate)) : ''}</small></span></span><em class="track"><i class="bud" style="width:${pp}%"></i></em></button>`;
  }).join('');
  openSheet(`<h3>🏢 ${esc(co.name)}</h3><div class="jamsheet">
  ${coCardHTML(co, cs)}
  <section class="card jam">
    <p class="muted small jline">استخدمت ${Math.round(usedPct)}% من الليمت · فاضل ${money(Math.max(0, cs.avail), { dec: 0 })}</p>
    <p class="muted small jline">${active.length ? `${active.length} عملية شغالة · أقساطها الشهرية ${money(monthly, { dec: 0 })}` : 'مفيش أقساط شغالة'}${nextD ? ` · أقرب قسط ${esc(fmtDayY(nextD))}` : ''}</p>
    <button class="btn pri full" id="cadd">+ شراء جديد</button>
  </section>
  <section class="card"><div class="ch"><h2>🛒 العمليات</h2><small class="muted">${cs.plans.length}</small></div>${rows || '<p class="empty">مفيش عمليات على الشركة دي</p>'}</section></div>
  <button class="btn full" id="cedit">✏️ تعديل الشركة</button>`, (el) => {
    el.querySelector('#cadd').onclick = () => F.instPlanSheet({ coId: co.id });
    el.querySelector('#cedit').onclick = () => F.instCoSheet(co);
    el.querySelectorAll('[data-instgo]').forEach((b) => (b.onclick = () => instDetailSheet(D.get(b.dataset.instgo))));
  });
}
function instDetailSheet(p) {
  const s = D.instState(p), pct = s.financed ? Math.min(100, (s.paid - (+p.down || 0)) / s.financed * 100) : 0;
  const co = D.get(p.coId);
  const pays = [...s.pays].sort((a, b) => b.date.localeCompare(a.date));
  const asc = [...s.pays].sort((x, y) => x.date.localeCompare(y.date));
  const schedRows = [];
  for (let m = 0; m < s.months; m++) {
    const date = D.addMonths(p.start || D.today(), m), paid = m < s.done, next = m === s.done && s.left > 0.5, tx = paid ? asc[m] : null;
    const tag = m === s.months - 1 ? 'آخر قسط' : '';
    schedRows.push(`<${tx ? 'button' : 'div'} class="item sch ${paid ? 'ok' : next ? 'nx' : ''}" ${tx ? `data-txn="${tx.id}"` : ''}><span class="ic">${paid ? '✅' : next ? '⏳' : '▫️'}</span><span class="grow"><span class="t">${esc(fmtDayY(date))}</span><span class="s">${paid ? 'اتدفع' : next ? 'القسط الجاي' : 'لسه'}${tag ? ' · ' + tag : ''}</span></span><span class="num ${paid ? 'in' : ''}">${money(s.monthly, { dec: 0 })}</span></${tx ? 'button' : 'div'}>`);
  }
  openSheet(`<h3>🛒 ${esc(p.item)}</h3><div class="jamsheet">
  <section class="hero slim"><div class="mini three"><div><span>اتدفع</span><b class="num">${money(s.paid, { dec: 0 })}</b></div><div><span>الباقي</span><b class="num">${money(s.left, { dec: 0 })}</b></div><div><span>فاضل</span><b class="num">${s.leftMonths} شهر</b></div></div></section>
  <section class="card jam">
    <div class="jbar"><i style="width:${pct}%"></i></div>
    <p class="muted small jline">${esc(co?.name || '')} · ${money(s.monthly, { dec: 0 })} × ${s.months} شهر</p>
    <p class="muted small jline">السعر ${money(p.price, { dec: 0 })}${+p.down ? ` · مقدّم ${money(p.down, { dec: 0 })}` : ''}${+p.fee ? ` · مصاريف ${money(p.fee, { dec: 0 })}` : ''}${p.t000 ? ' · تريبل زيرو' : ''}</p>
    ${p.note ? `<p class="muted small jline">📝 ${esc(p.note)}</p>` : ''}
    <p class="muted small jline">${s.left > 0.5 ? `القسط الجاي: ${esc(fmtDay(s.nextDate))}${jamYear(s.nextDate)}` : '✅ خلّصت الأقساط'}</p>
    ${s.left > 0.5 ? '<button class="btn pri full" id="ipay">💸 ادفع قسط</button>' : ''}
  </section>
  <section class="card"><div class="ch"><h2>📆 جدول الأقساط</h2><small class="muted">${s.done} من ${s.months} اتدفعوا</small></div>${schedRows.join('')}</section></div>
  <button class="btn full" id="iedit">✏️ تعديل العملية</button>`, (el) => {
    el.querySelector('#iedit').onclick = () => F.instPlanSheet(p);
    el.querySelector('#ipay')?.addEventListener('click', () => F.instPay(p));
    el.querySelectorAll('[data-txn]').forEach((b) => (b.onclick = () => F.txnSheet(D.get(b.dataset.txn))));
  });
}

// everything about one jamia: progress, what is left, when you collect, and the instalments paid
function jamiaBodyHTML(j) {
  const s = D.jamiaState(j), pct = s.total ? Math.min(100, (s.paid / s.total) * 100) : 0;
  const months = +j.months || 0, start = j.start || D.today(), lastD = D.addMonths(start, Math.max(0, months - 1));
  const when = s.collected ? `✅ اتقبضت${s.collectedOn ? ' ' + esc(fmtDayY(s.collectedOn)) : ''}` : `📅 القبض ${esc(fmtDayY(s.collectDate))} · ${s.monthsToCollect ? 'فاضل ' + monthsAr(s.monthsToCollect) : 'الشهر ده'}`;
  // the whole schedule: paid months first (green), then the coming ones
  const turn = Math.min(Math.max(1, +j.turn || 1), months || 1);
  const rows = [];
  for (let m = 0; m < months; m++) {
    const date = D.addMonths(start, m), paid = m < s.done, next = m === s.done && s.left > 0;
    const tag = [m === months - 1 ? 'آخر قسط' : '', m === turn - 1 ? (s.collected ? '💰 اتقبضت' : '💰 دورك') : ''].filter(Boolean).join(' · ');
    rows.push(`<div class="item sch ${paid ? 'ok' : next ? 'nx' : ''}"><span class="ic">${paid ? '✅' : next ? '⏳' : '▫️'}</span><span class="grow"><span class="t">${esc(fmtDayY(date))}</span><span class="s">${paid ? 'اتدفع' : next ? 'القسط الجاي' : 'لسه'}${tag ? ' · ' + tag : ''}</span></span><span class="num ${paid ? 'in' : ''}">${money(j.monthly, { dec: 0 })}</span></div>`);
  }
  return `
  <section class="hero slim"><div class="mini three"><div><span>اتدفع</span><b class="num">${money(s.paid, { dec: 0 })}</b></div><div><span>الباقي</span><b class="num">${money(s.left, { dec: 0 })}</b></div><div><span>فاضل</span><b class="num">${s.left ? monthsAr(s.leftMonths) : '—'}</b></div></div></section>
  <section class="card jam">
    <div class="jbar"><i style="width:${pct}%"></i></div>
    <p class="muted small jline">${money(j.monthly, { dec: 0 })} × ${months} شهر = ${money(s.total, { dec: 0 })}</p>
    <p class="muted small jline">${s.left ? `القسط الجاي: ${esc(fmtDayY(s.nextDate))}` : '✅ خلّصت الأقساط'} · آخر قسط: ${esc(fmtDayY(lastD))}</p>
    <p class="muted small jline">${when}${s.collected ? '' : ` · هتقبض ${money(s.collectAmount, { dec: 0 })}`}</p>
    <div class="row gap">${s.left ? `<button class="btn pri grow" id="jpay">💸 ادفع قسط</button>` : ''}${s.collected ? '' : `<button class="btn grow" id="jcol">💰 قبضت</button>`}</div>
  </section>
  <section class="card"><div class="ch"><h2>📆 جدول الأقساط</h2><small class="muted">${s.done} من ${months} اتدفعوا</small></div>${rows.join('')}</section>`;
}
function bindJamiaBody(el, j) {
  el.querySelector('#jedit')?.addEventListener('click', () => F.jamiaSheet(j));
  el.querySelector('#jpay')?.addEventListener('click', () => F.jamiaMove(j, 'pay'));
  el.querySelector('#jcol')?.addEventListener('click', () => F.jamiaMove(j, 'collect'));
  el.querySelectorAll('[data-txn]').forEach((b) => (b.onclick = () => F.txnSheet(D.get(b.dataset.txn))));
}
// opens over the obligations page, so it does not depend on any page change
function jamiaDetailSheet(j) {
  openSheet(`<h3>🤝 ${esc(j.name)}</h3><div class="jamsheet">${jamiaBodyHTML(j)}</div><button class="btn full" id="jedit">✏️ تعديل الجمعية</button>`, (s) => bindJamiaBody(s, j));
}
// the same page, when it is opened by address (#jamia)
export function jamiaView(root) {
  const j = D.get(sessionStorage.getItem('bitna_jamid'));
  if (!j || j.type !== 'jamia' || j.deleted) { location.hash = '#obligations'; return; }
  root.innerHTML = `${top(esc(j.name), { back: '#obligations', actions: `<button class="ib" id="jedit" aria-label="تعديل">${ico('note')}</button>` })}${jamiaBodyHTML(j)}`;
  bindJamiaBody(root, j);
  bindLists(root);
}

// ================= BUDGETS =================
export function budgets(root) {
  const kind = sessionStorage.getItem('bitna_catkind') === 'income' ? 'income' : 'expense';
  const c = D.cycle();
  const exp = D.txns().filter((t) => D.isSpend(t) && D.inRange(t, D.iso(c.start), D.iso(c.end)));
  const spent = D.withSubs(new Map(D.byCategory(exp.filter((t) => !t.noBudget))));
  const row = (x, label, cls = '') => {
    const v = spent.get(x.id) || 0;
    const pct = x.budget ? Math.min(100, (v / x.budget) * 100) : 0;
    return `<button class="item col ${cls}" data-cat="${x.id}"><span class="row"><span class="ic ${tone(x)}">${glyph(x)}</span><span class="grow t">${esc(label)}</span><span class="num">${money(v, { dec: 0 })}${x.budget ? ` <small class="muted">/ ${money(x.budget, { dec: 0 })}</small>` : ''}</span></span>${x.budget ? `<span class="track"><i class="${v > x.budget ? 'over' : 'bud'}" style="width:${pct}%"></i></span><span class="s">${v > x.budget ? `زيادة ${money(v - x.budget, { dec: 0 })}` : `باقي ${money(x.budget - v, { dec: 0 })}`}</span>` : ''}</button>`;
  };
  const tree = (kind, draw) => {
    const groups = new Map();
    for (const x of D.categories(kind)) {
      const [main, sub] = D.splitCat(x.name);
      if (!groups.has(main)) groups.set(main, { own: null, subs: [] });
      if (sub) groups.get(main).subs.push([x, sub]); else groups.get(main).own = x;
    }
    return [...groups.entries()].map(([main, g]) => `<div class="tree">${g.own ? draw(g.own, word(main, g.own.ar), 'main') : `<div class="item main"><span class="grow t">${esc(word(main))}</span></div>`}${g.subs.map(([x, sub]) => draw(x, word(sub, x.ar), 'subcat')).join('')}</div>`).join('');
  };
  const plain = (x, label, cls) => `<button class="item ${cls}" data-cat="${x.id}"><span class="ic ${tone(x)}">${glyph(x)}</span><span class="grow t">${esc(label)}</span></button>`;
  const tb = D.sum(D.categories('expense').map((x) => x.budget));
  root.innerHTML = `
  ${top('البنود والميزانيات', { back: true, actions: `<button class="ib pri" id="add" aria-label="إضافة">${ico('plus')}</button>` })}
  <div class="seg">${[['expense', 'مصروف'], ['income', 'دخل']].map(([k, v]) => `<button data-kind="${k}" class="${k === kind ? 'on' : ''}">${v}</button>`).join('')}</div>
  ${kind === 'income' ? `<p class="muted sub">اضغط على أي بند عشان تعدّله · دوسة مطوّلة: تعديل / نقل / مسح</p>
  <div id="cb"></div>` : `<p class="muted sub">الدورة: ${fmtDay(c.start)} – ${fmtDay(c.end)} · اضغط على أي بند عشان تحطله ميزانية</p>
  <section class="card"><div class="ch"><h2>ميزانية الشهر كله</h2></div>
    ${budgetBox(D.monthBudget())}
    <form id="mb" class="row gap"><input name="monthBudget" inputmode="decimal" placeholder="اكتب الحد (سيبه فاضي عشان تلغيه)" value="${D.settings().budget || ''}"><button class="btn sm">حفظ</button></form>
  </section>
  ${tb ? `<section class="hero slim"><div class="mini"><div><span>الميزانية</span><b class="num">${money(tb, { dec: 0 })}</b></div><div><span>اتصرف</span><b class="num">${money(D.sum(exp.map((t) => t.amount)), { dec: 0 })}</b></div></div></section>` : ''}
  <div id="cb"></div>`}`;
  root.querySelectorAll('[data-kind]').forEach((b) => (b.onclick = () => { sessionStorage.setItem('bitna_catkind', b.dataset.kind); budgets(root); }));
  groupAll(root);
  if (kind === 'expense') root.querySelector('#mb').onsubmit = (e) => {
    e.preventDefault();
    const n = F.num(e.target.monthBudget.value);
    D.put({ ...D.settings(), type: 'settings', id: 'settings', budget: n > 0 ? n : null });
    toast(n > 0 ? 'اتحفظت الميزانية ✓' : 'اتلغت الميزانية');
    budgets(root);
  };
  root.querySelector('#add').onclick = () => F.categorySheet({ kind });
  F.categoryBrowser(root.querySelector('#cb'), kind, { spent, budgets: kind === 'expense', onChange: () => budgets(root) });
}

// ================= WISH =================
export function wish(root) {
  const who = spendWho();
  const si = D.spendInfo(who);
  root.innerHTML = `
  ${top('عايز أشتري', { back: true })}
  <p class="muted sub">اكتب سعر الحاجة وهنقولك تساوي كام يوم من المصروف اليومي (${who === 'all' ? 'الاتنين' : esc(who === 'shared' ? 'المشترك' : D.personName(who))}). تقدر تغيّر الشخص من الرئيسية.</p>
  <section class="card">
    <div class="amount"><input id="price" inputmode="decimal" placeholder="السعر" autofocus><span>${CUR}</span></div>
    <div id="res"></div>
  </section>`;
  const res = root.querySelector('#res');
  const calc = () => {
    const p = F.num(root.querySelector('#price').value);
    if (!(p > 0)) { res.innerHTML = `<p class="muted center">مصروفكم اليومي دلوقتي: <b class="num">${money(si.daily0, { dec: 0 })}</b> ${CUR}</p>`; return; }
    const days = si.daily0 > 0 ? p / si.daily0 : Infinity;
    const after = (si.liquid - si.obl - p) / si.days;
    res.innerHTML = `
      <div class="wish-big">${isFinite(days) ? (days < 1 ? 'أقل من يوم' : `<span class="num">${Math.round(days * 10) / 10}</span> يوم`) : '—'}</div>
      <p class="center">من مصروفكم اليومي (${money(si.daily0, { dec: 0 })} ${CUR})</p>
      <div class="mini dark"><div><span>من الفلوس المتاحة</span><b class="num">${si.liquid > 0 ? Math.round((p / si.liquid) * 100) : 0}%</b></div><div><span>المصروف اليومي بعدها</span><b class="num ${after < 0 ? 'out' : ''}">${money(after, { dec: 0 })}</b></div></div>
      <p class="center ${after < 0 ? 'bad' : 'muted'}">${after < 0 ? 'الفلوس مش هتكفي لحد القبض لو اشتريتها دلوقتي' : after < si.daily0 * 0.5 ? 'هتقلل مصروفكم اليومي للنص تقريباً، فكّر تأجلها لبعد القبض' : 'تمام، مش هتأثر كتير'}</p>`;
  };
  groupAll(root);
  root.querySelector('#price').addEventListener('input', calc);
  calc();
}


// Drag the handles to put the accounts in the order you like; OK keeps it.
function reorderAccounts() {
  if (D.isLimited()) { toast('للقراءة بس 👀'); return; }
  const accs = D.accounts().filter((a) => !a.archived);
  openSheet(`<div class="ch"><h3>ترتيب الحسابات</h3><button class="btn sm" id="az">أ ← ي</button></div>
    <p class="muted small">امسك ☰ واسحب الحساب لمكانه</p>
    <div class="list sortlist">${accs.map((a) => `<div class="sortrow" data-id="${a.id}">${accIcon(a)}<span class="grow t">${esc(a.name)}</span><span class="handle" aria-label="اسحب">☰</span></div>`).join('')}</div>
    <div class="row gap"><button class="btn grow" id="no">إلغاء</button><button class="btn pri grow" id="ok">تمام</button></div>`, (s) => {
    const list = s.querySelector('.sortlist');
    s.querySelector('#az').onclick = () => [...list.children].sort((x, y) => x.querySelector('.t').textContent.localeCompare(y.querySelector('.t').textContent, 'ar')).forEach((r) => list.appendChild(r));
    let drag = null;
    list.addEventListener('pointerdown', (e) => {
      const h = e.target.closest('.handle'); if (!h) return;
      drag = h.closest('.sortrow'); drag.classList.add('dragging'); h.setPointerCapture(e.pointerId); e.preventDefault();
    });
    list.addEventListener('pointermove', (e) => {
      if (!drag) return;
      for (const r of list.children) {
        if (r === drag) continue;
        const b = r.getBoundingClientRect();
        if (e.clientY > b.top && e.clientY < b.bottom) { list.insertBefore(drag, e.clientY < b.top + b.height / 2 ? r : r.nextSibling); break; }
      }
    });
    const end = () => { drag?.classList.remove('dragging'); drag = null; };
    list.addEventListener('pointerup', end); list.addEventListener('pointercancel', end);
    s.querySelector('#no').onclick = closeSheet;
    s.querySelector('#ok').onclick = async () => {
      const ids = [...list.children].map((r) => r.dataset.id);
      closeSheet();
      await D.putMany(ids.map((id, i) => ({ ...D.get(id), order: i + 1 })));
      toast('اتحفظ الترتيب ✅');
    };
  });
}


// ================= ICON PACKS =================
const PREVIEW = ['basket', 'bolt', 'fork', 'fuel', 'wifi', 'home', 'phone', 'smile', 'pill', 'car', 'gift', 'coin'];
export async function iconPacksView(root) {
  root.innerHTML = `${top('Icon Packs', { back: '#more' })}<p class="muted sub">اختار شكل الأيقونات اللي جنب البنود. بيتطبّق على كل التطبيق.</p><p class="muted center">...</p>`;
  const metas = (await import('./icons/index.js')).default;
  const packs = await Promise.all(metas.map((m) => import(`./icons/${m.id}.js`).then((x) => x.default).catch(() => null)));
  const card = (id, name, desc, svgOf) => `<section class="card packcard ${iconPack === id ? 'on' : ''}"><div class="ch"><div><h2 dir="auto">${esc(name)}</h2><small class="muted">${esc(desc)}</small></div><button class="btn sm ${iconPack === id ? '' : 'ghost'}" data-pack="${id}">${iconPack === id ? 'مستخدم ✓' : 'استخدم'}</button></div><div class="packrow">${PREVIEW.map((k) => `<span>${svgOf(k)}</span>`).join('')}</div></section>`;
  root.innerHTML = `${top('Icon Packs', { back: '#more' })}
  <p class="muted sub">اختار شكل الأيقونات اللي جنب البنود. بيتطبّق على كل التطبيق، وبيعيد تحميل الصفحة.${theme === 'classic' ? '<br><b>الشكل الأصلي (Classic) بيستخدم إيموجي، فاختار شكل تاني من الإعدادات عشان الأيقونات تظهر.</b>' : ''}</p>
  ${card('', 'الأصلي', 'خطوط بسيطة (الحالي)', builtinSvg)}
  ${metas.map((m, i) => (packs[i] ? card(m.id, m.name, m.desc, (k) => packSvg(packs[i], k)) : '')).join('')}
  <p class="muted small center" dir="ltr">Icons via Iconify: Lucide, Phosphor, Material Symbols, Fluent, Noto, Icon Park · Font Awesome Free, Twemoji, EmojiOne (CC BY)</p>`;
  root.querySelectorAll('[data-pack]').forEach((b) => (b.onclick = () => { if (b.dataset.pack !== iconPack) setIconPack(b.dataset.pack); }));
}

// ================= OUTINGS / TRIPS (bill split) =================
const AV = ['#0b5d4f', '#e2643c', '#2d7fd3', '#b4547a', '#f2a93b', '#7b5ea7', '#14a38b'];
const avColor = (id) => AV[[...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % AV.length];
const avatar = (m, big = false) => `<i class="tav${big ? ' big' : ''}" style="background:${m.id === 'me' ? '#0b5d4f' : avColor(m.id)}">${esc([...(m.name || '?')][0])}</i>`;
const TRIP_EMO = [[/عشا|غدا|فطار|اكل|أكل|مطعم|كافيه|قهو|بيتزا|برجر/, '🍽️'], [/بنزين|وقود|سولار/, '⛽'], [/فندق|شاليه|اوتيل|أوتيل|سكن|حجز/, '🏨'], [/اوبر|أوبر|تاكسي|مواصلات|طريق|تذكر|قطر|طيران/, '🚕'], [/سوبر|ماركت|مشتريات|بقال/, '🛒'], [/تذاكر|سينما|ملاهي|دخول|رحلة|غوص/, '🎟️'], [/هدي|هدايا/, '🎁']];
const tripEmoji = (name) => (TRIP_EMO.find(([re]) => re.test(name || '')) || [0, '🧾'])[1];
const netChip = (n) => { const r = Math.round(n); return r === 0 ? '<span class="tchip eq">✔ متساوي</span>' : r > 0 ? `<span class="tchip up">ليك ${money(r, { dec: 0 })}</span>` : `<span class="tchip down">عليك ${money(-r, { dec: 0 })}</span>`; };

export function tripsView(root) {
  const list = [...D.trips()].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const card = (t) => {
    const s = D.tripState(t), me = s.rows.find((r) => r.m.id === 'me');
    const [c1, c2] = [avColor(t.id), avColor(t.id + 'x')];
    return `<button class="tcard" data-trip="${t.id}" style="background:linear-gradient(135deg,${c1},${c2})">
      <span class="temo">🏖️</span><b class="tname">${esc(t.name)}</b>
      <span class="tmem">${(t.members || []).slice(0, 5).map((m) => avatar(m)).join('')}<small>${(t.members || []).length} أشخاص</small></span>
      <span class="tfoot"><span><small>إجمالي</small><b class="num">${money(s.total, { dec: 0 })}</b></span>${netChip(me ? me.net : 0)}</span></button>`;
  };
  root.innerHTML = `${top('الخروجات والرحلات 🏖️', { back: true })}
  ${list.map(card).join('') || '<section class="card"><p class="empty">مفيش خروجات لسه 🧳<br>دوس + وابدأ تقسّم مع صحابك</p></section>'}
  <button class="btn pri full" id="tradd">➕ خروجة جديدة</button>`;
  root.querySelector('#tradd').onclick = () => F.tripSheet();
  root.querySelectorAll('[data-trip]').forEach((b) => (b.onclick = () => { sessionStorage.setItem('bitna_tripid', b.dataset.trip); location.hash = 'trip'; }));
}

export function tripView(root) {
  const t = D.get(sessionStorage.getItem('bitna_tripid'));
  if (!t || t.type !== 'trip' || t.deleted) { location.hash = 'trips'; return; }
  const s = D.tripState(t), mem = (id) => (t.members || []).find((m) => m.id === id) || { id, name: '—' };
  const me = s.rows.find((r) => r.m.id === 'me') || { paid: 0, share: 0, net: 0 };
  const exps = [...s.exps].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const who = (e) => { const n = (e.shares || []).length; return n === (t.members || []).length ? `على الكل (${n})` : 'على ' + (e.shares || []).map((id) => esc(mem(id).name)).join(' و '); };
  const settled = t.settled || {}, doneN = s.pays.filter((p) => settled[p.from + '|' + p.to]).length;
  const net = Math.round(me.net);
  root.innerHTML = `${top(`🏖️ ${esc(t.name)}`, { back: '#trips', actions: '<button class="ib wide" id="tredit"><b>✏️ تعديل</b></button>' })}
  <section class="hero tbig"><small>${net === 0 ? 'إنت متساوي مع الكل' : net > 0 ? '🤝 هيرجعلك' : '💸 عليك تدفع'}</small><b class="num">${net === 0 ? '✔' : money(Math.abs(net), { dec: 0 })}</b>
    <div class="mini three"><div><span>إجمالي الخروجة</span><b class="num">${money(s.total, { dec: 0 })}</b></div><div><span>نصيبك</span><b class="num">${money(me.share, { dec: 0 })}</b></div><div><span>دفعت</span><b class="num">${money(me.paid, { dec: 0 })}</b></div></div></section>
  ${exps.length ? `<div class="tpeople">${s.rows.map((r) => `<div>${avatar(r.m, true)}<b>${esc(r.m.name)}</b>${netChip(r.net)}</div>`).join('')}</div>` : ''}
  <section class="card"><div class="ch"><h2>🧾 المصاريف</h2><button class="btn sm pri" id="teadd">+ مصروف</button></div>
    ${exps.map((e) => `<button class="item" data-te="${e.id}"><span class="ic">${tripEmoji(e.name)}</span><span class="grow"><span class="t">${esc(e.name)}</span><span class="s">${avatar(mem(e.paidBy))} دفع ${esc(mem(e.paidBy).name)} · ${who(e)}</span></span><b class="num">${money(e.amount, { dec: 0 })}</b></button>`).join('') || '<p class="empty">ضيف أول مصروف 🍽️</p>'}</section>
  ${exps.length ? `<section class="card"><div class="ch"><h2>🏁 التسوية</h2><small class="muted">${s.pays.length ? `${doneN} من ${s.pays.length} اتسدّدوا` : 'أقل عدد تحويلات'}</small></div>
    ${s.pays.length ? `<div class="jbar"><i style="width:${(doneN / s.pays.length) * 100}%"></i></div>` : ''}
    ${s.pays.map((p) => { const k = p.from + '|' + p.to, ok = !!settled[k]; return `<div class="tpay ${ok ? 'ok' : ''}"><span class="who">${avatar(mem(p.from))}<b>${esc(mem(p.from).name)}</b></span><span class="arrow">➜</span><span class="who">${avatar(mem(p.to))}<b>${esc(mem(p.to).name)}</b></span><b class="num amt">${money(p.amount, { dec: 0 })}</b><button class="btn sm ${ok ? '' : 'pri'}" data-settle="${k}">${ok ? '↩️' : '✅'}</button></div>`; }).join('') || '<p class="empty">✔ الكل متساوي</p>'}</section>` : ''}`;
  root.querySelector('#tredit').onclick = () => F.tripSheet(t);
  root.querySelector('#teadd').onclick = () => F.tripExpSheet(t);
  root.querySelectorAll('[data-te]').forEach((b) => (b.onclick = () => F.tripExpSheet(t, D.get(b.dataset.te))));
  root.querySelectorAll('[data-settle]').forEach((b) => (b.onclick = () => { const k = b.dataset.settle, m = { ...(t.settled || {}) }; if (m[k]) delete m[k]; else m[k] = true; D.put({ ...t, settled: m }); }));
}
