// Akwè Biz — interface. Data and calculations: ledger.mjs. Account and sync: storage.mjs.
import * as store from './storage.mjs';
import {
  uid,
  localDate,
  rangeFor,
  sum,
  stock,
  tracked,
  cashOf,
  hasProducts,
  newProject,
  metrics,
  postings,
  readBook,
  unitCost,
  hasCost,
  unitMargin,
  monthlyOf,
  fixedMonthly,
  invested,
  capitalIn,
  breakEven,
  payback,
  chargeStatus,
  byMonth,
  newSimulation,
  simulate,
  simFromProjects,
  activeDays,
  BIZ_CATEGORIES,
} from './ledger.mjs';

// ── Language & formatting ─────────────────────────────────────────────────
let fr = (localStorage.getItem('kyn:lang') || localStorage.getItem('ff-lang') || 'fr') !== 'en';
const L = (f, e) => (fr ? f : e);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const h = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const TERMS = {
  'Product Sale': 'Vente',
  Service: 'Prestation',
  Sponsorship: 'Parrainage',
  Affiliate: 'Affiliation',
  Other: 'Autre',
  Production: 'Production',
  'Raw Materials': 'Matières premières',
  Stock: 'Stock',
  Packaging: 'Emballage',
  Transport: 'Transport',
  'Marketing/Ads': 'Publicité',
  Software: 'Logiciels',
  Logistics: 'Logistique',
  Shipping: 'Expédition',
  Salaries: 'Salaires',
  Rent: 'Loyer',
  Equipment: 'Équipement',
  'Taxes/Fees': 'Taxes et frais',
  Utilities: 'Eau, électricité, internet',
  Travel: 'Déplacements',
  Gas: 'Gaz',
  Electricity: 'Électricité',
  Water: 'Eau',
  Internet: 'Internet',
  Repairs: 'Réparations',
  'Rent/HOA': 'Loyer et charges',
  Trash: 'Déchets',
  Insurance: 'Assurance',
  Fuel: 'Carburant',
  Maintenance: 'Entretien',
  Delivery: 'Livraison',
  Supplies: 'Fournitures',
  'Debt Payment': 'Paiement de dette',
  'Debt Collection': 'Règlement client',
};
const term = (s) => (fr && Object.hasOwn(TERMS, s) ? TERMS[s] : s || L('Autre', 'Other'));
const cur = () => store.book()?.settings.currency || 'FCFA';
const decimals = () => (/^(EUR|USD|GBP|€|\$|£)$/.test(cur()) ? 2 : 0);
const num = (n) =>
  new Intl.NumberFormat(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: decimals() }).format(
    Number(n) || 0,
  );
const money = (n) => num(n) + ' ' + cur();
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n));
const pct = (n) => (n == null ? '—' : Math.round(n * 100) + ' %');
const tone = (n) => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
const today = () => localDate();
function fmtDate(s, withYear) {
  if (!s) return '—';
  const d = new Date(s + 'T12:00:00');
  return new Intl.DateTimeFormat(fr ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    ...(withYear || d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}),
  }).format(d);
}
function dayLabel(s) {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (s === today()) return L('Aujourd’hui', 'Today');
  if (s === localDate(y)) return L('Hier', 'Yesterday');
  const d = new Date(s + 'T12:00:00');
  return new Intl.DateTimeFormat(fr ? 'fr-FR' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() !== y.getFullYear() ? { year: 'numeric' } : {}),
  }).format(d);
}
const monthName = (ym) =>
  new Intl.DateTimeFormat(fr ? 'fr-FR' : 'en-GB', { month: 'short', year: 'numeric' }).format(
    new Date(ym + '-15T12:00:00'),
  );

// ── State ─────────────────────────────────────────────────────────────────
let page = 'home',
  simId = null,
  scope = '',
  period = 'month',
  opsFilter = 'all',
  opsSearch = '';
const range = () => rangeFor(period);
const B = () => store.book();
const projects = () => B().projects;
const proj = (id) => projects().find((p) => p.id === id);
const scoped = () => (scope ? projects().filter((p) => p.id === scope) : projects());
const single = () => (scope ? proj(scope) : projects().length === 1 ? projects()[0] : null);
const scopeKey = () => 'akwe-biz.scope.' + store.account();
const user = () => store.currentUser();
const meta = () => user()?.user_metadata || {};
const nick = () =>
  meta().nickname || meta().full_name?.split(' ')[0] || meta().name?.split(' ')[0] || '';
const displayName = () =>
  meta().nickname || meta().full_name || meta().name || user()?.email || L('Mon compte', 'My account');
const PERIODS = () => [
  ['month', L('Ce mois', 'This month')],
  ['lastmonth', L('Mois dernier', 'Last month')],
  ['30d', L('30 derniers jours', 'Last 30 days')],
  ['quarter', L('Ce trimestre', 'This quarter')],
  ['year', L('Cette année', 'This year')],
  ['all', L('Depuis le début', 'All time')],
];
const periodLabel = () => PERIODS().find(([k]) => k === period)[1].toLowerCase();
const NAV = () => [
  [
    L('Activité', 'Activity'),
    [
      ['home', 'fa-house', L('Accueil', 'Home')],
      ['ops', 'fa-arrow-right-arrow-left', L('Ventes et dépenses', 'Sales & expenses')],
      ['results', 'fa-chart-column', L('Bilan', 'Results')],
    ],
  ],
  [
    L('Mon projet', 'My project'),
    [
      ['products', 'fa-tag', L('Produits', 'Products')],
      ['charges', 'fa-receipt', L('Charges fixes', 'Running costs')],
      ['capital', 'fa-seedling', L('Capital', 'Capital')],
      ['cash', 'fa-wallet', L('Caisses et dettes', 'Cash & debts')],
    ],
  ],
  [L('Préparer', 'Plan'), [['sims', 'fa-flask', L('Simulations', 'Simulations')]]],
];
const SYNC = () => ({
  synced: L('Synchronisé', 'Synced'),
  pending: L('Enregistrement…', 'Saving…'),
  syncing: L('Synchronisation…', 'Syncing…'),
  offline: L('Hors ligne · sera synchronisé', 'Offline · will sync'),
  conflict: L('Deux versions à comparer', 'Two versions to compare'),
  auth: L('Reconnectez-vous', 'Sign in again'),
  error: L('Synchro à réessayer', 'Sync will retry'),
  setup: L('Gardé sur cet appareil', 'Kept on this device'),
  paused: L('Synchro en pause', 'Sync paused'),
  locked: L('Données chiffrées : à déverrouiller', 'Encrypted: unlock needed'),
});
const WALLET_ICON = { cash: 'fa-money-bill-wave', momo: 'fa-mobile-screen', bank: 'fa-building-columns' };
const SOURCES = () => [
  ['owner', L('Mon apport', 'My own money'), 'fa-user'],
  ['partner', L('Associé', 'Partner'), 'fa-handshake'],
  ['loan', L('Prêt', 'Loan'), 'fa-building-columns'],
  ['grant', L('Subvention', 'Grant'), 'fa-gift'],
  ['other', L('Autre', 'Other'), 'fa-circle-plus'],
];
const INVEST_CATS = () => [
  ['equipment', L('Matériel', 'Equipment')],
  ['stock', L('Stock de départ', 'Starting stock')],
  ['setup', L('Aménagement', 'Fit-out')],
  ['admin', L('Formalités', 'Paperwork')],
  ['marketing', L('Communication', 'Marketing')],
  ['other', L('Autre', 'Other')],
];
const AVATAR_COLORS = ['#FEE103', '#00D4A0', '#4D9FFF', '#A78BFA', '#FF8A5B', '#FF5A8A'];

// ── Toasts & small helpers ────────────────────────────────────────────────
function toast(msg, opts = {}) {
  const root = $('#toast-root');
  root.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'toast' + (opts.error ? ' error' : '');
  el.setAttribute('role', 'status');
  const t = document.createElement('span');
  t.textContent = msg;
  el.append(t);
  if (opts.action) {
    const b = document.createElement('button');
    b.textContent = opts.action;
    b.onclick = () => {
      el.remove();
      opts.onAction();
    };
    el.append(b);
  }
  root.append(el);
  setTimeout(() => el.remove(), opts.action ? 6500 : 2800);
}
function fail(e) {
  toast(
    e?.message === 'stale'
      ? L('Une autre fenêtre a modifié vos données. Rechargez la page.', 'Another tab changed your data. Reload this page.')
      : L('Action impossible : ', 'Could not do that: ') + (e?.message || e),
    { error: true },
  );
}
function save(fn, message) {
  try {
    const before = streakNow();
    store.edit(fn);
    if (message) toast(message);
    streakAfter(before);
    return true;
  } catch (e) {
    fail(e);
    return false;
  }
}
function deleteWithUndo(message, fn) {
  const before = structuredClone(B());
  if (!save(fn)) return;
  toast(message, {
    action: L('Annuler', 'Undo'),
    onAction: () =>
      save((b) => {
        for (const k of Object.keys(b)) delete b[k];
        Object.assign(b, before);
      }, L('Rétabli', 'Restored')),
  });
}
const opts = (pairs, value) =>
  pairs
    .map(([v, n]) => `<option value="${h(v)}" ${String(v) === String(value ?? '') ? 'selected' : ''}>${h(n)}</option>`)
    .join('');
const field = (label, control, help = '') =>
  `<label class="field"><span>${label}</span>${control}</label>${help ? `<p class="form-help">${help}</p>` : ''}`;
const moneyInput = (name, value = '', attrs = '') =>
  `<input name="${name}" type="number" inputmode="decimal" min="0" step="any" value="${h(value)}" ${attrs}>`;
const avatar = (size, u = user()) => {
  const m = u?.user_metadata || {};
  const url = m.avatar_url || m.picture;
  if (url && /^https:\/\//.test(url) && !m.avatar_color)
    return `<span class="avatar" style="width:${size}px;height:${size}px"><img src="${h(url)}" alt="" referrerpolicy="no-referrer"></span>`;
  const letter = (m.nickname || m.full_name || u?.email || '?').trim()[0] || '?';
  const color = AVATAR_COLORS.includes(m.avatar_color) ? m.avatar_color : AVATAR_COLORS[0];
  return `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px;background:${color}">${h(letter)}</span>`;
};
const emptyState = (icon, text, button = '') =>
  `<div class="empty"><i class="fa-solid ${icon} big"></i><p>${text}</p>${button}</div>`;
const projectTag = (p) => (scope || projects().length < 2 ? '' : ' · ' + h(p.name));
const walletName = (p, id) => p.wallets.find((w) => w.id === id)?.name || '—';
// Date of a project start: capital noted then is already in the opening balances.
const startOf = (p) => p.created || today();

// ── Editable rows (costs, capital, simulation lines) ─────────────────────
function rowHTML(r = {}, ph = '') {
  return `<div class="row" data-id="${h(r.id || uid())}" ${r.x ? `data-x="${h(r.x)}"` : ''}>
    <input data-k="label" value="${h(r.label || '')}" placeholder="${h(ph || L('Libellé', 'Label'))}" maxlength="80" aria-label="${L('Libellé', 'Label')}">
    <input data-k="amount" type="number" inputmode="decimal" min="0" step="any" value="${r.amount === 0 || r.amount ? h(r.amount) : ''}" placeholder="0" aria-label="${L('Montant', 'Amount')}">
    <button type="button" class="btn-icon" data-delrow aria-label="${L('Retirer', 'Remove')}"><i class="fa-solid fa-xmark"></i></button></div>`;
}
function rowsHTML(name, rows, chips = [], ph = '') {
  return `<div class="rows" data-rows="${name}" data-ph="${h(ph)}">${rows.map((r) => rowHTML(r, ph)).join('')}</div>
    <div class="rows-foot"><div class="chips">${chips
      .map(
        (c) =>
          `<button type="button" class="chip add sug" data-addrow="${name}" data-label="${h(Array.isArray(c) ? c[1] : c)}" ${Array.isArray(c) ? `data-x="${h(c[0])}"` : ''}>${h(Array.isArray(c) ? c[1] : c)}</button>`,
      )
      .join('')}<button type="button" class="chip add" data-addrow="${name}" data-label=""><span class="when-empty">${chips.length ? L('Autre', 'Other') : L('Ajouter une ligne', 'Add a line')}</span><span class="when-filled">${L('Ajouter une ligne', 'Add a line')}</span></button></div>
      <div class="rows-total" data-total="${name}">${L('Total', 'Total')} <b>${money(sum(rows.map((r) => r.amount)))}</b></div></div>`;
}
function readRows(root, name, keepEmpty = false) {
  return $$(`[data-rows="${name}"] .row`, root)
    .map((el) => ({
      id: el.dataset.id,
      label: $('[data-k=label]', el).value.trim(),
      amount: Math.max(0, Number($('[data-k=amount]', el).value) || 0),
      ...(el.dataset.x ? { x: el.dataset.x } : {}),
    }))
    .filter((r) => keepEmpty || r.label || r.amount);
}
function updateTotals(root) {
  for (const t of $$('[data-total]', root)) {
    const rows = readRows(root, t.dataset.total, true);
    t.innerHTML = `${L('Total', 'Total')} <b>${money(sum(rows.map((r) => r.amount)))}</b>`;
  }
}

// ── Modal ─────────────────────────────────────────────────────────────────
let modalHandlers = {},
  modalClosable = true;
function modal({ title = '', lead = '', body = '', actions = '', wide = false, on = {}, closable = true }) {
  modalHandlers = on;
  modalClosable = closable;
  $('#modal-root').innerHTML = `<div class="modal-overlay" data-overlay>
    <div class="modal-shell ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${h(title)}">
      ${closable ? `<button type="button" class="modal-close" data-m="close" aria-label="${L('Fermer', 'Close')}"><i class="fa-solid fa-xmark"></i></button>` : ''}
      <form class="modal" novalidate>${title ? `<h3>${title}</h3>` : ''}${lead ? `<p class="lead">${lead}</p>` : ''}
        ${body}<p class="modal-msg" role="alert"></p>${actions ? `<div class="modal-actions">${actions}</div>` : ''}</form></div></div>`;
  document.body.style.overflow = 'hidden';
  const form = $('#modal-root form');
  form.onsubmit = (e) => {
    e.preventDefault();
    run('submit');
  };
  const first = $('input:not([type=hidden]):not([type=checkbox]), select, textarea', form);
  if (first && matchMedia('(hover: hover)').matches) setTimeout(() => first.focus(), 30);
  return form;
}
function closeModal() {
  $('#modal-root').innerHTML = '';
  document.body.style.overflow = '';
  modalHandlers = {};
}
const modalForm = () => $('#modal-root form');
function modalError(msg) {
  const el = $('#modal-root .modal-msg');
  if (el) el.textContent = msg || '';
}
async function run(name, el) {
  const fn = modalHandlers[name];
  if (name === 'close' && !fn) return closeModal();
  if (!fn) return;
  try {
    modalError('');
    await fn(modalForm(), el);
  } catch (e) {
    modalError(e?.message === 'stale' ? L('Rechargez la page.', 'Reload this page.') : e?.message || String(e));
  }
}
const val = (form, name) => form.elements[name]?.value ?? '';
const amountOf = (form, name) => Number(val(form, name)) || 0;
const btn = (label, m, cls = 'btn-ghost', attrs = '') =>
  `<button type="${m === 'submit' ? 'submit' : 'button'}" class="btn ${cls}" ${m === 'submit' ? '' : `data-m="${m}"`} ${attrs}>${label}</button>`;
const cancelBtn = () => btn(L('Annuler', 'Cancel'), 'close');
function confirmModal(title, text, label, onOk, danger = true) {
  modal({
    title,
    lead: text,
    actions: cancelBtn() + btn(label, 'submit', danger ? 'btn-danger' : 'btn-primary'),
    on: {
      submit: () => {
        closeModal();
        onOk();
      },
    },
  });
}
// Project field for forms: only shown when several projects are in view.
function projectField(selected, filter = () => true) {
  const list = (scope ? [proj(scope)] : projects()).filter(filter);
  if (list.length <= 1) return `<input type="hidden" name="project" value="${h(list[0]?.id || '')}">`;
  return field(
    L('Projet', 'Project'),
    `<select name="project" data-change="refresh">${opts(list.map((p) => [p.id, p.name]), selected || list[0].id)}</select>`,
  );
}

// ── Shell ─────────────────────────────────────────────────────────────────
function lateCount() {
  if (!B()) return [0, 0];
  const ps = scoped(),
    now = today();
  const charges = ps.flatMap((p) =>
    p.recurring.filter((r) => r.kind !== 'income').filter((r) => chargeStatus(p, r).late),
  ).length;
  const debts = ps.flatMap((p) => p.debts.filter((d) => d.status !== 'paid' && d.due && d.due < now)).length;
  return [charges, debts];
}
// ── Daily streak ("série") ────────────────────────────────────────────────
// A day counts when something is noted for it, or when the owner says nothing happened.
// Shared rules: /shared/akwe-streak.js.
const SK = () => globalThis.AkweStreak;
const realProjects = () => projects().filter((p) => !p.sample);
function streakNow() {
  if (!SK() || !B() || !realProjects().length) return null;
  return SK().summary(activeDays(B()), today());
}
const daysWord = (n) => (n === 1 ? L('jour', 'day') : L('jours', 'days'));
const streakTitle = (s) =>
  s.current === 1 ? L('1er jour de votre série', 'Day 1 of your streak') : L(`${s.current} jours d’affilée`, `${s.current} days in a row`);
const weekLetter = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { weekday: 'narrow' });
};
const quietToday = (s) => (B().quietDays || []).includes(s.today);
const entriesToday = (s) =>
  realProjects().some((p) => p.transactions.some((t) => t.date === s.today) || (p.capital || []).some((c) => c.date === s.today));
const weekDots = (s) =>
  `<div class="sk-week">${s.week
    .map(
      (d) =>
        `<span class="sk-day ${d.today ? 'today' : ''}"><span class="sk-dot ${d.done ? 'on' : ''}">${d.done ? '<i class="fa-solid fa-check"></i>' : ''}</span>${weekLetter(d.day)}</span>`,
    )
    .join('')}</div>`;
function streakPill() {
  const s = streakNow();
  if (!s) return '';
  return `<button class="tb-streak ${s.done ? 'lit' : ''}" data-act="streak" title="${s.done ? streakTitle(s) : L('Pas encore noté aujourd’hui', 'Not noted yet today')}" aria-label="${L('Ma série', 'My streak')}"><i class="fa-solid fa-fire"></i><span>${s.current}</span></button>`;
}
function streakCard() {
  const s = streakNow();
  if (!s) return '';
  let title, sub;
  if (!s.current && !s.total) {
    title = L('Commencez une série', 'Start a streak');
    sub = L('Notez vos ventes et dépenses chaque jour. Rien aujourd’hui ? Un geste suffit.', 'Note your sales and expenses every day. Nothing today? One tap is enough.');
  } else if (!s.current) {
    title = L('Nouvelle série', 'New streak');
    sub = L(`Votre record : ${s.best} ${daysWord(s.best)}. Notez aujourd’hui pour repartir.`, `Your record: ${s.best} ${daysWord(s.best)}. Note today to start again.`);
  } else if (!s.done) {
    title = streakTitle(s);
    sub =
      new Date().getHours() >= 18
        ? L('La journée se termine : notez-la pour garder votre série.', 'The day is ending: note it to keep your streak.')
        : L('Notez quelque chose aujourd’hui pour continuer.', 'Note something today to keep it going.');
  } else {
    title = streakTitle(s);
    sub = s.current >= s.best && s.current > 1 ? L('C’est votre record !', 'Your record!') : L(`Record : ${s.best} ${daysWord(s.best)}`, `Record: ${s.best} ${daysWord(s.best)}`);
    if (s.next) sub += ' · ' + L(`prochain palier ${s.next}`, `next goal ${s.next}`);
  }
  const action = s.done
    ? `<span class="sk-ok"><i class="fa-solid fa-check"></i> ${quietToday(s) && !entriesToday(s) ? L('Aujourd’hui : rien à signaler', 'Today: nothing to note') : L('Aujourd’hui, c’est noté', 'Today is noted')}</span>`
    : `<button class="btn btn-ghost btn-sm" data-act="quiet-day"><i class="fa-regular fa-circle-check"></i> ${L('Rien à noter aujourd’hui', 'Nothing to note today')}</button>`;
  return `<div class="card streak-card mb ${s.done ? 'done' : ''}" data-act="streak">
    <div class="sk-flame"><i class="fa-solid fa-fire"></i></div>
    <div class="sk-main"><div class="sk-title">${title}</div><div class="sk-sub">${sub}</div></div>
    ${weekDots(s)}<div class="sk-action">${action}</div></div>`;
}
function streakModal() {
  const s = streakNow();
  if (!s) return;
  const head = [0, 1, 2, 3, 4, 5, 6].map((i) => weekLetter(SK().shift('2024-01-01', i))); // a Monday
  const cells = SK()
    .grid(s, 5)
    .map((d) => `<span class="sk-cell ${d.done ? 'on' : ''} ${d.today ? 'today' : ''} ${d.future ? 'future' : ''}" title="${fmtDate(d.day, true)}">${+d.day.slice(8)}</span>`)
    .join('');
  const quiet = quietToday(s) && !entriesToday(s);
  modal({
    title: L('Votre série', 'Your streak'),
    body: `<div class="sk-hero ${s.done ? 'done' : ''}"><i class="fa-solid fa-fire"></i><b>${s.current}</b><span>${s.current === 1 ? L('jour d’affilée', 'day in a row') : L('jours d’affilée', 'days in a row')}</span></div>
      <div class="sk-stats"><div><b>${s.best}</b><span>${L('Record', 'Record')}</span></div><div><b>${s.total}</b><span>${L('Jours notés', 'Days noted')}</span></div><div><b>${s.next || '—'}</b><span>${L('Prochain palier', 'Next goal')}</span></div></div>
      <div class="sk-grid">${head.map((x) => `<span class="sk-h">${x}</span>`).join('')}${cells}</div>
      <p class="sk-how">${L('Un jour compte quand vous y notez une vente, une dépense ou un apport, dans n’importe quel projet, ou quand vous indiquez qu’il ne s’est rien passé.', 'A day counts when you note a sale, an expense or money put in, in any project, or when you say nothing happened.')}</p>
      ${quiet ? `<button type="button" class="link-btn sk-undo" data-act="unquiet-day">${L('Il s’est passé quelque chose ? Retirer « rien aujourd’hui »', 'Something happened? Remove “nothing today”')}</button>` : ''}`,
    actions: s.done
      ? btn(L('Fermer', 'Close'), 'close', 'btn-primary')
      : `<button type="button" class="btn btn-ghost" data-act="streak-add"><i class="fa-solid fa-plus"></i> ${L('Ajouter une opération', 'Add an entry')}</button>
         <button type="button" class="btn btn-primary" data-act="quiet-day"><i class="fa-regular fa-circle-check"></i> ${L('Rien à noter aujourd’hui', 'Nothing to note today')}</button>`,
  });
}
function markQuietDay() {
  const t = today();
  if (!save((b) => (b.quietDays = [...new Set([...(b.quietDays || []), t])].sort().slice(-800)))) return;
  closeModal();
  const s = streakNow();
  toast(L(`Journée notée · série de ${s.current} ${daysWord(s.current)}`, `Day noted · ${s.current}-day streak`), {
    action: L('Annuler', 'Undo'),
    onAction: () => unmarkQuietDay(t),
  });
}
function unmarkQuietDay(t, reopen = false) {
  save((b) => (b.quietDays = (b.quietDays || []).filter((d) => d !== t)));
  if (reopen) streakModal();
}
// After each change: light the flame the first time today is noted, celebrate milestones once.
function streakAfter(before) {
  const s = streakNow();
  const g = s && SK().gained(before, s);
  if (!g) return;
  const pill = $('.tb-streak');
  if (pill && g.first) pill.classList.add('pop');
  if (!g.milestone) return;
  const key = 'akwe-biz-streak-cheered.' + store.account(),
    tag = s.today + ':' + g.milestone;
  if (localStorage.getItem(key) === tag) return;
  localStorage.setItem(key, tag);
  setTimeout(() => celebrate(g, 0), 800);
}
function celebrate(g, tries) {
  // never cover a form being filled in: wait for it to close
  if ($('#modal-root').children.length) {
    if (tries < 60) setTimeout(() => celebrate(g, tries + 1), 1000);
    return;
  }
  const c = SK().cheer(g.milestone, fr, g.record),
    s = streakNow();
  if (!s) return;
  modal({
    body: `<div class="sk-cheer"><div class="sk-cheer-flame"><i class="fa-solid fa-fire"></i></div><div class="sk-cheer-n">${g.milestone}</div>
      <h3>${c.title}</h3><p>${c.text}</p>${weekDots(s)}</div>`,
    actions: btn(L('Continuer', 'Keep going'), 'close', 'btn-primary'),
  });
}

