// Akwè Biz — data model and calculations. Pure functions only (no DOM, no storage), so they can be tested.

export const DEFAULTS = {
  settings: {
    currency: 'F',
    theme: 'dark',
    incomeTypes: ['Product Sale', 'Service', 'Sponsorship', 'Affiliate', 'Other'],
    expenseTypes: [
      'Production',
      'Packaging',
      'Shipping',
      'Software',
      'Marketing/Ads',
      'Salaries',
      'Taxes/Fees',
      'Utilities',
      'Other',
    ],
    targetIncome: 0,
  },
  projects: [],
  simulations: [],
  quietDays: [], // days the owner said nothing happened (daily streak)
};
export const TEMPLATES = {
  product_business: {
    label: 'Product Business',
    type: 'inco',
    features: { products: true },
    expenseCategories: [
      'Production',
      'Packaging',
      'Shipping',
      'Software',
      'Marketing/Ads',
      'Taxes/Fees',
    ],
  },
  service_business: {
    label: 'Service Business',
    type: 'inco',
    features: { products: false },
    expenseCategories: ['Software', 'Travel', 'Marketing/Ads', 'Taxes/Fees'],
  },
  home_maintenance: {
    label: 'Home Maintenance',
    type: 'expo',
    features: { products: false },
    expenseCategories: ['Gas', 'Electricity', 'Water', 'Internet', 'Repairs', 'Rent/HOA', 'Trash'],
  },
  fashion_cosmetics: {
    label: 'Fashion & Cosmetics',
    type: 'duo',
    features: { products: true },
    expenseCategories: ['Raw Materials', 'Packaging', 'Marketing/Ads', 'Logistics', 'Software'],
  },
  health_wellness: {
    label: 'Health & Wellness',
    type: 'expo',
    features: { products: false },
    expenseCategories: ['Doctor Visits', 'Pharmacy', 'Insurance', 'Fitness', 'Therapy'],
  },
  transportation: {
    label: 'Transportation',
    type: 'expo',
    features: { products: false },
    expenseCategories: ['Fuel', 'Maintenance', 'Insurance', 'Transit Passes', 'Parking'],
  },
  food_groceries: {
    label: 'Food & Groceries',
    type: 'expo',
    features: { products: false },
    expenseCategories: ['Groceries', 'Dining Out', 'Delivery'],
  },
  education: {
    label: 'Education',
    type: 'expo',
    features: { products: false },
    expenseCategories: ['Tuition', 'Books', 'Courses', 'Software', 'Supplies'],
  },
};
// Expense categories offered to a new project (stored in English, shown translated).
export const BIZ_CATEGORIES = [
  'Raw Materials',
  'Stock',
  'Packaging',
  'Transport',
  'Marketing/Ads',
  'Salaries',
  'Rent',
  'Utilities',
  'Equipment',
  'Software',
  'Taxes/Fees',
  'Other',
];

export const uid = () => crypto.randomUUID();
export const localDate = (d = new Date()) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const dateValue = (s) => new Date(s + 'T12:00:00');
export const ALL_TIME = ['0000-01-01', '9999-12-31'];
export function rangeFor(key, now = new Date()) {
  const end = new Date(now),
    start = new Date(now);
  if (key === 'all') return [...ALL_TIME];
  if (key === 'month') start.setDate(1);
  if (key === 'lastmonth') {
    start.setMonth(start.getMonth() - 1, 1);
    end.setDate(0);
  }
  if (key === '7d' || key === '30d' || key === '90d')
    start.setDate(start.getDate() - parseInt(key) + 1);
  if (key === 'year') start.setMonth(0, 1);
  if (key === 'quarter') start.setMonth(Math.floor(now.getMonth() / 3) * 3, 1);
  if (/^q[1-4]$/.test(key)) {
    const month = (Number(key[1]) - 1) * 3;
    start.setMonth(month, 1);
    end.setMonth(month + 3, 0);
  }
  return [localDate(start), localDate(end)];
}
export const sum = (a) => a.reduce((n, x) => n + Number(x || 0), 0);
export const stock = (p, id) =>
  Number(p.products.find((x) => x.id === id)?.startQty || 0) -
  sum(p.transactions.filter((t) => t.kind === 'income' && t.productId === id).map((t) => t.qty));
