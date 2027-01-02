import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon, COLOR, type IconName } from "../../../components/icon";
import { fontOf, Text } from "../../../components/text";
import { Sheet, useOpen } from "../../../components/overlay";
import { Button, Field, NotFound, Pair, PickField, Screen } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { DealHead, DueSheet, PaymentSheet, Rule, Tile, Twin } from "../../../features/deal/parts";
import { missingBusiness, VAT_LABEL } from "../../../features/estimate/form";
import { LineFields } from "../../../features/estimate/ItemSheet";
import { longDate, monthDay } from "../../../lib/deal/date";
import { adjustmentLine, formatWon, quoteTotal, remaining, type Adjustment, type Deal } from "../../../lib/deal/deal";
import { calculateQuote, taxedVat, type VatMode } from "../../../lib/quote/calculateQuote";
import { useApp, useBusinessOf, useDeal, vatFor } from "../../../store/useApp";

type Kind = "added" | "deducted";
const KINDS: { key: Kind; icon: IconName; name: string }[] = [
  { key: "added", icon: "plus", name: "추가 금액" },
  { key: "deducted", icon: "minus", name: "빼는 금액" },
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
            {KINDS.map(({ key, icon, name }) =>
              deal[key].length ? (
                <Group key={key} icon={icon} name={name}>
                  {deal[key].map((a, i) => {
                    const line = adjustmentLine(deal, a);
                    return (
                      <Pressable
                        key={i}
                        className="min-h-[2.75rem] flex-row items-center justify-between gap-2 active:opacity-50"
                        accessibilityRole="button"
                        accessibilityLabel={`${name} ${a.name} ${formatWon(a.amount)} 수정`}
                        onPress={() => setAdjusting({ kind: key, index: i })}
                      >
                        <View className="shrink">
                          <View className="flex-row items-center gap-0.5">
                            <Text className="shrink text-sm text-neutral-700">{a.name}</Text>
                            <Icon name="chevron-right" size={16} color={COLOR.hint} />
                          </View>
                          <Text className="text-xs text-neutral-500">
                            {`${line.quantity}${line.unit} × ${formatWon(line.unitPrice)} · 부가세 ${VAT_LABEL[line.vatMode]}`}
                          </Text>
                        </View>
                        <Text className="text-sm font-semibold text-neutral-700">
                          {key === "added" ? "+" : "-"} {formatWon(a.amount)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </Group>
              ) : null,
            )}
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
            <Tile icon="plus" label="추가 금액" onPress={() => setAdjusting({ kind: "added", index: null })} />
            <Tile icon="minus" label="빼는 금액" disabled={left <= 0} onPress={() => setAdjusting({ kind: "deducted", index: null })} />
          </Pair>
          <Tile icon="plus" label="입금 기록" disabled={left <= 0} onPress={() => setPaying(deal)} />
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
        open={adjusting !== null}
        onClose={() => setAdjusting(null)}
        title={adjusting ? `${KINDS.find((k) => k.key === adjusting.kind)!.name}${adjusting.index === null ? "" : " 수정"}` : ""}
      >
        {adjusting ? <AdjustBody deal={deal} {...adjusting} onClose={() => setAdjusting(null)} /> : null}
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

const VAT_TEXT: Record<Kind, Record<VatMode, string>> = {
  added: { separate: "별도: 금액에 부가세 10%를 더해요", included: "포함: 금액 안에 부가세가 이미 들어 있어요", none: "미적용: 부가세를 계산하지 않아요" },
  deducted: { separate: "별도: 금액에 부가세 10%를 더해서 빼요", included: "포함: 금액 안에 부가세가 이미 들어 있어요", none: "미적용: 부가세를 계산하지 않아요" },
};

/** 셀 수 있는 한도를 넘는 금액이면 null */
function safely(count: () => number): number | null {
  try {
    return count();
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}

/** 16-a 추가 금액, 16-g 빼는 금액 */
function AdjustBody({ deal, kind, index, onClose }: { deal: Deal; kind: Kind; index: number | null; onClose: () => void }) {
  const { adjust } = useApp.getState();
  const usual = useApp(vatFor); // 새 항목에는 설정의 부가세 기본값이 먼저 들어간다
  const old = index === null ? null : deal[kind][index];
  const room = remaining(deal) + (old?.amount ?? 0); // 뺄 수 있는 가장 큰 금액
  const put = (next: Adjustment) => (index === null ? [...deal[kind], next] : deal[kind].map((a, i) => (i === index ? next : a)));
  const refuse = (amount: number | null) => {
    if (amount === 0) return "금액을 입력해 주세요";
    if (amount === null || safely(() => remaining({ ...deal, [kind]: put({ name: "", note: "", amount }) })) === null) return "금액이 너무 커요. 수량과 단가를 확인해 주세요";
    return kind === "deducted" && amount > room ? `${formatWon(Math.max(room, 0))}까지 뺄 수 있어요` : undefined;
  };
  const close = (items: Adjustment[]) => {
    adjust(deal.id, kind, items);
    onClose();
  };
  return (
    <LineFields
      old={old && { name: old.name, ...adjustmentLine(deal, old) }}
      usual={usual}
      hint={VAT_TEXT[kind]}
      sumLabel={kind === "added" ? "청구에 더할 금액" : "청구에서 뺄 금액"}
      sum={({ vatMode, ...line }) => safely(() => calculateQuote([line], vatMode).total)}
      refuse={refuse}
      onSave={({ name, ...line }) => close(put({ name, note: old?.note ?? "", amount: calculateQuote([line], line.vatMode).total, line }))}
      onRemove={old ? () => close(deal[kind].filter((_, i) => i !== index)) : undefined}
      onCancel={onClose}
    />
  );
}
