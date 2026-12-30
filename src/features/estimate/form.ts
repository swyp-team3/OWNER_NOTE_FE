import { depositDue, type Deal, type DealLine, type Deposit } from '../../lib/deal/deal.ts';
import type { ParsedQuote } from '../../lib/parse/parseQuoteText.ts';
import { calculateQuote, sharedVat, type QuoteAmounts, type VatMode } from '../../lib/quote/calculateQuote.ts';

/** 입력 칸의 최대 글자 수. 백엔드 견적 입력 검증(OWNER_NOTE_BE PR #20)과 같다. */
export const MAX_LENGTH = { title: 100, name: 100, phone: 20, address: 255, bizNumber: 12, item: 200, note: 1000, account: 50 };

export const VAT_LABEL: Record<VatMode, string> = { separate: '별도', included: '포함', none: '미적용' };

export const VAT_ITEMS = (['separate', 'included', 'none'] as VatMode[]).map((key) => ({ key, label: VAT_LABEL[key] }));

/** 견적의 부가세 이름. 품목마다 다르면 '품목별' */
export const vatLabel = ({ lines, vatMode }: { lines: readonly { vatMode?: VatMode }[]; vatMode: VatMode }): string => {
  const shared = sharedVat(lines, vatMode);
  return shared ? VAT_LABEL[shared] : '품목별';
};

export type LineForm = { name: string; quantity: number; unit: string; unitPrice: number | null; vatMode?: VatMode };
export type EstimateForm = {
  dealId: string | null;
  customerName: string;
  phone: string;
  customerType: 'person' | 'business';
  company: string;
  companyNumber: string;
  address: string;
  title: string;
  workDate: string | null;
  workTime: string | null;
  vagueTime: string | null; // 오전인지 오후인지 알 수 없는 시간. 예) 2:00
  lines: LineForm[];
  vatMode: VatMode;
  deposit: Deposit;
  business: BusinessInfo | null; // 이 견적서에만 쓰는 내 정보. null이면 설정의 내 정보
  dueDate: string | null;
  note: string;
  spokenAmount: number | null; // 말하거나 붙여넣은 글에서 찾은 금액
};
export type FormErrors = { title?: string; lines?: string; deposit?: string };

export const emptyForm = (vatMode: VatMode): EstimateForm => ({
  dealId: null,
  customerName: '',
  phone: '',
  customerType: 'person',
  company: '',
  companyNumber: '',
  address: '',
  title: '',
  workDate: null,
  workTime: null,
  vagueTime: null,
  lines: [],
  vatMode,
  deposit: { kind: 'none', amount: 0 },
  business: null,
  dueDate: null,
  note: '',
  spokenAmount: null,
});

export function parsedToForm(parsed: ParsedQuote, vatMode: VatMode): EstimateForm {
  const { customerName, phone, address, title, workDate, workTime, vagueTime, lines, deposit } = parsed;
  return {
    ...emptyForm(parsed.vatMode ?? vatMode),
    customerName: customerName.slice(0, MAX_LENGTH.name),
    phone,
    address: address.slice(0, MAX_LENGTH.address),
    title: title.slice(0, MAX_LENGTH.title),
    workDate,
    workTime,
    vagueTime,
    lines: lines.map((line) => ({ ...line, name: line.name.slice(0, MAX_LENGTH.item), unit: '' })),
    deposit: deposit === null ? { kind: 'none', amount: 0 } : { kind: 'custom', amount: deposit },
    spokenAmount: parsed.amount,
  };
}

/** 고객·작업·금액이 모두 빈칸이면 정리하지 못한 글이다. '2대 부탁드려요'처럼 수량만 있어도 작업은 빈칸이다. */
export const nothingFound = (parsed: ParsedQuote) => !parsed.customerName && parsed.amount === null && !parsed.lines.some((line) => line.name);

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
  if (deal.form && !copy) return { ...deal.form, dealId: deal.id };
  const { customerName, phone, customerType, company, companyNumber, address, title, workDate, workTime, vatMode, deposit, business, dueDate, note } = deal;
  return {
    dealId: copy ? null : deal.id,
    customerName,
    phone,
    customerType,
    company,
    companyNumber,
    address,
    title,
    workDate: copy ? null : workDate,
    workTime: copy ? null : workTime,
    vagueTime: null,
    lines: deal.lines.map((line) => ({ ...line })),
    vatMode,
    deposit: { ...deposit },
    business: copy ? null : business,
    dueDate: copy ? null : dueDate,
    note,
    spokenAmount: null,
  };
}

/** 작업일을 바꿀 때의 입금 예정일. 작업 당일로 두었으면 함께 옮기고, 지난 날짜로는 채우지 않는다. */
export function followDue(dueDate: string | null, from: string | null, to: string | null, today: string): string | null {
  if (dueDate !== from) return dueDate;
  return to && to >= today ? to : null;
}