// Capital added after setup goes into a wallet; capital noted at setup is already in the opening balances.
export const tracked = (p, w) =>
  Number(w.opening || 0) +
  sum(
    p.transactions
      .filter((t) => t.walletId === w.id)
      .map((t) => (t.kind === 'income' ? +t.amount : -t.amount)),
  ) +
  sum((p.capital || []).filter((c) => c.walletId === w.id).map((c) => c.amount));
export const cashOf = (projects) =>
  sum(projects.flatMap((p) => p.wallets.map((w) => tracked(p, w))));
export const hasProducts = (p) => p.type !== 'expo' && p.features?.products !== false;
export function newProject(name, fr, template = '', type = 'duo') {
  const preset = TEMPLATES[template];
  return {
    id: uid(),
    name,
    type,
    template,
    features: { products: type !== 'expo' && preset?.features.products !== false },
    description: '',
    created: localDate(),
    expenseCategories: [...(preset?.expenseCategories || BIZ_CATEGORIES)],
    products: [],
    transactions: [],
    debts: [],
    recurring: [],
    budgets: [],
    capital: [],
    investments: [],
    wallets: [
      [fr ? 'Espèces' : 'Cash', 'cash'],
      ['Mobile Money', 'momo'],
      [fr ? 'Banque' : 'Bank', 'bank'],
    ].map(([name, type]) => ({
      id: uid(),
      name,
      type,
      opening: 0,
      manual: null,
      manualUpdated: null,
    })),
  };
}
export function emptyBook() {
  const b = structuredClone(DEFAULTS);
  b.settings.currency = 'FCFA';
  return b;
}
export function demo(fr) {
  const book = structuredClone(DEFAULTS),
    p = newProject(fr ? 'Boutique exemple' : 'Example shop', fr, 'fashion_cosmetics');
  const names = fr
    ? ['Beurre de karité', 'Savon noir', 'Sac en wax']
    : ['Shea body butter', 'Black soap', 'Wax print tote bag'];
  p.sample = true;
  p.products = names.map((name, i) => ({
    id: uid(),
    name,
    itemKind: 'product',
    price: [9500, 2500, 7500][i],
    sku: ['SB-001', 'BS-001', 'TB-001'][i],
    startQty: [50, 80, 30][i],
    batch: [10, 20, 1][i],
    costs: [
      [
        [fr ? 'Karité brut' : 'Raw shea', 28000],
        [fr ? 'Pots' : 'Jars', 6000],
      ],
      [
        [fr ? 'Matières' : 'Materials', 18000],
        [fr ? 'Emballage' : 'Packaging', 4000],
      ],
      [
        ['Wax', 2500],
        [fr ? 'Couture' : 'Sewing', 1500],
      ],
    ][i].map(([label, amount]) => ({ id: uid(), label, amount })),
  }));
  p.wallets.forEach((w, i) => (w.opening = [10000, 25000, 50000][i]));
  Object.assign(p.wallets[1], { manual: 24000, manualUpdated: localDate() });
  const base = { date: localDate(), walletId: p.wallets[0].id, currency: 'F' };
  p.transactions = [
    {
      ...base,
      id: uid(),
      kind: 'income',
      type: 'Product Sale',
      productId: p.products[0].id,
      qty: 3,
      unitPrice: 9500,
      amount: 28500,
    },
    {
      ...base,
      id: uid(),
      kind: 'expense',
      type: 'Marketing/Ads',
      label: fr ? 'Publicité Instagram' : 'Instagram ads',
      amount: 12000,
    },
  ];
  p.debts = [
    {
      id: uid(),
      name: fr ? 'Location imprimante' : 'Printer lease',
      direction: 'owe',
      total: 60000,
      remaining: 30000,
      due: localDate(),
      status: 'open',
    },
  ];
  p.recurring = [
    {
      id: uid(),
      kind: 'expense',
      label: 'Internet',
      amount: 15000,
      cadence: 'monthly',
      day: 5,
      type: 'Utilities',
    },
    {
      id: uid(),
      kind: 'income',
      label: fr ? 'Contrat grossiste' : 'Wholesale retainer',
      amount: 80000,
      cadence: 'monthly',
      day: 10,
      type: 'Service',
    },
  ];
  p.capital = [
    { id: uid(), label: fr ? 'Mon épargne' : 'My savings', source: 'owner', amount: 150000, date: localDate(), walletId: null },
  ];
  p.investments = [
    { id: uid(), label: fr ? 'Stock de départ' : 'Starting stock', category: 'stock', amount: 65000, date: localDate() },
  ];
  book.projects.push(p);
  return book;
}

