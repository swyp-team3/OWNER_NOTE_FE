import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../components/text";
import { Badge, Button, Card, Chips, Empty, Pair, Row, Screen } from "../components/ui";
import { useToday } from "../components/useToday";
import { DueSheet, PaymentSheet, useDue } from "../features/deal/parts";
import { shortDate, weekEnd } from "../lib/deal/date";
import { dealName, depositTotal, formatWon, isReceivable, paidTotal, remaining, type Deal } from "../lib/deal/deal";
import { sortByDueDate } from "../lib/receivable/receivable";
import { useApp } from "../store/useApp";

type Filter = "all" | "late" | "today" | "week";

// 21 정산(받을 돈), 21-b, 21-c 빈 상태
export default function Settle() {
  const today = useToday();
  const deals = useApp((s) => s.deals);
  const due = useDue();
  const [filter, setFilter] = useState<Filter>("all");
  const [paying, setPaying] = useState<Deal | null>(null);
  const [dating, setDating] = useState<Deal | null>(null);
  const all = sortByDueDate(deals.filter(isReceivable));
  const week = weekEnd(today);
  const pick: Record<Filter, Deal[]> = {
    all,
    late: all.filter((d) => due(d).late),
    today: all.filter((d) => due(d).today),
    // '이번 주'는 일요일까지다(ERD용 요구사항 명세서 12-26).
    week: all.filter((d) => d.dueDate !== null && d.dueDate >= today && d.dueDate <= week),
  };

  const back = { left: "back" as const, onLeft: () => router.dismissTo("/") };

  if (all.length === 0) {
    const month = deals.flatMap((d) => d.payments).filter((p) => p.date.slice(0, 7) === today.slice(0, 7));
    return (
      <Screen title="받을 돈" {...back} tab="settle">
        <Empty mark="✓" title="받을 돈이 없어요" text={month.length ? "보낸 견적이 모두 입금됐어요" : "작업을 완료하면 여기에 모여요"}>
          <Card soft>
            <Row label="이번 달 받은 돈" value={formatWon(month.reduce((n, p) => n + p.amount, 0))} />
            <Row label="완료한 거래" value={`${deals.filter((d) => d.stage === "paid").length}건`} />
          </Card>
        </Empty>
      </Screen>
    );
  }

  return (
    <Screen title="정산" {...back} tab="settle">
      <Card soft>
        <Text className="text-sm text-neutral-700">아직 받지 못한 돈</Text>
        <Text className="text-2xl font-bold tracking-tight text-neutral-900">
          {formatWon(all.reduce((n, d) => n + remaining(d), 0))} · {all.length}건
        </Text>
      </Card>
      <Chips
        items={[
          { key: "all", label: `전체 ${all.length}` },
          { key: "late", label: `지남 ${pick.late.length}` },
          { key: "today", label: `오늘 ${pick.today.length}` },
          { key: "week", label: `이번 주 ${pick.week.length}` },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {pick[filter].length === 0 ? <Text className="py-8 text-center text-[15px] text-neutral-600">해당하는 거래가 없어요</Text> : null}
      {pick[filter].map((deal) => {
        const { label, late } = due(deal);
        return (
          <View key={deal.id} className={`gap-1.5 rounded-2xl border p-4 ${deal.dueDate ? "border-neutral-300" : "border-dashed border-neutral-400"}`}>
            <Pressable className="gap-1.5 active:opacity-60" accessibilityRole="button" accessibilityHint="거래 상세로 이동" onPress={() => router.push(`/deal/${deal.id}`)}>
              <View className="flex-row items-center justify-between gap-2">
                <Badge dark={late} text={label} />
                <Text className="shrink text-right text-[13px] text-neutral-600">
                  {paidTotal(deal)
                    ? `${depositTotal(deal) === paidTotal(deal) ? "계약금" : "일부"} ${formatWon(paidTotal(deal))} 받음`
                    : deal.dueDate
                      ? `${shortDate(deal.dueDate)} 예정`
                      : ""}
                </Text>
              </View>
              <Text className="text-[15px] font-semibold text-neutral-900">{dealName(deal)}</Text>
              <Text className="pb-1 text-lg font-bold text-neutral-900">{formatWon(remaining(deal))}</Text>
            </Pressable>
            <Pair>
              {deal.dueDate ? (
                <Button small kind="plain" label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
              ) : (
                <Button small kind="plain" label="입금 예정일 입력" onPress={() => setDating(deal)} />
              )}
              <Button small label="받음" onPress={() => setPaying(deal)} />
            </Pair>
          </View>
        );
      })}
      <PaymentSheet deal={paying} onClose={() => setPaying(null)} />
      <DueSheet deal={dating} onClose={() => setDating(null)} />
    </Screen>
  );
}
