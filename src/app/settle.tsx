import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../components/text";
import { Badge, Card, Chips, Empty, Pair, Row, Screen } from "../components/ui";
import { useToday } from "../components/useToday";
import { DealHead, DueSheet, PaymentSheet, payNote, Tile, useDue, Won } from "../features/deal/parts";
import { shortDate } from "../lib/deal/date";
import { formatWon, isReceivable, remaining, type Deal } from "../lib/deal/deal";
import { sortByDueDate } from "../lib/receivable/receivable";
import { useApp } from "../store/useApp";

type Filter = "due" | "late" | "none";

// 21 정산(받을 돈), 21-b, 21-c 빈 상태
export default function Settle() {
  const today = useToday();
  const deals = useApp((s) => s.deals);
  const due = useDue();
  const [filters, setFilters] = useState<Filter[]>(["due", "late", "none"]);
  const [paying, setPaying] = useState<Deal | null>(null);
  const [dating, setDating] = useState<Deal | null>(null);
  const all = sortByDueDate(deals.filter(isReceivable));
  const kindOf = (deal: Deal): Filter => (!deal.dueDate ? "none" : due(deal).late ? "late" : "due");
  const count = (key: Filter) => all.filter((d) => kindOf(d) === key).length;
  const shown = all.filter((d) => filters.includes(kindOf(d)));

  const back = { left: "back" as const, onLeft: () => router.dismissTo("/") };

  if (all.length === 0) {
    const month = deals.flatMap((d) => d.payments).filter((p) => p.date.slice(0, 7) === today.slice(0, 7));
    return (
      <Screen title="정산" page="deal" {...back} tab="settle" fab>
        <Empty mark="✓" title="받을 돈이 없어요" text={month.length ? "보낸 견적이 모두 입금됐어요" : "작업을 완료하면 여기에 모여요"}>
          <Card>
            <Row label="이번 달 받은 돈" value={formatWon(month.reduce((n, p) => n + p.amount, 0))} />
            <Row label="완료한 거래" value={`${deals.filter((d) => d.stage === "paid").length}건`} />
          </Card>
        </Empty>
      </Screen>
    );
  }

  return (
    <Screen title="정산" page="deal" {...back} tab="settle" fab>
      <View className="-mt-1 gap-5">
        <View className="gap-4">
          <View>
            <Text className="text-sm font-semibold text-neutral-600">정산 예정 금액</Text>
            <Won size="3xl" amount={all.reduce((n, d) => n + remaining(d), 0)} />
          </View>
          <Chips
            items={[
              { key: "due", label: `입금 예정 ${count("due")}` },
              { key: "late", label: `입금 지연 ${count("late")}` },
              { key: "none", label: `입금일 미정 ${count("none")}` },
            ]}
            value={filters}
            onChange={(key) => setFilters(filters.includes(key) ? filters.filter((f) => f !== key) : [...filters, key])}
          />
        </View>
        <View className="-mx-4 h-2 bg-white" />
        <View className="gap-4">
          <View className="flex-row justify-between">
            <Text className="text-xs font-medium text-neutral-600">{shown.length}건</Text>
            <Text className="text-xs font-medium text-neutral-600">입금일 순</Text>
          </View>
          {shown.length === 0 ? <Text className="py-8 text-center text-base text-neutral-500">해당하는 거래가 없어요</Text> : null}
          <View className="gap-3">
            {shown.map((deal) => (
              <View key={deal.id} className="gap-4 rounded-xl bg-white p-4">
                <Pressable className="gap-4 active:opacity-60" accessibilityRole="button" accessibilityHint="거래 상세로 이동" onPress={() => router.push(`/deal/${deal.id}`)}>
                  <View className="flex-row items-center justify-between gap-2">
                    <Badge text={due(deal).badge} />
                    {deal.dueDate ? <Text className="text-xs text-neutral-600">{shortDate(deal.dueDate)} 예정</Text> : null}
                  </View>
                  <DealHead deal={deal} amount={remaining(deal)} note={payNote(deal)} />
                </Pressable>
                <Pair>
                  {deal.dueDate ? (
                    <Tile label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
                  ) : (
                    <Tile label="입금일 기록" accessibilityLabel="입금 예정일 입력" onPress={() => setDating(deal)} />
                  )}
                  <Tile tone="tint" label="입금 기록" onPress={() => setPaying(deal)} />
                </Pair>
              </View>
            ))}
          </View>
        </View>
      </View>
      <PaymentSheet deal={paying} onClose={() => setPaying(null)} />
      <DueSheet deal={dating} onClose={() => setDating(null)} />
    </Screen>
  );
}
