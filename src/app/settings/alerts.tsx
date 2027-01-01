import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Art, type ArtName } from "../../components/art";
import { Text } from "../../components/text";
import { Button, Screen } from "../../components/ui";
import { useToday } from "../../components/useToday";
import { useDue } from "../../features/deal/parts";
import { monthDay, stamp } from "../../lib/deal/date";
import { formatWon, isReceivable, quoteTotal, remaining } from "../../lib/deal/deal";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";

type Alert = { id: string; at: string; art: ArtName; title: string; text: [string, string]; dealId: string; notice?: boolean };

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
    const who = d.customerName ? `${d.customerName}님` : "고객님";
    if (alerts.due && isReceivable(d) && d.dueDate && d.dueDate <= today)
      items.push({
        id: `${d.id}due`,
        art: "dueDay",
        at: `${today}T00:00:00.000Z`, // 서울 오전 9시
        title: due(d).today ? `${who} 오늘 입금 예정일이에요` : `${who} 입금 예정일이 ${due(d).label.replace("일 지남", "일 지났어요")}`,
        text: [d.title, `남은 금액 ${formatWon(remaining(d))}`],
        dealId: d.id,
        notice: true,
      });
    if (!alerts.viewed) continue;
    if (d.acceptedAt && d.acceptedBy === "customer")
      items.push({ id: `${d.id}ok`, art: "accepted", at: d.acceptedAt, title: `${who}이 견적을 수락했어요`, text: [d.title, formatWon(quoteTotal(d))], dealId: d.id });
    else if (d.viewedAt) items.push({ id: `${d.id}view`, art: "viewed", at: d.viewedAt, title: `${who}이 견적서를 열어 봤어요`, text: [d.title, `${d.viewCount}번 열람`], dealId: d.id });
  }
  items.sort((a, b) => b.at.localeCompare(a.at));
  const groups = [
    ["오늘", items.filter((a) => todayInSeoul(new Date(a.at)) === today)],
    ["이전 날짜", items.filter((a) => todayInSeoul(new Date(a.at)) !== today)],
  ] as const;

  return (
    <Screen title="알림" left="back" page="white" right={items.length ? { label: "모두 읽음", onPress: () => patch({ readAt: new Date().toISOString() }) } : undefined}>
      <View className="gap-6">
        {groups.map(([name, list]) => {
          const now = name === "오늘";
          if (!now && !list.length) return null;
          return (
            <View key={name} className="gap-1.5">
              <Text className="text-xs text-neutral-700">{name}</Text>
              {list.length ? (
                <View className={now ? "gap-3" : "gap-4"}>
                  {list.map((a) => (
                    <View key={a.id} className="gap-3 py-1 pr-1">
                      <Pressable className="flex-row gap-2 active:opacity-50" accessibilityRole="button" onPress={() => router.push(`/deal/${a.dealId}`)}>
                        <Art name={a.art} size={24} />
                        <View className={`flex-1 ${now ? "gap-1" : "gap-2"}`}>
                          <View className="flex-row items-start gap-[2.375rem]">
                            <View className="flex-1 flex-row items-start gap-1.5">
                              <Text className={`shrink text-base ${now ? "text-black" : "text-neutral-900"}`}>{a.title}</Text>
                              {!readAt || a.at > readAt ? <View className="-mr-3 mt-1 h-1.5 w-1.5 rounded-full bg-main" accessibilityLabel="안 읽음" /> : null}
                            </View>
                            {/* 입금 예정일 알림의 시각은 늘 오전 9시라 적지 않는다. */}
                            {a.notice ? null : <Text className="text-2xs text-neutral-500">{now ? stamp(a.at).split(" ")[1] : monthDay(todayInSeoul(new Date(a.at)))}</Text>}
                          </View>
                          <View className="flex-row items-center gap-1">
                            <Text className="shrink text-xs text-neutral-500">{a.text[0]}</Text>
                            <View className="h-[0.1875rem] w-[0.1875rem] rounded-full bg-neutral-500" />
                            <Text className="text-xs text-neutral-500">{a.text[1]}</Text>
                          </View>
                        </View>
                      </Pressable>
                      {a.notice ? (
                        <View className="flex-row">
                          <Button small kind="plain" label="입금안내" onPress={() => router.push(`/deal/${a.dealId}/notice`)} />
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : (
                <View className="items-center gap-2.5 p-1">
                  <Art name="empty" size={44} />
                  <Text className="text-sm font-medium text-neutral-600">새로운 알림이 없어요</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
