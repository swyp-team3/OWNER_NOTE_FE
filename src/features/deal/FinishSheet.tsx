import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Art, type ArtName } from "../../components/art";
import { SHADOW } from "../../components/icon";
import { Sheet } from "../../components/overlay";
import { Text } from "../../components/text";
import { Button } from "../../components/ui";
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
    <Sheet open={deal !== null} onClose={() => setDeal(null)} title="작업을 마치셨나요?" bare="finish">
      {deal ? (
        <View>
          <View className="gap-0.5">
            <Text className="pr-9 text-sm font-semibold text-neutral-700">{dealName(deal)}</Text>
            <Text className="text-sm text-neutral-700">남은 금액을 받을 방법을 고르면 작업이 완료돼요.</Text>
          </View>
          <View className="mt-5 gap-3 rounded-md bg-neutral-100 p-3">
            <View className="gap-2">
              <Sum label="견적 금액" value={formatWon(quoteTotal(deal))} />
              {changed ? <Sum label="추가 · 차감" value={`${changed > 0 ? "+" : "−"}${formatWon(Math.abs(changed))}`} /> : null}
              <Sum label="받은 돈" value={paidTotal(deal) ? `−${formatWon(paidTotal(deal))}` : "없음"} />
            </View>
            <View className="h-[0.5px] bg-neutral-400" />
            <View className="flex-row justify-between gap-2.5">
              <Text className="text-base text-neutral-900">남은 금액</Text>
              <Text className="shrink text-right text-base font-semibold text-neutral-900">{formatWon(remaining(deal))}</Text>
            </View>
          </View>
          <View className="mt-12 gap-2">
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
            {changed ? (
              <View className="absolute -top-6 left-[0.8125rem] rounded border-[0.5px] border-main bg-white px-2 py-1" style={{ boxShadow: "0 4px 12px rgba(0,0,0,0.12)" }} pointerEvents="none">
                {/* 정사각형을 돌리고 가로로 눌러 피그마의 정삼각형 꼬리와 같은 각을 만든다. */}
                <View
                  className="absolute left-[0.6125rem] top-[1.20625rem] h-[0.53125rem] w-[0.53125rem] border-b-[0.5px] border-r-[0.5px] border-main bg-white"
                  style={{ transform: [{ scaleX: 0.577 }, { rotate: "45deg" }] }}
                />
                <Text className="text-2xs font-medium text-main">
                  금액이 변경된 내역이 있어요 {changed > 0 ? "+" : "−"}
                  {formatWon(Math.abs(changed))}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
  return { finish, sheet };
}

function Sum({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-2.5">
      <Text className="text-sm text-neutral-500">{label}</Text>
      <Text className="shrink text-right text-sm text-neutral-700">{value}</Text>
    </View>
  );
}

export function Choice({ art, title, text, onPress }: { art: ArtName; title: string; text?: string; onPress: () => void }) {
  return (
    <Pressable
      className="flex-row items-center gap-3 rounded-lg bg-white p-3 active:scale-[0.98] active:bg-main-soft"
      style={SHADOW.action}
      accessibilityRole="button"
      onPress={onPress}
    >
      <Art name={art} size={48} />
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-neutral-900">{title}</Text>
        {text ? <Text className="text-xs text-neutral-600">{text}</Text> : null}
      </View>
    </Pressable>
  );
}
