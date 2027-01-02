import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, addMonths, monthCells, shortDate, stamp, weekday, weekEnd } from './date.ts';
import { adjustmentLine, chargedTotal, currentStep, dealName, depositDue, fullName, isPrepaid, isReceivable, koreanAmount, lastPaidDate, nextBillNo, nextQuoteNo, paidLabel, remaining, settledStage, statusLabel, STATUSES, needsAccept, dealMonth, reviseQuote, changeDeal, isToday } from './deal.ts';
import { calculateQuote } from '../quote/calculateQuote.ts';

const base = { lines: [{ name: '간판', quantity: 1, unitPrice: 800_000 }], vatMode: 'none', added: [], deducted: [], payments: [] };

test('남은 금액: 와이어프레임 16번 예시(80만 + 5만 - 계약금 30만 = 55만)', () => {
  const deal = { ...base, added: [{ amount: 50_000 }], payments: [{ amount: 300_000 }] };
  assert.equal(remaining(deal), 550_000);
  assert.equal(chargedTotal(deal), 850_000);
});

test('받을 돈은 작업 완료부터 다 받기 전까지', () => {
  for (const stage of ['sent', 'confirmed', 'working']) assert.equal(isReceivable({ ...base, stage }), false);
  assert.equal(isReceivable({ ...base, stage: 'done' }), true);
  assert.equal(isReceivable({ ...base, stage: 'billing' }), true);
  assert.equal(isReceivable({ ...base, stage: 'billing', payments: [{ amount: 800_000 }] }), false);
});

test('작업을 마친 거래는 남은 금액에 따라 완료와 청구를 오간다', () => {
  const cut = { ...base, deducted: [{ amount: 500_000 }], payments: [{ amount: 300_000 }] };
  assert.equal(settledStage({ ...cut, stage: 'billing' }), 'paid');
  assert.equal(settledStage({ ...cut, stage: 'done' }), 'paid');
  const more = { ...cut, stage: 'paid', added: [{ amount: 10_000 }] };
  assert.equal(settledStage(more), 'done');
  assert.equal(settledStage({ ...more, billedAt: 'x' }), 'billing');
  assert.equal(settledStage({ ...more, skippedAt: 'x' }), 'billing');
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
  assert.equal(nextBillNo([{ billNo: 'B-20261221-002' }, {}, { billNo: 'B-20261220-009' }], '2026-12-21'), 'B-20261221-003');
  assert.equal(lastPaidDate({ payments: [{ date: '2026-12-22' }, { date: '2026-12-18' }] }), '2026-12-22');
});

test('날짜 표시', () => {
  assert.equal(weekday('2026-12-22'), '화');
  assert.equal(shortDate('2026-12-02', true), '12/2 (수)');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(stamp('2026-12-21T15:30:00Z'), '12/22 00:30');
  const cells = monthCells(2026, 12);
  assert.equal(cells.length % 7, 0);
  assert.equal(cells[2], '2026-12-01');
  assert.equal(cells.filter(Boolean).length, 31);
});

test('진행 칸', () => {
  assert.deepEqual(['draft', 'sent', 'confirmed', 'working', 'done', 'billing', 'paid'].map(currentStep), [0, 2, 2, 3, 4, 5, 6]);
});

test('계약금: 기능명세서 예시(176,000원)', () => {
  const due = (kind, amount = 0) => depositDue({ kind, amount }, 176_000);
  assert.deepEqual([due('none'), due('30'), due('50'), due('all'), due('custom', 10_000)], [0, 52_800, 88_000, 176_000, 10_000]);
  assert.equal(depositDue({ kind: '30', amount: 0 }, 5), 2);
});

test('거래 상태는 8가지이고, 고객 이름이 없으면 제목만 보인다', () => {
  const labels = ['sent', 'confirmed', 'working', 'done', 'billing', 'paid'].map((stage) => statusLabel({ stage, viewedAt: null }));
  assert.deepEqual(new Set([...labels, statusLabel({ stage: 'sent', viewedAt: 'x' })]), new Set(STATUSES));
  const who = { customerName: '이준호', customerType: 'business', company: '○○카페', title: '간판' };
  assert.equal(dealName(who), '이준호(○○카페) · 간판');
  assert.equal(fullName({ ...who, customerType: 'person' }), '이준호');
  assert.equal(dealName({ ...who, customerName: '', company: '' }), '간판');
});

test('이번 주는 일요일까지', () => {
  assert.deepEqual(['2026-12-21', '2026-12-26', '2026-12-27', '2026-12-28'].map(weekEnd), ['2026-12-27', '2026-12-27', '2026-12-27', '2027-01-03']);
});

test('받은 돈 표시: 계약금보다 적으면 일부 받음', () => {
  const label = (deposit, ...amounts) =>
    paidLabel({ lines: [{ quantity: 1, unitPrice: 800_000 }], vatMode: 'none', added: [], deducted: [], deposit, payments: amounts.map((amount, i) => ({ amount, deposit: i === 0 })) });
  const deposit = { kind: 'custom', amount: 300_000 };
  assert.deepEqual(
    [label(deposit), label(deposit, 200_000), label(deposit, 200_000, 100_000), label(deposit, 300_000), label(deposit, 300_000, 100_000), label(deposit, 800_000)],
    [null, '계약금 일부 받음', '계약금 받음', '계약금 받음', '일부 받음', '모두 받음'],
  );
});

