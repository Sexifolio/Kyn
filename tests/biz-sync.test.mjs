import test from 'node:test';
import assert from 'node:assert/strict';

// Model two independent devices, each with its own local storage. The remote
// implements the same conditional update and duplicate insert responses as PostgREST.
test('offline edits, concurrent saves, conflict recovery and account isolation', async () => {
  const rows = new Map();
  const makeDevice = async (id) => {
    const values = new Map(),
      listeners = {};
    const storage = {
      getItem: (k) => values.get(k) ?? null,
      setItem: (k, v) => values.set(k, v),
      removeItem: (k) => values.delete(k),
    };
    const session = { user: { id: 'owner' } };
    const client = {
      auth: {
        getSession: async () => ({ data: { session } }),
        signInWithPassword: async () => ({ data: { session } }),
        signOut: async () => ({}),
      },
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
        addEventListener: (k, f) => (listeners[k] = f),
        supabase: { createClient: () => client },
      };
      globalThis.document = {
        createElement: () => ({}),
        head: { append: (script) => script.onload() },
      };
    };
    activate();
    const store = await import('../biz/storage.mjs?device=' + id);
    store.init(
      true,
      () => {},
      () => {},
    );
    return { store, activate, values };
  };
  const oldInterval = globalThis.setInterval,
    oldTimeout = globalThis.setTimeout;
  // Drive sync explicitly to control save order.
  globalThis.setInterval = globalThis.setTimeout = () => 0;
  try {
    const a = await makeDevice('A');
    const original = a.store.book().projects[0].id;
    await a.store.signIn('owner', 'test', false, true);
    assert.equal(rows.get('owner').version, 1);
    const b = await makeDevice('B');
    const bGuest = b.store.book().projects[0].id;
    await b.store.signIn('owner', 'test', false, true);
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
    await b.store.disconnect();
    assert.equal(b.store.book().projects[0].id, bGuest);
    assert.equal(b.store.book().settings.targetIncome, 0);
  } finally {
    globalThis.setTimeout = oldTimeout;
    globalThis.setInterval = oldInterval;
  }
});
