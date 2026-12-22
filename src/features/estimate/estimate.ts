import { dealTotal, formatWon, type Deal } from '../../lib/deal/deal.ts';
import { calculateQuote, type QuoteAmounts, type VatMode } from '../../lib/quote/calculateQuote.ts';
import type { BusinessInfo, DealInput } from '../../store/useDeals.ts';

export const VAT_LABEL: Record<VatMode, string> = { separate: '별도', included: '포함', none: '미적용' };

export type LineForm = { name: string; quantity: string; unitPrice: string };
export type EstimateForm = {
  customerName: string;
  jobName: string;
  workDate: string;
  address: string;
  lines: LineForm[];
  vatMode: VatMode | null;
};
export type LineErrors = Partial<Record<keyof LineForm, string>>;
export type EstimateErrors = {
  customerName?: string;
  workDate?: string;
  vatMode?: string;
  total?: string;
  lines: LineErrors[];
};

export const emptyLine = (): LineForm => ({ name: '', quantity: '', unitPrice: '' });

export const emptyForm = (): EstimateForm => ({
  customerName: '',
  jobName: '',
  workDate: '',
  address: '',
  lines: [emptyLine()],
  vatMode: null,
});

// 빈 칸은 null, 잘못된 값은 undefined. '1,5'를 15로 읽지 않도록 쉼표는 세 자리마다 있을 때만 받는다.
export function parseWhole(text: string): number | null | undefined {
  const value = text.trim();
  if (value === '') return null;
  if (!/^(\d+|\d{1,3}(,\d{3})+)$/.test(value)) return undefined;
  const number = Number(value.replace(/,/g, ''));
  return Number.isSafeInteger(number) ? number : undefined;
}

// 빈 칸은 null, 잘못된 값은 undefined. 연도가 없으면 짐작하지 않고 잘못된 값으로 본다.
export function parseDate(text: string): string | null | undefined {
  const value = text.trim();
  if (value === '') return null;
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value) ?? /^(\d{4})[-./] ?(\d{1,2})[-./] ?(\d{1,2})\.?$/.exec(value);
  if (!match) return undefined;
  const iso = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === iso ? iso : undefined;
}

