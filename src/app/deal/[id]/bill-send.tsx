import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { NotFound } from "../../../components/ui";
import { SendPage } from "../../../features/send/SendPage";
import { billMessage } from "../../../features/send/share";
import { useBillNo } from "../../../features/send/useBillNo";
import { settledStage, type Deal } from "../../../lib/deal/deal";
import { useApp, useDeal } from "../../../store/useApp";

// 16-d 청구서 보내기. 보내면 '청구 · 입금 대기'가 되고 16-e로 간다.
export default function BillSend() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  return deal ? <Body deal={deal} /> : <NotFound />;
}

function Body({ deal: saved }: { deal: Deal }) {
  const { update, say } = useApp.getState();
  const deal = useBillNo(saved);
  const [message, setMessage] = useState(() => billMessage(deal));
  return (
    <SendPage
      title="청구서 보내기"
      deal={deal}
      paper="bill"
      badge="청구 중"
      message={message}
      onMessage={setMessage}
      blocked={() => (useApp.getState().deals.find((d) => d.id === deal.id)?.billedAt ? "이미 보낸 청구서예요" : undefined)}
      onSent={(copied) => {
        if (copied) say("문구를 복사했어요. 카카오톡에 붙여 보내 주세요");
        update(deal.id, (d) => {
          const at = new Date().toISOString();
          // 청구서를 보냈으면 작업은 끝난 것이다.
          const change = { stage: d.stage === "working" ? ("done" as const) : d.stage, doneAt: d.doneAt ?? at, billedAt: at, billNo: deal.billNo, business: d.business ?? useApp.getState().business };
          return { ...change, stage: settledStage({ ...d, ...change }) };
        });
        router.dismissTo("/");
        router.push(`/deal/${deal.id}/bill-sent`);
      }}
    />
  );
}
