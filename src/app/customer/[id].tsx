import { useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "../../components/text";
import { Dialog, useOpen } from "../../components/overlay";
import { Badge, Button, Empty, Heading, Pair, Row, Screen, TextLink } from "../../components/ui";
import { ContactButtons } from "../../features/deal/parts";
import { QuotePaper } from "../../features/deal/QuotePaper";
import { depositSplit } from "../../features/estimate/form";
import { copyText } from "../../features/send/share";
import { shortDate, stampDay, workLabel } from "../../lib/deal/date";
import { needsAccept, formatWon, quoteTotal, remaining } from "../../lib/deal/deal";
import { useApp, useBusinessOf, useDeal } from "../../store/useApp";

const now = () => new Date().toISOString();

// 고객이 링크로 여는 화면(10, 11, 12, 12-a, 12-b, 17-a)을 앱 안에서 미리 본다.
// 실제 고객용 웹과 링크는 백엔드와 정한 뒤 만든다.
export default function CustomerView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  const business = useBusinessOf(deal);
  const { update, say } = useApp.getState();
  const ask = useOpen();
  const [quoteOpen, setQuoteOpen] = useState(false); // 다시 보기로 연 견적서

  const frame = (children: ReactNode, footer?: ReactNode) => (
    <Screen open page="list" footer={footer}>
      {children}
    </Screen>
  );
  if (!deal || deal.stage === "draft") return frame(<Empty mark="!" title="열 수 없는 링크예요" text="" />);

  const from = business?.name || "업체";
  const total = quoteTotal(deal);
  const waiting = deal.stage === "sent" || needsAccept(deal);
  // 수락한 뒤에 고친 견적은 바뀐 견적서를 보여 주고 다시 수락을 받는다.
  const revised = deal.revisedAt !== null && (!deal.acceptedAt || deal.revisedAt > deal.acceptedAt);

  const account = business?.account ? (
    <View className="gap-3 rounded-lg bg-white p-4">
      <Heading>입금 계좌</Heading>
      <View className="flex-row items-center gap-3">
        <View className="flex-1 gap-0.5">
          <Text className="text-sm font-semibold text-neutral-900">
            {business.bank} {business.account}
          </Text>
          <Text className="text-xs text-neutral-500">예금주 {business.holder}</Text>
        </View>
        <Button
          small
          kind="plain"
          label="복사"
          accessibilityLabel="계좌번호 복사"
          onPress={() => void copyText(`${business.bank} ${business.account}`).then((r) => r === "copied" && say("계좌번호를 복사했어요"))}
        />
      </View>
    </View>
  ) : null;

  if (quoteOpen)
    return frame(
      <>
        <QuotePaper deal={deal} business={business} />
        <Button label="돌아가기" kind="plain" onPress={() => setQuoteOpen(false)} />
      </>,
    );

  if (deal.billedAt) {
    const left = remaining(deal);
    return frame(
      <>
        <Text className="text-sm text-neutral-700">{from}에서 보낸 청구서</Text>
        {left <= 0 ? <Badge tone="main" text="입금 완료" /> : deal.dueDate ? <Badge text={`입금 예정 ${shortDate(deal.dueDate)}`} /> : null}
        <QuotePaper kind="bill" deal={deal} business={business} onOpenQuote={() => setQuoteOpen(true)} />
        {account}
        <Button label="처음 견적서 보기" kind="plain" onPress={() => setQuoteOpen(true)} />
      </>,
    );
  }

  if (deal.acceptedAt && !revised) {
    const split = depositSplit(deal.deposit, total);
    return frame(
      <>
        <View className="items-center gap-3 py-5">
          <View className="h-20 w-20 items-center justify-center rounded-full bg-neutral-800">
            <Text className="text-3xl text-white">✓</Text>
          </View>
          <Text className="text-lg font-semibold text-neutral-900">{deal.acceptedBy === "owner" ? "견적이 확정됐어요" : "견적을 수락했어요"}</Text>
          <Text className="text-sm text-neutral-500">
            {stampDay(deal.acceptedAt)} {deal.acceptedBy === "owner" ? "확정" : "수락"}
          </Text>
        </View>
        <View className="gap-3 rounded-lg bg-white p-4">
          <Heading>결제 안내</Heading>
          <Row label="결제 금액" value={formatWon(total)} />
          {split ? <Row label="계약금 (작업 전)" value={formatWon(split.before)} /> : null}
          {split?.after ? <Row label="잔금 (작업 완료 후)" value={formatWon(split.after)} /> : null}
        </View>
        {account}
        <Button label="견적서 다시 보기" kind="plain" onPress={() => setQuoteOpen(true)} />
      </>,
    );
  }

  return (
    <>
      {frame(
        <>
          {revised ? (
            <View className="gap-1 rounded-lg bg-neutral-800 p-4">
              <Text className="text-base font-semibold text-white">견적이 수정됐어요</Text>
              <Text className="text-sm text-neutral-200">{stampDay(deal.revisedAt!)} · 수정된 견적서를 확인해 주세요</Text>
            </View>
          ) : (
            <>
              <Text className="text-sm text-neutral-700">{from}에서 보낸 견적서</Text>
              <Badge text="수락 대기" />
            </>
          )}
          <QuotePaper deal={deal} business={business} />
          {account}
          <View className="gap-3 rounded-lg bg-white p-4">
            <Heading>문의하기</Heading>
            <Text className="text-sm text-neutral-900">{[from, business?.phone].filter(Boolean).join(" · ")}</Text>
            <ContactButtons phone={business?.phone ?? ""} />
            {business?.number ? <Text className="text-xs text-neutral-500">사업자등록번호 {business.number}</Text> : null}
          </View>
          <Text className="pt-2 text-center text-xs text-neutral-500">워크앤페이로 만든 견적서</Text>
          <TextLink label="나도 말로 견적서 만들기 ›" center onPress={() => say("앱 소개 화면은 준비하고 있어요")} />
        </>,
        waiting ? (
          <>
            <Text className="text-center text-xs text-neutral-500">수락하면 견적이 확정돼요</Text>
            <Button label="견적 수락하기" onPress={ask.show} />
          </>
        ) : undefined,
      )}
      <Dialog open={ask.open} onClose={ask.hide} title="이 견적을 수락할까요?" text="수락하면 견적이 확정되고, 이 내용으로 작업이 진행돼요.">
        <View className="gap-2 rounded-md bg-neutral-100 p-3">
          <Row label={deal.title} value={formatWon(total)} />
          <Row label="작업 일시" value={workLabel(deal.workDate, deal.workTime) || "일정 협의"} />
        </View>
        <Pair>
          <Button label="취소" kind="plain" onPress={ask.hide} />
          <Button
            label="수락하기"
            onPress={() => {
              ask.hide();
              update(deal.id, (d) => ({
                ...(d.stage === "sent" && { stage: "confirmed" as const }),
                acceptedAt: now(),
                acceptedBy: "customer",
                viewedAt: d.viewedAt ?? now(),
                viewCount: Math.max(d.viewCount, 1),
              }));
            }}
          />
        </Pair>
      </Dialog>
    </>
  );
}
