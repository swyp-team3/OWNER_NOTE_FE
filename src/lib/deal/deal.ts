import { calculateQuote, splitVat, taxedVat, type QuoteLine, type VatMode } from '../quote/calculateQuote.ts';
import type { BusinessInfo, EstimateForm } from '../../features/estimate/form.ts';
import { remainingAmount, todayInSeoul } from '../receivable/receivable.ts';

// 최종 와이어프레임(12-25)을 돌려 보기 위한 임시 모양과 규칙이다. 데이터 구조·상태·금액 규칙은 백엔드 명세가 나오면 그쪽을 따른다.
// done: 작업 완료(청구서 보내기 전), billing: 청구서를 보냈거나 건너뜀
export type Stage = 'draft' | 'sent' | 'confirmed' | 'working' | 'done' | 'billing' | 'paid';
export type SendVia = 'kakao' | 'sms';
export type PayMethod = '계좌이체' | '현금' | '카드' | '기타';

export type DealLine = QuoteLine & { name: string; unit: string };
export type Deposit = { kind: 'none' | '30' | '50' | 'all' | 'custom'; amount: number }; // amount는 직접 입력일 때만 쓴다
export type AdjustmentLine = Omit<DealLine, 'name'> & { vatMode: VatMode };
/** amount는 부가세까지 넣어 실제로 더하거나 빼는 금액이다. line이 없는 것은 금액만 적던 때의 기록이고, 그때 적은 숫자에 부가세가 들어 있었는지가 vatIncluded다(없으면 들어 있음). */
export type Adjustment = { name: string; note: string; amount: number; line?: AdjustmentLine; vatIncluded?: boolean };
export type Payment = { amount: number; date: string; method: PayMethod; deposit: boolean };

export type Deal = {
  id: string;
  no: string;
  stage: Stage;
  customerName: string;
  phone: string;
  customerType: 'person' | 'business';
  company: string; // 사업자 고객의 상호
  companyNumber: string;
  address: string;
  title: string;
  workDate: string | null; // YYYY-MM-DD
  lines: DealLine[];
  vatMode: VatMode;
  deposit: Deposit;
  business: BusinessInfo | null; // 이 견적서에만 쓰는 내 정보. 보낼 때 굳는다. null이면 설정의 내 정보
  dueDate: string | null; // YYYY-MM-DD
  note: string;
  billNote: string;
  billNo?: string; // 청구번호. 청구서를 보낼 때 정해진다
  added: Adjustment[];
  deducted: Adjustment[];
  payments: Payment[];
  createdAt: string;
  sentAt: string | null; // 견적서를 처음 보낸 시각. 다시 보내도 그대로 둔다
  sentVia: SendVia | null;
  viewedAt: string | null;
  viewCount: number;
  acceptedAt: string | null;
  acceptedBy: 'customer' | 'owner' | null;
  doneAt: string | null;
  billedAt: string | null;
  skippedAt: string | null; // 청구서 없이 넘어간 시각
  revisedAt: string | null; // 고객이 열어 봤거나 확정한 견적을 고친 시각
  changedAt: string; // 상태가 바뀐 시각(견적 목록의 날짜와 최근 활동 순)
  form?: EstimateForm; // 작성 중인 견적의 쓰던 칸 그대로
};

export const STEP_LABELS = ['작성', '발송', '확정', '작업', '청구', '입금'] as const;

// 진행 막대에서 지금 하고 있는 칸. 입금까지 끝나면 6이다.
export function currentStep(stage: Stage): number {
  return { draft: 0, sent: 2, confirmed: 2, working: 3, done: 4, billing: 5, paid: 6 }[stage];
}

/** 기능명세서의 거래 상태 7가지 */
export const STATUSES = ['보냄', '고객 열람', '견적 확정', '작업 중', '작업 완료', '청구 · 입금 대기', '입금 완료'] as const;
export type Status = (typeof STATUSES)[number];

const STATUS: Record<Exclude<Stage, 'sent'>, Status | '작성 중'> = {
  draft: '작성 중',
  confirmed: '견적 확정',
  working: '작업 중',
  done: '작업 완료',
  billing: '청구 · 입금 대기',
  paid: '입금 완료',
};

export function statusLabel(deal: Pick<Deal, 'stage' | 'viewedAt'>): Status | '작성 중' {
  return deal.stage === 'sent' ? (deal.viewedAt ? '고객 열람' : '보냄') : STATUS[deal.stage];
}

/** 거래를 바꾼다. 상태(statusLabel)가 그대로인 변경은 changedAt을 건드리지 않는다(PM 2027-01-01). */
export function changeDeal(deal: Deal, change: Partial<Deal>, at: string): Deal {
  const next = { ...deal, ...change };
  return { ...next, changedAt: statusLabel(next) === statusLabel(deal) ? deal.changedAt : (change.changedAt ?? at) };
}

