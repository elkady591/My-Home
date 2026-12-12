// Two storage backends with the same interface:
//  - github: shared between both phones through a PRIVATE GitHub repository
//  - local:  trial mode, data stays in this browser only
// Both only ever receive encrypted blobs ({iv, c}) for the items.

export function localBackend() {
  const user = { email: '', name: '' };
  const read = () => JSON.parse(localStorage.getItem('bitna_items') || '{}');
  const write = (all) => localStorage.setItem('bitna_items', JSON.stringify(all));
  return {
    mode: 'local',
    async currentUser() { return localStorage.getItem('bitna_signed') ? user : null; },
    async signIn() { localStorage.setItem('bitna_signed', '1'); return user; },
    async signOut() { localStorage.removeItem('bitna_signed'); },
    async findHousehold() {
      const h = localStorage.getItem('bitna_house');
      return h ? JSON.parse(h) : null;
    },
    async createHousehold(data) {
      const h = { id: 'local', ...data };
      localStorage.setItem('bitna_house', JSON.stringify(h));
      return h;
    },
    subscribe(hid, cb) {
      const send = () => cb(Object.entries(read()).map(([id, data]) => ({ id, data })), true);
      send();
      const onStorage = (e) => { if (e.key === 'bitna_items') send(); };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    },
    async put(hid, id, data) { const a = read(); a[id] = data; write(a); },
    async putMany(hid, list) { const a = read(); for (const { id, data } of list) a[id] = data; write(a); },
    async del(hid, id) { const a = read(); delete a[id]; write(a); },
    async delMany(hid, ids) { const a = read(); for (const id of ids) delete a[id]; write(a); },
  };
}

// ---------------- GitHub ----------------
// Repo layout: house.json  (salt + passphrase check)
//              data/NN.json (encrypted items, split into small files so each change stays small)
// Each record is {iv, c, v, u} or {d: 1, u} for a deleted item; the newest `u` wins when merging.
const API = 'https://api.github.com';
const SHARDS = 16;
const CONN = 'bitna_conn';
const CACHE = 'bitna_gh_cache';

const shardOf = (id) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return String(h % SHARDS).padStart(2, '0');
};

export const savedConnection = () => JSON.parse(localStorage.getItem(CONN) || 'null');

