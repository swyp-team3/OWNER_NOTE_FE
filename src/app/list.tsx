import { router } from "expo-router";
import { useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { COLOR, Icon } from "../components/icon";
import { Text } from "../components/text";
import { useSwipe } from "../components/useSwipe";
import { useToday } from "../components/useToday";
import { Dialog, Sheet, useOpen } from "../components/overlay";
import { Badge, Button, Empty, Pair, Screen } from "../components/ui";
import { openDeal, useDue } from "../features/deal/parts";
import { addMonths, shortDate, stampDay } from "../lib/deal/date";
import { dealMonth, dealName, formatWon, lastPaidDate, needsAccept, paidTotal, quoteTotal, remaining, STATUSES, statusLabel, type Deal } from "../lib/deal/deal";
import { useApp } from "../store/useApp";

// 22 견적 목록(한 달씩), 22-a 상태 고르기, 22-b 완전히 지우기, 22-c 거래 없는 달. 쓰다 만 견적은 작성 중으로 나온다.
export default function List() {
  const deals = useApp((s) => s.deals);
  const { remove, say } = useApp.getState();
  const due = useDue();
  const [status, setStatus] = useState<ReturnType<typeof statusLabel> | null>(null);
  const [erasing, setErasing] = useState<Deal | null>(null);
  const picker = useOpen();
  const thisMonth = useToday().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const last = month >= thisMonth;
  const turn = (step: -1 | 1) => setMonth(addMonths(month, step));
  const swipe = useSwipe(turn, last);
  const inMonth = deals.filter((d) => dealMonth(d, thisMonth) === month);
  const items = inMonth.filter((d) => !status || statusLabel(d) === status).sort((a, b) => b.changedAt.localeCompare(a.changedAt));

  const note = (d: Deal) => {
    if (d.stage === "draft") return `${stampDay(d.changedAt)} 저장`;
    if (d.stage === "sent") return d.viewedAt ? `${stampDay(d.viewedAt)} 열람 (${d.viewCount}회)` : `${stampDay(d.sentAt!)} 보냄`;
    if (d.stage === "done") return `${stampDay(d.doneAt!)} 작업 완료`;
    if (d.stage === "billing") return [d.billedAt && `${stampDay(d.billedAt)} 청구`, d.dueDate ? `입금 예정 ${due(d).label}` : "예정일 미정"].filter(Boolean).join(" · ");
    if (d.stage === "paid") return d.payments.length ? `${shortDate(lastPaidDate(d)!)} 받음` : `${stampDay(d.doneAt!)} 완료`;
    return [needsAccept(d) && d.revisedAt && `${stampDay(d.revisedAt)} 수정`, d.acceptedAt && `${stampDay(d.acceptedAt)} ${d.acceptedBy === "owner" ? "확정" : "수락"}`, d.workDate && `작업 ${shortDate(d.workDate)}`].filter(Boolean).join(" · ");
  };
  const amount = (d: Deal) => {
    if (d.stage === "paid") return paidTotal(d) ? `${formatWon(paidTotal(d))} 받음` : "받을 돈 없음";
    return ["done", "billing"].includes(d.stage) || paidTotal(d) ? `남은 금액 ${formatWon(remaining(d))}` : formatWon(quoteTotal(d));
  };

  if (deals.length === 0)
    return (
      <Screen title="견적 목록" tab="list" page="white">
        <Empty mark="+" title="아직 견적이 없어요" text="음성으로 견적서를 작성해 보세요.">
          <Button label="음성 견적서 작성하기" onPress={() => router.push("/new/voice")} />
        </Empty>
      </Screen>
    );

  return (
    <Screen title="견적 목록" tab="list" page="list" fab scrollKey={month}>
      <View className="flex-row items-center justify-center gap-1">
        <Turn step={-1} onPress={() => turn(-1)} />
        <Text className="min-w-[7rem] text-center text-base font-semibold text-neutral-900" accessibilityLiveRegion="polite">
          {Number(month.slice(0, 4))}년 {Number(month.slice(5))}월
        </Text>
        <Turn step={1} disabled={last} onPress={() => turn(1)} />
      </View>
      <Pressable
        className="min-h-[3rem] flex-row items-center justify-between rounded-lg bg-white px-4 active:bg-neutral-100"
        accessibilityRole="button"
        accessibilityLabel={`상태 ${status ?? "전체"}, 바꾸기`}
        onPress={picker.show}
      >
        <Text className="text-base font-semibold text-neutral-900">{status ?? "상태 전체"}</Text>
        <Icon name="chevron-down" size={16} />
      </Pressable>
      <View className="flex-row items-start justify-between gap-1.5">
        <Text className="text-sm font-medium text-neutral-700">{items.length}건</Text>
        <Text className="text-xs text-neutral-700">최근 활동 순</Text>
      </View>
      <Animated.View {...swipe.panHandlers} style={[{ flexGrow: 1, gap: 12 }, swipe.style]}>
      {inMonth.length === 0 ? (
        <View className="grow items-center justify-center gap-1 py-12">
          <Text className="text-lg font-semibold text-neutral-900">이 달에는 거래가 없어요</Text>
          <Text className="text-sm text-neutral-500">‹ ›를 눌러 다른 달을 볼 수 있어요</Text>
        </View>
      ) : items.length === 0 ? (
        <Text className="py-12 text-center text-sm text-neutral-500">해당하는 거래가 없어요</Text>
      ) : null}
      {items.map((deal) => (
        <View key={deal.id} className="gap-2 rounded-lg bg-white p-4">
          <View className="flex-row items-center justify-between gap-2">
            <Badge tone={["working", "done", "billing"].includes(deal.stage) ? "main" : "gray"} text={statusLabel(deal)} />
            <Text className="shrink text-right text-xs text-neutral-500">{note(deal)}</Text>
          </View>
          <Text className="text-base font-semibold text-neutral-900">{dealName(deal) || "제목 없는 견적"}</Text>
          <Text className="text-base font-semibold text-neutral-900">{amount(deal)}</Text>
          <Pair>
            <Button
              mid
              kind={deal.stage === "draft" ? "soft" : "plain"}
              label={deal.stage === "draft" ? "이어서 쓰기" : "상세보기"}
              accessibilityLabel={`${dealName(deal)} ${deal.stage === "draft" ? "이어서 쓰기" : "상세보기"}`}
              onPress={() => openDeal(deal)}
            />
            <Button mid kind="plain" label="삭제" accessibilityLabel={`${dealName(deal)} 삭제`} onPress={() => setErasing(deal)} />
          </Pair>
        </View>
      ))}
      </Animated.View>

      <Sheet open={picker.open} onClose={picker.hide} title="상태 선택">
        <View>
          {[null, "작성 중" as const, ...STATUSES].map((key) => (
            <Pressable
              key={key ?? "all"}
              className="min-h-[3.125rem] flex-row items-center justify-between border-b border-neutral-200 active:bg-neutral-100"
              accessibilityRole="radio"
              accessibilityState={{ checked: key === status }}
              onPress={() => {
                setStatus(key);
                picker.hide();
              }}
            >
              <Text className={`text-base text-neutral-900 ${key === status ? "font-semibold" : ""}`}>{key ?? "전체"}</Text>
              {key === status ? <Icon name="check" color={COLOR.main} /> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>
      <Dialog open={erasing !== null} onClose={() => setErasing(null)} title="견적을 완전히 삭제할까요?" text={erasing ? dealName(erasing) : ""}>
        <View className="gap-1 rounded-md bg-neutral-100 p-3">
          <Text className="text-xs text-neutral-500">함께 삭제되는 기록</Text>
          <Text className="text-sm font-semibold text-neutral-900">견적서 · 작업 · 청구서 · 입금 기록 전체</Text>
        </View>
        <Text className="text-sm text-neutral-700">영구 삭제되어 되돌릴 수 없어요.</Text>
        <Pair>
          <Button label="취소" kind="plain" onPress={() => setErasing(null)} />
          <Button
            label="영구 삭제"
            onPress={() => {
              if (erasing) remove(erasing.id);
              setErasing(null);
              say("견적을 삭제했어요");
            }}
          />
        </Pair>
      </Dialog>
    </Screen>
  );
}

function Turn({ step, disabled = false, onPress }: { step: -1 | 1; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      className="h-11 w-11 items-center justify-center active:opacity-50"
      accessibilityRole="button"
      accessibilityLabel={step === 1 ? "다음 달" : "이전 달"}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      <Icon name={step === 1 ? "chevron-right" : "chevron-left"} size={20} color={disabled ? COLOR.hint : COLOR.ink} />
    </Pressable>
  );
}
