export type VatMode = 'separate' | 'included' | 'none'; // 별도 | 포함 | 미적용

export type QuoteLine = { quantity: number; unitPrice: number };

export type QuoteAmounts = { supply: number; vat: number; total: number };

function assertAmount(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label}: 0 이상의 안전한 정수여야 합니다 (받은 값: ${value})`);
  }
}

/** 나누어 반올림한다. 큰 금액에서도 어긋나지 않게 나머지로 셈한다. */
function roundedShare(amount: number, divisor: number): number {
  const rest = amount % divisor;
  return (amount - rest) / divisor + (rest * 2 >= divisor ? 1 : 0);
}

/** 한 줄 금액 = 수량 × 단가. 수량은 소수 한 자리까지 받고, 1원보다 작으면 반올림한다. */
export function lineAmount({ quantity, unitPrice }: QuoteLine): number {
  return Number.isInteger(quantity) ? quantity * unitPrice : roundedShare(Math.round(quantity * 10) * unitPrice, 10);
}

/** 부가세가 들어간 금액을 공급가액과 세액으로 나눈다. */
export function splitVat(amount: number, vatMode: VatMode): { supply: number; vat: number } {
  const vat = vatMode === 'none' ? 0 : roundedShare(amount, 11);
  return { supply: amount - vat, vat };
}

/** 견적서 줄마다 보여 줄 부가세. 반올림한 차이는 금액이 있는 마지막 줄에 붙여 합계와 맞춘다. */
export function vatShares(lines: readonly QuoteLine[], vatMode: VatMode): number[] {
  const amounts = lines.map(lineAmount);
  const shares = amounts.map((amount) => calculateQuote([{ quantity: 1, unitPrice: amount }], vatMode).vat);
  const last = amounts.findLastIndex((amount) => amount > 0);
  if (last >= 0) shares[last] += calculateQuote(lines, vatMode).vat - shares.reduce((n, share) => n + share, 0);
  return shares;
}

// 1원 미만은 반올림하고 수량은 소수 한 자리까지 받는다(기능명세서). 가정, 팀 확인 필요: 부가세는 줄별이 아니라 견적 합계에 한 번 계산한다.
export function calculateQuote(lines: readonly QuoteLine[], vatMode: VatMode): QuoteAmounts {
  let sum = 0;
  lines.forEach((line, i) => {
    assertAmount(line.unitPrice, `${i + 1}번째 줄 단가`);
    if (Number.isInteger(line.quantity)) assertAmount(line.quantity, `${i + 1}번째 줄 수량`);
    else {
      const tenths = line.quantity * 10;
      if (typeof line.quantity !== 'number' || !(Math.abs(tenths - Math.round(tenths)) < 1e-6)) throw new RangeError(`${i + 1}번째 줄 수량: 소수 한 자리까지 쓸 수 있습니다`);
      assertAmount(Math.round(tenths) * line.unitPrice, `${i + 1}번째 줄 금액`);
    }
    sum += lineAmount(line);
    assertAmount(sum, `${i + 1}번째 줄까지의 합계`);
  });

  switch (vatMode) {
    case 'separate': {
      const vat = roundedShare(sum, 10);
      const total = sum + vat;
      assertAmount(total, '합계');
      return { supply: sum, vat, total };
    }
    case 'included': {
      const vat = roundedShare(sum, 11);
      return { supply: sum - vat, vat, total: sum };
    }
    case 'none':
      return { supply: sum, vat: 0, total: sum };
    default:
      throw new RangeError(`알 수 없는 부가세 방식: ${String(vatMode)}`);
  }
}
