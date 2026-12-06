// Akwè Biz — account, offline copy and cloud sync.
// One Akwè account: the session is shared with Akwè Ché (same storage key, same Supabase project),
// so signing in to one app signs in to the other on this device.
import { readBook, emptyBook, joinBooks } from './ledger.mjs';

const GUEST = 'kyn_state_compat_v6', // book kept on the device before accounts (read-only now)
  ACTIVE = 'akwe-biz.active',
  accountKey = (id) => 'akwe-biz.book.' + id,
  importedKey = (id) => 'akwe-biz.guest-imported.' + id,
  userKey = (id) => 'akwe-biz.user.' + id;
const url = 'https://tegqyvgswaoiwvcqikcq.supabase.co',
  key = 'sb_publishable_5z5kZXcsDwcT7vTW8nrl3A_00yEUnm5';
export const SESSION_KEY = 'kyn-finance-auth';
// End-to-end encryption (shared/akwe-crypto.js, loaded before this module)
const C = () => globalThis.AkweCrypto;
const OWN_TABLE = 'kyn_biz_state',
  CHE_TABLE = 'kyn_finance_state';

let owner = null,
  user = null,
  raw = null,
  bundle = null,
  client = null,
  remoteConflict = null,
  timer,
  running = false,
  initializing = null,
  opening = null,
  recovering = false,
  dataKey = null, // this account's data key, when encryption is set up and unlocked on this device
  lockedUser = null, // signed in, but the cloud copy is encrypted and this device has no key yet
  lastUserCheck = 0;
let onChange = () => {},
  onStatus = () => {};
export let status = 'offline';
export const account = () => owner;
export const currentUser = () => user;
export const book = () => bundle?.data;
export const ready = () => !!bundle;
export const pending = () => !!bundle?.dirty;
export const conflictRow = () => remoteConflict;
export const busy = () => running;
const storageKey = () => accountKey(owner);
export const appURL = () => location.origin + '/biz/';

// Name and profile stay readable offline.
function rememberUser(u) {
  user = u;
  try {
    localStorage.setItem(
      userKey(u.id),
      JSON.stringify({ id: u.id, email: u.email, user_metadata: u.user_metadata || {} }),
    );
  } catch {
    /* storage full: the profile is still in the account */
  }
}
function report(s) {
  status = s;
  onStatus();
}
function load() {
  raw = localStorage.getItem(storageKey());
  if (!raw) throw Error('missing-account-cache');
  bundle = JSON.parse(raw);
  const normalized = readBook(bundle.data);
  const migrated = JSON.stringify(normalized) !== JSON.stringify(bundle.data);
  bundle.data = normalized;
  if (migrated) persist({ ...bundle, dirty: true });
}
function persist(next) {
  if (localStorage.getItem(ACTIVE) !== owner || localStorage.getItem(storageKey()) !== raw)
    throw Error('stale');
  const value = JSON.stringify(next);
  localStorage.setItem(storageKey(), value);
  raw = value;
  bundle = next;
}
export function init(changed, signal) {
  onChange = changed;
  onStatus = signal;
  window.addEventListener('storage', (e) => {
    if (owner && (e.key === ACTIVE || e.key === storageKey() || e.key === null)) location.reload();
  });
  window.addEventListener('online', () => sync());
  window.addEventListener('offline', () => {
    if (owner) report('offline');
  });
  window.addEventListener('focus', () => sync());
  setInterval(() => {
    if (owner && !document.hidden) sync();
  }, 60000);
}
// quiet: save without redrawing (typing in the simulation editor keeps its focus).
export function edit(fn, quiet = false) {
  const next = structuredClone(bundle);
  fn(next.data);
  next.dirty = true;
  persist(next);
  if (!quiet) onChange();
  report(remoteConflict ? 'conflict' : 'pending');
  schedule();
}
function schedule(delay = 600) {
  clearTimeout(timer);
  timer = setTimeout(sync, delay);
}
export function restore(input) {
  const validated = readBook(input);
  localStorage.setItem(storageKey() + '.before-restore', JSON.stringify(bundle.data));
  snapshotNow('before restore');
  edit((b) => {
    for (const k of Object.keys(b)) delete b[k];
    Object.assign(b, validated);
  });
}
export function previous() {
  if (!owner) return null;
  return JSON.parse(localStorage.getItem(storageKey() + '.before-restore') || 'null');
}