/** 품목 이름에서 따온 견적 제목은 품목을 고치면 같이 바꾼다. 제목을 따로 지었으면 그대로 둔다. */
export function retitle(title: string, old: LineForm, line: LineForm): string {
  if (!old.name || (title !== old.name && !title.startsWith(`${old.name} `))) return title;
  const rest = title.slice(old.name.length).replace(/^ (\d+)(?=[가-힣]+$)/, (all, n) => (Number(n) === old.quantity ? ` ${line.quantity}` : all));
  return (line.name + rest).slice(0, MAX_LENGTH.title);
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
  const total = formAmounts(form)?.total ?? 0;
  const errors: FormErrors = {
    title: form.title.trim() ? undefined : '견적 제목을 입력해 주세요',
    lines: !form.lines.length
      ? '품목을 하나 이상 넣어 주세요'
      : form.lines.some((line) => !line.name.trim() || line.unitPrice === null)
        ? '품목 이름과 금액을 모두 넣어 주세요'
        : formAmounts(form)
          ? undefined
          : '금액이 너무 커요. 수량과 단가를 확인해 주세요',
    deposit:
      form.deposit.kind !== 'custom'
        ? undefined
        : !form.deposit.amount
          ? '계약금을 입력해 주세요'
          : form.deposit.amount > total
            ? '최종 견적 금액보다 클 수 없어요'
            : undefined,
  };
  return Object.values(errors).some(Boolean) ? errors : null;
}

/** 입력 칸의 숫자만 남긴다. 금액은 10자리(99억 원대)까지 받는다. 비어 있으면 null */
export function readWon(text: string): number | null {
  const digits = text.replace(/\D/g, '').slice(0, 10);
  return digits ? Number(digits) : null;
}

export function formatPhone(text: string): string {
  const d = text.replace(/\D/g, '').slice(0, 11);
  if (!d.startsWith('01')) return text;
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
}

/** 최종 금액에서 먼저 받을 계약금과 작업 뒤 받을 잔금. 계약금이 없으면 null */
export function depositSplit(deposit: Deposit, total: number): { before: number; after: number } | null {
  const before = Math.min(depositDue(deposit, total), total);
  return before > 0 ? { before, after: total - before } : null;
}

export type BusinessInfo = {
  name: string;
  ceo: string;
  address: string;
  bizType: string;
  bizItem: string;
  phone: string;
  bank: string;
  account: string;
  holder: string;
  number: string;
};
export const EMPTY_BUSINESS: BusinessInfo = { name: '', ceo: '', address: '', bizType: '', bizItem: '', phone: '', bank: '', account: '', holder: '', number: '' };
export type BusinessErrors = Partial<Record<keyof BusinessInfo, string>>;

export function businessErrors(info: BusinessInfo): BusinessErrors | null {
  const phone = info.phone.replace(/\D/g, '');
  const number = info.number.replace(/\D/g, '');
  const need = (key: keyof BusinessInfo, text: string) => (info[key].trim() ? undefined : text);
  const errors: BusinessErrors = {
    name: need('name', '이름이나 상호명을 입력해 주세요'),
    ceo: need('ceo', '대표자 이름을 입력해 주세요'),
    address: need('address', '사업장 주소를 입력해 주세요'),
    phone: phone.length >= 8 && phone.length <= 12 ? undefined : '연락처를 확인해 주세요',
    bank: need('bank', '은행을 골라 주세요'),
    account: info.account.replace(/\D/g, '').length >= 6 ? undefined : '계좌번호를 입력해 주세요',
    holder: need('holder', '예금주를 입력해 주세요'),
    number: number === '' || number.length === 10 ? undefined : '사업자등록번호는 숫자 10자리예요',
  };
  return Object.values(errors).some(Boolean) ? errors : null;
}

/** 견적서를 보내기 전에 더 넣어야 하는 내 정보. 다 있으면 빈 배열 */
export function missingBusiness(info: BusinessInfo | null): string[] {
  const errors = businessErrors(info ?? EMPTY_BUSINESS) ?? {};
  const names: [string, (keyof BusinessInfo)[]][] = [
    ['상호명', ['name']],
    ['대표자', ['ceo']],
    ['주소', ['address']],
    ['연락처', ['phone']],
    ['계좌', ['bank', 'account', 'holder']],
    ['사업자등록번호', ['number']],
  ];
  return names.filter(([, keys]) => keys.some((key) => errors[key])).map(([name]) => name);
}

export const formatBizNumber = (text: string) => text.replace(/\D/g, '').replace(/^(\d{3})(\d{2})(\d{5})$/, '$1-$2-$3');
export const accountText = (info: BusinessInfo) => `${info.bank} ${info.account} ${info.holder}`.trim();
