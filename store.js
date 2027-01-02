import { encrypt, decrypt } from './crypto.js';
import { word, cleanName } from './i18n.js';

let backend, hid, key;
const items = new Map();
const listeners = new Set();
let cache = null;
let queue = Promise.resolve();
export const S = { me: 'p1', email: '', household: null, backend: null, onError: () => {} };

export const onChange = (f) => listeners.add(f);
let tmr;
function emit() {
  cache = null;
  clearTimeout(tmr);
  tmr = setTimeout(() => listeners.forEach((f) => f()), 20);
}

export function connect(b, h, k) {
  backend = b; hid = h.id; key = k;
  S.backend = b; S.household = h;
  return new Promise((res) => {
    let first = true;
    backend.subscribe(hid, (changes, full) => {
      queue = queue.then(async () => {
        if (full) items.clear();
        for (const ch of changes) {
          if (!ch.data) { items.delete(ch.id); continue; }
          try {
            const o = await decrypt(key, ch.data);
            o.id = ch.id;
            items.set(ch.id, o);
          } catch (e) { console.warn('could not decrypt', ch.id); }
        }
        emit();
        if (first) { first = false; res(); }
      });
    });
  });
}

export const settled = () => queue;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

async function packed(o) {
  const { id, ...rest } = o;
  return { ...(await encrypt(key, rest)), v: 1 };
}
export async function put(o) {
  o = { ...o };
  if (!o.id) o.id = uid();
  o.updatedAt = Date.now();
  o.updatedBy = S.me;
  items.set(o.id, o);
  emit();
  const data = await packed(o);
  Promise.resolve(backend.put(hid, o.id, data)).catch((e) => S.onError(e));
  return o;
}
export async function putMany(list, onProgress) {
  const out = [];
  let i = 0;
  for (let o of list) {
    o = { ...o };
    if (!o.id) o.id = uid();
    o.updatedAt = Date.now();
    o.updatedBy = S.me;
    items.set(o.id, o);
    out.push({ id: o.id, data: await packed(o) });
    if (onProgress && ++i % 200 === 0) onProgress(i);
  }
  emit();
  await backend.putMany(hid, out);
}
export async function removeMany(ids) {
  ids.forEach((id) => items.delete(id));
  emit();
  await backend.delMany(hid, ids);
}
export function remove(id) {
  items.delete(id);
  emit();
  Promise.resolve(backend.del(hid, id)).catch((e) => S.onError(e));
}
export const get = (id) => items.get(id);
export const all = (type) => [...items.values()].filter((o) => o.type === type);
export const allItems = () => [...items.values()];

// ---------- domain ----------
export const KINDS = {
  cash: { label: 'كاش', icon: '💵' },
  bank: { label: 'بنك', icon: '🏦' },
  wallet: { label: 'محفظة موبايل', icon: '📱' },
  credit: { label: 'كريدت', icon: '💳' },
  savings: { label: 'توفير / شهادات', icon: '🐷' },
};

export const DEFAULT_CATS = [
  ['أكل وبقالة', '🛒'], ['مطاعم وكافيهات', '☕'], ['مواصلات وبنزين', '⛽'], ['فواتير ومرافق', '💡'],
  ['إيجار وسكن', '🏠'], ['صحة ودوا', '💊'], ['لبس', '👕'], ['خروج وترفيه', '🎬'], ['هدايا ومناسبات', '🎁'],
  ['تعليم', '📚'], ['بيت وصيانة', '🛠️'], ['أقساط وجمعيات', '📅'], ['سفر وإجازات', '✈️'], ['تانية', '📦'],
].map(([name, icon]) => ({ type: 'category', kind: 'expense', name, icon }));
export const DEFAULT_INCOME_CATS = [['مرتب', '💼'], ['شغل إضافي', '💰'], ['هدية', '🎁'], ['تانية', '➕']]
  .map(([name, icon]) => ({ type: 'category', kind: 'income', name, icon }));

