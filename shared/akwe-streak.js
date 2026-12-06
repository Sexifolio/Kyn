// Akwè — daily streak ("série"), shared by Akwè Ché and Akwè Biz.
// A day counts when something was noted for it, or when the user said nothing happened that day.
// Pure functions on 'YYYY-MM-DD' strings (local dates); each app supplies its own list of days.
(function (root) {
  'use strict';
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const MILESTONES = [3, 7, 14, 30, 50, 100, 150, 200, 365, 500, 1000];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const toDate = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d); };
  const shift = (day, n) => { const d = toDate(day); d.setDate(d.getDate() + n); return iso(d); };
  const isDay = (s) => typeof s === 'string' && DAY.test(s);

  // "Nothing happened" days as stored: valid, unique, sorted, the most recent 800 kept.
  const clean = (list, max = 800) => [...new Set((Array.isArray(list) ? list : []).filter(isDay))].sort().slice(-max);

  function summary(days, today = iso()) {
    const set = new Set();
    for (const d of days) if (isDay(d) && d <= today) set.add(d);
    const done = set.has(today);
    // Today still open: yesterday's streak is alive until midnight.
    let current = 0;
    for (let d = done ? today : shift(today, -1); set.has(d); d = shift(d, -1)) current++;
    let best = 0, run = 0, prev = '';
    for (const d of [...set].sort()) {
      run = prev && shift(prev, 1) === d ? run + 1 : 1;
      if (run > best) best = run;
      prev = d;
    }
    const week = [];
    for (let i = 6; i >= 0; i--) { const d = shift(today, -i); week.push({ day: d, done: set.has(d), today: i === 0 }); }
    return { current, best, done, week, next: MILESTONES.find((m) => m > current) || null, total: set.size, today, set };
  }

  // The last `weeks` weeks, Monday first, for a calendar-like grid.
  function grid(s, weeks = 5) {
    const t = toDate(s.today), back = (t.getDay() + 6) % 7;
    const start = shift(s.today, -back - 7 * (weeks - 1)), out = [];
    for (let i = 0; i < weeks * 7; i++) {
      const d = shift(start, i);
      out.push({ day: d, done: s.set.has(d), today: d === s.today, future: d > s.today });
    }
    return out;
  }

  // What an action just earned: the highest milestone crossed, and whether it beats the record.
  function gained(before, after) {
    if (!before || before.today !== after.today || after.current <= before.current) return null;
    // Data arriving in bulk (sign-in, import, sync) is not an achievement of this moment.
    if (after.total - before.total > 2) return null;
    const crossed = MILESTONES.filter((m) => m > before.current && m <= after.current);
    return {
      first: !before.done && after.done,
      milestone: crossed.length ? crossed[crossed.length - 1] : 0,
      record: before.best >= 3 && after.current > before.best,
    };
  }

  function cheer(n, fr, record) {
    const T = {
      3: ['3 jours d’affilée', 'Bon début. Revenez demain, même s’il ne se passe rien.', '3 days in a row', 'Good start. Come back tomorrow, even if nothing happens.'],
      7: ['Une semaine complète', 'Sept jours de suite sans rien oublier.', 'A full week', 'Seven days in a row without missing one.'],
      14: ['Deux semaines d’affilée', 'Tenir vos comptes devient une habitude.', 'Two weeks in a row', 'Keeping your books is becoming a habit.'],
      30: ['Un mois entier', 'Trente jours de suite : vous savez où va votre argent.', 'A whole month', 'Thirty days in a row: you know where your money goes.'],
      100: ['100 jours d’affilée', 'Cent jours. Chapeau.', '100 days in a row', 'A hundred days. Hats off.'],
      365: ['Une année entière', '365 jours de suite. Respect.', 'A whole year', '365 days in a row. Respect.'],
    }[n] || [n + ' jours d’affilée', 'Continuez comme ça.', n + ' days in a row', 'Keep it up.'];
    const [title, text] = fr ? [T[0], T[1]] : [T[2], T[3]];
    return { title, text: record ? text + (fr ? ' C’est votre record.' : ' That’s your record.') : text };
  }

  const streak = { MILESTONES, iso, shift, isDay, clean, summary, grid, gained, cheer };
  root.AkweStreak = streak;
})(typeof globalThis !== 'undefined' ? globalThis : this);
