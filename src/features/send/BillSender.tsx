import { router } from "expo-router";
import { nextBillNo, settledStage, type Deal } from "../../lib/deal/deal";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";
import { SendSheet } from "./SendSheet";

/** 아직 보내지 않은 청구서에 보낼 때 붙을 번호를 채운다. */
export function useBillNo(deal: Deal): Deal {
  const deals = useApp((s) => s.deals);
  return deal.billNo || deal.billedAt ? deal : { ...deal, billNo: nextBillNo(deals, todayInSeoul()) };
}

/** 16-d 청구서 보내기. 보내면 '청구 · 입금 대기'가 되고 16-e로 간다. */
export function BillSender({ deal: saved, open, onClose }: { deal: Deal; open: boolean; onClose: () => void }) {
  const { update } = useApp.getState();
  const deal = useBillNo(saved);
  return (
    <SendSheet
      open={open}
      onClose={onClose}
      kind="bill"
      deal={deal}
      onSent={() => {
        update(deal.id, (d) => {
          const at = new Date().toISOString();
          // 청구서를 보냈으면 작업은 끝난 것이다.
          const next = { ...d, stage: d.stage === "working" ? ("done" as const) : d.stage, doneAt: d.doneAt ?? at, billedAt: at, billNo: deal.billNo, business: d.business ?? useApp.getState().business };
          return { ...next, stage: settledStage(next), changedAt: at };
        });
        router.dismissTo("/");
        router.push(`/deal/${deal.id}/bill-sent`);
      }}
    />
  );
}
