import { newSteps, type Deal, type Step } from '../lib/deal/deal.ts';
import { todayInSeoul } from '../lib/receivable/receivable.ts';

// 개발용 더미. 출시 앱에는 들어가지 않으며 API 형식의 기준이 아니다. 백엔드 명세가 나오면 이쪽을 맞춘다.
export function dummyDeals(now: Date = new Date()): Deal[] {
  const day = (offset: number) => todayInSeoul(new Date(now.getTime() + offset * 86_400_000));
  const steps = (...done: Step[]) => {
    const all = newSteps();
    for (const step of done) all[step] = 'done';
    return all;
  };
  const accepted = steps('write', 'send', 'confirm');
  const make = (n: number, jobName: string, unitPrice: number, rest: Partial<Deal>): Deal => ({
    id: `test-${n}`,
    customerName: `테스트 고객 ${n}`,
    jobName,
    workDate: day(3),
    address: '',
    lines: [{ name: jobName, quantity: 1, unitPrice }],
    vatMode: 'separate',
    sourceText: '',
    steps: steps('write'),
    viewedAt: null,
    dueDate: null,
    ...rest,
  });

  return [
    make(1, '로고 디자인', 300_000, { workDate: null }),
    make(2, '제품 사진 촬영', 450_000, { steps: steps('write', 'send'), vatMode: 'none' }),
    make(3, '에어컨 청소', 80_000, {
      steps: steps('write', 'send'),
      viewedAt: now.toISOString(),
      lines: [{ name: '벽걸이 에어컨 청소', quantity: 3, unitPrice: 80_000 }],
      vatMode: 'included',
    }),
    make(4, '홈페이지 제작', 2_500_000, { steps: accepted, dueDate: day(7) }),
    make(5, '행사 진행', 600_000, { steps: { ...accepted, deliver: 'done' }, dueDate: day(0) }),
    make(6, '영상 편집', 900_000, { steps: { ...accepted, deliver: 'done', bill: 'done' }, dueDate: day(-3) }),
    make(7, '이사 청소', 350_000, { steps: { ...accepted } }),
    make(8, '번역', 200_000, {
      steps: steps('write', 'send', 'confirm', 'deliver', 'bill', 'pay'),
      dueDate: day(-10),
    }),
    make(9, '이름과 작업 이름이 아주 길 때 화면이 어떻게 보이는지 확인하는 거래', 98_765_432, {
      customerName: '테스트 고객 9 이름이 아주 긴 주식회사 테스트상사 서울지점',
      steps: accepted,
      dueDate: day(45),
    }),
  ];
}
