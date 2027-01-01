import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon, COLOR, type IconName } from "../../../components/icon";
import { fontOf, Text } from "../../../components/text";
import { Sheet, useOpen } from "../../../components/overlay";
import { Button, Field, NotFound, Pair, PickField, Screen } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { DealHead, DueSheet, PaymentSheet, Rule, Tile, Twin } from "../../../features/deal/parts";
import { missingBusiness, readWon } from "../../../features/estimate/form";
import { longDate, monthDay } from "../../../lib/deal/date";
import { formatNumber, formatWon, quoteTotal, remaining, type Deal } from "../../../lib/deal/deal";
import { calculateQuote, splitVat, taxedVat } from "../../../lib/quote/calculateQuote";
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
  if (!deal) return <NotFound />;
  // 보낸 청구서는 고치지 못한다. 보낸 뒤 뒤로 가기로 돌아와도 보기 화면으로 넘긴다.
  if (deal.billedAt) return <Redirect href={`/deal/${deal.id}/bill-preview`} />;
  const left = remaining(deal);

  return (
    <Screen
      title="청구서"
      left="back"
      footer={
        <>
          {left > 0 ? null : <Text className="text-center text-xs text-neutral-500">{deal.deducted.length ? "남은 금액이 없어 거래를 완료했어요" : "추가 금액을 넣으면 청구서를 보낼 수 있어요"}</Text>}
          <Twin>
            <Button label="미리보기" kind="white" onPress={() => router.push(`/deal/${deal.id}/bill-preview`)} />
            <Button label="청구서 보내기" disabled={left <= 0} onPress={missingBusiness(business).length ? ask.show : () => router.push(`/deal/${deal.id}/bill-send`)} />
          </Twin>
        </>
      }
    >
      <View className="gap-6">
        <View className="gap-5 rounded-xl bg-white p-4">
          <View className="gap-1">
            <DealHead deal={deal} label={left < 0 ? "더 받은 금액" : "청구금액"} amount={Math.abs(left)} />
          </View>
          <Rule />
          <View className="gap-4">
            <Group icon="file-text" name={taxedVat(deal.lines, deal.vatMode) === "none" ? "견적 금액" : "견적 금액 (부가세 포함)"}>
              <Pressable
                className="flex-row items-center justify-between gap-2 active:opacity-60"
                hitSlop={9}
                accessibilityRole="button"
                accessibilityLabel={`견적서 ${deal.no} 보기`}
                onPress={() => router.push(`/estimate/${deal.id}/preview`)}
              >
                <View className="shrink flex-row items-center gap-0.5 rounded-md bg-neutral-100 px-2 py-1">
                  <Text className="shrink text-xs text-neutral-700">{deal.no}</Text>
                  <Icon name="chevron-right" size={16} />
                </View>
                <Text className="text-sm font-semibold text-neutral-700">{formatWon(quoteTotal(deal))}</Text>
              </Pressable>
            </Group>
            {deal.added.length || deal.deducted.length ? (
              <Group icon="plus" name="추가 · 차감 금액">
                {KINDS.flatMap(({ key, name }) =>
                  deal[key].map((a, i) => (
                    <Pressable
                      key={`${key}${i}`}
                      className="min-h-[1.5rem] flex-row items-center justify-between gap-2 active:opacity-50"
                      accessibilityRole="button"
                      accessibilityLabel={`${name} ${a.name} ${formatWon(a.amount)} 수정`}
                      onPress={() => setAdjusting({ kind: key, index: i })}
                    >
                      <View className="shrink flex-row items-center gap-0.5">
                        <Text className="shrink text-sm text-neutral-700">{a.name}</Text>
                        <Icon name="chevron-right" size={16} color={COLOR.hint} />
                      </View>
                      <Text className="text-sm font-semibold text-neutral-700">
                        {key === "added" ? "+" : "-"} {formatWon(a.amount)}
                      </Text>
                    </Pressable>
                  )),
                )}
              </Group>
            ) : null}
            {deal.payments.length ? (
              <Group icon="credit-card" name="입금완료 금액">
                {deal.payments.map((p, i) => (
                  <View key={i} className="min-h-[1.5rem] flex-row items-center justify-between gap-2">
                    <View className="shrink flex-row flex-wrap items-center gap-x-1.5">
                      <Text className="text-sm text-neutral-700">{p.deposit ? "계약금 수령" : "입금"}</Text>
                      <Text className="text-xs text-neutral-400">
                        {monthDay(p.date)} {p.method}
                      </Text>
                    </View>
                    <Text className="text-sm font-semibold text-neutral-700">- {formatWon(p.amount)}</Text>
                  </View>
                ))}
              </Group>
            ) : null}
          </View>
          <Pair>
            <Tile label="금액 추가하기" onPress={() => setAdjusting({ kind: "added", index: null })} />
            <Tile icon="plus" label="입금 기록" disabled={left <= 0} onPress={() => setPaying(deal)} />
          </Pair>
        </View>
        <PickField white label="입금 예정일" value={deal.dueDate ? longDate(deal.dueDate) : ""} placeholder="입금 예정일을 선택해주세요" onPress={() => setDating(deal)} />
        <Field
          white
          multiline
          style={[fontOf(), { minHeight: 46 }]}
          label="안내 사항"
          placeholder="고객에게 전달할 내용을 입력해주세요"
          value={deal.billNote}
          onChangeText={(billNote) => update(deal.id, () => ({ billNote }))}
        />
      </View>

      <Sheet
        form
        open={adjusting !== null}
        onClose={() => setAdjusting(null)}
        title={adjusting && adjusting.index !== null ? `${KINDS.find((k) => k.key === adjusting.kind)!.name} 수정` : `${adjusting?.kind === "deducted" ? "차감" : "추가"}할 금액을 입력해주세요`}
      >
        {adjusting ? <AdjustBody deal={deal} {...adjusting} onKind={(kind) => setAdjusting({ kind, index: null })} onClose={() => setAdjusting(null)} /> : null}
      </Sheet>
      <BusinessAsk open={ask.open} onClose={ask.hide} business={business} />
      <PaymentSheet deal={paying} onClose={() => setPaying(null)} onPaid={() => router.dismissTo(`/deal/${deal.id}?paid=1`)} />
      <DueSheet deal={dating} onClose={() => setDating(null)} />
    </Screen>
  );
}

