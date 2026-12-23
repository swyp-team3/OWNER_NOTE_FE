import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { Dialog, Sheet } from "../../../components/overlay";
import { Button, Card, goBack, MakeSteps, NotFound, Pair, Screen, TextLink } from "../../../components/ui";
import { BusinessFields, useBusinessForm } from "../../../features/deal/BusinessForm";
import { QuotePaper } from "../../../features/deal/QuotePaper";
import { SendSheet } from "../../../features/send/SendSheet";
import { useApp, useDeal } from "../../../store/useApp";

// 7 미리보기, 7-a 보내기 전 가입, 8 보내기
export default function Preview() {
  const { id, send } = useLocalSearchParams<{ id: string; send?: string }>();
  const deal = useDeal(id);
  const business = useApp((s) => s.business);
  const signedIn = useApp((s) => s.signedIn);
  const markSent = useApp((s) => s.markSent);
  const remove = useApp((s) => s.remove);
  const navigation = useNavigation();
  const draft = deal?.stage === "draft";
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  // 뒤로 나가면 보내지 않은 견적이 사라지므로 묻는다. 수정하기와 보내기는 화면을 바꾸는 이동이라 그대로 보낸다.
  usePreventRemove(draft, ({ data }) => {
    const move = () => navigation.dispatch(data.action);
    if (["GO_BACK", "POP"].includes(data.action.type)) setLeaving(() => move);
    else move();
  });
  const [step, setStep] = useState<"join" | "business" | "send" | null>(null);
  // 로그인하고 돌아오면 이어서 보내기 창을 연다. 뒤로 돌아온 화면은 새로 만들어지지 않아 주소로 알아챈다.
  useEffect(() => {
    if (!send || !signedIn) return;
    router.setParams({ send: undefined });
    setStep(business ? "send" : "business");
  }, [send, signedIn, business]);
  if (!deal) return <NotFound />;

  const start = () => setStep(!signedIn ? "join" : !business ? "business" : "send");
  const close = () => setStep(null);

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
            <Button label="고객에게 보내기" onPress={start} />
          </Pair>
        ) : (
          <Button label="다시 보내기" kind="plain" onPress={start} />
        )
      }
    >
      {draft ? <MakeSteps now={step === "send" ? 4 : 3} /> : null}
      <QuotePaper deal={deal} business={business} />

      <Sheet open={step === "join"} onClose={close} title="견적서를 고객에게 보내 볼까요?" text="보내려면 로그인이 필요해요. 작성한 견적은 그대로 이어져요.">
        <Card soft>
          {["고객이 견적서를 열었는지 확인", "고객이 앱 설치 없이 바로 수락", "입금될 때까지 받을 돈 관리"].map((text) => (
            <Text key={text} className="text-[15px] text-neutral-900">
              ✓ {text}
            </Text>
          ))}
        </Card>
        <Button
          label="로그인하고 보내기"
          onPress={() => {
            close();
            router.push(`/login?send=${deal.id}`);
          }}
        />
        <TextLink label="나중에" center onPress={close} />
      </Sheet>
      <Sheet open={step === "business"} onClose={close} title="보내기 전에 내 정보를 넣어 주세요" text="고객이 보는 견적서에 상호, 연락처, 입금 계좌가 들어가요.">
        {step === "business" ? <BusinessStep onDone={() => setStep("send")} /> : null}
      </Sheet>
      <SendSheet
        open={step === "send"}
        onClose={close}
        kind="quote"
        deal={deal}
        onSent={(via) => {
          markSent(deal.id, via);
          router.replace(`/estimate/${deal.id}/sent`);
        }}
      />
      <Dialog open={leaving !== null} onClose={() => setLeaving(null)} title="작성을 그만할까요?" text="아직 보내지 않은 견적이에요. 지금 나가면 작성한 내용이 사라져요.">
        <Button
          label="저장하지 않고 나가기"
          kind="plain"
          onPress={() => {
            setLeaving(null);
            leaving?.();
            remove(deal.id);
          }}
        />
        <Button label="계속 쓰기" kind="soft" onPress={() => setLeaving(null)} />
      </Dialog>
    </Screen>
  );
}

function BusinessStep({ onDone }: { onDone: () => void }) {
  const form = useBusinessForm();
  return (
    <>
      <BusinessFields form={form} />
      <Button label="저장하고 보내기" onPress={() => form.save() && onDone()} />
    </>
  );
}
