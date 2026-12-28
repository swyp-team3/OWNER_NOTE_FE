import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Art, type ArtName } from "../../components/art";
import { Sheet } from "../../components/overlay";
import { Text } from "../../components/text";
import { Button, Line, Row } from "../../components/ui";
import { chargedTotal, dealName, formatWon, paidTotal, quoteTotal, remaining, type Deal } from "../../lib/deal/deal";
import { useApp } from "../../store/useApp";

/** 14-a 홈과 진행 현황에서 작업을 마칠 때. 다 받은 거래는 묻지 않고 바로 끝낸다(20-a). */
export function useFinishList() {
  const { update, updateWithUndo, say } = useApp.getState();
  const [deal, setDeal] = useState<Deal | null>(null);
  const now = () => new Date().toISOString();
  const done = (target: Deal, change: Partial<Deal>, text = "작업 완료로 표시했어요") => {
    setDeal(null);
    updateWithUndo(target.id, (d) => ({ doneAt: d.doneAt ?? now(), ...change }), text);
  };

  const finish = (target: Deal) => {
    if (remaining(target) > 0) return setDeal(target);
    done(target, { stage: "paid" }, "선불로 모두 받아 바로 거래를 완료했어요");
    router.push(`/deal/${target.id}`);
  };
  const bill = (target: Deal) => {
    setDeal(null);
    // 청구서를 쓰는 동안 상태가 바뀌지 않게 되돌리기는 띄우지 않는다.
    update(target.id, (d) => ({ stage: "done", doneAt: d.doneAt ?? now() }));
    say("작업 완료로 표시했어요");
    router.push(`/deal/${target.id}/bill`);
  };

  const changed = deal ? chargedTotal(deal) - quoteTotal(deal) : 0;
  const sheet = (
    <Sheet
      open={deal !== null}
      onClose={() => setDeal(null)}
      title="작업을 마치셨나요?"
      text={deal ? `${dealName(deal)}\n남은 금액을 받을 방법을 고르면 작업이 완료돼요.` : undefined}
    >
      {deal ? (
        <>
          <View className="gap-2 rounded-lg bg-neutral-100 p-4">
            <Row label="견적 금액" value={formatWon(quoteTotal(deal))} />
            {changed ? <Row label="추가 · 차감" value={`${changed > 0 ? "+" : "−"}${formatWon(Math.abs(changed))}`} /> : null}
            <Row label="받은 돈" value={paidTotal(deal) ? `−${formatWon(paidTotal(deal))}` : "없음"} />
            <Line />
            <Row strong label="남은 금액" value={formatWon(remaining(deal))} />
          </View>
          {changed ? (
            <View className="mt-1 self-start rounded-md border border-main-line bg-white px-2 py-1">
              <View className="absolute -bottom-[5px] left-5 h-2 w-2 rotate-45 border-b border-r border-main-line bg-white" />
              <Text className="text-xs font-medium text-main">
                금액이 변경된 내역이 있어요 {changed > 0 ? "+" : "−"}
                {formatWon(Math.abs(changed))}
              </Text>
            </View>
          ) : null}
          <Choice art="bill" title="청구서 보내기" text="금액이 바뀌었을 때" onPress={() => bill(deal)} />
          <Choice
            art="coins"
            title="입금 확인하기"
            text="견적 금액이 그대로일 때"
            onPress={() => {
              done(deal, { stage: "billing", skippedAt: now() });
              router.push(`/deal/${deal.id}`);
            }}
          />
          <Button label="완료하고 나중에 정하기" kind="soft" onPress={() => done(deal, { stage: "done" })} />
        </>
      ) : null}
    </Sheet>
  );
  return { finish, sheet };
}

function Choice({ art, title, text, onPress }: { art: ArtName; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable
      className="min-h-[68px] flex-row items-center gap-3 rounded-lg bg-white px-3 py-2.5 active:scale-[0.98] active:bg-neutral-100"
      style={{ boxShadow: "0 1px 8px rgba(33,40,50,0.1)" }}
      accessibilityRole="button"
      onPress={onPress}
    >
      <Art name={art} size={44} />
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-neutral-900">{title}</Text>
        <Text className="text-xs text-neutral-600">{text}</Text>
      </View>
    </Pressable>
  );
}
