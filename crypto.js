// End-to-end encryption: everything is encrypted on the device before it is stored.
// The key is derived from a passphrase only the two of you know; the server never sees it.
const te = new TextEncoder();
const td = new TextDecoder();

export function b64(buf) {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
export function unb64(s) {
  const bin = atob(s);
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}

export const randomSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));

export function genPassphrase() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(20));
  let s = '';
  for (let i = 0; i < 20; i++) {
    s += abc[r[i] % abc.length];
    if (i % 5 === 4 && i < 19) s += '-';
  }
  return s;
}

export async function deriveKey(pass, salt) {
  const base = await crypto.subtle.importKey('raw', te.encode(pass.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: unb64(salt), iterations: 310000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encrypt(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)));
  return { iv: b64(iv), c: b64(c) };
}

export async function decrypt(key, { iv, c }) {
  const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(c));
  return JSON.parse(td.decode(p));
}

const CHECK = 'bitna-ok';
export const makeCheck = (key) => encrypt(key, CHECK);
export async function verifyKey(key, check) {
  try { return (await decrypt(key, check)) === CHECK; } catch { return false; }
}

// Remember the (non-extractable) key on this device so you don't type the passphrase every time.
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('bitna', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('keys');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function saveKey(id, key) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction('keys', 'readwrite');
    t.objectStore('keys').put(key, id);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}
export async function loadKey(id) {
  try {
    const db = await idb();
    return await new Promise((res) => {
      const r = db.transaction('keys').objectStore('keys').get(id);
      r.onsuccess = () => res(r.result || null);
      r.onerror = () => res(null);
    });
  } catch { return null; }
}
export async function forgetKey(id) {
  const db = await idb();
  return new Promise((res) => {
    const t = db.transaction('keys', 'readwrite');
    t.objectStore('keys').delete(id);
    t.oncomplete = () => res();
    t.onerror = () => res();
  });
}
