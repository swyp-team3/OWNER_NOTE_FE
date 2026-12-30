import { router, useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon, COLOR, type IconName } from "../../../components/icon";
import { fontOf, Text } from "../../../components/text";
import { Sheet, useOpen } from "../../../components/overlay";
import { Button, Field, NotFound, Pair, PickField, Screen } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { DealHead, DueSheet, PaymentSheet, Rule, Tile, Twin } from "../../../features/deal/parts";
import { missingBusiness, readWon } from "../../../features/estimate/form";
import { BillSender } from "../../../features/send/BillSender";
import { longDate, monthDay, stampDay } from "../../../lib/deal/date";
import { formatNumber, formatWon, quoteTotal, remaining, type Deal } from "../../../lib/deal/deal";
import { calculateQuote, splitVat } from "../../../lib/quote/calculateQuote";
import { useApp, useBusinessOf, useDeal } from "../../../store/useApp";

type Kind = "added" | "deducted";
const KINDS: { key: Kind; icon: IconName; name: string }[] = [
  { key: "added", icon: "plus", name: "추가 금액" },
  { key: "deducted", icon: "minus", name: "차감 금액" },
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
          <Text className="text-center text-xs text-neutral-500">{left > 0 ? "기존 견적서 링크로 보내져요" : deal.deducted.length ? "남은 금액이 없어 거래를 완료했어요" : "추가 금액을 넣으면 청구서를 보낼 수 있어요"}</Text>
          <Twin>
            <Button label="미리보기" kind="white" onPress={() => router.push(`/deal/${deal.id}/bill-preview`)} />
            <Button label="청구서 보내기" disabled={left <= 0} onPress={missingBusiness(business).length ? ask.show : send.show} />
          </Twin>
        </>
      }
    >
      <View className="gap-6">
        <View className="gap-5 rounded-xl bg-white p-4">
          <View className="gap-1">
            <DealHead deal={deal} label={left < 0 ? "더 받은 금액" : "청구 금액"} amount={Math.abs(left)} />
            <Text className="text-xs text-neutral-500">
              {[deal.acceptedAt && `견적 확정 ${stampDay(deal.acceptedAt)}`, deal.doneAt && `작업 완료 ${stampDay(deal.doneAt)}`].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <Rule />
          <View className="gap-4">
            <Group icon="file-text" name={deal.vatMode === "none" ? "견적 금액" : "견적 금액 (부가세 포함)"}>
              <Pressable
                className="flex-row items-center justify-between gap-2 active:opacity-60"
                hitSlop={9}
                accessibilityRole="button"
                accessibilityLabel={`견적서 ${deal.no} 보기`}
                onPress={() => router.push(`/estimate/${deal.id}/preview`)}
              >
                <View className="shrink flex-row items-center gap-0.5 rounded-md bg-neutral-100 px-2 py-1">
                  <Text className="shrink text-xs text-neutral-600">{deal.no}</Text>
                  <Icon name="chevron-right" size={16} />
                </View>
                <Text className="text-sm font-semibold text-neutral-600">{formatWon(quoteTotal(deal))}</Text>
              </Pressable>
            </Group>
            {KINDS.map(({ key, icon, name }) =>
              deal[key].length ? (
                <Group key={key} icon={icon} name={name}>
                  {deal[key].map((a, i) => (
                    <Pressable
                      key={i}
                      className="flex-row items-center justify-between gap-2 active:opacity-50"
                      // 줄이 붙어 있어 첫 줄 위와 끝 줄 아래로만 넓힌다. 사이까지 넓히면 옆줄이 눌린다.
                      hitSlop={{ top: i ? 0 : 12, bottom: i === deal[key].length - 1 ? 12 : 0 }}
                      accessibilityRole="button"
                      accessibilityLabel={`${name} ${a.name} ${formatWon(a.amount)} 수정`}
                      onPress={() => setAdjusting({ kind: key, index: i })}
                    >
                      <View className="shrink">
                        <Text className="text-sm font-medium text-neutral-600">{a.name}</Text>
                        {a.note ? <Text className="text-xs text-neutral-500">{a.note}</Text> : null}
                      </View>
                      <Text className="text-sm font-semibold text-neutral-600">
                        {key === "added" ? "+" : "-"} {formatWon(a.amount)}
                      </Text>
                    </Pressable>
                  ))}
                </Group>
              ) : null,
            )}
            {deal.payments.length ? (
              <Group icon="credit-card" name="이미 받은 돈">
                {deal.payments.map((p, i) => (
                  <View key={i} className="flex-row items-center justify-between gap-2">
                    <View className="shrink flex-row flex-wrap items-center gap-x-1.5">
                      <Text className="text-sm font-medium text-neutral-600">
                        {p.deposit ? "계약금" : "입금"} ({p.method})
                      </Text>
                      <Text className="text-2xs font-medium text-neutral-400">{monthDay(p.date)}</Text>
                    </View>
                    <Text className="text-sm font-semibold text-neutral-600">- {formatWon(p.amount)}</Text>
                  </View>
                ))}
              </Group>
            ) : null}
          </View>
          <Pair>
            <Tile label="금액 조정" onPress={() => setAdjusting({ kind: "added", index: null })} />
            <Tile icon="plus" label="입금 기록" disabled={left <= 0} onPress={() => setPaying(deal)} />
          </Pair>
        </View>
        <PickField white label="입금 예정일" value={deal.dueDate ? longDate(deal.dueDate) : ""} placeholder="입금 예정일을 선택해 주세요" onPress={() => setDating(deal)} />
        <Field
          white
          multiline
          style={[fontOf(), { minHeight: 126 }]}
          label="안내 사항"
          placeholder="고객에게 전달할 내용을 입력해 주세요"
          value={deal.billNote}
          onChangeText={(billNote) => update(deal.id, () => ({ billNote }))}
        />
      </View>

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
        <Icon name={icon} size={16} color={COLOR.main} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-xs font-medium text-neutral-500">{name}</Text>
        <View>{children}</View>
      </View>
    </View>
  );
}

