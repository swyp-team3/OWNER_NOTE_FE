import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Sheet } from "../../components/overlay";
import { Button, Card, Pair } from "../../components/ui";
import type { Deal, SendVia } from "../../lib/deal/deal";
import { useApp, useBusinessOf } from "../../store/useApp";
import { QuotePaper } from "../deal/QuotePaper";
import { linkNote, MessageEditor } from "./MessageEditor";
import { openSend, quoteLink, sendMessage, type SendKind } from "./share";

type Props = {
  open: boolean;
  onClose: () => void;
  kind: SendKind;
  deal: Deal;
  onSent: (via: SendVia) => void;
  /** PDF로 저장한 뒤 */
  onSaved: () => void;
};

const COPY: Record<SendKind, { title: (who: string) => string; text: string; verb: string; link: string }> = {
  quote: { title: (who) => `${who}에게 견적서 보내기`, text: "고객은 앱 설치 없이 링크로 견적서를 보고 수락할\u00a0수\u00a0있어요.", verb: "보내기", link: "견적서" },
  revised: { title: () => "수정한 견적서를 알려 주세요", text: "같은 링크에서 바뀐 내용을 확인할 수 있어요.", verb: "알리기", link: "견적서" },
  bill: {
    title: (who) => `${who}에게 청구서 보내기`,
    text: "처음 보낸 견적서 링크로 보내져요. 고객은 같은 링크에서 청구서를 볼 수 있어요.",
    verb: "보내기",
    link: "처음 보낸 견적서",
  },
};

/** 8 견적서 보내기, 9-f 수정한 견적서 알리기, 16-d 청구서 보내기. 메시지 고치기는 같은 창에서 바뀐다. */
export function SendSheet(props: Props) {
  // 고친 메시지는 이번에만 쓴다. 창을 닫으면 기본 메시지로 돌아간다.
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const copy = COPY[props.kind];
  const text = message ?? sendMessage(props.kind, props.deal);
  const close = () => {
    setMessage(null);
    setEditing(false);
    props.onClose();
  };
  const who = props.deal.customerName ? `${props.deal.customerName} 님` : "고객님";
  return (
    <Sheet
      open={props.open}
      onClose={editing ? () => setEditing(false) : close}
      title={editing ? "보낼 메시지 수정" : copy.title(who)}
      text={editing ? linkNote(copy.link) : copy.text}
    >
      {!props.open ? null : editing ? (
        <MessageEditor
          max={200}
          value={text}
          onCancel={() => setEditing(false)}
          onSave={(value) => {
            setMessage(value);
            setEditing(false);
          }}
        />
      ) : (
        <Body {...props} onClose={close} message={text} onEdit={() => setEditing(true)} />
      )}
    </Sheet>
  );
}

function Body({ kind, deal, message, onEdit, onClose, onSent, onSaved }: Props & { message: string; onEdit: () => void }) {
  const business = useBusinessOf(deal);
  const say = useApp((s) => s.say);
  const { verb } = COPY[kind];

  const send = async (via: SendVia) => {
    const result = await openSend(via, deal.phone, `${message}\n${quoteLink(deal)}`);
    if (result === "failed") return say("보내지 못했어요. 연결을 확인해 주세요");
    if (result === "copied") say("문구를 복사했어요. 카카오톡에 붙여 보내 주세요");
    // 보내기를 누른 것을 보낸 것으로 본다. 다시 묻지 않는다.
    onClose();
    onSent(via);
  };
  const savePdf = () => {
    if (Platform.OS !== "web") return say("폰의 PDF 저장은 준비하고 있어요");
    printPaper();
    onClose();
    onSaved();
  };

  return (
    <>
      <Card soft>
        <View className="flex-row items-center justify-between">
          <Text className="text-[13px] text-neutral-600">함께 보낼 메시지</Text>
          <Pressable className="-my-3 -mr-3 min-h-[44px] min-w-[44px] items-center justify-center px-3 active:opacity-50" accessibilityRole="button" accessibilityLabel="메시지 수정" onPress={onEdit}>
            <Text className="text-sm font-semibold text-neutral-800">수정</Text>
          </Pressable>
        </View>
        <Text className="text-[15px] leading-6 text-neutral-900">
          {message}
          {"\n"}
          <Text className="text-neutral-500">[링크]</Text>
        </Text>
      </Card>
      <Button label={`카카오톡으로 ${verb}`} onPress={() => void send("kakao")} />
      <Pair>
        <Button label={`문자로 ${verb}`} kind="plain" onPress={() => void send("sms")} />
        <Button label="PDF로 저장" kind="plain" onPress={savePdf} />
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
    "#print-page{display:none}@media print{html,body{height:auto!important;overflow:visible!important}body>*:not(#print-page){display:none!important}#print-page{display:block;padding:0 13px}}";
  document.body.append(page, style);
  const clean = () => (page.remove(), style.remove());
  window.addEventListener("afterprint", clean, { once: true });
  window.print();
}