function render() {
  if (!B()) return;
  if (scope && !proj(scope)) scope = '';
  const [lateCharges, lateDebts] = lateCount();
  const badge = { charges: lateCharges, cash: lateDebts };
  const current = single();
  const sw = projects().length
    ? `<button class="project-switch" data-act="switch" aria-label="${L('Changer de projet', 'Switch project')}">
        <span class="ps-dot">${scope || projects().length === 1 ? h((current?.name || '?').trim()[0] || '?') : '<i class="fa-solid fa-layer-group"></i>'}</span>
        <span class="ps-text"><small>${L('Projet', 'Project')}</small><b>${h(current ? current.name : L('Tous les projets', 'All projects'))}</b></span>
        <i class="fa-solid fa-chevron-down"></i></button>`
    : '';
  const st = store.status;
  $('#app').innerHTML = `
  <aside id="sidebar">
    <div class="logo"><a href="/?home" aria-label="Akwè"><img class="akwe-logo" src="/brand/akwe-biz.svg" alt="Akwè Biz"></a>
      <button class="btn-icon drawer-close" data-act="drawer-close" aria-label="${L('Fermer le menu', 'Close menu')}"><i class="fa-solid fa-xmark"></i></button></div>
    <nav>${NAV()
      .map(
        ([group, items]) =>
          `<div class="nav-section">${group}</div>` +
          items
            .map(
              ([k, icon, label]) =>
                `<button class="nav-item ${page === k ? 'active' : ''}" data-go="${k}"><i class="fa-solid ${icon}"></i><span>${label}</span>${badge[k] ? `<span class="nav-badge">${badge[k]}</span>` : ''}</button>`,
            )
            .join(''),
      )
      .join('')}</nav>
    <div class="sidebar-bottom">
      <button class="nav-item" data-act="settings"><i class="fa-solid fa-gear"></i><span>${L('Réglages', 'Settings')}</span></button>
      <button class="acct-box" data-act="account">${avatar(30)}<span class="acct-box-text"><span class="acct-box-name">${h(displayName())}</span>
        <span class="acct-box-status"><span class="sync-dot ${st}"></span><span data-sync-label>${SYNC()[st]}</span></span></span><i class="fa-solid fa-ellipsis faint"></i></button>
      <div class="side-links"><a href="/che/">Akwè Ché <i class="fa-solid fa-arrow-up-right-from-square"></i></a><a href="/?home">Akwè <i class="fa-solid fa-arrow-up-right-from-square"></i></a></div>
    </div>
  </aside>
  <header id="topbar">
    <button class="tb-menu" data-act="drawer" aria-label="${L('Menu', 'Menu')}"><i class="fa-solid fa-bars"></i></button>
    ${sw}
    <div class="tb-right">
      ${streakPill()}
      <button class="sync-pill" data-act="sync-pill" ${['synced', 'pending', 'syncing'].includes(st) ? 'hidden' : ''}><span class="sync-dot ${st}"></span><span data-sync-label>${SYNC()[st]}</span></button>
      ${projects().length ? `<button class="btn btn-primary btn-sm tb-new" data-act="new"><i class="fa-solid fa-plus"></i> ${L('Nouveau', 'New')}</button>` : ''}
      <button class="tb-avatar" data-act="account" aria-label="${L('Mon compte', 'My account')}">${avatar(32)}<span class="sync-dot ${st}"></span></button>
    </div>
  </header>
  <main id="main"><div class="page" id="page">${pageHTML()}</div></main>
  <nav id="bottom-nav">
    ${bn('home', 'fa-house', L('Accueil', 'Home'))}${bn('ops', 'fa-arrow-right-arrow-left', L('Opérations', 'Entries'))}
    <button class="bn-add" data-act="new" aria-label="${L('Nouveau', 'New')}"><span><i class="fa-solid fa-plus"></i></span></button>
    ${bn('products', 'fa-tag', L('Produits', 'Products'))}${bn('sims', 'fa-flask', L('Simuler', 'Simulate'))}
  </nav>
  <div id="drawer-backdrop" data-act="drawer-close"></div>`;
  document.title = 'Akwè Biz · Fraoly';
}
const bn = (k, icon, label) =>
  `<button class="bn-item ${page === k ? 'active' : ''}" data-go="${k}"><i class="fa-solid ${icon}"></i><span>${label}</span></button>`;
