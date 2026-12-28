import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { Calendar } from "../../components/calendar";
import { Sheet } from "../../components/overlay";
import { Button, Card, Chips, Field, Label, Pair, PickField } from "../../components/ui";
import { useToday } from "../../components/useToday";
import { longDate, monthDay, shortDate } from "../../lib/deal/date";
import { depositTotal, formatNumber, formatWon, fullName, paidTotal, quoteTotal, remaining, type Deal, type PayMethod } from "../../lib/deal/deal";
import { dueLabel, todayInSeoul } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";
import { depositSplit, readWon } from "../estimate/form";
import { call, text } from "../send/share";

export const openDeal = (deal: Deal) =>
  deal.stage === "draft" ? router.push(`/estimate/edit?id=${deal.id}`) : router.push(`/deal/${deal.id}`);

export function useDue() {
  const today = useToday();
  return (deal: Pick<Deal, "dueDate">) => ({
    label: deal.dueDate ? dueLabel(deal.dueDate, today) : "예정일 미정",
    badge: deal.dueDate ? dueLabel(deal.dueDate, today).replace("지남", "지연") : "미정",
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

export const Won = ({ amount, className = "text-xl" }: { amount: number; className?: string }) => (
  <Text className={`font-semibold text-neutral-800 ${className}`}>
    {formatNumber(amount)}
    <Text className="font-normal">원</Text>
  </Text>
);

/** 금액 아래 작은 글. 받은 돈이 있으면 얼마를 받았는지, 없으면 어떻게 받기로 했는지 */
export function payNote(deal: Deal): string {
  const paid = paidTotal(deal);
  if (paid) return `${depositTotal(deal) === paid ? "계약금" : "일부"} ${formatWon(paid)} 받음`;
  const split = depositSplit(deal.deposit, quoteTotal(deal));
  return !split ? "즉시결제" : split.after ? "계약금/잔금" : "전액 선불";
}

/** 거래 카드의 머리: 왼쪽에 이름과 작업, 오른쪽에 금액 */
export function DealHead({ deal, amount, label, note }: { deal: Deal; amount: number; label?: string; note?: string }) {
  const who = fullName(deal);
  return (
    <View className="flex-row items-end justify-between gap-3">
      <View className="flex-1 gap-0.5 self-center">
        {who ? <Text className="text-base font-semibold text-neutral-800">{who}</Text> : null}
        <Text className="text-base text-neutral-700">{deal.title}</Text>
      </View>
      <View className="items-end gap-0.5">
        {label ? <Text className="text-xs text-neutral-600">{label}</Text> : null}
        <Won amount={amount} />
        {note ? <Text className="text-xs text-neutral-600">{note}</Text> : null}
      </View>
    </View>
  );
}

/** 견적 금액, 추가·차감, 받은 돈을 한 줄씩. onFix가 있으면 받은 돈을 눌러 고친다. */
export function Amounts({ deal, onFix }: { deal: Deal; onFix?: (index: number) => void }) {
  const quotedAt = deal.acceptedAt ?? deal.sentAt;
  const row = (key: string, label: string, date: string, value: string, arrow = false) => (
    <View key={key} className="flex-row items-center justify-between gap-3">
      <View className="shrink flex-row flex-wrap items-center gap-x-1.5">
        <Text className="text-sm text-neutral-700">{label}</Text>
        {date ? <Text className="text-xs text-neutral-500">{date}</Text> : null}
        {arrow ? <Icon name="chevron-right" size={14} /> : null}
      </View>
      <Text className="text-sm font-medium text-neutral-700">{value}</Text>
    </View>
  );
  return (
    <>
      {row("quote", "견적 금액", quotedAt ? monthDay(todayInSeoul(new Date(quotedAt))) : "", formatWon(quoteTotal(deal)))}
      {deal.added.map((a, i) => row(`a${i}`, `추가 · ${a.name}`, "", `+ ${formatWon(a.amount)}`))}
      {deal.deducted.map((a, i) => row(`d${i}`, `차감 · ${a.name}`, "", `− ${formatWon(a.amount)}`))}
      {deal.payments.map((p, i) => {
        const label = p.deposit ? "계약금 수령" : `입금 · ${p.method}`;
        const line = row(`p${i}`, label, monthDay(p.date), `− ${formatWon(p.amount)}`, !!onFix);
        return onFix ? (
          <Pressable
            key={`p${i}`}
            className="-my-3 min-h-[44px] justify-center active:opacity-50"
            accessibilityRole="button"
            accessibilityLabel={`${label} ${monthDay(p.date)} ${formatWon(p.amount)} 수정`}
            onPress={() => onFix(i)}
          >
            {line}
          </Pressable>
        ) : (
          line
        );
      })}
    </>
  );
}

const METHODS = (["카드", "현금", "계좌이체", "기타"] as PayMethod[]).map((key) => ({ key, label: key }));

type PaymentProps = { onClose: () => void; /** 전부 받아 거래가 끝났을 때. 없으면 21-d로 간다 */ onPaid?: () => void };

type EditProps = { /** 고칠 기록의 순서. 없으면 새로 기록한다 */ index?: number; /** 고칠 때 삭제를 누르면 */ onDelete?: () => void };

/** 21-a 입금 기록, 15-g 입금 기록 수정. deal이 null이면 닫혀 있다. */
export function PaymentSheet({ deal, ...props }: PaymentProps & EditProps & { deal: Deal | null }) {
  return (
    <Sheet gray open={deal !== null} onClose={props.onClose} title={props.index === undefined ? "입금 기록" : "입금 기록 수정"}>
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
  // 계약금을 아직 받지 않았으면 카드와 [전액]은 계약금을 가리킨다.
  const deposit = beforeWork && !old && !paidTotal(deal) ? depositSplit(deal.deposit, quoteTotal(deal))?.before : undefined;
  const target = Math.max(Math.min(deposit ?? left, left), 0);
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
      <Card>
        <DealHead deal={deal} amount={target} note={old ? "받을 금액" : deposit === undefined ? "남은 금액" : "계약금"} />
      </Card>
      <View className="gap-1.5">
        <Label text="입금 금액" need="필수" />
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Field
              white
              suffix="원"
              accessibilityLabel="입금 금액"
              keyboardType="number-pad"
              placeholder={beforeWork ? "계약금 등 입금 금액" : "0"}
              value={amount}
              onChangeText={(value) => {
                const n = readWon(value);
                if (n === null) setAmount("");
                else if (n <= left) setAmount(formatNumber(n));
              }}
            />
          </View>
          <Pressable
            className="min-h-[50px] w-24 items-center justify-center rounded-lg bg-neutral-200 active:bg-neutral-300"
            accessibilityRole="button"
            accessibilityLabel={`전액 ${formatWon(target)} 넣기`}
            onPress={() => setAmount(formatNumber(target))}
          >
            <Text className="text-base font-medium text-neutral-700">전액</Text>
          </Pressable>
        </View>
        <Text className="text-xs text-neutral-600">{formatWon(left)}까지 쓸 수 있어요</Text>
      </View>
      <View className="gap-1.5">
        <Label text="입금 방법" />
        <Chips items={METHODS} value={method} onChange={setMethod} />
      </View>
      <View className="gap-1">
        <PickField white label="입금일" value={`${longDate(date)}${date === today ? " · 오늘" : ""}`} placeholder="날짜를 선택해 주세요" onPress={() => setPicking(!picking)} />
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
      </View>
      {old ? (
        <Pair wide>
          <Button label="삭제" kind="white" onPress={() => onDelete?.()} />
          <Button label="완료" disabled={!readWon(amount)} onPress={save} />
        </Pair>
      ) : (
        <Button label="완료" disabled={!readWon(amount)} onPress={save} />
      )}
    </>
  );
}

/** 16-b 입금 예정일 */
export function DueSheet({ deal, ...props }: { deal: Deal | null } & DueProps) {
  return (
    <Sheet gray open={deal !== null} onClose={props.onClose} title="입금 예정일 입력">
      {deal ? <DueBody deal={deal} {...props} /> : null}
    </Sheet>
  );
}

type DueProps = { onClose: () => void; /** 날짜를 저장한 뒤 옮길 곳이 있으면 */ onSaved?: () => void };

function DueBody({ deal, onClose, onSaved }: { deal: Deal } & DueProps) {
  const { update, say } = useApp.getState();
  const today = useToday();
  const [date, setDate] = useState(deal.dueDate);
  const [picking, setPicking] = useState(true);
  const save = (dueDate: string | null) => {
    update(deal.id, () => ({ dueDate }));
    say(dueDate ? `입금 예정일을 저장했어요 · ${shortDate(dueDate)}` : "입금 예정일을 지웠어요");
    onClose();
    if (dueDate) onSaved?.();
  };
  return (
    <>
      <Card>
        <DealHead deal={deal} amount={Math.max(remaining(deal), 0)} note={payNote(deal)} />
      </Card>
      <View className="gap-1">
        <PickField white label="입금 예정일" value={date ? longDate(date) : ""} placeholder="날짜를 선택해 주세요" onPress={() => setPicking(!picking)} />
        {picking ? <Calendar min={today} value={date} onChange={setDate} /> : null}
      </View>
      <Button label="완료" disabled={!date} onPress={() => save(date)} />
      {deal.dueDate ? <Button label="예정일 지우기" kind="white" onPress={() => save(null)} /> : null}
    </>
  );
}
