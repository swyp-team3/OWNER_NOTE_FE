import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Button, Field, Screen } from "../../../components/ui";
import { parseDate } from "../../../features/estimate/estimate";
import { todayInSeoul } from "../../../lib/receivable/receivable";
import { useDeals } from "../../../store/useDeals";

const QUICK_DAYS = [
  { label: "오늘", days: 0 },
  { label: "7일 뒤", days: 7 },
  { label: "30일 뒤", days: 30 },
];

export default function DueDate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeals((s) => s.deals.find((d) => d.id === id));
  const updateDeal = useDeals((s) => s.updateDeal);
  const [text, setText] = useState(deal?.dueDate ?? "");
  const [error, setError] = useState<string>();

  if (!deal) {
    return (
      <Screen title="거래를 찾을 수 없어요">
        <Button label="홈으로" onPress={() => router.dismissTo("/")} />
      </Screen>
    );
  }

  const change = (value: string) => {
    setText(value);
    setError(undefined);
  };

  const save = (dueDate: string | null) => {
    updateDeal(deal.id, { dueDate });
    router.dismissTo(`/deal/${deal.id}`);
  };

  const submit = () => {
    const date = parseDate(text);
    if (date) save(date);
    else setError("날짜를 확인해 주세요. 예: 20261224");
  };

  return (
    <Screen title="입금 예정일">
      <View className="flex-row gap-2">
        {QUICK_DAYS.map(({ label, days }) => (
          <View key={label} className="flex-1">
            <Button
              label={label}
              kind="plain"
              onPress={() => change(todayInSeoul(new Date(Date.now() + days * 86_400_000)))}
            />
          </View>
        ))}
      </View>
      <Field
        label="날짜"
        placeholder="예: 20261224"
        keyboardType="number-pad"
        value={text}
        onChangeText={change}
        onSubmitEditing={submit}
        error={error}
      />
      <Button label="저장" onPress={submit} />
      {deal.dueDate ? <Button label="예정일 지우기" kind="plain" onPress={() => save(null)} /> : null}
      <Button label="취소" kind="plain" onPress={() => router.dismissTo(`/deal/${deal.id}`)} />
    </Screen>
  );
}
