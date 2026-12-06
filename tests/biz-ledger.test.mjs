import test from 'node:test';
import assert from 'node:assert/strict';
import {
  demo,
  readBook,
  metrics,
  postings,
  tracked,
  stock,
  health,
  rangeFor,
} from '../biz/ledger.mjs';

test('rent paid on January 31 affects cash once and P&L over six months', () => {
  const p = demo(true).projects[0],
    w = p.wallets[0];
  const rent = {
    id: 'rent',
    walletId: w.id,
    date: '2024-01-31',
    kind: 'expense',
    amount: 100,
    months: 6,
  };
  p.transactions = [rent];
  assert.equal(tracked(p, w), w.opening - 100);
  const expenses = postings(rent);
  assert.deepEqual(
    expenses.map((x) => x.date),
    ['2024-01-31', '2024-02-29', '2024-03-31', '2024-04-30', '2024-05-31', '2024-06-30'],
  );
  assert.equal(
    expenses.reduce((n, t) => n + Math.round(t.amount * 100), 0),
    10000,
  );
  assert.equal(metrics([p], ['2024-02-01', '2024-02-29']).expenses, 16.66);
});

test('owner withdrawals and reconciliation affect the wallet, not operating profit', () => {
  const p = demo(false).projects[0],
    w = p.wallets[0],
    range = rangeFor('month'),
    before = metrics([p], range),
    balance = tracked(p, w);
  for (const [kind, amount] of [
    ['draw', 3000],
    ['adjustment', -900],
  ])
    p.transactions.push({ id: kind, kind, walletId: w.id, date: range[1], amount });
  assert.equal(tracked(p, w), balance - 2100);
  assert.equal(metrics([p], range).profit, before.profit);
  assert.equal(stock(p, p.products[0].id), 47);
  assert.equal(health([p], before).variances[0].delta, -1000);
});

test('legacy books retain IDs and custom fields; zero revenue yields no ratio', () => {
  const legacy = demo(true);
  delete legacy.projects[0].budgets;
  delete legacy.projects[0].wallets;
  const t = legacy.projects[0].transactions[0];
  t.walletId = null;
  t.notes = 'Ancien achat';
  const next = readBook(legacy);
  assert.deepEqual(next.projects[0].budgets, []);
  assert.equal(next.projects[0].transactions[0].walletId, next.projects[0].wallets[0].id);
  assert.equal(next.projects[0].transactions[0].id, t.id);
  assert.equal(metrics(next.projects, ['2000-01-01', '2000-01-31']).ratio, null);
  assert.throws(() => readBook({ settings: {}, projects: [null] }));
});
