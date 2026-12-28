import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Button, Empty, Screen } from "../../components/ui";
import { useToday } from "../../components/useToday";
import { useDue } from "../../features/deal/parts";
import { stamp } from "../../lib/deal/date";
import { formatWon, isReceivable, quoteTotal, remaining } from "../../lib/deal/deal";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";

type Alert = { id: string; at: string; title: string; text: string; dealId: string; notice?: boolean };

// 23-a 알림. 거래 기록으로 만든다. 푸시 알림은 서버가 나온 뒤에 붙인다.
export default function Alerts() {
  const today = useToday();
  const due = useDue();
  const deals = useApp((s) => s.deals);
  const alerts = useApp((s) => s.alerts);
  const readAt = useApp((s) => s.readAt);
  const patch = useApp((s) => s.patch);
  const items: Alert[] = [];
  for (const d of deals) {
    if (alerts.due && isReceivable(d) && d.dueDate && d.dueDate <= today)
      items.push({
        id: `${d.id}due`,
        at: `${today}T00:00:00.000Z`, // 서울 오전 9시
        title: due(d).today ? `${d.customerName} 님 오늘 입금 예정일이에요` : `${d.customerName} 님 입금 예정일이 ${due(d).label.replace("일 지남", "일 지났어요")}`,
        text: `${d.title} · 남은 금액 ${formatWon(remaining(d))}`,
        dealId: d.id,
        notice: true,
      });
    if (!alerts.viewed) continue;
    if (d.acceptedAt && d.acceptedBy === "customer")
      items.push({ id: `${d.id}ok`, at: d.acceptedAt, title: `${d.customerName} 님이 견적을 수락했어요`, text: `${d.title} · ${formatWon(quoteTotal(d))}`, dealId: d.id });
    else if (d.viewedAt) items.push({ id: `${d.id}view`, at: d.viewedAt, title: `${d.customerName} 님이 견적서를 열어 봤어요`, text: `${d.title} · ${d.viewCount}번 열람`, dealId: d.id });
  }
  items.sort((a, b) => b.at.localeCompare(a.at));
  const groups = [
    ["오늘", items.filter((a) => todayInSeoul(new Date(a.at)) === today)],
    ["지난 알림", items.filter((a) => todayInSeoul(new Date(a.at)) !== today)],
  ] as const;

  return (
    <Screen title="알림" left="back" tab="settings" right={items.length ? { label: "모두 읽음", onPress: () => patch({ readAt: new Date().toISOString() }) } : undefined}>
      {items.length === 0 ? <Empty mark="✓" title="새 알림이 없어요" text="고객이 견적서를 열거나 수락하면 알려 드려요." /> : null}
      {groups.map(([name, list]) =>
        list.length ? (
          <View key={name} className="gap-2">
            <Text className="text-sm text-neutral-600">{name}</Text>
            <View className="rounded-2xl border border-neutral-300">
              {list.map((a, i) => (
                <View key={a.id} className={i ? "border-t border-neutral-200" : ""}>
                  <Pressable
                    className="gap-1 p-4 active:bg-neutral-100"
                    accessibilityRole="button"
                    onPress={() => router.push(`/deal/${a.dealId}`)}
                  >
                  <View className="flex-row items-start gap-2">
                    {!readAt || a.at > readAt ? <View className="mt-1.5 h-2 w-2 rounded-full bg-neutral-900" accessibilityLabel="안 읽음" /> : null}
                    <Text className="flex-1 text-[15px] font-semibold text-neutral-900">{a.title}</Text>
                    <Text className="text-[13px] text-neutral-600">{stamp(a.at).split(" ")[name === "오늘" ? 1 : 0]}</Text>
                  </View>
                    <Text className="text-[13px] text-neutral-600">{a.text}</Text>
                  </Pressable>
                  {a.notice ? (
                    <View className="px-4 pb-4">
                      <Button small kind="plain" label="입금 안내 보내기" onPress={() => router.push(`/deal/${a.dealId}/notice`)} />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        ) : null,
      )}
    </Screen>
  );
}
