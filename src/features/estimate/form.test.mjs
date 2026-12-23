import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseQuoteText } from '../../lib/parse/parseQuoteText.ts';
import { businessErrors, emptyForm, formAmounts, formErrors, formatPhone, parsedToForm, readWon, retitle } from './form.ts';

test('말한 글이 견적 칸에 들어가고, 부가세 별도면 최종 금액이 달라진다', () => {
  const parsed = parseQuoteText('내일 오후 두 시에 김민수 고객님 댁 에어컨 두 대 청소 십육만 원', '2026-12-21');
  const form = parsedToForm(parsed, 'separate');
  assert.equal(form.customerName, '김민수');
  assert.equal(form.dueDate, '2026-12-22');
  assert.equal(form.spokenAmount, 160_000);
  assert.equal(formAmounts(form).total, 176_000);
  assert.equal(formErrors(form), null);
});

test('빠진 칸을 알려 준다', () => {
  const form = emptyForm('none');
  assert.deepEqual(Object.keys(formErrors(form)).filter((k) => formErrors(form)[k]), ['customerName', 'title', 'lines']);
  const noPrice = { ...form, customerName: '가', title: '나', lines: [{ name: '다', quantity: 1, unitPrice: null }] };
  assert.ok(formErrors(noPrice).lines);
  const huge = { ...noPrice, lines: [{ name: '다', quantity: 999, unitPrice: Number.MAX_SAFE_INTEGER }] };
  assert.ok(formErrors(huge).lines);
});

test('입력 칸 다듬기', () => {
  assert.equal(readWon('160,000'), 160_000);
  assert.equal(readWon(''), null);
  assert.equal(readWon('0'), 0);
  assert.equal(formatPhone('01098765432'), '010-9876-5432');
  assert.equal(formatPhone('0101'), '010-1');
  assert.equal(formatPhone('02-123-4567'), '02-123-4567');
});

test('내 정보 확인', () => {
  const ok = { name: '김사장 에어컨', phone: '010-1234-5678', bank: '국민', account: '123-456-789012', holder: '김사장', number: '' };
  assert.equal(businessErrors(ok), null);
  assert.ok(businessErrors({ ...ok, account: '' }).account);
  assert.ok(businessErrors({ ...ok, number: '123' }).number);
});

test('품목을 고치면 품목에서 따온 제목도 바뀌고, 따로 지은 제목은 그대로다', () => {
  const line = (name, quantity = 1) => ({ name, quantity, unitPrice: 1 });
  assert.equal(retitle('가서 에어컨 청소', line('가서 에어컨 청소'), line('에어컨 청소')), '에어컨 청소');
  assert.equal(retitle('에어컨 청소 2대', line('에어컨 청소', 2), line('에어컨 세척', 3)), '에어컨 세척 3대');
  assert.equal(retitle('도배 외 1건', line('도배'), line('벽지')), '벽지 외 1건');
  assert.equal(retitle('민수네 거실', line('도배'), line('벽지')), '민수네 거실');
});
