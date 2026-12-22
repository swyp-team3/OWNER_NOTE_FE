import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Share, Text } from "react-native";
import { Button, Field, Screen } from "../../../components/ui";
import { dealStatus, dealTotal } from "../../../lib/deal/deal";
import { paymentNotice } from "../../../lib/receivable/paymentNotice";
import { remainingAmount } from "../../../lib/receivable/receivable";
import { useDeals } from "../../../store/useDeals";

export default function PaymentNotice() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeals((s) => s.deals.find((d) => d.id === id));
  const account = useDeals((s) => s.business?.account.trim() || null);
  const [edited, setEdited] = useState<string | null>(null);
  const [shareFailed, setShareFailed] = useState(false);

  if (!deal) {
    return (
      <Screen title="거래를 찾을 수 없어요">
        <Button label="홈으로" onPress={() => router.dismissTo("/")} />
      </Screen>
    );
  }

  const back = () => router.dismissTo(`/deal/${deal.id}`);
  const status = dealStatus(deal);
  const remaining = remainingAmount({ quoted: dealTotal(deal) });

  if (status !== "accepted" || remaining <= 0) {
    return (
      <Screen title="입금 안내">
        <Text className="text-base text-slate-600">
          {status === "paid"
            ? "이미 받은 거래예요."
            : status === "accepted"
              ? "받을 금액이 0원이라 안내할 내용이 없어요."
              : "견적이 확정되면 입금 안내를 보낼 수 있어요."}
        </Text>
        <Button label="거래로 돌아가기" onPress={back} />
      </Screen>
    );
  }

  const text =
    edited ??
    paymentNotice({
      customerName: deal.customerName || "고객",
      jobName: deal.jobName || "요청하신 작업",
      remaining,
      dueDate: deal.dueDate,
      account,
      quoteUrl: null,
    });

  const share = async () => {
    setShareFailed(false);
    try {
      await Share.share({ message: text });
    } catch {
      setShareFailed(true);
    }
  };

  return (
    <Screen title="입금 안내">
      <Text className="text-base text-slate-600">내용을 확인하고 필요하면 고친 뒤 보내세요.</Text>
      <Field
        label="보낼 글"
        multiline
        textAlignVertical="top"
        style={{ minHeight: 240 }}
        value={text}
        onChangeText={setEdited}
      />
      {edited !== null ? <Button label="처음 글로 되돌리기" kind="plain" onPress={() => setEdited(null)} /> : null}
      <Text className="text-sm text-slate-600">견적서 링크는 아직 넣을 수 없어요.</Text>
      {account === null ? (
        <>
          <Text className="text-sm text-slate-600">입금 계좌가 없어 글에서 빠졌어요.</Text>
          <Button label="입금 계좌 넣기" kind="plain" onPress={() => router.push("/business-info")} />
        </>
      ) : null}
      {account !== null && !text.includes(account) ? (
        <>
          <Text className="text-sm text-slate-600">보낼 글에 입금 계좌가 없어요.</Text>
          <Button
            label="계좌 줄 넣기"
            kind="plain"
            onPress={() => setEdited(`${text.trimEnd()}\n입금 계좌: ${account}`)}
          />
        </>
      ) : null}
      {shareFailed ? (
        <Text className="text-sm text-red-700" accessibilityLiveRegion="polite">
          공유 창을 열지 못했어요. 다시 눌러 주세요.
        </Text>
      ) : null}
      <Button label="카톡·문자로 보내기" disabled={text.trim() === ""} onPress={() => void share()} />
      <Button label="거래로 돌아가기" kind="plain" onPress={back} />
    </Screen>
  );
}
