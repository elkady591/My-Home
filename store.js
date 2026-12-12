import { encrypt, decrypt } from './crypto.js';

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
export function personName(id) {
  if (id === 'both' || id === 'shared') return 'الاتنين';
  return people().find((p) => p.id === id)?.name || '—';
}
export const accounts = () => all('account').filter((a) => !a.deleted).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'ar'));
export const txns = () => all('txn');
export const categories = (kind) => all('category').filter((c) => !c.deleted && (!kind || c.kind === kind)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const tasks = () => all('task');
export const obligations = () => all('obligation');
export const isLiquid = (a) => !a.excluded && (a.inSpend ?? ['cash', 'bank', 'wallet'].includes(a.kind));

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
  return res;
}

// Whose pocket an obligation comes out of: the owner of the account it is usually paid from.
export function obligationOwner(o) {
  const a = get(o.accountId);
  if (a) return a.owner || 'shared';
  return o.personId === 'both' ? 'shared' : o.personId || 'shared';
}

export function pendingObligations(c = cycle(), who = 'all') {
  const list = [];
  for (const o of obligations()) {
    if (o.paused) continue;
    if (who !== 'all' && obligationOwner(o) !== who) continue;
    for (const d of occurrences(o, c.start, c.end)) if (!o.paid?.[d]) list.push({ o, date: d });
  }
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

// who: a person id (only the accounts that person holds), 'shared', or 'all'
export function spendInfo(who = 'all') {
  const c = cycle(new Date(), who === 'all' || who === 'shared' ? undefined : who);
  const td = today();
  const liquidAccts = accounts().filter((a) => !a.archived && isLiquid(a) && (who === 'all' || (a.owner || 'shared') === who));
  const ids = new Set(liquidAccts.map((a) => a.id));
  const liquid = sum(liquidAccts.map(balance));
  const spentToday = sum(txns().filter((t) => t.kind === 'expense' && t.date === td && ids.has(t.accountId) && !t.obligationId && !t.noBalance).map((t) => t.amount));
  const pending = pendingObligations(c, who);
  const obl = sum(pending.map((p) => p.o.amount));
  const days = Math.max(1, daysBetween(new Date(), c.next));
  const daily0 = (liquid + spentToday - obl) / days;
  return { who, liquid, obl, days, daily0, spentToday, left: daily0 - spentToday, cycle: c, pending, hasAccounts: liquidAccts.length > 0 };
}

// The limit for all expenses together, over the current payday-to-payday cycle.
export function monthBudget() {
  const limit = +settings().budget || 0;
  if (!limit) return null;
  const c = cycle();
  const used = sum(txns().filter((t) => t.kind === 'expense' && !t.noBudget && inRange(t, iso(c.start), iso(c.end))).map((t) => t.amount));
  const pct = (used / limit) * 100;
  return { limit, used, left: limit - used, pct, level: pct > 100 ? 2 : pct >= 80 ? 1 : 0 };
}

export function inRange(t, from, to) { return (!from || t.date >= from) && (!to || t.date <= to); }

export function byCategory(list) {
  const m = new Map();
  for (const t of list) m.set(t.categoryId || '', (m.get(t.categoryId || '') || 0) + (+t.amount || 0));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}
