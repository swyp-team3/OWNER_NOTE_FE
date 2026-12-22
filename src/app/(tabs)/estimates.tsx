import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button, Screen } from "../../components/ui";
import { dealStatus, dealTotal, formatWon, STATUS_LABEL, type Deal, type DealStatus } from "../../lib/deal/deal";
import { useDeals } from "../../store/useDeals";

type Filter = DealStatus | "all";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "전체" },
  ...(Object.keys(STATUS_LABEL) as DealStatus[]).map((value) => ({ value, label: STATUS_LABEL[value] })),
];

export function DealRow({ deal }: { deal: Deal }) {
  return (
    <Pressable
      className="min-h-[64px] flex-row items-center gap-3 border-b border-slate-200 py-3 active:bg-slate-100"
      accessibilityRole="button"
      onPress={() => router.push(`/deal/${deal.id}`)}
    >
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-slate-900">{deal.customerName || "고객 이름 없음"}</Text>
        <Text className="text-sm text-slate-600" numberOfLines={1}>
          {deal.jobName || "작업 이름 없음"}
        </Text>
      </View>
      <View className="items-end gap-0.5">
        <Text className="text-base font-semibold text-slate-900">{formatWon(dealTotal(deal))}</Text>
        <Text className="text-sm text-slate-600">{STATUS_LABEL[dealStatus(deal)]}</Text>
      </View>
    </Pressable>
  );
}

export default function Estimates() {
  const deals = useDeals((s) => s.deals);
  const [filter, setFilter] = useState<Filter>("all");
  const shown = filter === "all" ? deals : deals.filter((deal) => dealStatus(deal) === filter);

  return (
    <Screen title="견적" back={false}>
      <Button label="새 견적" onPress={() => router.push("/estimate/new")} />
      <View className="flex-row flex-wrap gap-2">
        {FILTERS.map(({ value, label }) => {
          const selected = value === filter;
          return (
            <Pressable
              key={value}
              className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-full border px-4 active:scale-[0.97] ${selected ? "border-slate-900 bg-slate-900" : "border-slate-300 bg-white"}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setFilter(value)}
            >
              <Text className={`text-sm font-medium ${selected ? "text-white" : "text-slate-700"}`}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {shown.length > 0 ? (
        <View>
          {shown.map((deal) => (
            <DealRow key={deal.id} deal={deal} />
          ))}
        </View>
      ) : (
        <Text className="py-4 text-base text-slate-600">
          {filter === "all"
            ? "아직 쓴 견적이 없어요.\n새 견적을 눌러 시작해 보세요."
            : `'${STATUS_LABEL[filter]}' 상태인 견적이 없어요.`}
        </Text>
      )}
    </Screen>
  );
}
