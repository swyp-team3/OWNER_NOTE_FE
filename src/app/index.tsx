import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Art, type ArtName } from "../components/art";
import { COLOR, Icon } from "../components/icon";
import { Text } from "../components/text";
import { Badge, Button, Card, Screen } from "../components/ui";
import { useToday } from "../components/useToday";
import { useFinishList } from "../features/deal/FinishSheet";
import { useDue } from "../features/deal/parts";
import { StageCard } from "../features/deal/StageCard";
import { shortDate } from "../lib/deal/date";
import { formatWon, isReceivable, remaining, type Deal } from "../lib/deal/deal";
import { useApp } from "../store/useApp";

const TILES: { key: "confirmed" | "working" | "billing"; label: string; art: ArtName }[] = [
  { key: "confirmed", label: "견적 대기", art: "quote" },
  { key: "working", label: "작업 중", art: "work" },
  { key: "billing", label: "작업 완료", art: "done" },
];

const speak = () => {
  useApp.setState({ given: null });
  router.push("/new/voice");
};

// 1 홈, 1-c 첫 사용
export default function Home() {
  const today = useToday();
  const deals = useApp((s) => s.deals);
  const voiceHidden = useApp((s) => s.voiceHidden);
  const due = useDue();
  const work = useFinishList();

  const stage = (key: Deal["stage"]) => deals.filter((d) => d.stage === key);
  const working = stage("working");
  const billing = [...stage("done"), ...stage("billing")];
  const counts = { confirmed: stage("confirmed").length, working: working.length, billing: billing.length };
  const waiting = deals.filter(isReceivable);
  const late = waiting.filter((d) => due(d).late).length;

  // 가정, 팀 확인 필요: 예정일이 오늘이거나 지난 청구와, 작업일이 오늘이거나 지난 작업을 '오늘 처리할 거래'로 본다.
  const dayOf = (d: Deal) => (d.stage === "working" ? d.workDate : d.dueDate) ?? "";
  const todo = [...billing, ...working].filter((d) => dayOf(d) && dayOf(d) <= today).sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
  const active = deals.some((d) => d.stage !== "paid");

  return (
    <Screen
      tab="home"
      white={!active}
      top={
        <View className="h-[52px] flex-row items-center justify-between pl-4 pr-1">
          <Text className="text-lg font-semibold text-neutral-900" accessibilityRole="header">
            안녕하세요, 사장님!
          </Text>
          <Pressable
            className="h-12 w-12 items-center justify-center active:opacity-50"
            accessibilityRole="button"
            accessibilityLabel="알림"
            onPress={() => router.push("/settings/alerts")}
          >
            <Icon name="bell" size={22} />
          </Pressable>
        </View>
      }
    >
      {active && voiceHidden ? null : (
        <View
          className="flex-row items-center gap-3 rounded-lg py-4 pl-4 pr-4"
          style={{ backgroundColor: "#040813", experimental_backgroundImage: "linear-gradient(90deg, #040813 45%, #041a54 100%)" }}
        >
          <Text className="flex-1 text-base font-medium leading-6 text-white">음성으로{"\n"}견적서를 작성해보세요!</Text>
          <Pressable
            className="min-h-[44px] flex-row items-center gap-2 rounded-lg bg-main px-4 active:scale-[0.97] active:bg-main-pressed"
            accessibilityRole="button"
            onPress={speak}
          >
            <Text className="text-sm font-medium text-white">음성 견적</Text>
            <Icon name="mic" size={16} color={COLOR.white} />
          </Pressable>
          {active ? (
            <Pressable
              className="absolute -right-2 -top-2 h-11 w-11 items-center justify-center active:opacity-60"
              accessibilityRole="button"
              accessibilityLabel="음성 견적 안내 숨기기"
              onPress={() => useApp.setState({ voiceHidden: true })}
            >
              <View className="h-[18px] w-[18px] items-center justify-center rounded-md bg-white/20">
                <Icon name="x" size={12} color={COLOR.white} />
              </View>
            </Pressable>
          ) : null}
        </View>
      )}

      <View className="gap-3 rounded-lg bg-white py-4" style={SHADOW}>
        <Text className="px-4 text-sm font-medium text-neutral-700">진행 현황</Text>
        <View className="flex-row">
          {TILES.map(({ key, label, art }, i) => (
            <Pressable
              key={key}
              className={`flex-1 items-center gap-1.5 py-1 active:opacity-50 ${i ? "border-l border-neutral-200" : ""}`}
              accessibilityRole="button"
              accessibilityLabel={`${label} ${counts[key]}건`}
              onPress={() => router.push(`/stage/${key}`)}
            >
              <Art name={art} size={32} />
              <Text className="text-sm text-neutral-700">
                {label} <Text className="text-sm font-semibold text-neutral-900">{counts[key]}</Text>
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {waiting.length ? (
        <View className="flex-row items-center justify-between rounded-lg bg-white p-4" style={SHADOW}>
          <View className="flex-1 gap-0.5">
            <Text className="text-lg font-semibold text-neutral-900">{formatWon(waiting.reduce((sum, d) => sum + remaining(d), 0))}</Text>
            <Text className="text-xs text-neutral-600">받을 예정인 돈{late ? ` · 예정일 지남 ${late}건` : ""}</Text>
          </View>
          <Button small kind="plain" label="보기" accessibilityLabel="받을 예정인 돈 보기" onPress={() => router.dismissTo("/settle")} />
        </View>
      ) : null}

      {active ? (
        <>
          <View className="min-h-[44px] flex-row items-end justify-between pb-1">
            <Text className="text-base font-medium text-neutral-900">오늘 처리할 거래 {todo.length}건</Text>
          </View>
          {todo.length === 0 ? (
            <Card>
              <Text className="py-2 text-center text-sm text-neutral-600">오늘 처리할 거래가 없어요</Text>
            </Card>
          ) : null}
          {todo.map((deal) =>
            deal.stage !== "working" ? (
              <StageCard
                key={deal.id}
                deal={deal}
                amount
                badge={<Badge main text={`입금 ${due(deal).label}`} />}
                action={
                  deal.stage === "done" ? (
                    <Button small kind="plain" label="청구서" accessibilityLabel="청구서 보내기" onPress={() => router.push(`/deal/${deal.id}/bill`)} />
                  ) : (
                    <Button small kind="plain" label="입금안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
                  )
                }
              />
            ) : (
              <StageCard
                key={deal.id}
                deal={deal}
                amount
                badge={<Badge text={deal.workDate === today ? "오늘 작업" : `${shortDate(deal.workDate!, true)} 작업`} />}
                action={<Button small kind="plain" label="작업 완료" onPress={() => work.finish(deal)} />}
              />
            ),
          )}
          <Pressable
            className="min-h-[44px] flex-row items-center justify-center gap-1 self-center px-4 active:opacity-50"
            accessibilityRole="button"
            onPress={() => router.dismissTo("/list")}
          >
            <Text className="text-sm text-neutral-700">전체 거래 보기</Text>
            <Icon name="chevron-right" size={16} />
          </Pressable>
        </>
      ) : (
        <View className="gap-3 pt-6">
          <Text className="text-center text-lg font-medium text-neutral-900">아직 진행 중인 거래가 없어요</Text>
          <Text className="pb-3 text-center text-sm leading-6 text-neutral-600">
            말로 견적서를 작성해 보세요.{"\n"}예) “내일 오후 2시 강남 ○○아파트{"\n"}에어컨 두 대 청소, 16만 원”
          </Text>
          <Button label="음성 견적서 작성하기" onPress={speak} />
          <Button label="다른 방법으로 작성하기" kind="soft" onPress={() => router.push("/new")} />
        </View>
      )}
      {work.sheet}
    </Screen>
  );
}

const SHADOW = { boxShadow: "0 2px 10px rgba(33,40,50,0.07)" };
