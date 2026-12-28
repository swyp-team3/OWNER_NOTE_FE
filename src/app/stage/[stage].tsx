import { Redirect, router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Badge, Button, Empty, Heading, Screen, Segment } from "../../components/ui";
import { StageCard, useDue } from "../../features/deal/parts";
import { useFinishWork } from "../../features/deal/useFinishWork";
import { shortDate } from "../../lib/deal/date";
import type { Deal } from "../../lib/deal/deal";
import { sortByDueDate } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";

const VIEWS = {
  confirmed: { title: "견적 목록", count: "견적", sort: "작업일 빠른 순", empty: "확정된 견적이 없어요", hint: "고객이 견적을 수락하면 여기에 모여요." },
  working: { title: "작업 중", count: "작업 중", sort: "작업일 빠른 순", empty: "작업 중인 거래가 없어요", hint: "확정된 견적에서 작업 확정을 누르면 여기로 와요." },
  billing: { title: "작업 완료", count: "작업 완료", sort: "D-day순", empty: "작업을 마친 거래가 없어요", hint: "작업을 끝내면 여기에서 입금을 안내할 수 있어요." },
} as const;

type Stage = keyof typeof VIEWS;
const TABS = (Object.keys(VIEWS) as Stage[]).map((key) => ({ key, label: VIEWS[key].title }));

const byWorkDate = (a: Deal, b: Deal) => (a.workDate ?? "9999").localeCompare(b.workDate ?? "9999");

// 진행 현황: 13 견적 확정 목록, 14 작업 중 목록, 17 작업 완료 목록을 탭으로 오간다(피그마 #132)
export default function StageList() {
  const { stage } = useLocalSearchParams<{ stage: string }>();
  const deals = useApp((s) => s.deals);
  const updateWithUndo = useApp((s) => s.updateWithUndo);
  const work = useFinishWork();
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
          badge={<Badge text={deal.workDate ? `${shortDate(deal.workDate, true)} 작업` : "일정 미정"} />}
          below={
            <Button
              small
              kind="plain"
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
          action={<Button small kind="plain" label="작업 완료" onPress={() => work.finish(deal)} />}
        />
      );
    const { label, late, today } = due(deal);
    if (deal.stage === "done")
      return <StageCard deal={deal} amount badge={<Badge text="청구 전" />} action={<Button small label="청구서 보내기" onPress={() => router.push(`/deal/${deal.id}/bill`)} />} />;
    return (
      <StageCard
        deal={deal}
        amount
        badge={<Badge dark={late || today} text={deal.dueDate ? `입금 ${label}` : label} />}
        action={
          deal.dueDate ? (
            <Button small label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
          ) : (
            <Button small label="정산" onPress={() => router.dismissTo("/settle")} />
          )
        }
      />
    );
  };

  return (
    <Screen title="진행 현황" left="back" tab="home" gray>
      <Segment items={TABS} value={stage as Stage} onChange={(key) => router.setParams({ stage: key })} />
      {items.length ? <Heading right={view.sort}>{`${view.count} ${items.length}건`}</Heading> : <Empty mark="✓" title={view.empty} text={view.hint} />}
      {items.map((deal, i) => (
        <View key={deal.id} className={stage === "billing" && i > 0 && i === dated.length ? "mt-4" : ""}>
          {card(deal)}
        </View>
      ))}
      {work.sheet}
    </Screen>
  );
}