const numeric = (v) =>
  (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) &&
  Number.isFinite(Number(v));
const checkIds = (rows) => {
  const ids = new Set();
  for (const r of rows) {
    if (!r || typeof r.id !== 'string' || !r.id || ids.has(r.id)) throw Error('id');
    ids.add(r.id);
  }
};
// Migrate missing legacy fields on a copy. Reject malformed imports before replacing a book.
export function readBook(input) {
  if (!input?.settings || typeof input.settings !== 'object' || !Array.isArray(input.projects))
    throw Error('book');
  if (Array.isArray(input.settings)) throw Error('settings');
  const b = structuredClone(input);
  b.settings = { ...structuredClone(DEFAULTS.settings), ...b.settings };
  if (
    typeof b.settings.currency !== 'string' ||
    !['expenseTypes', 'incomeTypes'].every(
      (k) => Array.isArray(b.settings[k]) && b.settings[k].every((s) => typeof s === 'string'),
    )
  )
    throw Error('settings');
  if (b.settings.currency === 'Franc') b.settings.currency = 'F';
  checkIds(b.projects);
  for (const p of b.projects) {
    if (typeof p.name !== 'string') throw Error('project');
    for (const k of [
      'transactions',
      'products',
      'wallets',
      'debts',
      'recurring',
      'budgets',
      'capital',
      'investments',
    ]) {
      p[k] ??= [];
      if (!Array.isArray(p[k])) throw Error(k);
      checkIds(p[k]);
    }
    // Validate fields used in calculations before accepting an imported or remote book.
    for (const [key, fields] of Object.entries({
      products: ['price', 'startQty', 'batch'],
      wallets: ['opening', 'manual'],
      debts: ['total', 'remaining'],
      recurring: ['amount', 'day', 'weekday'],
      budgets: ['cap'],
      transactions: ['qty', 'unitPrice', 'months'],
      capital: ['amount'],
      investments: ['amount'],
    })) {
      for (const row of p[key]) {
        if (fields.some((f) => row[f] != null && !numeric(row[f]))) throw Error(key);
      }
    }
    if (p.capital.some((c) => !numeric(c.amount)) || p.investments.some((c) => !numeric(c.amount)))
      throw Error('capital');
    for (const pr of p.products) {
      pr.costs ??= [];
      if (!Array.isArray(pr.costs) || pr.costs.some((c) => !c || !numeric(c.amount)))
        throw Error('costs');
      checkIds(pr.costs);
    }
    if (
      p.products.some((pr) => typeof pr.name !== 'string') ||
      p.wallets.some((w) => typeof w.name !== 'string')
    )
      throw Error('name');
    if (
      p.debts.some((d) => typeof d.name !== 'string' || !numeric(d.remaining) || !numeric(d.total))
    )
      throw Error('debt');
    if (
      p.budgets.some(
        (b) =>
          typeof b.category !== 'string' ||
          !/^\d{4}-(0[1-9]|1[0-2])$/.test(b.month) ||
          !numeric(b.cap),
      )
    )
      throw Error('budget');
    if (!p.wallets.length) p.wallets = newProject('', true).wallets;
    p.expenseCategories ??= [...b.settings.expenseTypes];
    if (
      !Array.isArray(p.expenseCategories) ||
      p.expenseCategories.some((c) => typeof c !== 'string')
    )
      throw Error('categories');
    for (const t of p.transactions) {
      if (
        !['income', 'expense', 'draw', 'adjustment'].includes(t.kind) ||
        !numeric(t.amount) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(t.date) ||
        localDate(dateValue(t.date)) !== t.date
      )
        throw Error('transaction');
      t.walletId ||= p.wallets[0].id;
      if (t.currency === 'Franc') t.currency = 'F';
    }
  }
  b.quietDays = cleanDays(b.quietDays);
  b.simulations ??= [];
  if (!Array.isArray(b.simulations)) throw Error('simulations');
  checkIds(b.simulations);
  for (const s of b.simulations) {
    for (const k of ['products', 'startup', 'fixed', 'capital']) {
      s[k] ??= [];
      if (!Array.isArray(s[k]) || s[k].some((r) => !r || typeof r !== 'object'))
        throw Error('simulation');
      checkIds(s[k]);
    }
    if (typeof s.name !== 'string') throw Error('simulation');
  }
  return b;
}
// A book that never reached the cloud (made offline, or before sync was set up) joins the cloud
// book: its projects and simulations are added, the cloud keeps everything it already has.
export function joinBooks(cloud, local) {
  const b = structuredClone(cloud);
  const have = (list) => new Set(list.map((x) => x.id));
  const projects = have(b.projects),
    sims = have(b.simulations);
  for (const p of local.projects) if (!p.sample && !projects.has(p.id)) b.projects.push(structuredClone(p));
  for (const s of local.simulations || []) if (!sims.has(s.id)) b.simulations.push(structuredClone(s));
  b.quietDays = cleanDays([...(b.quietDays || []), ...(local.quietDays || [])]);
  return b;
}

