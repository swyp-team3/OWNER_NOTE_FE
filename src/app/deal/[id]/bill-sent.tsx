import { router, useLocalSearchParams } from "expo-router";
import { Button, NotFound } from "../../../components/ui";
import { SentView } from "../../../features/send/SentView";
import { monthDay, stampDay } from "../../../lib/deal/date";
import { formatWon, remaining } from "../../../lib/deal/deal";
import { useDeal } from "../../../store/useApp";

// 16-e 청구서 보내기 완료
export default function BillSent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  if (!deal) return <NotFound />;
  return (
    <SentView
      tab="settle"
      title="청구서를 보냈어요"
      text={`${deal.dueDate ? `${monthDay(deal.dueDate)}까지 ` : ""}${formatWon(remaining(deal))}을 받을 예정이에요\n돈이 들어오면 정산에서 받음을 눌러 주세요`}
      steps={[
        { label: "작업 완료", note: deal.doneAt ? stampDay(deal.doneAt) : "", done: true },
        { label: "청구서 발송", note: "방금 전", done: true },
        { label: "입금 확인", note: "입금 기다리는 중" },
        { label: "거래 완료", note: "" },
      ]}
    >
      <Button label="홈으로" kind="plain" onPress={() => router.dismissTo("/")} />
      <Button label="정산 보기" onPress={() => router.dismissTo("/settle")} />
    </SentView>
  );
}
