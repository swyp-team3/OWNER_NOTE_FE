import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../../components/text";
import { Sheet, useOpen } from "../../../components/overlay";
import { Badge, Button, Card, Chips, NotFound, Pair, Row, Screen } from "../../../components/ui";
import { useDue } from "../../../features/deal/parts";
import { accountText } from "../../../features/estimate/form";
import { linkNote, MessageEditor } from "../../../features/send/MessageEditor";
import { copyText, openSend, quoteLink } from "../../../features/send/share";
import { shortDate } from "../../../lib/deal/date";
import { dealName, formatWon, paidTotal, remaining, type Deal } from "../../../lib/deal/deal";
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
    if (result === "failed") return say("보내지 못했어요. 연결을 확인해 주세요");
    say(result === "copied" ? "문구를 복사했어요. 카카오톡에 붙여 보내 주세요" : "입금 안내를 보냈어요");
    router.dismissTo("/");
    router.push("/stage/billing");
  };

  return (
    <Screen
      title="입금 안내 보내기"
      left="back"
      tab="settle"
      footer={
        <Pair>
          <Button
            label="복사"
            kind="plain"
            onPress={() =>
              void copyText(full).then((result) => {
                if (result === "copied") say("문구를 복사했어요");
                if (result === "failed") say("복사하지 못했어요. 글을 길게 눌러 복사해 주세요");
              })
            }
          />
          <Button label="카카오톡으로 보내기" onPress={() => void send("kakao")} />
        </Pair>
      }
    >
      <Card soft>
        <Text className="text-base font-bold text-neutral-900">{dealName(deal)}</Text>
        <Row label="남은 금액" value={formatWon(remaining(deal))} />
        <Row label="입금 예정일" value={deal.dueDate ? `${shortDate(deal.dueDate)} (${due.label})` : "미정"} />
      </Card>
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          <Chips
            items={TONES}
            value={tone}
            onChange={(next) => {
              setTone(next);
              setEdited(null);
            }}
          />
        </View>
        <Pressable className="-mr-2 min-h-[44px] justify-center px-2 active:opacity-50" accessibilityRole="button" onPress={editor.show}>
          <Text className="text-sm font-semibold text-neutral-800">직접 수정</Text>
        </Pressable>
      </View>
      <View className="rounded-2xl border border-neutral-300 p-4">
        <Text className="text-base leading-6 text-neutral-900" selectable>
          {message}
          {"\n\n"}
          <Text className="text-neutral-500">{link}</Text>
        </Text>
      </View>
      <Card>
        <Text className="text-sm text-neutral-700">자동으로 채운 정보</Text>
        <View className="flex-row flex-wrap gap-1.5">
          {["작업명", "남은 금액", "입금 계좌", "견적 링크"].map((name) => (
            <Badge key={name} text={name} />
          ))}
        </View>
      </Card>
      <Button label="문자로 보내기" kind="plain" small onPress={() => void send("sms")} />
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
