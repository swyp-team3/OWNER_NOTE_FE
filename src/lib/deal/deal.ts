import { calculateQuote, type QuoteLine, type VatMode } from '../quote/calculateQuote.ts';

// 화면을 돌려 보기 위한 임시 모양과 규칙이다. 데이터 구조·상태·금액 규칙은 백엔드 명세가 나오면 그쪽을 따른다.
// 6단계 이름은 PRD 4.2에서 가져왔다.
export const STEPS = ['write', 'send', 'confirm', 'deliver', 'bill', 'pay'] as const;
export type Step = (typeof STEPS)[number];
export type StepState = 'todo' | 'done' | 'skipped';

export const STEP_LABEL: Record<Step, string> = {
  write: '견적서 작성',
  send: '견적서 발송',
  confirm: '견적 확정',
  deliver: '작업·상품 납품',
  bill: '청구',
  pay: '입금 확인',
};

export type DealLine = QuoteLine & { name: string };

export type Deal = {
  id: string;
  customerName: string;
  jobName: string;
  workDate: string | null; // YYYY-MM-DD
  address: string;
  lines: DealLine[];
  vatMode: VatMode;
  sourceText: string; // 말하거나 붙여넣은 원문
  steps: Record<Step, StepState>;
  viewedAt: string | null;
  dueDate: string | null; // YYYY-MM-DD
};

export type DealStatus = 'draft' | 'sent' | 'viewed' | 'accepted' | 'paid';

export const STATUS_LABEL: Record<DealStatus, string> = {
  draft: '작성 중',
  sent: '발송',
  viewed: '열람',
  accepted: '수락',
  paid: '받음',
};

export function newSteps(): Record<Step, StepState> {
  return { write: 'todo', send: 'todo', confirm: 'todo', deliver: 'todo', bill: 'todo', pay: 'todo' };
}

// 가정, 팀 확인 필요: 확정을 건너뛴 거래도 수락된 것으로 보고 받을 돈에 넣는다. 발송을 건너뛴 거래는 확정 전까지 작성 중으로 둔다.
export function dealStatus(deal: Pick<Deal, 'steps' | 'viewedAt'>): DealStatus {
  if (deal.steps.pay === 'done') return 'paid';
  if (deal.steps.confirm !== 'todo') return 'accepted';
  if (deal.viewedAt) return 'viewed';
  return deal.steps.send === 'done' ? 'sent' : 'draft';
}

export function currentStep(steps: Record<Step, StepState>): Step | null {
  return STEPS.find((step) => steps[step] === 'todo') ?? null;
}

export function dealTotal(deal: Pick<Deal, 'lines' | 'vatMode'>): number {
  return calculateQuote(deal.lines, deal.vatMode).total;
}

export function receivables<T extends Deal>(deals: readonly T[]): T[] {
  return deals.filter((deal) => dealStatus(deal) === 'accepted');
}

export function receivableTotal(deals: readonly Deal[]): number {
  return receivables(deals).reduce((sum, deal) => sum + dealTotal(deal), 0);
}

export function formatWon(amount: number): string {
  return `${String(amount).replace(/\B(?=(\d{3})+$)/g, ',')}원`;
}
