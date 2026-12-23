import { router } from "expo-router";
import { Text } from "react-native";
import { Button, Card } from "../components/ui";
import { INITIAL, useApp } from "../store/useApp";
import { sampleDeals } from "./sampleDeals";

export function fillSamples() {
  useApp.getState().patch({
    started: true,
    deals: sampleDeals(),
    business: { name: "김사장 에어컨", phone: "010-0000-0000", bank: "국민", account: "000-000-000000", holder: "김사장", number: "" },
    businessAsked: true,
    signedIn: "카카오",
    prices: [
      { name: "에어컨 청소 (벽걸이)", unitPrice: 80_000, usedAt: "2026-12-21" },
      { name: "에어컨 청소 (스탠드)", unitPrice: 80_000, usedAt: "2026-12-21" },
      { name: "보일러 점검", unitPrice: 120_000, usedAt: "2026-12-05" },
    ],
  });
}

export default function DevTools() {
  const { patch, say } = useApp.getState();
  return (
    <Card className="border-dashed border-neutral-500">
      <Text className="text-base font-bold text-neutral-900">시험용 (출시 앱에는 없음)</Text>
      <Text className="text-[13px] leading-5 text-neutral-600">넣은 내용은 이 기기에만 있고 다른 사람에게 보이지 않아요. 실제 고객 정보는 넣지 마세요.</Text>
      <Button
        small
        kind="plain"
        label="예시 거래로 채우기"
        onPress={() => {
          fillSamples();
          say("예시 거래를 넣었어요");
          router.dismissTo("/");
        }}
      />
      <Button
        small
        kind="plain"
        label="모두 지우고 첫 화면부터"
        onPress={() => {
          patch(INITIAL);
          router.dismissTo("/");
        }}
      />
    </Card>
  );
}
