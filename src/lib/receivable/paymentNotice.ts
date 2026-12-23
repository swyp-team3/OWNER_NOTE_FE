export type NoticeKind = 'due' | 'late';

export type NoticeInput = {
  customerName: string;
  businessName: string;
  title: string;
  remaining: string;
  dueDate: string | null;
  account: string;
  link: string;
};

// 피그잼 '입금 안내 상세'의 고정 문구 두 개. AI를 쓰지 않고 거래 값만 채운다.
export function paymentNotice(kind: NoticeKind, input: NoticeInput): string {
  const ask =
    kind === 'late'
      ? `${input.title} 대금 ${input.remaining}이 아직 확인되지 않아 다시 안내드립니다.`
      : `${input.title} 대금 ${input.remaining}의 입금 예정일이 ${input.dueDate ?? '곧'}입니다.`;
  return [
    `${input.customerName}님, 안녕하세요. ${input.businessName}입니다.`,
    ask,
    '',
    `입금 계좌: ${input.account}`,
    `견적·청구 내역: ${input.link}`,
    '',
    kind === 'late' ? '확인 부탁드립니다. 감사합니다.' : '이미 입금하셨다면 이 메시지는 넘겨주세요. 감사합니다.',
  ].join('\n');
}
