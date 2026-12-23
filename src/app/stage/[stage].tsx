import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { Badge, Button, Empty, Heading, Screen } from "../../components/ui";
import { StageCard, useDue } from "../../features/deal/parts";
import { useFinishWork } from "../../features/deal/useFinishWork";
import { shortDate } from "../../lib/deal/date";
import type { Deal } from "../../lib/deal/deal";
import { useApp } from "../../store/useApp";

const VIEWS = {
  confirmed: { title: "견적 확정", count: "확정된 견적", sort: ["작업일 빠른 순", "작업일 늦은 순"], empty: "확정된 견적이 없어요", hint: "고객이 견적을 수락하면 여기에 모여요." },
  working: { title: "작업 중", count: "작업 중", sort: ["작업일 빠른 순", "작업일 늦은 순"], empty: "작업 중인 거래가 없어요", hint: "확정된 견적에서 작업 확정을 누르면 여기로 와요." },
  billing: { title: "작업 완료", count: "작업 완료", sort: ["완료 오래된 순", "완료 최근 순"], empty: "작업을 마친 거래가 없어요", hint: "작업을 끝내면 여기에서 입금을 안내할 수 있어요." },
} as const;

// 13 견적 확정 목록, 14 작업 중 목록, 17 작업 완료 목록
export default function StageList() {
  const { stage } = useLocalSearchParams<{ stage: string }>();
  const deals = useApp((s) => s.deals);
  const updateWithUndo = useApp((s) => s.updateWithUndo);
  const finishWork = useFinishWork();
  const due = useDue();
  const [reverse, setReverse] = useState(false);
  if (!(stage in VIEWS)) return <Redirect href="/" />;
  const view = VIEWS[stage as keyof typeof VIEWS];
  const key = (d: Deal) => (stage === "billing" ? d.doneAt : d.workDate) ?? "9999";
  const items = deals.filter((d) => d.stage === stage).sort((a, b) => key(a).localeCompare(key(b)) * (reverse ? -1 : 1));

  return (
    <Screen title={view.title} left="back" tab="home" gray>
      {items.length ? (
        <Heading
          right={
            <Pressable className="min-h-[44px] justify-center active:opacity-50" accessibilityRole="button" accessibilityLabel="정렬 바꾸기" onPress={() => setReverse(!reverse)}>
              <Text className="text-[13px] text-neutral-700">{view.sort[reverse ? 1 : 0]} ⌄</Text>
            </Pressable>
          }
        >{`${view.count} ${items.length}건`}</Heading>
      ) : (
        <Empty mark="✓" title={view.empty} text={view.hint} />
      )}
      {items.map((deal) => {
        const work = deal.workDate ? `${shortDate(deal.workDate, true)} 작업` : "작업일 미정";
        if (stage === "confirmed")
          return (
            <StageCard
              key={deal.id}
              deal={deal}
              badge={<Badge text={work} />}
              action={<Text className="text-xl text-neutral-700">›</Text>}
              below={
                <Button
                  small
                  kind="plain"
                  label="작업 확정"
                  onPress={() => {
                    updateWithUndo(deal.id, () => ({ stage: "working" }), "작업 중으로 옮겼어요");
                    router.replace("/stage/working");
                  }}
                />
              }
            />
          );
        if (stage === "working")
          return (
            <StageCard key={deal.id} deal={deal} badge={<Badge text={work} />} action={<Button small kind="plain" label="작업 완료" onPress={() => finishWork(deal)} />} />
          );
        return (
          <StageCard
            key={deal.id}
            deal={deal}
            amount
            badge={<Badge dark={due(deal).late || due(deal).today} text={deal.dueDate ? `입금 ${due(deal).label}` : due(deal).label} />}
            action={<Button small label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />}
          />
        );
      })}
    </Screen>
  );
}
