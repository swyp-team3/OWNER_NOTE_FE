import { Redirect, router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Text } from "../../components/text";
import { Badge, Button, Empty, Screen, TextTabs } from "../../components/ui";
import { useFinishList } from "../../features/deal/FinishSheet";
import { openDeal, useDue } from "../../features/deal/parts";
import { StageCard } from "../../features/deal/StageCard";
import { shortDate } from "../../lib/deal/date";
import type { Deal } from "../../lib/deal/deal";
import { sortByDueDate } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";

const VIEWS = {
  confirmed: { title: "견적 목록", count: "견적", sort: "작업일 빠른 순", empty: "확정된 견적이 없어요", hint: "고객이 견적을 수락하면 여기에 모여요." },
  working: { title: "작업 중", count: "거래", sort: "작업일 빠른 순", empty: "작업 중인 거래가 없어요", hint: "확정된 견적에서 작업 확정을 누르면 여기로 와요." },
  billing: { title: "작업 완료", count: "완료", sort: "정산 순", empty: "작업을 마친 거래가 없어요", hint: "작업을 끝내면 여기에서 입금을 안내할 수 있어요." },
} as const;

type Stage = keyof typeof VIEWS;
const TABS = (Object.keys(VIEWS) as Stage[]).map((key) => ({ key, label: VIEWS[key].title }));

const byWorkDate = (a: Deal, b: Deal) => (a.workDate ?? "9999").localeCompare(b.workDate ?? "9999");

// 진행 현황: 13 견적 확정 목록, 14 작업 중 목록, 17 작업 완료 목록을 탭으로 오간다(피그마 #132)
export default function StageList() {
  const { stage } = useLocalSearchParams<{ stage: string }>();
  const deals = useApp((s) => s.deals);
  const updateWithUndo = useApp((s) => s.updateWithUndo);
  const work = useFinishList();
  const due = useDue();
  if (!(stage in VIEWS)) return <Redirect href="/" />;
  const view = VIEWS[stage as Stage];
  const pick = (key: Deal["stage"]) => deals.filter((d) => d.stage === key);
  // 작업 완료: 예정일이 있는 거래, 예정일 미정, 청구 전 순서
  const dated = pick("billing").filter((d) => d.dueDate);
  const items = stage === "billing" ? [...sortByDueDate(dated), ...pick("billing").filter((d) => !d.dueDate), ...pick("done")] : pick(stage as Deal["stage"]).sort(byWorkDate);

  const card = (deal: Deal) => {
    if (stage === "confirmed")
      return (
        <StageCard
          deal={deal}
          arrow
          badge={<Badge tone={deal.workDate !== null ? "main" : "gray"} text={deal.workDate ? `${shortDate(deal.workDate, true)} 작업` : "일정 미정"} />}
          below={
            <Button
              mid
              kind="soft"
              label="작업 확정"
              onPress={() => {
                updateWithUndo(deal.id, () => ({ stage: "working" }), "작업 중으로 옮겼어요");
                // 계약금이 있으면 거래 상세에서 받았는지 묻는다(15-a).
                if (deal.deposit.kind === "none") router.replace("/stage/working");
                else router.push(`/deal/${deal.id}`);
              }}
            />
          }
        />
      );
    if (stage === "working")
      return (
        <StageCard
          deal={deal}
          badge={<Badge text={deal.workDate ? deal.workDate.replace(/-/g, ".") : "일정 미정"} />}
          below={
            <View className="flex-row gap-2">
              <Button mid kind="plain" label="거래 상세" accessibilityLabel={`${deal.title} 거래 상세`} onPress={() => openDeal(deal)} />
              <View className="flex-1">
                <Button mid kind="soft" label="작업 완료하기" onPress={() => work.finish(deal)} />
              </View>
            </View>
          }
        />
      );
    const { label, late, today } = due(deal);
    if (deal.stage === "done")
      return <StageCard deal={deal} amount badge={<Badge text="청구 전" />} action={<Button small kind="soft" label="청구서" accessibilityLabel="청구서 보내기" onPress={() => router.push(`/deal/${deal.id}/bill`)} />} />;
    return (
      <StageCard
        deal={deal}
        amount
        badge={<Badge tone={late || today ? "main" : "gray"} text={deal.dueDate ? `입금 ${label}` : label} />}
        action={
          deal.dueDate ? (
            <Button small kind={late || today ? "soft" : "plain"} label="입금안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
          ) : (
            <Button small kind="plain" label="정산" onPress={() => router.dismissTo("/settle")} />
          )
        }
      />
    );
  };

  return (
    <Screen
      title="진행 현황"
      left="back"
      page={!items.length ? "white" : "list"}
      top={
        <View className="pt-1">
          <TextTabs items={TABS} value={stage as Stage} onChange={(key) => router.setParams({ stage: key })} />
        </View>
      }
    >
      {items.length ? (
        <View className={stage === "confirmed" ? "-mt-1 gap-2" : "mt-2 gap-3"}>
          <View className="flex-row items-start justify-between gap-1.5">
            <Text className="text-sm font-medium text-neutral-700">
              {view.count} {items.length}건
            </Text>
            <Text className="text-xs text-neutral-700">{view.sort}</Text>
          </View>
          {items.map((deal) => (
            <View key={deal.id}>{card(deal)}</View>
          ))}
        </View>
      ) : (
        <Empty mark="✓" title={view.empty} text={view.hint} />
      )}
      {work.sheet}
    </Screen>
  );
}
