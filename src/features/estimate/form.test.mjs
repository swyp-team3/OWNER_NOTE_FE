import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseQuoteText } from '../../lib/parse/parseQuoteText.ts';
import { businessErrors, dealToForm, depositSplit, emptyForm, followDue, formAmounts, formErrors, fillCustomer, fillSavedPrices, formatPhone, missingBusiness, nothingFound, parsedToForm, readWon, retitle } from './form.ts';

test('말한 글이 견적 칸에 들어가고, 부가세 별도면 최종 금액이 달라진다', () => {
  const parsed = parseQuoteText('내일 오후 두 시에 김민수 고객님 댁 에어컨 두 대 청소 십육만 원', '2026-12-21');
  const form = parsedToForm(parsed, 'separate');
  assert.equal(form.customerName, '김민수');
  assert.equal(form.dueDate, null); // 말하지 않은 입금 예정일은 비워 둔다
  assert.equal(form.spokenAmount, 160_000);
  assert.equal(formAmounts(form).total, 176_000);
  assert.equal(formErrors(form), null);
});

test('말한 계약금과 부가세만 넣고, 말하지 않았으면 기본값을 둔다', () => {
  const make = (text) => parsedToForm(parseQuoteText(text, '2026-12-21'), 'none');
  const said = make('도배 100만원 부가세 별도, 계약금 30만원');
  assert.deepEqual([said.deposit, said.vatMode, formErrors(said)], [{ kind: 'custom', amount: 300_000 }, 'separate', null]);
  assert.deepEqual([make('도배 100만원').deposit.kind, make('도배 100만원').vatMode], ['none', 'none']);
});

test('고객·작업·금액이 모두 빈칸이면 정리 실패다', () => {
  const failed = (text) => nothingFound(parseQuoteText(text, '2026-12-21'));
  for (const text of ['', '2대 부탁드려요', '안녕하세요 두 개요', '내일 2시에 봬요']) assert.equal(failed(text), true, text);
  for (const text of ['김민수 고객님 2대 부탁드려요', '에어컨 2대 부탁드려요', '십만 원이요']) assert.equal(failed(text), false, text);
});

test('금액을 말하지 않은 품목에만 저장된 단가를 넣는다', () => {
  const make = (text) => fillSavedPrices(parsedToForm(parseQuoteText(text, '2026-12-21'), 'separate'), [{ name: '에어컨청소', unitPrice: 80_000 }], text);
  assert.deepEqual(make('김민수 고객님 댁 에어컨 청소 두 대').lines, [{ name: '에어컨 청소', quantity: 2, unitPrice: 80_000, unit: '' }]);
  assert.equal(formAmounts(make('김민수 고객님 댁 에어컨 청소 두 대 십만 원')).supply, 100_000);
  assert.equal(make('에어컨 청소 두 대 10만~15만원').lines[0].unitPrice, null);
  assert.equal(make('보일러 점검 한 대').lines[0].unitPrice, null);
});

test('정해 둔 고객은 글에 없는 칸만 채우고, 다른 이름을 말하면 글을 따른다', () => {
  const given = { customerName: '김민수', phone: '010-9876-5432', address: '강남', customerType: 'business' };
  const make = (values) => fillCustomer({ ...emptyForm('none'), ...values }, given);
  assert.deepEqual([make({}).customerName, make({}).phone, make({}).customerType], ['김민수', '010-9876-5432', 'business']);
  assert.equal(make({ customerName: '김민수', address: '송파' }).address, '송파');
  assert.equal(make({ customerName: '박지영' }).phone, '');
});