function Split({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  const look = strong ? "font-semibold text-neutral-950" : "text-neutral-600";
  return (
    <View className="flex-row items-center justify-between gap-2">
      <Text className={`text-sm ${look}`}>{label}</Text>
      <Text className={`text-sm ${look}`}>{formatWon(value)}</Text>
    </View>
  );
}

function AdjustBody({ deal, kind: first, index, onClose }: { deal: Deal; kind: Kind; index: number | null; onClose: () => void }) {
  const { adjust } = useApp.getState();
  const [kind, setKind] = useState(first);
  const old = index === null ? null : deal[kind][index];
  const [name, setName] = useState(old?.name ?? "");
  const [note, setNote] = useState(old?.note ?? "");
  const taxed = deal.vatMode !== "none";
  const [vatIncluded, setVatIncluded] = useState(old ? old.vatIncluded !== false : deal.vatMode !== "separate");
  const [typed, setTyped] = useState<number | null>(old ? (old.vatIncluded === false ? splitVat(old.amount, deal.vatMode).supply : old.amount) : null);
  const { supply, vat, total: amount } = calculateQuote([{ quantity: 1, unitPrice: typed ?? 0 }], !taxed ? "none" : vatIncluded ? "included" : "separate");
  const [tried, setTried] = useState(false);
  const room = remaining(deal) + (old?.amount ?? 0); // 뺄 수 있는 가장 큰 금액
  const tooMuch = kind === "deducted" && amount > room;

  const save = () => {
    setTried(true);
    if (!name.trim() || !amount || tooMuch) return;
    const next = { name: name.trim(), note: note.trim(), amount, ...(taxed && { vatIncluded }) };
    adjust(deal.id, kind, index === null ? [...deal[kind], next] : deal[kind].map((a, i) => (i === index ? next : a)));
    onClose();
  };
  return (
    <>
      {old ? null : (
        <View className="gap-1.5">
          <Text className="text-sm font-medium text-neutral-700">조정 유형</Text>
          <Pair>
            <Tile icon="plus" label="금액 추가" tone={kind === "added" ? "tint" : "white"} checked={kind === "added"} onPress={() => setKind("added")} />
            <Tile icon="minus" label="금액 차감" tone={kind === "deducted" ? "tint" : "white"} checked={kind === "deducted"} onPress={() => setKind("deducted")} />
          </Pair>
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
        need="필수"
        suffix="원"
        placeholder="0"
        keyboardType="number-pad"
        value={typed === null ? "" : formatNumber(typed)}
        error={tooMuch ? `${formatWon(room)}까지 뺄 수 있어요` : tried && !amount ? "금액을 입력해 주세요" : undefined}
        onChangeText={(v) => setTyped(readWon(v))}
      />
      {taxed ? (
        <View className="gap-2">
          <Pressable
            className="min-h-[44px] flex-row items-center gap-2 active:opacity-60"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: vatIncluded }}
            onPress={() => setVatIncluded(!vatIncluded)}
          >
            <View className={`h-5 w-5 items-center justify-center rounded border ${vatIncluded ? "border-main bg-main" : "border-neutral-300 bg-white"}`}>
              {vatIncluded ? <Icon name="check" size={14} color="#fff" /> : null}
            </View>
            <Text className="text-sm font-medium text-neutral-700">부가세가 포함된 금액이에요</Text>
          </Pressable>
          {typed ? (
            <View className="gap-1 rounded-xl bg-white p-4">
              <Split label="공급가액" value={supply} />
              <Split label="부가세 (10%)" value={vat} />
              <Split label={kind === "added" ? "추가로 청구할 금액" : "빼는 금액"} value={amount} strong />
            </View>
          ) : null}
        </View>
      ) : null}
      <View className="pt-4">
        {index === null ? (
          <Button label="완료" onPress={save} />
        ) : (
          <Twin>
            <Button
              label="삭제"
              kind="white"
              onPress={() => {
                adjust(deal.id, kind, deal[kind].filter((_, i) => i !== index));
                onClose();
              }}
            />
            <Button label="완료" onPress={save} />
          </Twin>
        )}
      </View>
    </>
  );
}
