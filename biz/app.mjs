import * as store from './storage.mjs';
import {
  DEFAULTS,
  TEMPLATES,
  uid,
  localDate,
  rangeFor,
  sum,
  tracked,
  stock,
  hasProducts,
  newProject,
  metrics,
  health,
  postings,
  readBook,
} from './ledger.mjs';

const $ = (s) => document.querySelector(s);
let fr = localStorage.getItem('ff-lang') !== 'en';
const L = (f, e) => (fr ? f : e);
const h = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const frNames = {
  'Product Sale': 'Vente de produit',
  Sponsorship: 'Parrainage',
  Affiliate: 'Affiliation',
  Other: 'Autre',
  'Raw Materials': 'Matières premières',
  Packaging: 'Emballage',
  'Marketing/Ads': 'Publicité',
  Software: 'Logiciels',
  Logistics: 'Logistique',
  Shipping: 'Expédition',
  Salaries: 'Salaires',
  'Taxes/Fees': 'Taxes et frais',
  Utilities: 'Eau et électricité',
  Travel: 'Déplacements',
  Gas: 'Gaz',
  Electricity: 'Électricité',
  Water: 'Eau',
  Repairs: 'Réparations',
  'Rent/HOA': 'Loyer et charges',
  Trash: 'Déchets',
  'Doctor Visits': 'Consultations',
  Pharmacy: 'Pharmacie',
  Insurance: 'Assurance',
  Fitness: 'Sport',
  Therapy: 'Thérapie',
  Fuel: 'Carburant',
  Maintenance: 'Entretien',
  'Transit Passes': 'Abonnements transport',
  Parking: 'Stationnement',
  Groceries: 'Courses',
  'Dining Out': 'Restauration',
  Delivery: 'Livraison',
  Tuition: 'Scolarité',
  Books: 'Livres',
  Courses: 'Formations',
  Supplies: 'Fournitures',
  'Product Business': 'Vente de produits',
  'Service Business': 'Prestations de services',
  'Home Maintenance': 'Entretien du foyer',
  'Fashion & Cosmetics': 'Mode et cosmétiques',
  'Health & Wellness': 'Santé et bien-être',
  Transportation: 'Transport',
  'Food & Groceries': 'Alimentation',
  Education: 'Éducation',
  'Debt Payment': 'Paiement fournisseur',
  'Debt Collection': 'Règlement client',
};
const term = (s) => (fr && Object.hasOwn(frNames, s) ? frNames[s] : s);
const money = (n) =>
  new Intl.NumberFormat(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 2 }).format(n) +
  ' ' +
  store.book().settings.currency;
const pct = (n) =>
  n == null
    ? '—'
    : new Intl.NumberFormat(fr ? 'fr-FR' : 'en-GB', {
        style: 'percent',
        maximumFractionDigits: 1,
      }).format(n);
const btn = (act, label, attrs = '', cls = 'quiet') =>
  `<button type="button" class="${cls}" data-act="${act}" ${attrs}>${h(label)}</button>`;
const opts = (pairs, value) =>
  pairs
    .map(([v, n]) => `<option value="${h(v)}" ${v === value ? 'selected' : ''}>${h(n)}</option>`)
    .join('');
const field = (name, label, control) => `<label>${h(label)}${control}</label>`;
const input = (n, label, type = 'text', v = '', attrs = '') =>
  field(n, label, `<input name="${n}" type="${type}" value="${h(v)}" ${attrs}>`);
const select = (n, label, pairs, v) =>
  field(n, label, `<select name="${n}">${opts(pairs, v)}</select>`);
const panel = (title, body, actions = '') =>
  `<section class="panel"><header><h2>${h(title)}</h2>${actions}</header>${body}</section>`;
const empty = () =>
  `<p class="empty">${L('Aucune donnée pour cette sélection.', 'No entries for this selection.')}</p>`;
const table = (headers, rows) =>
  rows.length
    ? `<div class="table-scroll"><table><thead><tr>${headers.map((s) => '<th>' + h(s) + '</th>').join('')}</tr></thead><tbody>${rows.map((row) => '<tr>' + row.map((cell, i) => `<td data-label="${h(headers[i])}">${cell}</td>`).join('') + '</tr>').join('')}</tbody></table></div>`
    : empty();
const refs = (p, id) => `data-p="${h(p.id)}" data-id="${h(id)}"`;
const projects = () => store.book().projects;
let scope = '',
  tab = 'dashboard',
  period = '30d',
  range = rangeFor(period),
  filterKind = '',
  filterType = '',
  search = '';
const selection = () => (scope ? projects().filter((p) => p.id === scope) : projects());
const entries = () =>
  selection()
    .flatMap((p) => p.transactions.map((t) => ({ p, t })))
    .filter(({ t }) => t.date >= range[0] && t.date <= range[1])
    .sort((a, b) => b.t.date.localeCompare(a.t.date));
