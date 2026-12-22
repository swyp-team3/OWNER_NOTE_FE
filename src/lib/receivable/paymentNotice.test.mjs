import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paymentNotice } from './paymentNotice.ts';

const base = {
  customerName: '김고객',
  jobName: '홈페이지 제작',
  remaining: 1_250_000,
  dueDate: '2027-01-05',
  account: '예시은행 000-000 예금주',
  quoteUrl: 'https://example.com/q/1',
};

test('여섯 값이 모두 들어간다', () => {
  assert.equal(
    paymentNotice(base),
    '김고객님, 안녕하세요.\n홈페이지 제작 입금 안내드립니다.\n\n남은 금액: 1,250,000원\n입금 예정일: 1월 5일\n입금 계좌: 예시은행 000-000 예금주\n견적서: https://example.com/q/1\n\n이미 입금하셨다면 알려 주세요. 감사합니다.',
  );
});

test('예정일·계좌가 없으면 그 줄만 빠진다', () => {
  const text = paymentNotice({ ...base, remaining: 900, dueDate: null, account: null });
  assert.match(text, /남은 금액: 900원\n견적서:/);
  assert.doesNotMatch(text, /예정일|계좌|null|undefined|NaN/);
});

test('견적서 링크가 없으면 그 줄만 빠진다', () => {
  assert.doesNotMatch(paymentNotice({ ...base, quoteUrl: null }), /견적서|null/);
});

test('받을 돈이 없으면 만들지 않는다', () => {
  for (const remaining of [0, -1, 1.5, NaN]) assert.throws(() => paymentNotice({ ...base, remaining }), RangeError);
});
