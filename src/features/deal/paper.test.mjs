import assert from 'node:assert/strict';
import test from 'node:test';
import { paperData, paperHtml, paperName } from './paper.ts';

const deal = {
  id: 'a', no: 'Q-20261226-001', stage: 'sent', customerName: '김<b>민수', phone: '', customerType: 'business', company: '가/나 상사', companyNumber: '', address: '서울',
  title: '에어컨 청소', workDate: '2026-12-28', lines: [{ name: '청소', unit: '대', quantity: 2, unitPrice: 80000 }], vatMode: 'separate', deposit: { kind: '30', amount: 0 },
  business: null, dueDate: null, note: '첫 줄\n둘째 줄', billNote: '', added: [{ name: '부품', note: '', amount: 11000 }], deducted: [], payments: [{ amount: 52800, date: '2026-12-27', method: '현금', deposit: true }],
  createdAt: '2026-12-26T01:00:00.000Z', sentAt: '2026-12-26T02:00:00.000Z', billedAt: '2026-12-28T01:00:00.000Z',
};
const me = { name: '연습 상점', ceo: '김사장', address: '서울', bizType: '서비스', bizItem: '청소', phone: '010', bank: '국민', account: '1', holder: '김사장', number: '' };

test('견적서 PDF: 합계, 계약금, 비고가 들어가고 넣은 글이 태그가 되지 않는다', () => {
  const html = paperHtml(deal, me, 'quote');
  for (const text of ['견적서</h1>', '176,000원', '계약금 30% 52,800원', '첫 줄<br>둘째 줄', '김&lt;b&gt;민수', '견적번호 Q-20261226-001', '위 금액은 부가가치세 포함 금액입니다.']) assert.ok(html.includes(text), text);
  assert.ok(!html.includes('등록번호'));
});
test('업태·종목은 비우면 견적서에서 빠지고, 품목별 부가세가 줄마다 적힌다', () => {
  const html = paperHtml({ ...deal, lines: [...deal.lines, { name: '출장비', unit: '', quantity: 1, unitPrice: 20000, vatMode: 'none' }] }, { ...me, bizType: '', bizItem: '' }, 'quote');
  assert.ok(!html.includes('업태') && !html.includes('종목'));
  assert.ok(html.includes('196,000원') && html.includes('위 금액은 부가가치세 포함 금액입니다.'));
  const one = paperHtml(deal, { ...me, bizItem: '' }, 'quote');
  assert.ok(one.includes('업태') && !one.includes('종목'));
});
test('청구서 PDF: 처음 견적 + 추가 - 받은 돈', () => {
  assert.equal(paperData(deal, me, 'bill').due, 176000 + 11000 - 52800);
  const html = paperHtml({ ...deal, billNo: 'B-20261228-002', customerType: 'business', companyNumber: '123-45-67890' }, me, 'bill');
  for (const text of ['청구서</h1>', '134,200원', '− 52,800', '청구번호 B-20261228-002', '등록번호 123-45-67890', '세금계산서를 대신하지 않습니다']) assert.ok(html.includes(text), text);
});
test('파일 이름에 쓸 수 없는 글자를 뺀다', () => assert.match(paperName(deal, 'quote'), /^견적서_[^\\/:*?"<>|\s]+_Q-20261226-001\.pdf$/));
test('보내기 전에는 견적번호를 넣지 않는다', () => {
  const draft = { ...deal, sentAt: null };
  assert.ok(!/견적번호|Q-2026/.test(paperHtml(draft, me, 'quote')));
  assert.ok(!paperName(draft, 'quote').includes('Q-2026'));
});
test('청구서 줄의 세액은 항목마다 고른 부가세를 따른다', () => {
  const line = (vatMode, quantity = 1) => ({ quantity, unit: '개', unitPrice: 50_000, vatMode });
  const add = (amount, l) => ({ name: '배선', note: '', amount, line: l });
  const { rows, due } = paperData({ ...deal, payments: [], added: [add(50_000, line('none')), add(50_000, line('included')), add(110_000, line('separate', 2))] }, me, 'bill');
  assert.deepEqual(rows.slice(1).map((r) => [r.unit, r.quantity, r.unitPrice, r.supply, r.vat]), [['개', 1, 50_000, 50_000, 0], ['개', 1, 45_455, 45_455, 4_545], ['개', 2, 50_000, 100_000, 10_000]]);
  assert.equal(rows.reduce((n, r) => n + r.supply + r.vat, 0), due);
  const free = { ...deal, vatMode: 'none', payments: [], added: [] };
  assert.equal(paperData(free, me, 'bill').vatNote, '부가세 미적용');
  assert.equal(paperData({ ...free, added: [add(55_000, line('separate'))] }, me, 'bill').vatNote, '부가세 포함');
});
