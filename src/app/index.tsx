import { router } from "expo-router";
import { Fragment } from "react";
import { Pressable, View } from "react-native";
import { Art, type ArtName } from "../components/art";
import { COLOR, Icon, SHADOW } from "../components/icon";
import { Text } from "../components/text";
import { Badge, Button, Screen } from "../components/ui";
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
  const first = deals.length === 0;

  return (
    <Screen
      tab="home"
      page="white"
      top={
        // 글줄은 28이고 알림을 누르는 곳만 44라서 위아래로 8씩 겹친다.
        <View className="-mt-2 h-11 flex-row items-center justify-between pl-4 pr-1.5">
          <Text className="text-lg font-medium text-black" accessibilityRole="header">
            안녕하세요, 사장님!
          </Text>
          <Pressable
            className="h-11 w-11 items-center justify-center active:opacity-50"
            accessibilityRole="button"
            accessibilityLabel="알림"
            onPress={() => router.push("/settings/alerts")}
          >
            <Icon name="bell" size={24} color="#505761" />
          </Pressable>
        </View>
      }
    >
      {first ? null : (
        // 피그마는 머리글까지 포함한 화면의 18%까지 흰색이다. 머리글을 뺀 본문에서는 9%다.
        <View className="absolute inset-0" style={{ experimental_backgroundImage: "linear-gradient(180deg, #ffffff 9%, #f3f4f6 100%)" }} pointerEvents="none" />
      )}
      <View className="gap-8">
        <View className="gap-5">
          {voiceHidden ? null : <VoiceBanner />}
          <View className="gap-3">
            <View className="gap-1.5 rounded-lg bg-white p-4" style={SHADOW.float}>
              <Text className="text-sm text-neutral-700">진행 현황</Text>
              <View className="flex-row items-center gap-3">
                {TILES.map(({ key, label, art }, i) => (
                  <Fragment key={key}>
                    {i ? <View className="h-[76px] w-px bg-neutral-200" /> : null}
                    <Pressable
                      className="flex-1 items-center gap-1 rounded-lg py-2 active:bg-neutral-100"
                      accessibilityRole="button"
                      accessibilityLabel={`${label} ${counts[key]}건`}
                      onPress={() => router.push(`/stage/${key}`)}
                    >
                      <Art name={art} size={36} />
                      <View className="flex-row justify-center gap-1">
                        <Text className="text-sm text-neutral-500">{label}</Text>
                        <Text className="text-sm font-semibold text-neutral-900">{counts[key]}</Text>
                      </View>
                    </Pressable>
                  </Fragment>
                ))}
              </View>
            </View>

            {waiting.length ? (
              <View className="flex-row items-center gap-2.5 rounded-lg bg-white p-4" style={SHADOW.float}>
                <View className="flex-1 gap-0.5">
                  <Text className="text-base font-semibold text-neutral-900">{formatWon(waiting.reduce((sum, d) => sum + remaining(d), 0))}</Text>
                  <Text className="text-xs text-neutral-500">받을 예정인 돈{late ? ` · 예정일 지남 ${late}건` : ""}</Text>
                </View>
                <Button small kind="plain" label="보기" accessibilityLabel="받을 예정인 돈 보기" onPress={() => router.dismissTo("/settle")} />
              </View>
            ) : null}
          </View>
        </View>

        {first ? (
          <View className="gap-1">
            <View className="gap-1 px-4">
              <Text className="text-center text-lg font-semibold text-neutral-700">아직 진행 중인 거래가 없어요</Text>
              <Text className="text-center text-sm text-neutral-500">
                말로 견적서를 작성해 보세요.{"\n"}예) “내일 오후 2시 강남 ○○아파트{"\n"}에어컨 두 대 청소, 16만 원”
              </Text>
            </View>
            <View className="gap-2 pt-4">
              <Button label="음성 견적서 작성하기" onPress={speak} />
              <Button label="다른 방법으로 작성하기" kind="soft" onPress={() => router.push("/new")} />
            </View>
          </View>
        ) : (
          <View className="gap-3">
            <View className="flex-row items-center gap-2.5">
              <Text className="flex-1 text-base font-medium text-neutral-700">오늘 처리할 거래 {todo.length}건</Text>
              <Pressable
                className="active:opacity-50"
                accessibilityRole="button"
                accessibilityLabel="전체 거래 보기"
                hitSlop={{ top: 14, bottom: 14, left: 6, right: 16 }}
                onPress={() => router.dismissTo("/list")}
              >
                <Text className="text-2xs text-neutral-500">전체보기</Text>
              </Pressable>
            </View>
            {todo.length === 0 ? (
              <View className="rounded-lg bg-white p-4">
                <Text className="text-center text-sm text-neutral-500">오늘 처리할 거래가 없어요</Text>
              </View>
            ) : null}
            {todo.map((deal) =>
              deal.stage !== "working" ? (
                <StageCard
                  key={deal.id}
                  deal={deal}
                  amount
                  badge={<Badge tone="main" text={`입금 ${due(deal).label}`} />}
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
                  badge={<Badge text={deal.workDate === today ? "오늘 작업 시작" : `${shortDate(deal.workDate!, true)} 작업`} />}
                  action={<Button small kind="plain" label="작업 완료" onPress={() => work.finish(deal)} />}
                />
              ),
            )}
            <Pressable
              className="h-11 flex-row items-center justify-center gap-2 rounded-lg px-4 active:bg-neutral-100"
              accessibilityRole="button"
              onPress={() => router.dismissTo("/list")}
            >
              <Text className="text-base font-medium text-neutral-600">전체 거래 보기</Text>
              <Icon name="chevron-right" size={16} color="#505761" />
            </Pressable>
          </View>
        )}
      </View>
      {work.sheet}
    </Screen>
  );
}

