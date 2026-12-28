import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useRef, useState } from "react";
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
  const { markSent, patch, remove, say } = useApp.getState();
  const [pdfOnly, setPdfOnly] = useState(false);
  const erase = useRef(false);
  // PDF로만 저장하고 나가면 견적서를 남기지 않는다(8-b). 공유 창을 그냥 닫았는지는 알 수 없어 되돌릴 수 있게 한다.
  useEffect(
    () => () => {
      if (!erase.current) return;
      const gone = useApp.getState().deals.find((d) => d.id === id);
      remove(id);
      if (gone) say("견적서를 목록에 남기지 않았어요", () => patch({ deals: [gone, ...useApp.getState().deals] }));
    },
    [id, patch, remove, say],
  );
  const navigation = useNavigation();
  const draft = deal?.stage === "draft";
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  // 뒤로 나갈 때만 묻는다. 수정하기와 보내기는 화면을 바꾸는 이동이라 그대로 보낸다.
  usePreventRemove(draft, ({ data }) => {
    const move = () => navigation.dispatch(data.action);
    if (erase.current) return move();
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
      onLeft={() => {
        if (!draft) return goBack("/list");
        if (pdfOnly) return setLeaving(() => () => goBack("/list"));
        router.replace(`/estimate/edit?id=${deal.id}`);
      }}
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
        onPdfOnly={() => setPdfOnly(true)}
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
          erase.current = pdfOnly;
          leaving?.();
        }}
        title={pdfOnly ? "보내지 않고 나갈까요?" : "작성을 잠시 멈출까요?"}
        text={pdfOnly ? "이 견적서는 거래 목록에 남지 않아요.\nPDF를 저장했는지 확인해 주세요." : "쓴 내용은 자동으로 저장돼요.\n견적 목록에서 이어서 쓸 수 있어요."}
      />
    </Screen>
  );
}
