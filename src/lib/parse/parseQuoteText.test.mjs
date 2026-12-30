import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAmount, parseQuoteText } from './parseQuoteText.ts';

const TODAY = '2026-12-21'; // 월요일
const parse = (text) => parseQuoteText(text, TODAY);

test('금액 읽기', () => {
  assert.equal(parseAmount('십육만'), 160_000);
  assert.equal(parseAmount('16만 5천'), 165_000);
  assert.equal(parseAmount('160,000'), 160_000);
  assert.equal(parseAmount('이백오십만'), 2_500_000);
  assert.equal(parseAmount('1.5만'), 15_000);
  assert.equal(parseAmount('만'), 10_000);
  assert.equal(parseAmount('가나'), null);
});

test('와이어프레임 2번의 말하기 예시', () => {
  const r = parse('내일 오후 두 시에 강남 래미안 101동 1203호, 김민수 고객님 댁 에어컨 두 대 청소하고 십육만 원이요');
  assert.equal(r.customerName, '김민수');
  assert.equal(r.workDate, '2026-12-22');
  assert.equal(r.workTime, '14:00');
  assert.equal(r.address, '강남 래미안 101동 1203호');
  assert.equal(r.amount, 160_000);
  assert.deepEqual(r.lines, [{ name: '에어컨 청소', quantity: 2, unitPrice: 80_000 }]);
  assert.equal(r.phone, '');
  assert.equal(r.title, '에어컨 청소 2대');
});

test('와이어프레임 2-b번의 카톡 붙여넣기 예시', () => {
  const r = parse(`[카카오톡] 김민수
안녕하세요 사장님~ 내일 오후 2시쯤 에어컨 청소 가능할까요?
벽걸이 1대, 스탠드 1대예요.
주소는 강남구 ○○로 12, 래미안 101동 1203호입니다.
연락처 010-9876-5432`);
  assert.equal(r.customerName, '김민수');
  assert.equal(r.phone, '010-9876-5432');
  assert.equal(r.workDate, '2026-12-22');
  assert.equal(r.workTime, '14:00');
  assert.equal(r.address, '강남구 ○○로 12, 래미안 101동 1203호');
  assert.deepEqual(r.lines, [
    { name: '에어컨 청소 (벽걸이)', quantity: 1, unitPrice: null },
    { name: '에어컨 청소 (스탠드)', quantity: 1, unitPrice: null },
  ]);
  assert.equal(r.amount, null);
});

test('한 대당 금액과 날짜 표현', () => {
  const r = parse('이준호 사장님 12월 24일 오전 10시 간판 교체 세 개 개당 20만원');
  assert.equal(r.customerName, '이준호');
  assert.equal(r.workDate, '2026-12-24');
  assert.equal(r.workTime, '10:00');
  assert.equal(r.amount, 600_000);
  assert.deepEqual(r.lines, [{ name: '간판 교체', quantity: 3, unitPrice: 200_000 }]);
  assert.equal(parse('다음 주 수요일 청소').workDate, '2026-12-30');
  assert.equal(parse('금요일 청소').workDate, '2026-12-25');
  assert.equal(parse('1월 5일 청소').workDate, '2027-01-05');
  assert.equal(parse('2월 30일 청소').workDate, null);
});

test('말하지 않은 칸은 비운다', () => {
  assert.deepEqual(parse(''), {
    customerName: '', phone: '', workDate: null, workTime: null, vagueTime: null, address: '', title: '', lines: [], hasQuantity: false, amount: null, deposit: null, vatMode: null,
  });
  const r = parse('로고 디자인 30만원');
  assert.equal(r.customerName, '');
  assert.deepEqual(r.lines, [{ name: '로고 디자인', quantity: 1, unitPrice: 300_000 }]);
});

test('나누어떨어지지 않는 금액은 한 줄로 둔다', () => {
  assert.deepEqual(parse('문 수리 세 개 10만원').lines, [{ name: '문 수리', quantity: 1, unitPrice: 100_000 }]);
});

test('회당·시간당 금액은 단가로 읽는다', () => {
  assert.equal(parse('과외 4회 회당 5만원').amount, 200_000);
  assert.equal(parse('스냅 촬영 3시간 시간당 7만원').amount, 210_000);
});

