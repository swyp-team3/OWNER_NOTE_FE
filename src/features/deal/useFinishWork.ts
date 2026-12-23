import { router } from "expo-router";
import { remaining, type Deal } from "../../lib/deal/deal";
import { useApp } from "../../store/useApp";

/** 작업 완료로 바꾸고 청구서를 연다(와이어프레임 15 → 16) */
export function useFinishWork() {
  const updateWithUndo = useApp((s) => s.updateWithUndo);
  return (deal: Deal) => {
    const paid = remaining(deal) <= 0; // 작업 전에 다 받은 거래는 청구할 것이 없다
    updateWithUndo(deal.id, () => ({ stage: paid ? "paid" : "billing", doneAt: new Date().toISOString() }), "작업 완료로 표시했어요");
    if (!paid) router.push(`/deal/${deal.id}/bill`);
  };
}