const nav = () => [
  ['dashboard', L('Vue d’ensemble', 'Overview')],
  ['wallets', L('Portefeuilles', 'Wallets')],
  ['products', L('Produits et services', 'Products & services')],
  ['transactions', L('Transactions', 'Transactions')],
  ['debts', L('Crédits et dettes', 'Debts & credit')],
  ['planning', L('Prévisions', 'Planning')],
  ['reports', L('Rapports', 'Reports')],
];
const kinds = () => ({
  income: L('Recette', 'Income'),
  expense: L('Dépense', 'Expense'),
  draw: L('Prélèvement perso', 'Owner draw'),
  adjustment: L('Ajustement de solde', 'Balance adjustment'),
});
const syncLabels = () => ({
  local: L('Sur cet appareil', 'On this device'),
  offline: L('Hors ligne', 'Offline'),
  syncing: L('Synchronisation…', 'Syncing…'),
  synced: L('Synchronisé', 'Synced'),
  pending: L('En attente de synchro', 'Changes pending'),
  conflict: L('Versions à comparer', 'Conflicting versions'),
  auth: L('Reconnectez-vous', 'Sign in again'),
  error: L('Synchro à réessayer', 'Sync needs attention'),
});
function notice(msg) {
  const box = dialog.open ? $('#dialogNotice') : $('#notice');
  if (!box) return;
  box.textContent = msg;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => (box.textContent = ''), 6500);
}
function fail(e) {
  notice(
    e.message === 'stale'
      ? L(
          'Une autre fenêtre a modifié ce livre. Recharge la page.',
          'Another tab changed this book. Reload this page.',
        )
      : L('Action impossible. ', 'Could not complete action. ') + (e.message || e),
  );
}
const amount = (n) => h(money(n));
function render() {
  document.documentElement.lang = fr ? 'fr' : 'en';
  document.documentElement.dataset.theme = store.book().settings.theme;
  if (scope && !projects().some((p) => p.id === scope)) scope = '';
  $('#app').innerHTML =
    `<aside><a class="brand" href="/"><img src="/brand/akwe-biz.svg" alt="Akwè Biz"></a><a class="mobile-che" href="/che/">Akwè Ché ↗</a>
    <nav>${nav()
      .map(([k, s]) =>
        btn('tab', s, `data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}`, 'nav-item'),
      )
      .join('')}</nav>
    <div class="rail-bottom"><a href="/">${L('Accueil Akwè', 'Akwè home')} ↗</a><a href="/che/">Akwè Ché ↗</a>${btn('settings', L('Réglages', 'Settings'))}</div></aside>
    <div class="workspace"><div class="controls"><label class="scope">${L('Activité', 'Business')}<select id="scope">${opts([['', L('Tous les projets', 'All projects')], ...projects().map((p) => [p.id, p.name])], scope)}</select></label>
    <button data-act="settings" class="status" id="syncStatus"></button><details id="newMenu"><summary>＋ ${L('Nouveau', 'New')}</summary><div class="menu">${['income', 'expense', 'sell', 'draw', 'project'].map((k, i) => btn(k, [kinds().income, kinds().expense, L('Vente', 'Sale'), kinds().draw, L('Projet', 'Project')][i])).join('')}</div></details></div>
    <header class="page-heading"><div><h1>${nav().find(([k]) => k === tab)[1]}</h1></div>
    <select id="period" aria-label="${L('Période', 'Period')}">${opts([['today', L('Aujourd’hui', 'Today')], ['7d', L('7 derniers jours', 'Last 7 days')], ['30d', L('30 derniers jours', 'Last 30 days')], ['month', L('Ce mois', 'This month')], ...['1', '2', '3', '4'].map((n) => ['q' + n, (fr ? 'T' : 'Q') + n]), ['custom', L('Dates au choix', 'Custom dates')]], period)}</select></header>
    <div id="view"></div><footer><a href="/">Akwè</a> · <a href="/che/">Akwè Ché</a> · ${btn('settings', L('Réglages', 'Settings'))}</footer></div>`;
  $('#scope').onchange = (e) => {
    scope = e.target.value;
    render();
  };
  $('#period').onchange = (e) => {
    if (e.target.value === 'custom') {
      openRange();
      e.target.value = period;
    } else {
      period = e.target.value;
      range = rangeFor(period);
      render();
    }
  };
  renderView();
  syncStatus();
}
function syncStatus() {
  if ($('#syncStatus')) $('#syncStatus').textContent = syncLabels()[store.status];
  if ($('#cloudState')) $('#cloudState').textContent = syncLabels()[store.status];
}
function renderView() {
  const views = {
    dashboard,
    wallets,
    products: productView,
    transactions,
    debts,
    planning,
    reports,
  };
  $('#view').innerHTML = views[tab]();
  if (tab === 'planning') simulate();
}
function kpi(title, value, cls = '') {
  return `<article class="kpi ${cls}"><span>${h(title)}</span><strong>${h(value)}</strong></article>`;
}
function dashboard() {
  const list = selection(),
    m = metrics(list, range),
    v = health(list, m);
  const alerts = v.variances
    .map(
      ({ p, w, delta }) =>
        `<div class="alert"><div><strong>${h(w.name)} · ${amount(delta)}</strong><small>${h(p.name)} · ${L('Écart entre solde compté et solde suivi', 'Counted versus tracked balance')}</small></div>${btn('reconcile', L('Rapprocher', 'Reconcile'), refs(p, w.id))}</div>`,
    )
    .join('');
  const sample = list.some((p) => p.sample)
    ? '<div class="sample"><b>' +
      L('EXEMPLE', 'EXAMPLE') +
      '</b> ' +
      L(
        'Les chiffres incluent la boutique de démonstration.',
        'These figures include the example shop.',
      ) +
      ' ' +
      btn('project', L('Créer ma boutique', 'Create my shop')) +
      '</div>'
    : '';
  return `${sample}<div class="kpis">${kpi(L('Bénéfice', 'Profit'), money(m.profit), 'accent')}${kpi(L('Chiffre d’affaires', 'Revenue'), money(m.revenue))}${kpi(L('Charges de la période', 'Period expenses'), money(m.expenses))}</div>
    <div class="pair">${panel(L('Santé de l’activité', 'Business health'), `<strong class="big">${v.score ?? '—'}<small>/100</small></strong><details><summary>${L('Détail du score', 'Score breakdown')}</summary><p>${L('Poids égaux entre les indicateurs disponibles. Les soldes, dettes et stocks sont ceux d’aujourd’hui.', 'Available indicators have equal weight. Cash, debts and stock use current balances.')}</p>${[L('Marge de la période', 'Period margin'), L('Portefeuilles vérifiés sans écart', 'Verified wallets in balance'), L('Trésorerie non engagée en dettes fournisseurs', 'Cash coverage after supplier debts'), L('Références en stock', 'Products in stock')].map((s, i) => `<div class="line">${s}<b>${pct(v.parts[i])}</b></div>`).join('')}</details>`)}
    ${panel(L('Rentabilité', 'Profitability'), `<div class="line">${L('Marge nette', 'Net margin')}<strong>${pct(m.margin)}</strong></div><div class="line">${L('Dépenses / recettes', 'Expense-to-revenue ratio')}<strong>${pct(m.ratio)}</strong></div><progress aria-label="${L('Dépenses / recettes', 'Expense-to-revenue ratio')}" max="1" value="${Math.min(1, m.ratio ?? 0)}"></progress>${m.ratio === null ? '<small>' + L('Aucune recette sur la période.', 'No revenue for this period.') + '</small>' : ''}`)}</div>
    ${alerts ? panel(L('Écarts à vérifier', 'Wallets to reconcile'), alerts) : ''}${budgetLines(true)}
    ${panel(L('Dernières transactions', 'Recent transactions'), txTable(entries().slice(0, 5), false), btn('tab', L('Tout voir', 'See all'), 'data-tab="transactions"'))}
    ${productStats(list)}${trend(m)}`;
}
function trend(m) {
  const days = new Map();
  for (const t of m.entries) {
    const row = days.get(t.date) || [0, 0, 0];
    row[t.kind === 'income' ? 0 : 1] += +t.amount;
    if (t.productId) row[2] += +t.qty || 0;
    days.set(t.date, row);
  }
  if (!days.size) return '';
  const sorted = [...days].sort(([a], [b]) => a.localeCompare(b)),
    max = Math.max(1, ...sorted.flatMap(([, r]) => r.slice(0, 2)));
  return panel(
    L('Recettes et charges par jour', 'Daily revenue and expenses'),
    sorted
      .map(
        ([date, [rev, exp, units]]) =>
          `<div class="trend"><small>${h(date)}</small><div><i style="width:${(rev / max) * 100}%"></i><i style="width:${(exp / max) * 100}%"></i></div><small>${amount(rev)} / ${amount(exp)} · ${units} ${L('unités', 'units')}</small></div>`,
      )
      .join(''),
  );
}
function productStats(list) {
  const rows = list
    .flatMap((p) =>
      p.products.map((pr) => {
        const sales = p.transactions.filter(
          (t) =>
            t.kind === 'income' &&
            t.productId === pr.id &&
            t.date >= range[0] &&
            t.date <= range[1],
        );
        return [pr.name, sum(sales.map((t) => t.qty)), sum(sales.map((t) => t.amount))];
      }),
    )
    .filter((r) => r[1] || r[2])
    .sort((a, b) => b[2] - a[2])
    .slice(0, 8);
  return rows.length
    ? panel(
        L('Meilleures ventes', 'Top sellers'),
        table(
          [L('Article', 'Item'), L('Unités', 'Units'), L('Recettes', 'Revenue')],
          rows.map(([s, n, a]) => [h(s), n, amount(a)]),
        ),
      )
    : '';
}
function wallets() {
  return panel(
    L('Soldes actuels', 'Current balances'),
    table(
      [
        L('Portefeuille', 'Wallet'),
        L('Ouverture', 'Opening'),
        L('Suivi', 'Tracked'),
        L('Compté', 'Counted'),
        L('Écart', 'Variance'),
        '',
      ],
      selection().flatMap((p) =>
        p.wallets.map((w) => [
          named(w.name, p),
          amount(w.opening || 0),
          amount(tracked(p, w)),
          w.manual == null ? '—' : amount(w.manual) + '<small>' + h(w.manualUpdated) + '</small>',
          w.manual == null ? '—' : amount(+w.manual - tracked(p, w)),
          btn('reconcile', L('Vérifier', 'Reconcile'), refs(p, w.id)),
        ]),
      ),
    ),
    btn('wallet', L('＋ Portefeuille', '＋ Wallet')),
  );
}
function named(label, p) {
  return '<b>' + h(label) + '</b>' + (!scope ? '<small>' + h(p.name) + '</small>' : '');
}
function productView() {
  return panel(
    L('Catalogue', 'Catalog'),
    table(
      [
        L('Produit ou service', 'Product or service'),
        L('Prix', 'Price'),
        L('Vendus', 'Sold'),
        L('Recettes', 'Revenue'),
        'Stock',
        '',
      ],
      selection().flatMap((p) =>
        p.products.map((pr) => {
          const sales = p.transactions.filter(
            (t) =>
              t.kind === 'income' &&
              t.productId === pr.id &&
              t.date >= range[0] &&
              t.date <= range[1],
          );
          return [
            named(pr.name, p) + '<small>' + h(pr.sku) + '</small>',
            amount(pr.price),
            sum(sales.map((t) => t.qty)),
            amount(sum(sales.map((t) => t.amount))),
            pr.itemKind === 'service' ? '—' : stock(p, pr.id),
            btn('sell', L('Vendre', 'Sell'), refs(p, pr.id), 'mini-primary') +
              btn('product', L('Modifier', 'Edit'), refs(p, pr.id)) +
              btn(
                'delete-product',
                '×',
                refs(p, pr.id) + ' aria-label="' + L('Supprimer', 'Delete') + '"',
              ),
          ];
        }),
      ),
    ),
    btn('product', L('＋ Article', '＋ Item')),
  );
}
function txTable(rows, actions = true) {
  return table(
    [
      L('Libellé', 'Description'),
      'Date',
      'Type',
      L('Portefeuille', 'Wallet'),
      L('Montant', 'Amount'),
      ...(actions ? [''] : []),
    ],
    rows.map(({ p, t }) => [
      named(
        p.products.find((pr) => pr.id === t.productId)?.name ||
          t.label ||
          term(t.type) ||
          kinds()[t.kind],
        p,
      ),
      h(t.date),
      h(kinds()[t.kind]) +
        (t.months > 1 ? '<small>' + t.months + ' ' + L('mois', 'months') + '</small>' : ''),
      h(p.wallets.find((w) => w.id === t.walletId)?.name ?? '—'),
      amount(t.amount),
      ...(actions
        ? [
            t.debtId || t.kind === 'adjustment'
              ? '—'
              : (t.kind === 'draw' ? btn('to-che', '→ Akwè Ché', refs(p, t.id)) : '') +
                btn('edit-tx', L('Modifier', 'Edit'), refs(p, t.id)) +
                btn(
                  'delete-tx',
                  '×',
                  refs(p, t.id) + ' aria-label="' + L('Supprimer', 'Delete') + '"',
                ),
          ]
        : []),
    ]),
  );
}
function filteredTx() {
  return entries().filter(
    ({ p, t }) =>
      (!filterKind || t.kind === filterKind) &&
      (!filterType || t.type === filterType) &&
      [t.label, term(t.type), p.products.find((pr) => pr.id === t.productId)?.name].some((s) =>
        String(s || '')
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
  );
}
function transactions() {
  const types = [
    ...new Set(
      entries()
        .map((o) => o.t.type)
        .filter(Boolean),
    ),
  ];
  if (!types.includes(filterType)) filterType = '';
  return panel(
    L('Journal des opérations', 'Transaction journal'),
    `<div class="filters"><input id="search" aria-label="${L('Rechercher', 'Search')}" placeholder="${L('Rechercher un libellé ou un produit', 'Search description or product')}" value="${h(search)}"><select id="kind" aria-label="Type">${opts([['', L('Tous les mouvements', 'All movements')], ...Object.entries(kinds())], filterKind)}</select><select id="category" aria-label="${L('Catégorie', 'Category')}">${opts([['', L('Toutes les catégories', 'All categories')], ...types.map((s) => [s, term(s)])], filterType)}</select></div><div id="txRows">${txTable(filteredTx())}</div>`,
    btn('categories', L('Catégories', 'Categories')),
  );
}
function debts() {
  const now = localDate(),
    week = new Date();
  week.setDate(week.getDate() + 7);
  return panel(
    L('Règlements et échéances', 'Payments and due dates'),
    table(
      [
        L('Client ou fournisseur', 'Customer or supplier'),
        L('Sens', 'Direction'),
        'Total',
        L('Restant', 'Remaining'),
        L('Échéance', 'Due date'),
        L('État', 'Status'),
        '',
      ],
      selection().flatMap((p) =>
        p.debts.map((d) => {
          const paid = d.status === 'paid',
            due = d.due || '';
          const reminder = paid
            ? L('Soldé', 'Paid')
            : due && due < now
              ? L('En retard', 'Overdue')
              : due === now
                ? L('Aujourd’hui', 'Today')
                : due && due <= localDate(week)
                  ? L('Sous 7 jours', 'Within 7 days')
                  : L('En cours', 'Open');
          return [
            named(d.name, p),
            h(d.direction === 'owe' ? L('À payer', 'Payable') : L('À encaisser', 'Receivable')),
            amount(d.total),
            amount(paid ? 0 : d.remaining),
            h(due || '—'),
            '<span class="badge">' + reminder + '</span>',
            (paid ? '' : btn('pay', L('Régler', 'Record payment'), refs(p, d.id))) +
              btn(
                'debt-status',
                paid ? L('Rouvrir', 'Reopen') : L('Marquer soldé', 'Mark settled'),
                refs(p, d.id),
              ),
          ];
        }),
      ),
    ),
    btn('debt', L('＋ Crédit / dette', '＋ Credit / debt')),
  );
}
let budgetMonth = localDate().slice(0, 7);
function budgetLines(alertsOnly = false) {
  const month = alertsOnly ? localDate().slice(0, 7) : budgetMonth;
  const rows = selection().flatMap((p) =>
    p.budgets
      .filter((b) => b.month === month)
      .map((b) => {
        const spent = sum(
          p.transactions
            .flatMap(postings)
            .filter(
              (t) => t.kind === 'expense' && t.type === b.category && t.date.startsWith(month),
            )
            .map((t) => t.amount),
        );
        if (alertsOnly && spent <= b.cap) return null;
        return [
          named(term(b.category), p),
          amount(b.cap),
          amount(spent),
          spent > b.cap
            ? '<strong class="warn">' +
              L('Dépassé de ', 'Over by ') +
              amount(spent - b.cap) +
              '</strong>'
            : amount(b.cap - spent),
          alertsOnly ? '' : btn('budget', L('Modifier', 'Edit'), refs(p, b.id)),
        ];
      })
      .filter(Boolean),
  );
  if (alertsOnly && !rows.length) return '';
  return panel(
    alertsOnly
      ? L('Budgets dépassés ce mois', 'Over budget this month')
      : L('Budgets par catégorie', 'Category budgets'),
    (alertsOnly
      ? ''
      : input('budgetMonth', L('Mois', 'Month'), 'month', month, 'id="budgetMonth" required')) +
      table(
        [
          L('Catégorie', 'Category'),
          L('Plafond', 'Cap'),
          L('Charges', 'Expenses'),
          L('Écart au plafond', 'Budget remaining'),
          '',
        ],
        rows,
      ),
    alertsOnly ? '' : btn('budget', L('＋ Plafond', '＋ Budget')),
  );
}
function planning() {
  const b = store.book(),
    ps = selection(),
    now = new Date(),
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const rev = metrics(ps, rangeFor('month')).revenue,
    goal = Number(b.settings.targetIncome) || 0,
    gap = Math.max(0, goal - rev);
  const pace = rev / now.getDate(),
    rs = ps.flatMap((p) => p.recurring.map((r) => ({ p, r })));
  const monthly = (kind) =>
    sum(
      rs
        .filter(({ r }) => r.kind === kind)
        .map(({ r }) => r.amount * (r.cadence === 'weekly' ? 52 / 12 : 1)),
    );
  return (
    panel(
      L('Objectif mensuel global', 'Global monthly target'),
      `<div class="line">${L('Recettes du mois dans la sélection', 'Month-to-date revenue in scope')}<b>${amount(rev)}</b></div><div class="line">${L('Projection en fin de mois', 'Projected month end')}<b>${amount(pace * end.getDate())}</b></div><div class="line">${L('Objectif', 'Target')}<b>${amount(goal)}</b></div>` +
        (gap
          ? table(
              [
                L('Produit', 'Product'),
                L('Unités pour couvrir l’écart', 'Units needed to close gap'),
              ],
              ps.flatMap((p) =>
                p.products
                  .filter((pr) => pr.price > 0)
                  .map((pr) => [named(pr.name, p), Math.ceil(gap / pr.price)]),
              ),
            )
          : ''),
      btn('target', L('Modifier', 'Edit')),
    ) +
    panel(
      L('Simuler une décision', 'What-if simulator'),
      `<p>${L('Sur la période sélectionnée, ajuste les ventes de produits et services et les charges supplémentaires.', 'For the selected period, adjust product and service sales and additional expenses.')}</p><div class="fields" id="scenario">${input('price', L('Variation du prix (%)', 'Price change (%)'), 'number', 0, 'min="-100" step="any"')}${input('volume', L('Variation des ventes (%)', 'Sales volume change (%)'), 'number', 0, 'min="-100" step="any"')}${input('cost', L('Charges supplémentaires sur la période', 'Extra expenses this period'), 'number', 0, 'min="0" step="any"')}</div><div class="line"><b>${L('Bénéfice simulé', 'Projected profit')}</b><output id="forecast"></output></div>`,
    ) +
    budgetLines() +
    panel(
      L('Opérations récurrentes', 'Recurring operations'),
      `<p>${L('Estimation mensuelle', 'Monthly estimate')} · ${amount(monthly('income'))} ${L('de recettes', 'income')} / ${amount(monthly('expense'))} ${L('de charges', 'expenses')}</p>` +
        table(
          [
            L('Libellé', 'Description'),
            'Type',
            L('Montant', 'Amount'),
            L('Fréquence', 'Frequency'),
            L('Portefeuille', 'Wallet'),
            '',
          ],
          rs.map(({ p, r }) => [
            named(r.label, p),
            h(kinds()[r.kind]),
            amount(r.amount),
            r.cadence === 'monthly'
              ? L('Jour ', 'Day ') + h(r.day)
              : new Intl.DateTimeFormat(fr ? 'fr' : 'en', { weekday: 'long' }).format(
                  new Date(2024, 0, 7 + Number(r.weekday || 0)),
                ),
            h(p.wallets.find((w) => w.id === r.walletId)?.name || '—'),
            btn(
              'delete-recurring',
              '×',
              refs(p, r.id) + ' aria-label="' + L('Supprimer', 'Delete') + '"',
            ),
          ]),
        ),
      btn('recurring', L('＋ Récurrence', '＋ Recurring')),
    )
  );
}
function simulate() {
  const fields = $('#scenario');
  if (!fields) return;
  const m = metrics(selection(), range);
  const sales = sum(
    m.entries
      .filter(
        (t) => t.kind === 'income' && (t.productId || ['Product Sale', 'Service'].includes(t.type)),
      )
      .map((t) => t.amount),
  );
  const val = (n) => Number(fields.querySelector('[name="' + n + '"]').value);
  const next =
    m.profit + sales * ((1 + val('price') / 100) * (1 + val('volume') / 100) - 1) - val('cost');
  $('#forecast').textContent = [...fields.querySelectorAll('input')].every((i) => i.validity.valid)
    ? money(next) + ' (' + money(next - m.profit) + ')'
    : '—';
}
function reports() {
  const months = new Map(),
    cats = new Map(),
    periodMetrics = metrics(selection(), range);
  for (const p of selection())
    for (const t of p.transactions.flatMap(postings)) {
      const month = t.date.slice(0, 7),
        row = months.get(month) || [0, 0];
      row[t.kind === 'income' ? 0 : 1] += +t.amount;
      months.set(month, row);
    }
  for (const t of periodMetrics.entries.filter((t) => t.kind === 'expense'))
    cats.set(t.type, (cats.get(t.type) || 0) + Number(t.amount));
  return (
    panel(
      L('Résultat par mois · toutes périodes', 'Monthly profit and loss · all periods'),
      table(
        [
          L('Mois', 'Month'),
          L('Recettes', 'Revenue'),
          L('Charges', 'Expenses'),
          L('Bénéfice', 'Profit'),
        ],
        [...months]
          .sort(([a], [b]) => b.localeCompare(a))
          .map(([k, [r, e]]) => [h(k), amount(r), amount(e), amount(r - e)]),
      ),
    ) +
    panel(
      L('Charges par catégorie · période sélectionnée', 'Expense breakdown · selected period'),
      table(
        [L('Catégorie', 'Category'), L('Montant', 'Amount'), L('Part', 'Share')],
        [...cats]
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => [h(term(k)), amount(v), pct(v / periodMetrics.expenses)]),
      ),
    )
  );
}
const dialog = $('#dialog');
function modal(title, body, save, label = L('Enregistrer', 'Save')) {
  dialog.innerHTML = `<form><header><h2>${h(title)}</h2>${btn('close', '×', 'aria-label="' + L('Fermer', 'Close') + '"')}</header><div class="modal-body">${body}</div><div id="dialogNotice" role="status"></div><div class="modal-actions">${btn('close', L('Fermer', 'Close'))}${save ? '<button class="primary" type="submit">' + h(label) + '</button>' : ''}</div></form>`;
  const openedBook = store.book();
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('form').onsubmit = async (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget,
      submit = form.querySelector('[type=submit]');
    if (!save || submit.disabled) return;
    submit.disabled = true;
    try {
      if (store.book() !== openedBook)
        throw Error(
          L(
            'Le livre a changé. Ferme et rouvre cette fenêtre avant de valider.',
            'The book changed. Close and reopen this form before saving.',
          ),
        );
      const keep = await save(Object.fromEntries(new FormData(form)));
      if (keep !== false) dialog.close();
    } catch (e) {
      fail(e);
    } finally {
      submit.disabled = false;
    }
  };
}
const positive = 'required min="0.01" step="0.01"',
  nonnegative = 'required min="0" step="0.01"';
