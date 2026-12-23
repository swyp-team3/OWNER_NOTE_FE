import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Sheet, useOpen } from "../../../components/overlay";
import { Button, Card, Field, Heading, Line, NotFound, Pair, PickField, Row, Screen } from "../../../components/ui";
import { DueSheet, PaymentSheet } from "../../../features/deal/parts";
import { QuotePaper } from "../../../features/deal/QuotePaper";
import { readWon } from "../../../features/estimate/form";
import { SendSheet } from "../../../features/send/SendSheet";
import { longDate, stamp } from "../../../lib/deal/date";
import { formatNumber, formatWon, paidTotal, quoteTotal, remaining, type Adjustment, type Deal } from "../../../lib/deal/deal";
import { useApp, useDeal } from "../../../store/useApp";

const sum = (items: Adjustment[]) => items.reduce((n, a) => n + a.amount, 0);
const NAMES = { added: "추가 금액", deducted: "빼는 금액" };

// 16 청구서
export default function Bill() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  const business = useApp((s) => s.business);
  const { update, say } = useApp.getState();
  const [adjusting, setAdjusting] = useState<{ kind: "added" | "deducted"; index: number | null } | null>(null);
  const [paying, setPaying] = useState<Deal | null>(null);
  const [dating, setDating] = useState<Deal | null>(null);
  const preview = useOpen();
  const send = useOpen();
  if (!deal) return <NotFound />;
  const left = remaining(deal);

  return (
    <Screen
      title="청구서"
      left="back"
      tab="list"
      gray
      footer={
        <>
          <Text className="text-center text-[13px] text-neutral-600">{deal.stage === "paid" ? "남은 금액이 없어 거래를 완료했어요" : "기존 견적서 링크로 보내져요"}</Text>
          <Pair>
            <Button label="미리보기" kind="plain" onPress={preview.show} />
            <Button
              label="청구서 보내기"
              disabled={left <= 0}
              onPress={() => {
                if (business) send.show();
                else {
                  say("보내기 전에 내 정보를 넣어 주세요");
                  router.push("/business");
                }
              }}
            />
          </Pair>
        </>
      }
    >
      <Card>
        <Text className="text-base font-bold text-neutral-900">
          {deal.customerName} · {deal.title}
        </Text>
        <Text className="text-[13px] text-neutral-600">
          {[deal.acceptedAt && `견적 확정 ${stamp(deal.acceptedAt).split(" ")[0]}`, deal.doneAt && `작업 완료 ${stamp(deal.doneAt).split(" ")[0]}`].filter(Boolean).join(" · ")}
        </Text>
      </Card>
      <Pressable className="active:opacity-60" accessibilityRole="button" onPress={() => router.push(`/estimate/${deal.id}/preview`)}>
        <Card>
          <Heading right="견적서 보기 ›">처음 견적</Heading>
          <Row label={deal.vatMode === "none" ? "견적 금액" : "견적 금액 (부가세 포함)"} value={formatWon(quoteTotal(deal))} />
        </Card>
      </Pressable>
      {(["added", "deducted"] as const).map((kind) => (
        <Card key={kind}>
          <Heading>{NAMES[kind]}</Heading>
          {deal[kind].length === 0 ? <Text className="text-sm text-neutral-600">없음</Text> : null}
          {deal[kind].map((a, i) => (
            <Pressable
              key={i}
              className="min-h-[56px] flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-2 active:bg-neutral-200"
              accessibilityRole="button"
              onPress={() => setAdjusting({ kind, index: i })}
            >
              <View className="flex-1 gap-0.5">
                <Text className="text-[15px] font-semibold text-neutral-900">{a.name}</Text>
                {a.note ? <Text className="text-[13px] text-neutral-600">{a.note}</Text> : null}
              </View>
              <Text className="text-[15px] font-bold text-neutral-900">
                {kind === "added" ? "+" : "−"} {formatWon(a.amount)}
              </Text>
            </Pressable>
          ))}
          <Button small kind="plain" label={`+ ${NAMES[kind]}`} onPress={() => setAdjusting({ kind, index: null })} />
        </Card>
      ))}
      <Card>
        <Heading>이미 받은 돈</Heading>
        {deal.payments.length === 0 ? <Text className="text-sm text-neutral-600">없음</Text> : null}
        {deal.payments.map((p, i) => (
          <Row key={i} label={`${longDate(p.date)} ${p.deposit ? "계약금" : "입금"} (${p.method})`} value={formatWon(p.amount)} />
        ))}
        <Button small kind="plain" label="+ 입금 기록 추가" disabled={left <= 0} onPress={() => setPaying(deal)} />
      </Card>
      <Card>
        <Heading>남은 금액 계산</Heading>
        <Row label="처음 견적" value={formatWon(quoteTotal(deal))} />
        <Row label="추가" value={`+ ${formatWon(sum(deal.added))}`} />
        <Row label="차감" value={`− ${formatWon(sum(deal.deducted))}`} />
        <Row label="이미 받은 돈" value={`− ${formatWon(paidTotal(deal))}`} />
        <Line />
        <Row strong label="청구할 금액" value={formatWon(left)} />
      </Card>
      <Card>
        <Heading>입금 예정일</Heading>
        <PickField value={deal.dueDate ? longDate(deal.dueDate) : ""} placeholder="날짜 선택" onPress={() => setDating(deal)} />
      </Card>
      <Card>
        <Heading right="선택">고객에게 전달할 내용</Heading>
        <Field multiline placeholder="예) 배선 교체 비용이 추가되었습니다" value={deal.billNote} onChangeText={(billNote) => update(deal.id, () => ({ billNote }))} />
      </Card>

      <Sheet
        open={adjusting !== null}
        onClose={() => setAdjusting(null)}
        title={adjusting ? NAMES[adjusting.kind] : ""}
        text="부가세까지 넣은 최종 금액을 적어 주세요."
      >
        {adjusting ? <AdjustBody deal={deal} {...adjusting} onClose={() => setAdjusting(null)} /> : null}
      </Sheet>
      <Sheet open={preview.open} onClose={preview.hide} title="청구서 미리보기">
        <QuotePaper kind="bill" deal={deal} business={business} />
        <Button label="닫기" kind="plain" onPress={preview.hide} />
      </Sheet>
      <SendSheet
        open={send.open}
        onClose={send.hide}
        kind="bill"
        deal={deal}
        onSent={() => {
          update(deal.id, (d) => ({ billedAt: new Date().toISOString(), ...(d.stage === "working" && { stage: "billing" as const }) }));
          say("청구서를 보냈어요");
          router.dismissTo("/");
          router.push("/stage/billing");
        }}
      />
      <PaymentSheet deal={paying} onClose={() => setPaying(null)} />
      <DueSheet deal={dating} onClose={() => setDating(null)} />
    </Screen>
  );
}