function renderPage() {
  const el = $('#page');
  if (el) el.innerHTML = pageHTML();
  else render();
}
function syncStatus() {
  const st = store.status;
  if (st === 'locked' && !unlockShown && !$('#app').hidden) unlockModal();
  for (const d of $$('#app .sync-dot')) d.className = 'sync-dot ' + st;
  for (const l of $$('[data-sync-label]')) l.textContent = SYNC()[st];
  const pill = $('.sync-pill');
  if (pill) pill.hidden = ['synced', 'pending', 'syncing'].includes(st);
}
function go(next) {
  closeDrawer();
  const [p, id] = next.split('/');
  page = p;
  simId = p === 'sims' ? id || null : null;
  if (location.hash.slice(1) !== next) history.pushState(null, '', '#' + next);
  render();
  window.scrollTo(0, 0);
}
function readHash() {
  const [p, id] = location.hash.slice(1).split('/');
  page = NAV()
    .flatMap(([, items]) => items)
    .some(([k]) => k === p)
    ? p
    : 'home';
  simId = page === 'sims' ? id || null : null;
}
function openDrawer() {
  $('#sidebar')?.classList.add('open');
  $('#drawer-backdrop')?.classList.add('show');
  document.body.classList.add('drawer-open');
}
function closeDrawer() {
  $('#sidebar')?.classList.remove('open');
  $('#drawer-backdrop')?.classList.remove('show');
  document.body.classList.remove('drawer-open');
}
function pageHTML() {
  if (!projects().length && page !== 'sims') return welcome();
  return {
    home: pageHome,
    ops: pageOps,
    results: pageResults,
    products: pageProducts,
    charges: pageCharges,
    capital: pageCapital,
    cash: pageCash,
    sims: pageSims,
  }[page]();
}
const header = (title, sub, actions = '') =>
  `<div class="page-header"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;
const periodSelect = () =>
  `<select class="pill" data-change="period" aria-label="${L('Période', 'Period')}">${opts(PERIODS(), period)}</select>`;
const scopeName = () => (single() ? single().name : L('Tous les projets', 'All projects'));

// ── Welcome (no project yet) ──────────────────────────────────────────────
function welcome() {
  return `<div class="welcome">${header(
    L('Bienvenue', 'Welcome') + (nick() ? ', ' + h(nick()) : ''),
    L(
      'Akwè Biz vous montre ce que votre business coûte, ce qu’il rapporte et ce qu’il faut pour le faire tourner.',
      'Akwè Biz shows what your business costs, what it earns and what it takes to keep it running.',
    ),
  )}
  ${guestNote()}
  <div class="welcome-grid">
    <button class="welcome-card" data-act="new-project"><i class="fa-solid fa-store"></i><b>${L('Mon business existe déjà', 'My business already exists')}</b>
      <span>${L('Notez votre capital, ce que vous avez déjà dépensé, vos caisses et vos charges. Deux minutes, tout est facultatif.', 'Note your capital, what you already spent, your cash and your running costs. Two minutes, all optional.')}</span></button>
    <button class="welcome-card" data-act="new-sim"><i class="fa-solid fa-flask"></i><b>${L('Je prépare un projet', 'I’m planning a project')}</b>
      <span>${L('Simulez avant de lancer : mise de départ, charges, prix. Vous saurez si ça tient, et en combien de temps vous récupérez votre mise.', 'Simulate before launching: start-up money, costs, prices. See if it holds up and how long until you get your money back.')}</span></button>
  </div></div>`;
}
function guestNote() {
  const extra = store.guestProjects();
  if (!extra.length) return '';
  return `<div class="note mb"><i class="fa-solid fa-mobile-screen"></i><div>${L(
    `<b>${extra.length} projet(s)</b> enregistré(s) sur cet appareil avant votre compte : ${extra.map((p) => h(p.name)).join(', ')}.`,
    `<b>${extra.length} project(s)</b> saved on this device before your account: ${extra.map((p) => h(p.name)).join(', ')}.`,
  )}</div><button class="btn btn-primary btn-sm" data-act="import-guest">${L('Ajouter à mon compte', 'Add to my account')}</button><button class="btn btn-text btn-sm" data-act="dismiss-guest">${L('Ignorer', 'Ignore')}</button></div>`;
}

// ── Accueil ───────────────────────────────────────────────────────────────
function pageHome() {
  const ps = scoped(),
    m = metrics(ps, range()),
    cash = cashOf(ps),
    be = breakEven(ps),
    pb = payback(ps),
    walletCount = sum(ps.map((p) => p.wallets.length));
  const beCard = !be.fixed
    ? kpi(L('Point mort', 'Break-even'), '—', L('Ajoutez vos charges fixes', 'Add your running costs'), 'charges')
    : be.revenue === null
      ? kpi(L('Point mort', 'Break-even'), '—', `<span class="neg">${L('Vos prix ne couvrent pas vos coûts', 'Prices don’t cover costs')}</span>`, 'products')
      : kpi(
          L('Point mort', 'Break-even'),
          be.units ? `${num(be.units)} ${L('ventes', 'sales')}` : money(be.revenue),
          be.units
            ? `${L('par mois pour couvrir', 'a month to cover')} ${money(be.fixed)}`
            : `${L('de ventes par mois', 'in sales a month')}`,
          'charges',
        );
  const pbCard =
    pb.pct === null
      ? kpi(L('Mise récupérée', 'Money recovered'), '—', L('Notez ce que vous avez investi', 'Note what you invested'), 'capital')
      : kpi(
          L('Mise récupérée', 'Money recovered'),
          pct(pb.pct),
          `${money(Math.max(0, pb.profit))} / ${money(pb.invested)}<div class="bar"><i class="${pb.pct >= 1 ? 'green' : ''}" style="width:${pb.pct * 100}%"></i></div>`,
          'capital',
        );
  return `${header(
    L('Bonjour', 'Hello') + (nick() ? ', ' + h(nick()) : ''),
    `${h(scopeName())} · ${periodLabel()}`,
    periodSelect(),
  )}
  ${guestNote()}${streakCard()}${checklist()}
  <div class="grid-4 mb">
    <div class="card kpi accent"><div class="card-title">${L('Bénéfice', 'Profit')}</div><div class="val ${tone(m.profit)}">${signed(m.profit)}</div>
      <div class="sub">${L('Ventes', 'Sales')} ${money(m.revenue)} · ${L('Dépenses', 'Expenses')} ${money(m.expenses)}</div></div>
    ${kpi(L('Argent disponible', 'Cash available'), money(cash), `${L('dans', 'in')} ${walletCount} ${L('caisses', 'wallets')}`, 'cash')}
    ${beCard}${pbCard}
  </div>
  <div class="two-col-eq mb">
    <div class="card"><div class="section-title">${L('À régler', 'To settle')}<button class="btn btn-text btn-sm" data-go="charges">${L('Charges', 'Costs')} →</button></div>${dueList(ps)}</div>
    <div class="card"><div class="section-title">${L('Dernières opérations', 'Latest entries')}<button class="btn btn-text btn-sm" data-go="ops">${L('Tout voir', 'See all')} →</button></div>
      ${entriesHTML(allEntries(ps).slice(0, 5), false) || emptyState('fa-receipt', L('Notez votre première vente ou dépense avec le bouton +.', 'Log your first sale or expense with the + button.'))}</div>
  </div>
  ${!scope && projects().length > 1 ? projectsCard() : ''}`;
}
function kpi(title, value, sub, target) {
  return `<button class="card kpi link" data-go="${target}"><div class="card-title">${title}</div><div class="val">${value}</div><div class="sub">${sub}</div></button>`;
}
function checklist() {
  const p = single();
  if (!p || p.hideChecklist) return '';
  const items = [
    ['capital', L('Votre capital et ce que vous avez déjà investi', 'Your capital and what you already invested'), p.capital.length || p.investments.length],
    ...(hasProducts(p)
      ? [['products', L('Vos produits et leur coût de revient', 'Your products and their cost price'), p.products.some(hasCost)]]
      : []),
    ['charges', L('Vos charges fixes du mois', 'Your monthly running costs'), p.recurring.length],
    ['new', L('Votre première vente', 'Your first sale'), p.transactions.some((t) => t.kind === 'income')],
  ];
  if (items.every((i) => i[2])) return '';
  return `<div class="card mb"><div class="section-title">${L('Pour bien démarrer', 'Getting started')}<button class="btn btn-text btn-sm" data-act="hide-checklist">${L('Masquer', 'Hide')}</button></div>
    <div class="list">${items
      .map(
        ([k, label, done]) =>
          `<button class="entry" ${k === 'new' ? 'data-act="new"' : `data-go="${k}"`}><span class="entry-icon ${done ? 'in' : ''}"><i class="fa-solid ${done ? 'fa-check' : 'fa-circle'}" style="${done ? '' : 'font-size:6px'}"></i></span>
          <span class="entry-info"><span class="entry-name ${done ? 'faint' : ''}">${label}</span></span>${done ? '' : '<i class="fa-solid fa-chevron-right faint"></i>'}</button>`,
      )
      .join('')}</div></div>`;
}
function dueList(ps) {
  const soon = localDate(new Date(Date.now() + 7 * 864e5));
  const rows = [
    ...ps.flatMap((p) =>
      p.recurring.map((r) => ({ p, r, s: chargeStatus(p, r) })).filter(({ s }) => !s.paid && !s.notYet),
    ).map(({ p, r, s }) => ({
      due: s.due,
      html: `<div class="entry"><span class="entry-icon ${r.kind === 'income' ? 'in' : 'out'}"><i class="fa-solid ${r.kind === 'income' ? 'fa-arrow-down' : 'fa-receipt'}"></i></span>
        <span class="entry-info"><span class="entry-name">${h(r.label)}</span><span class="entry-meta"><b class="muted">${money(r.amount)}</b> · ${dueText(s.due)}${projectTag(p)}</span></span>
        <span class="entry-side"><button class="btn btn-ghost btn-sm" data-act="pay-charge" data-p="${p.id}" data-id="${r.id}">${r.kind === 'income' ? L('Encaisser', 'Receive') : L('Payer', 'Pay')}</button></span></div>`,
    })),
    ...ps.flatMap((p) =>
      p.debts
        .filter((d) => d.status !== 'paid' && d.due && d.due <= soon)
        .map((d) => ({
          due: d.due,
          html: `<div class="entry"><span class="entry-icon ${d.direction === 'owe' ? 'out' : 'in'}"><i class="fa-solid fa-handshake"></i></span>
          <span class="entry-info"><span class="entry-name">${d.direction === 'owe' ? L('Vous devez à ', 'You owe ') : ''}${h(d.name)}${d.direction === 'owe' ? '' : L(' vous doit', ' owes you')}</span><span class="entry-meta"><b class="muted">${money(d.remaining)}</b> · ${dueText(d.due)}${projectTag(p)}</span></span>
          <span class="entry-side"><button class="btn btn-ghost btn-sm" data-act="pay-debt" data-p="${p.id}" data-id="${d.id}">${d.direction === 'owe' ? L('Payer', 'Pay') : L('Encaisser', 'Receive')}</button></span></div>`,
        })),
    ),
  ].sort((a, b) => a.due.localeCompare(b.due));
  if (!rows.length)
    return emptyState(
      'fa-circle-check',
      ps.some((p) => p.recurring.length)
        ? L('Tout est réglé pour cette période.', 'Everything is settled for now.')
        : L('Ajoutez vos charges fixes (loyer, salaires, internet…) pour voir ici ce qu’il reste à payer.', 'Add your running costs (rent, salaries, internet…) to see what is left to pay.'),
    );
  return `<div class="list">${rows
    .slice(0, 5)
    .map((r) => r.html)
    .join('')}</div>`;
}
function dueText(due) {
  if (due < today()) return `<span class="neg">${L('en retard', 'late')} · ${fmtDate(due)}</span>`;
  if (due === today()) return `<span class="todo">${L('aujourd’hui', 'today')}</span>`;
  return fmtDate(due);
}
function statusChip(due, paid) {
  if (paid) return `<span class="chip-status ok">${L('Payé', 'Paid')}</span>`;
  if (due < today()) return `<span class="chip-status late">${L('En retard', 'Late')}</span>`;
  if (due === today()) return `<span class="chip-status soon">${L('Aujourd’hui', 'Today')}</span>`;
  return '';
}
function projectsCard() {
  const m = (p) => metrics([p], range());
  return `<div class="card"><div class="section-title">${L('Vos projets', 'Your projects')} <small>${periodLabel()}</small></div><div class="list">${projects()
    .map(
      (p) => `<button class="entry" data-act="scope" data-p="${p.id}"><span class="entry-icon acc">${h(p.name.trim()[0] || '?')}</span>
      <span class="entry-info"><span class="entry-name">${h(p.name)}</span><span class="entry-meta">${L('Argent disponible', 'Cash')} ${money(cashOf([p]))}</span></span>
      <span class="entry-amount ${tone(m(p).profit)}">${signed(m(p).profit)}<small>${L('bénéfice', 'profit')}</small></span></button>`,
    )
    .join('')}</div></div>`;
}

// ── Ventes et dépenses ────────────────────────────────────────────────────
const KIND = () => ({
  income: [L('Vente', 'Sale'), 'fa-plus', 'in'],
  expense: [L('Dépense', 'Expense'), 'fa-minus', 'out'],
  draw: [L('Retrait perso', 'Owner draw'), 'fa-user', 'draw'],
  adjustment: [L('Correction de solde', 'Balance correction'), 'fa-scale-balanced', ''],
  capital: [L('Apport', 'Capital'), 'fa-seedling', 'cap'],
});
function allEntries(ps, [start, end] = ['0000-01-01', '9999-12-31']) {
  return ps
    .flatMap((p) => [
      ...p.transactions.map((t) => ({ p, t })),
      ...p.capital
        .filter((c) => c.walletId && c.date)
        .map((c) => ({ p, t: { ...c, kind: 'capital', isCapital: true } })),
    ])
    .map((e, i) => ({ ...e, i }))
    .filter(({ t }) => t.date >= start && t.date <= end)
    // Newest first; within a day, the last one entered first.
    .sort((a, b) => b.t.date.localeCompare(a.t.date) || b.i - a.i);
}
function entryName(p, t) {
  if (t.kind === 'income' && t.productId) {
    const pr = p.products.find((x) => x.id === t.productId);
    return (pr?.name || t.label || L('Vente', 'Sale')) + (Number(t.qty) > 1 ? ` × ${num(t.qty)}` : '');
  }
  if (t.kind === 'capital') return t.label || SOURCES().find((s) => s[0] === t.source)?.[1];
  return t.label || (t.kind === 'expense' || t.kind === 'income' ? term(t.type) : KIND()[t.kind][0]);
}
function entriesHTML(list, grouped = true) {
  if (!list.length) return '';
  let last = '';
  return `<div class="list">${list
    .map(({ p, t }) => {
      const [label, icon, cls] = KIND()[t.kind];
      const out = t.kind === 'expense' || t.kind === 'draw' || (t.kind === 'adjustment' && t.amount > 0);
      const amt = t.kind === 'adjustment' ? -t.amount : out ? -t.amount : +t.amount;
      const metaBits = [
        t.kind === 'income' || t.kind === 'expense' ? (t.productId ? label : term(t.type)) : label,
        walletName(p, t.walletId),
        Number(t.months) > 1 ? `${L('sur', 'over')} ${t.months} ${L('mois', 'months')}` : '',
      ].filter(Boolean);
      const head = grouped && t.date !== last ? `<div class="day-head">${dayLabel((last = t.date))}</div>` : '';
      return `${head}<button class="entry" data-act="edit-entry" data-p="${p.id}" data-id="${t.id}" data-kind="${t.kind}">
        <span class="entry-icon ${cls}"><i class="fa-solid ${icon}"></i></span>
        <span class="entry-info"><span class="entry-name">${h(entryName(p, t))}</span><span class="entry-meta">${h(metaBits.join(' · '))}${grouped ? '' : ' · ' + fmtDate(t.date)}${projectTag(p)}</span></span>
        <span class="entry-amount ${t.kind === 'capital' ? '' : tone(amt)}">${signed(amt)}</span></button>`;
    })
    .join('')}</div>`;
}
function pageOps() {
  const ps = scoped(),
    list = allEntries(ps, range());
  const q = opsSearch.trim().toLowerCase();
  const shown = list.filter(({ p, t }) => {
    const f =
      opsFilter === 'all' ||
      (opsFilter === 'in' && t.kind === 'income') ||
      (opsFilter === 'out' && t.kind === 'expense') ||
      (opsFilter === 'other' && !['income', 'expense'].includes(t.kind));
    return f && (!q || [entryName(p, t), term(t.type), t.notes, walletName(p, t.walletId), p.name].join(' ').toLowerCase().includes(q));
  });
  const inSum = sum(list.filter(({ t }) => t.kind === 'income').map(({ t }) => t.amount)),
    outSum = sum(list.filter(({ t }) => t.kind === 'expense').map(({ t }) => t.amount));
  return `${header(
    L('Ventes et dépenses', 'Sales & expenses'),
    L('Tout ce qui entre et tout ce qui sort, au jour le jour.', 'Everything that comes in and goes out, day by day.'),
    periodSelect() + `<button class="btn btn-primary" data-act="new"><i class="fa-solid fa-plus"></i> ${L('Nouveau', 'New')}</button>`,
  )}
  <div class="grid-3 strip mb">
    <div class="card kpi"><div class="card-title">${L('Ventes', 'Sales')}</div><div class="val pos">${money(inSum)}</div><div class="sub">${periodLabel()}</div></div>
    <div class="card kpi"><div class="card-title">${L('Dépenses payées', 'Expenses paid')}</div><div class="val neg">${money(outSum)}</div><div class="sub">${periodLabel()}</div></div>
    <div class="card kpi"><div class="card-title">${L('Différence', 'Difference')}</div><div class="val ${tone(inSum - outSum)}">${signed(inSum - outSum)}</div><div class="sub">${L('ventes − dépenses', 'sales − expenses')}</div></div>
  </div>
  <div class="card">
    <div class="toolbar"><div class="seg2" role="group">${[
      ['all', L('Tout', 'All')],
      ['in', L('Ventes', 'Sales')],
      ['out', L('Dépenses', 'Expenses')],
      ['other', L('Autres', 'Other')],
    ]
      .map(([k, l]) => `<button data-act="ops-filter" data-id="${k}" class="${opsFilter === k ? 'active' : ''}">${l}</button>`)
      .join('')}</div>
      <div class="search"><i class="fa-solid fa-magnifying-glass"></i><input id="ops-search" value="${h(opsSearch)}" placeholder="${L('Rechercher', 'Search')}" aria-label="${L('Rechercher', 'Search')}"></div></div>
    <div id="ops-list">${entriesHTML(shown) || emptyState('fa-receipt', list.length ? L('Rien ne correspond.', 'Nothing matches.') : L('Aucune opération sur cette période.', 'No entries in this period.'), `<button class="btn btn-primary btn-sm" data-act="new"><i class="fa-solid fa-plus"></i> ${L('Noter une opération', 'Log an entry')}</button>`)}</div>
  </div>`;
}

// ── Bilan ─────────────────────────────────────────────────────────────────
function pageResults() {
  const ps = scoped(),
    months = byMonth(ps).slice(0, 12),
    m = metrics(ps, range());
  const max = Math.max(1, ...months.flatMap((r) => [r.revenue, r.expenses]));
  const cats = new Map();
  for (const t of m.entries.filter((t) => t.kind === 'expense')) cats.set(t.type || 'Other', (cats.get(t.type || 'Other') || 0) + Number(t.amount));
  const catRows = [...cats].sort((a, b) => b[1] - a[1]);
  const prods = ps
    .flatMap((p) =>
      p.products.map((pr) => {
        const sales = m.entries.filter((t) => t.kind === 'income' && t.productId === pr.id);
        return { p, pr, units: sum(sales.map((t) => t.qty)), revenue: sum(sales.map((t) => t.amount)) };
      }),
    )
    .filter((r) => r.revenue)
    .sort((a, b) => b.revenue - a.revenue);
  const share = (label, amount, total, extra = '', cls = '') =>
    `<div class="share-row"><div class="kv"><span>${label}</span><b>${money(amount)}${extra}</b></div><div class="bar"><i class="${cls}" style="width:${total ? (amount / total) * 100 : 0}%"></i></div></div>`;
  return `${header(L('Bilan', 'Results'), L('Ce que votre activité a rapporté, mois après mois.', 'What your business earned, month by month.'), periodSelect())}
  <div class="card mb"><div class="section-title">${L('Mois par mois', 'Month by month')}<small><span class="pos">■</span> ${L('ventes', 'sales')} &nbsp;<span class="neg">■</span> ${L('dépenses', 'expenses')}</small></div>
    ${
      months.length
        ? months
            .map(
              (r) => `<div class="month-row"><span>${monthName(r.month)}</span><span class="month-bars"><i style="width:${(r.revenue / max) * 100}%"></i><i style="width:${(r.expenses / max) * 100}%"></i></span>
          <span class="entry-amount ${tone(r.profit)}">${signed(r.profit)}<small>${num(r.revenue)} − ${num(r.expenses)}</small></span></div>`,
            )
            .join('')
        : emptyState('fa-chart-column', L('Votre bilan apparaîtra dès vos premières ventes et dépenses.', 'Your results appear with your first sales and expenses.'))
    }</div>
  <div class="two-col-eq">
    <div class="card"><div class="section-title">${L('Où va l’argent', 'Where the money goes')}<small>${periodLabel()}</small></div>
      ${catRows.length ? catRows.map(([k, v]) => share(h(term(k)), v, m.expenses, ` · ${pct(v / m.expenses)}`, 'red')).join('') : emptyState('fa-receipt', L('Aucune dépense sur cette période.', 'No expenses in this period.'))}</div>
    <div class="card"><div class="section-title">${L('Ce qui se vend', 'What sells')}<small>${periodLabel()}</small></div>
      ${prods.length ? prods.slice(0, 8).map((r) => share(h(r.pr.name) + `<span class="faint"> · ${num(r.units)} ${L('vendus', 'sold')}</span>`, r.revenue, m.revenue, '', 'green')).join('') : emptyState('fa-tag', L('Aucune vente de produit sur cette période.', 'No product sales in this period.'))}</div>
  </div>`;
}

// ── Produits ──────────────────────────────────────────────────────────────
function pageProducts() {
  const ps = scoped().filter(hasProducts),
    [start, end] = rangeFor('30d');
  const cards = ps.flatMap((p) =>
    p.products.map((pr) => {
      const sold = sum(
        p.transactions
          .filter((t) => t.kind === 'income' && t.productId === pr.id && t.date >= start && t.date <= end)
          .map((t) => t.qty),
      );
      const known = hasCost(pr),
        mg = unitMargin(pr),
        service = pr.itemKind === 'service';
      return `<button class="card link prod-card" data-act="product" data-p="${p.id}" data-id="${pr.id}">
        <div class="top"><h4>${h(pr.name)}</h4><span class="tag">${service ? L('Service', 'Service') : L('Produit', 'Product')}</span></div>
        <div class="kv"><span>${L('Prix de vente', 'Selling price')}</span><b>${money(pr.price)}</b></div>
        <div class="kv"><span>${L('Coût de revient', 'Cost price')}</span>${known ? `<b>${money(unitCost(pr))}</b>` : `<span class="todo">${L('à compléter', 'to fill in')}</span>`}</div>
        <div class="kv strong"><span>${L('Gagné par vente', 'Earned per sale')}</span>${known ? `<b class="${tone(mg)}">${signed(mg)}${Number(pr.price) > 0 ? ` <small class="faint">${pct(mg / pr.price)}</small>` : ''}</b>` : '<b>—</b>'}</div>
        <div class="prod-foot">${num(sold)} ${L('vendus ces 30 jours', 'sold in 30 days')}${service ? '' : ` · ${L('stock', 'stock')} <span class="${stock(p, pr.id) <= 0 ? 'neg' : ''}">${num(stock(p, pr.id))}</span>`}${projectTag(p)}</div></button>`;
    }),
  );
  const add = `<button class="btn btn-primary keep" data-act="product"><i class="fa-solid fa-plus"></i> ${L('Ajouter', 'Add')}</button>`;
  return `${header(L('Produits et services', 'Products & services'), L('Ce que chaque vente vous coûte, et ce qu’elle vous rapporte.', 'What each sale costs you, and what it earns you.'), ps.length ? add : '')}
  ${
    !ps.length
      ? `<div class="card">${emptyState('fa-tag', L('Ce projet ne suit pas de produits.', 'This project doesn’t track products.'))}</div>`
      : cards.length
        ? `<div class="prod-grid">${cards.join('')}</div>`
        : `<div class="card">${emptyState('fa-tag', L('Ajoutez ce que vous vendez. Indiquez ce que chaque article vous coûte à produire : Akwè Biz calcule votre marge et votre point mort.', 'Add what you sell. Enter what each item costs you to make: Akwè Biz works out your margin and break-even.'), add)}</div>`
  }`;
}

// ── Charges fixes ─────────────────────────────────────────────────────────
function pageCharges() {
  const ps = scoped(),
    be = breakEven(ps);
  const list = (kind) =>
    ps.flatMap((p) =>
      p.recurring
        .filter((r) => (kind === 'income' ? r.kind === 'income' : r.kind !== 'income'))
        .map((r) => {
          const s = chargeStatus(p, r);
          return `<div class="entry wrap"><button class="entry-info" style="text-align:left" data-act="recurring" data-p="${p.id}" data-id="${r.id}">
          <span class="entry-name">${h(r.label)}</span><span class="entry-meta">${cadenceText(r)} · ${h(term(r.type))}${projectTag(p)}</span></button>
          <span class="entry-side"><span class="entry-amount">${money(r.amount)}${r.cadence === 'weekly' ? `<small>${money(monthlyOf(r))} / ${L('mois', 'month')}</small>` : ''}</span>
          ${s.paid ? `<span class="chip-status ok">${kind === 'income' ? L('Reçu', 'Received') : L('Payé', 'Paid')}</span>` : (s.notYet ? `<span class="chip-status">${L('dès le mois prochain', 'from next month')}</span>` : statusChip(s.due, false)) + `<button class="btn btn-ghost btn-sm" data-act="pay-charge" data-p="${p.id}" data-id="${r.id}">${kind === 'income' ? L('Encaisser', 'Receive') : L('Payer', 'Pay')}</button>`}</span></div>`;
        }),
    );
  const charges = list('expense'),
    incomes = list('income');
  const add = `<button class="btn btn-primary keep" data-act="recurring"><i class="fa-solid fa-plus"></i> ${L('Ajouter', 'Add')}</button>`;
  const beText = !be.fixed
    ? ''
    : be.revenue === null
      ? L('Vos prix ne couvrent pas le coût de vos produits : chaque vente fait perdre de l’argent.', 'Your prices don’t cover your product costs: each sale loses money.')
      : be.units
        ? L(`Pour les couvrir, vendez au moins <b>${money(be.revenue)}</b> par mois, soit environ <b>${num(be.units)} ventes</b>.`, `To cover them, sell at least <b>${money(be.revenue)}</b> a month, about <b>${num(be.units)} sales</b>.`)
        : L(`Pour les couvrir, il faut au moins <b>${money(be.revenue)}</b> de ventes par mois.`, `To cover them you need at least <b>${money(be.revenue)}</b> in sales a month.`);
  return `${header(L('Charges fixes', 'Running costs'), L('Ce qu’il faut chaque mois pour faire tourner le business, que vous vendiez ou non.', 'What it takes every month to keep the business running, whether you sell or not.'), add)}
  ${
    be.fixed
      ? `<div class="card mb"><div class="hero"><div><div class="card-title">${L('Chaque mois', 'Every month')}</div><div class="val">${money(be.fixed)}</div></div>
        <p>${beText}${be.revenue !== null && !be.costsKnown && ps.some((p) => p.products.length) ? `<br><span class="faint">${L('Ajoutez le coût de revient de vos produits pour un calcul exact.', 'Add your products’ cost price for an exact figure.')}</span>` : ''}</p></div></div>`
      : ''
  }
  <div class="card mb"><div class="section-title">${L('Ce mois-ci', 'This month')}</div>
    ${charges.length ? `<div class="list">${charges.join('')}</div>` : emptyState('fa-receipt', L('Loyer, salaires, internet, électricité, abonnements… Notez ce que vous payez chaque mois.', 'Rent, salaries, internet, power, subscriptions… Note what you pay every month.'), add)}</div>
  ${incomes.length ? `<div class="card"><div class="section-title">${L('Revenus réguliers', 'Regular income')}</div><div class="list">${incomes.join('')}</div></div>` : ''}`;
}
function cadenceText(r) {
  if (r.cadence === 'weekly')
    return L('Chaque ', 'Every ') + new Intl.DateTimeFormat(fr ? 'fr-FR' : 'en-GB', { weekday: 'long' }).format(new Date(2024, 0, 7 + Number(r.weekday || 0)));
  return L(`Le ${r.day || 1} du mois`, `Day ${r.day || 1} of the month`);
}

// ── Capital ───────────────────────────────────────────────────────────────
function pageCapital() {
  const ps = scoped(),
    pb = payback(ps),
    cap = capitalIn(ps),
    inv = invested(ps);
  const capRows = ps.flatMap((p) =>
    p.capital.map((c) => {
      const s = SOURCES().find((x) => x[0] === c.source) || SOURCES()[0];
      return `<button class="entry" data-act="capital" data-p="${p.id}" data-id="${c.id}"><span class="entry-icon cap"><i class="fa-solid ${s[2]}"></i></span>
        <span class="entry-info"><span class="entry-name">${h(c.label || s[1])}</span><span class="entry-meta">${s[1]} · ${fmtDate(c.date)}${c.walletId ? ' · ' + h(walletName(p, c.walletId)) : ''}${projectTag(p)}</span></span>
        <span class="entry-amount">${money(c.amount)}</span></button>`;
    }),
  );
  const invRows = ps.flatMap((p) =>
    p.investments.map(
      (i) => `<button class="entry" data-act="investment" data-p="${p.id}" data-id="${i.id}"><span class="entry-icon acc"><i class="fa-solid fa-box-open"></i></span>
        <span class="entry-info"><span class="entry-name">${h(i.label)}</span><span class="entry-meta">${h(INVEST_CATS().find((c) => c[0] === i.category)?.[1] || L('Autre', 'Other'))} · ${fmtDate(i.date)}${projectTag(p)}</span></span>
        <span class="entry-amount">${money(i.amount)}</span></button>`,
    ),
  );
  return `${header(L('Capital et investissement', 'Capital & investment'), L('D’où vient l’argent du projet, et ce qu’il a déjà servi à acheter.', 'Where the project’s money came from, and what it has already paid for.'))}
  <div class="grid-3 mb">
    <div class="card kpi"><div class="card-title">${L('Capital apporté', 'Capital put in')}</div><div class="val">${money(cap)}</div><div class="sub">${capRows.length} ${L('source(s)', 'source(s)')}</div></div>
    <div class="card kpi"><div class="card-title">${L('Investi au départ', 'Invested at the start')}</div><div class="val">${money(inv)}</div><div class="sub">${L('avant Akwè Biz', 'before Akwè Biz')}</div></div>
    <div class="card kpi"><div class="card-title">${L('Mise récupérée', 'Money recovered')}</div><div class="val">${pct(pb.pct)}</div>
      <div class="sub">${pb.pct === null ? L('Notez votre investissement', 'Note your investment') : `${L('Bénéfice cumulé', 'Total profit')} ${signed(pb.profit)}`}</div>${pb.pct === null ? '' : `<div class="bar"><i class="${pb.pct >= 1 ? 'green' : ''}" style="width:${pb.pct * 100}%"></i></div>`}</div>
  </div>
  <div class="two-col-eq">
    <div class="card"><div class="section-title">${L('Capital', 'Capital')}<button class="btn btn-ghost btn-sm" data-act="capital"><i class="fa-solid fa-plus"></i> ${L('Apport', 'Add')}</button></div>
      ${capRows.length ? `<div class="list">${capRows.join('')}</div>` : emptyState('fa-seedling', L('L’argent mis dans le projet : votre épargne, un associé, un prêt, une subvention…', 'Money put into the project: your savings, a partner, a loan, a grant…'))}</div>
    <div class="card"><div class="section-title">${L('Déjà dépensé au départ', 'Already spent at the start')}<button class="btn btn-ghost btn-sm" data-act="investment"><i class="fa-solid fa-plus"></i> ${L('Ajouter', 'Add')}</button></div>
      ${invRows.length ? `<div class="list">${invRows.join('')}</div>` : emptyState('fa-box-open', L('Matériel, stock de départ, aménagement, formalités… tout ce que vous aviez payé avant d’utiliser Akwè Biz. Vos caisses ne changent pas.', 'Equipment, starting stock, fit-out, paperwork… everything you paid before using Akwè Biz. Your cash balances don’t change.'))}</div>
  </div>`;
}

// ── Caisses et dettes ─────────────────────────────────────────────────────
function pageCash() {
  const ps = scoped(),
    now = today();
  const wallets = ps.flatMap((p) =>
    p.wallets.map((w) => {
      const bal = tracked(p, w);
      return `<button class="card link wallet-card" data-act="wallet" data-p="${p.id}" data-id="${w.id}"><span class="entry-icon acc"><i class="fa-solid ${WALLET_ICON[w.type] || 'fa-wallet'}"></i></span>
        <span class="entry-info"><span class="entry-meta">${h(w.name)}${projectTag(p)}</span><b class="${bal < 0 ? 'neg' : ''}">${money(bal)}</b>
        ${w.manualUpdated ? `<span class="entry-meta">${L('Vérifié le', 'Checked on')} ${fmtDate(w.manualUpdated)}</span>` : ''}</span></button>`;
    }),
  );
  const debtList = (dir) =>
    ps.flatMap((p) =>
      p.debts
        .filter((d) => d.direction === dir && d.status !== 'paid')
        .map(
          (d) => `<div class="entry wrap"><button class="entry-info" style="text-align:left" data-act="debt" data-p="${p.id}" data-id="${d.id}"><span class="entry-name">${h(d.name)}</span>
          <span class="entry-meta">${d.due ? L('Échéance ', 'Due ') + fmtDate(d.due) : L('Sans échéance', 'No due date')} · ${L('sur', 'of')} ${money(d.total)}${projectTag(p)}</span></button>
          <span class="entry-side"><span class="entry-amount">${money(d.remaining)}</span>${d.due && d.due < now ? `<span class="chip-status late">${L('En retard', 'Late')}</span>` : ''}
          <button class="btn btn-ghost btn-sm" data-act="pay-debt" data-p="${p.id}" data-id="${d.id}">${dir === 'owe' ? L('Payer', 'Pay') : L('Encaisser', 'Receive')}</button></span></div>`,
        ),
    );
  const owed = debtList('owed'),
    owe = debtList('owe'),
    settled = ps.flatMap((p) => p.debts.filter((d) => d.status === 'paid')).length;
  const total = (dir) => sum(ps.flatMap((p) => p.debts.filter((d) => d.direction === dir && d.status !== 'paid').map((d) => d.remaining)));
  return `${header(L('Caisses et dettes', 'Cash & debts'), L('Où est votre argent, et qui doit quoi à qui.', 'Where your money is, and who owes what.'))}
  <div class="section-title"><span>${L('Vos caisses', 'Your wallets')} <small>${money(cashOf(ps))}</small></span><button class="btn btn-ghost btn-sm" data-act="wallet"><i class="fa-solid fa-plus"></i> ${L('Caisse', 'Wallet')}</button></div>
  <div class="wallet-grid mb">${wallets.join('')}</div>
  <div class="two-col-eq">
    <div class="card"><div class="section-title"><span>${L('On vous doit', 'Owed to you')} <small>${money(total('owed'))}</small></span><button class="btn btn-ghost btn-sm" data-act="debt" data-id="" data-kind="owed"><i class="fa-solid fa-plus"></i></button></div>
      ${owed.length ? `<div class="list">${owed.join('')}</div>` : emptyState('fa-handshake', L('Un client paie plus tard ? Notez-le ici.', 'A customer paying later? Note it here.'))}</div>
    <div class="card"><div class="section-title"><span>${L('Vous devez', 'You owe')} <small>${money(total('owe'))}</small></span><button class="btn btn-ghost btn-sm" data-act="debt" data-id="" data-kind="owe"><i class="fa-solid fa-plus"></i></button></div>
      ${owe.length ? `<div class="list">${owe.join('')}</div>` : emptyState('fa-handshake', L('Fournisseur à payer, prêt à rembourser : notez-le ici.', 'A supplier to pay or a loan to repay: note it here.'))}</div>
  </div>
  ${settled ? `<p class="tip" style="margin-top:12px">${settled} ${L('dette(s) soldée(s)', 'settled debt(s)')}</p>` : ''}`;
}

// ── Simulations ───────────────────────────────────────────────────────────
const SIM_ICONS = ['🚀', '🛍️', '🍲', '✂️', '💻', '🚚', '🌱', '🏪', '🎨', '📦'];
// Stored as before (emoji), shown in the same icon family as the menu
const SIM_FA = { '🚀': 'rocket', '🛍': 'bag-shopping', '🍲': 'bowl-food', '✂': 'scissors', '💻': 'laptop', '🚚': 'truck', '🌱': 'seedling', '🏪': 'store', '🎨': 'palette', '📦': 'box' };
const simFa = (icon) => SIM_FA[String(icon || '').split(String.fromCharCode(0xfe0f)).join('')] || 'rocket';
const simIco = (icon) => `<i class="fa-solid fa-${simFa(icon)}" aria-hidden="true"></i>`;
const simById = (id) => B().simulations.find((s) => s.id === id);
function pageSims() {
  const s = simId && simById(simId);
  if (s) return simEditor(s);
  const sims = B()
    .simulations.slice()
    .sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
  const add = `<button class="btn btn-primary keep" data-act="new-sim"><i class="fa-solid fa-plus"></i> ${L('Nouvelle simulation', 'New simulation')}</button>`;
  return `${header(L('Simulations', 'Simulations'), L('Testez un projet avant de le lancer. Rien ici ne touche à vos vrais chiffres.', 'Test a project before you launch it. Nothing here touches your real numbers.'), add)}
  ${
    sims.length
      ? `<div class="sim-grid">${sims
          .map((s) => {
            const r = simulate(s);
            const ok = r.revenue > 0 && r.result >= 0;
            return `<button class="card link sim-card" data-go="sims/${s.id}"><div class="icon">${simIco(s.icon)}</div><h4>${h(s.name)}</h4>
            <div class="meta">${L('Modifiée le', 'Edited')} ${fmtDate(String(s.updated).slice(0, 10))}${s.launched && proj(s.launched) ? ' · ' + L('lancée', 'launched') : ''}</div>
            <div class="kv"><span>${L('Résultat par mois', 'Monthly result')}</span><b class="${r.revenue ? tone(r.result) : ''}">${r.revenue ? signed(r.result) : '—'}</b></div>
            <div class="kv"><span>${L('Point mort', 'Break-even')}</span><b>${r.breakEvenUnits != null && r.revenue ? `${num(r.breakEvenUnits)} ${L('ventes / mois', 'sales / month')}` : '—'}</b></div>
            <div class="kv"><span>${L('Mise récupérée', 'Money back')}</span><b>${r.startup && r.payback ? `${L('en', 'in')} ${r.payback} ${L('mois', 'months')}` : '—'}</b></div>
            <div class="prod-foot"><span class="chip-status ${r.revenue ? (ok ? 'ok' : 'late') : ''}">${r.revenue ? (ok ? L('Rentable', 'Profitable') : L('À revoir', 'Needs work')) : L('À compléter', 'To complete')}</span></div></button>`;
          })
          .join('')}</div>`
      : `<div class="card">${emptyState(
          'fa-flask',
          L(
            'Une simulation vous dit combien il faut pour démarrer, ce que le projet rapporterait chaque mois, combien vendre pour ne pas perdre d’argent, et quand vous récupérez votre mise.',
            'A simulation tells you how much you need to start, what the project would earn each month, how much to sell not to lose money, and when you get your money back.',
          ),
          add,
        )}</div>`
  }`;
}
const simProdRow = (p = {}) => {
  const cell = (k, label, v, step = 'any') =>
    `<label class="cell"><small>${label}</small><input data-k="${k}" type="number" inputmode="${step === 'any' ? 'decimal' : 'numeric'}" min="0" step="${step}" value="${h(v || '')}" placeholder="0" aria-label="${label}"></label>`;
  return `<div class="row prod" data-id="${h(p.id || uid())}">
    <input data-k="name" value="${h(p.name || '')}" placeholder="${L('Produit ou service', 'Product or service')}" maxlength="80" aria-label="${L('Produit', 'Product')}">
    ${cell('price', L('Prix', 'Price'), p.price)}${cell('cost', L('Coût', 'Cost'), p.cost)}${cell('units', L('Ventes/mois', 'Sales/mo'), p.units, '1')}
    <button type="button" class="btn-icon" data-delrow aria-label="${L('Retirer', 'Remove')}"><i class="fa-solid fa-xmark"></i></button></div>`;
};
function simEditor(s) {
  const r = simulate(s);
  const sec = (name, title, sub, rows, chips, ph) =>
    `<div class="card"><div class="section-title">${title}<small>${sub}</small></div>${rowsHTML(name, rows, chips, ph)}</div>`;
  return `<div id="sim-editor" data-sim="${h(s.id)}">
  <div class="sim-head"><button class="btn btn-ghost btn-sm" data-go="sims"><i class="fa-solid fa-arrow-left"></i> ${L('Simulations', 'Simulations')}</button>
    <div class="name"><button data-act="rename-sim">${simIco(s.icon)} ${h(s.name)}</button><small>${L('Enregistrée automatiquement', 'Saved automatically')}</small></div>
    <button class="btn btn-ghost btn-sm" data-act="dup-sim"><i class="fa-regular fa-copy"></i> <span>${L('Dupliquer', 'Duplicate')}</span></button>
    <button class="btn btn-ghost btn-sm" data-act="del-sim" aria-label="${L('Supprimer', 'Delete')}"><i class="fa-regular fa-trash-can"></i></button>
    <button class="btn btn-primary btn-sm" data-act="launch-sim"><i class="fa-solid fa-rocket"></i> ${L('Lancer ce projet', 'Launch this project')}</button></div>
  <div id="sim-results">${simResults(r)}</div>
  <div class="sim-body"><div class="stack">
    <div class="card"><div class="section-title">${L('Ce que vous allez vendre', 'What you will sell')}<small>${L('prix, coût par unité, ventes par mois', 'price, cost per unit, sales a month')}</small></div>
      <div class="rows-head prod row prod" aria-hidden="true"><span>${L('Produit', 'Product')}</span><span>${L('Prix', 'Price')}</span><span>${L('Coût', 'Cost')}</span><span>${L('Ventes/mois', 'Sales/mo')}</span><span></span></div>
      <div class="rows" data-rows="products">${(s.products.length ? s.products : [{}]).map(simProdRow).join('')}</div>
      <div class="rows-foot"><div class="chips"><button type="button" class="chip add" data-addprod>${L('Ajouter un produit', 'Add a product')}</button></div><div class="rows-total" id="sim-sales">${L('Ventes', 'Sales')} <b>${money(r.revenue)}</b> / ${L('mois', 'month')}</div></div></div>
    ${sec('startup', L('Pour lancer', 'To launch'), L('une seule fois', 'one time'), s.startup, [L('Matériel', 'Equipment'), L('Stock de départ', 'Starting stock'), L('Aménagement', 'Fit-out'), L('Formalités', 'Paperwork'), L('Communication', 'Marketing')])}
    ${sec('fixed', L('Chaque mois', 'Every month'), L('charges fixes', 'running costs'), s.fixed, [L('Loyer', 'Rent'), L('Salaires', 'Salaries'), L('Internet', 'Internet'), L('Électricité', 'Electricity'), L('Transport', 'Transport')])}
    ${sec('capital', L('Votre capital', 'Your capital'), L('l’argent disponible au départ', 'money available at the start'), s.capital, [L('Mon épargne', 'My savings'), L('Associé', 'Partner'), L('Prêt', 'Loan'), L('Subvention', 'Grant')])}
  </div>
  <div class="sim-side stack">
    <div class="card"><div class="section-title">${L('Votre caisse, mois par mois', 'Your cash, month by month')}</div><div id="sim-chart">${chartHTML(r)}</div></div>
    <div class="card"><div class="section-title">${L('Hypothèses', 'Assumptions')}</div>
      <div class="form-row">${field(L('Durée', 'Period'), `<select data-sim-opt="months">${opts([6, 12, 24, 36].map((n) => [n, n + ' ' + L('mois', 'months')]), s.months || 12)}</select>`)}
      ${field(L('Ventes en plus chaque mois', 'Sales growth a month'), `<input data-sim-opt="growth" type="number" inputmode="decimal" step="1" min="-50" max="100" value="${h(s.growth || 0)}" aria-label="%">`)}</div>
      <p class="tip">${L('En %. 0 = les mêmes ventes tous les mois. Les chiffres sont des estimations : comparez plusieurs simulations.', 'In %. 0 = the same sales every month. These are estimates: compare several simulations.')}</p></div>
  </div></div></div>`;
}
function simResults(r) {
  let v;
  if (!r.revenue)
    v = ['wait', 'fa-pen', L('Ajoutez ce que vous allez vendre', 'Add what you will sell'), L('Prix, coût par unité et ventes par mois : c’est la base du calcul.', 'Price, cost per unit and sales a month: that is what the numbers are built on.')];
  else if (r.result < 0)
    v = [
      'bad',
      'fa-triangle-exclamation',
      L(`Vous perdriez ${money(-r.result)} par mois`, `You would lose ${money(-r.result)} a month`),
      r.breakEvenUnits != null
        ? L(`Il faut vendre au moins ${num(r.breakEvenUnits)} unités par mois (${money(r.breakEvenRevenue)}) pour couvrir vos charges.`, `You need to sell at least ${num(r.breakEvenUnits)} units a month (${money(r.breakEvenRevenue)}) to cover your costs.`)
        : L('Vos prix ne couvrent pas le coût de vos produits : revoyez les prix ou les coûts.', 'Your prices don’t cover your product costs: rethink prices or costs.'),
    ];
  else
    v = [
      'good',
      'fa-circle-check',
      L(`Rentable : ${money(r.result)} de bénéfice par mois`, `Profitable: ${money(r.result)} profit a month`),
      [
        r.startup ? (r.payback ? L(`Votre mise de départ revient en ${r.payback} mois.`, `Your start-up money comes back in ${r.payback} months.`) : L('À ce rythme, la mise de départ ne revient pas en 10 ans.', 'At this pace the start-up money doesn’t come back within 10 years.')) : '',
        r.need > 0
          ? L(`Prévoyez ${money(r.need)} de plus : sans cela, la caisse serait vide ${r.lowMonth ? 'au mois ' + r.lowMonth : 'dès le départ'}.`, `Plan ${money(r.need)} more: without it, cash runs out ${r.lowMonth ? 'in month ' + r.lowMonth : 'at the start'}.`)
          : r.capital
            ? L('Votre capital suffit pour démarrer.', 'Your capital is enough to start.')
            : '',
      ]
        .filter(Boolean)
        .join(' '),
    ];
  return `<div class="verdict ${v[0]}"><i class="fa-solid ${v[1]}"></i><div><b>${v[2]}</b><span>${v[3]}</span></div></div>
  <div class="grid-4 mb">
    <div class="card kpi accent"><div class="card-title">${L('Résultat par mois', 'Monthly result')}</div><div class="val ${tone(r.result)}">${r.revenue || r.fixed ? signed(r.result) : '—'}</div><div class="sub">${L('Ventes', 'Sales')} ${money(r.revenue)}</div></div>
    <div class="card kpi"><div class="card-title">${L('Point mort', 'Break-even')}</div><div class="val">${r.breakEvenUnits != null && r.revenue ? num(r.breakEvenUnits) + ' ' + L('ventes', 'sales') : '—'}</div><div class="sub">${r.breakEvenRevenue != null && r.revenue ? L('par mois · ', 'a month · ') + money(r.breakEvenRevenue) : L('pour couvrir les charges', 'to cover costs')}</div></div>
    <div class="card kpi"><div class="card-title">${L('Mise de départ', 'Start-up money')}</div><div class="val">${money(r.startup)}</div><div class="sub">${r.startup ? (r.payback ? L(`récupérée en ${r.payback} mois`, `back in ${r.payback} months`) : L('pas récupérée à ce rythme', 'not recovered at this pace')) : L('rien à investir', 'nothing to invest')}</div></div>
    <div class="card kpi"><div class="card-title">${L('Caisse au plus bas', 'Lowest cash')}</div><div class="val ${r.low < 0 ? 'neg' : ''}">${money(r.low)}</div><div class="sub">${r.need > 0 ? `${L('il manque', 'short by')} ${money(r.need)}` : L('jamais à zéro', 'never runs out')}</div></div>
  </div>`;
}
function chartHTML(r) {
  if (!r.path.length) return '';
  const path = [{ month: 0, cash: r.capital - r.startup }, ...r.path];
  const pos = Math.max(0, ...path.map((p) => p.cash)),
    neg = Math.max(0, ...path.map((p) => -p.cash)),
    span = pos + neg || 1;
  const mid = (pos / span) * 100;
  return `<div class="chart" style="--mid:${mid}%" role="img" aria-label="${L('Caisse mois par mois', 'Cash month by month')}">${path
    .map(
      (p) => `<div class="col" title="${p.month ? L('Mois', 'Month') + ' ' + p.month : L('Départ', 'Start')} · ${money(p.cash)}"><div class="up" style="flex:${pos || 0.0001}">${p.cash > 0 ? `<i style="height:${(p.cash / (pos || 1)) * 100}%"></i>` : ''}</div><div class="down" style="flex:${neg || 0.0001}">${p.cash < 0 ? `<i style="height:${(-p.cash / (neg || 1)) * 100}%"></i>` : ''}</div></div>`,
    )
    .join('')}</div><div class="chart-axis"><span>${L('Départ', 'Start')}</span><span>${L('Mois', 'Month')} ${r.path.length}</span></div>
    <p class="tip" style="margin-top:10px">${L(`Après ${r.path.length} mois : <b class="${tone(r.path.at(-1).cash)}">${money(r.path.at(-1).cash)}</b> en caisse (capital − mise de départ + résultats).`, `After ${r.path.length} months: <b class="${tone(r.path.at(-1).cash)}">${money(r.path.at(-1).cash)}</b> in cash (capital − start-up + results).`)}</p>`;
}
let simTimer;
function simFromDOM() {
  const root = $('#sim-editor');
  if (!root) return;
  const id = root.dataset.sim;
  const products = $$('[data-rows="products"] .row', root).map((el) => {
    const v = (k) => $(`[data-k=${k}]`, el).value;
    return { id: el.dataset.id, name: v('name').trim(), price: Math.max(0, +v('price') || 0), cost: Math.max(0, +v('cost') || 0), units: Math.max(0, +v('units') || 0) };
  });
  const lists = Object.fromEntries(['startup', 'fixed', 'capital'].map((k) => [k, readRows(root, k, true).map(({ id, label, amount }) => ({ id, label, amount }))]));
  const months = +$('[data-sim-opt=months]', root).value || 12,
    growth = Number($('[data-sim-opt=growth]', root).value) || 0;
  try {
    store.edit((b) => {
      const s = b.simulations.find((x) => x.id === id);
      if (s) Object.assign(s, { products, ...lists, months, growth, updated: new Date().toISOString() });
    }, true);
  } catch (e) {
    fail(e);
  }
  const s = simById(id);
  if (!s) return;
  const r = simulate(s);
  $('#sim-results').innerHTML = simResults(r);
  $('#sim-chart').innerHTML = chartHTML(r);
  $('#sim-sales').innerHTML = `${L('Ventes', 'Sales')} <b>${money(r.revenue)}</b> / ${L('mois', 'month')}`;
  updateTotals(root);
}
function simChanged() {
  clearTimeout(simTimer);
  simTimer = setTimeout(simFromDOM, 200);
}

// ── Forms: sale / expense / capital / owner draw ──────────────────────────
function txModal({ kind = 'income', pid, id, productId } = {}) {
  const editing = id && proj(pid)?.transactions.find((t) => t.id === id);
  const base = proj(pid) || single() || projects()[0];
  const st = {
    kind: editing?.kind || kind,
    pid: base.id,
    productId: editing?.productId || productId || '',
    qty: editing?.qty || 1,
    amount: editing?.amount ?? '',
    walletId: editing?.walletId || '',
    date: editing?.date || today(),
    label: editing?.label || '',
    type: editing?.type || '',
    months: editing?.months || 1,
    source: 'owner',
    loan: true,
  };
  if (st.kind === 'income' && st.productId && !editing) {
    const pr = base.products.find((x) => x.id === st.productId);
    if (pr) st.amount = pr.price;
  }
  const draw = () => {
    const p = proj(st.pid);
    if (!p.wallets.some((w) => w.id === st.walletId)) st.walletId = p.wallets[0]?.id;
    const prods = hasProducts(p) ? p.products : [];
    const tabs = [
      ['income', L('Vente', 'Sale')],
      ['expense', L('Dépense', 'Expense')],
      ['capital', L('Apport', 'Capital')],
      ['draw', L('Retrait', 'Draw')],
    ];
    let body = editing
      ? ''
      : `<div class="seg2 seg-full mb" role="group">${tabs.map(([k, l]) => `<button type="button" data-m="kind" data-v="${k}" class="${st.kind === k ? 'active' : ''}">${l}</button>`).join('')}</div>`;
    body += projectField(st.pid);
    if (st.kind === 'income' && prods.length) {
      body += `<div class="field"><span>${L('Qu’avez-vous vendu ?', 'What did you sell?')}</span><div class="chips">${prods
        .map((pr) => `<button type="button" class="chip ${st.productId === pr.id ? 'active' : ''}" data-m="product" data-v="${pr.id}">${h(pr.name)}</button>`)
        .join('')}<button type="button" class="chip ${!st.productId ? 'active' : ''}" data-m="product" data-v="">${L('Autre vente', 'Other sale')}</button></div></div>`;
      if (st.productId)
        body += field(L('Quantité', 'Quantity'), `<div class="stepper"><button type="button" data-m="qty" data-v="-1" aria-label="−">−</button><input name="qty" type="number" inputmode="numeric" min="1" step="1" value="${h(st.qty)}"><button type="button" data-m="qty" data-v="1" aria-label="+">+</button></div>`);
    }
    body += `<label class="big-amount"><input name="amount" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${h(st.amount)}" aria-label="${L('Montant', 'Amount')}"><span>${h(cur())}</span></label>`;
    if (st.kind === 'expense') {
      const cats = [...new Set([...(p.expenseCategories.length ? p.expenseCategories : BIZ_CATEGORIES), ...(st.type ? [st.type] : [])])];
      body += `<div class="field"><span>${L('Catégorie', 'Category')}</span><div class="chips">${cats.map((c) => `<button type="button" class="chip ${st.type === c ? 'active' : ''}" data-m="type" data-v="${h(c)}">${h(term(c))}</button>`).join('')}</div></div>`;
    }
    if (st.kind === 'capital')
      body += `<div class="field"><span>${L('D’où vient cet argent ?', 'Where does this money come from?')}</span><div class="chips">${SOURCES()
        .map(([k, l]) => `<button type="button" class="chip ${st.source === k ? 'active' : ''}" data-m="source" data-v="${k}">${l}</button>`)
        .join('')}</div></div>${st.source === 'loan' ? `<label class="check"><input type="checkbox" name="loan" ${st.loan ? 'checked' : ''}> ${L('Ajouter le remboursement à mes dettes', 'Add the repayment to my debts')}</label>` : ''}`;
    body += field(
      st.kind === 'income' && st.productId ? L('Note', 'Note') + ` <em>(${L('facultatif', 'optional')})</em>` : L('Libellé', 'Label') + ` <em>(${L('facultatif', 'optional')})</em>`,
      `<input name="label" value="${h(st.label)}" maxlength="120" placeholder="${h(
        { income: L('Ex : commande Mme Adjo', 'e.g. order from Mrs Adjo'), expense: L('Ex : achat de tissu', 'e.g. fabric purchase'), capital: L('Ex : mon épargne', 'e.g. my savings'), draw: L('Ex : pour la maison', 'e.g. for the house') }[st.kind],
      )}">`,
    );
    body += `<div class="form-row">${field(L('Caisse', 'Wallet'), `<select name="wallet">${opts(p.wallets.map((w) => [w.id, w.name]), st.walletId)}</select>`)}${field('Date', `<input name="date" type="date" value="${h(st.date)}" required>`)}</div>`;
    if (st.kind === 'expense')
      body += `<details class="more" ${st.months > 1 ? 'open' : ''}><summary>${L('Plus d’options', 'More options')}</summary>${field(L('Répartir sur plusieurs mois', 'Spread over several months'), `<input name="months" type="number" min="1" max="120" step="1" value="${h(st.months)}">`, L('Pour un gros achat (loyer de 6 mois, machine…) : la caisse baisse en une fois, le bilan le répartit sur les mois.', 'For a large purchase (6 months of rent, a machine…): cash goes down once, results spread it over the months.'))}</details>`;
    if (st.kind === 'draw')
      body += `<p class="form-help">${L('L’argent que vous prenez pour vous. Il sort de la caisse sans compter comme une dépense du business.', 'Money you take for yourself. It leaves the wallet without counting as a business expense.')}</p>`;
    const linked = editing?.debtId && p.debts.find((x) => x.id === editing.debtId);
    modal({
      title: editing ? L('Modifier', 'Edit') + ' · ' + KIND()[st.kind][0].toLowerCase() : L('Nouvelle opération', 'New entry'),
      lead: linked ? L(`Règlement lié à la dette « ${h(linked.name)} » : le reste à régler suit vos changements.`, `Payment linked to the debt “${h(linked.name)}”: what is left to settle follows your changes.`) : '',
      body,
      actions:
        (editing ? btn(`<i class="fa-regular fa-trash-can"></i>`, 'delete', 'btn-danger spacer', `aria-label="${L('Supprimer', 'Delete')}"`) : '') +
        (editing?.kind === 'draw' ? btn(L('Envoyer à Akwè Ché', 'Send to Akwè Ché'), 'to-che') : '') +
        cancelBtn() +
        btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
      on: {
        kind: (f, el) => {
          keep(f);
          st.kind = el.dataset.v;
          if (st.kind !== 'income') st.productId = '';
          draw();
        },
        product: (f, el) => {
          keep(f);
          st.productId = el.dataset.v;
          const pr = p.products.find((x) => x.id === st.productId);
          if (pr) st.amount = Math.round(pr.price * (st.qty || 1) * 100) / 100;
          draw();
        },
        qty: (f, el) => {
          const q = Math.max(1, (Number(f.elements.qty.value) || 1) + Number(el.dataset.v));
          f.elements.qty.value = q;
          recalc(f);
        },
        type: (f, el) => {
          keep(f);
          st.type = st.type === el.dataset.v ? '' : el.dataset.v;
          draw();
        },
        source: (f, el) => {
          keep(f);
          st.source = el.dataset.v;
          draw();
        },
        refresh: (f) => {
          keep(f);
          st.pid = f.elements.project.value;
          st.productId = '';
          draw();
        },
        delete: () => {
          closeModal();
          deleteWithUndo(L('Opération supprimée', 'Entry deleted'), (b) => {
            const o = b.projects.find((x) => x.id === st.pid);
            const previous = o.transactions.find((t) => t.id === editing.id);
            if (previous?.reconciledAdjustmentId) {
              const adjustment = o.transactions.find((t) => t.id === previous.reconciledAdjustmentId && t.kind === 'adjustment');
              if (adjustment) adjustment.amount = Math.round((Number(adjustment.amount) + Number(previous.amount)) * 100) / 100;
            }
            o.transactions = o.transactions.filter((t) => t.id !== editing.id);
            settleDebt(o, editing.debtId, -Number(editing.amount));
          });
        },
        'to-che': () => toChe(proj(st.pid), editing),
        submit: (f) => {
          keep(f);
          const amount = Number(st.amount);
          if (!(amount > 0)) throw Error(L('Indiquez un montant.', 'Enter an amount.'));
          if (!st.date) throw Error(L('Indiquez une date.', 'Enter a date.'));
          const curP = proj(st.pid);
          if (st.kind === 'capital') {
            const row = { id: uid(), label: st.label || SOURCES().find((s) => s[0] === st.source)[1], source: st.source, amount, date: st.date, walletId: st.walletId };
            save((b) => {
              const o = b.projects.find((x) => x.id === st.pid);
              o.capital.push(row);
              if (st.source === 'loan' && st.loan)
                o.debts.push({ id: uid(), name: row.label, direction: 'owe', total: amount, remaining: amount, status: 'open', due: '', notes: '' });
            }, L('Apport enregistré', 'Capital saved'));
            return closeModal();
          }
          const pr = curP.products.find((x) => x.id === st.productId);
          const row = {
            ...(editing || {}),
            id: editing?.id || uid(),
            kind: st.kind,
            date: st.date,
            walletId: st.walletId,
            amount,
            currency: cur(),
            label: st.label || (st.kind === 'expense' ? L('Non identifié', 'Undefined') : ''),
            type: st.kind === 'income' ? (pr ? (pr.itemKind === 'service' ? 'Service' : 'Product Sale') : st.type || 'Other') : st.kind === 'expense' ? st.type || 'Other' : '',
            ...(st.kind === 'income' ? { productId: pr ? pr.id : null, qty: pr ? Number(st.qty) || 1 : null, unitPrice: pr ? Math.round((amount / (Number(st.qty) || 1)) * 100) / 100 : null } : {}),
            ...(st.kind === 'expense' ? { months: Math.min(120, Math.max(1, Math.trunc(Number(st.months) || 1))) } : {}),
          };
          const ok = save(
            (b) => {
              const o = b.projects.find((x) => x.id === st.pid);
              if (editing) {
                const previous = o.transactions.find((t) => t.id === editing.id);
                if (previous?.reconciledAdjustmentId) {
                  const priorAdjustment = o.transactions.find((t) => t.id === previous.reconciledAdjustmentId && t.kind === 'adjustment');
                  if (priorAdjustment) priorAdjustment.amount = Math.round((Number(priorAdjustment.amount) + Number(previous.amount)) * 100) / 100;
                }
                row.reconciledAdjustmentId = null;
                if (row.kind === 'expense') {
                  const nextAdjustment = o.transactions
                    .filter((t) => t.kind === 'adjustment' && t.walletId === row.walletId && t.date > row.date && t.id !== row.id)
                    .sort((a, b) => a.date.localeCompare(b.date))[0];
                  if (nextAdjustment) {
                    nextAdjustment.amount = Math.round((Number(nextAdjustment.amount) - amount) * 100) / 100;
                    row.reconciledAdjustmentId = nextAdjustment.id;
                  }
                }
                Object.assign(previous, row);
                settleDebt(o, editing.debtId, amount - Number(editing.amount));
              } else {
                if (row.kind === 'expense') {
                  const nextAdjustment = o.transactions
                    .filter((t) => t.kind === 'adjustment' && t.walletId === row.walletId && t.date > row.date)
                    .sort((a, b) => a.date.localeCompare(b.date))[0];
                  if (nextAdjustment) {
                    nextAdjustment.amount = Math.round((Number(nextAdjustment.amount) - amount) * 100) / 100;
                    row.reconciledAdjustmentId = nextAdjustment.id;
                  }
                }
                o.transactions.push(row);
              }
            },
          );
          if (!ok) return;
          closeModal();
          if (row.kind === 'draw' && !editing)
            toast(L('Retrait enregistré', 'Draw saved'), { action: L('Ajouter à Akwè Ché', 'Add to Akwè Ché'), onAction: () => toChe(proj(st.pid), row) });
          else toast(editing ? L('Modifié', 'Updated') : { income: L('Vente enregistrée', 'Sale saved'), expense: L('Dépense enregistrée', 'Expense saved'), draw: L('Retrait enregistré', 'Draw saved'), adjustment: L('Enregistré', 'Saved') }[row.kind]);
        },
      },
    });
    const f = modalForm();
    f.elements.qty?.addEventListener('input', () => recalc(f));
  };
  const keep = (f) => {
    const e = f.elements;
    if (e.amount) st.amount = e.amount.value;
    if (e.qty) st.qty = Math.max(1, Number(e.qty.value) || 1);
    if (e.label) st.label = e.label.value.trim();
    if (e.wallet) st.walletId = e.wallet.value;
    if (e.date) st.date = e.date.value;
    if (e.months) st.months = e.months.value;
    if (e.loan) st.loan = e.loan.checked;
  };
  const recalc = (f) => {
    const pr = proj(st.pid).products.find((x) => x.id === st.productId);
    if (pr) f.elements.amount.value = Math.round(pr.price * (Number(f.elements.qty.value) || 1) * 100) / 100;
  };
  draw();
}
// A payment linked to a debt changes what is left to settle.
function settleDebt(o, debtId, paidMore) {
  const d = debtId && o.debts.find((x) => x.id === debtId);
  if (!d || !paidMore) return;
  d.remaining = Math.min(Number(d.total), Math.max(0, Math.round((Number(d.remaining) - paidMore) * 100) / 100));
  d.status = d.remaining > 0 ? 'open' : 'paid';
}
function toChe(p, t) {
  if (!p || !t) return;
  sessionStorage.setItem(
    'akwe-draw-transfer',
    JSON.stringify({ user: store.account(), ref: p.id + '/' + t.id, amount: t.amount, date: t.date, note: p.name, currency: t.currency || cur() }),
  );
  location.assign('/che/?from=biz');
}

