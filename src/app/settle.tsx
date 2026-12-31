import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { COLOR } from "../components/icon";
import { Text } from "../components/text";
import { Badge, Pair, Screen } from "../components/ui";
import { DealHead, DueSheet, PaymentSheet, Tags, Tile, useDue, Won } from "../features/deal/parts";
import { shortDate } from "../lib/deal/date";
import { isReceivable, remaining, type Deal } from "../lib/deal/deal";
import { sortByDueDate } from "../lib/receivable/receivable";
import { useApp } from "../store/useApp";

type Filter = "all" | "due" | "late" | "none";

const PAGE = 50;

// 21 정산(받을 돈), 21-b, 21-c 빈 상태, 21-e 더 불러오기
export default function Settle() {
  const deals = useApp((s) => s.deals);
  const due = useDue();
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE); // 끝까지 내리면 50건씩 이어서 보여 준다
  const [paying, setPaying] = useState<Deal | null>(null);
  const [dating, setDating] = useState<Deal | null>(null);
  const all = sortByDueDate(deals.filter(isReceivable));
  const kindOf = (deal: Deal): Filter => (!deal.dueDate ? "none" : due(deal).late ? "late" : "due");
  const count = (key: Filter) => all.filter((d) => kindOf(d) === key).length;
  const shown = filter === "all" ? all : all.filter((d) => kindOf(d) === filter);

  return (
    <Screen title="정산" page="deal" left="back" onLeft={() => router.dismissTo("/")} tab="settle" fab onEnd={limit < shown.length ? () => setLimit(limit + PAGE) : undefined}>
      <View className="gap-5">
        <View>
          <Text className="text-sm font-semibold text-neutral-700">정산 예정 금액</Text>
          <Won size="3xl" amount={all.reduce((n, d) => n + remaining(d), 0)} />
        </View>
        <View className="-mx-4 h-2 bg-white" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 grow-0" contentContainerClassName="px-4">
          <Tags
            page
            items={[
              { key: "all", label: `전체 ${all.length}` },
              { key: "due", label: `입금 예정 ${count("due")}` },
              { key: "late", label: `입금 지연 ${count("late")}` },
              { key: "none", label: `입금일 미정 ${count("none")}` },
            ]}
            value={filter}
            onChange={(key) => {
              setFilter(key);
              setLimit(PAGE);
            }}
          />
        </ScrollView>
        {shown.length === 0 ? <Text className="py-8 text-center text-base text-neutral-500">{all.length ? "해당하는 거래가 없어요" : "받을 돈이 없어요"}</Text> : null}
        <View className="gap-3">
          {shown.slice(0, limit).map((deal) => (
            <View key={deal.id} className="gap-4 rounded-xl bg-white p-4">
              <Pressable className="gap-4 active:opacity-60" accessibilityRole="button" accessibilityHint="거래 상세로 이동" onPress={() => router.push(`/deal/${deal.id}`)}>
                <View className="flex-row items-center justify-between gap-2">
                  <Badge text={due(deal).badge} tone={due(deal).tone} />
                  {deal.dueDate ? <Text className="text-xs text-neutral-500">{shortDate(deal.dueDate)} 예정</Text> : null}
                </View>
                <DealHead deal={deal} amount={remaining(deal)} />
              </Pressable>
              {deal.dueDate ? (
                <Pair>
                  <Tile label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
                  <Tile tone="soft" label="입금 기록" onPress={() => setPaying(deal)} />
                </Pair>
              ) : (
                <Tile tone="soft" label="입금 예정일 등록" onPress={() => setDating(deal)} />
              )}
            </View>
          ))}
        </View>
        {limit < shown.length ? (
          <View className="items-center gap-2 py-4">
            <ActivityIndicator color={COLOR.main} />
            <Text className="text-xs text-neutral-500">더 불러오는 중이에요</Text>
          </View>
        ) : null}
      </View>
      <PaymentSheet deal={paying} onClose={() => setPaying(null)} />
      <DueSheet deal={dating} onClose={() => setDating(null)} />
    </Screen>
  );
}
