import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Badge, Button, Chips, Empty, Screen } from "../components/ui";
import { useDue } from "../features/deal/parts";
import { shortDate, stamp } from "../lib/deal/date";
import { formatWon, paidTotal, quoteTotal, remaining, statusLabel, type Deal } from "../lib/deal/deal";
import { useApp } from "../store/useApp";

type Filter = "all" | "sent" | "viewed";
const latest = (d: Deal) => [d.createdAt, d.sentAt, d.viewedAt, d.acceptedAt, d.doneAt, d.billedAt, d.canceledAt, d.revisedAt].filter(Boolean).sort().at(-1)!;

// 22 견적 목록. 임시 저장이 없어 보내지 않은 견적은 나오지 않는다(팀 결정 12-23).
export default function List() {
  const deals = useApp((s) => s.deals).filter((d) => d.stage !== "draft");
  const due = useDue();
  const [filter, setFilter] = useState<Filter>("all");
  const [oldFirst, setOldFirst] = useState(false);
  const pick: Record<Filter, Deal[]> = {
    all: deals,
    sent: deals.filter((d) => d.stage === "sent" && !d.viewedAt),
    viewed: deals.filter((d) => d.stage === "sent" && d.viewedAt),
  };
  const items = [...pick[filter]].sort((a, b) => latest(b).localeCompare(latest(a)) * (oldFirst ? -1 : 1));

  const note = (d: Deal) => {
    if (d.stage === "sent") return d.viewedAt ? `${stamp(d.viewedAt)} 열람 (${d.viewCount}회)` : `${stamp(d.sentAt!)} 보냄`;
    if (d.stage === "canceled") return `${stamp(d.canceledAt!)} 취소`;
    if (d.stage === "billing") return `입금 예정 ${due(d).label}`;
    if (d.stage === "paid") return `${shortDate(d.payments.at(-1)?.date ?? d.createdAt.slice(0, 10))} 받음`;
    return [d.acceptedAt && `${stamp(d.acceptedAt)} 수락`, d.workDate && `작업 ${shortDate(d.workDate)}`].filter(Boolean).join(" · ");
  };

  return (
    <Screen title="견적 목록" tab="list">
      <Chips
        items={[
          { key: "all", label: `전체 ${pick.all.length}` },
          { key: "sent", label: `보냄 ${pick.sent.length}` },
          { key: "viewed", label: `고객 열람 ${pick.viewed.length}` },
        ]}
        value={filter}
        onChange={setFilter}
      />
      <View className="flex-row items-center justify-between">
        <Text className="text-sm text-neutral-700">{items.length}건</Text>
        <Pressable className="min-h-[44px] justify-center active:opacity-50" accessibilityRole="button" accessibilityLabel="정렬 바꾸기" onPress={() => setOldFirst(!oldFirst)}>
          <Text className="text-sm text-neutral-700">{oldFirst ? "오래된 활동 순" : "최근 활동 순"} ›</Text>
        </Pressable>
      </View>
      {items.length === 0 ? (
        <Empty mark="✓" title="견적이 없어요" text="말로 견적을 써서 고객에게 보내 보세요.">
          <Button label="견적 쓰기" onPress={() => router.dismissTo("/new")} />
        </Empty>
      ) : null}
      {items.map((deal) => (
        <Pressable
          key={deal.id}
          className="gap-1.5 rounded-2xl border border-neutral-300 p-4 active:bg-neutral-100"
          accessibilityRole="button"
          onPress={() => router.push(`/deal/${deal.id}`)}
        >
          <View className="flex-row items-center justify-between gap-2 pb-1">
            <Badge dark={["confirmed", "working"].includes(deal.stage)} text={statusLabel(deal)} />
            <Text className="shrink text-right text-[13px] text-neutral-600">{note(deal)}</Text>
          </View>
          <Text className="text-base font-bold text-neutral-900">{[deal.customerName, deal.title].filter(Boolean).join(" · ") || "제목 없는 견적"}</Text>
          <Text className="text-base font-semibold text-neutral-900">
            {deal.stage === "billing"
              ? `남은 금액 ${formatWon(remaining(deal))}`
              : deal.stage === "paid"
                ? `${formatWon(paidTotal(deal))} 받음`
                : formatWon(quoteTotal(deal))}
          </Text>
        </Pressable>
      ))}
    </Screen>
  );
}