const RING = "absolute rounded-full";

function VoiceBanner() {
  return (
    <View className="min-h-[80px] flex-row items-end justify-between gap-2 rounded-lg bg-neutral-950 p-4">
      <View className="absolute inset-0 overflow-hidden rounded-lg" pointerEvents="none">
        <View className="absolute -right-[121px] -top-[107px] h-[322px] w-[322px] opacity-80">
          <View className={`${RING} inset-0 bg-[#0044ff]/10`} style={{ boxShadow: "inset 0 5.34px 66.8px rgba(255,255,255,0.25)" }} />
          <View className={`${RING} left-[52.11px] top-[53.44px] h-[217.78px] w-[217.78px] bg-[#0044ff]/30`} />
          <View className={`${RING} left-[88.18px] top-[89.52px] h-[146.97px] w-[146.97px] bg-[#003adb]/[0.26]`} />
        </View>
      </View>
      <Text className="shrink text-base font-semibold text-white">음성으로{"\n"}견적서를 작성해보세요!</Text>
      <Pressable
        className="min-h-[36px] flex-row items-center justify-center gap-2 rounded-md bg-main px-4 active:scale-[0.97] active:bg-main-pressed"
        accessibilityRole="button"
        hitSlop={{ top: 0, bottom: 8 }}
        onPress={speak}
      >
        <Text className="text-sm font-medium text-white">음성 견적</Text>
        <Icon name="mic" size={16} color={COLOR.white} />
      </Pressable>
      {/* 누르는 곳은 44이고 아래쪽 끝이 음성 견적 버튼의 위쪽 끝과 만난다. */}
      <Pressable
        className="absolute -right-[5px] -top-4 h-11 w-11 items-center pt-[19px] active:opacity-60"
        accessibilityRole="button"
        accessibilityLabel="음성 견적 안내 숨기기"
        onPress={() => useApp.setState({ voiceHidden: true })}
      >
        <View className="ml-px h-5 w-5 items-center justify-center rounded-full bg-neutral-700/60" style={{ boxShadow: "0 8px 24px rgba(16,16,67,0.24)" }}>
          <View className="absolute h-[10.5px] w-0.5 rotate-45 rounded-full bg-neutral-100" />
          <View className="absolute h-[10.5px] w-0.5 -rotate-45 rounded-full bg-neutral-100" />
        </View>
      </Pressable>
    </View>
  );
}
