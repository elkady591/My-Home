// The look of the app, chosen per device: the original one, or one of three others
// that draw categories as line icons and lay out the home and report pages their own way.
import * as D from './store.js';
import { esc, money, setIcoResolver } from './ui.js';
import { word } from './i18n.js';

export const THEMES = { teal: 'زمردي', classic: 'الأصلي', circles: 'دواير', blocks: 'مكعبات', notebook: 'دفتر' };
const BAR = { teal: '#eef3f1', classic: '#1f3b57', circles: '#FBF7F0', blocks: '#f3f2f8', notebook: '#FDFCF7' };
export const MODES = { light: 'فاتح', dark: 'غامق', auto: 'زي التليفون' };
// the emerald look is the default; devices that picked another one before it existed move to it once
if (!localStorage.getItem('bitna_theme_v2')) { localStorage.setItem('bitna_theme', 'teal'); localStorage.setItem('bitna_theme_v2', '1'); }
const saved = localStorage.getItem('bitna_theme');
export const theme = THEMES[saved] ? saved : 'teal';
const plain = theme === 'classic';

document.documentElement.dataset.theme = theme;
const savedMode = localStorage.getItem('bitna_mode');
export let mode = MODES[savedMode] ? savedMode : 'auto';
const phoneDark = window.matchMedia('(prefers-color-scheme: dark)');
function applyMode() {
  const dark = mode === 'dark' || (mode === 'auto' && phoneDark.matches);
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#14141c' : BAR[theme]);
}
applyMode();
phoneDark.addEventListener('change', applyMode);

export function setMode(m) {
  mode = m;
  localStorage.setItem('bitna_mode', m);
  applyMode();
}

export function setTheme(t) {
  localStorage.setItem('bitna_theme', t);
  location.reload();
}

