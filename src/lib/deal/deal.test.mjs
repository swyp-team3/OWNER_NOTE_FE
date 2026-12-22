import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentStep, dealStatus, formatWon, newSteps, receivables, receivableTotal } from './deal.ts';

const deal = (steps, extra = {}) => ({
  steps: { ...newSteps(), ...steps },
  viewedAt: null,
  lines: [{ name: '작업', quantity: 1, unitPrice: 100_000 }],
  vatMode: 'separate',
  ...extra,
});
const sent = { write: 'done', send: 'done' };

test('상태는 단계와 열람 기록에서 나온다', () => {
  assert.equal(dealStatus(deal({ write: 'done' })), 'draft');
  assert.equal(dealStatus(deal({ write: 'done', send: 'skipped' })), 'draft');
  assert.equal(dealStatus(deal(sent)), 'sent');
  assert.equal(dealStatus(deal(sent, { viewedAt: 'x' })), 'viewed');
  assert.equal(dealStatus(deal({ ...sent, confirm: 'done' }, { viewedAt: 'x' })), 'accepted');
  assert.equal(dealStatus(deal({ ...sent, confirm: 'skipped' })), 'accepted');
  assert.equal(dealStatus(deal({ ...sent, confirm: 'done', pay: 'done' })), 'paid');
});

test('현재 단계는 아직 안 한 첫 단계', () => {
  assert.equal(currentStep(newSteps()), 'write');
  assert.equal(currentStep(deal({ ...sent, confirm: 'skipped' }).steps), 'deliver');
  const all = Object.fromEntries(Object.keys(newSteps()).map((s) => [s, 'done']));
  assert.equal(currentStep(all), null);
});

test('받을 돈은 수락됐고 아직 받지 않은 거래만 더한다', () => {
  const deals = [deal(sent), deal({ ...sent, confirm: 'done' }), deal({ ...sent, confirm: 'done', pay: 'done' })];
  assert.equal(receivables(deals).length, 1);
  assert.equal(receivableTotal(deals), 110_000);
  assert.equal(receivableTotal([]), 0);
});

test('금액 표시', () => {
  assert.equal(formatWon(0), '0원');
  assert.equal(formatWon(999), '999원');
  assert.equal(formatWon(1_250_000), '1,250,000원');
});
