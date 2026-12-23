import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateQuote, vatShares } from './calculateQuote.ts';

const MODES = ['separate', 'included', 'none'];
const one = (unitPrice, mode) => calculateQuote([{ quantity: 1, unitPrice }], mode);

test('세 부가세 방식', () => {
  const lines = [{ quantity: 2, unitPrice: 50_000 }, { quantity: 1, unitPrice: 10_000 }];
  assert.deepEqual(calculateQuote(lines, 'separate'), { supply: 110_000, vat: 11_000, total: 121_000 });
  assert.deepEqual(calculateQuote(lines, 'included'), { supply: 100_000, vat: 10_000, total: 110_000 });
  assert.deepEqual(calculateQuote(lines, 'none'), { supply: 110_000, vat: 0, total: 110_000 });
});

test('1원 단위 끝수는 버린다', () => {
  assert.deepEqual(one(10_009, 'separate'), { supply: 10_009, vat: 1_000, total: 11_009 });
  assert.deepEqual(one(10_000, 'included'), { supply: 9_091, vat: 909, total: 10_000 });
  // 줄별로 버리면 부가세가 0이 되는 견적
  assert.equal(calculateQuote([{ quantity: 1, unitPrice: 5 }, { quantity: 1, unitPrice: 5 }], 'separate').vat, 1);
});

test('부가세 포함: 공급가액+부가세가 입력 금액과 항상 같다', () => {
  for (const n of [...Array(20_000).keys(), Number.MAX_SAFE_INTEGER]) {
    const { supply, vat, total } = one(n, 'included');
    assert.equal(total, n);
    assert.equal(supply + vat, n);
    assert.equal(BigInt(vat), BigInt(n) / 11n);
  }
});

test('빈 견적은 0원', () => {
  for (const mode of MODES) assert.deepEqual(calculateQuote([], mode), { supply: 0, vat: 0, total: 0 });
});

test('잘못된 입력은 거부한다', () => {
  for (const bad of [-1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1, null, '1']) {
    for (const mode of MODES) {
      assert.throws(() => one(bad, mode), RangeError);
      assert.throws(() => calculateQuote([{ quantity: bad, unitPrice: 1 }], mode), RangeError);
    }
  }
  const max = Number.MAX_SAFE_INTEGER;
  assert.throws(() => calculateQuote([{ quantity: 2, unitPrice: max }], 'none'), RangeError);
  assert.throws(() => calculateQuote([{ quantity: 1, unitPrice: max }, { quantity: 1, unitPrice: 1 }], 'none'), RangeError);
  assert.throws(() => one(max, 'separate'), RangeError);
  assert.throws(() => calculateQuote([], 'other'), RangeError);
});

test('줄마다 나눈 부가세는 합계와 맞고 0원 줄에는 붙지 않는다', () => {
  const lines = [80_000, 80_000, 0].map((unitPrice) => ({ quantity: 1, unitPrice }));
  assert.deepEqual(vatShares(lines, 'included'), [7272, 7273, 0]);
  assert.deepEqual(vatShares(lines, 'separate'), [8000, 8000, 0]);
  assert.deepEqual(vatShares(lines, 'none'), [0, 0, 0]);
  assert.deepEqual(vatShares([], 'included'), []);
});
