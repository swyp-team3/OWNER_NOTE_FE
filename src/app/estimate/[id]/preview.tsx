import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Platform, Share, Text, View } from "react-native";
import { Button, Screen } from "../../../components/ui";
import { estimateMessage, lineName, VAT_LABEL } from "../../../features/estimate/estimate";
import { AmountRow } from "../../../features/estimate/fields";
import { formatWon } from "../../../lib/deal/deal";
import { calculateQuote } from "../../../lib/quote/calculateQuote";
import { useDeals } from "../../../store/useDeals";

function Info({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <View className="gap-0.5">
      <Text className="text-sm text-slate-600">{label}</Text>
      <Text className="text-base text-slate-900">{value}</Text>
    </View>
  );
}

export default function EstimatePreview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeals((s) => s.deals.find((d) => d.id === id));
  const business = useDeals((s) => s.business);
  const setStep = useDeals((s) => s.setStep);
  const [askSent, setAskSent] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);

  if (!deal) {
    return (
      <Screen title="견적서 미리보기">
        <Text className="text-base text-slate-700">견적을 찾을 수 없어요.</Text>
        <Button label="홈으로" onPress={() => router.replace("/")} />
      </Screen>
    );
  }

  const { supply, vat, total } = calculateQuote(deal.lines, deal.vatMode);
  const sent = deal.steps.send === "done";

  const markSent = () => {
    setStep(deal.id, "send", "done");
    setAskSent(false);
  };

  const send = async () => {
    if (!business) return router.push("/business-info");
    setShareFailed(false);
    try {
      const { action } = await Share.share({ message: estimateMessage(deal, business) });
      // 안드로이드는 공유 창을 열기만 해도 sharedAction을 돌려줘 취소를 알 수 없다.
      if (Platform.OS === "android") setAskSent(!sent);
      else if (action === Share.sharedAction) markSent();
    } catch {
      setShareFailed(true);
    }
  };

  return (
    <Screen title="견적서 미리보기">
      <View className="gap-5 rounded-xl border border-slate-300 bg-white p-5">
        <Text className="text-xl font-bold text-slate-900">견적서</Text>
        <Info label="받는 분" value={deal.customerName} />
        <Info label="작업" value={deal.jobName} />
        <Info label="작업일" value={deal.workDate} />
        <Info label="주소" value={deal.address} />
        <View className="gap-3 border-t border-slate-200 pt-4">
          {deal.lines.map((line, index) => (
            <View key={index} className="gap-0.5">
              <AmountRow label={lineName(deal, line)} amount={line.quantity * line.unitPrice} />
              <Text className="text-sm text-slate-600">
                {line.quantity} × {formatWon(line.unitPrice)}
              </Text>
            </View>
          ))}
        </View>
        <View className="gap-1.5 border-t border-slate-200 pt-4">
          {deal.vatMode === "none" ? (
            <Text className="text-base text-slate-700">부가세 미적용</Text>
          ) : (
            <>
              <AmountRow label="공급가액" amount={supply} />
              <AmountRow label={`부가세(${VAT_LABEL[deal.vatMode]})`} amount={vat} />
            </>
          )}
          <AmountRow label="합계" amount={total} strong />
        </View>
        <View className="gap-3 border-t border-slate-200 pt-4">
          {business ? (
            <>
              <Info label="보내는 사람" value={business.name} />
              <Info label="연락처" value={business.phone} />
              <Info label="사업자등록번호" value={business.businessNumber} />
              <Info label="입금 계좌" value={business.account} />
            </>
          ) : (
            <Text className="text-base text-slate-700">
              여기에 내 이름, 연락처, 입금 계좌가 들어가요. 보내기 전에 한 번만 넣으면 돼요.
            </Text>
          )}
        </View>
      </View>

      {shareFailed && (
        <Text className="text-sm text-red-700" accessibilityLiveRegion="polite">
          공유 창을 열지 못했어요. 다시 눌러 주세요.
        </Text>
      )}
      {askSent ? (
        <View className="gap-3 rounded-xl bg-slate-100 p-4">
          <Text className="text-base text-slate-900" accessibilityLiveRegion="polite">
            고객에게 보내셨나요?
          </Text>
          <Button label="보냈어요" onPress={markSent} />
          <Button label="아직 안 보냈어요" kind="plain" onPress={() => setAskSent(false)} />
        </View>
      ) : (
        <>
          {sent && <Text className="text-base text-slate-700">보낸 견적이에요.</Text>}
          <Button
            label={!business ? "사업자 정보 넣고 보내기" : sent ? "다시 보내기" : "보내기"}
            onPress={() => void send()}
          />
        </>
      )}
      <Button
        label="고치기"
        kind="plain"
        onPress={() => router.push({ pathname: "/estimate/edit", params: { id: deal.id } })}
      />
      <Button label="거래 보기" kind="plain" onPress={() => router.dismissTo(`/deal/${deal.id}`)} />
    </Screen>
  );
}
