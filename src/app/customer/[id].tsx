import { useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Dialog, useOpen } from "../../components/overlay";
import { Badge, Button, Card, Empty, Heading, Line, NotFound, Pair, Row, Screen, TextLink } from "../../components/ui";
import { ContactButtons } from "../../features/deal/parts";
import { QuotePaper } from "../../features/deal/QuotePaper";
import { accountText } from "../../features/estimate/form";
import { copyText } from "../../features/send/share";
import { shortDate, stamp, workLabel } from "../../lib/deal/date";
import { formatWon, paidTotal, quoteTotal, remaining } from "../../lib/deal/deal";
import { useApp, useDeal } from "../../store/useApp";

const now = () => new Date().toISOString();

// 고객이 링크로 여는 화면(10, 11, 12, 12-a, 12-b, 17-a, 20-c)을 앱 안에서 미리 본다.
// 실제 고객용 웹과 링크는 백엔드와 정한 뒤 만든다.
export default function CustomerView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  const business = useApp((s) => s.business);
  const { update, say } = useApp.getState();
  const ask = useOpen();
  const [paper, setPaper] = useState<"quote" | "bill" | null>(null);
  if (!deal) return <NotFound />;

  const from = business?.name ?? "사장님";
  const sent = deal.stage === "sent";
  const total = quoteTotal(deal);
  const revised = sent && deal.previous !== null;

  const account = (
    <Card>
      <Heading>입금 계좌</Heading>
      <View className="flex-row items-center gap-3">
        <Text className="flex-1 text-[15px] leading-6 text-neutral-900">{business ? accountText(business) : "아직 계좌가 없어요"}</Text>
        {business ? (
          <Button small kind="plain" label="복사" onPress={() => void copyText(accountText(business)).then((r) => r === "copied" && say("계좌를 복사했어요"))} />
        ) : null}
      </View>
    </Card>
  );
  const contact = (
    <Card>
      <Heading>문의하기</Heading>
      <Text className="text-[15px] text-neutral-900">{[from, business?.phone].filter(Boolean).join(" · ")}</Text>
      <ContactButtons phone={business?.phone ?? ""} />
      {business?.number ? <Text className="text-[13px] text-neutral-600">사업자등록번호 {business.number}</Text> : null}
    </Card>
  );
  const frame = (children: ReactNode, footer?: ReactNode) => (
    <Screen title="고객 화면" left="close" hideTabs gray footer={footer}>
      {deal.stage === "draft" ? <Notice text="아직 보내지 않은 견적이에요. 보내면 고객에게 이렇게 보여요." /> : null}
      {sent ? (
        <Button
          small
          kind="soft"
          label="고객이 열어 본 것으로 표시 (시험용)"
          onPress={() => {
            update(deal.id, (d) => ({ viewedAt: now(), viewCount: d.viewCount + 1 }));
            say("고객 열람으로 표시했어요");
          }}
        />
      ) : null}
      {children}
    </Screen>
  );

  if (deal.stage === "canceled")
    return frame(
      <Empty mark="!" title="취소된 견적입니다" text={`${from}에서 이 견적을 취소했어요.\n궁금한 점은 사장님께 문의해 주세요.`}>
        <ContactButtons phone={business?.phone ?? ""} />
      </Empty>,
    );

  if (paper)
    return frame(
      <>
        <QuotePaper kind={paper} deal={deal} business={business} />
        <Button label="돌아가기" kind="plain" onPress={() => setPaper(null)} />
      </>,
    );

  if (deal.billedAt && deal.stage !== "sent") {
    const partial = paidTotal(deal) > 0;
    const left = remaining(deal);
    return frame(
      <>
        <Text className="text-[15px] text-neutral-800">{from}에서 보낸 청구서</Text>
        <View className="flex-row gap-1.5">
          <Badge dark text={left <= 0 ? "입금 완료" : partial ? "일부 입금됨" : "입금 대기"} />
          {left > 0 && deal.dueDate ? <Badge text={`입금 예정 ${shortDate(deal.dueDate)}`} /> : null}
        </View>
        {partial ? (
          <Card>
            <Heading>{`${deal.customerName} 님 · ${deal.title}`}</Heading>
            <Row label={deal.vatMode === "none" ? "청구 금액" : "청구 금액 (부가세 포함)"} value={formatWon(left + paidTotal(deal))} />
            {deal.payments.map((p, i) => (
              <Row key={i} label={`받은 돈 · ${shortDate(p.date)} ${p.deposit ? "계약금" : "입금"}`} value={`− ${formatWon(p.amount)}`} />
            ))}
            <Line />
            <Row strong label="남은 금액" value={formatWon(left)} />
          </Card>
        ) : (
          <QuotePaper kind="bill" deal={deal} business={business} />
        )}
        {account}
        {partial ? <Button label="청구서 보기" kind="plain" onPress={() => setPaper("bill")} /> : null}
        <Button label="처음 견적서 보기" kind="plain" onPress={() => setPaper("quote")} />
      </>,
    );
  }

  if (deal.acceptedAt)
    return frame(
      <>
        <View className="items-center gap-3 py-5">
          <View className="h-20 w-20 items-center justify-center rounded-full bg-neutral-900">
            <Text className="text-3xl text-white">✓</Text>
          </View>
          <Text className="text-xl font-bold text-neutral-900">{deal.acceptedBy === "owner" ? "견적이 확정됐어요" : "견적을 수락했어요"}</Text>
          <Text className="text-sm text-neutral-600">
            {stamp(deal.acceptedAt)} · {deal.acceptedBy === "owner" ? `${from}에서 확정했어요` : `${from}에 알렸어요`}
          </Text>
        </View>
        <Card>
          <Heading>다음 일정</Heading>
          <Row label="작업 일시" value={workLabel(deal.workDate, deal.workTime) || "협의"} />
          <Row label="주소" value={deal.address || "협의"} />
        </Card>
        <Card>
          <Heading>결제 안내</Heading>
          <Row label="결제 금액" value={formatWon(total)} />
          {deal.payments.map((p, i) => (
            <Row key={i} label={`받은 돈 · ${shortDate(p.date)} ${p.deposit ? "계약금" : "입금"}`} value={`− ${formatWon(p.amount)}`} />
          ))}
          {deal.payments.length ? <Row strong label="남은 금액" value={formatWon(Math.max(total - paidTotal(deal), 0))} /> : null}
        </Card>
        {account}
        <Button label="견적서 다시 보기" kind="plain" onPress={() => setPaper("quote")} />
      </>,
    );

  return (
    <>
      {frame(
        <>
          {revised ? (
            <>
              <Notice title="견적이 수정됐어요" text={`${stamp(deal.revisedAt!)} · 바뀐 내용을 확인해 주세요`} />
              <Card>
                <Heading>{`${deal.customerName} 님 · ${deal.title}`}</Heading>
                {deal.lines.map((line, i) => (
                  <Row
                    key={i}
                    label={`${line.name}${deal.previous!.names.includes(line.name) ? "" : " (추가)"}`}
                    value={formatWon(line.quantity * line.unitPrice)}
                  />
                ))}
                <Line />
                <Row label="이전 합계" value={formatWon(deal.previous!.total)} />
                <Row strong label="수정된 합계" value={formatWon(total)} />
              </Card>
            </>
          ) : (
            <>
              <Text className="text-[15px] text-neutral-800">{from}에서 보낸 견적서</Text>
              <Badge text="수락 대기" />
            </>
          )}
          <QuotePaper deal={deal} business={business} />
          {account}
          {contact}
          <Text className="py-2 text-center text-[13px] text-neutral-600">워크앤페이로 만든 견적서</Text>
          <TextLink label="나도 말로 견적서 만들기 ›" center onPress={() => say("고객이 누르면 앱 소개가 열릴 자리예요")} />
        </>,
        <>
          <Text className="text-center text-[13px] text-neutral-600">수락하면 {from}에 바로 알려져요</Text>
          <Button label={revised ? "수정된 견적 수락하기" : "견적 수락하기"} disabled={!sent} onPress={ask.show} />
        </>,
      )}
      <Dialog open={ask.open} onClose={ask.hide} title="이 견적을 수락할까요?" text={`수락하면 ${from}에 바로 알려지고, 이 내용으로 작업이 진행돼요.`}>
        <View className="gap-2 rounded-xl bg-neutral-100 p-3">
          <Row label={deal.title} value={formatWon(total)} />
          <Row label="작업 일시" value={workLabel(deal.workDate, deal.workTime) || "협의"} />
        </View>
        <Pair>
          <Button label="취소" kind="plain" onPress={ask.hide} />
          <Button
            label="수락하기"
            onPress={() => {
              ask.hide();
        
              update(deal.id, (d) => ({
                stage: "confirmed",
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

function Notice({ title, text }: { title?: string; text: string }) {
  return (
    <View className="gap-1 rounded-2xl bg-neutral-900 p-4">
      {title ? <Text className="text-base font-bold text-white">{title}</Text> : null}
      <Text className="text-sm leading-5 text-neutral-200">{text}</Text>
    </View>
  );
}
