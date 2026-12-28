import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { COLOR, Icon, type IconName } from "../../components/icon";
import { Text } from "../../components/text";
import { Calendar } from "../../components/calendar";
import { Sheet } from "../../components/overlay";
import { Button, Card, Field, Label, Pair, PickField } from "../../components/ui";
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

const TILE = {
  gray: ["bg-neutral-100 active:bg-neutral-200", "text-neutral-600"],
  white: ["bg-white active:bg-neutral-100", "text-neutral-600"],
  tint: ["bg-main-tint active:bg-main-line", "text-main-deep"],
  primary: ["bg-main active:bg-main-pressed", "text-white"],
  soft: ["bg-main-soft active:bg-main-tint", "text-main"],
} as const;

type TileProps = {
  label: string;
  onPress: () => void;
  tone?: keyof typeof TILE;
  icon?: IconName;
  /** 높이 44, 작은 글자. 계약금을 묻는 칸 */
  low?: boolean;
  /** 둘 중 하나를 고르는 칸일 때 */
  checked?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
};

/** 거래 화면의 버튼. 공통 Button에 없는 색(회색 바탕에 짙은 회색 글자, 옅은 보라)을 쓴다. */
export function Tile({ label, onPress, tone = "gray", icon, low = false, checked, disabled = false, accessibilityLabel }: TileProps) {
  const [box, ink] = disabled ? ["bg-neutral-200", "text-neutral-400"] : TILE[tone];
  return (
    <Pressable
      className={`flex-row items-center justify-center gap-2 rounded-lg px-4 py-1 active:scale-[0.97] ${low ? "min-h-[44px]" : "min-h-[48px]"} ${box}`}
      accessibilityRole={checked === undefined ? "button" : "radio"}
      accessibilityState={{ disabled, checked }}
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
    >
      {icon ? <Icon name={icon} size={16} color={disabled ? COLOR.hint : COLOR.dark} /> : null}
      <Text className={`shrink text-center font-medium ${low ? "text-sm" : "text-base"} ${ink}`}>{label}</Text>
    </Pressable>
  );
}

/** 화면과 창 맨 아래의 버튼 두 개 */
export const Twin = ({ children }: { children: [ReactNode, ReactNode] }) => (
  <View className="flex-row gap-2.5">
    <View className="flex-1">{children[0]}</View>
    <View className="flex-1">{children[1]}</View>
  </View>
);

/** 자리를 차지하지 않는 가로줄 */
export const Rule = () => <View className="-mb-px h-px bg-neutral-200" />;

