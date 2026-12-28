import assert from "node:assert/strict";
import { test } from "node:test";
import { begin, hear, nextRound, written } from "./transcript.ts";

const play = (steps, text = "") =>
  written(steps.reduce((h, s) => (s === "end" ? nextRound(h) : (hear(h, s) ?? h)), begin(text)));

test("중간 결과는 뒤에 붙지 않고 바뀐다", () => {
  assert.equal(play(["내일", "내일 오후", "내일 오후 두시"]), "내일 오후 두시");
});

test("끊긴 뒤 늦게 온 앞 회차의 확정 결과는 다시 붙지 않는다 (12-28 아이폰에서 두 번 적힌 경우)", () => {
  const said = "내일 오후 두시에 강남 래미안 101동 1203호 김민수 고객님 댁 에어컨 두대 청소 하고 16 만원이요";
  assert.equal(play(["내일 오후", said, "end", said]), said);
  assert.equal(play(["내일 오후", said, "end", said, "end", said, "end"]), said);
});

test("쉬었다 이어 말하면 뒤에 붙고, 늦은 결과가 섞여도 한 번씩만 남는다", () => {
  assert.equal(play(["에어컨 두 대", "end", "에어컨 두 대", "십육만", "십육만 원이요"]), "에어컨 두 대 십육만 원이요");
});

test("적어 둔 글 뒤에 이어 적고, 빈 결과는 지나친다", () => {
  assert.equal(play(["", "욕실 청소", "end", " "], "김민수 고객 "), "김민수 고객 욕실 청소");
});