export function githubBackend(fetchFn = (...a) => fetch(...a)) {
  let conn = savedConnection();
  // recs: everything known locally. shas: remote file versions already merged. dirty: shards to push.
  let store = JSON.parse(localStorage.getItem(CACHE) || 'null') || { recs: {}, shas: {}, dirty: {} };
  let listener = null, running = null, again = false, timer = null;
  const persist = () => localStorage.setItem(CACHE, JSON.stringify(store));

  async function api(path, opts = {}) {
    const r = await fetchFn(API + path, {
      ...opts,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${conn.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.headers || {}) },
    });
    if (r.status === 404) return null;
    if (!r.ok) {
      const e = new Error(r.status === 401 ? 'المفتاح مش صالح أو انتهت مدته' : r.status === 403 ? 'المفتاح مالوش صلاحية على الريبو' : `GitHub ${r.status}`);
      e.status = r.status;
      throw e;
    }
    return r.json();
  }
  const repoPath = () => `/repos/${conn.owner}/${conn.repo}`;
  const putFile = (path, obj, sha) => api(`${repoPath()}/contents/${path}`, {
    method: 'PUT',
    body: JSON.stringify({ message: 'sync', content: btoa(JSON.stringify(obj)), ...(sha ? { sha } : {}) }),
  });
  const readBlob = async (sha) => JSON.parse(atob((await api(`${repoPath()}/git/blobs/${sha}`)).content.replace(/\n/g, '')));

  function merge(remote) {
    const changed = [];
    for (const [id, rec] of Object.entries(remote)) {
      const mine = store.recs[id];
      if (mine && mine.u >= rec.u) continue;
      store.recs[id] = rec;
      changed.push({ id, data: rec.d ? null : rec });
    }
    return changed;
  }

  async function pullAndPush() {
    const list = (await api(`${repoPath()}/contents/data`)) || [];
    const remoteShas = {};
    const changed = [];
    for (const f of list) {
      const m = f.name.match(/^(\d\d)\.json$/);
      if (!m) continue;
      remoteShas[m[1]] = f.sha;
      if (store.shas[m[1]] === f.sha) continue;
      const remote = await readBlob(f.sha);
      changed.push(...merge(remote));
      store.shas[m[1]] = f.sha;
      // If we hold something newer than what is online for this shard, it still needs pushing.
      for (const [id, rec] of Object.entries(store.recs)) {
        if (shardOf(id) === m[1] && (!remote[id] || remote[id].u < rec.u)) { store.dirty[m[1]] = 1; break; }
      }
    }
    persist();
    if (changed.length) listener?.(changed, false);

    for (const shard of Object.keys(store.dirty)) {
      const body = {};
      for (const [id, rec] of Object.entries(store.recs)) if (shardOf(id) === shard) body[id] = rec;
      delete store.dirty[shard];
      try {
        const res = await putFile(`data/${shard}.json`, body, remoteShas[shard]);
        store.shas[shard] = res.content.sha;
      } catch (e) {
        store.dirty[shard] = 1;
        // The other phone saved first: run another round to merge and retry.
        if (e.status === 409 || e.status === 422) { delete store.shas[shard]; again = true; }
        else { persist(); throw e; }
      }
      persist();
    }
  }

  const backend = {
    mode: 'github',
    onError: () => {},
    onStatus: () => {},

    async currentUser() { return conn ? { email: '', name: conn.owner, owner: conn.owner, repo: conn.repo } : null; },

    // token: a fine-grained GitHub token limited to the data repository
    async signIn({ token, repo }) {
      conn = { token: token.trim(), repo: repo.trim(), owner: '' };
      const me = await api('/user');
      if (!me) throw new Error('المفتاح مش صالح');
      conn.owner = me.login;
      if (conn.repo.includes('/')) [conn.owner, conn.repo] = conn.repo.split('/').slice(-2);
      const r = await api(repoPath());
      if (!r) throw new Error('مش لاقي الريبو. اتأكد من اسمه، وإن المفتاح ليه صلاحية عليه');
      if (!r.private) throw new Error('الريبو ده Public. لازم يبقى Private');
      if (r.permissions && !r.permissions.push) throw new Error('المفتاح محتاج صلاحية كتابة (Contents: Read and write)');
      localStorage.setItem(CONN, JSON.stringify(conn));
      return backend.currentUser();
    },
    async signOut() {
      localStorage.removeItem(CONN);
      localStorage.removeItem(CACHE);
      conn = null;
    },

    async findHousehold() {
      const cached = JSON.parse(localStorage.getItem('bitna_house_gh') || 'null');
      try {
        const f = await api(`${repoPath()}/contents/house.json`);
        if (!f) return null;
        const h = { id: `${conn.owner}/${conn.repo}`, ...JSON.parse(atob(f.content.replace(/\n/g, ''))) };
        localStorage.setItem('bitna_house_gh', JSON.stringify(h));
        return h;
      } catch (e) {
        if (!e.status && cached) return cached; // offline
        throw e;
      }
    },
    async createHousehold(data) {
      await putFile('house.json', data);
      const h = { id: `${conn.owner}/${conn.repo}`, ...data };
      localStorage.setItem('bitna_house_gh', JSON.stringify(h));
      store = { recs: {}, shas: {}, dirty: {} };
      persist();
      return h;
    },

    sync() {
      if (!conn) return Promise.resolve();
      if (running) { again = true; return running; }
      running = (async () => {
        backend.onStatus('syncing');
        try {
          let rounds = 0;
          do { again = false; await pullAndPush(); } while (again && ++rounds < 6);
          backend.onStatus(Object.keys(store.dirty).length ? 'pending' : 'ok');
        } catch (e) {
          backend.onStatus('pending');
          if (e.status) backend.onError(e); // no status = offline; try again later
        } finally {
          running = null;
        }
      })();
      return running;
    },

    subscribe(hid, cb) {
      listener = cb;
      cb(Object.entries(store.recs).map(([id, rec]) => ({ id, data: rec.d ? null : rec })), true);
      const poke = () => { if (document.visibilityState === 'visible') backend.sync(); };
      const every = setInterval(poke, 45000);
      document.addEventListener('visibilitychange', poke);
      window.addEventListener('online', poke);
      backend.sync();
      return () => { clearInterval(every); document.removeEventListener('visibilitychange', poke); window.removeEventListener('online', poke); listener = null; };
    },

    async put(hid, id, data) { write(id, { ...data, u: Date.now() }); },
    async putMany(hid, list) {
      for (const { id, data } of list) write(id, { ...data, u: Date.now() }, false);
      persist();
      await backend.sync();
    },
    async del(hid, id) { write(id, { d: 1, u: Date.now() }); },
    async delMany(hid, ids) {
      for (const id of ids) write(id, { d: 1, u: Date.now() }, false);
      persist();
      await backend.sync();
    },
  };

  function write(id, rec, schedule = true) {
    store.recs[id] = rec;
    store.dirty[shardOf(id)] = 1;
    if (!schedule) return;
    persist();
    backend.onStatus('pending');
    clearTimeout(timer);
    timer = setTimeout(() => backend.sync(), 1500);
  }

  return backend;
}