function AdjustBody({ deal, kind, index, onClose }: { deal: Deal; kind: "added" | "deducted"; index: number | null; onClose: () => void }) {
  const { adjust } = useApp.getState();
  const old = index === null ? null : deal[kind][index];
  const [name, setName] = useState(old?.name ?? "");
  const [note, setNote] = useState(old?.note ?? "");
  const [amount, setAmount] = useState<number | null>(old?.amount ?? null);
  const [tried, setTried] = useState(false);
  const room = remaining(deal) + (old?.amount ?? 0); // 뺄 수 있는 가장 큰 금액
  const tooMuch = kind === "deducted" && amount !== null && amount > room;

  const save = () => {
    setTried(true);
    if (!name.trim() || !amount || tooMuch) return;
    const next = { name: name.trim(), note: note.trim(), amount };
    adjust(deal.id, kind, index === null ? [...deal[kind], next] : deal[kind].map((a, i) => (i === index ? next : a)));
    onClose();
  };
  return (
    <>
      <Field
        label="내용"
        need="필수"
        placeholder={kind === "added" ? "예) 전원 배선 교체" : "예) 단골 할인"}
        value={name}
        error={tried && !name.trim() ? "내용을 입력해 주세요" : undefined}
        onChangeText={setName}
      />
      <Field label="설명" need="선택" placeholder="예) 현장 확인 후 추가" value={note} onChangeText={setNote} />
      <Field
        label="금액"
        need="필수"
        suffix="원"
        placeholder="0"
        keyboardType="number-pad"
        value={amount === null ? "" : formatNumber(amount)}
        error={tooMuch ? `${formatWon(room)}까지 뺄 수 있어요` : tried && !amount ? "금액을 입력해 주세요" : undefined}
        onChangeText={(v) => setAmount(readWon(v))}
      />
      {index === null ? (
        <Button label="저장" onPress={save} />
      ) : (
        <Pair wide>
          <Button
            label="삭제"
            kind="plain"
            onPress={() => {
              adjust(deal.id, kind, deal[kind].filter((_, i) => i !== index));
              onClose();
            }}
          />
          <Button label="저장" onPress={save} />
        </Pair>
      )}
    </>
  );
}