const listOpts = (arr) => [...new Set(arr.filter(Boolean))].map((s) => [s, term(s)]);
const walletsFor = (p) => p.wallets.map((w) => [w.id, w.name]);
const categories = (p) =>
  p.expenseCategories.length ? p.expenseCategories : store.book().settings.expenseTypes;
function editProject(id, fn) {
  store.edit((b) => {
    const p = b.projects.find((project) => project.id === id);
    fn(p);
    if (p.sample) delete p.sample;
  });
}
function scopedForm(title, initial, locked, eligible, fields, submit, setup = () => {}) {
  const pool = (
    locked ? projects().filter((p) => p.id === initial) : scope ? selection() : projects()
  ).filter(eligible);
  if (!pool.length) {
    notice(
      L('Crée ou sélectionne un projet compatible.', 'Create or select a compatible project.'),
    );
    return;
  }
  let p = pool.find((p) => p.id === initial) || pool[0];
  modal(
    title,
    select(
      'project',
      L('Projet', 'Project'),
      pool.map((p) => [p.id, p.name]),
      p.id,
    ) + '<div id="projectFields" class="fields"></div>',
    (v) => submit(p, v),
  );
  const draw = () => {
    $('#projectFields').innerHTML = fields(p);
    setup(p);
  };
  $('[name=project]').onchange = (e) => {
    p = pool.find((a) => a.id === e.target.value);
    draw();
  };
  draw();
}
function openRange() {
  modal(
    L('Période personnalisée', 'Custom period'),
    input('start', L('Du', 'From'), 'date', range[0], 'required') +
      input('end', L('Au', 'Through'), 'date', range[1], 'required'),
    (v) => {
      if (v.start > v.end) throw Error(L('Vérifie les dates.', 'Check the dates.'));
      range = [v.start, v.end];
      period = 'custom';
      render();
    },
  );
}
function openProject() {
  modal(
    L('Nouveau projet', 'New project'),
    input('name', L('Nom du projet', 'Project name'), 'text', '', 'required maxlength="120"') +
      select('template', L('Modèle', 'Template'), [
        ['', '—'],
        ...Object.entries(TEMPLATES).map(([k, t]) => [k, term(t.label)]),
      ]) +
      select('type', 'Type', [
        ['duo', L('Activité mixte', 'Mixed business')],
        ['inco', L('Activité de vente', 'Income-oriented')],
        ['expo', L('Dépenses seules', 'Expenses only')],
      ]) +
      input('description', 'Description') +
      (projects().some((p) => p.sample)
        ? '<label class="check"><input name="omitDemo" type="checkbox">' +
          L(
            'Retirer la boutique de démonstration de ce livre',
            'Remove the example shop from this book',
          ) +
          '</label>'
        : ''),
    (v) => {
      const p = newProject(v.name.trim(), fr, v.template, v.type);
      if (!p.name) throw Error(L('Nom requis', 'Name required'));
      p.description = v.description;
      scope = p.id;
      store.edit((b) => {
        if (v.omitDemo) b.projects = b.projects.filter((o) => !o.sample);
        b.projects.push(p);
      });
    },
  );
  $('[name=template]').onchange = (e) => {
    $('[name=type]').value = TEMPLATES[e.target.value]?.type || 'duo';
  };
}
function transaction(kind, pid, id, sale = false) {
  const original = projects().find((p) => p.id === pid),
    tx = !sale && original?.transactions.find((t) => t.id === id);
  const fixed = !!tx,
    title = sale ? L('Enregistrer une vente', 'Record sale') : kinds()[kind];
  const productOptions = (p) => p.products.map((pr) => [pr.id, pr.name]);
  scopedForm(
    title,
    pid,
    fixed,
    (p) => !sale || (hasProducts(p) && p.products.length),
    (p) => {
      const chosen = sale
        ? (p.id === pid ? p.products.find((pr) => pr.id === id) : null) || p.products[0]
        : p.products.find((pr) => pr.id === tx?.productId);
      let body =
        input('date', 'Date', 'date', tx?.date || localDate(), 'required') +
        select('wallet', L('Portefeuille', 'Wallet'), walletsFor(p), tx?.walletId);
      if (kind === 'income') {
        if (hasProducts(p))
          body += select(
            'product',
            L('Produit ou service', 'Product or service'),
            [...(!sale ? [['', '—']] : []), ...productOptions(p)],
            chosen?.id,
          );
        body +=
          input(
            'qty',
            L('Quantité', 'Quantity'),
            'number',
            tx?.qty ?? (sale ? 1 : ''),
            'min="1" step="1"',
          ) +
          input(
            'unit',
            L('Prix unitaire', 'Unit price'),
            'number',
            tx?.unitPrice ?? (sale ? chosen.price : ''),
            'min="0" step="0.01"',
          ) +
          select(
            'type',
            L('Catégorie', 'Category'),
            listOpts([...store.book().settings.incomeTypes, tx?.type]),
            tx?.type,
          );
      }
      if (kind === 'expense')
        body +=
          select(
            'type',
            L('Catégorie', 'Category'),
            listOpts([...categories(p), tx?.type]),
            tx?.type,
          ) +
          input(
            'months',
            L('Répartir la charge sur combien de mois ?', 'Spread expense over how many months?'),
            'number',
            tx?.months || 1,
            'required min="1" max="120" step="1"',
          );
      body +=
        input(
          'amount',
          L('Montant', 'Amount'),
          'number',
          tx?.amount ?? (sale ? chosen.price : ''),
          positive,
        ) +
        input('label', L('Libellé', 'Description'), 'text', tx?.label || '') +
        input('notes', 'Notes', 'text', tx?.notes || '');
      if (kind === 'expense')
        body +=
          '<small class="wide">' +
          L(
            'Le portefeuille est débité en totalité à la date du paiement.',
            'The full amount leaves the wallet on the payment date.',
          ) +
          '</small>';
      if (kind === 'draw')
        body +=
          '<small class="wide">' +
          L(
            'Sortie de trésorerie exclue des charges et du bénéfice.',
            'Cash withdrawal excluded from expenses and profit.',
          ) +
          '</small>';
      return body;
    },
    (p, v) => {
      if (v.product && !(+v.qty > 0))
        throw Error(L('Indique la quantité vendue.', 'Enter the quantity sold.'));
      const row = {
        ...tx,
        id: tx?.id || uid(),
        kind,
        date: v.date,
        walletId: v.wallet,
        amount: +v.amount,
        currency: store.book().settings.currency,
        label: v.label,
        notes: v.notes,
        type: v.product ? 'Product Sale' : v.type || '',
        ...(kind === 'income'
          ? {
              qty: v.qty ? +v.qty : null,
              unitPrice: v.unit ? +v.unit : null,
              productId: v.product || null,
            }
          : {}),
        ...(kind === 'expense' ? { months: +v.months } : {}),
      };
      editProject(p.id, (project) => {
        if (tx)
          Object.assign(
            project.transactions.find((t) => t.id === tx.id),
            row,
          );
        else project.transactions.push(row);
      });
    },
    (p) => {
      if (kind !== 'income') return;
      const product = $('[name=product]'),
        qty = $('[name=qty]'),
        unit = $('[name=unit]'),
        amt = $('[name=amount]');
      const recalc = () => {
        if (qty.value && unit.value) amt.value = (+qty.value * +unit.value).toFixed(2);
      };
      qty.oninput = unit.oninput = recalc;
      if (product)
        product.onchange = () => {
          const pr = p.products.find((pr) => pr.id === product.value);
          if (pr) {
            qty.value ||= '1';
            unit.value = pr.price;
            recalc();
          }
        };
    },
  );
}
function product(pid, id) {
  const pr = projects()
    .find((p) => p.id === pid)
    ?.products.find((pr) => pr.id === id);
  scopedForm(
    L('Produit ou service', 'Product or service'),
    pid,
    !!pr,
    hasProducts,
    () =>
      input('name', L('Nom', 'Name'), 'text', pr?.name, 'required') +
      select(
        'kind',
        'Type',
        [
          ['product', L('Produit', 'Product')],
          ['service', 'Service'],
        ],
        pr?.itemKind,
      ) +
      input('price', L('Prix unitaire', 'Unit price'), 'number', pr?.price, nonnegative) +
      input(
        'startQty',
        L('Stock initial', 'Starting stock'),
        'number',
        pr?.startQty || 0,
        'min="0" step="1"',
      ) +
      input('sku', L('Référence', 'SKU'), 'text', pr?.sku) +
      input('category', L('Catégorie', 'Category'), 'text', pr?.category) +
      input('notes', 'Notes', 'text', pr?.notes),
    (p, v) =>
      editProject(p.id, (o) => {
        const values = {
          name: v.name.trim(),
          itemKind: v.kind,
          price: +v.price,
          startQty: +v.startQty,
          sku: v.sku,
          category: v.category,
          notes: v.notes,
        };
        if (pr)
          Object.assign(
            o.products.find((r) => r.id === id),
            values,
          );
        else o.products.push({ id: uid(), ...values });
      }),
  );
}
function reconcile(p, w) {
  const current = tracked(p, w);
  modal(
    L('Rapprocher', 'Reconcile') + ' · ' + w.name,
    '<p>' +
      h(p.name) +
      ' · ' +
      L('Solde suivi', 'Tracked balance') +
      ' <b>' +
      amount(current) +
      '</b></p>' +
      input(
        'count',
        L('Solde réellement compté', 'Actual counted balance'),
        'number',
        w.manual ?? current,
        'required step="0.01"',
      ) +
      select('mode', L('Action', 'Action'), [
        ['count', L('Enregistrer le comptage', 'Save counted balance')],
        [
          'adjust',
          L(
            'Aligner le solde suivi avec un ajustement',
            'Align tracked balance with an adjustment',
          ),
        ],
      ]),
    (v) =>
      editProject(p.id, (project) => {
        const wallet = project.wallets.find((i) => i.id === w.id),
          delta = +v.count - tracked(project, wallet);
        Object.assign(wallet, { manual: +v.count, manualUpdated: localDate() });
        if (v.mode === 'adjust' && Math.abs(delta) >= 0.005)
          project.transactions.push({
            id: uid(),
            kind: 'adjustment',
            walletId: w.id,
            date: localDate(),
            amount: -delta,
            label: L('Rapprochement', 'Reconciliation'),
            currency: store.book().settings.currency,
          });
      }),
  );
}
function debt() {
  scopedForm(
    L('Nouveau crédit ou dette', 'New credit or debt'),
    scope,
    false,
    () => true,
    () =>
      input('name', L('Client ou fournisseur', 'Customer or supplier'), 'text', '', 'required') +
      select('dir', L('Sens', 'Direction'), [
        ['owed', L('Un client me doit', 'A customer owes me')],
        ['owe', L('Je dois à un fournisseur', 'I owe a supplier')],
      ]) +
      input('total', L('Montant total', 'Total amount'), 'number', '', positive) +
      input('due', L('Échéance', 'Due date'), 'date') +
      input('notes', 'Notes'),
    (p, v) =>
      editProject(p.id, (o) =>
        o.debts.push({
          id: uid(),
          name: v.name,
          direction: v.dir,
          total: +v.total,
          remaining: +v.total,
          status: 'open',
          due: v.due,
          notes: v.notes,
        }),
      ),
  );
}
function pay(p, d) {
  modal(
    L('Enregistrer un règlement', 'Record payment') + ' · ' + d.name,
    '<p>' +
      L('Restant', 'Remaining') +
      ' <b>' +
      amount(d.remaining) +
      '</b></p>' +
      input(
        'amount',
        L('Montant versé', 'Amount paid'),
        'number',
        d.remaining,
        positive + ' max="' + Number(d.remaining) + '"',
      ) +
      select('wallet', L('Portefeuille', 'Wallet'), walletsFor(p)) +
      input('date', 'Date', 'date', localDate(), 'required') +
      input('notes', 'Notes'),
    (v) =>
      editProject(p.id, (o) => {
        const debt = o.debts.find((row) => row.id === d.id);
        if (debt.status === 'paid' || +v.amount > debt.remaining)
          throw Error(L('Le montant dépasse le solde.', 'Amount exceeds the balance.'));
        debt.remaining = Math.round((debt.remaining - v.amount) * 100) / 100;
        debt.status = debt.remaining ? 'open' : 'paid';
        const outgoing = debt.direction === 'owe';
        o.transactions.push({
          id: uid(),
          debtId: d.id,
          kind: outgoing ? 'expense' : 'income',
          type: outgoing ? 'Debt Payment' : 'Debt Collection',
          date: v.date,
          label: d.name,
          amount: +v.amount,
          walletId: v.wallet,
          notes: v.notes,
          currency: store.book().settings.currency,
        });
      }),
  );
}
function budget(p, id) {
  const b = p?.budgets.find((r) => r.id === id);
  scopedForm(
    L('Plafond mensuel', 'Monthly category budget'),
    p?.id,
    !!b,
    () => true,
    (project) =>
      select(
        'category',
        L('Catégorie', 'Category'),
        listOpts([...categories(project), b?.category]),
        b?.category,
      ) +
      input('month', L('Mois', 'Month'), 'month', b?.month || budgetMonth, 'required') +
      input('cap', L('Plafond', 'Spending cap'), 'number', b?.cap, nonnegative),
    (project, v) =>
      editProject(project.id, (o) => {
        const existing = o.budgets.find((x) => x.category === v.category && x.month === v.month);
        if (b && existing && existing.id !== id)
          throw Error(L('Un plafond existe déjà.', 'A cap already exists.'));
        const patch = { category: v.category, month: v.month, cap: +v.cap };
        const row = b ? o.budgets.find((x) => x.id === id) : existing;
        if (row) Object.assign(row, patch);
        else o.budgets.push({ id: uid(), ...patch });
        budgetMonth = v.month;
      }),
  );
}
function recurring() {
  scopedForm(
    L('Opération récurrente', 'Recurring operation'),
    scope,
    false,
    () => true,
    (p) =>
      input('label', L('Libellé', 'Description'), 'text', '', 'required') +
      select('kind', 'Type', [
        ['expense', kinds().expense],
        ['income', kinds().income],
      ]) +
      select('type', L('Catégorie', 'Category'), listOpts(categories(p))) +
      input('amount', L('Montant', 'Amount'), 'number', '', positive) +
      select('cadence', L('Fréquence', 'Frequency'), [
        ['monthly', L('Mensuelle', 'Monthly')],
        ['weekly', L('Hebdomadaire', 'Weekly')],
      ]) +
      input('day', L('Jour du mois', 'Day of month'), 'number', 1, 'min="1" max="31" required') +
      select(
        'weekday',
        L('Jour de la semaine', 'Weekday'),
        Array.from({ length: 7 }, (_, i) => [
          String(i),
          new Intl.DateTimeFormat(fr ? 'fr' : 'en', { weekday: 'long' }).format(
            new Date(2024, 0, 7 + i),
          ),
        ]),
      ) +
      select('wallet', L('Portefeuille', 'Wallet'), walletsFor(p)),
    (p, v) =>
      editProject(p.id, (o) =>
        o.recurring.push({
          id: uid(),
          kind: v.kind,
          label: v.label,
          type: v.type,
          amount: +v.amount,
          cadence: v.cadence,
          day: +v.day,
          weekday: +v.weekday,
          walletId: v.wallet,
        }),
      ),
    (p) => {
      const cadence = $('[name=cadence]');
      const update = () => {
        for (const [key, hide] of [
          ['day', cadence.value !== 'monthly'],
          ['weekday', cadence.value === 'monthly'],
        ]) {
          const field = $('[name=' + key + ']');
          field.disabled = hide;
          field.closest('label').hidden = hide;
        }
      };
      cadence.onchange = update;
      update();
      $('[name=kind]').onchange = (e) => {
        $('[name=type]').innerHTML = opts(
          listOpts(e.target.value === 'income' ? store.book().settings.incomeTypes : categories(p)),
        );
      };
    },
  );
}
function manageCategories() {
  scopedForm(
    L('Catégories de dépenses', 'Expense categories'),
    scope,
    false,
    () => true,
    (p) =>
      field(
        'cats',
        L('Une catégorie par ligne', 'One category per line'),
        '<textarea name="cats" rows="8" required>' +
          h(categories(p).map(term).join('\n')) +
          '</textarea>',
      ),
    (p, v) =>
      editProject(p.id, (o) => {
        const old = new Map(categories(p).map((s) => [term(s), s]));
        o.expenseCategories = [
          ...new Set(
            v.cats
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
              .map((s) => old.get(s) || s),
          ),
        ];
      }),
  );
}
function exportBook() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(store.book(), null, 2)], { type: 'application/json' }),
  );
  a.download = 'akwe-biz-' + localDate() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function confirmRestore(data) {
  const parsed = readBook(data),
    count = parsed.projects.reduce((n, p) => n + p.transactions.length, 0);
  modal(
    L('Remplacer ce livre ?', 'Replace this book?'),
    '<p>' +
      h(parsed.projects.length) +
      ' ' +
      L('projet(s)', 'project(s)') +
      ' · ' +
      count +
      ' ' +
      L(
        'transaction(s) dans la sauvegarde. Une copie du livre actuel sera conservée sur cet appareil.',
        'transaction(s) in the backup. A copy of the current book will be kept on this device.',
      ) +
      '</p>',
    () => {
      store.restore(parsed);
      scope = '';
      render();
    },
    L('Confirmer la restauration', 'Confirm restore'),
  );
}
function settings() {
  const active = !!store.account();
  modal(
    L('Réglages', 'Settings'),
    '<div class="fields">' +
      select(
        'lang',
        L('Langue', 'Language'),
        [
          ['fr', 'Français'],
          ['en', 'English'],
        ],
        fr ? 'fr' : 'en',
      ) +
      select(
        'theme',
        L('Apparence', 'Appearance'),
        [
          ['dark', L('Sombre', 'Dark')],
          ['light', L('Clair', 'Light')],
        ],
        store.book().settings.theme,
      ) +
      input(
        'currency',
        L('Devise affichée', 'Display currency'),
        'text',
        store.book().settings.currency,
        'required maxlength="12"',
      ) +
      '</div>' +
      panel(
        L('Compte et sauvegardes', 'Account and backups'),
        '<strong id="cloudState">' +
          syncLabels()[store.status] +
          '</strong><div class="buttons">' +
          (active
            ? btn('sync', L('Synchroniser', 'Sync now')) +
              btn('snapshots', L('Sauvegardes cloud', 'Cloud backups')) +
              btn('disconnect', L('Déconnecter', 'Disconnect'))
            : '') +
          (!active || store.status === 'auth' ? btn('login', L('Connexion', 'Sign in')) : '') +
          (!active ? btn('signup', L('Créer un compte', 'Create account')) : '') +
          (store.status === 'conflict'
            ? btn('conflict', L('Choisir la version', 'Choose version'))
            : '') +
          '</div>',
      ) +
      panel(
        L('Copie sur fichier', 'File backup'),
        '<div class="settings-row"><span>Export JSON</span>' +
          btn('export', L('Télécharger', 'Download')) +
          '</div>' +
          field(
            'restore',
            L('Restaurer un fichier JSON', 'Restore from JSON'),
            '<input id="restoreFile" type="file" accept=".json,application/json">',
          ) +
          (store.previous()
            ? btn('recover', L('Récupérer la copie avant remplacement', 'Recover pre-restore copy'))
            : ''),
      ),
    (v) => {
      fr = v.lang === 'fr';
      localStorage.setItem('ff-lang', v.lang);
      store.edit((b) =>
        Object.assign(b.settings, { currency: v.currency.trim() || 'F', theme: v.theme }),
      );
    },
  );
  $('#restoreFile').onchange = async (ev) => {
    try {
      const f = ev.target.files[0];
      if (f) confirmRestore(JSON.parse(await f.text()));
    } catch {
      notice(L('Fichier de sauvegarde invalide.', 'Invalid backup file.'));
      ev.target.value = '';
    }
  };
}
function login(signup) {
  modal(
    signup ? L('Créer un compte', 'Create account') : L('Connexion au compte', 'Sign in'),
    '<p>' +
      L(
        'Un nouveau compte sauvegarde le livre ouvert. Un compte existant ouvre son propre livre. Le livre local reste sur cet appareil.',
        'A new account backs up the open book. A returning account opens its own book. The local book stays on this device.',
      ) +
      '</p>' +
      input('email', 'Email', 'email', '', 'autocomplete="email" required') +
      input(
        'password',
        L('Mot de passe', 'Password'),
        'password',
        '',
        'required minlength="6" autocomplete="' +
          (signup ? 'new-password' : 'current-password') +
          '"',
      ),
    async (v) => {
      const result = await store.signIn(v.email, v.password, signup, fr);
      notice(
        result === 'confirm'
          ? L(
              'Consulte tes e-mails pour confirmer le compte, puis connecte-toi.',
              'Check your email to confirm the account, then sign in.',
            )
          : syncLabels()[store.status],
      );
    },
  );
}
async function route(action, pid, id, target) {
  const p = projects().find((o) => o.id === pid);
  switch (action) {
    case 'tab':
      tab = target.dataset.tab;
      render();
      window.scrollTo(0, 0);
      break;
    case 'close':
      dialog.close();
      break;
    case 'settings':
      settings();
      break;
    case 'project':
      openProject();
      break;
    case 'income':
    case 'expense':
    case 'draw':
      transaction(action, scope);
      break;
    case 'sell':
      transaction('income', pid || scope, id, true);
      break;
    case 'edit-tx':
      transaction(p.transactions.find((r) => r.id === id).kind, pid, id);
      break;
    case 'product':
      product(pid || scope, id);
      break;
    case 'wallet':
      scopedForm(
        L('Nouveau portefeuille', 'New wallet'),
        scope,
        false,
        () => true,
        () =>
          input('name', L('Nom', 'Name'), 'text', '', 'required') +
          select('type', 'Type', [
            ['cash', L('Espèces', 'Cash')],
            ['momo', 'Mobile Money'],
            ['bank', L('Banque', 'Bank')],
          ]) +
          input(
            'opening',
            L('Solde initial', 'Opening balance'),
            'number',
            0,
            'required step="0.01"',
          ) +
          input(
            'manual',
            L('Solde compté (facultatif)', 'Counted balance (optional)'),
            'number',
            '',
            'step="0.01"',
          ),
        (p, v) =>
          editProject(p.id, (o) =>
            o.wallets.push({
              id: uid(),
              name: v.name,
              type: v.type,
              opening: +v.opening,
              manual: v.manual === '' ? null : +v.manual,
              manualUpdated: v.manual === '' ? null : localDate(),
            }),
          ),
      );
      break;
    case 'reconcile':
      reconcile(
        p,
        p.wallets.find((w) => w.id === id),
      );
      break;
    case 'debt':
      debt();
      break;
    case 'pay':
      pay(
        p,
        p.debts.find((d) => d.id === id),
      );
      break;
    case 'debt-status': {
      const debt = p.debts.find((d) => d.id === id),
        opening = debt.status === 'paid';
      modal(
        opening ? L('Rouvrir la dette', 'Reopen debt') : L('Marquer comme soldé', 'Mark settled'),
        '<p>' +
          h(debt.name) +
          ' · ' +
          L(
            'Cette correction de statut ne crée aucun mouvement de caisse.',
            'This status correction records no cash movement.',
          ) +
          '</p>' +
          (opening
            ? input(
                'balance',
                L('Solde à rouvrir', 'Balance to reopen'),
                'number',
                debt.remaining || debt.total,
                positive + ' max="' + Number(debt.total) + '"',
              )
            : ''),
        (v) =>
          editProject(p.id, (o) => {
            const d = o.debts.find((d) => d.id === id);
            d.status = opening ? 'open' : 'paid';
            if (opening) d.remaining = +v.balance;
          }),
        L('Confirmer', 'Confirm'),
      );
      break;
    }
    case 'budget':
      budget(p, id);
      break;
    case 'categories':
      manageCategories();
      break;
    case 'recurring':
      recurring();
      break;
    case 'target':
      modal(
        L('Objectif mensuel global', 'Global monthly target'),
        input(
          'goal',
          L('Chiffre d’affaires', 'Revenue'),
          'number',
          store.book().settings.targetIncome,
          nonnegative,
        ),
        (v) => store.edit((b) => (b.settings.targetIncome = +v.goal)),
      );
      break;
    case 'delete-product':
    case 'delete-tx':
    case 'delete-recurring':
      modal(
        L('Confirmer la suppression', 'Confirm deletion'),
        '<p>' +
          h(p.name) +
          ' · ' +
          h(
            action === 'delete-product'
              ? p.products.find((r) => r.id === id).name
              : action === 'delete-tx'
                ? p.transactions.find((r) => r.id === id).date
                : p.recurring.find((r) => r.id === id).label,
          ) +
          '</p>',
        () =>
          editProject(p.id, (o) => {
            if (action === 'delete-product') {
              const pr = o.products.find((r) => r.id === id);
              o.products = o.products.filter((r) => r.id !== id);
              for (const t of o.transactions.filter((t) => t.productId === id)) {
                t.label ||= pr.name;
                t.productId = null;
              }
            } else if (action === 'delete-tx')
              o.transactions = o.transactions.filter((r) => r.id !== id);
            else o.recurring = o.recurring.filter((r) => r.id !== id);
          }),
        L('Supprimer', 'Delete'),
      );
      break;
    case 'export':
      exportBook();
      break;
    case 'recover':
      confirmRestore(store.previous());
      break;
    case 'sync':
      await store.sync();
      settings();
      break;
    case 'login':
    case 'signup':
      login(action === 'signup');
      break;
    case 'disconnect':
      modal(
        L('Déconnecter cet appareil ?', 'Disconnect this device?'),
        '<p>' +
          L(
            'Le livre local se rouvrira. Les modifications en attente resteront sur cet appareil jusqu’à la prochaine connexion à ce compte.',
            'The local book will reopen. Pending edits stay on this device until this account signs in again.',
          ) +
          '</p>',
        () => store.disconnect(),
        L('Déconnecter', 'Disconnect'),
      );
      break;
    case 'conflict':
      modal(
        L('Deux versions du livre', 'Two versions of this book'),
        '<p>' +
          L(
            'Le compte et cet appareil ont été modifiés. La version remplacée sera conservée dans les réglages sur cet appareil.',
            'Both the account and this device were edited. The replaced version will be kept in settings on this device.',
          ) +
          '</p>' +
          select('version', L('Version à conserver', 'Version to keep'), [
            ['cloud', L('Celle du compte', 'Cloud version')],
            ['local', L('Celle de cet appareil', 'Device version')],
          ]),
        (v) => store.resolveConflict(v.version === 'cloud'),
        L('Confirmer', 'Confirm'),
      );
      break;
    case 'snapshots': {
      const rows = await store.snapshots();
      modal(
        L('Sauvegardes cloud', 'Cloud backups'),
        rows.length
          ? rows
              .map(
                (r) =>
                  '<div class="settings-row"><span>' +
                  h(new Date(r.saved_at).toLocaleString(fr ? 'fr' : 'en')) +
                  ' · v' +
                  Number(r.version) +
                  '</span>' +
                  btn('snapshot', L('Restaurer', 'Restore'), 'data-id="' + h(r.id) + '"') +
                  '</div>',
              )
              .join('')
          : empty(),
      );
      break;
    }
    case 'snapshot':
      confirmRestore(await store.snapshot(id));
      break;
    case 'to-che': {
      const t = p.transactions.find((r) => r.id === id && r.kind === 'draw');
      if (!t) break;
      sessionStorage.setItem(
        'akwe-draw-transfer',
        JSON.stringify({
          user: store.account(),
          ref: p.id + '/' + t.id,
          amount: t.amount,
          date: t.date,
          note: p.name,
          currency: t.currency || store.book().settings.currency,
        }),
      );
      location.assign('/che/?from=biz');
      break;
    }
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if ($('#newMenu')?.open) $('#newMenu').open = false;
  route(el.dataset.act, el.dataset.p, el.dataset.id, el).catch(fail);
});
document.addEventListener('input', (e) => {
  if (e.target.closest('#scenario')) simulate();
  if (e.target.id === 'search') {
    search = e.target.value;
    $('#txRows').innerHTML = txTable(filteredTx());
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'kind' || e.target.id === 'category') {
    filterKind = $('#kind').value;
    filterType = $('#category').value;
    $('#txRows').innerHTML = txTable(filteredTx());
  }
  if (e.target.id === 'budgetMonth' && e.target.value) {
    budgetMonth = e.target.value;
    renderView();
  }
});
try {
  store.init(fr, render, syncStatus);
  render();
} catch (e) {
  $('#app').textContent = L(
    'Le livre de cet appareil ne peut pas être ouvert. Les données stockées sont conservées.',
    'Could not open this device’s book. Stored data has been preserved.',
  );
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