test('작업을 마친 뒤에 받은 돈이 있으면 선불이 아니다', () => {
  const deal = { stage: 'paid', billedAt: null, skippedAt: null, doneAt: '2026-12-20T09:00:00Z', payments: [{ date: '2026-12-18' }], deducted: [] };
  assert.equal(isPrepaid(deal), true);
  assert.equal(isPrepaid({ ...deal, payments: [...deal.payments, { date: '2026-12-22' }] }), false);
  assert.equal(isPrepaid({ ...deal, skippedAt: 'x' }), false);
  assert.equal(isPrepaid({ ...deal, payments: [], deducted: [{ amount: 1 }] }), false);
  assert.equal(isPrepaid({ ...deal, stage: 'done' }), false);
});

test('보낸 견적을 고치면 수락이 취소되고, 작업 전이면 보냄으로 돌아간다', () => {
  const at = '2026-12-31T03:00:00.000Z';
  const deal = { stage: 'confirmed', viewedAt: 'v', viewCount: 2, acceptedAt: 'a', acceptedBy: 'customer', revisedAt: null };
  const revise = (values) => ({ ...deal, ...values, ...reviseQuote({ ...deal, ...values }, at) });
  assert.deepEqual(revise({}), { stage: 'sent', viewedAt: null, viewCount: 0, acceptedAt: null, acceptedBy: null, revisedAt: at });
  assert.equal(statusLabel(revise({})), '보냄');
  assert.equal(needsAccept(revise({})), false);
  for (const stage of ['working', 'done']) {
    assert.equal(revise({ stage }).stage, stage);
    assert.equal(revise({ stage }).viewedAt, null);
    assert.equal(needsAccept({ ...deal, stage }), false);
    assert.equal(needsAccept(revise({ stage })), true);
  }
  assert.equal(needsAccept({ stage: 'billing', acceptedAt: null }), false);
  // 고객이 아직 열지 않은 견적은 처음 보낸 것처럼 둔다.
  assert.equal(revise({ stage: 'sent', viewedAt: null, acceptedAt: null }).revisedAt, null);
});

test('견적 목록의 달: 처음 보낸 날의 서울 날짜, 아직 보내지 않았으면 이번 달', () => {
  assert.equal(dealMonth({ sentAt: '2026-11-30T14:59:00Z' }, '2026-12'), '2026-11');
  assert.equal(dealMonth({ sentAt: '2026-11-30T15:00:00Z' }, '2026-12'), '2026-12');
  assert.equal(dealMonth({ sentAt: null }, '2027-01'), '2027-01');
  assert.deepEqual([addMonths('2026-12', 1), addMonths('2026-01', -1)], ['2027-01', '2025-12']);
});

test('상태가 바뀐 시각은 상태가 바뀔 때만 움직인다', () => {
  const deal = { ...base, stage: 'sent', viewedAt: null, changedAt: 'a' };
  assert.equal(changeDeal(deal, { title: '고침' }, 'b').changedAt, 'a');
  assert.equal(changeDeal({ ...deal, stage: 'working' }, { payments: [{ amount: 1 }], stage: 'working' }, 'b').changedAt, 'a');
  assert.equal(changeDeal(deal, { viewedAt: 'b' }, 'b').changedAt, 'b'); // 보냄에서 고객 열람으로
  assert.equal(changeDeal(deal, { stage: 'confirmed' }, 'b').changedAt, 'b');
  assert.equal(changeDeal({ ...deal, stage: 'paid', changedAt: 'b' }, { stage: 'billing', changedAt: 'a' }, 'c').changedAt, 'a'); // 되돌리기
});

test('오늘 처리할 거래는 작업일이나 입금 예정일이 오늘인 거래만', () => {
  const [today, past] = ['2027-01-01', '2026-12-31'];
  for (const [stage, workDate, dueDate, want] of [
    ['working', today, null, true], ['working', past, today, false], ['confirmed', today, today, false],
    ['done', past, today, true], ['billing', null, today, true], ['billing', today, past, false], ['paid', today, today, false],
  ]) assert.equal(isToday({ stage, workDate, dueDate }, today), want, `${stage} ${workDate} ${dueDate}`);
});

test('청구할 금액은 항목마다 부가세까지 계산해 더하고 뺀다 (기능명세서 청구서 보내기의 예)', () => {
  const base = { lines: [{ name: '간판', unit: '식', quantity: 1, unitPrice: 800_000 }], vatMode: 'included', added: [], deducted: [], payments: [{ amount: 300_000, date: '2026-12-10', method: '계좌이체', deposit: true }] };
  const item = (vatMode) => {
    const line = { quantity: 1, unit: '식', unitPrice: 50_000, vatMode };
    return [{ name: '배선', note: '', amount: calculateQuote([line], vatMode).total, line }];
  };
  assert.equal(remaining(base), 500_000);
  assert.deepEqual(['included', 'none', 'separate'].map((vat) => remaining({ ...base, added: item(vat) })), [550_000, 550_000, 555_000]);
  assert.deepEqual(['included', 'none', 'separate'].map((vat) => remaining({ ...base, deducted: item(vat) })), [450_000, 450_000, 445_000]);
});

test('금액만 적던 때의 추가 금액도 한 줄로 읽고, 다시 계산해도 금액이 같다', () => {
  const old = (amount, vatMode, vatIncluded) => adjustmentLine({ lines: [], vatMode }, { name: '부품', note: '', amount, vatIncluded });
  assert.deepEqual(old(50_000, 'separate'), { quantity: 1, unit: '', unitPrice: 50_000, vatMode: 'included' });
  assert.deepEqual(old(50_000, 'none', false), { quantity: 1, unit: '', unitPrice: 50_000, vatMode: 'none' });
  for (const typed of [50_000, 12_345, 5, 99]) {
    const amount = calculateQuote([{ quantity: 1, unitPrice: typed }], 'separate').total;
    assert.deepEqual(old(amount, 'separate', false), { quantity: 1, unit: '', unitPrice: typed, vatMode: 'separate' });
  }
});
