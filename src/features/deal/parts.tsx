import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Calendar, DateSheet } from "../../components/calendar";
import { Sheet } from "../../components/overlay";
import { Button, Chips, Field, Label, Pair, PickField } from "../../components/ui";
import { useToday } from "../../components/useToday";
import { longDate, shortDate } from "../../lib/deal/date";
import { currentStep, dealName, formatNumber, formatWon, remaining, STEP_LABELS, type Deal, type PayMethod } from "../../lib/deal/deal";
import { dueLabel } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";
import { readWon } from "../estimate/form";
import { call, text } from "../send/share";

export function ProgressBar({ deal }: { deal: Deal }) {
  const now = currentStep(deal.stage);
  return (
    <View className="flex-row gap-1" accessible accessibilityLabel={`진행 단계 ${STEP_LABELS[now] ?? "입금 완료"}`}>
      {STEP_LABELS.map((label, i) => (
        <View key={label} className="flex-1 gap-1">
          <View className={`h-1 rounded-full ${i < now ? "bg-neutral-900" : i === now ? "bg-neutral-500" : "bg-neutral-200"}`} />
          <Text className={`text-center text-xs ${i === now ? "font-bold text-neutral-900" : "text-neutral-500"}`}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export const openDeal = (deal: Deal) =>
  deal.stage === "draft" ? router.push(`/estimate/edit?id=${deal.id}`) : router.push(`/deal/${deal.id}`);

type StageCardProps = { deal: Deal; badge: ReactNode; amount?: boolean; action?: ReactNode; below?: ReactNode };

/** 홈과 단계별 목록의 거래 카드 */
export function StageCard({ deal, badge, amount, action, below }: StageCardProps) {
  return (
    <View className="gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <View className="flex-row items-center gap-3">
        <Pressable className="flex-1 gap-1.5 active:opacity-60" accessibilityRole="button" accessibilityHint="거래 상세로 이동" onPress={() => openDeal(deal)}>
          <Text className="text-base font-bold text-neutral-900">
            {dealName(deal)}
          </Text>
          <View className="flex-row flex-wrap items-center gap-2">
            {badge}
            {amount ? <Text className="text-sm text-neutral-700">{formatWon(remaining(deal))}</Text> : null}
          </View>
        </Pressable>
        {action}
      </View>
      <ProgressBar deal={deal} />
      {below}
    </View>
  );
}

export function useDue() {
  const today = useToday();
  return (deal: Pick<Deal, "dueDate">) => ({
    label: deal.dueDate ? dueLabel(deal.dueDate, today) : "예정일 미정",
    late: deal.dueDate !== null && deal.dueDate < today,
    today: deal.dueDate === today,
  });
}

export function ContactButtons({ phone }: { phone: string }) {
  return (
    <Pair>
      <Button label="전화" kind="plain" small disabled={!phone} onPress={() => void call(phone)} />
      <Button label="문자" kind="plain" small disabled={!phone} onPress={() => void text(phone)} />
    </Pair>
  );
}

const METHODS = (["계좌이체", "현금", "카드", "기타"] as PayMethod[]).map((key) => ({ key, label: key }));

type PaymentProps = { onClose: () => void; /** 전부 받아 거래가 끝났을 때. 없으면 21-d로 간다 */ onPaid?: () => void };

type EditProps = { /** 고칠 기록의 순서. 없으면 새로 기록한다 */ index?: number; /** 고칠 때 삭제를 누르면 */ onDelete?: () => void };

/** 21-a 받음 처리, 15-g 받은 돈 고치기. deal이 null이면 닫혀 있다. */
export function PaymentSheet({ deal, ...props }: PaymentProps & EditProps & { deal: Deal | null }) {
  return (
    <Sheet open={deal !== null} onClose={props.onClose} title={props.index === undefined ? "받은 돈을 기록할게요" : "받은 돈 고치기"}>
      {deal ? <PaymentBody deal={deal} {...props} /> : null}
    </Sheet>
  );
}

function PaymentBody({ deal, index, onClose, onPaid, onDelete }: PaymentProps & EditProps & { deal: Deal }) {
  const today = useToday();
  const { addPayment, editPayment } = useApp.getState();
  const old = index === undefined ? undefined : deal.payments[index];
  const left = remaining(deal) + (old?.amount ?? 0);
  const beforeWork = ["confirmed", "working"].includes(deal.stage);
  const [amount, setAmount] = useState(old ? formatNumber(old.amount) : beforeWork ? "" : formatNumber(Math.max(left, 0)));
  const [date, setDate] = useState(old?.date ?? today);
  const [method, setMethod] = useState<PayMethod>(old?.method ?? "계좌이체");
  const [picking, setPicking] = useState(false);

  const save = () => {
    const value = readWon(amount) ?? 0;
    if (old) editPayment(deal.id, index!, { ...old, amount: value, date, method });
    else addPayment(deal.id, { amount: value, date, method, deposit: beforeWork && value < left && !deal.payments.some((p) => p.deposit) });
    onClose();
    if (value === left && !beforeWork) (onPaid ?? (() => router.push(`/deal/${deal.id}?paid=1`)))();
  };

  return (
    <>
      <View className="gap-1">
        <Text className="text-[15px] text-neutral-600">
          {dealName(deal)}
        </Text>
        {old ? null : <Text className="text-xl text-neutral-900">남은 금액 {formatWon(left)}</Text>}
      </View>
      {old ? null : (
        <Pressable
          className="min-h-[44px] justify-center self-start rounded-full border border-neutral-300 px-4 active:bg-neutral-100"
          accessibilityRole="button"
          onPress={() => setAmount(formatNumber(left))}
        >
          <Text className="text-sm font-semibold text-neutral-800">전액 받음</Text>
        </Pressable>
      )}
      <Field
        label="받은 금액"
        suffix="원"
        keyboardType="number-pad"
        placeholder={beforeWork ? "계약금 등 받은 금액" : "0"}
        value={amount}
        hint={`${old ? "" : "남은 금액 "}${formatWon(left)}까지 쓸 수 있어요`}
        onChangeText={(value) => {
          const n = readWon(value);
          if (n === null) setAmount("");
          else if (n <= left) setAmount(formatNumber(n));
        }}
      />
      <PickField
        label="받은 날짜"
        value={`${longDate(date)}${date === today ? " · 오늘" : ""}`}
        placeholder="날짜 선택"
        onPress={() => setPicking(!picking)}
      />
      {picking ? (
        <Calendar
          max={today}
          value={date}
          onChange={(d) => {
            setDate(d);
            setPicking(false);
          }}
        />
      ) : null}
      <View className="gap-1.5">
        <Label text="받은 방법" />
        <Chips items={METHODS} value={method} onChange={setMethod} />
      </View>
      {old ? (
        <Pair>
          <Button label="삭제" kind="plain" onPress={() => onDelete?.()} />
          <Button label="저장" disabled={!readWon(amount)} onPress={save} />
        </Pair>
      ) : (
        <Button label="완료" disabled={!readWon(amount)} onPress={save} />
      )}
    </>
  );
}

/** 16-b 입금 예정일 */
export function DueSheet({ deal, onClose }: { deal: Deal | null; onClose: () => void }) {
  const update = useApp((s) => s.update);
  const say = useApp((s) => s.say);
  const today = useToday();
  return (
    <DateSheet
      min={today}
      open={deal !== null}
      onClose={onClose}
      title="입금 예정일"
      text="고객이 언제 입금하기로 했나요?"
      date={deal?.dueDate ?? null}
      clearLabel="예정일 지우기"
      onSave={(dueDate) => {
        if (!deal) return;
        update(deal.id, () => ({ dueDate }));
        say(dueDate ? `입금 예정일을 저장했어요 · ${shortDate(dueDate)}` : "입금 예정일을 지웠어요");
      }}
    />
  );
}
