import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Sheet } from "../../components/overlay";
import { Row } from "../../components/ui";
import { dealName, formatWon, paidTotal, quoteTotal, remaining, type Deal } from "../../lib/deal/deal";
import { useApp } from "../../store/useApp";

/**
 * 작업 완료(와이어프레임 14-a, 15-d). 남은 돈을 받을 방법을 골라야 '작업 완료'로 바뀐다.
 * 다 받은 거래는 묻지 않고 바로 끝낸다(20-a). inDetail은 거래 상세에서 부를 때.
 */
export function useFinishWork(inDetail = false) {
  const { update, updateWithUndo, say } = useApp.getState();
  const [deal, setDeal] = useState<Deal | null>(null);
  const showDeal = (id: string) => {
    if (!inDetail) router.push(`/deal/${id}`);
  };
  const move = (target: Deal, change: Partial<Deal>, text = "작업 완료로 표시했어요") =>
    updateWithUndo(target.id, (d) => ({ doneAt: d.doneAt ?? new Date().toISOString(), ...change }), text);

  const finish = (target: Deal) => {
    if (remaining(target) > 0) return setDeal(target);
    move(target, { stage: "paid" }, "선불로 모두 받아 바로 거래를 완료했어요");
    showDeal(target.id);
  };
  const choose = (bill: boolean) => {
    if (!deal) return;
    setDeal(null);
    if (bill) {
      // 청구서를 쓰는 동안 상태가 바뀌지 않게 되돌리기는 띄우지 않는다.
      update(deal.id, (d) => ({ stage: "done", doneAt: d.doneAt ?? new Date().toISOString() }));
      say("작업 완료로 표시했어요");
      router.push(`/deal/${deal.id}/bill`);
    } else {
      move(deal, { stage: "billing", skippedAt: new Date().toISOString() });
      showDeal(deal.id);
    }
  };

  const paid = deal ? paidTotal(deal) : 0;
  const sheet = (
    <Sheet
      open={deal !== null}
      onClose={() => setDeal(null)}
      title="작업을 완료했어요"
      text={`${deal && !inDetail ? `${dealName(deal)}. ` : ""}남은 금액을 어떻게 받을까요?`}
    >
      {deal ? (
        <>
          <View className="gap-2 rounded-xl bg-neutral-100 p-4">
            <Row label="견적 금액" value={formatWon(quoteTotal(deal))} />
            <Row label={paid && deal.payments.every((p) => p.deposit) ? "받은 돈 · 계약금" : "받은 돈"} value={paid ? `− ${formatWon(paid)}` : "없음"} />
            <Row strong label="남은 금액" value={formatWon(remaining(deal))} />
          </View>
          <Choice dark title="청구서 보내기" text="추가 · 차감 금액이 있거나 정리된 금액을 보내고 싶을 때" onPress={() => choose(true)} />
          <Choice title="청구서 없이 넘어가기" text="견적 금액대로 받을 때 · 바로 입금 확인 단계로" onPress={() => choose(false)} />
        </>
      ) : null}
    </Sheet>
  );
  return { finish, sheet };
}

function Choice({ title, text, dark = false, onPress }: { title: string; text: string; dark?: boolean; onPress: () => void }) {
  return (
    <Pressable
      className={`min-h-[72px] flex-row items-center gap-3 rounded-xl px-4 py-3 active:scale-[0.98] ${dark ? "bg-neutral-900 active:bg-neutral-700" : "border border-neutral-300 bg-white active:bg-neutral-100"}`}
      accessibilityRole="button"
      onPress={onPress}
    >
      <View className="flex-1 gap-0.5">
        <Text className={`text-base font-bold ${dark ? "text-white" : "text-neutral-900"}`}>{title}</Text>
        <Text className={`text-[13px] leading-5 ${dark ? "text-neutral-200" : "text-neutral-600"}`}>{text}</Text>
      </View>
      <Text className={`text-xl ${dark ? "text-white" : "text-neutral-500"}`}>›</Text>
    </Pressable>
  );
}