// ── Product with cost price ───────────────────────────────────────────────
function productModal(pid, id) {
  const p0 = proj(pid),
    pr = id && p0?.products.find((x) => x.id === id);
  const target = p0 || single() || projects().find(hasProducts);
  const service = pr ? pr.itemKind === 'service' : target?.itemKind === 'service';
  const chips = [L('Matières premières', 'Raw materials'), L('Emballage', 'Packaging'), L('Main-d’œuvre', 'Labour'), L('Transport', 'Transport'), L('Commission', 'Commission')];
  let kindNow = pr?.itemKind || (service ? 'service' : 'product');
  const body = `${projectField(target?.id, hasProducts)}
    ${field(L('Nom', 'Name'), `<input name="name" value="${h(pr?.name || '')}" maxlength="80" required placeholder="${L('Ex : savon au karité', 'e.g. shea soap')}">`)}
    <div class="form-row">${field('Type', `<div class="seg2 seg-full" role="group">${[['product', L('Produit', 'Product')], ['service', L('Service', 'Service')]].map(([k, l]) => `<button type="button" data-m="itemkind" data-v="${k}" class="${kindNow === k ? 'active' : ''}">${l}</button>`).join('')}</div>`)}
    ${field(L('Prix de vente', 'Selling price'), moneyInput('price', pr?.price ?? '', 'required data-live'))}</div>
    <div class="form-group-title">${L('Coût de revient', 'Cost price')}</div>
    <p class="form-help" style="margin:2px 0 10px">${L('Ce que vous dépensez pour produire ou livrer. Vous achetez par lot ? Indiquez combien d’unités il donne.', 'What you spend to make or deliver it. Buying in batches? Say how many units a batch makes.')}</p>
    ${field(L('Ces coûts sont pour', 'These costs are for'), `<input name="batch" type="number" inputmode="numeric" min="1" step="1" value="${h(pr?.batch || 1)}" data-live style="max-width:120px"> <span class="faint" style="display:inline;font-size:12.5px">${L('unité(s)', 'unit(s)')}</span>`)}
    ${rowsHTML('costs', pr?.costs || [], chips)}
    <div class="calc-box" id="calc-box"></div>
    <details class="more"><summary>${L('Plus d’options', 'More options')}</summary>
      <div class="form-row">${field(L('Stock de départ', 'Starting stock'), `<input name="startQty" type="number" inputmode="numeric" min="0" step="1" value="${h(pr?.startQty || 0)}">`)}${field(L('Référence', 'Reference'), `<input name="sku" value="${h(pr?.sku || '')}" maxlength="40">`)}</div>
      ${field('Notes', `<input name="notes" value="${h(pr?.notes || '')}" maxlength="200">`)}</details>`;
  modal({
    title: pr ? h(pr.name) : L('Nouveau produit ou service', 'New product or service'),
    body,
    wide: true,
    actions: (pr ? btn('<i class="fa-regular fa-trash-can"></i>', 'delete', 'btn-danger spacer', `aria-label="${L('Supprimer', 'Delete')}"`) + btn(L('Vendre', 'Sell'), 'sell') : '') + cancelBtn() + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
    on: {
      itemkind: (f, el) => {
        kindNow = el.dataset.v;
        $$('[data-m=itemkind]', f).forEach((b) => b.classList.toggle('active', b === el));
      },
      sell: () => txModal({ kind: 'income', pid, productId: id }),
      delete: () => {
        closeModal();
        deleteWithUndo(L('Produit supprimé', 'Product deleted'), (b) => {
          const o = b.projects.find((x) => x.id === pid);
          o.products = o.products.filter((x) => x.id !== id);
          for (const t of o.transactions.filter((t) => t.productId === id)) {
            t.label ||= pr.name;
            t.productId = null;
          }
        });
      },
      submit: (f) => {
        const name = val(f, 'name').trim();
        if (!name) throw Error(L('Donnez un nom.', 'Give it a name.'));
        const to = val(f, 'project') || pid;
        const values = {
          name,
          itemKind: kindNow,
          price: amountOf(f, 'price'),
          batch: Math.max(1, Math.trunc(amountOf(f, 'batch')) || 1),
          costs: readRows(f, 'costs').map(({ id, label, amount }) => ({ id, label, amount })),
          startQty: Math.max(0, Math.trunc(amountOf(f, 'startQty'))),
          sku: val(f, 'sku').trim(),
          notes: val(f, 'notes').trim(),
        };
        save((b) => {
          const o = b.projects.find((x) => x.id === to);
          if (pr) Object.assign(o.products.find((x) => x.id === id), values);
          else o.products.push({ id: uid(), category: '', ...values });
        }, pr ? L('Produit mis à jour', 'Product updated') : L('Produit ajouté', 'Product added'));
        closeModal();
      },
    },
  });
  liveCost();
}
function liveCost() {
  const f = modalForm(),
    box = $('#calc-box');
  if (!f || !box) return;
  const price = amountOf(f, 'price'),
    batch = Math.max(1, Math.trunc(amountOf(f, 'batch')) || 1),
    cost = sum(readRows(f, 'costs').map((r) => r.amount)) / batch,
    mg = price - cost;
  box.innerHTML = `<div><small>${L('Coût par unité', 'Cost per unit')}</small><b>${money(cost)}</b></div><div><small>${L('Gagné par vente', 'Earned per sale')}</small><b class="${tone(mg)}">${signed(mg)}${price > 0 ? ` <span class="faint" style="font:600 12px DM Sans">${pct(mg / price)}</span>` : ''}</b></div>
    ${cost > 0 && mg <= 0 ? `<p class="neg" style="grid-column:1/-1;font-size:12.5px">${L('À ce prix, vous perdez de l’argent à chaque vente.', 'At this price you lose money on every sale.')}</p>` : ''}`;
}