test('금액을 여러 번 말하면 하나도 버리지 않는다', () => {
  const r = parse('이번 주 금요일에 홍길동 사장님 간판 교체 80만 원, 배선 5만 원');
  assert.equal(r.customerName, '홍길동');
  assert.equal(r.title, '간판 교체 외 1건');
  assert.equal(r.amount, 850_000);
  assert.deepEqual(r.lines, [{ name: '간판 교체', quantity: 1, unitPrice: 800_000 }, { name: '배선', quantity: 1, unitPrice: 50_000 }]);
  assert.equal(parse('도배 20만원이랑 장판 30만원 합쳐서 50만원').amount, 500_000);
  assert.deepEqual(parse('에어컨 청소 두 대 16만원, 실외기 청소 3만원').lines, [
    { name: '에어컨 청소', quantity: 2, unitPrice: 80_000 }, { name: '실외기 청소', quantity: 1, unitPrice: 30_000 },
  ]);
  assert.equal(parse('문 수리 10만원 손잡이 2만원').lines[1].name, '손잡이');
  assert.equal(parse('입주 청소 42만원 계약금 10만원').amount, 420_000);
});

test('날짜 바로 뒤의 금액', () => {
  const r = parse('12월 28일 20만원 입주 청소');
  assert.equal(r.workDate, '2026-12-28');
  assert.equal(r.amount, 200_000);
});

test('시각 바로 뒤 에어컨의 에를 조사로 떼지 않는다', () => {
  const q = parseQuoteText('김민수 고객님, 내일 오후 2시 에어컨 두 대 청소, 16만 원', '2026-12-23');
  assert.equal(q.title, '에어컨 청소 2대');
  assert.equal(q.workTime, '14:00');
  assert.equal(parseQuoteText('내일 두 시에 에어컨 청소', '2026-12-23').title, '에어컨 청소');
});

test('하나당 금액을 씩·각으로 말해도 단가로 읽는다', () => {
  for (const text of ['에어컨 청소 두 대 8만원씩', '에어컨 청소 2대 각 8만원', '에어컨 청소 2대 각각 8만원이요', '8만원씩 두 대 에어컨 청소', '에어컨 청소 두 대 8만씩'])
    assert.deepEqual(parse(text).lines, [{ name: '에어컨 청소', quantity: 2, unitPrice: 80_000 }], text);
  assert.deepEqual(parse('벽걸이 청소 2대 8만원씩, 스탠드 청소 1대 12만원').lines, [
    { name: '벽걸이 청소', quantity: 2, unitPrice: 80_000 }, { name: '스탠드 청소', quantity: 1, unitPrice: 120_000 },
  ]);
  assert.equal(parse('조각 8만원 설치 2개').amount, 80_000);
});

test('큰 수량과 열셋 이상 우리말 수', () => {
  assert.equal(parse('전단지 인쇄 2500장 장당 100원').amount, 250_000);
  assert.equal(parse('명함 1,000장 인쇄 장당 50원').amount, 50_000);
  assert.equal(parse('의자 수리 열세 개 개당 만원').amount, 130_000);
  assert.equal(parse('의자 수리 열다섯 개 개당 만원').amount, 150_000);
  assert.equal(parse('의자 수리 스무 개 개당 만원').amount, 200_000);
  assert.equal(parse('의자 수리 스물두 개 개당 만원').amount, 220_000);
  assert.deepEqual(parse('명함 인쇄 1,000장 5만원, 전단 인쇄 2,000장 10만원').lines, [
    { name: '명함 인쇄', quantity: 1000, unitPrice: 50 }, { name: '전단 인쇄', quantity: 2000, unitPrice: 50 },
  ]);
});

test('금액을 범위로 말하면 비운다', () => {
  for (const text of ['문 수리 10만~15만원', '문 수리 10~15만원', '문 수리 16만원에서 17만원 사이', '문 수리 16만원 ~ 17만원 정도'])
    assert.deepEqual(parse(text).lines, [{ name: '문 수리', quantity: 1, unitPrice: null }], text);
  assert.equal(parse('안녕하세요~ 김민수 고객님~ 이번 주 금요일 문 수리 10만원~').amount, 100_000);
  assert.equal(parse('안녕하세요~ 김민수 고객님~ 이번 주 금요일 문 수리 10만원~').customerName, '김민수');
});

test('오전인지 오후인지 말하지 않으면 정하지 않고 말한 시간만 따로 둔다', () => {
  const r = parse('내일 두 시에 에어컨 청소');
  assert.deepEqual([r.workDate, r.workTime, r.vagueTime, r.title], ['2026-12-22', null, '2:00', '에어컨 청소']);
  assert.deepEqual([parse('내일 10시 30분 에어컨 청소').workTime, parse('내일 10시 30분 에어컨 청소').vagueTime], [null, '10:30']);
  assert.equal(parse('내일 오후 두 시에 에어컨 청소').vagueTime, null);
  assert.equal(parse('내일 14시 에어컨 청소').workTime, '14:00');
  assert.equal(parse('내일 오전 10시 30분 에어컨 청소').workTime, '10:30');
  assert.equal(parse('내일 낮 12시').workDate, '2026-12-22');
});

