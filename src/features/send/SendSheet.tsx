import { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Sheet } from "../../components/overlay";
import { Button, LookContext, Pair } from "../../components/ui";
import type { Deal, SendVia } from "../../lib/deal/deal";
import { useApp, useBusinessOf } from "../../store/useApp";
import { QuotePaper } from "../deal/QuotePaper";
import { linkNote, MessageEditor } from "./MessageEditor";
import { savePaper } from "./savePaper";
import { openSend, quoteLink, sendMessage, type SendKind } from "./share";

type Props = {
  open: boolean;
  onClose: () => void;
  kind: SendKind;
  deal: Deal;
  onSent: (via: SendVia) => void;
  /** 보내지 않고 PDF로만 저장했을 때(8-b) */
  onPdfOnly?: () => void;
};

const COPY: Record<SendKind, { title: (who: string) => string; text?: string; verb: string; link: string }> = {
  quote: { title: (who) => `${who}에게 견적서 보내기`, verb: "보내기", link: "견적서" },
  revised: { title: () => "수정한 견적서를 알려 주세요", text: "같은 링크에서 바뀐 내용을 확인할 수 있어요.", verb: "알리기", link: "견적서" },
  bill: {
    title: (who) => `${who}에게 청구서 보내기`,
    text: "처음 보낸 견적서 링크로 보내져요. 고객은 같은 링크에서 청구서를 볼 수 있어요.",
    verb: "보내기",
    link: "처음 보낸 견적서",
  },
};

/** 8 견적서 보내기, 8-c 다시 보내기, 9-f 수정한 견적서 알리기, 16-d 청구서 보내기. 메시지 고치기는 같은 창에서 바뀐다. */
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
      title={editing ? "보낼 메시지 수정" : props.kind === "quote" && props.deal.sentAt ? `${who}에게 다시 보내기` : copy.title(who)}
      text={editing ? undefined : copy.text}
    >
      {!props.open ? null : editing ? (
        <MessageEditor
          max={200}
          note={linkNote(copy.link)}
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

function Body({ kind, deal, message, onEdit, onClose, onSent, onPdfOnly }: Props & { message: string; onEdit: () => void }) {
  const business = useBusinessOf(deal);
  const say = useApp((s) => s.say);
  const { verb, link } = COPY[kind];
  // 아직 보내지 않은 견적은 PDF로 저장해도 보낸 것으로 치지 않는다(8-b).
  const pdfOnly = kind === "quote" && !deal.sentAt;
  const [saving, setSaving] = useState(false);

  const send = async (via: SendVia) => {
    const result = await openSend(via, deal.phone, `${message}\n${quoteLink(deal)}`);
    if (result === "failed") return say("보내지 못했어요. 연결을 확인해 주세요", () => void send(via), "다시 시도");
    if (result === "copied") say("문구를 복사했어요. 카카오톡에 붙여 보내 주세요");
    // 보내기를 누른 것을 보낸 것으로 본다. 다시 묻지 않는다.
    onClose();
    onSent(via);
  };
  const savePdf = async () => {
    if (saving) return;
    setSaving(true);
    const saved = await savePaper(deal, business, kind === "bill" ? "bill" : "quote");
    setSaving(false);
    if (!saved) return say("PDF를 만들지 못했어요", () => void savePdf(), "다시 시도");
    if (pdfOnly) {
      onPdfOnly?.();
      return say("PDF 파일만 저장돼요\n이 견적서는 앱의 거래 목록에 남지 않아요");
    }
    onClose();
    say(`${kind === "bill" ? "청구서를" : "견적서를"} PDF로 저장했어요`);
  };

  return (
    <LookContext.Provider value={kind === "quote" ? "check" : "base"}>
      <View className="gap-2 rounded-xl bg-neutral-100 p-4">
        <View className="flex-row items-start justify-between">
          <Text className="text-xs text-neutral-600">함께 보낼 메시지</Text>
          <Pressable className="-my-3 -mr-3 min-h-[44px] min-w-[44px] items-center justify-center px-3 active:opacity-50" accessibilityRole="button" accessibilityLabel="메시지 수정" onPress={onEdit}>
            <Text className="text-sm font-medium text-neutral-700">수정</Text>
          </Pressable>
        </View>
        <Text className="text-sm text-neutral-950">{message}</Text>
        <Text className="text-xs font-medium text-main">{link} 링크 포함</Text>
      </View>
      <View className="gap-2">
        <Button label={`카카오톡으로 ${verb}`} onPress={() => void send("kakao")} />
        <Pair>
          <Button label={`문자로 ${verb}`} kind="plain" onPress={() => void send("sms")} />
          <Button label={saving ? "만드는 중" : pdfOnly ? "PDF로만 저장" : "PDF로 저장"} kind="plain" onPress={() => void savePdf()} />
        </Pair>
      </View>
      {Platform.OS === "web" ? (
        <View nativeID="print-source" style={{ display: "none" }}>
          <QuotePaper deal={deal} business={business} kind={kind === "bill" ? "bill" : "quote"} />
        </View>
      ) : null}
    </LookContext.Provider>
  );
}
