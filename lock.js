// Screen lock for this device: a PIN, and optionally the phone's fingerprint / face.
// It only guards the screen; the data itself is protected by the encryption passphrase.
import { tr } from './i18n.js';

const PIN = 'bitna_pin';
const BIO = 'bitna_bio';
const AFTER_AWAY = 60 * 1000;

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function hash(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 200000 }, k, 256));
}

export const hasPin = () => !!localStorage.getItem(PIN);
export const hasBio = () => !!localStorage.getItem(BIO);
export function clearPin() { localStorage.removeItem(PIN); localStorage.removeItem(BIO); }

export async function setPin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(PIN, JSON.stringify({ salt: b64(salt), hash: await hash(pin, salt), len: pin.length }));
}
async function checkPin(pin) {
  const s = JSON.parse(localStorage.getItem(PIN));
  return (await hash(pin, unb64(s.salt))) === s.hash;
}

export async function bioAvailable() {
  try { return !!(await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable()); }
  catch { return false; }
}
export async function enableBio() {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: { name: 'My Home' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'My Home', displayName: 'My Home' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
    timeout: 60000,
  } });
  localStorage.setItem(BIO, b64(cred.rawId));
}
export const disableBio = () => localStorage.removeItem(BIO);
async function checkBio() {
  await navigator.credentials.get({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    allowCredentials: [{ type: 'public-key', id: unb64(localStorage.getItem(BIO)) }],
    userVerification: 'required',
    timeout: 60000,
  } });
}

let showing = null;
// Covers the whole app until the right PIN (or fingerprint) is given.
export function showLock(onForgot) {
  if (showing) return showing;
  showing = new Promise((done) => {
    const el = document.createElement('div');
    el.id = 'lockscreen';
    const { len } = JSON.parse(localStorage.getItem(PIN));
    el.innerHTML = `<img src="icon.svg" alt=""><h2>اكتب الرقم السري</h2>
      <div class="dots">${'<i></i>'.repeat(len)}</div><p class="msg"></p>
      <div class="pinpad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'].map((k) =>
        k === 'bio' ? (hasBio() ? '<button data-k="bio">بصمة</button>' : '<span></span>') : `<button data-k="${k}">${k === 'del' ? 'مسح' : k}</button>`).join('')}</div>
      <button class="forgot">نسيت الرقم؟</button>`;
    document.body.appendChild(el);
    const app = document.querySelectorAll('#app, #sheet-root');
    app.forEach((x) => (x.inert = true));
    document.activeElement?.blur();
    let typed = '', wrong = 0, wait = false;
    const paint = () => el.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i < typed.length));
    const open = () => {
      removeEventListener('keydown', onKey);
      app.forEach((x) => (x.inert = false));
      el.remove(); showing = null; done();
    };
    const press = async (k) => {
      if (wait) return;
      if (k === 'bio') { try { await checkBio(); open(); } catch { /* cancelled: the PIN still works */ } return; }
      if (k === 'del') typed = typed.slice(0, -1);
      else if (typed.length < len) typed += k;
      paint();
      if (typed.length < len) return;
      wait = true;
      if (await checkPin(typed)) return open();
      typed = ''; wrong++;
      const pause = wrong >= 5 ? 30 : 0;
      el.querySelector('.msg').textContent = pause ? `غلط كتير، استنى ${pause} ثانية` : 'الرقم غلط';
      setTimeout(() => { wait = false; paint(); if (pause) el.querySelector('.msg').textContent = ''; }, pause * 1000 || 300);
    };
    const onKey = (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    addEventListener('keydown', onKey);
    el.querySelector('.pinpad').onclick = (e) => { const k = e.target.dataset.k; if (k) press(k); };
    el.querySelector('.forgot').onclick = () => {
      if (confirm(tr('هتخرج من التطبيق على الجهاز ده، وتدخل تاني بمفتاح GitHub وكلمة سر التشفير. تكمّل؟'))) onForgot();
    };
    if (hasBio()) press('bio');
  });
  return showing;
}

// Lock again when the app comes back after being away for a while.
export function watchAway(onForgot) {
  let left = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) left = Date.now();
    else if (hasPin() && left && Date.now() - left > AFTER_AWAY) showLock(onForgot);
  });
}
