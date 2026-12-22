import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dealToForm, emptyForm, estimateMessage, formAmounts, parseBusiness, parseDate, parseEstimate, parseWhole } from './estimate.ts';

const line = (name, quantity, unitPrice) => ({ name, quantity, unitPrice });
const form = (patch = {}) => ({
  ...emptyForm(),
  customerName: ' 김고객 ',
  lines: [line('', '1', '1,000,000')],
  vatMode: 'separate',
  ...patch,
});

test('금액·수량 글자', () => {
  for (const [text, want] of [['0', 0], ['1200', 1200], ['1,200', 1200], [' 1,000,000 ', 1_000_000], ['', null], ['  ', null]]) {
    assert.equal(parseWhole(text), want, text);
  }
  for (const bad of ['1,5', '1,0000', ',100', '100,', '1.5', '-1', '1e3', '0x10', '1 000', '만원', '9007199254740993']) {
    assert.equal(parseWhole(bad), undefined, bad);
  }
});

test('날짜 글자', () => {
  for (const text of ['2026-12-04', '20261204', '2026.12.4', '2026/12/4', ' 2026. 12. 4. ']) {
    assert.equal(parseDate(text), '2026-12-04', text);
  }
  assert.equal(parseDate(' '), null);
  assert.equal(parseDate('2028-02-29'), '2028-02-29');
  for (const bad of ['12-24', '12월 24일', '2026-02-29', '20261301', '2026-00-10', '2026124', '내일']) {
    assert.equal(parseDate(bad), undefined, bad);
  }
});

test('합계는 다 채웠을 때만 나온다', () => {
  assert.deepEqual(formAmounts(form()), { supply: 1_000_000, vat: 100_000, total: 1_100_000 });
  assert.equal(formAmounts(form({ vatMode: null })), null);
  assert.equal(formAmounts(form({ lines: [line('', '', '1000')] })), null);
  assert.equal(formAmounts(form({ lines: [line('', '1,5', '1000')] })), null);
});

test('견적 입력값 검사와 변환', () => {
  assert.deepEqual(parseEstimate(form(), '원문').input, {
    customerName: '김고객',
    jobName: '',
    workDate: null,
    address: '',
    lines: [{ name: '', quantity: 1, unitPrice: 1_000_000 }],
    vatMode: 'separate',
    sourceText: '원문',
  });
  const { input, errors } = parseEstimate({ ...emptyForm(), workDate: '12/24' }, '');
  assert.equal(input, null);
  assert.ok(errors.customerName && errors.workDate && errors.vatMode && errors.lines[0].quantity && errors.lines[0].unitPrice);
  assert.equal(errors.lines[0].name, undefined);
  const two = parseEstimate(form({ lines: [line('가', '1', '1'), line(' ', '1', '1')] }), '');
  assert.ok(two.errors.lines[1].name);
  const huge = parseEstimate(form({ lines: [line('', '9007199254740991', '2')] }), '');
  assert.equal(huge.input, null);
  assert.ok(huge.errors.total);
});

const deal = (patch) => ({ ...parseEstimate(form(patch), '원문').input, id: '1', steps: {}, viewedAt: null, dueDate: null });

test('고치기 화면에 넣었다 다시 읽어도 같다', () => {
  const saved = deal({ workDate: '20261224', lines: [line('촬영', '2', '50,000'), line('편집', '1', '0')] });
  const { input } = parseEstimate(dealToForm(saved), saved.sourceText);
  assert.deepEqual({ ...saved, ...input }, saved);
});

test('공유 글: 빈 칸은 빠지고 합계가 맞는다', () => {
  const business = { name: '한빛', phone: '010-1234-5678', account: '○○은행 1-2 한빛', businessNumber: '' };
  assert.equal(
    estimateMessage(deal({ jobName: '촬영' }), business),
    `[견적서]
받는 분: 김고객
작업: 촬영

- 촬영: 1 × 1,000,000원 = 1,000,000원

공급가액: 1,000,000원
부가세(별도): 100,000원
합계: 1,100,000원

보내는 사람: 한빛
연락처: 010-1234-5678
입금 계좌: ○○은행 1-2 한빛`,
  );
  assert.match(estimateMessage(deal({ vatMode: 'none' }), business), /부가세 미적용\n합계: 1,000,000원/);
});

test('사업자 정보', () => {
  const ok = { name: ' 한빛 ', phone: '010-1234-5678', account: '○○은행 1-2', businessNumber: '1234567890' };
  assert.deepEqual(parseBusiness(ok).info, { ...ok, name: '한빛', businessNumber: '123-45-67890' });
  assert.equal(parseBusiness({ ...ok, businessNumber: ' ' }).info.businessNumber, '');
  for (const bad of [{ name: ' ' }, { phone: '' }, { phone: '1234' }, { phone: 'abc12345678' }, { account: '' }, { businessNumber: '123' }]) {
    assert.equal(parseBusiness({ ...ok, ...bad }).info, null, JSON.stringify(bad));
  }
});
