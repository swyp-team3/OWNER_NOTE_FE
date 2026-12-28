import { router, useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon, COLOR, type IconName } from "../../../components/icon";
import { Text } from "../../../components/text";
import { Sheet, useOpen } from "../../../components/overlay";
import { Button, Card, Field, Label, Line, NotFound, Pair, PickField, Screen } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { DealHead, DueSheet, PaymentSheet } from "../../../features/deal/parts";
import { missingBusiness, readWon } from "../../../features/estimate/form";
import { BillSender } from "../../../features/send/BillSender";
import { longDate, monthDay, stampDay } from "../../../lib/deal/date";
import { formatNumber, formatWon, quoteTotal, remaining, type Deal } from "../../../lib/deal/deal";
import { useApp, useBusinessOf, useDeal } from "../../../store/useApp";

type Kind = "added" | "deducted";
const KINDS: { key: Kind; label: string; icon: IconName; name: string }[] = [
  { key: "added", label: "금액 추가", icon: "plus", name: "추가 금액" },
  { key: "deducted", label: "금액 차감", icon: "minus", name: "차감 금액" },
];

// 16 청구서 쓰기
export default function Bill() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  const business = useBusinessOf(deal);
  const { update } = useApp.getState();
  const [adjusting, setAdjusting] = useState<{ kind: Kind; index: number | null } | null>(null);
  const [paying, setPaying] = useState<Deal | null>(null);
  const [dating, setDating] = useState<Deal | null>(null);
  const ask = useOpen();
  const send = useOpen();
  if (!deal) return <NotFound />;
  const left = remaining(deal);

  return (
    <Screen
      title="청구서"
      left="back"
      footer={
        <>
          <Text className="text-center text-xs text-neutral-600">{left > 0 ? "기존 견적서 링크로 보내져요" : deal.deducted.length ? "남은 금액이 없어 거래를 완료했어요" : "추가 금액을 넣으면 청구서를 보낼 수 있어요"}</Text>
          <Pair>
            <Button label="미리보기" kind="plain" onPress={() => router.push(`/deal/${deal.id}/bill-preview`)} />
            <Button label="청구서 보내기" disabled={left <= 0} onPress={missingBusiness(business).length ? ask.show : send.show} />
          </Pair>
        </>
      }
    >
      <Card>
        <DealHead deal={deal} label={left < 0 ? "더 받은 금액" : "청구 금액"} amount={Math.abs(left)} />
        <Text className="text-xs text-neutral-600">
          {[deal.acceptedAt && `견적 확정 ${stampDay(deal.acceptedAt)}`, deal.doneAt && `작업 완료 ${stampDay(deal.doneAt)}`].filter(Boolean).join(" · ")}
        </Text>
        <Line />
        <Group icon="file-text" name={deal.vatMode === "none" ? "견적 금액" : "견적 금액 (부가세 포함)"}>
          <Pressable
            className="min-h-[44px] flex-row items-center justify-between gap-2 active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel={`견적서 ${deal.no} 보기`}
            onPress={() => router.push(`/estimate/${deal.id}/preview`)}
          >
            <View className="shrink flex-row items-center gap-1 rounded-md bg-neutral-100 px-2 py-1.5">
              <Text className="shrink text-xs text-neutral-700">{deal.no}</Text>
              <Icon name="chevron-right" size={14} />
            </View>
            <Text className="text-sm font-medium text-neutral-700">{formatWon(quoteTotal(deal))}</Text>
          </Pressable>
        </Group>
        {KINDS.map(({ key, icon, name }) =>
          deal[key].length ? (
            <Group key={key} icon={icon} name={name}>
              {deal[key].map((a, i) => (
                <Pressable
                  key={i}
                  className="min-h-[44px] flex-row items-center justify-between gap-2 active:opacity-50"
                  accessibilityRole="button"
                  accessibilityLabel={`${name} ${a.name} ${formatWon(a.amount)} 수정`}
                  onPress={() => setAdjusting({ kind: key, index: i })}
                >
                  <View className="shrink gap-0.5">
                    <Text className="text-sm text-neutral-700">{a.name}</Text>
                    {a.note ? <Text className="text-xs text-neutral-600">{a.note}</Text> : null}
                  </View>
                  <Text className="text-sm font-medium text-neutral-700">
                    {key === "added" ? "+" : "−"} {formatWon(a.amount)}
                  </Text>
                </Pressable>
              ))}
            </Group>
          ) : null,
        )}
        {deal.payments.length ? (
          <Group icon="credit-card" name="이미 받은 돈">
            {deal.payments.map((p, i) => (
              <View key={i} className="flex-row items-center justify-between gap-2 py-1">
                <Text className="shrink text-sm text-neutral-700">
                  {p.deposit ? "계약금" : "입금"} ({p.method}) <Text className="text-xs text-neutral-500">{monthDay(p.date)}</Text>
                </Text>
                <Text className="text-sm font-medium text-neutral-700">− {formatWon(p.amount)}</Text>
              </View>
            ))}
          </Group>
        ) : null}
        <Pair>
          <Button kind="plain" label="금액 조정" onPress={() => setAdjusting({ kind: "added", index: null })} />
          <Button kind="plain" icon="plus" label="입금 기록" disabled={left <= 0} onPress={() => setPaying(deal)} />
        </Pair>
      </Card>
      <PickField white label="입금 예정일" value={deal.dueDate ? longDate(deal.dueDate) : ""} placeholder="입금 예정일을 선택해 주세요" onPress={() => setDating(deal)} />
      <Field white multiline label="안내 사항" placeholder="고객에게 전달할 내용을 입력해 주세요" value={deal.billNote} onChangeText={(billNote) => update(deal.id, () => ({ billNote }))} />

      <Sheet
        gray
        open={adjusting !== null}
        onClose={() => setAdjusting(null)}
        title={adjusting && adjusting.index !== null ? `${KINDS.find((k) => k.key === adjusting.kind)!.name} 수정` : "금액 조정"}
      >
        {adjusting ? <AdjustBody deal={deal} {...adjusting} onClose={() => setAdjusting(null)} /> : null}
      </Sheet>
      <BusinessAsk open={ask.open} onClose={ask.hide} business={business} />
      <BillSender deal={deal} open={send.open} onClose={send.hide} />
      <PaymentSheet deal={paying} onClose={() => setPaying(null)} onPaid={() => router.dismissTo(`/deal/${deal.id}?paid=1`)} />
      <DueSheet deal={dating} onClose={() => setDating(null)} />
    </Screen>
  );
}