test('빠진 칸을 알려 준다', () => {
  const form = emptyForm('none');
  assert.deepEqual(Object.keys(formErrors(form)).filter((k) => formErrors(form)[k]), ['title', 'lines']);
  const noPrice = { ...form, title: '나', lines: [{ name: '다', quantity: 1, unitPrice: null }] };
  assert.ok(formErrors(noPrice).lines);
  const free = { ...noPrice, lines: [{ name: '다', quantity: 1, unit: '', unitPrice: 0 }] };
  assert.equal(formErrors(free), null); // 고객 정보가 없어도, 0원이어도 된다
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
  const ok = { name: '김사장 에어컨', ceo: '김사장', address: '서울', bizType: '서비스', bizItem: '에어컨 청소', phone: '010-1234-5678', bank: '국민', account: '123-456-789012', holder: '김사장', number: '' };
  assert.equal(businessErrors(ok), null);
  assert.ok(businessErrors({ ...ok, account: '' }).account);
  assert.ok(businessErrors({ ...ok, number: '123' }).number);
  assert.deepEqual(missingBusiness(ok), []);
  assert.deepEqual(missingBusiness({ ...ok, bizType: '', bizItem: '' }), []); // 업태·종목은 선택(12-30)
  assert.deepEqual(missingBusiness({ ...ok, ceo: '', holder: ' ' }), ['대표자', '계좌']);
  assert.deepEqual(missingBusiness(null), ['상호명', '대표자', '주소', '연락처', '계좌']);
});

test('품목을 고치면 품목에서 따온 제목도 바뀌고, 따로 지은 제목은 그대로다', () => {
  const line = (name, quantity = 1) => ({ name, quantity, unitPrice: 1 });
  assert.equal(retitle('가서 에어컨 청소', line('가서 에어컨 청소'), line('에어컨 청소')), '에어컨 청소');
  assert.equal(retitle('에어컨 청소 2대', line('에어컨 청소', 2), line('에어컨 세척', 3)), '에어컨 세척 3대');
  assert.equal(retitle('도배 외 1건', line('도배'), line('벽지')), '벽지 외 1건');
  assert.equal(retitle('도배 외 1건', line('도배'), line('가'.repeat(200))).length, 100);
  assert.equal(retitle('민수네 거실', line('도배'), line('벽지')), '민수네 거실');
});

test('계약금은 최종 금액보다 클 수 없고, 계약금과 잔금을 더하면 합계다', () => {
  const form = { ...emptyForm('separate'), title: '나', lines: [{ name: '다', quantity: 1, unit: '', unitPrice: 160_000 }] };
  const custom = (amount) => formErrors({ ...form, deposit: { kind: 'custom', amount } });
  assert.equal(custom(176_000), null);
  assert.ok(custom(176_001).deposit);
  assert.ok(custom(0).deposit);
  assert.deepEqual(depositSplit({ kind: '30', amount: 0 }, 176_000), { before: 52_800, after: 123_200 });
  assert.equal(depositSplit({ kind: 'none', amount: 0 }, 176_000), null);
  assert.deepEqual(depositSplit({ kind: '50', amount: 0 }, 5), { before: 3, after: 2 });
});

test('입금 예정일은 작업 당일로 둔 때만 작업일을 따라가고, 지난 날짜로 채우지 않는다', () => {
  assert.equal(followDue(null, null, '2026-12-22', '2026-12-21'), '2026-12-22');
  assert.equal(followDue(null, null, '2026-12-20', '2026-12-21'), null);
  assert.equal(followDue('2026-12-22', '2026-12-22', '2026-12-30', '2026-12-21'), '2026-12-30');
  assert.equal(followDue('2026-12-25', '2026-12-22', '2026-12-30', '2026-12-21'), '2026-12-25');
  assert.equal(followDue(null, '2026-12-22', '2026-12-30', '2026-12-21'), null);
  assert.equal(readWon('9007199254740991'), 9_007_199_254);
});

test('작성 중인 견적은 금액이 빈 품목까지 쓰던 그대로 이어 쓴다', () => {
  const form = { ...emptyForm('none'), customerName: '김민수', vagueTime: '2:00', lines: [{ name: '에어컨 청소', quantity: 2, unit: '대', unitPrice: null }] };
  assert.deepEqual(dealToForm({ id: 'a1', lines: [], form }), { ...form, dealId: 'a1' });
});
