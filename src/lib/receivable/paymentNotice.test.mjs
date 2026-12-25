import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paymentNotice, TONES } from './paymentNotice.ts';

const input = { title: '간판 LED 교체', remaining: '550,000원', partial: true, late: false, account: '○○은행 123-456-789012 김사장' };

test('입금 안내: 와이어프레임 18-a와 18의 문구', () => {
  assert.equal(
    paymentNotice('friendly', input),
    '고객님, 안녕하세요!\n간판 LED 교체 잔금 550,000원 입금 안내드려요.\n\n입금 계좌: ○○은행 123-456-789012 김사장\n좋은 하루 보내세요 :)',
  );
  assert.equal(
    paymentNotice('polite', { ...input, title: '보일러 점검', remaining: '120,000원', partial: false, late: true }),
    '고객님, 안녕하세요.\n보일러 점검 대금 120,000원이 아직 확인되지 않아 다시 안내드립니다.\n\n입금 계좌: ○○은행 123-456-789012 김사장\n확인 부탁드립니다. 감사합니다.',
  );
});

test('말투를 바꾸면 문구가 바뀌고, 작업명·금액·계좌는 항상 들어간다', () => {
  for (const late of [true, false]) {
    const all = TONES.map(({ key }) => paymentNotice(key, { ...input, late }));
    assert.equal(new Set(all).size, 3);
    for (const text of all) for (const part of [input.title, input.remaining, input.account]) assert.ok(text.includes(part));
  }
});
