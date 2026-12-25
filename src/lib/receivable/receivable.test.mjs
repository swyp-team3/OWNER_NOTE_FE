import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dueLabel, remainingAmount, sortByDueDate, todayInSeoul } from './receivable.ts';

test('남은 금액', () => {
  assert.equal(remainingAmount({ quoted: 110_000 }), 110_000);
  assert.equal(remainingAmount({ quoted: 100_000, added: 30_000, deducted: 10_000, paid: 50_000 }), 70_000);
  assert.equal(remainingAmount({ quoted: 100_000, paid: 100_000 }), 0);
  assert.equal(remainingAmount({ quoted: 100_000, paid: 120_000 }), -20_000);
  const max = Number.MAX_SAFE_INTEGER;
  for (const bad of [-1, 1.5, NaN, '1', null]) assert.throws(() => remainingAmount({ quoted: bad }), RangeError);
  assert.throws(() => remainingAmount({ quoted: max, added: 1 }), RangeError);
  assert.throws(() => remainingAmount({ quoted: 0, deducted: max, paid: max }), RangeError);
});

test('D-day·오늘·지남', () => {
  assert.equal(dueLabel('2026-12-25', '2026-12-22'), 'D-3');
  assert.equal(dueLabel('2026-12-22', '2026-12-22'), '오늘');
  assert.equal(dueLabel('2026-12-31', '2027-01-01'), '1일 지남');
  assert.equal(dueLabel('2028-03-01', '2028-02-28'), 'D-2');
  assert.equal(dueLabel(null, '2026-12-22'), '예정일 미정');
  for (const bad of ['2026-02-30', '2026-2-3', '', '2026-12-22T00:00']) {
    assert.throws(() => dueLabel(bad, '2026-12-22'), RangeError);
  }
});

test('서울 날짜는 자정에 바뀐다', () => {
  assert.equal(todayInSeoul(new Date('2026-12-22T14:59:59Z')), '2026-12-22');
  assert.equal(todayInSeoul(new Date('2026-12-22T15:00:00Z')), '2026-12-23');
});

test('예정일 순, 예정일 미정은 뒤, 원본은 그대로', () => {
  const items = [[1, null], [2, '2027-01-02'], [3, '2026-12-20'], [4, '2027-01-02']].map(([id, dueDate]) => ({ id, dueDate }));
  assert.deepEqual(sortByDueDate(items).map((i) => i.id), [3, 2, 4, 1]);
  assert.deepEqual(items.map((i) => i.id), [1, 2, 3, 4]);
});
