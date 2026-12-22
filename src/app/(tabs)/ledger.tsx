import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button, Screen } from "../../components/ui";
import { dealTotal, formatWon, receivables, receivableTotal } from "../../lib/deal/deal";
import { useToday } from "../../components/useToday";
import { dueLabel, sortByDueDate } from "../../lib/receivable/receivable";
import { useDeals } from "../../store/useDeals";

export default function Ledger() {
  const deals = useDeals((s) => s.deals);
  const setStep = useDeals((s) => s.setStep);
  const [lastPaidId, setLastPaidId] = useState<string | null>(null);

  const today = useToday();
  const items = sortByDueDate(receivables(deals));
  const lastPaid = deals.find((deal) => deal.id === lastPaidId && deal.steps.pay === "done");

  return (
    <Screen title="받을 돈" back={false}>
      <Text className="text-3xl font-bold tracking-tight text-slate-900">{formatWon(receivableTotal(deals))}</Text>
      {lastPaid ? (
        <View className="gap-3 rounded-xl bg-slate-100 p-4" accessibilityLiveRegion="polite">
          <Text className="text-base text-slate-900">
            {lastPaid.customerName || "고객 이름 없음"} · {formatWon(dealTotal(lastPaid))}
            {"\n"}받음으로 처리했어요.
          </Text>
          <Button label="되돌리기" kind="plain" onPress={() => setStep(lastPaid.id, "pay", "todo")} />
        </View>
      ) : null}
      {items.length === 0 ? (
        <Text className="py-4 text-base text-slate-600">
          받을 돈이 없어요.{"\n"}고객이 견적을 수락하면 여기에 보여요.
        </Text>
      ) : (
        items.map((deal) => {
          const late = deal.dueDate !== null && deal.dueDate < today;
          return (
            <View key={deal.id} className="gap-3 rounded-xl border border-slate-200 p-4">
              <Pressable
                className="min-h-[44px] gap-1 active:opacity-50"
                accessibilityRole="button"
                accessibilityHint="거래 상세를 엽니다"
                onPress={() => router.push(`/deal/${deal.id}`)}
              >
                <View className="flex-row justify-between gap-3">
                  <Text className="flex-1 text-base font-semibold text-slate-900">
                    {deal.customerName || "고객 이름 없음"}
                  </Text>
                  <Text className={`text-base font-semibold ${late ? "text-red-700" : "text-slate-700"}`}>
                    {dueLabel(deal.dueDate, today)}
                  </Text>
                </View>
                <Text className="text-sm text-slate-600">{deal.jobName || "작업 이름 없음"}</Text>
                <Text className="text-xl font-bold text-slate-900">{formatWon(dealTotal(deal))}</Text>
                {deal.dueDate ? <Text className="text-sm text-slate-600">입금 예정일 {deal.dueDate}</Text> : null}
              </Pressable>
              {dealTotal(deal) > 0 ? (
                <Button
                  label="입금 안내"
                  kind="plain"
                  onPress={() => router.push(`/deal/${deal.id}/payment-notice`)}
                />
              ) : null}
              <Button
                label="받음"
                onPress={() => {
                  setStep(deal.id, "pay", "done");
                  setLastPaidId(deal.id);
                }}
              />
            </View>
          );
        })
      )}
    </Screen>
  );
}
