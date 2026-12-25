export type NoticeTone = 'polite' | 'friendly' | 'simple';
export const TONES: { key: NoticeTone; label: string }[] = [
  { key: 'polite', label: '정중하게' },
  { key: 'friendly', label: '상냥하게' },
  { key: 'simple', label: '간단하게' },
];

export type NoticeInput = {
  title: string;
  remaining: string;
  partial: boolean; // 일부 받은 거래면 남은 금액을 '잔금'이라고 부른다
  late: boolean;
  account: string;
};

// 와이어프레임 18-a(상냥하게, 예정일 전·당일)와 18(정중하게, 예정일 지남)의 문구다.
// 가정, 팀 확인 필요: 나머지 네 가지는 명세에 문구가 없어 같은 틀로 지었다.
export function paymentNotice(tone: NoticeTone, { title, remaining, partial, late, account }: NoticeInput): string {
  const what = `${title} ${partial ? '잔금' : '대금'} ${remaining}`;
  const [hello, ask, bye] = {
    polite: ['고객님, 안녕하세요.', late ? `${what}이 아직 확인되지 않아 다시 안내드립니다.` : `${what} 입금 안내드립니다.`, '확인 부탁드립니다. 감사합니다.'],
    friendly: [
      '고객님, 안녕하세요!',
      late ? `${what}이 아직 확인되지 않아 다시 안내드려요.` : `${what} 입금 안내드려요.`,
      late ? '확인 부탁드려요. 좋은 하루 보내세요 :)' : '좋은 하루 보내세요 :)',
    ],
    simple: ['고객님, 안녕하세요.', late ? `${what}이 아직 확인되지 않았습니다.` : `${what} 입금 부탁드립니다.`, '감사합니다.'],
  }[tone];
  return [hello, ask, '', `입금 계좌: ${account}`, bye].join('\n');
}
