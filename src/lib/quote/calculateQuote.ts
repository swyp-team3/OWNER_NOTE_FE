export type VatMode = 'separate' | 'included' | 'none'; // 별도 | 포함 | 미적용

export type QuoteLine = { quantity: number; unitPrice: number };

export type QuoteAmounts = { supply: number; vat: number; total: number };

function assertAmount(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label}: 0 이상의 안전한 정수여야 합니다 (받은 값: ${value})`);
  }
}

/** 견적서 줄마다 보여 줄 부가세. 버린 우수리는 금액이 있는 마지막 줄에 붙여 합계와 맞춘다. */
export function vatShares(lines: readonly QuoteLine[], vatMode: VatMode): number[] {
  const amounts = lines.map((line) => line.quantity * line.unitPrice);
  const shares = amounts.map((amount) => calculateQuote([{ quantity: 1, unitPrice: amount }], vatMode).vat);
  const last = amounts.findLastIndex((amount) => amount > 0);
  if (last >= 0) shares[last] += calculateQuote(lines, vatMode).vat - shares.reduce((n, share) => n + share, 0);
  return shares;
}

// 가정, 팀 확인 필요: 부가세는 줄별이 아니라 견적 합계에 한 번 계산하고 1원 미만은 버린다. 수량은 정수만 받고, 수량·단가 0은 허용한다.
export function calculateQuote(lines: readonly QuoteLine[], vatMode: VatMode): QuoteAmounts {
  let sum = 0;
  lines.forEach(({ quantity, unitPrice }, i) => {
    assertAmount(quantity, `${i + 1}번째 줄 수량`);
    assertAmount(unitPrice, `${i + 1}번째 줄 단가`);
    sum += quantity * unitPrice;
    assertAmount(sum, `${i + 1}번째 줄까지의 합계`);
  });

  switch (vatMode) {
    case 'separate': {
      const vat = Math.floor(sum / 10);
      const total = sum + vat;
      assertAmount(total, '합계');
      return { supply: sum, vat, total };
    }
    case 'included': {
      const vat = Math.floor(sum / 11);
      return { supply: sum - vat, vat, total: sum };
    }
    case 'none':
      return { supply: sum, vat: 0, total: sum };
    default:
      throw new RangeError(`알 수 없는 부가세 방식: ${String(vatMode)}`);
  }
}