// ── Daily streak ──────────────────────────────────────────────────────────
const cleanDays = (list) =>
  [...new Set((Array.isArray(list) ? list : []).filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))]
    .sort()
    .slice(-800);
// A day counts when a sale, an expense or money put in was noted for it, or when the owner said nothing happened.
export function activeDays(book) {
  const days = [...(book.quietDays || [])];
  for (const p of book.projects) {
    if (p.sample) continue;
    for (const t of p.transactions) if (t.date) days.push(String(t.date).slice(0, 10));
    for (const c of p.capital || []) if (c.date) days.push(String(c.date).slice(0, 10));
  }
  return days;
}
// Charge the wallet once. Allocate cents across covered months, clamping the payment
// day to month end and putting the rounding remainder in the final instalment.
export function postings(tx) {
  if (tx.kind !== 'expense') return tx.kind === 'income' ? [tx] : [];
  const count = Math.min(120, Math.max(1, Math.trunc(Number(tx.months) || 1)));
  if (count === 1) return [tx];
  const start = dateValue(tx.date),
    cents = Math.round(Number(tx.amount) * 100),
    part = Math.floor(cents / count);
  return Array.from({ length: count }, (_, i) => {
    const last = new Date(start.getFullYear(), start.getMonth() + i + 1, 0);
    last.setDate(Math.min(last.getDate(), start.getDate()));
    return {
      ...tx,
      date: localDate(last),
      amount: (i === count - 1 ? cents - part * i : part) / 100,
    };
  });
}
export function metrics(projects, [start, end]) {
  const entries = projects
    .flatMap((p) => p.transactions.flatMap(postings))
    .filter((t) => t.date >= start && t.date <= end);
  const revenue = sum(entries.filter((t) => t.kind === 'income').map((t) => t.amount));
  const expenses = sum(entries.filter((t) => t.kind === 'expense').map((t) => t.amount));
  return {
    entries,
    revenue,
    expenses,
    profit: revenue - expenses,
    margin: revenue > 0 ? (revenue - expenses) / revenue : null,
    ratio: revenue > 0 ? expenses / revenue : null,
  };
}
export function health(projects, m) {
  const wallets = projects.flatMap((p) =>
    p.wallets
      .filter((w) => w.manual != null)
      .map((w) => ({ p, w, delta: +w.manual - tracked(p, w) })),
  );
  const items = projects.flatMap((p) =>
    p.products.filter((pr) => pr.itemKind !== 'service').map((pr) => stock(p, pr.id)),
  );
  const owing = sum(
    projects.flatMap((p) =>
      p.debts.filter((d) => d.direction === 'owe' && d.status !== 'paid').map((d) => d.remaining),
    ),
  );
  const cash = cashOf(projects);
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const parts = [
    m.margin === null ? null : clamp(m.margin),
    wallets.length
      ? wallets.filter((w) => Math.abs(w.delta) < 0.005).length / wallets.length
      : null,
    cash > 0 || owing > 0 ? (owing ? clamp(1 - owing / Math.max(1, cash)) : 1) : null,
    items.length ? items.filter((n) => n > 0).length / items.length : null,
  ];
  const available = parts.filter((n) => n !== null);
  return {
    parts,
    score: available.length ? Math.round((100 * sum(available)) / available.length) : null,
    variances: wallets.filter((w) => Math.abs(w.delta) >= 0.005),
  };
}

