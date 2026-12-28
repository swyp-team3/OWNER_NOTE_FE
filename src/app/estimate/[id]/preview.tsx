import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useState } from "react";
import { View } from "react-native";
import { LeaveDialog, useOpen } from "../../../components/overlay";
import { Button, goBack, MakeSteps, NotFound, Screen } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { QuotePaper } from "../../../features/deal/QuotePaper";
import { missingBusiness } from "../../../features/estimate/form";
import { BottomBar, Duo } from "../../../features/estimate/parts";
import { SendSheet } from "../../../features/send/SendSheet";
import { useApp, useBusinessOf, useDeal } from "../../../store/useApp";

// 7 미리보기, 5-a 내 정보 안내, 8 보내기
export default function Preview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  const business = useBusinessOf(deal);
  const { markSent } = useApp.getState();
  const navigation = useNavigation();
  const draft = deal?.stage === "draft";
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  // 뒤로 나갈 때만 묻는다. 수정하기와 보내기는 화면을 바꾸는 이동이라 그대로 보낸다.
  usePreventRemove(draft, ({ data }) => {
    const move = () => navigation.dispatch(data.action);
    if (["GO_BACK", "POP", "RESET"].includes(data.action.type)) setLeaving(() => move);
    else move();
  });
  const ask = useOpen();
  const send = useOpen();
  if (!deal) return <NotFound />;

  return (
    <Screen
      title="미리보기"
      page="make"
      smallTitle
      look="check"
      left="back"
      onLeft={() => (draft ? router.replace(`/estimate/edit?id=${deal.id}`) : goBack("/list"))}
      footer={
        draft ? (
          <BottomBar>
            <Duo>
              <Button label="수정하기" kind="plain" onPress={() => router.replace(`/estimate/edit?id=${deal.id}`)} />
              <Button label="고객에게 보내기" onPress={missingBusiness(business).length ? ask.show : send.show} />
            </Duo>
          </BottomBar>
        ) : undefined
      }
    >
      <View className="-mb-2 gap-4">
        {draft ? <MakeSteps now={send.open ? 4 : 3} /> : null}
        <QuotePaper deal={deal} business={business} />
      </View>

      <BusinessAsk open={ask.open} onClose={ask.hide} business={business} />
      <SendSheet
        open={send.open}
        onClose={send.hide}
        kind="quote"
        deal={deal}
        onSent={(via) => {
          markSent(deal.id, via);
          router.replace(`/estimate/${deal.id}/sent`);
        }}
      />
      <LeaveDialog
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        onLeave={() => {
          setLeaving(null);
          leaving?.();
        }}
        title="작성을 잠시 멈출까요?"
        text={"쓴 내용은 자동으로 저장돼요.\n견적 목록에서 이어서 쓸 수 있어요."}
      />
    </Screen>
  );
}
