import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dealStatus, dealTotal } from '../lib/deal/deal.ts';
import { dueLabel, sortByDueDate, todayInSeoul } from '../lib/receivable/receivable.ts';
import { dummyDeals } from './dummyDeals.ts';

test('더미는 모든 거래 상태와 입금일 표시를 담는다', () => {
  const now = new Date('2026-12-22T11:00:00Z');
  const deals = dummyDeals(now);
  assert.deepEqual(new Set(deals.map(dealStatus)), new Set(['draft', 'sent', 'viewed', 'accepted', 'paid']));
  assert.equal(new Set(deals.map((d) => d.id)).size, deals.length);
  assert.ok(deals.every((d) => d.customerName.startsWith('테스트') && dealTotal(d) > 0));
  const labels = sortByDueDate(deals.filter((d) => dealStatus(d) === 'accepted')).map((d) =>
    dueLabel(d.dueDate, todayInSeoul(now)),
  );
  assert.deepEqual(labels, ['3일 지남', '오늘', 'D-7', 'D-45', '예정일 없음']);
});
