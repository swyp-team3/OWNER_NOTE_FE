import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, monthCells, shortDate, stamp, timeLabel, weekday } from './date.ts';
import { chargedTotal, currentStep, isReceivable, koreanAmount, nextQuoteNo, remaining, settledStage } from './deal.ts';

const base = { lines: [{ name: '간판', quantity: 1, unitPrice: 800_000 }], vatMode: 'none', added: [], deducted: [], payments: [] };

test('남은 금액: 와이어프레임 16번 예시(80만 + 5만 - 계약금 30만 = 55만)', () => {
  const deal = { ...base, added: [{ amount: 50_000 }], payments: [{ amount: 300_000 }] };
  assert.equal(remaining(deal), 550_000);
  assert.equal(chargedTotal(deal), 850_000);
});

test('받을 돈은 수락 뒤부터 다 받기 전까지', () => {
  assert.equal(isReceivable({ ...base, stage: 'sent' }), false);
  assert.equal(isReceivable({ ...base, stage: 'confirmed' }), true);
  assert.equal(isReceivable({ ...base, stage: 'billing', payments: [{ amount: 800_000 }] }), false);
  assert.equal(isReceivable({ ...base, stage: 'canceled' }), false);
});

test('작업을 마친 거래는 남은 금액에 따라 완료와 청구를 오간다', () => {
  const cut = { ...base, deducted: [{ amount: 500_000 }], payments: [{ amount: 300_000 }] };
  assert.equal(settledStage({ ...cut, stage: 'billing' }), 'paid');
  assert.equal(settledStage({ ...cut, stage: 'paid', added: [{ amount: 10_000 }] }), 'billing');
  assert.equal(settledStage({ ...cut, stage: 'working' }), 'working');
});

test('한글 금액', () => {
  assert.equal(koreanAmount(176_000), '일십칠만육천');
  assert.equal(koreanAmount(550_000), '오십오만');
  assert.equal(koreanAmount(100_010_000), '일억일만');
  assert.equal(koreanAmount(0), '영');
  assert.throws(() => koreanAmount(-1), RangeError);
});

test('견적번호는 그날 마지막 번호 다음', () => {
  const deals = [{ no: 'Q-20261221-009' }, { no: 'Q-20261221-010' }, { no: 'Q-20261220-050' }];
  assert.equal(nextQuoteNo(deals, '2026-12-21'), 'Q-20261221-011');
  assert.equal(nextQuoteNo([], '2026-12-21'), 'Q-20261221-001');
});

test('날짜 표시', () => {
  assert.equal(weekday('2026-12-22'), '화');
  assert.equal(shortDate('2026-12-02', true), '12/2 (수)');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(timeLabel('00:30'), '오전 12:30');
  assert.equal(timeLabel('14:00'), '오후 2:00');
  assert.equal(stamp('2026-12-21T15:30:00Z'), '12/22 00:30');
  const cells = monthCells(2026, 12);
  assert.equal(cells.length % 7, 0);
  assert.equal(cells[2], '2026-12-01');
  assert.equal(cells.filter(Boolean).length, 31);
});

test('진행 칸', () => {
  assert.deepEqual(['draft', 'sent', 'confirmed', 'working', 'billing', 'paid'].map(currentStep), [0, 2, 2, 3, 4, 6]);
});