// ── Cost price, running costs, break-even, payback ──────────────────────────
// Costs are entered for a batch (e.g. 20 soaps); the unit cost divides by the batch size.
export const unitCost = (pr) =>
  sum((pr?.costs || []).map((c) => c.amount)) / Math.max(1, Number(pr?.batch) || 1);
export const hasCost = (pr) => (pr?.costs || []).some((c) => Number(c.amount) > 0);
export const unitMargin = (pr) => Number(pr?.price || 0) - unitCost(pr);
export const monthlyOf = (r) =>
  Number(r.amount || 0) * (r.cadence === 'weekly' ? 52 / 12 : r.cadence === 'yearly' ? 1 / 12 : 1);
export const fixedMonthly = (projects) =>
  sum(projects.flatMap((p) => p.recurring.filter((r) => r.kind !== 'income').map(monthlyOf)));
export const regularIncomeMonthly = (projects) =>
  sum(projects.flatMap((p) => p.recurring.filter((r) => r.kind === 'income').map(monthlyOf)));
export const invested = (projects) =>
  sum(projects.flatMap((p) => (p.investments || []).map((i) => i.amount)));
export const capitalIn = (projects) =>
  sum(projects.flatMap((p) => (p.capital || []).map((c) => c.amount)));

// Units sold per product over the last 90 days set the sales mix; with no sales yet, every priced item counts once.
export function salesMix(projects, now = new Date()) {
  const [start, end] = rangeFor('90d', now);
  const items = projects.flatMap((p) =>
    p.products
      .filter((pr) => Number(pr.price) > 0)
      .map((pr) => ({
        p,
        pr,
        units: sum(
          p.transactions
            .filter(
              (t) =>
                t.kind === 'income' && t.productId === pr.id && t.date >= start && t.date <= end,
            )
            .map((t) => t.qty),
        ),
      })),
  );
  const sold = sum(items.map((i) => i.units));
  return items.map((i) => ({ ...i, weight: sold ? i.units : 1 }));
}
export function breakEven(projects, now = new Date()) {
  const fixed = fixedMonthly(projects),
    mix = salesMix(projects, now).filter((i) => i.weight > 0);
  const w = sum(mix.map((i) => i.weight));
  const revenueMix = sum(mix.map((i) => i.weight * Number(i.pr.price)));
  const marginMix = sum(mix.map((i) => i.weight * unitMargin(i.pr)));
  const rate = revenueMix > 0 ? marginMix / revenueMix : null;
  const costsKnown = mix.some((i) => hasCost(i.pr));
  if (!fixed) return { fixed, revenue: 0, units: 0, rate, costsKnown };
  if (rate === null) return { fixed, revenue: fixed, units: null, rate, costsKnown };
  if (rate <= 0) return { fixed, revenue: null, units: null, rate, costsKnown };
  const revenue = fixed / rate;
  return { fixed, revenue, units: Math.ceil(revenue / (revenueMix / w)), rate, costsKnown };
}
export function payback(projects) {
  const inv = invested(projects),
    profit = metrics(projects, ALL_TIME).profit;
  return { invested: inv, profit, pct: inv > 0 ? Math.min(1, Math.max(0, profit) / inv) : null };
}

// Running costs and regular income: due date and payment for the current month (or week).
export function dueThisPeriod(r, now = new Date()) {
  if (r.cadence === 'weekly') {
    const start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const due = new Date(start);
    due.setDate(start.getDate() + ((Number(r.weekday || 0) + 6) % 7));
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start: localDate(start), end: localDate(end), due: localDate(due) };
  }
  const y = now.getFullYear(),
    m = now.getMonth(),
    last = new Date(y, m + 1, 0).getDate();
  return {
    start: localDate(new Date(y, m, 1)),
    end: localDate(new Date(y, m, last)),
    due: localDate(new Date(y, m, Math.min(last, Math.max(1, Number(r.day) || 1)))),
  };
}
export function chargeStatus(p, r, now = new Date()) {
  const period = dueThisPeriod(r, now);
  const paid = p.transactions.find(
    (t) => t.recurringId === r.id && t.date >= period.start && t.date <= period.end,
  );
  // A cost added after this period's due date starts with the next period.
  const notYet = !paid && !!r.since && r.since > period.due;
  return { ...period, paid: paid || null, notYet, late: !paid && !notYet && period.due < localDate(now) };
}