test('소수 수량, 동·호수 없는 건물, 할인', () => {
  const floor = parse('장판 12.5평 평당 3만원 시공');
  assert.deepEqual([floor.lines[0].quantity, floor.lines[0].unitPrice, floor.amount], [12.5, 30_000, 375_000]);
  // 홈 화면이 말해 보라고 권하는 문장
  const home = parse('내일 오후 2시 강남 ○○아파트 에어컨 두 대 청소, 16만 원');
  assert.deepEqual([home.address, home.title, home.amount], ['강남 ○○아파트', '에어컨 청소 2대', 160_000]);
  assert.equal(parse('에어컨 청소 2대 16만원인데 만원 할인해서 15만원').amount, null);
  assert.equal(parse('주소는 강남구 1번지, 연락처 010-9876-5432 에어컨 청소 16만원').address, '강남구 1번지');
  assert.equal(parse('에어컨 청소 8만원. 주소는 서울시 강남구 ○○로 12입니다').address, '서울시 강남구 ○○로 12');
});

test('카톡 점검 예문 10개', () => {
  const row = (r) => r.lines.map((l) => [l.name, l.quantity, l.unitPrice]);
  const cases = [
    ['내일 오후 2시 강남구 역삼동 래미안 101동 1203호 김민수 고객님 에어컨 두 대 청소 16만원이요', { customerName: '김민수', workDate: '2026-12-29', workTime: '14:00', address: '강남구 역삼동 래미안 101동 1203호', amount: 160_000 }, [['에어컨 청소', 2, 80_000]]],
    ['안녕하세요 숨고 보고 연락드려요. 32평 입주청소 얼마인가요? 1월 9일 이사라 8일 오전에 가능하실까요? 주소는 수원시 영통구 매탄로 12입니다', { workDate: '2027-01-08', workTime: null, address: '수원시 영통구 매탄로 12', title: '입주청소 32평', amount: null }, [['입주청소', 32, null]]],
    ['사장님 화장실 수전 교체랑 세면대 배수관 교체 같이 하면 얼마예요? 수전은 저희가 사놨어요. 다음주 화요일 오후 3시쯤이요', { customerName: '', workDate: '2027-01-05', workTime: '15:00', amount: null }, [['화장실 수전 교체', 1, null], ['세면대 배수관 교체', 1, null]]],
    ['벽걸이 2대 스탠드 1대 청소 부탁드립니다. 벽걸이 8만원 스탠드 13만원 맞죠? 010-1234-5678 박지영입니다', { customerName: '박지영', phone: '010-1234-5678', amount: 290_000 }, [['벽걸이', 2, 80_000], ['스탠드', 1, 130_000]]],
    ['도배 거실이랑 방 두 개, 실크벽지로 해서 백팔십만 원에 하기로 했고 계약금 오십만 원 먼저 받기로 했어요. 이정우 씨', { customerName: '이정우', deposit: 500_000, amount: 1_800_000 }, [['도배 (거실이랑 방 두 개)', 1, 1_800_000]]],
    ['로고 디자인 시안 3개 해서 80만원, 명함 디자인 15만원 추가요. 1월 15일까지 부탁드려요. 한결카페', { customerName: '한결카페', workDate: '2027-01-15', amount: 950_000 }, [['로고 디자인', 1, 800_000], ['명함 디자인', 1, 150_000]]],
    ['누수 탐지 25만원에 배관 수리 별도 35만원 총 60만원 부가세 별도입니다 부천시 상동로 45', { address: '부천시 상동로 45', vatMode: 'separate', amount: 600_000 }, [['누수 탐지', 1, 250_000], ['배관 수리', 1, 350_000]]],
    ['보일러 점검하고 부품 교체했는데 출장비 3만원 부품비 7만5천원 공임 5만원이에요 최영호 사장님 댁', { customerName: '최영호', amount: 155_000 }, [['출장비', 1, 30_000], ['부품비', 1, 75_000], ['공임', 1, 50_000]]],
    ['토요일에 소파 3인용이랑 매트리스 퀸 두 개 청소요 소파 9만원 매트리스는 개당 6만원', { workDate: '2027-01-02', amount: 210_000 }, [['소파', 1, 90_000], ['매트리스', 2, 60_000]]],
    ['영상 편집 10분짜리 네 편, 편당 12만 원이고 자막 포함이에요. 정다은 대표님', { customerName: '정다은', title: '영상 편집 4편', amount: 480_000 }, [['영상 편집', 4, 120_000]]],
  ];
  for (const [text, want, lines] of cases) {
    const r = parseQuoteText(text, '2026-12-28');
    for (const [key, value] of Object.entries(want)) assert.equal(r[key], value, `${key}: ${text}`);
    assert.deepEqual(row(r), lines, text);
  }
});

