import { calculateQuote, type QuoteLine, type VatMode } from '../quote/calculateQuote.ts';
import { remainingAmount } from '../receivable/receivable.ts';

// 와이어프레임 v3를 돌려 보기 위한 임시 모양과 규칙이다. 데이터 구조·상태·금액 규칙은 백엔드 명세가 나오면 그쪽을 따른다.
export type Stage = 'draft' | 'sent' | 'confirmed' | 'working' | 'billing' | 'paid' | 'canceled';
export type SendVia = 'kakao' | 'sms';
export type PayMethod = '계좌이체' | '현금' | '카드' | '기타';

export type DealLine = QuoteLine & { name: string };
export type Adjustment = { name: string; note: string; amount: number };
export type Payment = { amount: number; date: string; method: PayMethod; deposit: boolean };

export type Deal = {
  id: string;
  no: string;
  stage: Stage;
  customerName: string;
  phone: string;
  customerType: 'person' | 'business';
  address: string;
  title: string;
  workDate: string | null; // YYYY-MM-DD
  workTime: string | null; // HH:MM
  lines: DealLine[];
  vatMode: VatMode;
  dueDate: string | null; // YYYY-MM-DD
  note: string;
  billNote: string;
  added: Adjustment[];
  deducted: Adjustment[];
  payments: Payment[];
  createdAt: string;
  sentAt: string | null;
  sentVia: SendVia | null;
  viewedAt: string | null;
  viewCount: number;
  acceptedAt: string | null;
  acceptedBy: 'customer' | 'owner' | null;
  doneAt: string | null;
  billedAt: string | null;
  canceledAt: string | null;
  revisedAt: string | null;
  previous: { total: number; names: string[] } | null; // 보낸 뒤 고쳤을 때 고치기 전 내용
};

export const STEP_LABELS = ['작성', '발송', '확정', '작업', '청구', '입금'] as const;

// 진행 막대에서 지금 하고 있는 칸. 입금까지 끝나면 6이다.
export function currentStep(stage: Stage): number {
  return { draft: 0, sent: 2, canceled: 2, confirmed: 2, working: 3, billing: 4, paid: 6 }[stage];
}

export function statusLabel(deal: Pick<Deal, 'stage' | 'viewedAt'>): string {
  if (deal.stage === 'sent') return deal.viewedAt ? '고객 열람' : '보냄 · 안 열어봄';
  return { draft: '작성 중', confirmed: '확정', working: '작업 중', billing: '청구', paid: '입금 완료', canceled: '취소됨' }[
    deal.stage
  ];
}

export function quoteTotal(deal: Pick<Deal, 'lines' | 'vatMode'>): number {
  return calculateQuote(deal.lines, deal.vatMode).total;
}

const sum = (items: readonly { amount: number }[]) => items.reduce((total, item) => total + item.amount, 0);

// 가정, 팀 확인 필요: 추가·차감 금액은 부가세가 들어간 최종 금액으로 본다(와이어프레임 16번 계산).
export function remaining(deal: Pick<Deal, 'lines' | 'vatMode' | 'added' | 'deducted' | 'payments'>): number {
  return remainingAmount({
    quoted: quoteTotal(deal),
    added: sum(deal.added),
    deducted: sum(deal.deducted),
    paid: sum(deal.payments),
  });
}

/** 작업을 마친 거래는 남은 금액이 없으면 끝나고, 다시 생기면 청구로 돌아온다. */
export function settledStage(deal: Pick<Deal, 'stage' | 'lines' | 'vatMode' | 'added' | 'deducted' | 'payments'>): Stage {
  if (deal.stage !== 'billing' && deal.stage !== 'paid') return deal.stage;
  return remaining(deal) <= 0 ? 'paid' : 'billing';
}

export function paidTotal(deal: Pick<Deal, 'payments'>): number {
  return sum(deal.payments);
}

/** 견적에 추가·차감을 반영한 금액 */
export function chargedTotal(deal: Pick<Deal, 'lines' | 'vatMode' | 'added' | 'deducted'>): number {
  return quoteTotal(deal) + sum(deal.added) - sum(deal.deducted);
}

export function depositTotal(deal: Pick<Deal, 'payments'>): number {
  return sum(deal.payments.filter((payment) => payment.deposit));
}

// 가정, 팀 확인 필요: 고객이 수락한 뒤부터 다 받을 때까지를 받을 돈으로 본다.
export function isReceivable(deal: Deal): boolean {
  return ['confirmed', 'working', 'billing'].includes(deal.stage) && remaining(deal) > 0;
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

export function nextQuoteNo(deals: readonly Pick<Deal, 'no'>[], today: string): string {
  const prefix = `Q-${today.replace(/-/g, '')}-`;
  const last = Math.max(0, ...deals.filter((d) => d.no.startsWith(prefix)).map((d) => Number(d.no.slice(prefix.length))));
  return prefix + String(last + 1).padStart(3, '0');
}

export function customerKey(deal: Pick<Deal, 'customerName' | 'phone'>): string {
  return deal.phone.replace(/\D/g, '') || deal.customerName;
}