const P = {
  basket: 'M4 9h16l-1.5 10h-13zM8 9l3-5M16 9l-3-5M9 13v3M15 13v3',
  bolt: 'M13 3 5 13h6l-1 8 9-11h-6z',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 2 2 2s0-4 1-7z',
  wifi: 'M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0M9 17a4 4 0 0 1 6 0M12 20h.01',
  fuel: 'M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M4 21h11M5 10h9M14 8h3l2 3v6a1.5 1.5 0 0 1-3 0v-3h-2',
  cap: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v5',
  cup: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v3M12 3v3',
  fork: 'M7 3v6a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 2-3 5-2 9h2v9',
  health: 'M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 6a4.500 4.500 0 0 1 9 2.500c0 3.500-2 6.500-9 11.500zM7 12h3l1.500-3 2 5 1.500-2h2',
  pill: 'M5 13 13 5a4.240 4.240 0 0 1 6 6l-8 8a4.240 4.240 0 0 1-6-6zM9 9l6 6',
  car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v3M17 16v3M7.500 14h1M15.500 14h1',
  bus: 'M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v12H5zM5 11h14M8 17v3M16 17v3M8 14h.01M16 14h.01',
  plane: 'M10 4a1.500 1.500 0 0 1 3 0v5l8 5v2l-8-2.500V19l2 1.500V22l-3.500-1L8 22v-1.500L10 19v-5.500L2 16v-2l8-5z',
  wrench: 'M14 7a4 4 0 0 0 5 5l-9 9-4-4 9-9a4 4 0 0 1-1-1zM14 7a4 4 0 0 1 5-4l-3 3 2 3 3-3',
  home: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 6 7 4.500S10 2 12 7c2-5 5-4 5-2.500S15 7 12 7',
  shirt: 'M8 4 3 7l2 4 3-1v10h8V10l3 1 2-4-5-3c-1 3-7 3-8 0z',
  phone: 'M7 3h10v18H7zM11 18h2',
  tv: 'M3 6h18v12H3zM8 21h8M9 2l3 4 3-4',
  scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.500 7.500 20 18M8.500 16.500 20 6',
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M15 9c-2-2-6-1-6 1s6 2 6 4-4 3-6 1',
  money: 'M3 6h18v12H3zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 9v.01M18 15v.01',
  trend: 'M3 17 9 11l4 4 8-9M15 6h6v6',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 14c2 3 6 3 8 0M9 9h.01M15 9h.01',
  box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9',
  calendar: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  swap: 'M4 8h13l-3-3M20 16H7l3 3',
  star: 'M12 3l2.600 5.700 6.200.700-4.600 4.200 1.300 6.100L12 16.600l-5.500 3.100 1.300-6.100-4.600-4.200 6.200-.700z',
  tag: 'M4 4h8l8 8-8 8-8-8zM8.500 8.500h.01',
  swim: 'M3 17c2 1.500 4 1.500 6 0s4-1.500 6 0 4 1.500 6 0M3 21c2 1.500 4 1.500 6 0s4-1.500 6 0 4 1.500 6 0M8 13l4-4 3 2M15 6.500a1.500 1.500 0 1 0 0-.01',
  play: 'M4 20V10h6v10zM10 20v-6h6v6zM14 10V4h6v6zM4 20h16',
  plus: 'M12 5v14M5 12h14',
};
// the chosen icon pack (loaded once, on start); anything it lacks falls back to the built-in line icon
const packId = localStorage.getItem('bitna_iconpack') || '';
let PACK = null;
if (/^[a-z0-9-]+$/.test(packId)) { try { PACK = (await import(`./icons/${packId}.js`)).default; } catch { PACK = null; localStorage.removeItem('bitna_iconpack'); } }
export const iconPack = PACK ? packId : '';
// the app's own interface icons (tabs, rows, buttons) follow the pack too
if (PACK?.ui) setIcoResolver((n) => { const e = PACK.ui[n]; if (!e) return ''; const [w, body, h = w] = e; return `<svg class="i i-${n} pk" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`; });
// the pack's big list (for picking a category's own icon) is only loaded when a category uses one, or the picker opens
let XPACK = null, xLoading = null;
export const loadPackExtra = () => (XPACK ? Promise.resolve(XPACK) : PACK ? (xLoading ||= import(`./icons/x-${packId}.js`).then((m) => (XPACK = m.default)).catch(() => (XPACK = {}))) : Promise.resolve({}));
if (PACK && localStorage.getItem('bitna_ik')) await loadPackExtra();
export const xSvg = (e) => { const [w, body, h = w] = e; return `<svg class="g pk" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`; };
const ikSvg = (c) => {
  if (!c?.ik || !PACK) return '';
  if (!XPACK) { if (!xLoading) { localStorage.setItem('bitna_ik', '1'); loadPackExtra().then(() => window.dispatchEvent(new Event('xpack'))); } return ''; }
  return XPACK[c.ik] ? xSvg(XPACK[c.ik]) : '';
};
export function setIconPack(id) { if (id) localStorage.setItem('bitna_iconpack', id); else localStorage.removeItem('bitna_iconpack'); location.reload(); }
export const builtinSvg = (n) => `<svg class="g" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
export const packSvg = (pack, n) => { const e = pack?.icons[n]; if (!e) return builtinSvg(n); const [w, body, h = w] = e; return `<svg class="g pk" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`; };
const svg = (n) => packSvg(PACK, n);

// the words in a category's name decide its icon; its emoji is the next hint
const WORDS = [
  [/swim|pool|مسبح|سباحة|🏊/, 'swim'], [/kids? area|playground|play ?area|ملاهي|ألعاب|🎠|🎮/, 'play'],
  [/car ?wash|غسيل/, 'drop'], [/gasoline|petrol|fuel|بنزين|⛽/, 'fuel'], [/water|مياه|ماية|💧/, 'drop'], [/electric|كهربا|💡/, 'bolt'], [/\bgas\b|غاز|🔥/, 'flame'], [/internet|wifi|نت\b|🌐/, 'wifi'],
  [/maint|repair|garage|spare|accessor|service|صيانة|🛠|🔧|⚙|🅿|parking/, 'wrench'], [/cafe|coffee|كافيه|قهوة|مطاعم|☕/, 'cup'], [/food|restaurant|مطعم|🍔|🍽/, 'fork'], [/grocer|بقالة|أكل|🛒/, 'basket'],
  [/school|educat|nursery|station|تعليم|مدرس|حضانة|🎓|🏫|🧸|✏|📚/, 'cap'], [/medicine|drug|دوا|💊/, 'pill'], [/medical|doctor|hospital|checkup|علاج|صحة|دكتور|🏥|🩺|🔬/, 'health'],
  [/uniform|cloth|لبس|هدوم|👕|👔|👗/, 'shirt'], [/\bbus\b|باص|transport|مواصلات|uber|taxi|rail|train|🚌|🚕|🚖|🚆|🚀/, 'bus'], [/air|flight|طيران|سفر|✈/, 'plane'],
  [/car|opel|chevrolet|عربية|🚗|🚙|🚘|licen/, 'car'], [/iptv|\btv\b|entertain|ترفيه|خروج|🎬|📺/, 'tv'], [/phone|mobile|membership|\bapp|موبايل|تليفون|فواتير|📱|☎|📲|🧾/, 'phone'],
  [/haircut|حلاق|✂/, 'scissors'], [/install|قسط|أقساط|جمعي|📅/, 'calendar'], [/gift|eid|birthday|هدي|عيد|🎁|🎂|🧧/, 'gift'], [/gold|دهب|ذهب|🪙|💍|🧱/, 'coin'],
  [/invest|stock|fund|future|deposit|استثمار|وديعة|📈|📊|🏦/, 'trend'], [/salary|bonus|income|مرتب|دخل|شغل|💰|💵|💼/, 'money'], [/rent|home|accommodation|إيجار|سكن|بيت|🏠|🏡/, 'home'],
  [/kids|ولاد|👦|👶/, 'smile'], [/personal|asmaa|شخصي|👤|👩/, 'person'], [/stuff|buy|amazon|حاجات|🛍|📦|✨/, 'box'],
];
const pick = (s) => WORDS.find(([re]) => re.test(s))?.[1];
const glyphName = (c) => {
  const [main, sub] = D.splitCat(c.name);
  return pick((sub || main).toLowerCase()) || pick(c.icon || '') || pick(main.toLowerCase()) || 'tag';
};

// a transaction's own note can name its icon better than its category does ("Clothes" under a kids category)
export const glyphFor = (c, note) => (plain ? glyph(c) : svg0(pick((note || '').toLowerCase())) || glyph(c));
const svg0 = (n) => (n ? svg(n) : '');

// a category keeps the colour of its main category
export function tone(c) {
  if (plain) return '';
  const main = D.splitCat(c?.name || '')[0];
  let h = 0;
  for (const ch of main) h = (h * 31 + ch.codePointAt(0)) % 9973;
  return 'c' + ((h % 6) + 1);
}
export const glyph = (c) => (plain ? esc(c?.icon || '') : ikSvg(c) || svg(c ? glyphName(c) : 'box'));
// for the few icons that are not a category: a transfer, a bill, "most used"
export const mark = (emoji, name) => (plain ? emoji : svg(name));
export const badge = (c, fallback = '📦') => `<span class="ic ${tone(c)}">${c ? glyph(c) : mark(fallback, 'box')}</span>`;

// expenses added up by main category, biggest first
function byMain(list) {
  const cats = D.all('category');
  const m = new Map();
  for (const t of list) {
    const c = D.get(t.categoryId);
    if (!c && t.jamiaId) {
      // jamia instalments have no category of their own: give them their own tile
      const row = m.get('\u0000jam') || { c: null, jam: true, v: 0, ids: [], label: 'جمعيات' };
      row.v += +t.amount || 0; row.ids.push(t.id); m.set('\u0000jam', row);
      continue;
    }
    const [main] = D.splitCat(c?.name || '');
    const parent = c && (cats.find((x) => x.kind === 'expense' && !x.deleted && x.name === main) || c);
    const row = m.get(main) || { c: parent, v: 0, ids: [], label: main ? word(main, parent?.ar) : 'من غير تصنيف' };
    row.v += +t.amount || 0;
    row.ids.push(t.id);
    m.set(main, row);
  }
  return [...m.values()].sort((a, b) => b.v - a.v);
}
// the biggest few, the rest together
const top = (rows, n) => (rows.length <= n ? rows : [...rows.slice(0, n - 1), { c: null, label: 'تانية', v: D.sum(rows.slice(n - 1).map((r) => r.v)), ids: rows.slice(n - 1).flatMap((r) => r.ids) }]);

const amount = (v) => `<b class="num">${money(v, { dec: 0 })}</b>`;
const tiles = (rows) => `<div class="blocks n${rows.length}${rows.length >= 4 && rows.length % 2 === 0 ? ' lastwide' : ''}">${rows.map((r) => `<a href="#report" data-ids="${r.ids.join(',')}" data-label="${esc(r.label)}" class="blk ${r.c ? tone(r.c) : r.jam ? 'c3' : 'c0'}">${r.c ? glyph(r.c) : r.jam ? '<i class="jemo">🤝</i>' : svg('box')}<span>${esc(r.label)}</span>${amount(r.v)}</a>`).join('')}</div>`;

// what the chosen look adds to the home page, under the daily amount
export function homeBlock(cycleExpenses) {
  if (theme === 'circles') {
    const used = new Map();
    for (const t of D.txns()) if (t.kind === 'expense' && t.categoryId) used.set(t.categoryId, (used.get(t.categoryId) || 0) + 1);
    const cats = D.categories('expense');
    const often = [...cats].sort((a, b) => (used.get(b.id) || 0) - (used.get(a.id) || 0) || (D.splitCat(a.name)[1] ? 0 : 1) - (D.splitCat(b.name)[1] ? 0 : 1)).slice(0, 8);
    if (!often.length) return '';
    return `<h2 class="sect">سجّل بدوسة</h2><div class="quick">${often.map((c) => { const [main, sub] = D.splitCat(c.name); return `<button type="button" data-quick="${c.id}"><span class="ic ${tone(c)}">${glyph(c)}</span><small>${esc(word(sub || main, c.ar))}</small></button>`; }).join('')}</div>`;
  }
  if (theme === 'blocks' || theme === 'teal') {
    const rows = byMain(cycleExpenses);
    return rows.length ? tiles(rows) : '';
  }
  return '';
}

// and to the report
export function reportBlock(expenses) {
  const rows = byMain(expenses);
  const total = D.sum(rows.map((r) => r.v));
  if (!total) return '';
  if (theme === 'blocks' || theme === 'teal') return tiles(rows);
  if (theme !== 'circles') return '';
  const COLORS = ['#4A37A8', '#0F5C4A', '#E2643C', '#F2A93B', '#2D7FD3', '#B9B2A4'];
  const slices = top(rows, 6);
  let at = 0;
  const parts = slices.map((r, i) => `${COLORS[i]} ${(at / total) * 100}% ${((at += r.v) / total) * 100}%`);
  return `<section class="card donutbox"><div class="donut" style="background:conic-gradient(${parts.join(',')})"><div><span>صرف الفترة</span>${amount(total)}</div></div>
    <div class="legend">${slices.map((r, i) => `<div><i style="background:${COLORS[i]}"></i><span>${esc(r.label)}</span>${amount(r.v)}</div>`).join('')}</div></section>`;
}
