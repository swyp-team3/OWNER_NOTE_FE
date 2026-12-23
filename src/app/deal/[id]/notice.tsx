import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Badge, Button, Card, NotFound, Pair, Row, Screen, Segment } from "../../../components/ui";
import { useDue } from "../../../features/deal/parts";
import { accountText } from "../../../features/estimate/form";
import { copyText, LINK_PLACEHOLDER, openSend } from "../../../features/send/share";
import { shortDate } from "../../../lib/deal/date";
import { formatWon, remaining, type Deal } from "../../../lib/deal/deal";
import { paymentNotice, type NoticeKind } from "../../../lib/receivable/paymentNotice";
import { useApp, useDeal } from "../../../store/useApp";

// 18 입금 안내
export default function Notice() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  return deal ? <Body deal={deal} /> : <NotFound />;
}

function Body({ deal }: { deal: Deal }) {
  const business = useApp((s) => s.business);
  const say = useApp((s) => s.say);
  const due = useDue()(deal);
  const make = (kind: NoticeKind) =>
    paymentNotice(kind, {
      customerName: deal.customerName,
      businessName: business?.name ?? "[상호명]",
      title: deal.title,
      remaining: formatWon(remaining(deal)),
      dueDate: due.today ? `오늘(${shortDate(deal.dueDate!)})` : deal.dueDate && shortDate(deal.dueDate, true),
      account: business ? accountText(business) : "[입금 계좌]",
      link: LINK_PLACEHOLDER,
    });
  const [kind, setKind] = useState<NoticeKind>(due.late ? "late" : "due");
  const [message, setMessage] = useState(() => make(kind));

  const send = async (via: "kakao" | "sms") => {
    const result = await openSend(via, deal.phone, message);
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
              void copyText(message).then((result) => {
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
        <Text className="text-base font-bold text-neutral-900">
          {deal.customerName} · {deal.title}
        </Text>
        <Row label="남은 금액" value={formatWon(remaining(deal))} />
        <Row label="입금 예정일" value={deal.dueDate ? `${shortDate(deal.dueDate)} (${due.label})` : "미정"} />
      </Card>
      <Segment
        items={[
          { key: "due", label: "예정일 당일" },
          { key: "late", label: "예정일 지남" },
        ]}
        value={kind}
        onChange={(next) => {
          setKind(next);
          setMessage(make(next));
        }}
      />
      <TextInput
        className="min-h-[290px] rounded-2xl border-2 border-neutral-800 p-4 text-base leading-6 text-neutral-900"
        accessibilityLabel="입금 안내 문구"
        multiline
        textAlignVertical="top"
        value={message}
        onChangeText={setMessage}
      />
      <Card>
        <Text className="text-sm text-neutral-700">자동으로 채운 정보</Text>
        <View className="flex-row flex-wrap gap-1.5">
          {["고객명", "상호명", "작업명", "남은 금액", "입금 계좌", "견적 링크"].map((name) => (
            <Badge key={name} text={name} />
          ))}
        </View>
        {business ? null : <Button small kind="plain" label="상호명·계좌 입력하기" onPress={() => router.push("/business")} />}
      </Card>
      <Button label="문자로 보내기" kind="plain" small onPress={() => void send("sms")} />
    </Screen>
  );
}
