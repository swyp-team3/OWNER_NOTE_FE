import { Redirect, router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Badge, BellIcon, Button, Card, Heading, MicIcon, Screen, TextLink } from "../components/ui";
import { useToday } from "../components/useToday";
import { StageCard, useDue } from "../features/deal/parts";
import { useFinishWork } from "../features/deal/useFinishWork";
import { shortDate } from "../lib/deal/date";
import { isReceivable, type Deal } from "../lib/deal/deal";
import { sortByDueDate } from "../lib/receivable/receivable";
import { useApp } from "../store/useApp";

// 1 홈, 1-c 첫 사용
export default function Home() {
  const today = useToday();
  const started = useApp((s) => s.started);
  const deals = useApp((s) => s.deals);
  const voiceHidden = useApp((s) => s.voiceHidden);
  const due = useDue();
  const finishWork = useFinishWork();
  if (!started) return <Redirect href="/start" />;

  const stage = (key: Deal["stage"]) => deals.filter((d) => d.stage === key);
  const confirmed = stage("confirmed");
  const working = stage("working");
  const billing = stage("billing");
  const waiting = deals.filter(isReceivable);
  const late = waiting.filter((d) => due(d).late).length;

  // 가정, 팀 확인 필요: 예정일이 오늘이거나 지난 청구와, 작업일이 오늘이거나 지난 작업을 '오늘 처리할 거래'로 본다.
  const todo = [
    ...sortByDueDate(billing.filter((d) => d.dueDate !== null && d.dueDate <= today)),
    ...working.filter((d) => d.workDate !== null && d.workDate <= today),
  ];
  const active = deals.some((d) => !["paid", "canceled"].includes(d.stage));

  const tiles = [
    { key: "confirmed", label: "견적", count: confirmed.length, note: "작업 대기" },
    { key: "working", label: "작업 중", count: working.length, note: `오늘 ${working.filter((d) => d.workDate === today).length}건` },
    { key: "billing", label: "작업 완료", count: billing.length, note: `청구 전 ${billing.filter((d) => !d.billedAt).length}건` },
  ] as const;

  return (
    <Screen tab="home" gray>
      <View className="flex-row items-center justify-between">
        <Text className="text-xl font-bold text-neutral-900" accessibilityRole="header">
          안녕하세요, 사장님
        </Text>
        <Pressable
          className="-mr-2 h-11 w-11 items-center justify-center rounded-full active:bg-neutral-200"
          accessibilityRole="button"
          accessibilityLabel="알림"
          onPress={() => router.push("/settings/alerts")}
        >
          <BellIcon />
        </Pressable>
      </View>
      {active && voiceHidden ? null : (
        <View>
          <Pressable
            className="min-h-[60px] flex-row items-center justify-center gap-3 rounded-3xl bg-neutral-900 active:scale-[0.98] active:bg-neutral-700"
            accessibilityRole="button"
            accessibilityLabel="말로 견적"
            onPress={() => {
              useApp.setState({ given: null });
              router.push("/new/voice");
            }}
          >
            <MicIcon size={24} />
            <Text className="text-xl font-bold text-white">말로 견적</Text>
          </Pressable>
          {active ? (
            <Pressable
              className="absolute right-0 top-0 h-11 w-11 items-center justify-center rounded-full active:bg-neutral-700"
              accessibilityRole="button"
              accessibilityLabel="말로 견적 버튼 숨기기"
              onPress={() => useApp.setState({ voiceHidden: true })}
            >
              <Text className="text-xl text-white">×</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      <View className="flex-row items-center">
        {tiles.map((tile, i) => (
          <View key={tile.key} className="flex-1 flex-row items-center">
            {i ? <Text className="w-4 text-center text-neutral-500">→</Text> : null}
            <Pressable
              className="flex-1 gap-1 rounded-2xl border border-neutral-200 bg-white p-3 active:bg-neutral-100"
              accessibilityRole="button"
              accessibilityLabel={`${tile.label} ${tile.count}건`}
              onPress={() => router.push(`/stage/${tile.key}`)}
            >
              <View className="flex-row justify-between">
                <Text className="text-[13px] text-neutral-700">{tile.label}</Text>
                <Text className="text-[13px] text-neutral-500">›</Text>
              </View>
              <Text className="text-xl font-bold text-neutral-900">{tile.count}건</Text>
              <Text className="text-xs text-neutral-600">{tile.count ? tile.note : "-"}</Text>
            </Pressable>
          </View>
        ))}
      </View>

      {waiting.length ? (
        <Pressable
          className="min-h-[52px] flex-row items-center justify-between rounded-2xl bg-neutral-900 px-4 active:bg-neutral-700"
          accessibilityRole="button"
          onPress={() => router.dismissTo("/settle")}
        >
          <Text className="text-[15px] text-white">입금 대기 {waiting.length}건</Text>
          <View className="flex-row items-center gap-2">
            {late ? <Badge text={`예정일 지남 ${late}건`} /> : null}
            <Text className="text-white">›</Text>
          </View>
        </Pressable>
      ) : null}

      {active ? (
        <>
          <View className="pt-1">
            <Heading right="급한 순">{`오늘 처리할 거래 ${todo.length}건`}</Heading>
          </View>
          {todo.length === 0 ? (
            <Card>
              <Text className="text-center text-[15px] text-neutral-600">오늘 처리할 거래가 없어요</Text>
            </Card>
          ) : null}
          {todo.map((deal) =>
            deal.stage === "billing" ? (
              <StageCard
                key={deal.id}
                deal={deal}
                amount
                badge={<Badge dark text={`입금 ${due(deal).label}`} />}
                action={<Button small label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />}
              />
            ) : (
              <StageCard
                key={deal.id}
                deal={deal}
                badge={<Badge text={deal.workDate === today ? "오늘 작업" : `${shortDate(deal.workDate!, true)} 작업`} />}
                action={<Button small kind="plain" label="작업 완료" onPress={() => finishWork(deal)} />}
              />
            ),
          )}
          <TextLink label="전체 거래 보기 ›" center onPress={() => router.dismissTo("/list")} />
        </>
      ) : (
        <Card className="items-center py-7">
          <Text className="text-base font-bold text-neutral-900">아직 진행 중인 거래가 없어요</Text>
          <Text className="text-center text-[15px] leading-6 text-neutral-600">
            위 “말로 견적”을 누르고 일 내용을 말해 보세요.{"\n"}예) “내일 오후 2시 강남 래미안 101동 1203호{"\n"}에어컨 두 대 청소, 16만 원”
          </Text>
          <TextLink label="다른 방법으로 쓰기 ›" center onPress={() => router.dismissTo("/new")} />
        </Card>
      )}
    </Screen>
  );
}
