import { useLocalSearchParams } from "expo-router";
import { Text } from "../../../components/text";
import { NotFound } from "../../../components/ui";
import { SentView } from "../../../features/send/SentView";
import { monthDay } from "../../../lib/deal/date";
import { formatWon, remaining } from "../../../lib/deal/deal";
import { useDeal } from "../../../store/useApp";

// 16-e 청구서 보내기 완료
export default function BillSent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  if (!deal) return <NotFound />;
  return (
    <SentView title="청구서를 보냈어요" steps={["견적서 작성", "견적서 발송", "견적서 확정", "작업 · 납품", "청구", "입금 확인"]}>
      <Text className="text-center text-sm text-neutral-700">
        {deal.dueDate ? `${monthDay(deal.dueDate)}에 ` : ""}
        {formatWon(remaining(deal))}이 입금될 예정이에요.{"\n"}입금 확인 후 입금을 등록해주세요.
      </Text>
    </SentView>
  );
}