/** 간격 6으로 놓이는 고르는 칩. weak는 입금 안내의 말투(높이 30) */
export function Tags<T extends string>({ items, value, weak = false, onChange }: { items: readonly { key: T; label: string }[]; value: T; weak?: boolean; onChange: (key: T) => void }) {
  return (
    <View className="flex-row flex-wrap gap-1.5">
      {items.map(({ key, label }) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            className={`items-center justify-center rounded-full active:opacity-60 ${weak ? "h-[30px] px-2.5" : "h-9 px-3"} ${on ? "border border-main-line bg-main-tint" : weak ? "bg-neutral-100" : "bg-neutral-200"}`}
            hitSlop={{ top: weak ? 7 : 4, bottom: weak ? 7 : 4 }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
          >
            <Text className={`font-medium ${weak ? "text-xs" : "text-sm"} ${on ? "text-main-deep" : "text-neutral-500"}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const WON = {
  base: ["text-base font-bold", "text-base text-[#4e4e4e]"],
  xl: ["text-xl font-semibold", "text-lg text-neutral-600"],
  "3xl": ["text-3xl font-semibold", "text-2xl text-neutral-600"],
} as const;

export const Won = ({ amount, size = "xl" }: { amount: number; size?: keyof typeof WON }) => (
  <Text className={`text-neutral-600 ${WON[size][0]}`}>
    {formatNumber(amount)}
    <Text className={`font-medium ${WON[size][1]}`}>원</Text>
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
    <View className="flex-row items-center justify-between gap-2">
      <View className="flex-1">
        {who ? <Text className="text-base font-semibold text-neutral-600">{who}</Text> : null}
        <Text className="text-base text-neutral-600">{deal.title}</Text>
      </View>
      <View className="items-end">
        {label ? <Text className="text-xs font-medium text-neutral-500">{label}</Text> : null}
        <Won amount={amount} />
        {note ? <Text className="text-xs font-medium text-neutral-500">{note}</Text> : null}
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
        <Text className="text-xs font-medium text-neutral-500">{label}</Text>
        {date ? <Text className="text-2xs font-medium text-neutral-400">{date}</Text> : null}
        {arrow ? <Icon name="chevron-right" size={16} /> : null}
      </View>
      <Text className="text-xs font-semibold text-neutral-500">{value}</Text>
    </View>
  );
  return (
    <View className="gap-1">
      {row("quote", "견적 금액", quotedAt ? monthDay(todayInSeoul(new Date(quotedAt))) : "", formatWon(quoteTotal(deal)))}
      {deal.added.map((a, i) => row(`a${i}`, `추가 · ${a.name}`, "", `+ ${formatWon(a.amount)}`))}
      {deal.deducted.map((a, i) => row(`d${i}`, `차감 · ${a.name}`, "", `- ${formatWon(a.amount)}`))}
      {deal.payments.map((p, i) => {
        const label = p.deposit ? "계약금 수령" : `입금 · ${p.method}`;
        const line = row(`p${i}`, label, monthDay(p.date), `- ${formatWon(p.amount)}`, !!onFix);
        return onFix ? (
          <Pressable
            key={`p${i}`}
            className="min-h-[44px] justify-center active:opacity-50"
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
    </View>
  );
}

const METHODS = (["카드", "현금", "계좌이체", "기타"] as PayMethod[]).map((key) => ({ key, label: key }));

type PaymentProps = { onClose: () => void; /** 전부 받아 거래가 끝났을 때. 없으면 21-d로 간다 */ onPaid?: () => void };

type EditProps = { /** 고칠 기록의 순서. 없으면 새로 기록한다 */ index?: number; /** 고칠 때 삭제를 누르면 */ onDelete?: () => void };

/** 누르면 바로 아래에 달력이 이어지는 날짜 칸 */
function DatePick({ label, value, date, onChange, min, max, startOpen = false, close = false }: { label: string; value: string; date: string | null; onChange: (date: string) => void; min?: string; max?: string; startOpen?: boolean; /** 고르면 달력을 접는다 */ close?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <View>
      <PickField white label={label} value={value} placeholder="날짜를 선택해 주세요" onPress={() => setOpen(!open)} />
      {open ? (
        // 위로 6 겹쳐서 칸의 둥근 아래 모서리를 덮는다.
        <View className="-mt-1.5 rounded-b-xl bg-white px-4 pt-1.5">
          <View style={{ borderTopWidth: 0.5, borderTopColor: "rgba(0,0,0,0.12)" }}>
            <Calendar
              min={min}
              max={max}
              value={date}
              onChange={(d) => {
                onChange(d);
                if (close) setOpen(false);
              }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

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
  const { addPayment, editPayment, updateWithUndo } = useApp.getState();
  const old = index === undefined ? undefined : deal.payments[index];
  const left = remaining(deal) + (old?.amount ?? 0);
  const beforeWork = ["confirmed", "working"].includes(deal.stage);
  // 계약금을 아직 받지 않았으면 카드와 [전액]은 계약금을 가리킨다.
  const deposit = beforeWork && !old && !paidTotal(deal) ? depositSplit(deal.deposit, quoteTotal(deal))?.before : undefined;
  const target = Math.max(Math.min(deposit ?? left, left), 0);
  const [amount, setAmount] = useState(old ? formatNumber(old.amount) : beforeWork ? "" : formatNumber(Math.max(left, 0)));
  const [date, setDate] = useState(old?.date ?? today);
  const [method, setMethod] = useState<PayMethod>(old?.method ?? "계좌이체");

  const save = () => {
    const value = readWon(amount) ?? 0;
    const record = { amount: value, date, method, deposit: old ? old.deposit : beforeWork && deal.deposit.kind !== "none" && value < left && !deal.payments.some((p) => p.deposit) };
    if (deal.stage === "done" && value === left) {
      // 작업 뒤에 다 받았으니 청구를 건너뛴 거래다. 이 표시가 없는 '입금 완료'는 전액 선불로 읽힌다.
      updateWithUndo(
        deal.id,
        (d) => ({ payments: old ? d.payments.map((p, i) => (i === index ? record : p)) : [...d.payments, record], stage: "paid", skippedAt: new Date().toISOString() }),
        "전액 받아 거래를 완료했어요",
      );
    } else if (old) editPayment(deal.id, index!, record);
    else addPayment(deal.id, record);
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
        <View className="flex-row gap-1.5">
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
            className="h-12 w-[107px] items-center justify-center rounded-lg bg-neutral-200 active:scale-[0.97] active:bg-neutral-300"
            accessibilityRole="button"
            accessibilityLabel={`전액 ${formatWon(target)} 넣기`}
            onPress={() => setAmount(formatNumber(target))}
          >
            <Text className="text-base font-medium text-neutral-400">전액</Text>
          </Pressable>
        </View>
        <Text className="text-2xs text-neutral-500">{formatWon(left)}까지 쓸 수 있어요</Text>
      </View>
      <View className="gap-1.5">
        <Label text="입금 방법" />
        <Tags items={METHODS} value={method} onChange={setMethod} />
      </View>
      <DatePick close label="입금일" value={`${longDate(date)}${date === today ? " · 오늘" : ""}`} max={today} date={date} onChange={setDate} />
      <View className="pt-4">
        {old ? (
          <Twin>
            <Button label="삭제" kind="white" onPress={() => onDelete?.()} />
            <Button label="완료" disabled={!readWon(amount)} onPress={save} />
          </Twin>
        ) : (
          <Button label="완료" disabled={!readWon(amount)} onPress={save} />
        )}
      </View>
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
      <DatePick startOpen label="입금 예정일" value={date ? longDate(date) : ""} min={today} date={date} onChange={setDate} />
      <View className="gap-2.5 pt-4">
        <Button label="완료" disabled={!date} onPress={() => save(date)} />
        {deal.dueDate ? <Button label="예정일 지우기" kind="white" onPress={() => save(null)} /> : null}
      </View>
    </>
  );
}
