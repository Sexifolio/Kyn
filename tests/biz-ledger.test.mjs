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

import {
  unitCost,
  unitMargin,
  breakEven,
  payback,
  simulate,
  newSimulation,
  chargeStatus,
  newProject,
} from '../biz/ledger.mjs';

test('cost price per unit comes from the batch, break-even from running costs and margins', () => {
  const p = newProject('Savonnerie', true);
  p.products = [
    { id: 'a', name: 'Savon', price: 2500, batch: 20, costs: [{ id: 'c', label: 'Matières', amount: 20000 }] },
  ];
  assert.equal(unitCost(p.products[0]), 1000);
  assert.equal(unitMargin(p.products[0]), 1500);
  p.recurring = [{ id: 'r', kind: 'expense', label: 'Loyer', amount: 30000, cadence: 'monthly', day: 5 }];
  const be = breakEven([p]);
  assert.equal(be.fixed, 30000);
  assert.equal(be.units, 20);
  assert.equal(Math.round(be.revenue), 50000);
  // A paid charge is found for the month; an unpaid one after its day is late.
  const now = new Date(2026, 11, 20);
  assert.equal(chargeStatus(p, p.recurring[0], now).late, true);
  p.transactions.push({ id: 't', kind: 'expense', amount: 30000, date: '2026-12-06', recurringId: 'r', walletId: p.wallets[0].id });
  assert.equal(chargeStatus(p, p.recurring[0], now).late, false);
});

test('payback compares all-time profit with money invested before the app', () => {
  const p = newProject('Atelier', true);
  p.investments = [{ id: 'i', label: 'Machine', amount: 100000, date: '2026-01-01' }];
  p.transactions = [
    { id: 's', kind: 'income', amount: 60000, date: '2026-02-01', walletId: p.wallets[0].id },
    { id: 'e', kind: 'expense', amount: 35000, date: '2026-02-02', walletId: p.wallets[0].id },
  ];
  const r = payback([p]);
  assert.equal(r.invested, 100000);
  assert.equal(r.pct, 0.25);
  // Capital added later lands in a wallet; capital noted at setup does not.
  p.capital = [
    { id: 'c1', label: 'Apport', amount: 50000, walletId: null },
    { id: 'c2', label: 'Associé', amount: 20000, walletId: p.wallets[0].id },
  ];
  assert.equal(tracked(p, p.wallets[0]), 60000 - 35000 + 20000);
});

test('a simulation gives the monthly result, break-even, payback month and cash need', () => {
  const s = newSimulation('Restaurant');
  s.products = [{ id: 'p', name: 'Plat', price: 2000, cost: 800, units: 300 }];
  s.fixed = [{ id: 'f', label: 'Loyer', amount: 150000 }, { id: 'g', label: 'Salaires', amount: 120000 }];
  s.startup = [{ id: 'k', label: 'Cuisine', amount: 900000 }];
  s.capital = [{ id: 'm', label: 'Épargne', amount: 700000 }];
  const r = simulate(s);
  assert.equal(r.revenue, 600000);
  assert.equal(r.result, 90000);
  assert.equal(r.breakEvenUnits, 225);
  assert.equal(r.payback, 10);
  assert.equal(r.need, 200000);
  assert.equal(r.lowMonth, 0);
  assert.equal(readBook({ settings: {}, projects: [], simulations: [s] }).simulations[0].name, 'Restaurant');
});

test('daily streak: quiet days survive validation and merges, sample projects do not count', async () => {
  const { activeDays, joinBooks, emptyBook, newProject } = await import('../biz/ledger.mjs');
  const b = emptyBook();
  const p = newProject('Savonnerie', true);
  p.transactions.push({ id: 't1', kind: 'income', amount: 5000, date: '2026-12-04', walletId: p.wallets[0].id });
  p.capital.push({ id: 'c1', amount: 20000, date: '2026-12-01', walletId: null, label: 'Apport' });
  const sample = { ...newProject('Exemple', true), sample: true };
  sample.transactions.push({ id: 't2', kind: 'income', amount: 1, date: '2026-12-02', walletId: sample.wallets[0].id });
  b.projects.push(p, sample);
  b.quietDays = ['2026-12-05', 'nope', '2026-12-05', '2026-12-03'];
  const r = readBook(b);
  assert.deepEqual(r.quietDays, ['2026-12-03', '2026-12-05']);
  assert.deepEqual(activeDays(r).sort(), ['2026-12-01', '2026-12-03', '2026-12-04', '2026-12-05']);
  assert.deepEqual(readBook({ settings: {}, projects: [] }).quietDays, []);
  const joined = joinBooks({ ...r, quietDays: ['2026-12-06'] }, r);
  assert.deepEqual(joined.quietDays, ['2026-12-03', '2026-12-05', '2026-12-06']);
});
