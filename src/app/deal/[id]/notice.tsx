import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { COLOR, Icon } from "../../../components/icon";
import { Text } from "../../../components/text";
import { Sheet, useOpen } from "../../../components/overlay";
import { Badge, Button, Card, Chips, Line, NotFound, Screen } from "../../../components/ui";
import { DealHead, useDue } from "../../../features/deal/parts";
import { accountText } from "../../../features/estimate/form";
import { linkNote, MessageEditor } from "../../../features/send/MessageEditor";
import { copyText, openSend, quoteLink } from "../../../features/send/share";
import { shortDate } from "../../../lib/deal/date";
import { formatWon, paidTotal, remaining, type Deal } from "../../../lib/deal/deal";
import { paymentNotice, TONES, type NoticeTone } from "../../../lib/receivable/paymentNotice";
import { useApp, useBusinessOf, useDeal } from "../../../store/useApp";

// 18-a 입금 안내(예정일 전·당일), 18 입금 안내(예정일 지남), 18-b 메시지 수정
export default function Notice() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  return deal ? <Body deal={deal} /> : <NotFound />;
}

function Body({ deal }: { deal: Deal }) {
  const business = useBusinessOf(deal);
  const say = useApp((s) => s.say);
  const due = useDue()(deal);
  const [tone, setTone] = useState<NoticeTone>(due.late ? "polite" : "friendly");
  const [edited, setEdited] = useState<string | null>(null); // 말투를 바꾸면 고친 글은 사라진다
  const editor = useOpen();
  const how = useOpen();
  const message =
    edited ??
    paymentNotice(tone, {
      title: deal.title,
      remaining: formatWon(remaining(deal)),
      partial: paidTotal(deal) > 0,
      late: due.late,
      account: business ? accountText(business) : "[입금 계좌]",
    });
  const link = `견적·청구 내역: ${quoteLink(deal)}`;
  const full = `${message}\n\n${link}`;

  const send = async (via: "kakao" | "sms") => {
    const result = await openSend(via, deal.phone, full);
    if (result === "failed") return say("보내지 못했어요. 연결을 확인해 주세요", () => void send(via), "다시 시도");
    how.hide();
    say(result === "copied" ? "문구를 복사했어요. 카카오톡에 붙여 보내 주세요" : "입금 안내를 보냈어요");
    router.dismissTo("/");
    router.push("/stage/billing");
  };

  return (
    <Screen title="입금 안내 보내기" left="back" footer={<Button label="보내기" onPress={how.show} />}>
      <Card>
        <View className="flex-row items-center justify-between gap-2">
          <Badge text={due.badge} />
          <Text className="text-xs text-neutral-600">입금 예정일 {deal.dueDate ? shortDate(deal.dueDate) : "미정"}</Text>
        </View>
        <DealHead deal={deal} label="청구 금액" amount={remaining(deal)} />
      </Card>
      <Card>
        <Text className="text-sm leading-5 text-neutral-600">{"거래 정보를 바탕으로 메시지를 작성했어요.\n고객에게 전할 말투를 선택해 보세요."}</Text>
        <Chips
          items={[...TONES, { key: "edit", label: "직접 수정" }]}
          value={edited === null ? tone : "edit"}
          onChange={(next) => {
            if (next === "edit") return editor.show();
            setTone(next);
            setEdited(null);
          }}
        />
        <View className="gap-1">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-medium text-neutral-700">안내 메시지</Text>
            <Pressable
              className="-mr-2 min-h-[44px] min-w-[44px] flex-row items-center justify-center gap-1 px-2 active:opacity-50"
              accessibilityRole="button"
              accessibilityLabel="안내 메시지 복사"
              onPress={() =>
                void copyText(full).then((result) => {
                  if (result === "copied") say("문구를 복사했어요");
                  if (result === "failed") say("복사하지 못했어요. 글을 길게 눌러 복사해 주세요");
                })
              }
            >
              <Icon name="copy" size={16} color={COLOR.gray} />
              <Text className="text-xs text-neutral-600">복사</Text>
            </Pressable>
          </View>
          <View className="rounded-xl border border-neutral-200 p-3">
            <Text className="text-base leading-6 text-neutral-800" selectable>
              {full}
            </Text>
          </View>
        </View>
      </Card>
      <Sheet gray open={how.open} onClose={how.hide} title="어떤 방법으로 보낼까요?">
        <View className="rounded-xl bg-white px-4">
          <Way label="문자로 보내기" onPress={() => void send("sms")} />
          <Line />
          <Way label="카카오톡으로 보내기" onPress={() => void send("kakao")} />
        </View>
        <Button label="닫기" kind="white" onPress={how.hide} />
      </Sheet>
      <Sheet open={editor.open} onClose={editor.hide} title="입금 안내 메시지 수정" text={linkNote("견적·청구 내역")}>
        {editor.open ? (
          <MessageEditor
            value={message}
            onCancel={editor.hide}
            onSave={(text) => {
              setEdited(text);
              editor.hide();
            }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

const Way = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable className="min-h-[52px] justify-center active:opacity-50" accessibilityRole="button" onPress={onPress}>
    <Text className="text-base text-neutral-700">{label}</Text>
  </Pressable>
);
