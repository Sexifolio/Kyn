import test from 'node:test';
import assert from 'node:assert/strict';
import { demo } from '../biz/ledger.mjs';
await import('../shared/akwe-crypto.js');

// Two independent devices, each with its own local storage, signed in to the same account.
// The remote implements the same conditional update and duplicate insert responses as PostgREST.
test('guest import, offline edits, concurrent saves, conflict recovery and sign-out', async () => {
  const rows = new Map();
  const session = { user: { id: 'owner', email: 'ola@example.com', user_metadata: {} } };
  const makeDevice = async (id, seed = {}, expected = 'ready') => {
    const values = new Map(Object.entries(seed));
    const storage = {
      getItem: (k) => values.get(k) ?? null,
      setItem: (k, v) => values.set(k, String(v)),
      removeItem: (k) => values.delete(k),
    };
    const client = {
      auth: {
        onAuthStateChange: (cb) => cb('INITIAL_SESSION', session),
        getSession: async () => ({ data: { session } }),
        getUser: async () => ({ data: { user: session.user } }),
        updateUser: async ({ data }) => {
          session.user = { ...session.user, user_metadata: { ...session.user.user_metadata, ...data } };
          return { data: { user: session.user } };
        },
        signOut: async () => ({}),
      },
      rpc: async () => ({}),
      from() {
        let mode = 'read',
          changes,
          filters = {};
        return {
          eq(k, v) {
            filters[k] = v;
            return this;
          },
          select() {
            return this;
          },
          update(v) {
            mode = 'update';
            changes = v;
            return this;
          },
          insert(v) {
            mode = 'insert';
            changes = v;
            return this;
          },
          async maybeSingle() {
            const user = filters.user_id || changes.user_id,
              row = rows.get(user);
            if (mode === 'read') return { data: structuredClone(row) || null };
            if (mode === 'insert' && row) return { error: { code: '23505' } };
            if (mode === 'update' && row?.version !== filters.version) return { data: null };
            rows.set(user, structuredClone(changes));
            return { data: { version: changes.version } };
          },
        };
      },
    };
    const activate = (online = true) => {
      globalThis.localStorage = storage;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { onLine: online },
      });
      globalThis.window = {
        addEventListener: () => {},
        supabase: { createClient: () => client },
      };
      globalThis.document = { hidden: false, createElement: () => ({}), head: { append() {} } };
    };
    activate();
    const store = await import('../biz/storage.mjs?device=' + id);
    store.init(
      () => {},
      () => {},
    );
    assert.equal(await store.start(), expected);
    await new Promise((resolve) => setImmediate(resolve));
    return { store, activate, values };
  };
  // Encryption runs on real async crypto: wait until a background sync has finished.
  const settle = async (store) => {
    for (let i = 0; i < 2000 && store.busy(); i++) await new Promise((r) => setImmediate(r));
  };
  const oldInterval = globalThis.setInterval,
    oldTimeout = globalThis.setTimeout;
  // Drive sync explicitly to control save order.
  globalThis.setInterval = globalThis.setTimeout = () => 0;
  try {
    // Device A kept a real book on the device before accounts: it moves into the new account.
    const guest = demo(true);
    delete guest.projects[0].sample;
    const a = await makeDevice('A', { kyn_state_compat_v6: JSON.stringify(guest) });
    const original = guest.projects[0].id;
    assert.equal(a.store.book().projects[0].id, original);
    assert.deepEqual(a.store.guestProjects(), []);
    await a.store.sync();
    assert.equal(rows.get('owner').version, 1);

    // Device B opens the account's book.
    const b = await makeDevice('B');
    assert.equal(b.store.book().projects[0].id, original);

    b.activate(false);
    b.store.edit((book) => (book.settings.targetIncome = 100));
    await b.store.sync();
    assert.equal(b.store.status, 'offline');
    a.activate();
    a.store.edit((book) => (book.settings.targetIncome = 200));
    await a.store.sync();
    b.activate();
    await b.store.sync();
    assert.equal(b.store.status, 'conflict');
    assert.equal(rows.get('owner').data.settings.targetIncome, 200);
    b.store.resolveConflict(true);
    assert.equal(b.store.previous().settings.targetIncome, 100);
    assert.equal(b.store.book().settings.targetIncome, 200);
    await new Promise((resolve) => setImmediate(resolve));

    // Device C kept a book while sync was not available (version 0): it joins the account, no conflict.
    const offline = structuredClone(guest);
    offline.projects[0].id = 'made-offline';
    const c = await makeDevice('C', {
      'akwe-biz.active': 'owner',
      'akwe-biz.book.owner': JSON.stringify({ version: 0, dirty: true, data: offline }),
    });
    await c.store.sync();
    assert.equal(c.store.status, 'synced');
    assert.deepEqual(
      rows.get('owner').data.projects.map((p) => p.id).sort(),
      [original, 'made-offline'].sort(),
    );
    b.activate();

    // End-to-end encryption: the cloud copy becomes unreadable without the phrase.
    c.activate();
    const { recovery } = await c.store.enableEncryption('mangue papaye ananas');
    assert.match(recovery, /-/);
    const cloud = JSON.stringify(rows.get('owner').data);
    assert.ok(cloud.includes('akwe_e2ee') && !cloud.includes('made-offline'));
    // A new device signs in: locked until the phrase is given, then the book opens.
    const d = await makeDevice('D', {}, 'locked');
    assert.equal(d.store.book(), undefined);
    await assert.rejects(d.store.unlock('mauvaise phrase secrète'), /wrong-secret/);
    assert.equal(await d.store.unlock('mangue papaye ananas'), 'opened');
    assert.ok(d.store.book().projects.some((p) => p.id === 'made-offline'));
    await settle(d.store);
    // Edits are sent encrypted; the other device reads them.
    d.store.edit((book) => (book.settings.targetIncome = 300));
    await d.store.sync();

    assert.ok(!JSON.stringify(rows.get('owner').data).includes('targetIncome'));
    c.activate();
    await settle(c.store);
    await c.store.sync();
    assert.equal(c.store.book().settings.targetIncome, 300);
    // Sync paused: nothing is sent, the cloud copy stays as it was.
    await c.store.setSyncPaused(true);
    const before = rows.get('owner').version;
    c.store.edit((book) => (book.settings.targetIncome = 400));
    await c.store.sync();
    assert.equal(c.store.status, 'paused');
    assert.equal(rows.get('owner').version, before);
    await c.store.setSyncPaused(false);
    await settle(c.store);
    await c.store.sync();
    await settle(c.store);
    assert.ok(rows.get('owner').version > before);
    b.activate();

    // Signing out removes this account's books from the device.
    await b.store.signOut();
    assert.equal(b.store.book(), undefined);
    assert.equal(b.values.get('akwe-biz.book.owner'), undefined);
  } finally {
    globalThis.setTimeout = oldTimeout;
    globalThis.setInterval = oldInterval;
  }
});
