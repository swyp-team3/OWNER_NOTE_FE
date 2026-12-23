import { useState } from "react";
import { Platform, Text, TextInput, View } from "react-native";
import { Sheet } from "../../components/overlay";
import { Button, Card, Pair } from "../../components/ui";
import type { Deal, SendVia } from "../../lib/deal/deal";
import { useApp } from "../../store/useApp";
import { QuotePaper } from "../deal/QuotePaper";
import { EMPTY_BUSINESS } from "../estimate/form";
import { openSend, sendMessage, type SendKind } from "./share";

type Props = {
  open: boolean;
  onClose: () => void;
  kind: SendKind;
  deal: Deal;
  onSent: (via: SendVia) => void;
  onLater?: () => void;
};

const COPY: Record<SendKind, { title: (name: string) => string; text: string; kakao: string; sms: string }> = {
  quote: {
    title: (name) => `${name} 님에게 견적서 보내기`,
    text: "고객은 앱 설치 없이 링크로 견적서를 보고 수락할 수 있어요.",
    kakao: "카카오톡으로 보내기",
    sms: "문자로 보내기",
  },
  revised: {
    title: () => "수정한 견적서를 알려 주세요",
    text: "같은 링크에서 바뀐 내용을 확인할 수 있어요.",
    kakao: "카카오톡으로 알리기",
    sms: "문자로 알리기",
  },
  bill: {
    title: (name) => `${name} 님에게 청구서 보내기`,
    text: "처음 보낸 견적서 링크에서 청구 내용을 볼 수 있어요.",
    kakao: "카카오톡으로 보내기",
    sms: "문자로 보내기",
  },
};

export function SendSheet(props: Props) {
  const copy = COPY[props.kind];
  return (
    <Sheet open={props.open} onClose={props.onClose} title={copy.title(props.deal.customerName)} text={copy.text}>
      {props.open ? <Body {...props} /> : null}
    </Sheet>
  );
}

function Body({ kind, deal, onClose, onLater, onSent }: Props) {
  const business = useApp((s) => s.business) ?? EMPTY_BUSINESS;
  const say = useApp((s) => s.say);
  const [message, setMessage] = useState(() => sendMessage(kind, deal, business));
  const copy = COPY[kind];

  const send = async (via: SendVia) => {
    const result = await openSend(via, deal.phone, message);
    if (result === "failed") return say("보내지 못했어요. 연결을 확인해 주세요");
    if (result === "copied") say("문구를 복사했어요. 카카오톡에 붙여 보내 주세요");
    // 보내기를 누른 것을 보낸 것으로 본다. 다시 묻지 않는다.
    onClose();
    onSent(via);
  };

  return (
    <>
      <Card>
        <Text className="text-[13px] text-neutral-600">함께 보낼 메시지 · 눌러서 고칠 수 있어요</Text>
        <TextInput
          className="min-h-[156px] text-base leading-6 text-neutral-900"
          accessibilityLabel="함께 보낼 메시지"
          multiline
          textAlignVertical="top"
          value={message}
          onChangeText={setMessage}
        />
      </Card>
      <Button label={copy.kakao} onPress={() => void send("kakao")} />
      <Pair>
        <Button label={copy.sms} kind="plain" onPress={() => void send("sms")} />
        {onLater ? (
          <Button label="나중에" kind="plain" onPress={onLater} />
        ) : (
          <Button
            label="PDF로 저장"
            kind="plain"
            onPress={() => {
              if (Platform.OS === "web") printPaper();
              else say("폰의 PDF 저장은 준비하고 있어요");
            }}
          />
        )}
      </Pair>
      {Platform.OS === "web" ? (
        <View nativeID="print-source" style={{ display: "none" }}>
          <QuotePaper deal={deal} business={business} kind={kind === "bill" ? "bill" : "quote"} />
        </View>
      ) : null}
    </>
  );
}

/** 웹에서 앱 화면이 아니라 견적서·청구서 종이만 인쇄한다. */
function printPaper() {
  const source = document.getElementById("print-source");
  if (!source) return;
  const page = document.createElement("div");
  page.id = "print-page";
  page.innerHTML = source.innerHTML;
  const style = document.createElement("style");
  style.textContent =
    "#print-page{display:none}@media print{html,body{height:auto!important;overflow:visible!important}body>*:not(#print-page){display:none!important}#print-page{display:block}}";
  document.body.append(page, style);
  const clean = () => (page.remove(), style.remove());
  window.addEventListener("afterprint", clean, { once: true });
  window.print();
}