function Group({ icon, name, children }: { icon: IconName; name: string; children: ReactNode }) {
  return (
    <View className="flex-row gap-3">
      <View className="h-10 w-10 items-center justify-center rounded-lg bg-main-tint">
        <Icon name={icon} size={20} color={COLOR.main} />
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-sm font-semibold text-neutral-700">{name}</Text>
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

function AdjustBody({ deal, kind, index, onKind, onClose }: { deal: Deal; kind: Kind; index: number | null; onKind: (kind: Kind) => void; onClose: () => void }) {
  const { adjust } = useApp.getState();
  const old = index === null ? null : deal[kind][index];
  const [name, setName] = useState(old?.name ?? "");
  const vatMode = taxedVat(deal.lines, deal.vatMode);
  const taxed = vatMode !== "none";
  const [vatIncluded, setVatIncluded] = useState(old ? old.vatIncluded !== false : vatMode !== "separate");
  const [typed, setTyped] = useState<number | null>(old ? (old.vatIncluded === false ? splitVat(old.amount, vatMode).supply : old.amount) : null);
  const { supply, vat, total: amount } = calculateQuote([{ quantity: 1, unitPrice: typed ?? 0 }], !taxed ? "none" : vatIncluded ? "included" : "separate");
  const [tried, setTried] = useState(false);
  const room = remaining(deal) + (old?.amount ?? 0); // 뺄 수 있는 가장 큰 금액
  const tooMuch = kind === "deducted" && amount > room;

  const save = () => {
    setTried(true);
    if (!name.trim() || !amount || tooMuch) return;
    const next = { name: name.trim(), note: old?.note ?? "", amount, ...(taxed && { vatIncluded }) };
    adjust(deal.id, kind, index === null ? [...deal[kind], next] : deal[kind].map((a, i) => (i === index ? next : a)));
    onClose();
  };
  return (
    <>
      {old ? null : (
        <View className="gap-1.5">
          <Text className="text-sm font-medium text-neutral-700">조정 유형</Text>
          <View className="flex-row gap-1.5 rounded-lg bg-neutral-100 p-1">
            {KINDS.map(({ key, icon, name }) => {
              const on = key === kind;
              return (
                <Pressable
                  key={key}
                  className={`h-12 flex-1 flex-row items-center justify-center gap-2 rounded-lg ${on ? "bg-white" : "active:opacity-60"}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => onKind(key)}
                >
                  <Text className={`text-base font-medium ${on ? "text-neutral-700" : "text-neutral-500"}`}>{name}</Text>
                  <Icon name={icon} size={16} color={on ? "#3e444e" : COLOR.gray} />
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      <Field
        label="작업 내용"
        need="필수"
        placeholder="작업 내용을 입력해주세요"
        value={name}
        error={tried && !name.trim() ? "작업 내용을 입력해 주세요" : undefined}
        onChangeText={setName}
      />
      <Field
        label={kind === "added" ? "추가 금액" : "차감 금액"}
        need="필수"
        suffix="원"
        placeholder="10,000"
        keyboardType="number-pad"
        value={typed === null ? "" : formatNumber(typed)}
        error={tooMuch ? `${formatWon(room)}까지 뺄 수 있어요` : tried && !amount ? "금액을 입력해 주세요" : undefined}
        onChangeText={(v) => setTyped(readWon(v))}
      />
      {taxed ? (
        <View className="gap-2">
          <Pressable
            className="min-h-[2.75rem] flex-row items-center gap-2 active:opacity-60"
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
            <View className="gap-1 rounded-xl bg-neutral-100 p-4">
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
              kind="plain"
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
