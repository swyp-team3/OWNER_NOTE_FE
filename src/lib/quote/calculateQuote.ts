export type VatMode = 'separate' | 'included' | 'none'; // 별도 | 포함 | 미적용

/** vatMode는 이 품목만 견적과 다르게 고른 부가세(전체 6차 회의 12-30). 없으면 견적의 부가세를 따른다. */
export type QuoteLine = { quantity: number; unitPrice: number; vatMode?: VatMode };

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

/** 모든 품목의 부가세가 같으면 그 방식, 품목마다 다르면 null */
export function sharedVat(lines: readonly Pick<QuoteLine, 'vatMode'>[], vatMode: VatMode): VatMode | null {
  const modes = new Set(lines.map((line) => line.vatMode ?? vatMode));
  return modes.size > 1 ? null : ([...modes][0] ?? vatMode);
}

/** 견적에 부가세가 붙는 품목이 있는지와 그 방식. 추가 금액과 견적서 문구가 따른다. */
export const taxedVat = (lines: readonly Pick<QuoteLine, 'vatMode'>[], vatMode: VatMode): VatMode =>
  sharedVat(lines, vatMode) ?? lines.map((line) => line.vatMode ?? vatMode).find((mode) => mode !== 'none')!;

/** 견적서 줄마다 보여 줄 부가세. 반올림한 차이는 같은 방식의 금액이 있는 마지막 줄에 붙여 합계와 맞춘다. */
export function vatShares(lines: readonly QuoteLine[], vatMode: VatMode): number[] {
  const amounts = lines.map(lineAmount);
  const modes = lines.map((line) => line.vatMode ?? vatMode);
  const shares = amounts.map((amount, i) => totals(amount, modes[i]).vat);
  for (const mode of new Set(modes)) {
    const sum = (values: number[]) => values.reduce((n, value, i) => (modes[i] === mode ? n + value : n), 0);
    const last = amounts.findLastIndex((amount, i) => amount > 0 && modes[i] === mode);
    if (last >= 0) shares[last] += totals(sum(amounts), mode).vat - sum(shares);
  }
  return shares;
}

// 1원 미만은 반올림하고 수량은 소수 한 자리까지 받는다(기능명세서). 가정, 팀 확인 필요: 부가세는 줄별이 아니라 부가세 방식이 같은 품목의 합계에 한 번 계산한다.
export function calculateQuote(lines: readonly QuoteLine[], vatMode: VatMode): QuoteAmounts {
  let sum = 0;
  const sums = new Map<VatMode, number>([[vatMode, 0]]);
  lines.forEach((line, i) => {
    assertAmount(line.unitPrice, `${i + 1}번째 줄 단가`);
    if (Number.isInteger(line.quantity)) assertAmount(line.quantity, `${i + 1}번째 줄 수량`);
    else {
      const tenths = line.quantity * 10;
      if (typeof line.quantity !== 'number' || !(Math.abs(tenths - Math.round(tenths)) < 1e-6)) throw new RangeError(`${i + 1}번째 줄 수량: 소수 한 자리까지 쓸 수 있습니다`);
      assertAmount(Math.round(tenths) * line.unitPrice, `${i + 1}번째 줄 금액`);
    }
    const mode = line.vatMode ?? vatMode;
    sums.set(mode, (sums.get(mode) ?? 0) + lineAmount(line));
    sum += lineAmount(line);
    assertAmount(sum, `${i + 1}번째 줄까지의 합계`);
  });
  const all = { supply: 0, vat: 0, total: 0 };
  for (const [mode, amount] of sums) {
    const part = totals(amount, mode);
    all.supply += part.supply;
    all.vat += part.vat;
    all.total += part.total;
  }
  assertAmount(all.total, '합계');
  return all;
}

function totals(sum: number, vatMode: VatMode): QuoteAmounts {
  switch (vatMode) {
    case 'separate': {
      const vat = roundedShare(sum, 10);
      return { supply: sum, vat, total: sum + vat };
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
