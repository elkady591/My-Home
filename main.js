import { localBackend, githubBackend, savedConnection } from './backends.js';
import * as C from './crypto.js';
import * as D from './store.js';
import * as V from './views.js';
import * as A from './admin.js';
import * as L from './lock.js';
import { startTranslation } from './i18n.js';
import './theme.js';
import { VERSION } from './version.js';
import { txnSheet, taskSheet, loanSheet, obligationSheet, jamiaSheet, jamiaMove, instPlanSheet, instCoSheet, tripSheet, tripExpSheet } from './forms.js';
import { esc, toast, formData, sheetOpen, closeSheet, chips, ico, chooseSheet } from './ui.js';

const app = document.getElementById('app');
const DEFAULT_REPO = 'my-home-data';
let backend;

function screen(html) {
  document.body.classList.add('gate');
  app.innerHTML = `<div class="gatebox"><img class="logo" src="icon.svg" alt=""><h1 class="brand" dir="ltr">My Home</h1>${html}<p class="appver" dir="ltr">v${VERSION}</p></div>`;
}

function makeBackend(mode) {
  const b = mode === 'github' ? githubBackend() : localBackend();
  b.onError = (e) => { console.error(e); toast('المزامنة: ' + e.message, 4000); };
  b.onStatus = (s) => { document.body.dataset.sync = s; };
  return b;
}

async function boot() {
  L.watchAway(forgotPin);
  if (L.hasPin() && (savedConnection() || localStorage.getItem('bitna_signed'))) await L.showLock(forgotPin);
  if (savedConnection()) backend = makeBackend('github');
  else if (localStorage.getItem('bitna_signed')) backend = makeBackend('local');
  else return welcomeScreen();
  afterSignIn();
}

function welcomeScreen() {
  screen(`
    <p class="lead">مهامكم ومشاويركم وفلوسكم في مكان واحد، بينكم انتم الاتنين.</p>
    <form id="gh" class="left" autocomplete="off">
      <div class="field"><label>مفتاح GitHub (Token)</label><input name="token" type="password" dir="ltr" placeholder="github_pat_..." required></div>
      <div class="field"><label>ريبو البيانات (Private)</label><input name="repo" dir="ltr" value="${DEFAULT_REPO}" required></div>
      <button class="btn pri full big">اتصل</button>
    </form>
    <p class="note">المفتاح بيتحفظ على الجهاز ده بس. بياناتكم بتتشفّر قبل ما تتحفظ على GitHub.</p>
    <button class="btn ghost full" id="demo">جرّب من غير اتصال</button>`);
  document.getElementById('gh').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true; btn.textContent = 'بيتصل...';
    try {
      backend = makeBackend('github');
      await backend.signIn(formData(e.target));
      afterSignIn();
    } catch (err) {
      toast(err.status || !/fetch/i.test(err.message) ? err.message : 'مفيش اتصال بالنت', 4500);
      btn.disabled = false; btn.textContent = 'اتصل';
    }
  };
  document.getElementById('demo').onclick = async () => {
    backend = makeBackend('local');
    await backend.signIn();
    afterSignIn();
  };
}

async function afterSignIn() {
  screen('<p class="muted">بيحمّل...</p>');
  let h;
  try { h = await backend.findHousehold(); }
  catch (e) {
    console.error(e);
    screen(`<p class="bad">مش قادر أقرا البيانات: ${esc(e.message)}</p><button class="btn pri full" id="re">جرّب تاني</button><button class="btn ghost full" id="out">خروج</button>`);
    document.getElementById('re').onclick = () => location.reload();
    document.getElementById('out').onclick = signOut;
    return;
  }
  if (!h) return setupScreen();
  const k = await C.loadKey(h.id);
  if (k && (await C.verifyKey(k, h.check))) return start(h, k);
  unlockScreen(h);
}

