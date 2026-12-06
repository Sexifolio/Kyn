import { readBook, demo } from './ledger.mjs';
const GUEST = 'kyn_state_compat_v6',
  OWNER = 'akwe-biz.active',
  accountKey = (id) => 'akwe-biz.book.' + id;
const url = 'https://tegqyvgswaoiwvcqikcq.supabase.co',
  key = 'sb_publishable_5z5kZXcsDwcT7vTW8nrl3A_00yEUnm5';
let owner = localStorage.getItem(OWNER),
  raw = null,
  bundle,
  client,
  remoteConflict = null,
  timer,
  running = false;
let onChange = () => {},
  onStatus = () => {},
  initializing;
export let status = owner ? 'offline' : 'local';
export const account = () => owner;
export const book = () => bundle.data;
const storageKey = () => (owner ? accountKey(owner) : GUEST);
function report(s) {
  status = s;
  onStatus();
}
function load(fr) {
  raw = localStorage.getItem(storageKey());
  if (owner && !raw) throw Error('missing-account-cache');
  bundle = owner ? JSON.parse(raw) : { version: 0, data: raw ? JSON.parse(raw) : demo(fr) };
  const normalized = readBook(bundle.data);
  const migrated = JSON.stringify(normalized) !== JSON.stringify(bundle.data);
  bundle.data = normalized;
  if (!raw || migrated) persist({ ...bundle, dirty: bundle.dirty || !!owner });
}
function persist(next) {
  if (localStorage.getItem(OWNER) !== owner || localStorage.getItem(storageKey()) !== raw)
    throw Error('stale');
  const value = JSON.stringify(owner ? next : next.data);
  localStorage.setItem(storageKey(), value);
  raw = value;
  bundle = next;
}
export function init(fr, changed, signal) {
  load(fr);
  onChange = changed;
  onStatus = signal;
  window.addEventListener('storage', (e) => {
    if (e.key === OWNER || e.key === storageKey() || e.key === null) location.reload();
  });
  window.addEventListener('online', () => sync());
  window.addEventListener('offline', () => {
    if (owner) report('offline');
  });
  window.addEventListener('focus', () => sync());
  setInterval(() => {
    if (owner && !document.hidden) sync();
  }, 60000);
  if (owner) schedule(100);
}
export function edit(fn) {
  const next = structuredClone(bundle);
  fn(next.data);
  next.dirty = true;
  persist(next);
  onChange();
  if (owner) {
    report(remoteConflict ? 'conflict' : 'pending');
    schedule();
  }
}
function schedule(delay = 500) {
  clearTimeout(timer);
  timer = setTimeout(sync, delay);
}
export function restore(input) {
  const validated = readBook(input);
  localStorage.setItem(storageKey() + '.before-restore', JSON.stringify(bundle.data));
  edit((b) => {
    for (const k of Object.keys(b)) delete b[k];
    Object.assign(b, validated);
  });
}
export function previous() {
  return JSON.parse(localStorage.getItem(storageKey() + '.before-restore') || 'null');
}
async function sdk() {
  if (client) return client;
  if (!initializing)
    initializing = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.onload = resolve;
      script.onerror = () => reject(Error('network'));
      document.head.append(script);
    })
      .then(() => {
        client = window.supabase.createClient(url, key, {
          auth: { storageKey: 'akwe-biz-auth', persistSession: true },
        });
        return client;
      })
      .catch((e) => {
        initializing = null;
        throw e;
      });
  return initializing;
}
async function query(p) {
  const { data, error } = await p;
  if (error) throw error;
  return data;
}
const table = () => client.from('kyn_biz_state');
async function remote(id) {
  return query(table().select('version,data').eq('user_id', id).maybeSingle());
}
export async function signIn(email, password, signup, fr) {
  await sdk();
  const result = signup
    ? await client.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: location.origin + '/biz/' },
      })
    : await client.auth.signInWithPassword({ email, password });
  if (result.error) throw result.error;
  if (!result.data.session) return 'confirm';
  const id = result.data.session.user.id;
  if (owner && owner !== id) throw Error('account');
  if (owner === id) {
    await sync();
    return 'ready';
  }
  const row = await remote(id);
  const cache = localStorage.getItem(accountKey(id));
  const initial = cache
    ? JSON.parse(cache)
    : row
      ? { ...row, dirty: false }
      : { version: 0, dirty: true, data: book() };
  initial.data = readBook(initial.data);
  // Local guest books remain available when the account disconnects.
  localStorage.setItem(accountKey(id), JSON.stringify(initial));
  localStorage.setItem(OWNER, id);
  owner = id;
  load(fr);
  onChange();
  await sync();
  return 'ready';
}
export async function disconnect() {
  if (running) throw Error('busy');
  if (client) {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
  } else localStorage.removeItem('akwe-biz-auth');
  localStorage.removeItem(OWNER);
  owner = null;
  remoteConflict = null;
  load(localStorage.getItem('ff-lang') !== 'en');
  report('local');
  onChange();
}
async function sessionMatches(id) {
  await sdk();
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (data.session?.user.id !== id) throw Error('auth');
}
// PostgreSQL jsonb can return keys in a different order after an interrupted save.
function contentKey(value) {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}
function conflict(row) {
  remoteConflict = row;
  report('conflict');
}
export async function sync() {
  if (!owner || running || remoteConflict) return;
  if (!navigator.onLine) {
    report('offline');
    return;
  }
  running = true;
  const id = owner;
  try {
    report('syncing');
    await sessionMatches(id);
    const row = await remote(id);
    if (!row && bundle.version > 0) throw Error('missing-remote');
    if (row && row.version !== bundle.version) {
      if (bundle.dirty && contentKey(readBook(row.data)) !== contentKey(bundle.data)) {
        conflict(row);
        return;
      }
      persist({ ...row, data: readBook(row.data), dirty: false });
      onChange();
    } else if (bundle.dirty) {
      const sent = bundle,
        next = sent.version + 1;
      const payload = { data: sent.data, version: next };
      const request = row
        ? table().update(payload).eq('user_id', id).eq('version', sent.version)
        : table().insert({ ...payload, user_id: id });
      const { data, error } = await request.select('version').maybeSingle();
      if (error?.code === '23505' || (!error && !data)) {
        const latest = await remote(id);
        if (latest) {
          conflict(latest);
          return;
        }
      }
      if (error || !data) throw error || Error('save');
      persist({ ...bundle, version: next, dirty: bundle !== sent });
    }
    report(bundle.dirty ? 'pending' : 'synced');
    if (bundle.dirty) schedule();
  } catch (e) {
    report(e.message === 'auth' ? 'auth' : navigator.onLine ? 'error' : 'offline');
  } finally {
    running = false;
  }
}
export function resolveConflict(useCloud) {
  if (!remoteConflict) return;
  const row = remoteConflict;
  const incoming = readBook(row.data);
  localStorage.setItem(
    storageKey() + '.before-restore',
    JSON.stringify(useCloud ? book() : incoming),
  );
  persist({ data: useCloud ? incoming : book(), version: row.version, dirty: !useCloud });
  remoteConflict = null;
  onChange();
  sync();
}
export async function snapshots() {
  await sessionMatches(owner);
  return query(
    client
      .from('kyn_biz_snapshots')
      .select('id,saved_at,version')
      .eq('user_id', owner)
      .order('id', { ascending: false })
      .limit(60),
  );
}
export async function snapshot(id) {
  await sessionMatches(owner);
  const row = await query(
    client.from('kyn_biz_snapshots').select('data').eq('user_id', owner).eq('id', id).single(),
  );
  return row.data;
}
