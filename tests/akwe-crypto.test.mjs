import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
await import('../shared/akwe-crypto.js');
const C = globalThis.AkweCrypto;

test('phrase and recovery key both unlock; wrong secrets do not; data round-trips', async () => {
  await assert.rejects(C.create('court'), /phrase-too-short/);
  const { meta, raw, recovery } = await C.create('mangue papaye ananas');
  assert.match(recovery, /^([A-Z2-7]{4}-){7}[A-Z2-7]{4}$/);
  assert.ok(!JSON.stringify(meta).includes('mangue'));
  const book = { projects: [{ name: 'Savonnerie', amount: 125000 }] };
  const sealed = await C.encryptData(raw, book);
  assert.equal(C.isSealed(sealed), true);
  assert.ok(!JSON.stringify(sealed).includes('Savonnerie'));
  const byPhrase = await C.unlock(meta, '  mangue papaye ananas ', false);
  const byRecovery = await C.unlock(meta, recovery.toLowerCase().replace(/-/g, ' '), true);
  assert.deepEqual(await C.decryptData(byPhrase, sealed), book);
  assert.deepEqual(await C.decryptData(byRecovery, sealed), book);
  await assert.rejects(C.unlock(meta, 'mangue papaye banane', false), /wrong-secret/);
  // New phrase: old phrase stops, recovery keeps working. New recovery: old one stops.
  const m2 = await C.changePhrase(meta, raw, 'nouvelle phrase secrète');
  await assert.rejects(C.unlock(m2, 'mangue papaye ananas', false), /wrong-secret/);
  assert.deepEqual(await C.decryptData(await C.unlock(m2, recovery, true), sealed), book);
  const { meta: m3, recovery: r2 } = await C.changeRecovery(m2, raw);
  await assert.rejects(C.unlock(m3, recovery, true), /wrong-secret/);
  assert.deepEqual(await C.decryptData(await C.unlock(m3, r2, true), sealed), book);
  // Device copy of the key
  C.remember('u1', raw);
  assert.deepEqual([...C.cached('u1')], [...raw]);
  C.forget('u1');
  assert.equal(C.cached('u1'), null);
  // A wrong key cannot read the data
  await assert.rejects(C.decryptData(new Uint8Array(32), sealed), /locked/);
});