function setupScreen() {
  const pass = C.genPassphrase();
  screen(`
    <form id="setup" class="left">
      <h2>نجهّز بيتكم</h2>
      <div class="grid2"><div class="field"><label>اسمك</label><input name="me" required></div>
      <div class="field"><label>اسم شريكك</label><input name="partner" placeholder="مثلاً: سارة" required></div></div>
      <div class="field"><label>يوم القبض في الشهر</label><input name="payday" type="number" min="1" max="31" value="1"></div>
      <div class="field"><label>كلمة سر التشفير</label><div class="passbox"><input name="pass" value="${pass}" autocomplete="off" spellcheck="false" dir="ltr"><button type="button" class="btn sm" id="cp">نسخ</button></div>
        <p class="note">دي اللي بتقفل بياناتكم. <b>اكتبوها في مكان آمن</b>. شريكك هيحتاجها أول مرة يدخل. لو اتنست، البيانات مش هترجع.</p></div>
      <label class="check"><input type="checkbox" name="ok" required> كتبت كلمة السر في مكان آمن</label>
      <button class="btn pri full big">يلا نبدأ</button>
      <button type="button" class="btn ghost full" id="out">خروج</button>
    </form>`);
  document.getElementById('cp').onclick = async () => { try { await navigator.clipboard.writeText(document.querySelector('[name=pass]').value); toast('اتنسخت'); } catch { toast('انسخها يدوي'); } };
  document.getElementById('out').onclick = signOut;
  document.getElementById('setup').onsubmit = async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    if (d.pass.length < 10) { toast('كلمة السر لازم تبقى 10 حروف على الأقل'); return; }
    const btn = e.target.querySelector('button.pri');
    btn.disabled = true;
    try {
      const salt = C.randomSalt();
      const key = await C.deriveKey(d.pass, salt);
      const check = await C.makeCheck(key);
      const h = await backend.createHousehold({ salt, check });
      await C.saveKey(h.id, key);
      localStorage.setItem('bitna_me', 'p1');
      await start(h, key, () => D.putMany([
        { type: 'settings', id: 'settings', people: [{ id: 'p1', name: d.me }, { id: 'p2', name: d.partner }], payday: +d.payday || 1 },
        ...D.DEFAULT_CATS.map((c, i) => ({ ...c, id: 'cat-e' + i, order: i })),
        ...D.DEFAULT_INCOME_CATS.map((c, i) => ({ ...c, id: 'cat-i' + i, order: 100 + i })),
        { type: 'account', id: 'acc-cash1', name: 'كاش ' + d.me, kind: 'cash', owner: 'p1', opening: 0, order: 1 },
        { type: 'account', id: 'acc-cash2', name: 'كاش ' + d.partner, kind: 'cash', owner: 'p2', opening: 0, order: 2 },
      ]));
    } catch (err) {
      console.error(err);
      toast('حصلت مشكلة: ' + err.message);
      btn.disabled = false;
    }
  };
}

function unlockScreen(h) {
  screen(`
    <form id="ul" class="left">
      <h2>اكتب كلمة سر التشفير</h2>
      <p class="muted">نفس الكلمة اللي اتعملت أول مرة. هنفتكرها على الجهاز ده.</p>
      <div class="field"><input name="pass" autocomplete="off" spellcheck="false" dir="ltr" autofocus></div>
      <button class="btn pri full big">افتح</button>
      <button type="button" class="btn ghost full" id="out">خروج</button>
    </form>`);
  document.getElementById('out').onclick = signOut;
  document.getElementById('ul').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button.pri');
    btn.disabled = true; btn.textContent = 'بيفتح...';
    const key = await C.deriveKey(formData(e.target).pass, h.salt);
    if (!(await C.verifyKey(key, h.check))) { toast('كلمة السر غلط'); btn.disabled = false; btn.textContent = 'افتح'; return; }
    await C.saveKey(h.id, key);
    start(h, key);
  };
}

function whoScreen() {
  return new Promise((res) => {
    screen(`
      <form id="who" class="left">
        <h2>الموبايل ده بتاع مين؟</h2>
        <div class="field">${chips('me', D.people().map((p) => ({ value: p.id, label: esc(p.name) })), 'p2')}</div>
        <button class="btn pri full big">متابعة</button>
      </form>`);
    document.getElementById('who').onsubmit = (e) => {
      e.preventDefault();
      localStorage.setItem('bitna_me', formData(e.target).me || 'p1');
      res();
    };
  });
}

async function start(h, key, seed) {
  screen(seed ? '<p class="muted">بيحفظ البيانات أول مرة... ممكن ياخد دقيقة، ماتقفلش الصفحة</p>' : '<p class="muted">بيفتح...</p>');
  await D.connect(backend, h, key);
  if (seed) await seed();
  else if (backend.sync) { await backend.sync(); await D.settled(); }
  if (!localStorage.getItem('bitna_me')) await whoScreen();
  D.S.me = localStorage.getItem('bitna_me') || 'p1';
  document.body.classList.remove('gate');
  renderShell();
  D.cleanOldCategories();
  D.onChange(() => render());
  window.addEventListener('xpack', () => { if (!sheetOpen()) render(false); });
  window.addEventListener('hashchange', () => { if (sheetOpen()) closeSheet(); render(true); });
  render(true);
  window.__bitna = { D };
}

async function addHere() {
  const pick = await chooseSheet('إضافة', 'عايز تضيف إيه؟', [{ label: '📅 التزام جديد', value: 'ob' }, { label: '🤝 جمعية جديدة', value: 'jam' }, { label: '🛒 عملية تقسيط', value: 'plan' }, { label: '🏢 شركة تقسيط', value: 'co' }]);
  if (pick === 'ob') obligationSheet(); else if (pick === 'jam') jamiaSheet(); else if (pick === 'plan') instPlanSheet(); else if (pick === 'co') instCoSheet();
}

