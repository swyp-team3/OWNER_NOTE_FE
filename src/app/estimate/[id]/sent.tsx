import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { Button, Card, NotFound, Pair, Screen, TextLink } from "../../../components/ui";
import { useDeal } from "../../../store/useApp";

// 9 보내기 완료
export default function Sent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  if (!deal) return <NotFound />;
  const steps = [
    ["견적서 작성", "완료", true],
    ["견적서 발송", "방금 전", true],
    ["견적 확정", deal.acceptedAt ? "완료" : "고객 수락 기다리는 중", Boolean(deal.acceptedAt)],
    ["작업 · 납품", "", false],
  ] satisfies [string, string, boolean][];
  return (
    <Screen
      tab="new"
      footer={
        <Pair>
          <Button label="홈으로" kind="plain" onPress={() => router.dismissTo("/")} />
          <Button
            label="거래 상세 보기"
            onPress={() => {
              router.dismissTo("/list");
              router.push(`/deal/${deal.id}`);
            }}
          />
        </Pair>
      }
    >
      <View className="grow items-center justify-center gap-4 py-8">
        <View className="h-24 w-24 items-center justify-center rounded-full bg-neutral-900">
          <Text className="text-4xl text-white">✓</Text>
        </View>
        <Text className="text-2xl font-bold text-neutral-900" accessibilityRole="header">
          견적서를 보냈어요
        </Text>
        <Text className="text-center text-[15px] leading-6 text-neutral-600">
          {deal.acceptedAt ? `${deal.customerName} 님이 견적을 수락했어요` : `${deal.customerName} 님이 견적서를 열거나 수락하면\n바로 알려 드릴게요`}
        </Text>
        <Card soft className="w-full">
          {steps.map(([label, note, on], i) => (
            <View key={label} className="flex-row items-center gap-3">
              <View className={`h-6 w-6 items-center justify-center rounded-full border ${on ? "border-neutral-900 bg-neutral-900" : "border-neutral-400 bg-white"}`}>
                <Text className={`text-xs font-bold ${on ? "text-white" : "text-neutral-700"}`}>{on ? "✓" : i + 1}</Text>
              </View>
              <Text className={`flex-1 text-[15px] ${i === 2 ? "font-bold" : ""} ${i === 3 ? "text-neutral-500" : "text-neutral-900"}`}>{label}</Text>
              <Text className="text-[13px] text-neutral-600">{note}</Text>
            </View>
          ))}
        </Card>
        <TextLink label="고객이 보게 될 화면 보기 ›" center onPress={() => router.push(`/customer/${deal.id}`)} />
      </View>
    </Screen>
  );
}
