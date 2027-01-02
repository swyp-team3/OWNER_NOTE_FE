import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "../../../components/text";
import { NotFound } from "../../../components/ui";
import { Tags, useDue } from "../../../features/deal/parts";
import { accountText } from "../../../features/estimate/form";
import { SendPage } from "../../../features/send/SendPage";
import { formatWon, remaining, type Deal } from "../../../lib/deal/deal";
import { paymentNotice, TONES, type NoticeTone } from "../../../lib/receivable/paymentNotice";
import { useApp, useBusinessOf, useDeal } from "../../../store/useApp";

// 18-a 입금 안내(예정일 전·당일), 18 입금 안내(예정일 지남)
export default function Notice() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  return deal ? <Body deal={deal} /> : <NotFound />;
}

function Body({ deal }: { deal: Deal }) {
  const business = useBusinessOf(deal);
  const say = useApp((s) => s.say);
  const { late } = useDue()(deal);
  const [tone, setTone] = useState<NoticeTone>(late ? "polite" : "friendly");
  const [edited, setEdited] = useState<string | null>(null); // 말투를 바꾸면 고친 글은 사라진다
  const message =
    edited ??
    paymentNotice(tone, {
      title: deal.title,
      remaining: formatWon(remaining(deal)),
      late,
      account: business ? accountText(business) : "[입금 계좌]",
    });

  return (
    <SendPage
      title="입금 안내 보내기"
      deal={deal}
      paper={deal.billedAt ? "bill" : "quote"}
      short
      message={message}
      onMessage={setEdited}
      onSent={(copied) => {
        say(copied ? "문구를 복사했어요. 카카오톡에 붙여 보내 주세요" : "입금 안내를 보냈어요");
        router.dismissTo("/");
        router.push("/stage/billing");
      }}
    >
      <View className="gap-3">
        <Text className="text-sm text-neutral-600">{"거래 정보를 바탕으로 메시지를 작성했어요.\n고객에게 전할 말투를 선택해 보세요."}</Text>
        <Tags
          weak
          items={TONES}
          value={tone}
          onChange={(next) => {
            setTone(next);
            setEdited(null);
          }}
        />
      </View>
    </SendPage>
  );
}