// ── Running costs ─────────────────────────────────────────────────────────
function recurringModal(pid, id) {
  const p0 = proj(pid),
    r = id && p0?.recurring.find((x) => x.id === id);
  let kind = r?.kind === 'income' ? 'income' : 'expense',
    cadence = r?.cadence || 'monthly';
  const target = p0 || single() || projects()[0];
  const draw = (keepVals = {}) => {
    const p = proj(keepVals.project || target.id);
    const cats = kind === 'income' ? B().settings.incomeTypes : p.expenseCategories.length ? p.expenseCategories : BIZ_CATEGORIES;
    const v = { label: r?.label || '', amount: r?.amount ?? '', type: r?.type || '', day: r?.day || 1, weekday: r?.weekday ?? 1, walletId: r?.walletId || '', ...keepVals };
    modal({
      title: r ? h(r.label) : kind === 'income' ? L('Revenu régulier', 'Regular income') : L('Nouvelle charge fixe', 'New running cost'),
      body: `${r ? '' : `<div class="seg2 seg-full mb">${[['expense', L('Charge', 'Cost')], ['income', L('Revenu régulier', 'Regular income')]].map(([k, l]) => `<button type="button" data-m="kind" data-v="${k}" class="${kind === k ? 'active' : ''}">${l}</button>`).join('')}</div>`}
        ${projectField(p.id)}
        ${field(L('Libellé', 'Label'), `<input name="label" value="${h(v.label)}" maxlength="80" required placeholder="${kind === 'income' ? L('Ex : contrat d’entretien', 'e.g. maintenance contract') : L('Ex : loyer de l’atelier', 'e.g. workshop rent')}">`)}
        <div class="form-row">${field(L('Montant', 'Amount'), moneyInput('amount', v.amount, 'required'))}
        ${field(L('Fréquence', 'Frequency'), `<select name="cadence" data-change="cadence">${opts([['monthly', L('Chaque mois', 'Monthly')], ['weekly', L('Chaque semaine', 'Weekly')]], cadence)}</select>`)}</div>
        <div class="form-row">${cadence === 'weekly' ? field(L('Jour', 'Day'), `<select name="weekday">${opts(Array.from({ length: 7 }, (_, i) => [i, new Intl.DateTimeFormat(fr ? 'fr-FR' : 'en-GB', { weekday: 'long' }).format(new Date(2024, 0, 7 + i))]), v.weekday)}</select>`) : field(L('Jour du mois', 'Day of the month'), `<input name="day" type="number" min="1" max="31" step="1" value="${h(v.day)}">`)}
        ${field(L('Catégorie', 'Category'), `<select name="type">${opts(cats.map((c) => [c, term(c)]), v.type || (kind === 'income' ? 'Service' : guessCategory(v.label)))}</select>`)}</div>
        ${field(L('Caisse habituelle', 'Usual wallet'), `<select name="wallet">${opts(p.wallets.map((w) => [w.id, w.name]), v.walletId)}</select>`)}`,
      actions: (r ? btn('<i class="fa-regular fa-trash-can"></i>', 'delete', 'btn-danger spacer', `aria-label="${L('Supprimer', 'Delete')}"`) : '') + cancelBtn() + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
      on: {
        kind: (f, el) => {
          kind = el.dataset.v;
          draw(grab(f));
        },
        cadence: (f) => {
          cadence = val(f, 'cadence');
          draw(grab(f));
        },
        refresh: (f) => draw(grab(f)),
        delete: () => {
          closeModal();
          deleteWithUndo(L('Supprimé', 'Deleted'), (b) => {
            const o = b.projects.find((x) => x.id === pid);
            o.recurring = o.recurring.filter((x) => x.id !== id);
          });
        },
        submit: (f) => {
          const label = val(f, 'label').trim(),
            amount = amountOf(f, 'amount');
          if (!label) throw Error(L('Donnez un libellé.', 'Add a label.'));
          if (!(amount > 0)) throw Error(L('Indiquez un montant.', 'Enter an amount.'));
          const to = val(f, 'project') || pid;
          const values = { kind, label, amount, cadence, day: Math.min(31, Math.max(1, Math.trunc(amountOf(f, 'day')) || 1)), weekday: Number(val(f, 'weekday')) || 0, type: val(f, 'type'), walletId: val(f, 'wallet') };
          save((b) => {
            const o = b.projects.find((x) => x.id === to);
            if (r) Object.assign(o.recurring.find((x) => x.id === id), values);
            else o.recurring.push({ id: uid(), ...values, since: today() });
          }, L('Enregistré', 'Saved'));
          closeModal();
        },
      },
    });
  };
  const grab = (f) => ({ project: val(f, 'project'), label: val(f, 'label'), amount: val(f, 'amount'), day: val(f, 'day') || 1, weekday: val(f, 'weekday') || 1, walletId: val(f, 'wallet'), type: '' });
  draw();
}
function guessCategory(label = '') {
  const s = label.toLowerCase();
  if (/loyer|rent/.test(s)) return 'Rent';
  if (/salaire|salar|paie|wage/.test(s)) return 'Salaries';
  if (/internet|électric|electric|eau|water|courant|wifi/.test(s)) return 'Utilities';
  if (/transport|carbur|fuel|zem|taxi/.test(s)) return 'Transport';
  if (/pub|ads|market/.test(s)) return 'Marketing/Ads';
  if (/logiciel|software|abonnement|subscription/.test(s)) return 'Software';
  if (/imp[oô]t|tax|frais|fee/.test(s)) return 'Taxes/Fees';
  return 'Other';
}
function payChargeModal(pid, id) {
  const p = proj(pid),
    r = p?.recurring.find((x) => x.id === id);
  if (!r) return;
  const s = chargeStatus(p, r),
    income = r.kind === 'income';
  modal({
    title: (income ? L('Encaisser · ', 'Receive · ') : L('Payer · ', 'Pay · ')) + h(r.label),
    lead: `${cadenceText(r)} · ${L('prévu le', 'due on')} ${fmtDate(s.due)}`,
    body: `<label class="big-amount"><input name="amount" type="number" inputmode="decimal" min="0" step="any" value="${h(r.amount)}" aria-label="${L('Montant', 'Amount')}"><span>${h(cur())}</span></label>
      <div class="form-row">${field(L('Caisse', 'Wallet'), `<select name="wallet">${opts(p.wallets.map((w) => [w.id, w.name]), r.walletId)}</select>`)}${field('Date', `<input name="date" type="date" value="${today()}">`)}</div>`,
    actions: cancelBtn() + btn(income ? L('Encaisser', 'Receive') : L('Payer', 'Pay'), 'submit', 'btn-primary'),
    on: {
      submit: (f) => {
        const amount = amountOf(f, 'amount');
        if (!(amount > 0)) throw Error(L('Indiquez un montant.', 'Enter an amount.'));
        save((b) => {
          b.projects.find((x) => x.id === pid).transactions.push({ id: uid(), kind: income ? 'income' : 'expense', recurringId: r.id, label: r.label, type: r.type || (income ? 'Service' : 'Other'), amount, date: val(f, 'date') || today(), walletId: val(f, 'wallet'), currency: cur(), months: 1 });
        }, income ? L('Encaissé', 'Received') : L('Payé', 'Paid'));
        closeModal();
      },
    },
  });
}

// ── Capital & money spent before the app ──────────────────────────────────
function capitalModal(pid, id) {
  const p0 = proj(pid),
    c = id && p0?.capital.find((x) => x.id === id);
  const target = p0 || single() || projects()[0];
  let source = c?.source || 'owner';
  const draw = (v = {}) => {
    const p = proj(v.project || target.id);
    const placed = v.walletId ?? c?.walletId ?? '';
    modal({
      title: c ? L('Modifier l’apport', 'Edit capital') : L('Apport de capital', 'Capital contribution'),
      lead: L('L’argent mis dans le projet. Ce n’est pas une vente : il n’entre pas dans le bénéfice.', 'Money put into the project. It isn’t a sale: it doesn’t count as profit.'),
      body: `${projectField(p.id)}
        <div class="field"><span>${L('D’où vient cet argent ?', 'Where does it come from?')}</span><div class="chips">${SOURCES().map(([k, l]) => `<button type="button" class="chip ${source === k ? 'active' : ''}" data-m="source" data-v="${k}">${l}</button>`).join('')}</div></div>
        ${field(L('Libellé', 'Label') + ` <em>(${L('facultatif', 'optional')})</em>`, `<input name="label" value="${h(v.label ?? c?.label ?? '')}" maxlength="80">`)}
        <div class="form-row">${field(L('Montant', 'Amount'), moneyInput('amount', v.amount ?? c?.amount ?? '', 'required'))}${field('Date', `<input name="date" type="date" value="${h(v.date || c?.date || today())}">`)}</div>
        ${field(L('Où est cet argent ?', 'Where is this money?'), `<select name="wallet">${opts([['', L('Déjà compté dans mes caisses ou déjà dépensé', 'Already in my balances or already spent')], ...p.wallets.map((w) => [w.id, L('Ajouté à : ', 'Added to: ') + w.name])], placed)}</select>`, L('Choisissez une caisse si cet argent vient d’arriver : son solde augmente.', 'Pick a wallet if this money just came in: its balance goes up.'))}
        ${!c && source === 'loan' ? `<label class="check"><input type="checkbox" name="loan" checked> ${L('Ajouter le remboursement à mes dettes', 'Add the repayment to my debts')}</label>` : ''}`,
      actions: (c ? btn('<i class="fa-regular fa-trash-can"></i>', 'delete', 'btn-danger spacer', `aria-label="${L('Supprimer', 'Delete')}"`) : '') + cancelBtn() + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
      on: {
        source: (f, el) => {
          source = el.dataset.v;
          draw(grab(f));
        },
        refresh: (f) => draw(grab(f)),
        delete: () => {
          closeModal();
          deleteWithUndo(L('Apport supprimé', 'Capital deleted'), (b) => {
            const o = b.projects.find((x) => x.id === pid);
            o.capital = o.capital.filter((x) => x.id !== id);
          });
        },
        submit: (f) => {
          const amount = amountOf(f, 'amount');
          if (!(amount > 0)) throw Error(L('Indiquez un montant.', 'Enter an amount.'));
          const to = val(f, 'project') || pid;
          const values = { label: val(f, 'label').trim() || SOURCES().find((s) => s[0] === source)[1], source, amount, date: val(f, 'date') || today(), walletId: val(f, 'wallet') || null };
          save((b) => {
            const o = b.projects.find((x) => x.id === to);
            if (c) Object.assign(o.capital.find((x) => x.id === id), values);
            else {
              o.capital.push({ id: uid(), ...values });
              if (source === 'loan' && f.elements.loan?.checked)
                o.debts.push({ id: uid(), name: values.label, direction: 'owe', total: amount, remaining: amount, status: 'open', due: '', notes: '' });
            }
          }, L('Enregistré', 'Saved'));
          closeModal();
        },
      },
    });
  };
  const grab = (f) => ({ project: val(f, 'project'), label: val(f, 'label'), amount: val(f, 'amount'), date: val(f, 'date'), walletId: val(f, 'wallet') });
  draw();
}
function investmentModal(pid, id) {
  const p0 = proj(pid),
    i = id && p0?.investments.find((x) => x.id === id);
  const target = p0 || single() || projects()[0];
  let cat = i?.category || 'equipment';
  modal({
    title: i ? h(i.label) : L('Déjà dépensé au départ', 'Already spent at the start'),
    lead: L('Ce que vous aviez payé avant d’utiliser Akwè Biz. C’est déjà payé : vos caisses ne changent pas.', 'What you paid before using Akwè Biz. It is already paid: your wallets don’t change.'),
    body: `${projectField(target.id)}
      <div class="field"><span>${L('Pour quoi ?', 'What for?')}</span><div class="chips">${INVEST_CATS().map(([k, l]) => `<button type="button" class="chip ${cat === k ? 'active' : ''}" data-m="cat" data-v="${k}">${l}</button>`).join('')}</div></div>
      ${field(L('Libellé', 'Label'), `<input name="label" value="${h(i?.label || '')}" maxlength="80" required placeholder="${L('Ex : machine à coudre', 'e.g. sewing machine')}">`)}
      <div class="form-row">${field(L('Montant', 'Amount'), moneyInput('amount', i?.amount ?? '', 'required'))}${field('Date', `<input name="date" type="date" value="${h(i?.date || target.created || today())}">`)}</div>`,
    actions: (i ? btn('<i class="fa-regular fa-trash-can"></i>', 'delete', 'btn-danger spacer', `aria-label="${L('Supprimer', 'Delete')}"`) : '') + cancelBtn() + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
    on: {
      cat: (f, el) => {
        cat = el.dataset.v;
        $$('[data-m=cat]', f).forEach((b) => b.classList.toggle('active', b === el));
        if (!f.elements.label.value) f.elements.label.placeholder = el.textContent;
      },
      delete: () => {
        closeModal();
        deleteWithUndo(L('Supprimé', 'Deleted'), (b) => {
          const o = b.projects.find((x) => x.id === pid);
          o.investments = o.investments.filter((x) => x.id !== id);
        });
      },
      submit: (f) => {
        const amount = amountOf(f, 'amount');
        const label = val(f, 'label').trim() || INVEST_CATS().find((c) => c[0] === cat)[1];
        if (!(amount > 0)) throw Error(L('Indiquez un montant.', 'Enter an amount.'));
        const to = val(f, 'project') || pid;
        save((b) => {
          const o = b.projects.find((x) => x.id === to);
          const values = { label, category: cat, amount, date: val(f, 'date') || today() };
          if (i) Object.assign(o.investments.find((x) => x.id === id), values);
          else o.investments.push({ id: uid(), ...values });
        }, L('Enregistré', 'Saved'));
        closeModal();
      },
    },
  });
}