// ── Supabase client ──────────────────────────────────────────────────────────
async function sdk() {
  if (client) return client;
  if (!initializing)
    initializing = new Promise((resolve, reject) => {
      if (window.supabase?.createClient) return resolve();
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.onload = resolve;
      script.onerror = () => reject(Error('network'));
      setTimeout(() => reject(Error('network')), 12000);
      document.head.append(script);
    })
      .then(() => {
        client = window.supabase.createClient(url, key, {
          auth: {
            storageKey: SESSION_KEY,
            flowType: 'pkce',
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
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
const table = () => client.from(OWN_TABLE);
async function remote(id) {
  return readRow(await query(table().select('version,data').eq('user_id', id).maybeSingle()));
}
// Encrypted cloud copies are opened with this device's key; without one: 'locked'.
async function readRow(row) {
  if (!row || !C().isSealed(row.data)) return row;
  if (!dataKey) throw Error('locked');
  return { ...row, data: await C().decryptData(dataKey, row.data) };
}
async function cloudData(data) {
  if (!C().enabled(user)) return data;
  if (!dataKey) throw Error('locked');
  return C().encryptData(dataKey, data);
}
// The account settings (encryption, sync pause) can change on another device.
async function freshUser(force = false) {
  if (!client || (!force && Date.now() - lastUserCheck < 5 * 60000)) return;
  const { data } = await client.auth.getUser();
  lastUserCheck = Date.now();
  if (data?.user) rememberUser(data.user);
}

// Starts the session. Resolves once with the first state; later changes go to onAuth.
// States: 'ready' (book open), 'signin', 'reset' (choose a new password), 'offline' (cached book, no network), 'nonetwork'.
export function start(onAuth = () => {}) {
  return new Promise((resolve) => {
    let settled = false;
    const emit = (state) => {
      if (settled) onAuth(state);
      else {
        settled = true;
        resolve(state);
      }
    };
    sdk().then(
      () =>
        client.auth.onAuthStateChange((event, session) => {
          // Never call Supabase inside this callback: defer.
          Promise.resolve()
            .then(() => handle(event, session, emit))
            .catch(() => emit(owner ? 'ready' : 'signin'));
        }),
      () => {
        const last = localStorage.getItem(ACTIVE);
        if (last && localStorage.getItem(accountKey(last))) {
          owner = last;
          user = JSON.parse(localStorage.getItem(userKey(last)) || 'null');
          load();
          report('offline');
          emit('offline');
        } else emit('nonetwork');
      },
    );
  });
}
async function handle(event, session, emit) {
  if (event === 'PASSWORD_RECOVERY') {
    recovering = true;
    return emit('reset');
  }
  if (event === 'SIGNED_OUT') {
    closeUser();
    return emit('signin');
  }
  if (recovering) return;
  if (session?.user) {
    if (owner === session.user.id && bundle) {
      rememberUser(session.user);
      if (event === 'USER_UPDATED') onChange();
      if (event === 'INITIAL_SESSION') emit('ready');
      return;
    }
    try {
      await openUser(session.user);
    } catch (e) {
      if (e.message === 'locked') return emit('locked');
      throw e;
    }
    return emit('ready');
  }
  if (event === 'INITIAL_SESSION') emit('signin');
}
function closeUser() {
  clearTimeout(timer);
  owner = user = raw = bundle = remoteConflict = lockedUser = dataKey = null;
  report('offline');
}
// Books saved on this device before accounts existed (examples excluded).
function guestBook() {
  try {
    return readBook(JSON.parse(localStorage.getItem(GUEST) || 'null'));
  } catch {
    return null;
  }
}
export function guestProjects() {
  if (!owner || localStorage.getItem(importedKey(owner))) return [];
  const ids = new Set(book().projects.map((p) => p.id));
  return (guestBook()?.projects || []).filter((p) => !p.sample && !ids.has(p.id));
}
export function importGuest() {
  const extra = guestProjects();
  if (extra.length) edit((b) => b.projects.push(...extra));
  localStorage.setItem(importedKey(owner), '1');
  return extra.length;
}
export function dismissGuest() {
  if (owner) localStorage.setItem(importedKey(owner), '1');
  onChange();
}
async function openUser(u) {
  if (opening?.id === u.id) return opening.promise;
  const run = async () => {
    const id = u.id;
    rememberUser(u);
    dataKey = C().cached(id);
    if (!localStorage.getItem(accountKey(id))) {
      let row = null,
        fresh = false;
      try {
        row = await remote(id);
        fresh = !row;
      } catch (e) {
        if (e.message === 'locked') {
          lockedUser = u;
          throw e;
        }
        /* offline or not set up: start locally, the first sync compares versions */
      }
      const initial = row
        ? { version: row.version, dirty: false, data: row.data }
        : { version: 0, dirty: true, data: emptyBook() };
      initial.data = readBook(initial.data);
      // First account on a device that already had a book: bring its projects along.
      const guest = guestBook();
      if (fresh && guest) {
        const real = guest.projects.filter((p) => !p.sample);
        if (real.length) {
          initial.data.projects = real;
          initial.data.settings = { ...initial.data.settings, ...guest.settings };
          localStorage.setItem(importedKey(id), '1');
        }
      }
      localStorage.setItem(accountKey(id), JSON.stringify(initial));
    }
    localStorage.setItem(ACTIVE, id);
    owner = id;
    rememberUser(u);
    remoteConflict = null;
    load();
    report(bundle.dirty ? 'pending' : 'synced');
    onChange();
    sync();
  };
  opening = { id: u.id, promise: run().finally(() => (opening = null)) };
  return opening.promise;
}

// ── Sign in, sign up, password, profile ─────────────────────────────────────
export async function providers() {
  try {
    const r = await fetch(url + '/auth/v1/settings', { headers: { apikey: key } });
    if (!r.ok) return {};
    const s = await r.json();
    return { google: !!s.external?.google };
  } catch {
    return {};
  }
}
export async function signIn(email, password) {
  await sdk();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
export async function signUp(email, password, data = {}) {
  await sdk();
  const res = await client.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: appURL(), data },
  });
  if (res.error) throw res.error;
  if (res.data.user && Array.isArray(res.data.user.identities) && !res.data.user.identities.length)
    throw Error('User already registered');
  return res.data.session ? 'ready' : 'confirm';
}
export async function google() {
  await sdk();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: appURL(), queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
}
export async function sendReset(email) {
  await sdk();
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: appURL() });
  if (error) throw error;
}
export async function setPassword(password) {
  await sdk();
  const { data, error } = await client.auth.updateUser({ password });
  if (error) throw error;
  recovering = false;
  if (data.user) await openUser(data.user);
}
// Profile lives in the account (user metadata), so Akwè Ché sees the same nickname.
export async function saveProfile(meta) {
  await sdk();
  const { data, error } = await client.auth.updateUser({ data: meta });
  if (error) throw error;
  rememberUser(data.user);
  onChange();
}
export async function signOut() {
  const id = owner;
  clearTimeout(timer);
  try {
    await sdk();
    await client.auth.signOut({ scope: 'local' });
  } catch {
    localStorage.removeItem(SESSION_KEY);
  }
  // A shared phone must not keep this account's books after signing out.
  if (id) {
    for (const k of [accountKey(id), accountKey(id) + '.before-restore', userKey(id)])
      localStorage.removeItem(k);
    C().forget(id);
    if (localStorage.getItem(ACTIVE) === id) localStorage.removeItem(ACTIVE);
  }
  closeUser();
}

// ── Sync ─────────────────────────────────────────────────────────────────────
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
const missingTable = (e) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || /kyn_biz_state/.test(e?.message || '');
export async function sync({ force = false } = {}) {
  if (!owner || !bundle || running || remoteConflict || recovering) return;
  if (!navigator.onLine) {
    report('offline');
    return;
  }
  running = true;
  const id = owner;
  try {
    await freshUser();
    if (C().paused(user) && !force) {
      report('paused');
      return;
    }
    report('syncing');
    await sessionMatches(id);
    const raw0 = await query(table().select('version,data').eq('user_id', id).maybeSingle());
    // Sealed in the cloud but this device thinks encryption is off: check the account first.
    if (raw0 && C().isSealed(raw0.data) && !C().enabled(user)) await freshUser(true);
    const row = await readRow(raw0);
    if (!row && bundle.version > 0) throw Error('missing-remote');
    // Never synced yet: join the cloud book instead of asking which version to keep.
    if (row && bundle.version === 0) {
      const cloud = readBook(row.data),
        joined = joinBooks(cloud, bundle.data);
      persist({ version: row.version, dirty: contentKey(joined) !== contentKey(cloud), data: joined });
      onChange();
    }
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
      const payload = { data: await cloudData(sent.data), version: next };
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
    report(
      e.message === 'auth'
        ? 'auth'
        : e.message === 'locked'
          ? 'locked'
          : missingTable(e)
          ? 'setup'
          : navigator.onLine
            ? 'error'
            : 'offline',
    );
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
      .select('id,saved_at,version,reason')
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
  if (!C().isSealed(row.data)) return row.data;
  if (!dataKey) throw Error('locked');
  return C().decryptData(dataKey, row.data);
}
async function snapshotNow(reason) {
  try {
    await sessionMatches(owner);
    await client.rpc('kyn_biz_snapshot_now', { p_reason: reason });
  } catch {
    /* best effort: the local copy before the restore is kept anyway */
  }
}

// ── Privacy: end-to-end encryption and sync pause (account settings, shared with Akwè Ché) ──
export const encryption = () => ({
  on: C().enabled(user),
  hasKeys: !!C().keys(user)?.pass,
  unlocked: !!dataKey,
});
export const syncPaused = () => C().paused(user);
export const isLocked = () => !!lockedUser || status === 'locked';
export async function unlock(secret, isRecovery = false) {
  await freshUser(true);
  const u = lockedUser || user;
  dataKey = await C().unlock(C().keys(u), secret, isRecovery);
  C().remember(u.id, dataKey);
  if (lockedUser) {
    lockedUser = null;
    await openUser(u);
    return 'opened';
  }
  sync();
  return 'unlocked';
}
// Cloud copy written now (or, while sync is paused, the copy already there is sealed as it is).
async function sealCloudCopy() {
  if (C().paused(user)) return sealRow(OWN_TABLE);
  persist({ ...bundle, dirty: true });
  await sync({ force: true });
  if (status !== 'synced') throw Error('sync-' + status);
}
async function sealRow(name) {
  try {
    const row = await query(client.from(name).select('version,data').eq('user_id', owner).maybeSingle());
    if (!row || C().isSealed(row.data)) return;
    const data = await C().encryptData(dataKey, row.data);
    await query(
      client.from(name).update({ data, version: row.version + 1 }).eq('user_id', owner).eq('version', row.version).select('version').maybeSingle(),
    );
  } catch {
    /* the other app saves it sealed next time */
  }
}
// Readable backups made before encryption are deleted (functions from supabase/akwe-privacy.sql).
async function purgeBackups() {
  const out = await Promise.all(
    ['kyn_biz_purge_my_snapshots', 'kyn_purge_my_snapshots'].map((fn) =>
      client.rpc(fn).then(({ error }) => !error, () => false),
    ),
  );
  return out.every(Boolean);
}
export async function enableEncryption(phrase) {
  await sdk();
  await freshUser(true);
  const existing = C().keys(user);
  let recovery = null,
    meta;
  if (existing?.pass) {
    // Keys already exist (set up in Akwè Ché, or encryption turned off earlier): same phrase.
    dataKey = await C().unlock(existing, phrase, false);
    meta = { ...existing, off: false };
  } else {
    const made = await C().create(phrase);
    dataKey = made.raw;
    meta = made.meta;
    recovery = made.recovery;
  }
  C().remember(owner, dataKey);
  await saveProfile({ akwe_e2ee: meta });
  await sealCloudCopy();
  await sealRow(CHE_TABLE);
  return { recovery, purged: await purgeBackups() };
}
export async function disableEncryption() {
  await sdk();
  await freshUser(true);
  const meta = C().keys(user);
  if (!meta) return;
  // The keys stay in the account, turned off, so older encrypted copies remain readable.
  await saveProfile({ akwe_e2ee: { ...meta, off: true } });
  if (!C().paused(user)) {
    persist({ ...bundle, dirty: true });
    await sync({ force: true });
  }
}
export async function changePhrase(phrase) {
  await freshUser(true);
  if (!dataKey) throw Error('locked');
  await saveProfile({ akwe_e2ee: await C().changePhrase(C().keys(user), dataKey, phrase) });
}
export async function newRecoveryKey() {
  await freshUser(true);
  if (!dataKey) throw Error('locked');
  const { meta, recovery } = await C().changeRecovery(C().keys(user), dataKey);
  await saveProfile({ akwe_e2ee: meta });
  return recovery;
}
export async function setSyncPaused(paused) {
  await saveProfile({ akwe_sync_paused: !!paused });
  if (paused) report('paused');
  else sync();
}
