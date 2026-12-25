import { addDays } from '../lib/deal/date.ts';
import type { Deal } from '../lib/deal/deal.ts';
import { todayInSeoul } from '../lib/receivable/receivable.ts';

// 최종 와이어프레임(12-25)의 예시 거래. 개발할 때와 팀 시험용 웹에서만 쓰고, API 형식의 기준이 아니다.
export function sampleDeals(now: Date = new Date()): Deal[] {
  const today = todayInSeoul(now);
  const day = (n: number) => addDays(today, n);
  const at = (n: number, time: string) => new Date(`${day(n)}T${time}:00+09:00`).toISOString();
  const make = (n: number, customerName: string, title: string, price: number, rest: Partial<Deal>): Deal => ({
    id: `test-${n}`,
    no: `Q-${day(-n).replace(/-/g, '')}-001`,
    stage: 'draft',
    customerName,
    phone: `010-0000-${String(n).padStart(4, '0')}`,
    customerType: 'person',
    company: '',
    companyNumber: '',
    address: '서울 강남구 ○○로 12',
    title,
    workDate: null,
    workTime: null,
    lines: [{ name: title, quantity: 1, unit: '식', unitPrice: price }],
    vatMode: 'none',
    deposit: { kind: 'none', amount: 0 },
    business: null,
    dueDate: null,
    note: '',
    billNote: '',
    added: [],
    deducted: [],
    payments: [],
    createdAt: at(-n, '13:10'),
    sentAt: null,
    sentVia: null,
    viewedAt: null,
    viewCount: 0,
    acceptedAt: null,
    acceptedBy: null,
    doneAt: null,
    billedAt: null,
    skippedAt: null,
    canceledAt: null,
    revisedAt: null,
    ...rest,
    changedAt: [at(-n, '13:10'), rest.sentAt, rest.viewedAt, rest.acceptedAt, rest.doneAt, rest.billedAt].filter((v) => !!v).sort().at(-1)!,
  });
  const sent = (n: number): Partial<Deal> => ({ stage: 'sent', sentAt: at(-n, '13:12'), sentVia: 'kakao' });
  const accepted = (n: number): Partial<Deal> => ({
    ...sent(n), stage: 'confirmed', viewedAt: at(-n, '14:10'), viewCount: 1, acceptedAt: at(-n, '15:02'), acceptedBy: 'customer',
  });

  return [
    make(1, '박지영', '욕실 실리콘 재시공', 350_000, {
      ...sent(1), viewedAt: at(-1, '14:32'), viewCount: 2, workDate: day(2), workTime: '10:00', dueDate: day(2),
      lines: [{ name: '욕실 실리콘 제거·재시공', quantity: 1, unit: '식', unitPrice: 300_000 }, { name: '곰팡이 방지 처리', quantity: 1, unit: '식', unitPrice: 50_000 }],
    }),
    make(2, '정다은', '입주 청소', 420_000, { ...sent(2), sentVia: 'sms', workDate: day(5) }),
    make(3, '김민수', '에어컨 청소 2대', 0, {
      ...accepted(3), workDate: day(1), workTime: '14:00', dueDate: day(1), vatMode: 'separate', deposit: { kind: '30', amount: 0 }, note: '실외기 청소는 포함되지 않습니다.\n주차 공간이 있으면 미리 알려 주세요.',
      lines: [{ name: '에어컨 청소 (벽걸이)', quantity: 1, unit: '대', unitPrice: 80_000 }, { name: '에어컨 청소 (스탠드)', quantity: 1, unit: '대', unitPrice: 80_000 }],
    }),
    make(4, '최유진', '싱크대 배수구 수리', 90_000, { ...accepted(4), stage: 'working', workDate: today, workTime: '11:00', dueDate: day(7) }),
    make(5, '오태민', '도배 일부 보수', 200_000, { ...accepted(5), stage: 'done', workDate: day(-1), doneAt: at(-1, '17:00') }),
    make(6, '정해인', '거실 조명 교체', 600_000, { ...accepted(6), stage: 'working', workDate: day(3), deposit: { kind: '50', amount: 0 } }),
    make(7, '', '사무실 책상 조립', 150_000, { ...sent(7), stage: 'saved', sentAt: null, sentVia: null }),
    make(9, '한상우', '보일러 점검', 120_000, { ...accepted(9), stage: 'billing', workDate: day(-5), doneAt: at(-5, '16:10'), billedAt: at(-5, '17:00'), dueDate: day(-2) }),
    make(13, '이준호', '간판 LED 교체', 800_000, {
      ...accepted(13), stage: 'billing', customerType: 'business', company: '○○카페', deposit: { kind: 'custom', amount: 300_000 }, workDate: day(-4), doneAt: at(-4, '18:20'), billedAt: at(-4, '18:30'), dueDate: today,
      added: [{ name: '전원 배선 교체', note: '현장 확인 후 추가', amount: 50_000 }],
      payments: [{ amount: 300_000, date: day(-11), method: '계좌이체', deposit: true }],
      billNote: '배선 교체 비용이 추가되었습니다.',
    }),
    make(20, '김민수', '에어컨 청소 1대', 80_000, {
      ...accepted(20), stage: 'paid', phone: '010-0000-0003', workDate: day(-18), doneAt: at(-18, '15:00'), billedAt: at(-18, '15:30'), dueDate: day(-17),
      payments: [{ amount: 80_000, date: day(-17), method: '계좌이체', deposit: false }],
    }),
  ];
}
