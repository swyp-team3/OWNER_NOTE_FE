import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useState } from "react";
import { Dialog, useOpen } from "../../../components/overlay";
import { Button, goBack, MakeSteps, NotFound, Pair, Screen, TextLink } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { QuotePaper } from "../../../features/deal/QuotePaper";
import { missingBusiness } from "../../../features/estimate/form";
import { SendSheet } from "../../../features/send/SendSheet";
import { useApp, useBusinessOf, useDeal } from "../../../store/useApp";

// 7 미리보기, 5-a 내 정보 안내, 8 보내기
export default function Preview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  const business = useBusinessOf(deal);
  const { markSent, markSaved, remove, say } = useApp.getState();
  const navigation = useNavigation();
  const draft = deal?.stage === "draft";
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  // 뒤로 나가면 보내지 않은 견적이 사라지므로 묻는다. 수정하기와 보내기는 화면을 바꾸는 이동이라 그대로 보낸다.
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
      left="back"
      onLeft={() => (draft ? router.replace(`/estimate/edit?id=${deal.id}`) : goBack("/list"))}
      tab={draft ? "new" : "list"}
      guard={draft ? (move) => setLeaving(() => move) : undefined}
      gray
      footer={
        draft ? (
          <Pair>
            <Button label="수정하기" kind="plain" onPress={() => router.replace(`/estimate/edit?id=${deal.id}`)} />
            <Button label="고객에게 보내기" onPress={missingBusiness(business).length ? ask.show : send.show} />
          </Pair>
        ) : undefined
      }
    >
      {draft ? <MakeSteps now={send.open ? 4 : 3} /> : null}
      <QuotePaper deal={deal} business={business} />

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
        onSaved={() => {
          markSaved(deal.id);
          say("견적서를 PDF로 저장했어요");
          router.replace(`/deal/${deal.id}`);
        }}
      />
      <Dialog open={leaving !== null} onClose={() => setLeaving(null)} title="작성을 그만할까요?" text="지금 나가면 작성한 내용이 사라져요.">
        <Button
          label="나가기"
          onPress={() => {
            setLeaving(null);
            leaving?.();
            remove(deal.id);
          }}
        />
        <TextLink label="계속 쓰기" center onPress={() => setLeaving(null)} />
      </Dialog>
    </Screen>
  );
}