function renderShell() {
  app.innerHTML = `<div id="syncchip">لسه ماتزامنش</div><main id="view"></main>
  <nav class="nav">
    <a href="#home" data-r="home"><i>${ico('home')}</i><span>الرئيسية</span></a>
    <a href="#accounts" data-r="accounts"><i>${ico('wallet')}</i><span>فلوسنا</span></a>
    <a href="#obligations" data-r="obligations"><i>${ico('calendar')}</i><span>الالتزامات</span></a>
    <button class="fab" id="fab" aria-label="إضافة">${ico('plus')}</button>
    <a href="#txns" data-r="txns"><i>${ico('list')}</i><span>الحركات</span></a>
    <a href="#tasks" data-r="tasks"><i>${ico('check')}</i><span>المهام</span></a>
    <a href="#more" data-r="more"><i>${ico('more')}</i><span>المزيد</span></a>
  </nav>`;
  document.getElementById('fab').onclick = () => { const r = route(); return r === 'tasks' ? taskSheet() : r === 'loans' ? loanSheet() : r === 'trips' ? tripSheet() : r === 'trip' ? tripExpSheet(D.get(sessionStorage.getItem('bitna_tripid'))) : r === 'obligations' ? addHere() : r === 'jamia' ? jamiaMove(D.get(sessionStorage.getItem('bitna_jamid')), 'pay') : txnSheet(); };
}

const route = () => location.hash.slice(1) || 'home';

function render(scrollTop) {
  const view = document.getElementById('view');
  if (!view) return;
  const r = route();
  const act = document.activeElement;
  const focusName = act && view.contains(act) && act.name ? act.name : null;
  const selStart = focusName && act.selectionStart;
  const y = window.scrollY;
  const views = {
    home: V.home, accounts: V.accounts, txns: V.txnsView, tasks: V.tasksView, more: V.more, report: V.report,
    calendar: V.calendarView,
    obligations: V.obligationsView, loans: V.loansView, trips: V.tripsView, trip: V.tripView, jamia: V.jamiaView, budgets: V.budgets, wish: V.wish, import: A.importView, backup: A.backupView, fixnames: A.fixNamesView, iconpacks: V.iconPacksView,
    settings: (root) => A.settingsView(root, { onLock: lock, onSignOut: signOut }),
  };
  // don't wipe what is being typed on these pages when data syncs in the background
  if (!scrollTop && view.dataset.r === r && ['wish', 'import', 'settings', 'fixnames'].includes(r)) return;
  document.body.classList.toggle('solo', D.solo());
  (views[r] || V.home)(view);
  view.dataset.r = r;
  const tab = (r === 'jamia' ? false : ['report', 'calendar', 'loans', 'trips', 'trip', 'budgets', 'wish', 'import', 'backup', 'fixnames', 'iconpacks', 'settings'].includes(r)) ? 'more' : (r === 'jamia' ? 'obligations' : r);
  document.querySelectorAll('.nav [data-r]').forEach((a) => a.classList.toggle('on', a.dataset.r === tab));
  window.scrollTo(0, scrollTop ? 0 : y);
  if (focusName) {
    const el = view.querySelector(`[name="${focusName}"]`);
    if (el) { el.focus(); try { el.setSelectionRange(selStart, selStart); } catch {} }
  }
}

// Forgotten PIN: leave the device completely; the data comes back with the token and passphrase.
async function forgotPin() {
  L.clearPin();
  backend ||= makeBackend(savedConnection() ? 'github' : 'local');
  await signOut();
}

async function lock() {
  await C.forgetKey(D.S.household.id);
  location.hash = '';
  location.reload();
}
async function signOut() {
  if (D.S.household) await C.forgetKey(D.S.household.id);
  L.clearPin();
  await backend.signOut();
  localStorage.removeItem('bitna_me');
  location.hash = '';
  location.reload();
}

startTranslation();
boot();

// long-press on anything but a text box shouldn't open the browser's Copy / Select all menu
addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input, textarea, [contenteditable="true"]')) e.preventDefault(); });

// swipe the screen sideways to move between the bottom tabs (swipe right = the tab on the left)
{
  let sx = 0, sy = 0, st = 0, ok = false;
  const blocked = (el) => {
    if (!el || !el.closest) return true;
    if (el.closest('input, textarea, select, .handle, .kphandle, .keypad, #sheet-root, .sheet, .nav, .cogrp[draggable], [data-noswipe]')) return true;
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const o = getComputedStyle(n).overflowX;
      if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth + 4) return true;
    }
    return false;
  };
  document.addEventListener('touchstart', (e) => {
    ok = e.touches.length === 1 && !sheetOpen() && !!document.querySelector('.nav') && !blocked(e.target);
    if (ok) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); }
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!ok) return;
    ok = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - st > 700) return;
    const tabs = [...document.querySelectorAll('.nav [data-r]')];
    const i = tabs.findIndex((a) => a.classList.contains('on'));
    if (i < 0) return;
    const next = tabs[i + (dx > 0 ? 1 : -1)];
    if (next) location.hash = next.getAttribute('href');
  }, { passive: true });
}
