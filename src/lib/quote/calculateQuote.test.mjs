import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateQuote, lineAmount, sharedVat, splitVat, taxedVat, vatShares } from './calculateQuote.ts';

const MODES = ['separate', 'included', 'none'];
const one = (unitPrice, mode) => calculateQuote([{ quantity: 1, unitPrice }], mode);

test('세 부가세 방식', () => {
  const lines = [{ quantity: 2, unitPrice: 50_000 }, { quantity: 1, unitPrice: 10_000 }];
  assert.deepEqual(calculateQuote(lines, 'separate'), { supply: 110_000, vat: 11_000, total: 121_000 });
  assert.deepEqual(calculateQuote(lines, 'included'), { supply: 100_000, vat: 10_000, total: 110_000 });
  assert.deepEqual(calculateQuote(lines, 'none'), { supply: 110_000, vat: 0, total: 110_000 });
});

test('부가세를 더한 금액에서 적은 공급가액을 그대로 되찾는다', () => {
  for (let n = 0; n <= 100_000; n++) {
    const { supply, vat, total } = one(n, 'separate');
    assert.deepEqual(splitVat(total, 'separate'), { supply, vat });
  }
});

test('1원 미만은 반올림한다', () => {
  assert.deepEqual(one(10_009, 'separate'), { supply: 10_009, vat: 1_001, total: 11_010 });
  assert.deepEqual(one(10_000, 'included'), { supply: 9_091, vat: 909, total: 10_000 });
  // 부가세는 품목마다 반올림해 더한다
  assert.deepEqual(calculateQuote([{ quantity: 1, unitPrice: 10_005 }, { quantity: 1, unitPrice: 10_005 }], 'separate'), { supply: 20_010, vat: 2_002, total: 22_012 });
});

test('부가세 포함: 공급가액+부가세가 입력 금액과 항상 같다', () => {
  for (const n of [...Array(20_000).keys(), Number.MAX_SAFE_INTEGER]) {
    const { supply, vat, total } = one(n, 'included');
    assert.equal(total, n);
    assert.equal(supply + vat, n);
    assert.equal(BigInt(vat), (BigInt(n) * 2n + 11n) / 22n);
  }
});

test('빈 견적은 0원', () => {
  for (const mode of MODES) assert.deepEqual(calculateQuote([], mode), { supply: 0, vat: 0, total: 0 });
});

test('잘못된 입력은 거부한다', () => {
  for (const bad of [-1, -0.5, NaN, Infinity, 1.25, Number.MAX_SAFE_INTEGER + 1, null, '1']) {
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
  assert.deepEqual(vatShares(lines, 'included'), [7273, 7273, 0]);
  assert.deepEqual(vatShares(lines, 'separate'), [8000, 8000, 0]);
  assert.deepEqual(vatShares(lines, 'none'), [0, 0, 0]);
  assert.deepEqual(vatShares([], 'included'), []);
});

test('품목마다 부가세가 달라도 품목별로 계산해 더한다', () => {
  const lines = [{ quantity: 1, unitPrice: 100_000 }, { quantity: 2, unitPrice: 55_000, vatMode: 'included' }, { quantity: 1, unitPrice: 30_000, vatMode: 'none' }];
  assert.deepEqual(calculateQuote(lines, 'separate'), { supply: 230_000, vat: 20_000, total: 250_000 });
  assert.deepEqual(vatShares(lines, 'separate'), [10_000, 10_000, 0]);
  assert.deepEqual([sharedVat(lines, 'separate'), taxedVat(lines, 'none')], [null, 'included']);
  assert.deepEqual([sharedVat([], 'none'), sharedVat([{ vatMode: 'included' }], 'none')], ['none', 'included']);
  const odd = [{ quantity: 1, unitPrice: 5 }, { quantity: 1, unitPrice: 5 }, { quantity: 1, unitPrice: 5, vatMode: 'none' }];
  assert.equal(vatShares(odd, 'separate').reduce((a, b) => a + b), calculateQuote(odd, 'separate').vat);
});

test('수량은 소수 한 자리까지 받는다', () => {
  assert.equal(lineAmount({ quantity: 12.5, unitPrice: 10_000 }), 125_000);
  assert.equal(lineAmount({ quantity: 0.3, unitPrice: 5 }), 2);
  assert.equal(calculateQuote([{ quantity: 1.1, unitPrice: 100_000 }], 'separate').total, 121_000);
  assert.throws(() => one(1.5, 'none'), RangeError); // 단가는 정수만
});

test('부가세 나누기: 와이어프레임 청구서 예시', () => {
  assert.deepEqual(splitVat(800_000, 'separate'), { supply: 727_273, vat: 72_727 });
  assert.deepEqual(splitVat(50_000, 'included'), { supply: 45_455, vat: 4_545 });
  assert.deepEqual(splitVat(50_000, 'none'), { supply: 50_000, vat: 0 });
});