// Months in which the books have entries, newest first, with revenue and expenses.
export function byMonth(projects) {
  const months = new Map();
  for (const p of projects)
    for (const t of p.transactions.flatMap(postings)) {
      const k = t.date.slice(0, 7),
        row = months.get(k) || { revenue: 0, expenses: 0 };
      row[t.kind === 'income' ? 'revenue' : 'expenses'] += Number(t.amount);
      months.set(k, row);
    }
  return [...months]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, r]) => ({ month, ...r, profit: r.revenue - r.expenses }));
}

// ── Simulations: a project on paper, before launch ──────────────────────────
export function newSimulation(name = '', icon = '🚀') {
  const now = new Date().toISOString();
  return {
    id: uid(),
    name,
    icon,
    created: now,
    updated: now,
    months: 12,
    growth: 0,
    products: [],
    startup: [],
    fixed: [],
    capital: [],
  };
}
export function simulate(sim) {
  const products = sim.products || [],
    num = (v) => Math.max(0, Number(v) || 0);
  const units = sum(products.map((p) => num(p.units)));
  const revenue = sum(products.map((p) => num(p.price) * num(p.units)));
  const variable = sum(products.map((p) => num(p.cost) * num(p.units)));
  const margin = revenue - variable;
  const fixed = sum((sim.fixed || []).map((r) => num(r.amount)));
  const startup = sum((sim.startup || []).map((r) => num(r.amount)));
  const capital = sum((sim.capital || []).map((r) => num(r.amount)));
  const result = margin - fixed;
  const rate = revenue > 0 ? margin / revenue : null;
  const breakEvenRevenue = !fixed ? 0 : rate > 0 ? fixed / rate : null;
  const breakEvenUnits =
    breakEvenRevenue === null || !units ? null : Math.ceil(breakEvenRevenue / (revenue / units));
  const months = Math.min(36, Math.max(3, Math.trunc(Number(sim.months) || 12)));
  const growth = Math.max(-50, Math.min(100, Number(sim.growth) || 0)) / 100;
  let cash = capital - startup,
    cumulative = 0,
    low = cash,
    lowMonth = 0,
    paybackMonth = startup > 0 ? null : 0;
  const path = [];
  for (let m = 1; m <= 120; m++) {
    const monthResult = margin * Math.pow(1 + growth, m - 1) - fixed;
    cumulative += monthResult;
    if (m <= months) {
      cash += monthResult;
      path.push({ month: m, result: monthResult, cash });
      if (cash < low) {
        low = cash;
        lowMonth = m;
      }
    }
    if (paybackMonth === null && cumulative >= startup) paybackMonth = m;
    if (m >= months && paybackMonth !== null) break;
  }
  return {
    units,
    revenue,
    variable,
    margin,
    fixed,
    result,
    startup,
    capital,
    rate,
    breakEvenRevenue,
    breakEvenUnits,
    path,
    low,
    lowMonth,
    need: Math.max(0, -low),
    payback: paybackMonth,
    months,
  };
}
// Start a simulation from real projects: products with their cost price, running costs, capital.
export function simFromProjects(projects, name, icon, now = new Date()) {
  const s = newSimulation(name, icon);
  const [start, end] = rangeFor('90d', now);
  s.products = projects.flatMap((p) =>
    p.products.map((pr) => ({
      id: uid(),
      name: pr.name,
      price: Number(pr.price) || 0,
      cost: Math.round(unitCost(pr)),
      units: Math.round(
        sum(
          p.transactions
            .filter(
              (t) =>
                t.kind === 'income' && t.productId === pr.id && t.date >= start && t.date <= end,
            )
            .map((t) => t.qty),
        ) / 3,
      ),
    })),
  );
  s.fixed = projects.flatMap((p) =>
    p.recurring
      .filter((r) => r.kind !== 'income')
      .map((r) => ({ id: uid(), label: r.label, amount: Math.round(monthlyOf(r)) })),
  );
  s.startup = projects.flatMap((p) =>
    (p.investments || []).map((i) => ({ id: uid(), label: i.label, amount: Number(i.amount) })),
  );
  s.capital = projects.flatMap((p) =>
    (p.capital || []).map((c) => ({ id: uid(), label: c.label, amount: Number(c.amount) })),
  );
  return s;
}