export function settings() {
  return get('settings') || { type: 'settings', people: [{ id: 'p1', name: 'أنا' }, { id: 'p2', name: 'شريكي' }], payday: 1 };
}
export const people = () => settings().people;
// A "viewer" partner (limited): free to change their own accounts and the movements on them, everything else is read-only.
// This is a lock on the app, not security: anyone holding the sync key can still write the data directly.
// one-person mode (the default now): everything is mine, no "Asmaa / shared" pickers. Turn it off in settings to bring the two-person version back.
export const solo = () => settings().solo !== false;
export const isLimited = () => !!people().find((p) => p.id === S.me)?.limited;
export const canEditAccount = (a) => !isLimited() || (a?.owner === S.me);
export const canEditTxn = (t) => !isLimited() || [t.accountId, t.toAccountId].filter(Boolean).every((id) => get(id)?.owner === S.me);
export function personName(id) {
  if (id === 'both' || id === 'shared') return 'الاتنين';
  return people().find((p) => p.id === id)?.name || '—';
}
export const accounts = () => all('account').filter((a) => !a.deleted).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'ar'));
export const txns = () => all('txn');
export const categories = (kind) => all('category').filter((c) => !c.deleted && (!kind || c.kind === kind)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const tasks = () => all('task');

// A sub-category is stored as "Main - Sub"; the main one as "Main".
export const CAT_SEP = ' - ';
export const splitCat = (name) => { const i = name.indexOf(CAT_SEP); return i < 0 ? [name, ''] : [name.slice(0, i), name.slice(i + CAT_SEP.length)]; };
const EMOJI = /\p{Extended_Pictographic}️?/u;
// for matching names: "My Home 🏡" is the same as "my home"
export const normName = (s) => cleanName(s).replace(/\p{Extended_Pictographic}|️|‍/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

const ICON_WORDS = [
  [/car ?wash/, '🧽'], [/gasoline|petrol|fuel|بنزين/, '⛽'], [/licen[cs]e|رخص/, '🪪'], [/spare|قطع غيار/, '⚙️'], [/garage|parking|جراج/, '🅿️'], [/maint|repair|صيانة/, '🛠️'], [/guard|حارس|بواب/, '💂'],
  [/water|مياه|ماية/, '💧'], [/electric|كهربا/, '💡'], [/\bgas\b|غاز/, '🔥'], [/internet|wifi|نت/, '🌐'], [/iptv|\btv\b/, '📺'], [/phone|mobile|موبايل|تليفون/, '📱'], [/membership|subscri|\bapp/, '📲'],
  [/cafe|coffee|كافيه|قهوة/, '☕'], [/grocer|بقالة|سوبر/, '🛒'], [/food|restaurant|مطعم|أكل/, '🍔'], [/haircut|حلاق/, '✂️'], [/iqos|vape|smok|سجاير/, '💨'], [/install|قسط|أقساط/, '📅'], [/amazon|امازون/, '📦'],
  [/uniform|cloth|لبس|هدوم/, '👕'], [/school|مدرس/, '🏫'], [/nursery|حضانة/, '🧸'], [/station|ادوات/, '✏️'], [/educat|تعليم/, '🎓'],
  [/medicine|drug|دوا/, '💊'], [/doctor|checkup|دكتور|كشف/, '🩺'], [/hospital|medical|مستشفى|صحة/, '🏥'],
  [/uber|taxi|تاكسي|اوبر/, '🚕'], [/\bbus\b|باص|transport|مواصلات/, '🚌'], [/rail|train|قطر|مترو/, '🚆'], [/air|flight|طيران/, '✈️'],
  [/gold|دهب|ذهب/, '🪙'], [/birthday|عيد ميلاد/, '🎂'], [/gift|eid|هدية|عيدية/, '🎁'], [/lend|loan|سلف/, '🤝'], [/entertain|خروج|ترفيه/, '🎬'], [/golf/, '⛳'],
  [/salary|bonus|مرتب/, '💰'], [/invest|stock|fund|future|deposit|استثمار/, '📈'], [/solar|شمس/, '☀️'], [/rent|accommodation|home|إيجار|سكن|بيت/, '🏠'],
  [/car|opel|chevrolet|عربية/, '🚗'], [/pocket|expense|مصروف/, '💵'], [/stuff|buy|حاجات|مشتريات/, '🛍️'], [/service|خدمات/, '🧰'], [/accessor/, '🧢'], [/income|دخل/, '💵'], [/personal|شخصي/, '👤'],
];
// an emoji written in the name wins, then a picture guessed from the words
export const iconFor = (name) => name.match(EMOJI)?.[0] || ICON_WORDS.find(([re]) => re.test(name.toLowerCase()))?.[1] || '';

export function catName(c) {
  if (!c) return '';
  const [main, sub] = splitCat(c.name);
  const parent = sub ? all('category').find((x) => x.kind === c.kind && !x.deleted && x.name === main) : c;
  const head = word(main, parent?.ar);
  return sub ? head + CAT_SEP + word(sub, c.ar) : head;
}

// The categories the app started with make way once the household has its own.
export function cleanOldCategories() {
  for (const [kind, defaults] of [['expense', DEFAULT_CATS], ['income', DEFAULT_INCOME_CATS]]) {
    const list = categories(kind);
    const names = new Set(defaults.map((c) => c.name));
    const old = list.filter((c) => /^cat-[ei]\d+$/.test(c.id) && names.has(c.name) && !c.budget);
    // soft delete: movements already filed under them keep their name
    if (old.length && list.some((c) => !old.includes(c) && c.name.includes(CAT_SEP))) for (const c of old) put({ ...c, deleted: true });
  }
}

// adds what was spent under sub-categories to their main category
export function withSubs(map) {
  const out = new Map(map);
  for (const c of categories('expense')) {
    const [main, sub] = splitCat(c.name);
    const parent = sub && map.get(c.id) ? categories('expense').find((x) => x.name === main) : null;
    if (parent) out.set(parent.id, (out.get(parent.id) || 0) + map.get(c.id));
  }
  return out;
}
export const obligations = () => all('obligation');
// A loan (سلفة): money lent out of an account. Not an expense; it stays visible until paid back into an account.
export const loans = () => all('loan');
// A jamia (rotating savings club): a monthly instalment, a number of months and the month you collect.
// Payments and the collection are ordinary movements tagged with jamiaId.
// Instalment companies (Aman, Valu...) with a credit limit, and the purchases split over months with them.
// outings / trips: who paid what, who shared each item, who owes whom
export const trips = () => all('trip').filter((t) => !t.deleted);
export const tripExps = (id) => all('tripexp').filter((e) => e.tripId === id && !e.deleted);
export function tripState(trip) {
  const ms = trip.members || [], exps = tripExps(trip.id);
  const by = new Map(ms.map((m) => [m.id, { m, paid: 0, share: 0 }]));
  let total = 0;
  for (const e of exps) {
    const amt = +e.amount || 0; total += amt;
    if (by.has(e.paidBy)) by.get(e.paidBy).paid += amt;
    const sh = (e.shares || []).filter((id) => by.has(id));
    for (const id of sh) by.get(id).share += amt / sh.length;
  }
  const rows = [...by.values()].map((r) => ({ ...r, net: r.paid - r.share }));
  // settle with the fewest transfers: the biggest debtor pays the biggest creditor
  const cred = rows.filter((r) => r.net > 0.5).map((r) => ({ id: r.m.id, v: r.net })).sort((a, b) => b.v - a.v);
  const debt = rows.filter((r) => r.net < -0.5).map((r) => ({ id: r.m.id, v: -r.net })).sort((a, b) => b.v - a.v);
  const pays = [];
  while (cred.length && debt.length) {
    const c = cred[0], d = debt[0], x = Math.min(c.v, d.v);
    pays.push({ from: d.id, to: c.id, amount: x });
    c.v -= x; d.v -= x;
    if (c.v < 0.5) cred.shift();
    if (d.v < 0.5) debt.shift();
  }
  return { total, rows, pays, exps };
}
export const instCos = () => all('instco').filter((c) => !c.deleted);
export const instPlans = () => all('instplan').filter((p) => !p.deleted);
export function instState(p) {
  const pays = txns().filter((t) => t.instId === p.id && !t.deleted && t.kind === 'expense' && !t.instDown);
  const price = +p.price || 0, fee = +p.fee || 0, down = +p.down || 0, months = Math.max(1, +p.months || 1);
  const total = price + fee, financed = Math.max(0, total - down), monthly = financed / months;
  const paidInst = sum(pays.map((t) => t.amount)), left = Math.max(0, financed - paidInst);
  const done = monthly ? Math.floor(paidInst / monthly + 1e-6) : months;
  const start = p.start || today();
  return { total, financed, monthly, paid: down + paidInst, left, done, leftMonths: monthly ? Math.ceil(left / monthly - 1e-6) : 0, nextDate: left > 0.5 ? addMonths(start, done) : '', pays, months };
}
export const instCoState = (co) => {
  const plans = instPlans().filter((p) => p.coId === co.id), sts = plans.map(instState);
  const used = sum(sts.map((x) => x.left));
  return { plans, used, avail: (+co.limit || 0) - used };
};
// instalments that fall due inside a cycle and are not paid yet
export function pendingInstallments(c, who = 'all') {
  const out = [];
  for (const p of instPlans()) {
    const owner = p.personId === 'both' ? 'shared' : (p.personId || 'shared');
    if (who !== 'all' && owner !== who) continue;
    const st = instState(p);
    for (let k = st.done, left = st.left; k < st.months && left > 0.5; k++) {
      const date = addMonths(p.start || today(), k);
      if (parseISO(date) > c.end) break;
      const amount = Math.min(st.monthly, left); left -= amount;
      out.push({ p, date, amount });
    }
  }
  return out;
}
export const jamias = () => all('jamia').filter((j) => !j.deleted);
export const addMonths = (s, n) => { const d = parseISO(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
export function jamiaState(j) {
  const mine = txns().filter((t) => t.jamiaId === j.id && !t.deleted);
  const pays = mine.filter((t) => t.kind === 'expense'), col = mine.find((t) => t.kind === 'income');
  const monthly = +j.monthly || 0, months = +j.months || 0, total = monthly * months;
  const paid = (+j.prePaid || 0) + sum(pays.map((t) => t.amount)), left = Math.max(0, total - paid);
  const done = monthly ? Math.floor(paid / monthly + 1e-9) : 0;
  const start = j.start || today();
  const turn = Math.min(Math.max(1, +j.turn || 1), months || 1);
  const collectDate = addMonths(start, turn - 1);
  const t0 = new Date(), c0 = parseISO(collectDate);
  return { total, paid, left, done, leftMonths: monthly ? Math.ceil(left / monthly - 1e-9) : 0, nextDate: left > 0 ? addMonths(start, done) : '', collectDate, collectAmount: +j.collect || total, collected: !!col || !!j.collectedPre, collectedOn: col?.date || j.collectedOn || '', monthsToCollect: Math.max(0, (c0.getFullYear() - t0.getFullYear()) * 12 + c0.getMonth() - t0.getMonth()), pays };
}
export const loansOut = () => sum(loans().filter((l) => !l.repaid && l.dir !== 'in').map((l) => l.amount));
export const loansIn = () => sum(loans().filter((l) => !l.repaid && l.dir === 'in').map((l) => l.amount));
export const isLiquid = (a) => !a.excluded && (a.inSpend ?? ['cash', 'bank', 'wallet'].includes(a.kind));

// money that went out for something: an expense, or a transfer you gave a category (e.g. household money sent to someone)
export const isSpend = (t) => t.kind === 'expense' || (t.kind === 'transfer' && !!t.categoryId);
export const sum = (arr) => arr.reduce((s, x) => s + (+x || 0), 0);

function computed() {
  if (cache) return cache;
  const bal = new Map();
  for (const a of all('account')) bal.set(a.id, +a.opening || 0);
  for (const t of txns()) {
    if (t.noBalance) continue;
    const amt = +t.amount || 0;
    if (t.kind === 'expense') bal.set(t.accountId, (bal.get(t.accountId) || 0) - amt);
    else if (t.kind === 'income') bal.set(t.accountId, (bal.get(t.accountId) || 0) + amt);
    else if (t.kind === 'transfer') {
      bal.set(t.accountId, (bal.get(t.accountId) || 0) - amt);
      bal.set(t.toAccountId, (bal.get(t.toAccountId) || 0) + amt);
    }
  }
  for (const l of loans()) {
    const amt = +l.amount || 0;
    const sg = l.dir === 'in' ? 1 : -1; // lent out (default) takes money from the account; borrowed puts money in
    // no account = an old loan that never touched any balance of yours
    if (l.accountId) bal.set(l.accountId, (bal.get(l.accountId) || 0) + sg * amt);
    if (l.repaid) { const to = l.repaidAccountId ?? l.accountId; if (to) bal.set(to, (bal.get(to) || 0) - sg * amt); }
  }
  const places = new Set(), lists = new Set();
  for (const t of txns()) if (t.place) places.add(t.place);
  for (const t of tasks()) { if (t.place) places.add(t.place); if (t.list) lists.add(t.list); }
  cache = { bal, places: [...places].sort(), lists: [...lists].sort() };
  return cache;
}
export const balance = (a) => computed().bal.get(typeof a === 'string' ? a : a.id) || 0;
export const knownPlaces = () => computed().places;
export const knownLists = () => computed().lists;

// ---------- dates ----------
const z = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const daysBetween = (a, b) => Math.round((parseISO(iso(b)) - parseISO(iso(a))) / 864e5);
const dayInMonth = (y, m, day) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
export const today = () => iso(new Date());
// HH:MM right now, for a payment made today (a back-dated one has no known time)
export const timeFor = (date) => { if (date && date !== today()) return ''; const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };

export function payday(personId) {
  const p = people().find((x) => x.id === personId);
  return +(p?.payday) || +settings().payday || 1;
}

export function cycle(ref = new Date(), personId) {
  const pd = payday(personId);
  const t = parseISO(iso(ref));
  let start = dayInMonth(t.getFullYear(), t.getMonth(), pd);
  if (start > t) start = dayInMonth(t.getFullYear(), t.getMonth() - 1, pd);
  const next = dayInMonth(start.getFullYear(), start.getMonth() + 1, pd);
  return { start, next, end: addDays(next, -1) };
}

export function occurrences(o, a, b) {
  const res = [];
  if (o.freq === 'weekly') {
    let d = new Date(a);
    while (d.getDay() !== +o.day) d = addDays(d, 1);
    for (; d <= b; d = addDays(d, 7)) res.push(iso(d));
  } else {
    const y = a.getFullYear(), m = a.getMonth();
    for (let i = 0; i < 14; i++) {
      const d = dayInMonth(y, m + i, +o.day || 1);
      if (d > b) break;
      if (d >= a) res.push(iso(d));
    }
  }
  // dues before the "obligations start from" date were paid before the app, so they are not tracked
  const from = settings().oblFrom;
  return from ? res.filter((d) => d >= from) : res;
}

// Whose pocket an obligation comes out of: the owner of the account it is usually paid from.
export function obligationOwner(o) {
  const a = get(o.accountId);
  if (a) return a.owner || 'shared';
  return o.personId === 'both' ? 'shared' : o.personId || 'shared';
}

// One due date of an obligation: how much was paid for it, and what is left.
// paid[date] closes it; part[date] lists every payment made towards it.
// variable bills (electricity, water, gas...): each bill has its own amount per month, entered whenever it is known
export function billsOf(o, date) {
  const names = o.bills || [], amts = o.billAmts?.[(date || '').slice(0, 7)] || {};
  const list = names.map((n) => ({ name: n, amount: amts[n] === undefined || amts[n] === '' ? null : +amts[n] || 0 }));
  return { list, amount: sum(list.map((b) => b.amount || 0)), all: list.length > 0 && list.every((b) => b.amount !== null) };
}
export function dueState(o, date) {
  const ids = new Set([...(o.part?.[date] || []), o.paid?.[date]].filter(Boolean));
  const found = [...ids].map((id) => get(id)).filter((t) => t && !t.deleted);
  const paid = sum(found.map((t) => t.amount));
  if (o.bills?.length) {
    const b = billsOf(o, date), done = b.all && b.amount > 0 && paid >= b.amount;
    return { done, paid, left: done ? 0 : Math.max(0, b.amount - paid), count: found.length, bills: b };
  }
  const done = !!o.paid?.[date] || (paid > 0 && paid >= o.amount);
  return { done, paid: done && !found.length ? o.amount : paid, left: done ? 0 : o.amount - paid, count: found.length };
}

// Total, paid and left for every due date inside a pay cycle.
export function obligationTotals(c = cycle()) {
  const states = obligations().filter((o) => !o.paused).flatMap((o) => occurrences(o, c.start, c.end).map((d) => dueState(o, d)));
  const paid = sum(states.map((s) => s.paid));
  const left = sum(states.map((s) => s.left));
  // jamia and instalment-company instalments that fall due inside the cycle
  const extra = cycleInstalments(c);
  const xp = sum(extra.filter((x) => x.paid).map((x) => x.amount)), xl = sum(extra.filter((x) => !x.paid).map((x) => x.amount));
  return { total: paid + left + xp + xl, paid: paid + xp, left: left + xl };
}
export function cycleInstalments(c = cycle()) {
  const out = [], inCycle = (d) => { const x = parseISO(d); return x >= c.start && x <= c.end; };
  for (const j of jamias()) {
    const st = jamiaState(j), monthly = +j.monthly || 0;
    for (let k = 0; k < (+j.months || 0); k++) { const date = addMonths(j.start || today(), k); if (inCycle(date)) out.push({ kind: 'jamia', id: j.id, date, amount: monthly, paid: k < st.done }); }
  }
  for (const p of instPlans()) {
    const st = instState(p);
    for (let k = 0; k < st.months; k++) { const date = addMonths(p.start || today(), k); if (inCycle(date)) out.push({ kind: 'inst', id: p.id, date, amount: st.monthly, paid: k < st.done }); }
  }
  return out;
}

export function pendingObligations(c = cycle(), who = 'all') {
  const list = [];
  for (const o of obligations()) {
    if (o.paused) continue;
    if (who !== 'all' && obligationOwner(o) !== who) continue;
    for (const d of occurrences(o, c.start, c.end)) { const s = dueState(o, d); if (!s.done) list.push({ o, date: d, amount: s.left, paid: s.paid }); }
  }
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

// who: a person id (only the accounts that person holds), 'shared', or 'all'
export function spendInfo(who = 'all') {
  const c = cycle(new Date(), who === 'all' || who === 'shared' ? undefined : who);
  const td = today();
  const mine = accounts().filter((a) => !a.archived && !a.excluded && (who === 'all' || (a.owner || 'shared') === who));
  const liquidAccts = mine.filter(isLiquid);
  // what is owed on credit cards (any counted account in the red) comes off the money you can spend,
  // so it matches the net balance shown on the accounts page
  const debtAccts = mine.filter((a) => !isLiquid(a) && balance(a) < 0);
  const ids = new Set([...liquidAccts, ...debtAccts].map((a) => a.id));
  const liquid = sum([...liquidAccts, ...debtAccts].map(balance));
  const spentToday = sum(txns().filter((t) => t.kind === 'expense' && t.date === td && ids.has(t.accountId) && !t.obligationId && !t.jamiaId && !t.instId && !t.noBalance).map((t) => t.amount));
  // a bill paid from an account that is left out of the total is left out here too
  // a transfer to another account of yours that is counted too keeps the money spendable, so it takes nothing off
  const pending = pendingObligations(c, who).filter((p) => !get(p.o.accountId)?.excluded && !(p.o.toAccountId && ids.has(p.o.toAccountId)));
  const obl = sum(pending.map((p) => p.amount)) + sum(pendingInstallments(c, who).map((x) => x.amount));
  const days = Math.max(1, daysBetween(new Date(), c.next));
  const daily0 = (liquid + spentToday - obl) / days;
  return { who, liquid, obl, days, daily0, spentToday, left: daily0 - spentToday, cycle: c, pending, hasAccounts: liquidAccts.length > 0 };
}

// The limit for all expenses together, over the current payday-to-payday cycle.
export function monthBudget() {
  const limit = +settings().budget || 0;
  if (!limit) return null;
  const c = cycle();
  const used = sum(txns().filter((t) => isSpend(t) && !t.noBudget && inRange(t, iso(c.start), iso(c.end))).map((t) => t.amount));
  const pct = (used / limit) * 100;
  return { limit, used, left: limit - used, pct, level: pct > 100 ? 2 : pct >= 80 ? 1 : 0 };
}

export function inRange(t, from, to) { return (!from || t.date >= from) && (!to || t.date <= to); }

export function byCategory(list) {
  const m = new Map();
  for (const t of list) m.set(t.categoryId || '', (m.get(t.categoryId || '') || 0) + (+t.amount || 0));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}
