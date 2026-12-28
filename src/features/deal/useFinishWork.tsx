import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Sheet } from "../../components/overlay";
import { Text } from "../../components/text";
import { Button, Card } from "../../components/ui";
import { remaining, type Deal } from "../../lib/deal/deal";
import { useApp } from "../../store/useApp";
import { Amounts, DealHead, Rule, Twin } from "./parts";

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

  const sheet = (
    <Sheet gray open={deal !== null} onClose={() => setDeal(null)} title={"작업을 완료했어요!\n남은 금액을 청구할까요?"}>
      {deal ? (
        <>
          <Text className="-mt-4 text-sm text-neutral-500">청구서에서 금액을 조정할 수 있어요</Text>
          <Card>
            <DealHead deal={deal} label="청구 금액" amount={remaining(deal)} />
            <Rule />
            <Amounts deal={deal} />
          </Card>
          <View className="pt-[15px]">
            <Twin>
              <Button label="건너뛰기" kind="white" accessibilityLabel="청구서 없이 건너뛰기" onPress={() => choose(false)} />
              <Button label="청구서 보내기" onPress={() => choose(true)} />
            </Twin>
          </View>
        </>
      ) : null}
    </Sheet>
  );
  return { finish, sheet };
}
