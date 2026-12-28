import { router, useLocalSearchParams } from "expo-router";
import { Button, NotFound } from "../../../components/ui";
import { SentView } from "../../../features/send/SentView";
import { useDeal } from "../../../store/useApp";

// 9 보내기 완료
export default function Sent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  if (!deal) return <NotFound />;
  return (
    <SentView
      title="견적서를 보냈어요"
      deal={deal}
      steps={[
        { label: "견적서 작성", note: "완료", done: true },
        { label: "견적서 발송", note: "방금 전", done: true },
        { label: "견적 확정", note: "고객 수락 기다리는 중" },
        { label: "작업 · 납품", note: "" },
      ]}
    >
      <Button label="홈으로" kind="plain" onPress={() => router.dismissTo("/")} />
      <Button
        label="거래 상세 보기"
        onPress={() => {
          router.dismissTo("/list");
          router.push(`/deal/${deal.id}`);
        }}
      />
    </SentView>
  );
}