// ── Wallets & debts ───────────────────────────────────────────────────────
function walletModal(pid, id) {
  const p0 = proj(pid),
    w = id && p0?.wallets.find((x) => x.id === id);
  const target = p0 || single() || projects()[0];
  let type = w?.type || 'cash';
  const bal = w ? tracked(p0, w) : 0;
  const used = w && (p0.transactions.some((t) => t.walletId === id) || p0.capital.some((c) => c.walletId === id));
  modal({
    title: w ? h(w.name) : L('Nouvelle caisse', 'New wallet'),
    lead: w ? `${L('Solde suivi', 'Tracked balance')} : <b>${money(bal)}</b>` : '',
    body: `${w ? '' : projectField(target.id)}
      ${field(L('Nom', 'Name'), `<input name="name" value="${h(w?.name || '')}" maxlength="40" required placeholder="${L('Ex : MoMo boutique', 'e.g. Shop MoMo')}">`)}
      ${field('Type', `<div class="seg2 seg-full">${[['cash', L('Espèces', 'Cash')], ['momo', 'Mobile Money'], ['bank', L('Banque', 'Bank')]].map(([k, l]) => `<button type="button" data-m="type" data-v="${k}" class="${type === k ? 'active' : ''}">${l}</button>`).join('')}</div>`)}
      ${field(L('Solde de départ', 'Starting balance'), `<input name="opening" type="number" inputmode="decimal" step="any" value="${h(w?.opening ?? 0)}">`, L('Ce qu’il y avait dedans quand vous avez commencé à suivre.', 'What was in it when you started tracking.'))}
      ${
        w
          ? `<div class="form-group-title">${L('Vérifier le solde', 'Check the balance')}</div><p class="form-help" style="margin:2px 0 10px">${L('Comptez ce qu’il y a vraiment. S’il y a un écart, Akwè Biz corrige le solde.', 'Count what is really there. If it differs, Akwè Biz corrects the balance.')}</p>
        ${field(L('Montant compté aujourd’hui', 'Amount counted today'), `<input name="count" type="number" inputmode="decimal" step="any" placeholder="${h(num(bal))}">`)}`
          : ''
      }`,
    actions: (w && !used && p0.wallets.length > 1 ? btn('<i class="fa-regular fa-trash-can"></i>', 'delete', 'btn-danger spacer', `aria-label="${L('Supprimer', 'Delete')}"`) : '') + cancelBtn() + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
    on: {
      type: (f, el) => {
        type = el.dataset.v;
        $$('[data-m=type]', f).forEach((b) => b.classList.toggle('active', b === el));
      },
      delete: () => {
        closeModal();
        deleteWithUndo(L('Caisse supprimée', 'Wallet deleted'), (b) => {
          const o = b.projects.find((x) => x.id === pid);
          o.wallets = o.wallets.filter((x) => x.id !== id);
        });
      },
      submit: (f) => {
        const name = val(f, 'name').trim();
        if (!name) throw Error(L('Donnez un nom.', 'Give it a name.'));
        const to = w ? pid : val(f, 'project') || target.id;
        const count = val(f, 'count');
        save((b) => {
          const o = b.projects.find((x) => x.id === to);
          if (w) {
            const x = o.wallets.find((x) => x.id === id);
            Object.assign(x, { name, type, opening: amountOf(f, 'opening') });
            if (count !== '') {
              const delta = Number(count) - tracked(o, x);
              Object.assign(x, { manual: Number(count), manualUpdated: today() });
              if (Math.abs(delta) >= 0.005)
                o.transactions.push({ id: uid(), kind: 'adjustment', walletId: id, date: today(), amount: -delta, label: L('Correction après comptage', 'Correction after count'), currency: cur() });
            }
          } else o.wallets.push({ id: uid(), name, type, opening: amountOf(f, 'opening'), manual: null, manualUpdated: null });
        }, L('Enregistré', 'Saved'));
        closeModal();
      },
    },
  });
}
function debtModal(pid, id, dir) {
  const p0 = proj(pid),
    d = id && p0?.debts.find((x) => x.id === id);
  const target = p0 || single() || projects()[0];
  let direction = d?.direction || dir || 'owed';
  modal({
    title: d ? h(d.name) : L('Nouvelle dette', 'New debt'),
    body: `${d ? '' : projectField(target.id)}
      ${field(L('Sens', 'Direction'), `<div class="seg2 seg-full">${[['owed', L('On me doit', 'Owed to me')], ['owe', L('Je dois', 'I owe')]].map(([k, l]) => `<button type="button" data-m="dir" data-v="${k}" class="${direction === k ? 'active' : ''}">${l}</button>`).join('')}</div>`)}
      ${field(L('Qui ?', 'Who?'), `<input name="name" value="${h(d?.name || '')}" maxlength="80" required placeholder="${L('Client, fournisseur, banque…', 'Customer, supplier, bank…')}">`)}
      <div class="form-row">${field(L('Montant total', 'Total amount'), moneyInput('total', d?.total ?? '', 'required'))}${field(L('Échéance', 'Due date') + ` <em>(${L('facultatif', 'optional')})</em>`, `<input name="due" type="date" value="${h(d?.due || '')}">`)}</div>
      ${d ? field(L('Reste à régler', 'Still to settle'), moneyInput('remaining', d.status === 'paid' ? 0 : d.remaining)) : ''}
      ${field('Notes', `<input name="notes" value="${h(d?.notes || '')}" maxlength="200">`)}`,
    actions: (d ? btn('<i class="fa-regular fa-trash-can"></i>', 'delete', 'btn-danger spacer', `aria-label="${L('Supprimer', 'Delete')}"`) : '') + cancelBtn() + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
    on: {
      dir: (f, el) => {
        direction = el.dataset.v;
        $$('[data-m=dir]', f).forEach((b) => b.classList.toggle('active', b === el));
      },
      delete: () => {
        closeModal();
        deleteWithUndo(L('Dette supprimée', 'Debt deleted'), (b) => {
          const o = b.projects.find((x) => x.id === pid);
          o.debts = o.debts.filter((x) => x.id !== id);
        });
      },
      submit: (f) => {
        const name = val(f, 'name').trim(),
          total = amountOf(f, 'total');
        if (!name) throw Error(L('Indiquez qui.', 'Say who.'));
        if (!(total > 0)) throw Error(L('Indiquez un montant.', 'Enter an amount.'));
        const to = d ? pid : val(f, 'project') || target.id;
        save((b) => {
          const o = b.projects.find((x) => x.id === to);
          if (d) {
            const remaining = Math.min(total, Math.max(0, amountOf(f, 'remaining')));
            Object.assign(o.debts.find((x) => x.id === id), { name, direction, total, remaining, due: val(f, 'due'), notes: val(f, 'notes'), status: remaining > 0 ? 'open' : 'paid' });
          } else o.debts.push({ id: uid(), name, direction, total, remaining: total, status: 'open', due: val(f, 'due'), notes: val(f, 'notes') });
        }, L('Enregistré', 'Saved'));
        closeModal();
      },
    },
  });
}
function payDebtModal(pid, id) {
  const p = proj(pid),
    d = p?.debts.find((x) => x.id === id);
  if (!d) return;
  const out = d.direction === 'owe';
  modal({
    title: (out ? L('Payer · ', 'Pay · ') : L('Encaisser · ', 'Receive · ')) + h(d.name),
    lead: `${L('Reste', 'Remaining')} : <b>${money(d.remaining)}</b>`,
    body: `<label class="big-amount"><input name="amount" type="number" inputmode="decimal" min="0" step="any" value="${h(d.remaining)}" aria-label="${L('Montant', 'Amount')}"><span>${h(cur())}</span></label>
      <div class="form-row">${field(L('Caisse', 'Wallet'), `<select name="wallet">${opts(p.wallets.map((w) => [w.id, w.name]))}</select>`)}${field('Date', `<input name="date" type="date" value="${today()}">`)}</div>`,
    actions: cancelBtn() + btn(out ? L('Payer', 'Pay') : L('Encaisser', 'Receive'), 'submit', 'btn-primary'),
    on: {
      submit: (f) => {
        const amount = amountOf(f, 'amount');
        if (!(amount > 0)) throw Error(L('Indiquez un montant.', 'Enter an amount.'));
        if (amount > Number(d.remaining) + 0.001) throw Error(L('Le montant dépasse ce qui reste.', 'That is more than what is left.'));
        save((b) => {
          const o = b.projects.find((x) => x.id === pid),
            debt = o.debts.find((x) => x.id === id);
          debt.remaining = Math.round((debt.remaining - amount) * 100) / 100;
          debt.status = debt.remaining > 0 ? 'open' : 'paid';
          o.transactions.push({ id: uid(), debtId: id, kind: out ? 'expense' : 'income', type: out ? 'Debt Payment' : 'Debt Collection', date: val(f, 'date') || today(), label: d.name, amount, walletId: val(f, 'wallet'), currency: cur() });
        }, L('Enregistré', 'Saved'));
        closeModal();
      },
    },
  });
}

// ── New project wizard (also used to launch a simulation) ─────────────────
function projectWizard(pre = {}) {
  const d = {
    step: 0,
    name: pre.name || '',
    kind: pre.kind || 'both',
    capital: pre.capital || [],
    spent: pre.spent || [],
    wallets: { cash: '', momo: '', bank: '' },
    fixed: pre.fixed || [],
    products: pre.products || [],
    simId: pre.simId || null,
  };
  const STEPS = 5;
  const capChips = SOURCES().slice(0, 4).map(([k, l]) => [k, l]);
  const draw = () => {
    const dots = `<div class="steps">${Array.from({ length: STEPS }, (_, i) => `<i class="${i <= d.step ? 'on' : ''}"></i>`).join('')}</div>`;
    const capTotal = sum(d.capital.map((r) => r.amount)),
      spentTotal = sum(d.spent.map((r) => r.amount));
    const screens = [
      [
        d.simId ? L('Lancer le projet', 'Launch the project') : L('Nouveau projet', 'New project'),
        L('Un projet = une activité, avec ses propres chiffres.', 'One project = one business, with its own numbers.'),
        field(L('Nom du projet', 'Project name'), `<input name="name" value="${h(d.name)}" maxlength="80" required placeholder="${L('Ex : Savonnerie Ola', 'e.g. Ola’s soap shop')}">`) +
          `<div class="field"><span>${L('Vous vendez', 'You sell')}</span><div class="choice-grid">${[['products', 'fa-box', L('Des produits', 'Products')], ['services', 'fa-briefcase', L('Des services', 'Services')], ['both', 'fa-layer-group', L('Les deux', 'Both')]].map(([k, i, l]) => `<button type="button" class="choice ${d.kind === k ? 'active' : ''}" data-m="kindpick" data-v="${k}"><i class="fa-solid ${i}"></i>${l}</button>`).join('')}</div></div>`,
      ],
      [L('Votre capital de départ', 'Your starting capital'), L('L’argent mis dans le projet au départ. Un prêt sera aussi noté dans vos dettes.', 'Money put into the project at the start. A loan is also added to your debts.'), rowsHTML('capital', d.capital, capChips)],
      [L('Ce que vous avez déjà dépensé', 'What you have already spent'), L('Avant d’utiliser Akwè Biz : matériel, stock, aménagement, formalités… C’est ce que vos ventes devront rembourser.', 'Before using Akwè Biz: equipment, stock, fit-out, paperwork… This is what your sales will need to pay back.'), rowsHTML('spent', d.spent, INVEST_CATS().slice(0, 5).map(([k, l]) => [k, l]))],
      [
        L('Combien avez-vous aujourd’hui ?', 'How much do you have today?'),
        L('Le solde de chaque caisse en ce moment. Laissez vide si c’est zéro.', 'The balance of each wallet right now. Leave empty if zero.'),
        `<div class="form-row">${field(L('Espèces', 'Cash'), moneyInput('w_cash', d.wallets.cash))}${field('Mobile Money', moneyInput('w_momo', d.wallets.momo))}</div>${field(L('Banque', 'Bank'), moneyInput('w_bank', d.wallets.bank))}` +
          (capTotal ? `<div class="note"><i class="fa-solid fa-calculator"></i><div>${L('D’après vos chiffres, il devrait rester', 'From your numbers, there should be')} <b>${money(Math.max(0, capTotal - spentTotal))}</b>.</div><button type="button" class="btn btn-ghost btn-sm" data-m="suggest">${L('Mettre en espèces', 'Put in cash')}</button></div>` : ''),
      ],
      [L('Vos charges de chaque mois', 'Your monthly running costs'), L('Ce qu’il faut payer chaque mois, que vous vendiez ou non.', 'What you pay each month, whether you sell or not.'), rowsHTML('fixed', d.fixed, [L('Loyer', 'Rent'), L('Salaires', 'Salaries'), L('Internet', 'Internet'), L('Électricité', 'Electricity'), L('Transport', 'Transport')])],
    ][d.step];
    modal({
      title: screens[0],
      lead: screens[1],
      body: dots + screens[2],
      wide: d.step > 0,
      actions:
        (d.step ? btn(L('Retour', 'Back'), 'back', 'btn-text spacer') : '') +
        (d.step && d.step < STEPS - 1 ? btn(L('Passer', 'Skip'), 'skip') : '') +
        btn(d.step === STEPS - 1 ? L('Créer le projet', 'Create the project') : L('Continuer', 'Continue'), 'submit', 'btn-primary'),
      on: {
        kindpick: (f, el) => {
          d.kind = el.dataset.v;
          $$('[data-m=kindpick]', f).forEach((b) => b.classList.toggle('active', b === el));
        },
        suggest: (f) => {
          f.elements.w_cash.value = Math.max(0, capTotal - spentTotal);
        },
        back: (f) => {
          grab(f);
          d.step--;
          draw();
        },
        skip: () => {
          d.step++;
          draw();
        },
        submit: (f) => {
          grab(f);
          if (d.step === 0 && !d.name.trim()) throw Error(L('Donnez un nom à votre projet.', 'Give your project a name.'));
          if (d.step < STEPS - 1) {
            d.step++;
            return draw();
          }
          finish();
        },
      },
    });
  };
  const grab = (f) => {
    const e = f.elements;
    if (e.name) d.name = e.name.value.trim();
    for (const k of ['capital', 'spent', 'fixed']) if ($(`[data-rows="${k}"]`, f)) d[k] = readRows(f, k);
    if (e.w_cash) d.wallets = { cash: e.w_cash.value, momo: e.w_momo.value, bank: e.w_bank.value };
  };
  const finish = () => {
    const p = newProject(d.name, fr, '', 'duo');
    p.itemKind = d.kind === 'services' ? 'service' : 'product';
    const created = today();
    p.wallets.forEach((w) => (w.opening = Number(d.wallets[w.type]) || 0));
    p.capital = d.capital.map((r) => ({ id: uid(), label: r.label || SOURCES().find((s) => s[0] === (r.x || 'owner'))[1], source: r.x || guessSource(r.label), amount: r.amount, date: created, walletId: null }));
    for (const c of p.capital.filter((c) => c.source === 'loan'))
      p.debts.push({ id: uid(), name: c.label, direction: 'owe', total: c.amount, remaining: c.amount, status: 'open', due: '', notes: '' });
    p.investments = d.spent.map((r) => ({ id: uid(), label: r.label || INVEST_CATS().find((c) => c[0] === r.x)?.[1] || L('Investissement', 'Investment'), category: r.x || 'other', amount: r.amount, date: created }));
    p.recurring = d.fixed.map((r) => ({ id: uid(), kind: 'expense', label: r.label || L('Charge', 'Cost'), amount: r.amount, cadence: 'monthly', day: 1, weekday: 1, type: guessCategory(r.label), walletId: p.wallets[0].id, since: created }));
    p.products = d.products.map((x) => ({
      id: uid(),
      name: x.name,
      itemKind: p.itemKind,
      price: x.price,
      batch: 1,
      costs: x.cost ? [{ id: uid(), label: L('Coût par unité', 'Cost per unit'), amount: x.cost }] : [],
      startQty: 0,
      sku: '',
      notes: '',
    }));
    const ok = save((b) => {
      b.projects.push(p);
      const s = d.simId && b.simulations.find((x) => x.id === d.simId);
      if (s) s.launched = p.id;
    });
    if (!ok) return;
    closeModal();
    setScope(p.id);
    go('home');
    toast(L('Projet créé', 'Project created'));
  };
  draw();
}
function guessSource(label = '') {
  const s = label.toLowerCase();
  if (/pr[eê]t|loan|banque|bank|microfin/.test(s)) return 'loan';
  if (/associ|partner/.test(s)) return 'partner';
  if (/subvention|grant|aide|don/.test(s)) return 'grant';
  return 'owner';
}
function setScope(id) {
  scope = id || '';
  try {
    localStorage.setItem(scopeKey(), scope);
  } catch {
    /* ignore */
  }
}

// ── Projects sheet ────────────────────────────────────────────────────────
function switchSheet() {
  const rows = projects()
    .map((p) => `<button type="button" class="acct-row ${scope === p.id ? 'on' : ''}" data-m="pick" data-v="${p.id}"><i class="fa-solid ${scope === p.id ? 'fa-circle-check' : 'fa-circle'}" style="${scope === p.id ? '' : 'font-size:7px'}"></i><span>${h(p.name)}</span></button>`)
    .join('');
  modal({
    title: L('Vos projets', 'Your projects'),
    body: `<div class="acct-list">${projects().length > 1 ? `<button type="button" class="acct-row ${!scope ? 'on' : ''}" data-m="pick" data-v=""><i class="fa-solid fa-layer-group"></i><span>${L('Tous les projets', 'All projects')}</span></button>` : ''}${rows}</div>
      <div class="acct-list">${single() ? `<button type="button" class="acct-row" data-m="edit"><i class="fa-solid fa-pen"></i><span>${L('Modifier', 'Edit')} « ${h(single().name)} »</span><i class="fa-solid fa-chevron-right"></i></button>` : ''}
      <button type="button" class="acct-row" data-m="new"><i class="fa-solid fa-plus"></i><span>${L('Nouveau projet', 'New project')}</span><i class="fa-solid fa-chevron-right"></i></button></div>`,
    on: {
      pick: (f, el) => {
        setScope(el.dataset.v);
        closeModal();
        render();
      },
      edit: () => editProjectModal(single()),
      new: () => projectWizard(),
    },
  });
}
function editProjectModal(p) {
  let kind = p.itemKind || 'product';
  modal({
    title: L('Modifier le projet', 'Edit project'),
    body: `${field(L('Nom', 'Name'), `<input name="name" value="${h(p.name)}" maxlength="80" required>`)}
      ${field(L('Par défaut, vous vendez', 'By default you sell'), `<div class="seg2 seg-full">${[['product', L('Des produits', 'Products')], ['service', L('Des services', 'Services')]].map(([k, l]) => `<button type="button" data-m="kind" data-v="${k}" class="${kind === k ? 'active' : ''}">${l}</button>`).join('')}</div>`)}
      ${field(L('Activité commencée le', 'Started on'), `<input name="created" type="date" value="${h(p.created || '')}">`)}`,
    actions: btn('<i class="fa-regular fa-trash-can"></i> ' + L('Supprimer', 'Delete'), 'delete', 'btn-danger spacer') + cancelBtn() + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
    on: {
      kind: (f, el) => {
        kind = el.dataset.v;
        $$('[data-m=kind]', f).forEach((b) => b.classList.toggle('active', b === el));
      },
      delete: () =>
        confirmModal(
          L('Supprimer ce projet ?', 'Delete this project?'),
          L(`« ${h(p.name)} » et tous ses chiffres seront supprimés. Vous pourrez annuler pendant quelques secondes, puis via les sauvegardes cloud.`, `“${h(p.name)}” and all its numbers will be deleted. You can undo for a few seconds, then through cloud backups.`),
          L('Supprimer', 'Delete'),
          () => {
            setScope('');
            deleteWithUndo(L('Projet supprimé', 'Project deleted'), (b) => (b.projects = b.projects.filter((x) => x.id !== p.id)));
          },
        ),
      submit: (f) => {
        const name = val(f, 'name').trim();
        if (!name) throw Error(L('Donnez un nom.', 'Give it a name.'));
        save((b) => Object.assign(b.projects.find((x) => x.id === p.id), { name, itemKind: kind, created: val(f, 'created') || p.created }), L('Enregistré', 'Saved'));
        closeModal();
      },
    },
  });
}

// ── Simulation actions ────────────────────────────────────────────────────
function newSimModal() {
  let icon = SIM_ICONS[0],
    from = 'blank';
  modal({
    title: L('Nouvelle simulation', 'New simulation'),
    body: `${field(L('Nom', 'Name'), `<input name="name" maxlength="60" placeholder="${L('Ex : Restaurant à Calavi', 'e.g. Restaurant in Calavi')}">`)}
      <div class="field"><span>${L('Icône', 'Icon')}</span><div class="icon-row">${SIM_ICONS.map((i, n) => `<button type="button" data-m="icon" data-v="${i}" class="${n ? '' : 'active'}" aria-label="${simFa(i)}">${simIco(i)}</button>`).join('')}</div></div>
      ${projects().length ? field(L('Partir de', 'Start from'), `<div class="seg2 seg-full">${[['blank', L('Une page blanche', 'A blank page')], ['project', L('Mon projet actuel', 'My current project')]].map(([k, l]) => `<button type="button" data-m="from" data-v="${k}" class="${from === k ? 'active' : ''}">${l}</button>`).join('')}</div>`, L('« Mon projet actuel » reprend vos produits, coûts, charges et capital : idéal pour tester une hausse de prix ou un nouveau local.', '“My current project” copies your products, costs, running costs and capital: handy to test a price rise or a new shop.')) : ''}`,
    actions: cancelBtn() + btn(L('Créer', 'Create'), 'submit', 'btn-primary'),
    on: {
      icon: (f, el) => {
        icon = el.dataset.v;
        $$('[data-m=icon]', f).forEach((b) => b.classList.toggle('active', b === el));
      },
      from: (f, el) => {
        from = el.dataset.v;
        $$('[data-m=from]', f).forEach((b) => b.classList.toggle('active', b === el));
      },
      submit: (f) => {
        const name = val(f, 'name').trim() || L('Simulation sans nom', 'Untitled simulation');
        const s = from === 'project' ? simFromProjects(scoped(), name, icon) : newSimulation(name, icon);
        if (!save((b) => b.simulations.push(s))) return;
        closeModal();
        go('sims/' + s.id);
      },
    },
  });
}
function renameSim(s) {
  let icon = s.icon || SIM_ICONS[0];
  modal({
    title: L('Renommer', 'Rename'),
    body: `${field(L('Nom', 'Name'), `<input name="name" value="${h(s.name)}" maxlength="60" required>`)}<div class="icon-row">${SIM_ICONS.map((i) => `<button type="button" data-m="icon" data-v="${i}" class="${i === icon ? 'active' : ''}" aria-label="${simFa(i)}">${simIco(i)}</button>`).join('')}</div>`,
    actions: cancelBtn() + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
    on: {
      icon: (f, el) => {
        icon = el.dataset.v;
        $$('[data-m=icon]', f).forEach((b) => b.classList.toggle('active', b === el));
      },
      submit: (f) => {
        const name = val(f, 'name').trim();
        if (!name) throw Error(L('Donnez un nom.', 'Give it a name.'));
        save((b) => Object.assign(b.simulations.find((x) => x.id === s.id), { name, icon, updated: new Date().toISOString() }));
        closeModal();
      },
    },
  });
}
function launchSim(s) {
  const r = simulate(s);
  projectWizard({
    name: s.name,
    simId: s.id,
    kind: 'both',
    capital: s.capital.filter((x) => x.amount || x.label).map((x) => ({ ...x, id: uid(), x: guessSource(x.label) })),
    spent: s.startup.filter((x) => x.amount || x.label).map((x) => ({ ...x, id: uid() })),
    fixed: s.fixed.filter((x) => x.amount || x.label).map((x) => ({ ...x, id: uid() })),
    products: s.products.filter((x) => x.name),
  });
  void r;
}