/** 홈의 '오늘 처리할 거래': 작업일이 오늘인 작업 중 거래와, 입금 예정일이 오늘인 작업을 마친 거래(PM 2027-01-01) */
export const isToday = (deal: Pick<Deal, 'stage' | 'workDate' | 'dueDate'>, today: string): boolean =>
  deal.stage === 'working' ? deal.workDate === today : ['done', 'billing'].includes(deal.stage) && deal.dueDate === today;

/** 작업 중이거나 작업을 마친 거래의 견적을 고쳐 고객의 수락을 다시 기다리는지 */
export function needsAccept(deal: Pick<Deal, 'stage' | 'acceptedAt'>): boolean {
  return ['working', 'done'].includes(deal.stage) && deal.acceptedAt === null;
}

/** 보낸 견적을 고치면 수락이 취소된다. 작업 전이면 '보냄'으로 돌아가고, 작업 중부터는 상태를 그대로 둔다(기능명세서 '보낸 견적 고치기' 12-31). */
export function reviseQuote(deal: Pick<Deal, 'stage' | 'viewedAt' | 'revisedAt' | 'acceptedAt'>, at: string): Partial<Deal> {
  return {
    acceptedAt: null,
    acceptedBy: null,
    // 고친 견적은 고객이 아직 열지 않은 것으로 본다.
    viewedAt: null,
    viewCount: 0,
    ...(['sent', 'confirmed'].includes(deal.stage) && { stage: 'sent' as const }),
    // 고객이 열어 보기 전에 고친 견적은 처음 보낸 견적처럼 보인다.
    revisedAt: deal.viewedAt || deal.revisedAt || deal.acceptedAt ? at : null,
  };
}

/** 견적 목록에서 거래가 놓이는 달(YYYY-MM). 견적서를 처음 보낸 날 기준이고, 아직 보내지 않은 견적은 이번 달에 둔다. */
export const dealMonth = (deal: Pick<Deal, 'sentAt'>, thisMonth: string): string => (deal.sentAt ? todayInSeoul(new Date(deal.sentAt)).slice(0, 7) : thisMonth);

/** 고객 이름. 사업자면 상호를 붙인다. 둘 다 없으면 빈 글 */
export function fullName(deal: Pick<Deal, 'customerName' | 'customerType' | 'company'>): string {
  const company = deal.customerType === 'business' ? deal.company : '';
  return deal.customerName && company ? `${deal.customerName}(${company})` : deal.customerName || company;
}

/** 거래 목록의 이름. 고객 이름이 없으면 견적 제목만 보인다. */
export const dealName = (deal: Pick<Deal, 'customerName' | 'customerType' | 'company' | 'title'>) =>
  [fullName(deal), deal.title].filter(Boolean).join(' · ');

/** 계약금 금액 */
export function depositDue(deposit: Deposit, total: number): number {
  return { none: 0, '30': Math.round((total * 3) / 10), '50': Math.round(total / 2), all: total, custom: deposit.amount }[deposit.kind];
}

export function quoteTotal(deal: Pick<Deal, 'lines' | 'vatMode'>): number {
  return calculateQuote(deal.lines, deal.vatMode).total;
}

const sum = (items: readonly { amount: number }[]) => items.reduce((total, item) => total + item.amount, 0);

/** 추가·빼는 금액의 수량, 단가, 부가세. 부가세는 항목마다 따로 고른다(기능명세서 '청구서 보내기' 2027-01-02). */
export function adjustmentLine(deal: Pick<Deal, 'lines' | 'vatMode'>, { amount, line, vatIncluded }: Adjustment): AdjustmentLine {
  if (line) return line;
  const vatMode = taxedVat(deal.lines, deal.vatMode);
  const separate = vatMode !== 'none' && vatIncluded === false;
  return { quantity: 1, unit: '', unitPrice: separate ? splitVat(amount, vatMode).supply : amount, vatMode: vatMode === 'none' ? 'none' : separate ? 'separate' : 'included' };
}

export function remaining(deal: Pick<Deal, 'lines' | 'vatMode' | 'added' | 'deducted' | 'payments'>): number {
  return remainingAmount({
    quoted: quoteTotal(deal),
    added: sum(deal.added),
    deducted: sum(deal.deducted),
    paid: sum(deal.payments),
  });
}

