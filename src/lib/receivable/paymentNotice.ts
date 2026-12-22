export type PaymentNoticeInput = {
  customerName: string;
  jobName: string;
  remaining: number;
  dueDate: string | null; // YYYY-MM-DD
  account: string | null; // 예: '○○은행 123-456 홍길동'
  quoteUrl: string | null;
};

// 넣을 값 6가지는 PRD에서 정했다. 문장은 가정이라 팀 확인이 필요하다. 예정일·계좌·견적서 링크가 없으면 그 줄을 뺀다.
export function paymentNotice(input: PaymentNoticeInput): string {
  const { remaining, dueDate, account } = input;
  if (!Number.isSafeInteger(remaining) || remaining <= 0) {
    throw new RangeError(`남은 금액이 있을 때만 안내 문구를 만듭니다 (받은 값: ${remaining})`);
  }
  const amount = String(remaining).replace(/\B(?=(\d{3})+$)/g, ',');
  const [, month, day] = dueDate?.split('-').map(Number) ?? [];

  return [
    `${input.customerName}님, 안녕하세요.`,
    `${input.jobName} 입금 안내드립니다.`,
    '',
    `남은 금액: ${amount}원`,
    dueDate && `입금 예정일: ${month}월 ${day}일`,
    account && `입금 계좌: ${account}`,
    input.quoteUrl && `견적서: ${input.quoteUrl}`,
    '',
    '이미 입금하셨다면 알려 주세요. 감사합니다.',
  ]
    .filter((line) => line !== null)
    .join('\n');
}
