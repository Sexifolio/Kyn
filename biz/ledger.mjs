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

export const uid = () => crypto.randomUUID();
export const localDate = (d = new Date()) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const dateValue = (s) => new Date(s + 'T12:00:00');
export function rangeFor(key, now = new Date()) {
  const end = new Date(now),
    start = new Date(now);
  if (key === 'month') start.setDate(1);
  if (key === '7d' || key === '30d') start.setDate(start.getDate() - parseInt(key) + 1);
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
export const tracked = (p, w) =>
  Number(w.opening || 0) +
  sum(
    p.transactions
      .filter((t) => t.walletId === w.id)
      .map((t) => (t.kind === 'income' ? +t.amount : -t.amount)),
  );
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
    expenseCategories: [...(preset?.expenseCategories || DEFAULTS.settings.expenseTypes)],
    products: [],
    transactions: [],
    debts: [],
    recurring: [],
    budgets: [],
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
    price: [9500, 2500, 7500][i],
    sku: ['SB-001', 'BS-001', 'TB-001'][i],
    startQty: [50, 80, 30][i],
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
  book.projects.push(p);
  return book;
}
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
  const checkIds = (rows) => {
    const ids = new Set();
    for (const r of rows) {
      if (!r || typeof r.id !== 'string' || !r.id || ids.has(r.id)) throw Error('id');
      ids.add(r.id);
    }
  };
  checkIds(b.projects);
  for (const p of b.projects) {
    if (typeof p.name !== 'string') throw Error('project');
    for (const k of ['transactions', 'products', 'wallets', 'debts', 'recurring', 'budgets']) {
      p[k] ??= [];
      if (!Array.isArray(p[k])) throw Error(k);
      checkIds(p[k]);
    }
    // Validate fields used in calculations before accepting an imported or remote book.
    const numeric = (v) =>
      (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) &&
      Number.isFinite(Number(v));
    for (const [key, fields] of Object.entries({
      products: ['price', 'startQty'],
      wallets: ['opening', 'manual'],
      debts: ['total', 'remaining'],
      recurring: ['amount', 'day', 'weekday'],
      budgets: ['cap'],
      transactions: ['qty', 'unitPrice', 'months'],
    })) {
      for (const row of p[key]) {
        if (fields.some((f) => row[f] != null && !numeric(row[f]))) throw Error(key);
      }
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
  return b;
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
  const cash = sum(projects.flatMap((p) => p.wallets.map((w) => tracked(p, w))));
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