export function formAmounts(form: Pick<EstimateForm, 'lines' | 'vatMode'>): QuoteAmounts | null {
  if (form.vatMode === null) return null;
  const lines = [];
  for (const line of form.lines) {
    const quantity = parseWhole(line.quantity);
    const unitPrice = parseWhole(line.unitPrice);
    if (quantity == null || unitPrice == null) return null;
    lines.push({ quantity, unitPrice });
  }
  try {
    return calculateQuote(lines, form.vatMode);
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}

function wholeError(text: string, blank: string): string | undefined {
  const value = parseWhole(text);
  if (value === null) return blank;
  return value === undefined ? '0 이상의 숫자만 넣어 주세요. 소수는 넣을 수 없어요.' : undefined;
}

// 가정, 팀 확인 필요: 고객명·수량·단가·부가세 방식은 꼭 넣고, 품목이 둘 이상이면 품목 이름도 넣는다. 나머지는 비워도 된다.
export function parseEstimate(
  form: EstimateForm,
  sourceText: string,
): { input: DealInput; errors: null } | { input: null; errors: EstimateErrors } {
  const workDate = parseDate(form.workDate);
  const amounts = formAmounts(form);
  const errors: EstimateErrors = {
    customerName: form.customerName.trim() ? undefined : '고객 이름을 넣어 주세요.',
    workDate: workDate === undefined ? '날짜를 확인해 주세요. 예: 20261224' : undefined,
    vatMode: form.vatMode === null ? '부가세 방식을 골라 주세요.' : undefined,
    lines: form.lines.map((line) => ({
      name: form.lines.length > 1 && !line.name.trim() ? '품목 이름을 넣어 주세요.' : undefined,
      quantity: wholeError(line.quantity, '수량을 넣어 주세요.'),
      unitPrice: wholeError(line.unitPrice, '금액을 넣어 주세요.'),
    })),
  };
  const hasFieldError =
    errors.customerName || errors.workDate || errors.vatMode || errors.lines.some((l) => l.name || l.quantity || l.unitPrice);
  if (!hasFieldError && !amounts) errors.total = '합계가 너무 커요. 수량과 금액을 확인해 주세요.';

  if (hasFieldError || !amounts || workDate === undefined || form.vatMode === null) return { input: null, errors };
  return {
    errors: null,
    input: {
      customerName: form.customerName.trim(),
      jobName: form.jobName.trim(),
      workDate,
      address: form.address.trim(),
      lines: form.lines.map((line) => ({
        name: line.name.trim(),
        quantity: parseWhole(line.quantity)!,
        unitPrice: parseWhole(line.unitPrice)!,
      })),
      vatMode: form.vatMode,
      sourceText,
    },
  };
}

export function dealToForm(deal: Deal): EstimateForm {
  return {
    customerName: deal.customerName,
    jobName: deal.jobName,
    workDate: deal.workDate ?? '',
    address: deal.address,
    lines: deal.lines.map(({ name, quantity, unitPrice }) => ({
      name,
      quantity: String(quantity),
      unitPrice: String(unitPrice),
    })),
    vatMode: deal.vatMode,
  };
}

export function lineName(deal: Pick<Deal, 'jobName'>, line: { name: string }): string {
  return line.name || deal.jobName || '작업 금액';
}

export function estimateMessage(deal: Deal, business: BusinessInfo): string {
  const { supply, vat } = calculateQuote(deal.lines, deal.vatMode);
  const blocks = [
    [
      '[견적서]',
      `받는 분: ${deal.customerName}`,
      deal.jobName && `작업: ${deal.jobName}`,
      deal.workDate && `작업일: ${deal.workDate}`,
      deal.address && `주소: ${deal.address}`,
    ],
    deal.lines.map(
      (line) =>
        `- ${lineName(deal, line)}: ${line.quantity} × ${formatWon(line.unitPrice)} = ${formatWon(line.quantity * line.unitPrice)}`,
    ),
    [
      ...(deal.vatMode === 'none'
        ? ['부가세 미적용']
        : [`공급가액: ${formatWon(supply)}`, `부가세(${VAT_LABEL[deal.vatMode]}): ${formatWon(vat)}`]),
      `합계: ${formatWon(dealTotal(deal))}`,
    ],
    [
      `보내는 사람: ${business.name}`,
      `연락처: ${business.phone}`,
      business.businessNumber && `사업자등록번호: ${business.businessNumber}`,
      `입금 계좌: ${business.account}`,
    ],
  ];
  return blocks.map((lines) => lines.filter(Boolean).join('\n')).join('\n\n');
}

export type BusinessErrors = Partial<Record<keyof BusinessInfo, string>>;

export function parseBusiness(
  form: BusinessInfo,
): { info: BusinessInfo; errors: null } | { info: null; errors: BusinessErrors } {
  const phone = form.phone.trim();
  const phoneDigits = phone.replace(/\D/g, '').length;
  const numberDigits = form.businessNumber.replace(/[-\s]/g, '');
  const phoneOk = /^[\d\s()+-]+$/.test(phone) && phoneDigits >= 8 && phoneDigits <= 15;
  const errors: BusinessErrors = {
    name: form.name.trim() ? undefined : '이름이나 상호명을 넣어 주세요.',
    phone: phoneOk ? undefined : phone ? '전화번호를 확인해 주세요.' : '연락처를 넣어 주세요.',
    account: form.account.trim() ? undefined : '입금 계좌를 넣어 주세요.',
    businessNumber: /^(\d{10})?$/.test(numberDigits) ? undefined : '사업자등록번호는 숫자 10자리예요.',
  };
  if (Object.values(errors).some(Boolean)) return { info: null, errors };
  return {
    errors: null,
    info: {
      name: form.name.trim(),
      phone,
      account: form.account.trim(),
      businessNumber: numberDigits.replace(/^(\d{3})(\d{2})(\d{5})$/, '$1-$2-$3'),
    },
  };
}
