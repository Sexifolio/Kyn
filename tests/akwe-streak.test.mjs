import test from 'node:test';
import assert from 'node:assert/strict';

await import('../shared/akwe-streak.js');
const S = globalThis.AkweStreak;

test('counts consecutive days, keeps yesterday alive until today ends, finds the record', () => {
  const t = '2026-03-02'; // across the end of February
  assert.equal(S.shift(t, -1), '2026-03-01');
  assert.equal(S.shift(t, -2), '2026-02-28');
  const days = ['2026-02-27', '2026-02-28', '2026-03-01', '2026-02-10', '2026-02-11', '2026-02-12', '2026-02-13', '2026-02-14', 'bad', '2026-03-09'];
  let s = S.summary(days, t);
  assert.equal(s.done, false);
  assert.equal(s.current, 3, 'yesterday’s streak still counts before today is noted');
  assert.equal(s.best, 5);
  assert.equal(s.total, 8, 'future and invalid days ignored');
  assert.equal(s.next, 7);
  s = S.summary([...days, t], t);
  assert.equal(s.done, true);
  assert.equal(s.current, 4);
  assert.deepEqual(s.week.map((d) => d.done), [false, false, false, true, true, true, true]);
  assert.equal(s.week[6].today, true);
  assert.equal(S.summary(days, '2026-03-03').current, 0, 'a missed day breaks it');
  assert.equal(S.summary([], t).current, 0);
});

test('milestones crossed, records, and grid alignment', () => {
  const t = '2026-12-06'; // a Sunday
  const run = (n) => Array.from({ length: n }, (_, i) => S.shift(t, -i));
  const before = S.summary(run(7).slice(1), t); // 6 days, ending yesterday
  const after = S.summary(run(7), t);
  assert.deepEqual(S.gained(before, after), { first: true, milestone: 7, record: true });
  // Filling a gap can jump over several milestones: the highest one is celebrated
  const gap = [...run(2), ...run(20).slice(3)];
  assert.equal(S.summary(gap, t).current, 2);
  assert.equal(S.gained(S.summary(gap, t), S.summary(run(20), t)).milestone, 14);
  assert.equal(S.gained(after, after), null);
  assert.equal(S.gained(S.summary([], t), after), null, 'bulk loads are not celebrated');
  const g = S.grid(after, 5);
  assert.equal(g.length, 35);
  assert.equal(g[0].day, '2026-11-02'); // Monday
  assert.equal(g[34].day, t);
  assert.equal(g[34].today, true);
  assert.deepEqual(S.clean(['2026-01-02', '2026-01-01', '2026-01-02', 'x', 5]), ['2026-01-01', '2026-01-02']);
  assert.match(S.cheer(7, true, true).text, /record/);
  assert.equal(S.cheer(12, false).title, '12 days in a row');
});