// ── Account, profile, settings ────────────────────────────────────────────
function profileScore() {
  const m = meta();
  const parts = [m.nickname, m.full_name, m.phone, m.country, m.city];
  return parts.filter(Boolean).length / parts.length;
}
function accountSheet() {
  const u = user(),
    score = profileScore(),
    st = store.status;
  modal({
    body: `<div class="acct-head">${avatar(46)}<div style="min-width:0"><b>${h(displayName())}</b><small>${h(u?.email || '')}</small></div></div>
      <div class="acct-status"><span class="sync-dot ${st}"></span><span data-sync-label>${SYNC()[st]}</span>${st === 'conflict' ? btn(L('Choisir', 'Choose'), 'conflict', 'btn-primary btn-sm') : st === 'locked' ? btn(L('Déverrouiller', 'Unlock'), 'unlock', 'btn-primary btn-sm') : st === 'paused' ? btn(L('Reprendre', 'Resume'), 'resume', 'btn-ghost btn-sm') : btn('<i class="fa-solid fa-rotate"></i> ' + L('Synchroniser', 'Sync now'), 'sync', 'btn-ghost btn-sm')}</div>
      ${score < 1 ? `<div class="profile-meter"><div>${L('Profil complété à', 'Profile')} <b>${Math.round(score * 100)} %</b>${fr ? '' : ' complete'}<div class="bar"><i style="width:${score * 100}%"></i></div></div>${btn(L('Compléter', 'Complete'), 'profile', 'btn-primary btn-sm')}</div>` : ''}
      <div class="acct-list">
        <button type="button" class="acct-row" data-m="profile"><i class="fa-solid fa-user"></i><span>${L('Mon profil', 'My profile')}</span><i class="fa-solid fa-chevron-right"></i></button>
        <button type="button" class="acct-row" data-m="settings"><i class="fa-solid fa-gear"></i><span>${L('Réglages', 'Settings')}</span><i class="fa-solid fa-chevron-right"></i></button>
        <button type="button" class="acct-row" data-m="backups"><i class="fa-solid fa-clock-rotate-left"></i><span>${L('Sauvegardes', 'Backups')}</span><i class="fa-solid fa-chevron-right"></i></button>
        <a class="acct-row" href="/che/"><i class="fa-solid fa-wallet"></i><span>Akwè Ché</span><i class="fa-solid fa-arrow-up-right-from-square"></i></a>
        <button type="button" class="acct-row danger" data-m="signout"><i class="fa-solid fa-arrow-right-from-bracket"></i><span>${L('Se déconnecter', 'Sign out')}</span></button>
      </div>`,
    on: {
      profile: () => profileModal(),
      settings: () => settingsModal(),
      backups: () => backupsModal(),
      conflict: () => conflictModal(),
      unlock: () => unlockModal(),
      resume: async () => {
        await store.setSyncPaused(false);
        toast(L('Synchro reprise', 'Sync resumed'));
        accountSheet();
      },
      sync: async () => {
        await store.sync();
        if (store.status === 'synced') toast(L('Tout est synchronisé', 'Everything is synced'));
        accountSheet();
      },
      signout: () => {
        const doIt = async () => {
          closeModal();
          await store.signOut();
          showAuth('signin');
        };
        if (store.pending() && store.status !== 'synced')
          confirmModal(
            L('Se déconnecter ?', 'Sign out?'),
            L('Certains changements ne sont pas encore dans le cloud. Si vous vous déconnectez maintenant, ils seront perdus.', 'Some changes haven’t reached the cloud yet. If you sign out now, they will be lost.'),
            L('Se déconnecter quand même', 'Sign out anyway'),
            doIt,
          );
        else doIt();
      },
    },
  });
}
const COUNTRIES = () => [
  ['BJ', 'Bénin'],
  ['CI', 'Côte d’Ivoire'],
  ['TG', 'Togo'],
  ['SN', 'Sénégal'],
  ['BF', 'Burkina Faso'],
  ['ML', 'Mali'],
  ['NE', 'Niger'],
  ['NG', 'Nigeria'],
  ['GH', 'Ghana'],
  ['CM', 'Cameroun'],
  ['GA', 'Gabon'],
  ['CD', 'RD Congo'],
  ['FR', 'France'],
  ['BE', 'Belgique'],
  ['CA', 'Canada'],
  ['US', L('États-Unis', 'United States')],
  ['OT', L('Autre pays', 'Other country')],
];
function profileModal(welcomeMode = false) {
  const m = meta();
  let color = AVATAR_COLORS.includes(m.avatar_color) ? m.avatar_color : AVATAR_COLORS[0];
  const suggestion = m.nickname || m.full_name?.split(' ')[0] || (user()?.email || '').split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const preview = () => `<span class="avatar" id="pf-avatar" style="width:56px;height:56px;font-size:24px;background:${color}">${h((val(modalForm() || { elements: {} }, 'nickname') || suggestion || '?').trim()[0] || '?')}</span>`;
  modal({
    title: welcomeMode ? L('Bienvenue sur Akwè Biz', 'Welcome to Akwè Biz') : L('Mon profil', 'My profile'),
    lead: welcomeMode
      ? L('Comment doit-on vous appeler ? Le reste est facultatif et peut attendre.', 'What should we call you? The rest is optional and can wait.')
      : L('Votre profil est le même dans Akwè Ché et Akwè Biz.', 'Your profile is the same in Akwè Ché and Akwè Biz.'),
    body: `<div style="display:flex;align-items:center;gap:16px;margin-bottom:18px"><span id="pf-av-wrap"></span><div><div class="field" style="margin:0"><span>${L('Couleur', 'Colour')}</span><div class="swatches">${AVATAR_COLORS.map((c) => `<button type="button" data-m="color" data-v="${c}" class="${c === color ? 'active' : ''}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div></div></div></div>
      ${field(L('Pseudo', 'Nickname'), `<input name="nickname" value="${h(m.nickname || suggestion)}" maxlength="30" required autocomplete="nickname">`, L('Affiché dans l’application, à la place de votre e-mail.', 'Shown in the app instead of your email.'))}
      ${field(L('Nom complet', 'Full name') + ` <em>(${L('facultatif', 'optional')})</em>`, `<input name="full_name" value="${h(m.full_name || '')}" maxlength="80" autocomplete="name">`)}
      <div class="form-row">${field('WhatsApp' + ` <em>(${L('facultatif', 'optional')})</em>`, `<input name="phone" type="tel" inputmode="tel" value="${h(m.phone || '')}" maxlength="24" autocomplete="tel" placeholder="+229 01 00 00 00 00">`)}
      ${field(L('Pays', 'Country'), `<select name="country">${opts([['', '—'], ...COUNTRIES()], m.country || '')}</select>`)}</div>
      ${field(L('Ville', 'City') + ` <em>(${L('facultatif', 'optional')})</em>`, `<input name="city" value="${h(m.city || '')}" maxlength="60" autocomplete="address-level2">`)}`,
    actions: (welcomeMode ? btn(L('Plus tard', 'Later'), 'close', 'btn-text spacer') : cancelBtn()) + btn(welcomeMode ? L('Continuer', 'Continue') : L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
    on: {
      color: (f, el) => {
        color = el.dataset.v;
        $$('[data-m=color]', f).forEach((b) => b.classList.toggle('active', b === el));
        $('#pf-av-wrap').innerHTML = preview();
      },
      close: () => {
        sessionStorage.setItem('akwe-biz.profile-later', '1');
        closeModal();
      },
      submit: async (f) => {
        const nickname = val(f, 'nickname').trim();
        if (!nickname) throw Error(L('Choisissez un pseudo.', 'Pick a nickname.'));
        const b = $('[type=submit]', f);
        b.disabled = true;
        try {
          await store.saveProfile({ nickname, full_name: val(f, 'full_name').trim(), phone: val(f, 'phone').trim(), country: val(f, 'country'), city: val(f, 'city').trim(), avatar_color: color });
        } finally {
          b.disabled = false;
        }
        closeModal();
        toast(welcomeMode ? L(`Bienvenue, ${nickname} !`, `Welcome, ${nickname}!`) : L('Profil enregistré', 'Profile saved'));
        render();
      },
    },
  });
  $('#pf-av-wrap').innerHTML = preview();
  modalForm().elements.nickname.addEventListener('input', () => ($('#pf-av-wrap').innerHTML = preview()));
}
const CURRENCIES = ['FCFA', 'F', 'XOF', 'XAF', 'GHS', 'NGN', 'EUR', 'USD'];
function settingsModal() {
  const c = cur();
  modal({
    title: L('Réglages', 'Settings'),
    body: `${field(L('Langue', 'Language'), `<div class="seg2 seg-full">${[['fr', 'Français'], ['en', 'English']].map(([k, l]) => `<button type="button" data-m="lang" data-v="${k}" class="${(fr ? 'fr' : 'en') === k ? 'active' : ''}">${l}</button>`).join('')}</div>`)}
      ${window.AkweTheme ? window.AkweTheme.control(fr ? 'fr' : 'en') : ''}
      ${field(L('Devise affichée', 'Currency shown'), `<select name="currency">${opts([...new Set([c, ...CURRENCIES])].map((x) => [x, x]), c)}</select>`, L('Change seulement l’affichage : rien n’est converti.', 'Only changes how amounts are shown: nothing is converted.'))}
      <div class="form-group-title">${L('Confidentialité', 'Privacy')}</div>
      <div class="acct-list" style="margin:6px 0 16px">
        <button type="button" class="acct-row" data-m="privacy"><i class="fa-solid fa-lock"></i><span>${L('Chiffrement de bout en bout', 'End-to-end encryption')}</span><small class="faint">${store.encryption().on ? L('Activé', 'On') : L('Désactivé', 'Off')}</small><i class="fa-solid fa-chevron-right"></i></button>
        <button type="button" class="acct-row" data-m="pause"><i class="fa-solid fa-cloud"></i><span>${L('Synchronisation', 'Sync')}</span><small class="faint">${store.syncPaused() ? L('En pause', 'Paused') : L('Activée', 'On')}</small><i class="fa-solid fa-chevron-right"></i></button>
      </div>
      <div class="form-group-title">${L('Compte et données', 'Account and data')}</div>
      <div class="acct-list" style="margin-top:6px">
        <button type="button" class="acct-row" data-m="profile"><i class="fa-solid fa-user"></i><span>${L('Mon profil', 'My profile')}</span><i class="fa-solid fa-chevron-right"></i></button>
        <button type="button" class="acct-row" data-m="export"><i class="fa-solid fa-download"></i><span>${L('Télécharger une copie (JSON)', 'Download a copy (JSON)')}</span><i class="fa-solid fa-chevron-right"></i></button>
        <label class="acct-row"><i class="fa-solid fa-upload"></i><span>${L('Importer une copie', 'Import a copy')}</span><i class="fa-solid fa-chevron-right"></i><input type="file" accept=".json,application/json" hidden id="import-file"></label>
        <button type="button" class="acct-row" data-m="backups"><i class="fa-solid fa-clock-rotate-left"></i><span>${L('Sauvegardes cloud', 'Cloud backups')}</span><i class="fa-solid fa-chevron-right"></i></button>
      </div>`,
    actions: cancelBtn() + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
    on: {
      lang: (f, el) => {
        setLang(el.dataset.v);
        settingsModal();
      },
      export: () => exportBook(),
      backups: () => backupsModal(),
      profile: () => profileModal(),
      privacy: () => encryptionModal(),
      pause: () => pauseModal(),
      submit: (f) => {
        const next = val(f, 'currency');
        if (next !== c) save((b) => (b.settings.currency = next), L('Enregistré', 'Saved'));
        closeModal();
      },
    },
  });
  $('#import-file').onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (file) confirmRestore(JSON.parse(await file.text()));
    } catch {
      toast(L('Fichier de sauvegarde invalide.', 'Invalid backup file.'), { error: true });
    }
  };
}
function setLang(l) {
  fr = l !== 'en';
  localStorage.setItem('kyn:lang', l);
  localStorage.setItem('ff-lang', l);
  document.documentElement.lang = l;
  authTexts();
  render();
}
function exportBook() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(B(), null, 2)], { type: 'application/json' }));
  a.download = 'akwe-biz-' + today() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function confirmRestore(data) {
  let parsed;
  try {
    parsed = readBook(data);
  } catch {
    return toast(L('Fichier de sauvegarde invalide.', 'Invalid backup file.'), { error: true });
  }
  const count = parsed.projects.reduce((n, p) => n + p.transactions.length, 0);
  confirmModal(
    L('Remplacer vos données ?', 'Replace your data?'),
    L(`${parsed.projects.length} projet(s), ${count} opération(s), ${parsed.simulations.length} simulation(s) dans ce fichier. Vos données actuelles sont sauvegardées avant.`, `${parsed.projects.length} project(s), ${count} entr(ies), ${parsed.simulations.length} simulation(s) in this file. Your current data is backed up first.`),
    L('Remplacer', 'Replace'),
    () => {
      try {
        store.restore(parsed);
        setScope('');
        go('home');
        toast(L('Données restaurées', 'Data restored'));
      } catch (e) {
        fail(e);
      }
    },
  );
}
async function backupsModal() {
  modal({ title: L('Sauvegardes', 'Backups'), lead: L('Akwè Biz garde automatiquement des copies dans le cloud (au plus une toutes les 30 minutes, les 60 dernières).', 'Akwè Biz keeps automatic copies in the cloud (at most one every 30 minutes, the last 60).'), body: `<div id="backup-list">${emptyState('fa-spinner fa-spin', L('Chargement…', 'Loading…'))}</div>`, actions: btn('<i class="fa-solid fa-download"></i> ' + L('Télécharger une copie', 'Download a copy'), 'export', 'btn-ghost spacer') + cancelBtn(), on: { export: () => exportBook() } });
  const prev = store.previous();
  try {
    const rows = await store.snapshots();
    const el = $('#backup-list');
    if (!el) return;
    el.innerHTML =
      (prev ? `<div class="note mb"><i class="fa-solid fa-mobile-screen"></i><div>${L('Une copie d’avant votre dernier remplacement est gardée sur cet appareil.', 'A copy from before your last replacement is kept on this device.')}</div><button type="button" class="btn btn-ghost btn-sm" data-m="prev">${L('Restaurer', 'Restore')}</button></div>` : '') +
      (rows.length
        ? `<div class="list">${rows.map((r) => `<div class="entry"><span class="entry-icon"><i class="fa-solid fa-clock-rotate-left"></i></span><span class="entry-info"><span class="entry-name">${h(new Date(r.saved_at).toLocaleString(fr ? 'fr-FR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}</span><span class="entry-meta">${L('Version', 'Version')} ${Number(r.version)}</span></span><button type="button" class="btn btn-ghost btn-sm" data-m="snap" data-v="${h(r.id)}">${L('Restaurer', 'Restore')}</button></div>`).join('')}</div>`
        : emptyState('fa-cloud', L('Pas encore de sauvegarde cloud : elles arrivent au fil de vos modifications.', 'No cloud backup yet: they come as you make changes.')));
  } catch {
    const el = $('#backup-list');
    if (el) el.innerHTML = emptyState('fa-cloud', L('Sauvegardes indisponibles hors ligne. Vous pouvez télécharger une copie.', 'Backups aren’t available offline. You can download a copy.'));
  }
  modalHandlers.snap = async (f, el) => confirmRestore(await store.snapshot(el.dataset.v));
  modalHandlers.prev = () => confirmRestore(prev);
}
function conflictModal() {
  const row = store.conflictRow();
  if (!row) return;
  modal({
    title: L('Modifié sur un autre appareil', 'Changed on another device'),
    lead: L('Votre compte a été modifié ailleurs pendant que cet appareil avait des changements non envoyés. Choisissez la version à garder : l’autre reste récupérable.', 'Your account changed elsewhere while this device had unsent changes. Pick the version to keep: the other stays recoverable.'),
    body: `<div class="stack" style="gap:8px">${btn('<i class="fa-solid fa-cloud-arrow-down"></i> ' + L('Garder la version de l’autre appareil', 'Keep the other device’s version'), 'cloud', 'btn-primary')}${btn('<i class="fa-solid fa-mobile-screen"></i> ' + L('Garder celle de cet appareil', 'Keep this device’s version'), 'local')}${btn('<i class="fa-solid fa-download"></i> ' + L('Télécharger d’abord cette version', 'Download this version first'), 'export', 'btn-text')}</div>`,
    on: {
      cloud: () => {
        store.resolveConflict(true);
        closeModal();
        toast(L('Version de l’autre appareil chargée', 'Loaded the other device’s version'));
      },
      local: () => {
        store.resolveConflict(false);
        closeModal();
        toast(L('Version de cet appareil gardée', 'Kept this device’s version'));
      },
      export: () => exportBook(),
    },
  });
}

// ── Privacy: end-to-end encryption, sync pause, unlock ────────────────────
const SECRET_ERRORS = () => ({
  'wrong-secret': L('Ce n’est pas la bonne phrase (ou clé). Réessayez.', 'That isn’t the right phrase (or key). Try again.'),
  'phrase-too-short': L('10 caractères minimum. Une phrase de plusieurs mots est plus facile à retenir.', 'At least 10 characters. A phrase of several words is easier to remember.'),
  'no-keys': L('Le chiffrement n’est pas configuré sur ce compte.', 'Encryption isn’t set up on this account.'),
});
const secretError = (e) => {
  const m = e?.message || String(e);
  if (/^sync-/.test(m)) return L('Impossible d’envoyer la copie chiffrée maintenant. Vérifiez votre connexion et réessayez.', 'Couldn’t send the encrypted copy right now. Check your connection and try again.');
  return SECRET_ERRORS()[m] || m;
};
const secretInput = (name, label, help = '', auto = 'new-password') =>
  field(label, `<span class="auth-pw"><input name="${name}" type="password" autocomplete="${auto}" autocapitalize="off" spellcheck="false"><button type="button" data-m="eye" data-v="${name}" aria-label="${L('Afficher', 'Show')}"><i class="fa-regular fa-eye"></i></button></span>`, help);
const eye = (f, el) => {
  const i = f.elements[el.dataset.v];
  i.type = i.type === 'password' ? 'text' : 'password';
};
async function busy(f, fn) {
  const b = $('[type=submit]', f);
  const label = b.innerHTML;
  b.disabled = true;
  b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
  try {
    return await fn();
  } catch (e) {
    throw Error(secretError(e));
  } finally {
    b.disabled = false;
    b.innerHTML = label;
  }
}
function encryptionModal() {
  const e = store.encryption();
  if (e.on) {
    return modal({
      title: L('Chiffrement de bout en bout', 'End-to-end encryption'),
      lead: L('Activé pour Akwè Biz et Akwè Ché. Vos chiffres sont chiffrés sur vos appareils avant d’être envoyés : personne ne peut les lire dans la base de données, pas même l’équipe Fraoly.', 'On for Akwè Biz and Akwè Ché. Your numbers are encrypted on your devices before they are sent: nobody can read them in the database, not even the Fraoly team.'),
      body: `<div class="acct-list">
        <button type="button" class="acct-row" data-m="phrase"><i class="fa-solid fa-key"></i><span>${L('Changer la phrase secrète', 'Change the secret phrase')}</span><i class="fa-solid fa-chevron-right"></i></button>
        <button type="button" class="acct-row" data-m="recovery"><i class="fa-solid fa-life-ring"></i><span>${L('Nouvelle clé de secours', 'New recovery key')}</span><i class="fa-solid fa-chevron-right"></i></button>
        <button type="button" class="acct-row danger" data-m="off"><i class="fa-solid fa-lock-open"></i><span>${L('Désactiver le chiffrement', 'Turn encryption off')}</span></button></div>`,
      on: {
        phrase: () => newPhraseModal(),
        recovery: () =>
          confirmModal(
            L('Nouvelle clé de secours ?', 'New recovery key?'),
            L('L’ancienne clé ne marchera plus. Votre phrase secrète ne change pas.', 'The old key will stop working. Your secret phrase doesn’t change.'),
            L('Créer une nouvelle clé', 'Create a new key'),
            async () => {
              try {
                recoveryModal(await store.newRecoveryKey());
              } catch (err) {
                toast(secretError(err), { error: true });
              }
            },
            false,
          ),
        off: () =>
          confirmModal(
            L('Désactiver le chiffrement ?', 'Turn encryption off?'),
            L('Vos prochaines sauvegardes cloud seront lisibles dans la base de données, pour Akwè Biz et Akwè Ché. Vous pourrez le réactiver avec la même phrase.', 'Your next cloud saves will be readable in the database, for Akwè Biz and Akwè Ché. You can turn it back on with the same phrase.'),
            L('Désactiver', 'Turn off'),
            async () => {
              try {
                await store.disableEncryption();
                toast(L('Chiffrement désactivé', 'Encryption turned off'));
              } catch (err) {
                toast(secretError(err), { error: true });
              }
            },
          ),
      },
    });
  }
  const again = e.hasKeys;
  modal({
    title: L('Chiffrer mes données', 'Encrypt my data'),
    lead: again
      ? L('Vous avez déjà une phrase secrète Akwè (choisie ici ou dans Akwè Ché). Entrez-la pour réactiver le chiffrement.', 'You already have an Akwè secret phrase (set here or in Akwè Ché). Enter it to turn encryption back on.')
      : L('Vos chiffres seront chiffrés sur vos appareils avant d’être envoyés. Personne ne pourra les lire dans la base de données, pas même l’équipe Fraoly. Un seul réglage pour Akwè Biz et Akwè Ché.', 'Your numbers will be encrypted on your devices before they are sent. Nobody will be able to read them in the database, not even the Fraoly team. One setting for Akwè Biz and Akwè Ché.'),
    body: again
      ? secretInput('phrase', L('Phrase secrète', 'Secret phrase'), '', 'current-password')
      : `${secretInput('phrase', L('Choisissez une phrase secrète', 'Choose a secret phrase'), L('10 caractères minimum. Exemple : « mangue bleue sous la pluie ». Elle ne quitte jamais vos appareils.', 'At least 10 characters. Example: “blue mango in the rain”. It never leaves your devices.'))}
        ${secretInput('phrase2', L('Répétez-la', 'Repeat it'))}
        <label class="check"><input type="checkbox" name="ok"> ${L('Je comprends : si je perds ma phrase ET ma clé de secours, ma copie cloud est perdue. Mes appareils gardent la leur.', 'I understand: if I lose my phrase AND my recovery key, my cloud copy is lost. My devices keep theirs.')}</label>`,
    actions: cancelBtn() + btn(again ? L('Réactiver', 'Turn back on') : L('Activer le chiffrement', 'Turn on encryption'), 'submit', 'btn-primary'),
    on: {
      eye,
      submit: async (f) => {
        const phrase = val(f, 'phrase');
        if (!again) {
          if (phrase.trim().length < 10) throw Error(SECRET_ERRORS()['phrase-too-short']);
          if (phrase !== val(f, 'phrase2')) throw Error(L('Les deux phrases ne sont pas identiques.', 'The two phrases don’t match.'));
          if (!f.elements.ok.checked) throw Error(L('Cochez la case pour confirmer.', 'Tick the box to confirm.'));
        }
        const r = await busy(f, () => store.enableEncryption(phrase));
        if (r.recovery) recoveryModal(r.recovery, r.purged);
        else {
          closeModal();
          toast(L('Chiffrement réactivé', 'Encryption turned back on'));
          render();
        }
      },
    },
  });
}
function recoveryModal(code, purged = true) {
  modal({
    title: L('Votre clé de secours', 'Your recovery key'),
    lead: L('Si vous oubliez votre phrase secrète, cette clé est le seul moyen d’ouvrir vos données sur un nouvel appareil. Notez-la ou téléchargez-la, et gardez-la hors de votre téléphone.', 'If you forget your secret phrase, this key is the only way to open your data on a new device. Write it down or download it, and keep it off your phone.'),
    closable: false,
    body: `<div class="recovery-code">${h(code)}</div>
      <div class="form-row" style="margin:12px 0 14px">${btn('<i class="fa-regular fa-copy"></i> ' + L('Copier', 'Copy'), 'copy')}${btn('<i class="fa-solid fa-download"></i> ' + L('Télécharger', 'Download'), 'download')}</div>
      ${purged ? '' : `<p class="form-help" style="margin-top:0">${L('Les anciennes sauvegardes cloud n’ont pas pu être effacées pour le moment.', 'Older cloud backups couldn’t be deleted for now.')}</p>`}
      <label class="check"><input type="checkbox" name="saved"> ${L('Je l’ai mise en lieu sûr', 'I’ve put it somewhere safe')}</label>`,
    actions: btn(L('Terminé', 'Done'), 'submit', 'btn-primary'),
    on: {
      copy: async () => {
        try {
          await navigator.clipboard.writeText(code);
          toast(L('Clé copiée', 'Key copied'));
        } catch {
          toast(L('Copie impossible : notez-la à la main.', 'Couldn’t copy: write it down.'), { error: true });
        }
      },
      download: () => {
        const text = L(
          `Clé de secours Akwè (Akwè Ché et Akwè Biz)\n\n${code}\n\nCompte : ${user()?.email || ''}\nCréée le ${new Date().toLocaleDateString('fr-FR')}\n\nElle ouvre vos données chiffrées si vous oubliez votre phrase secrète. Gardez-la en lieu sûr.`,
          `Akwè recovery key (Akwè Ché and Akwè Biz)\n\n${code}\n\nAccount: ${user()?.email || ''}\nCreated ${new Date().toLocaleDateString('en-GB')}\n\nIt opens your encrypted data if you forget your secret phrase. Keep it somewhere safe.`,
        );
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
        a.download = L('akwe-cle-de-secours.txt', 'akwe-recovery-key.txt');
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
      submit: (f) => {
        if (!f.elements.saved.checked) throw Error(L('Cochez la case une fois la clé mise de côté.', 'Tick the box once the key is put away.'));
        closeModal();
        toast(L('Chiffrement activé', 'Encryption on'));
        render();
      },
    },
  });
}
function newPhraseModal(afterRecovery = false) {
  modal({
    title: afterRecovery ? L('Choisissez une nouvelle phrase', 'Choose a new phrase') : L('Changer la phrase secrète', 'Change the secret phrase'),
    lead: L('Elle remplace l’ancienne sur tous vos appareils, pour Akwè Biz et Akwè Ché. Votre clé de secours reste valable.', 'It replaces the old one on all your devices, for Akwè Biz and Akwè Ché. Your recovery key stays valid.'),
    body: secretInput('phrase', L('Nouvelle phrase secrète', 'New secret phrase'), L('10 caractères minimum.', 'At least 10 characters.')) + secretInput('phrase2', L('Répétez-la', 'Repeat it')),
    actions: (afterRecovery ? btn(L('Plus tard', 'Later'), 'close', 'btn-text spacer') : cancelBtn()) + btn(L('Enregistrer', 'Save'), 'submit', 'btn-primary'),
    on: {
      eye,
      submit: async (f) => {
        const phrase = val(f, 'phrase');
        if (phrase !== val(f, 'phrase2')) throw Error(L('Les deux phrases ne sont pas identiques.', 'The two phrases don’t match.'));
        await busy(f, () => store.changePhrase(phrase));
        closeModal();
        toast(L('Phrase secrète changée', 'Secret phrase changed'));
      },
    },
  });
}
let unlockShown = false;
function unlockModal(atStart = false) {
  let recovery = false;
  unlockShown = true;
  const draw = () =>
    modal({
      title: L('Vos données sont chiffrées', 'Your data is encrypted'),
      lead: recovery
        ? L('Entrez la clé de secours reçue quand vous avez activé le chiffrement.', 'Enter the recovery key you got when you turned encryption on.')
        : L('Entrez votre phrase secrète Akwè pour ouvrir vos chiffres sur cet appareil. Elle n’est demandée qu’une fois par appareil.', 'Enter your Akwè secret phrase to open your numbers on this device. It is asked only once per device.'),
      closable: !atStart,
      body:
        (recovery
          ? field(L('Clé de secours', 'Recovery key'), `<input name="secret" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-EFGH-…" style="font-family:monospace;letter-spacing:1px">`)
          : secretInput('secret', L('Phrase secrète', 'Secret phrase'), '', 'current-password')) +
        `<button type="button" class="link-btn" data-m="mode">${recovery ? L('Utiliser ma phrase', 'Use my phrase instead') : L('J’ai perdu ma phrase : utiliser la clé de secours', 'I lost my phrase: use the recovery key')}</button>`,
      actions:
        (atStart ? btn(L('Se déconnecter', 'Sign out'), 'signout') : cancelBtn()) +
        btn(L('Déverrouiller', 'Unlock'), 'submit', 'btn-primary'),
      on: {
        eye,
        mode: () => {
          recovery = !recovery;
          draw();
        },
        close: () => {
          unlockShown = false;
          closeModal();
        },
        signout: async () => {
          closeModal();
          await store.signOut();
          showAuth('signin');
        },
        submit: async (f) => {
          const secret = val(f, 'secret');
          if (!secret.trim()) throw Error(L('Entrez votre phrase.', 'Enter your phrase.'));
          const r = await busy(f, () => store.unlock(secret, recovery));
          closeModal();
          unlockShown = false;
          if (r === 'opened') openApp();
          toast(L('Déverrouillé', 'Unlocked'));
          if (recovery) newPhraseModal(true);
        },
      },
    });
  draw();
}
function pauseModal() {
  const paused = store.syncPaused();
  modal({
    title: paused ? L('Synchro en pause', 'Sync paused') : L('Mettre la synchro en pause ?', 'Pause sync?'),
    lead: paused
      ? L('Rien n’est envoyé ni reçu, sur tous vos appareils, pour Akwè Biz et Akwè Ché. Vos changements restent sur chaque appareil. En reprenant, ils sont envoyés ; si deux appareils ont changé, vous choisirez la version à garder.', 'Nothing is sent or received, on any of your devices, for Akwè Biz and Akwè Ché. Your changes stay on each device. When you resume they are sent; if two devices changed, you pick the version to keep.')
      : L('Plus rien ne sera envoyé ni reçu, sur tous vos appareils, pour Akwè Biz et Akwè Ché. La copie déjà dans le cloud reste telle quelle. Vos changements restent sur chaque appareil jusqu’à la reprise.', 'Nothing will be sent or received, on any of your devices, for Akwè Biz and Akwè Ché. The copy already in the cloud stays as it is. Your changes stay on each device until you resume.'),
    actions: cancelBtn() + btn(paused ? L('Reprendre la synchro', 'Resume sync') : L('Mettre en pause', 'Pause'), 'submit', paused ? 'btn-primary' : 'btn-danger'),
    on: {
      submit: async (f) => {
        await busy(f, () => store.setSyncPaused(!paused));
        closeModal();
        toast(paused ? L('Synchro reprise', 'Sync resumed') : L('Synchro en pause', 'Sync paused'));
        render();
      },
    },
  });
}

