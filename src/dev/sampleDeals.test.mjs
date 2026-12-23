import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isReceivable, remaining } from '../lib/deal/deal.ts';
import { sampleDeals } from './sampleDeals.ts';

test('예시 거래: 번호가 겹치지 않고 받을 돈이 계산된다', () => {
  const deals = sampleDeals(new Date('2026-12-21T03:00:00Z'));
  assert.equal(new Set(deals.map((d) => d.id)).size, deals.length);
  const owed = deals.filter(isReceivable);
  assert.deepEqual(owed.map(remaining), [176_000, 90_000, 200_000, 120_000, 550_000]);
  assert.ok(deals.every((d) => d.id.startsWith('test-') && /^010-0000-\d{4}$/.test(d.phone)));
});