/** 작업을 마친 거래는 남은 금액이 없으면 끝나고, 다시 생기면 청구 단계로 돌아온다. */
export function settledStage(deal: Pick<Deal, 'stage' | 'billedAt' | 'skippedAt' | 'lines' | 'vatMode' | 'added' | 'deducted' | 'payments'>): Stage {
  if (!['done', 'billing', 'paid'].includes(deal.stage)) return deal.stage;
  if (remaining(deal) <= 0) return 'paid';
  return deal.billedAt || deal.skippedAt ? 'billing' : 'done';
}

export function paidTotal(deal: Pick<Deal, 'payments'>): number {
  return sum(deal.payments);
}

/** 견적에 추가·차감을 반영한 금액 */
export function chargedTotal(deal: Pick<Deal, 'lines' | 'vatMode' | 'added' | 'deducted'>): number {
  return quoteTotal(deal) + sum(deal.added) - sum(deal.deducted);
}

/** 받은 돈이 있을 때 상태 옆에 붙는 표시. 계약금보다 적게 받았으면 '계약금 일부 받음'(15-f) */
export function paidLabel(deal: Pick<Deal, 'lines' | 'vatMode' | 'added' | 'deducted' | 'payments' | 'deposit'>): string | null {
  const paid = paidTotal(deal);
  if (!paid) return null;
  if (remaining(deal) <= 0) return '모두 받음';
  const due = depositDue(deal.deposit, quoteTotal(deal));
  if (paid < due) return '계약금 일부 받음';
  return paid === due || deal.payments.every((payment) => payment.deposit) ? '계약금 받음' : '일부 받음';
}

/** 돈을 받은 가장 늦은 날 */
export const lastPaidDate = (deal: Pick<Deal, 'payments'>): string | undefined => deal.payments.map((p) => p.date).sort().at(-1);

export function depositTotal(deal: Pick<Deal, 'payments'>): number {
  return sum(deal.payments.filter((payment) => payment.deposit));
}

/** 청구 없이 끝난 거래가 선불인지. 금액을 빼서 끝났거나 작업을 마친 다음 날부터 받은 돈이 있으면 선불이 아니라 청구를 건너뛴 것이다. */
export function isPrepaid(deal: Pick<Deal, 'stage' | 'billedAt' | 'skippedAt' | 'doneAt' | 'payments' | 'deducted'>): boolean {
  if (deal.stage !== 'paid' || deal.billedAt || deal.skippedAt || deal.deducted.length) return false;
  const done = deal.doneAt ? todayInSeoul(new Date(deal.doneAt)) : null;
  return !done || deal.payments.every((payment) => payment.date <= done);
}

// 받을 돈 목록에는 작업을 완료한 거래만 넣는다(기능명세서 '받은 돈 기록하기').
export function isReceivable(deal: Deal): boolean {
  return ['done', 'billing'].includes(deal.stage) && remaining(deal) > 0;
}

export function formatWon(amount: number): string {
  return `${formatNumber(amount)}원`;
}

export function formatNumber(amount: number): string {
  return String(amount).replace(/\B(?=(\d{3})+$)/g, ',');
}

const DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const SMALL = ['', '십', '백', '천'];
const BIG = ['', '만', '억', '조', '경'];

// 견적서의 '일금 일십칠만육천 원정' 표기. 숫자를 바꾸기 어렵게 '일십'처럼 1도 적는다.
export function koreanAmount(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError(`0 이상의 정수여야 합니다 (받은 값: ${amount})`);
  if (amount === 0) return '영';
  let text = '';
  for (let group = 0, rest = amount; rest > 0; group++, rest = Math.floor(rest / 10_000)) {
    const part = [...String(rest % 10_000)]
      .map((digit, i, all) => (digit === '0' ? '' : DIGITS[Number(digit)] + SMALL[all.length - 1 - i]))
      .join('');
    if (part) text = part + BIG[group] + text;
  }
  return text;
}

function nextNo(kind: 'Q' | 'B', used: readonly (string | undefined)[], date: string): string {
  const prefix = `${kind}-${date.replace(/-/g, '')}-`;
  const last = Math.max(0, ...used.map((no) => (no?.startsWith(prefix) ? Number(no.slice(prefix.length)) : 0)));
  return prefix + String(last + 1).padStart(3, '0');
}

export const nextQuoteNo = (deals: readonly Pick<Deal, 'no'>[], today: string): string => nextNo('Q', deals.map((d) => d.no), today);

/** 청구번호의 날짜는 견적일이 아니라 청구일이다. */
export const nextBillNo = (deals: readonly Pick<Deal, 'billNo'>[], today: string): string => nextNo('B', deals.map((d) => d.billNo), today);

export function customerKey(deal: Pick<Deal, 'customerName' | 'phone'>): string {
  return deal.phone.replace(/\D/g, '') || deal.customerName;
}