test('어느 금액인지 모르면 비우고, 합계를 말하면 합계와 맞는 쪽으로 읽는다', () => {
  for (const text of ['도배 100만원? 90만원에 해드릴게요', '예산은 200만원이고 욕실 타일 시공', '에어컨 청소 2대요. 에어컨 청소 16만원 맞을까요', '벽걸이 8만원 2대, 스탠드 13만원 1대', '행사 사회 40만원에 음향 대여 25만원, 총 70만원', '입주청소 32평 시간당 3만원', '청소 1, 2만원', '작년에는 5만원에 했는데 보일러 점검 얼마예요', '하수구 청소 12만원 고압 세척까지 하면 20만원이래요', '욕실 줄눈 시공 2곳 곳당 15만원, 현관 줄눈 7만원 서비스로 5만원에 해드릴게요', '통역 하루 45만원 이틀이요'])
    assert.equal(parse(text).amount, null, text);
  assert.equal(parse('벽걸이 8만원 2대, 스탠드 13만원 1대 총 29만원').amount, 290_000);
  assert.equal(parse('벽걸이 2대 스탠드 1대요. 벽걸이 16만원 스탠드 13만원 총 29만원').amount, 290_000);
  assert.equal(parse('화분 5만원짜리 2개').amount, 100_000);
  assert.equal(parse('욕실 줄눈 시공 2곳 곳당 15만원, 현관 줄눈 7만원').amount, 370_000);
  assert.equal(parse('방문 도색 비용이 십만원').amount, 100_000);
  assert.deepEqual([parse('도배 80만원 장판 30만원 계약금 20만원').amount, parse('도배 80만원 장판 30만원 계약금 20만원').deposit], [1_100_000, 200_000]);
  assert.equal(parse('수학 과외 주 2회 8회 회당 4만원').amount, 320_000);
});

test('하나로 정할 수 없는 날과 주소가 아닌 숫자는 읽지 않는다', () => {
  assert.equal(parse('토요일이나 일요일에 커튼 설치').workDate, null);
  assert.equal(parse('매주 화요일 과외').workDate, null);
  assert.equal(parse('3일 걸려요 도배').workDate, null);
  assert.equal(parse('내일모레 청소').workDate, '2026-12-23');
  assert.equal(parse('다다음주 화요일 청소').workDate, '2027-01-05');
  assert.equal(parse('도배 50만원 추가로 3만원').address, '');
  assert.equal(parse('거실 도배 60만원 부가세 별도로 부탁드려요').vatMode, 'separate');
  assert.equal(parse('도배 100만원 부가세 별도인가요?').vatMode, null);
});

test('이름을 앞, 가운데, 끝 어디에 말해도 읽는다', () => {
  const name = (text) => parseQuoteText(text, '2026-12-28').customerName;
  for (const text of ['김민수 고객님 에어컨 청소 두 대 16만원 내일 오후 2시', '에어컨 청소 두 대 16만원이고 내일 오후 2시예요 김민수예요', '16만원에 에어컨 청소 두 대, 내일 오후 두 시, 고객은 김민수', '김민수예요. 내일 2시쯤 에어컨 청소 부탁드려요'])
    assert.equal(name(text), '김민수', text);
  for (const text of ['내일 와 주세요 조명등입니다', '교체해 주세요. 유리창이에요', '고객은 이사중이에요', '청소 부탁드려요 고객은 내일 가능'])
    assert.equal(name(text), '', text);
});

test('줄을 바꿔 쓴 주소도 끝까지 읽는다', () => {
  for (const cut of [',\n', '\n']) assert.equal(parseQuoteText(`주소는 강남구 ○○로 12${cut}래미안 101동 1203호입니다. 내일 청소`, '2026-12-28').address, '강남구 ○○로 12, 래미안 101동 1203호');
  assert.equal(parseQuoteText('부천시 중동로 12\n도배 2곳 30만원', '2026-12-28').address, '부천시 중동로 12');
});
