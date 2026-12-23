import type { Deal, DealLine } from '../../lib/deal/deal.ts';
import type { ParsedQuote } from '../../lib/parse/parseQuoteText.ts';
import { calculateQuote, type QuoteAmounts, type VatMode } from '../../lib/quote/calculateQuote.ts';

export const VAT_LABEL: Record<VatMode, string> = { separate: '별도', included: '포함', none: '미적용' };

export type LineForm = { name: string; quantity: number; unitPrice: number | null };
export type EstimateForm = {
  dealId: string | null;
  customerName: string;
  phone: string;
  customerType: 'person' | 'business';
  address: string;
  title: string;
  workDate: string | null;
  workTime: string | null;
  lines: LineForm[];
  vatMode: VatMode;
  dueDate: string | null;
  note: string;
  spokenAmount: number | null; // 말하거나 붙여넣은 글에서 찾은 금액
};
export type FormErrors = { customerName?: string; title?: string; lines?: string };

export const emptyForm = (vatMode: VatMode): EstimateForm => ({
  dealId: null,
  customerName: '',
  phone: '',
  customerType: 'person',
  address: '',
  title: '',
  workDate: null,
  workTime: null,
  lines: [],
  vatMode,
  dueDate: null,
  note: '',
  spokenAmount: null,
});

export function parsedToForm(parsed: ParsedQuote, vatMode: VatMode): EstimateForm {
  const { customerName, phone, address, title, workDate, workTime, lines } = parsed;
  return { ...emptyForm(vatMode), customerName, phone, address, title, workDate, workTime, lines, dueDate: workDate, spokenAmount: parsed.amount };
}

export type GivenCustomer = Pick<EstimateForm, 'customerName' | 'phone' | 'address' | 'customerType'>;
/** 고객을 정해 두고 쓰는 견적이면 글에 없는 고객 칸을 채운다. 글에 다른 이름이 있으면 글을 따른다. */
export function fillCustomer(form: EstimateForm, given: GivenCustomer | null): EstimateForm {
  if (!given || (form.customerName && form.customerName !== given.customerName)) return form;
  return { ...form, ...given, phone: form.phone || given.phone, address: form.address || given.address };
}

const plain = (name: string) => name.replace(/\s/g, '');
/** 이름이 같은 저장된 단가 (띄어쓰기는 무시) */
export const savedPriceOf = <T extends { name: string }>(name: string, prices: readonly T[]) => prices.find((p) => plain(p.name) === plain(name));

/** 금액을 말하지 않은 품목에 저장된 단가를 넣는다. '10만~15만 원'처럼 금액을 말했는데 못 정한 글이면 비워 둔다. */
export function fillSavedPrices(form: EstimateForm, prices: readonly { name: string; unitPrice: number }[], text: string): EstimateForm {
  if (form.spokenAmount !== null || /\d\s*원|[\d일이삼사오육칠팔구십백천]\s*만/.test(text)) return form;
  return { ...form, lines: form.lines.map((line) => ({ ...line, unitPrice: line.unitPrice ?? savedPriceOf(line.name, prices)?.unitPrice ?? null })) };
}

export function dealToForm(deal: Deal, copy = false): EstimateForm {
  const { customerName, phone, customerType, address, title, workDate, workTime, vatMode, dueDate, note } = deal;
  return {
    dealId: copy ? null : deal.id,
    customerName,
    phone,
    customerType,
    address,
    title,
    workDate: copy ? null : workDate,
    workTime: copy ? null : workTime,
    lines: deal.lines.map((line) => ({ ...line })),
    vatMode,
    dueDate: copy ? null : dueDate,
    note,
    spokenAmount: null,
  };
}

/** 품목 이름에서 따온 견적 제목은 품목을 고치면 같이 바꾼다. 제목을 따로 지었으면 그대로 둔다. */
export function retitle(title: string, old: LineForm, line: LineForm): string {
  if (!old.name || (title !== old.name && !title.startsWith(`${old.name} `))) return title;
  const rest = title.slice(old.name.length).replace(/^ (\d+)(?=[가-힣]+$)/, (all, n) => (Number(n) === old.quantity ? ` ${line.quantity}` : all));
  return line.name + rest;
}

export const pricedLines = (lines: readonly LineForm[]): DealLine[] =>
  lines.filter((line): line is DealLine => line.unitPrice !== null);

/** 금액을 아직 안 넣은 품목은 빼고 계산한다. 너무 큰 금액이면 null */
export function formAmounts(form: Pick<EstimateForm, 'lines' | 'vatMode'>): QuoteAmounts | null {
  try {
    return calculateQuote(pricedLines(form.lines), form.vatMode);
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}

export function formErrors(form: EstimateForm): FormErrors | null {
  const errors: FormErrors = {
    customerName: form.customerName.trim() ? undefined : '고객 이름을 입력해 주세요',
    title: form.title.trim() ? undefined : '견적 제목을 입력해 주세요',
    lines: !form.lines.length
      ? '품목을 하나 이상 넣어 주세요'
      : form.lines.some((line) => !line.name.trim() || line.unitPrice === null)
        ? '품목 이름과 금액을 모두 넣어 주세요'
        : formAmounts(form)
          ? undefined
          : '금액이 너무 커요. 수량과 단가를 확인해 주세요',
  };
  return Object.values(errors).some(Boolean) ? errors : null;
}

/** 입력 칸의 숫자만 남긴다. 비어 있거나 너무 크면 null */
export function readWon(text: string): number | null {
  const digits = text.replace(/\D/g, '');
  const value = Number(digits);
  return digits && Number.isSafeInteger(value) ? value : null;
}

export function formatPhone(text: string): string {
  const d = text.replace(/\D/g, '').slice(0, 11);
  if (!d.startsWith('01')) return text;
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
}

export type BusinessInfo = { name: string; phone: string; bank: string; account: string; holder: string; number: string };
export const EMPTY_BUSINESS: BusinessInfo = { name: '', phone: '', bank: '', account: '', holder: '', number: '' };
export type BusinessErrors = Partial<Record<keyof BusinessInfo, string>>;

export function businessErrors(info: BusinessInfo): BusinessErrors | null {
  const phone = info.phone.replace(/\D/g, '');
  const number = info.number.replace(/\D/g, '');
  const errors: BusinessErrors = {
    name: info.name.trim() ? undefined : '이름이나 상호명을 입력해 주세요',
    phone: phone.length >= 8 && phone.length <= 12 ? undefined : '연락처를 확인해 주세요',
    bank: info.bank.trim() ? undefined : '은행을 골라 주세요',
    account: info.account.replace(/\D/g, '').length >= 6 ? undefined : '계좌번호를 입력해 주세요',
    holder: info.holder.trim() ? undefined : '예금주를 입력해 주세요',
    number: number === '' || number.length === 10 ? undefined : '사업자등록번호는 숫자 10자리예요',
  };
  return Object.values(errors).some(Boolean) ? errors : null;
}

export const accountText = (info: BusinessInfo) => `${info.bank} ${info.account} ${info.holder}`.trim();