// ── Events ────────────────────────────────────────────────────────────────
function newEntry() {
  if (!projects().length) return projectWizard();
  txModal({ kind: 'income', pid: single()?.id });
}
async function act(name, el) {
  const pid = el.dataset.p,
    id = el.dataset.id;
  switch (name) {
    case 'drawer':
      return openDrawer();
    case 'drawer-close':
      return closeDrawer();
    case 'switch':
      return switchSheet();
    case 'scope':
      setScope(pid);
      return render();
    case 'new':
      return newEntry();
    case 'new-project':
      return projectWizard();
    case 'new-sim':
      return newSimModal();
    case 'account':
      closeDrawer();
      return accountSheet();
    case 'settings':
      closeDrawer();
      return settingsModal();
    case 'streak':
      return streakModal();
    case 'quiet-day':
      return markQuietDay();
    case 'unquiet-day':
      return unmarkQuietDay(today(), true);
    case 'streak-add':
      closeModal();
      return newEntry();
    case 'sync-pill':
      return store.status === 'conflict' ? conflictModal() : store.status === 'locked' ? unlockModal() : store.status === 'paused' ? pauseModal() : accountSheet();
    case 'import-guest': {
      const n = store.importGuest();
      if (n && projects().length === n) setScope(projects()[0].id);
      return toast(L(`${n} projet(s) ajouté(s) à votre compte`, `${n} project(s) added to your account`));
    }
    case 'dismiss-guest':
      return store.dismissGuest();
    case 'hide-checklist':
      return save((b) => (b.projects.find((x) => x.id === single().id).hideChecklist = true));
    case 'ops-filter':
      opsFilter = id;
      return renderPage();
    case 'edit-entry':
      return el.dataset.kind === 'capital' ? capitalModal(pid, id) : txModal({ pid, id });
    case 'product':
      return productModal(pid, id);
    case 'recurring':
      return recurringModal(pid, id);
    case 'pay-charge':
      return payChargeModal(pid, id);
    case 'capital':
      return capitalModal(pid, id);
    case 'investment':
      return investmentModal(pid, id);
    case 'wallet':
      return walletModal(pid, id);
    case 'debt':
      return debtModal(pid, id, el.dataset.kind);
    case 'pay-debt':
      return payDebtModal(pid, id);
    case 'rename-sim':
      return renameSim(simById(simId));
    case 'dup-sim': {
      const s = structuredClone(simById(simId));
      Object.assign(s, { id: uid(), name: s.name + L(' (copie)', ' (copy)'), created: new Date().toISOString(), updated: new Date().toISOString(), launched: undefined });
      for (const k of ['products', 'startup', 'fixed', 'capital']) s[k] = s[k].map((r) => ({ ...r, id: uid() }));
      if (save((b) => b.simulations.push(s), L('Simulation dupliquée', 'Simulation duplicated'))) go('sims/' + s.id);
      return;
    }
    case 'del-sim': {
      const s = simById(simId);
      go('sims');
      return deleteWithUndo(L('Simulation supprimée', 'Simulation deleted'), (b) => (b.simulations = b.simulations.filter((x) => x.id !== s.id)));
    }
    case 'launch-sim':
      return launchSim(simById(simId));
  }
}
document.addEventListener('click', (e) => {
  const m = e.target.closest('[data-m]');
  if (m && m.closest('#modal-root')) {
    e.preventDefault();
    return run(m.dataset.m, m);
  }
  if (e.target.matches('[data-overlay]')) return modalClosable ? closeModal() : undefined;
  const add = e.target.closest('[data-addrow]');
  if (add) {
    const root = add.closest('form, #sim-editor');
    const list = $(`[data-rows="${add.dataset.addrow}"]`, root);
    list.insertAdjacentHTML('beforeend', rowHTML({ label: add.dataset.label, x: add.dataset.x }, list.dataset.ph));
    const row = list.lastElementChild;
    $(add.dataset.label ? '[data-k=amount]' : '[data-k=label]', row).focus();
    return rowsChanged(root);
  }
  if (e.target.closest('[data-addprod]')) {
    const root = $('#sim-editor');
    const list = $('[data-rows="products"]', root);
    list.insertAdjacentHTML('beforeend', simProdRow());
    $('[data-k=name]', list.lastElementChild).focus();
    return rowsChanged(root);
  }
  const del = e.target.closest('[data-delrow]');
  if (del) {
    const root = del.closest('form, #sim-editor');
    del.closest('.row').remove();
    return rowsChanged(root);
  }
  const g = e.target.closest('[data-go]');
  if (g) return go(g.dataset.go);
  const a = e.target.closest('[data-act]');
  if (a) act(a.dataset.act, a).catch?.(fail);
});
function rowsChanged(root) {
  if (!root) return;
  if (root.id === 'sim-editor') return simChanged();
  updateTotals(root);
  if ($('#calc-box', root)) liveCost();
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'ops-search') {
    opsSearch = e.target.value;
    const list = $('#ops-list');
    if (list) {
      const tmp = document.createElement('div');
      tmp.innerHTML = pageOps();
      list.innerHTML = $('#ops-list', tmp).innerHTML;
    }
    return;
  }
  if (e.target.closest('#sim-editor')) return simChanged();
  const form = e.target.closest('#modal-root form');
  if (form && (e.target.closest('.rows') || e.target.hasAttribute('data-live'))) rowsChanged(form);
});
document.addEventListener('change', (e) => {
  const c = e.target.dataset.change;
  if (c === 'period') {
    period = e.target.value;
    return renderPage();
  }
  if ((c === 'refresh' || c === 'cadence') && e.target.closest('#modal-root')) return run(c);
  if (e.target.closest('#sim-editor') && e.target.dataset.simOpt) return simChanged();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#modal-root').innerHTML && modalClosable) run('close');
});
window.addEventListener('popstate', () => {
  if (!B()) return;
  closeModal();
  readHash();
  render();
});

// ── Auth screen ───────────────────────────────────────────────────────────
let authMode = 'signin';
const AUTH_ERRORS = () => [
  [/invalid login credentials/i, L('E-mail ou mot de passe incorrect.', 'Wrong email or password.')],
  [/email not confirmed/i, L('Confirmez d’abord votre e-mail : regardez dans votre boîte (et les spams).', 'Please confirm your email first: check your inbox (and spam).')],
  [/already registered|already been registered|already exists/i, L('Cet e-mail a déjà un compte Akwè : connectez-vous.', 'This email already has an Akwè account: sign in instead.')],
  [/password should|weak password|at least/i, L('Choisissez un mot de passe plus solide (8 caractères minimum).', 'Choose a stronger password (at least 8 characters).')],
  [/signups? not allowed|signup.*disabled/i, L('Les inscriptions sont fermées pour le moment.', 'Sign-ups are closed for now.')],
  [/rate limit|too many|security purposes/i, L('Trop d’essais : attendez une minute.', 'Too many attempts: wait a minute.')],
  [/failed to fetch|network|load failed/i, L('Impossible de joindre le serveur : vérifiez votre connexion.', 'Can’t reach the server: check your connection.')],
  [/provider is not enabled|unsupported provider/i, L('La connexion Google n’est pas encore active : utilisez votre e-mail.', 'Google sign-in isn’t on yet: use your email.')],
];
const authError = (e) => {
  const m = (e && (e.message || e.error_description || e.msg)) || String(e);
  return (AUTH_ERRORS().find(([re]) => re.test(m)) || [0, m])[1];
};
function authMsg(text, type) {
  const el = $('#auth-msg');
  el.textContent = text || '';
  el.className = 'auth-msg' + (type ? ' ' + type : '');
}
function authTexts() {
  const up = authMode === 'signup',
    reset = authMode === 'reset';
  document.documentElement.lang = fr ? 'fr' : 'en';
  $('#auth-home').textContent = L('← Akwè · Connaissez vos chiffres', '← Akwè · Know your numbers');
  $('#auth-title').textContent = reset ? L('Nouveau mot de passe', 'New password') : up ? L('Créez votre compte', 'Create your account') : L('Content de vous revoir', 'Welcome back');
  $('#auth-sub').textContent = reset
    ? L('Choisissez un nouveau mot de passe pour votre compte.', 'Choose a new password for your account.')
    : up
      ? L('Un seul compte Akwè pour Akwè Biz et Akwè Ché, sur votre téléphone comme sur votre ordinateur.', 'One Akwè account for Akwè Biz and Akwè Ché, on your phone and your computer.')
      : L('Connectez-vous pour retrouver les chiffres de votre business.', 'Sign in to see your business numbers.');
  $('#auth-email-wrap').hidden = reset;
  $('#auth-email-label').textContent = 'E-mail';
  $('#auth-pass-label').textContent = L('Mot de passe', 'Password');
  $('#auth-pass').placeholder = L('8 caractères minimum', 'At least 8 characters');
  $('#auth-pass').autocomplete = up || reset ? 'new-password' : 'current-password';
  $('#auth-submit').textContent = reset ? L('Enregistrer', 'Save') : up ? L('Créer mon compte', 'Create my account') : L('Se connecter', 'Sign in');
  $('#auth-toggle').textContent = up ? L('Déjà un compte ? Se connecter', 'Already have an account? Sign in') : L('Nouveau ? Créer un compte', 'New here? Create an account');
  $('#auth-forgot').textContent = L('Mot de passe oublié ?', 'Forgot password?');
  $('#auth-forgot').hidden = up;
  $('#auth-links').hidden = reset;
  $('#auth-google-label').textContent = L('Continuer avec Google', 'Continue with Google');
  $('#auth-or').textContent = L('ou avec votre e-mail', 'or with your email');
  $('#auth-foot').textContent = L('Vos données ne sont visibles que par votre compte.', 'Your data is private to your account.');
  for (const b of $$('#auth-screen [data-lang]')) b.classList.toggle('active', b.dataset.lang === (fr ? 'fr' : 'en'));
}
let googleOn = false;
function showAuth(mode) {
  authMode = mode;
  document.body.classList.remove('booting');
  $('#app').hidden = true;
  $('#auth-screen').hidden = false;
  document.body.classList.add('auth-open');
  $('#auth-social').hidden = mode === 'reset' || !googleOn;
  authTexts();
  authMsg(urlError || '', urlError ? 'error' : '');
  urlError = '';
}
function hideAuth() {
  $('#auth-screen').hidden = true;
  document.body.classList.remove('auth-open');
}
function authBusy(on) {
  for (const x of $$('#auth-screen button, #auth-screen input')) x.disabled = on;
}
$('#auth-toggle').onclick = () => showAuth(authMode === 'signup' ? 'signin' : 'signup');
$('#auth-eye').onclick = () => {
  const i = $('#auth-pass'),
    show = i.type === 'password';
  i.type = show ? 'text' : 'password';
  $('#auth-eye i').className = show ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
};
for (const b of $$('#auth-screen [data-lang]'))
  b.onclick = () => {
    fr = b.dataset.lang !== 'en';
    localStorage.setItem('kyn:lang', b.dataset.lang);
    localStorage.setItem('ff-lang', b.dataset.lang);
    authTexts();
  };
$('#auth-google').onclick = async () => {
  authBusy(true);
  try {
    await store.google();
  } catch (e) {
    authBusy(false);
    authMsg(authError(e), 'error');
  }
};
$('#auth-forgot').onclick = async () => {
  const email = $('#auth-email').value.trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return authMsg(L('Écrivez d’abord votre e-mail, puis touchez « Mot de passe oublié ? ».', 'Type your email first, then tap “Forgot password?”.'), 'error');
  authBusy(true);
  try {
    await store.sendReset(email);
    authMsg(L('Regardez vos e-mails : un lien pour changer de mot de passe vient de partir.', 'Check your inbox: we sent a link to reset your password.'), 'ok');
  } catch (e) {
    authMsg(authError(e), 'error');
  } finally {
    authBusy(false);
  }
};
$('#auth-form').onsubmit = async (e) => {
  e.preventDefault();
  const email = $('#auth-email').value.trim(),
    password = $('#auth-pass').value;
  if (authMode !== 'reset' && !/^\S+@\S+\.\S+$/.test(email)) return authMsg(L('Entrez une adresse e-mail valide.', 'Enter a valid email address.'), 'error');
  if (password.length < 8) return authMsg(L('Le mot de passe doit faire au moins 8 caractères.', 'Password must be at least 8 characters.'), 'error');
  authBusy(true);
  authMsg('');
  try {
    if (authMode === 'reset') {
      await store.setPassword(password);
      openApp();
      toast(L('Mot de passe changé', 'Password updated'));
    } else if (authMode === 'signup') {
      const r = await store.signUp(email, password);
      if (r === 'confirm') authMsg(L(`Presque fini : un lien de confirmation est parti à ${email}. Ouvrez-le sur cet appareil, puis connectez-vous.`, `Almost done: we sent a confirmation link to ${email}. Open it on this device, then sign in.`), 'ok');
    } else await store.signIn(email, password);
  } catch (err) {
    authMsg(authError(err), 'error');
  } finally {
    authBusy(false);
  }
};

// ── Boot ──────────────────────────────────────────────────────────────────
let urlError = '';
function readUrl() {
  const q = new URLSearchParams(location.search),
    hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  urlError = q.get('error_description') || hash.get('error_description') || '';
  const signup = q.get('mode') === 'signup';
  if (urlError || signup || q.has('code')) {
    const u = new URL(location.href);
    for (const k of ['error', 'error_code', 'error_description', 'mode']) u.searchParams.delete(k);
    if (/error|access_token/.test(u.hash)) u.hash = '';
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }
  return signup;
}
function bootMessage(text, retry) {
  document.body.classList.add('booting');
  $('#boot-spinner').hidden = !!retry;
  $('#boot-msg').textContent = text;
  $('#boot-actions').innerHTML = retry ? `<button class="btn btn-primary" onclick="location.reload()">${L('Réessayer', 'Try again')}</button>` : '';
}
function openApp() {
  // The sign-in link's one-time code is spent once the session is open.
  const u = new URL(location.href);
  if (['code', 'type', 'state'].some((k) => u.searchParams.has(k))) {
    for (const k of ['code', 'type', 'state']) u.searchParams.delete(k);
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }
  hideAuth();
  document.body.classList.remove('booting');
  $('#app').hidden = false;
  scope = localStorage.getItem(scopeKey()) || '';
  if (!scope && projects().length === 1) scope = projects()[0].id;
  readHash();
  render();
  if (!meta().nickname && !sessionStorage.getItem('akwe-biz.profile-later')) profileModal(true);
}
function onAuth(state) {
  if (state === 'locked') {
    hideAuth();
    document.body.classList.remove('booting');
    return unlockModal(true);
  }
  if (state === 'ready' || state === 'offline') openApp();
  else if (state === 'signin' || state === 'reset') {
    closeModal();
    showAuth(state);
  }
}
async function boot() {
  document.documentElement.lang = fr ? 'fr' : 'en';
  bootMessage(L('Ouverture de vos chiffres…', 'Opening your numbers…'));
  const signup = readUrl();
  store.init(
    () => {
      if (!$('#app').hidden) {
        if (page === 'sims' && simId && $('#sim-editor') && document.activeElement?.closest('#sim-editor')) return;
        render();
      }
    },
    () => syncStatus(),
  );
  store.providers().then((p) => {
    googleOn = !!p.google;
    if (!$('#auth-screen').hidden && authMode !== 'reset') $('#auth-social').hidden = !googleOn;
  });
  const state = await store.start(onAuth);
  if (state === 'nonetwork')
    return bootMessage(L('Connectez-vous à internet pour ouvrir Akwè Biz la première fois.', 'Connect to the internet to open Akwè Biz the first time.'), true);
  if (state === 'signin' && signup) return showAuth('signup');
  onAuth(state);
}
boot().catch((e) => bootMessage(L('Akwè Biz n’a pas pu démarrer : ', 'Akwè Biz could not start: ') + (e?.message || e), true));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