function Group({ icon, name, children }: { icon: IconName; name: string; children: ReactNode }) {
  return (
    <View className="flex-row gap-3">
      <View className="h-10 w-10 items-center justify-center rounded-full bg-main-tint">
        <Icon name={icon} size={18} color={COLOR.main} />
      </View>
      <View className="flex-1">
        <Text className="text-xs text-neutral-600">{name}</Text>
        {children}
      </View>
    </View>
  );
}

function AdjustBody({ deal, kind: first, index, onClose }: { deal: Deal; kind: Kind; index: number | null; onClose: () => void }) {
  const { adjust } = useApp.getState();
  const [kind, setKind] = useState(first);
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
      {old ? null : (
        <View className="gap-1.5">
          <Label text="조정 유형" />
          <View className="flex-row gap-2">
            {KINDS.map(({ key, label, icon }) => (
              <Pressable
                key={key}
                className={`min-h-[50px] flex-1 flex-row items-center justify-center gap-1.5 rounded-lg border active:opacity-60 ${key === kind ? "border-main/40 bg-main-tint" : "border-white bg-white"}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: key === kind }}
                accessibilityLabel={label}
                onPress={() => setKind(key)}
              >
                <Icon name={icon} size={18} color={key === kind ? COLOR.main : COLOR.dark} />
                <Text className={`text-base font-medium ${key === kind ? "text-main-deep" : "text-neutral-800"}`}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      <Field
        white
        label="작업 내용"
        need="필수"
        placeholder={kind === "added" ? "예) 전원 배선 교체" : "예) 단골 할인"}
        value={name}
        error={tried && !name.trim() ? "작업 내용을 입력해 주세요" : undefined}
        onChangeText={setName}
      />
      <Field white label="설명" need="선택" placeholder="예) 현장 확인 후 추가" value={note} onChangeText={setNote} />
      <Field
        white
        label="조정 금액"
        hint="부가세까지 넣은 최종 금액을 적어 주세요"
        need="필수"
        suffix="원"
        placeholder="0"
        keyboardType="number-pad"
        value={amount === null ? "" : formatNumber(amount)}
        error={tooMuch ? `${formatWon(room)}까지 뺄 수 있어요` : tried && !amount ? "금액을 입력해 주세요" : undefined}
        onChangeText={(v) => setAmount(readWon(v))}
      />
      {index === null ? (
        <Button label="완료" onPress={save} />
      ) : (
        <Pair wide>
          <Button
            label="삭제"
            kind="white"
            onPress={() => {
              adjust(deal.id, kind, deal[kind].filter((_, i) => i !== index));
              onClose();
            }}
          />
          <Button label="완료" onPress={save} />
        </Pair>
      )}
    </>
  );
}
