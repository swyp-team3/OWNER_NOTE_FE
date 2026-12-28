import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { COLOR, Icon, type IconName } from "../../../components/icon";
import { Text } from "../../../components/text";
import { DateSheet } from "../../../components/calendar";
import { Dialog, Sheet, useOpen } from "../../../components/overlay";
import { Badge, Button, Card, Line, NotFound, Pair, Row, Screen, TextLink } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { Amounts, DueSheet, PaymentSheet, Rule, Tile, useDue, Won } from "../../../features/deal/parts";
import { useFinishWork } from "../../../features/deal/useFinishWork";
import { depositSplit, followDue, missingBusiness, VAT_LABEL } from "../../../features/estimate/form";
import { call, text } from "../../../features/send/share";
import { SendSheet } from "../../../features/send/SendSheet";
import { longDate, shortDate, stampDay, workLabel } from "../../../lib/deal/date";
import { isPrepaid, currentStep, dealName, formatWon, fullName, lastPaidDate, paidLabel, paidTotal, quoteTotal, remaining, statusLabel, type Deal, type Payment } from "../../../lib/deal/deal";
import { lineAmount } from "../../../lib/quote/calculateQuote";
import { todayInSeoul } from "../../../lib/receivable/receivable";
import { useApp, useBusinessOf, useDeal } from "../../../store/useApp";

const now = () => new Date().toISOString();

type Step = { label: string; badge?: string; /** 여기부터는 지금 단계에만 보인다 */ note?: string; action?: ReactNode; more?: ReactNode };

// 거래 상세: 9-a 수락 기다리기, 9-e 다시 보낼지 묻기, 9-i 확정, 15·15-e 작업 중, 15-a 계약금 묻기, 15-b 계약금 받음, 15-f 일부만 받음, 15-g·15-h 입금 기록 수정·삭제, 15-c 입금 기다리기, 20-a 선불 완료, 21-d 전부 받음
export default function DealDetail() {
  const { id, tell, paid } = useLocalSearchParams<{ id: string; tell?: string; paid?: string }>();
  const deal = useDeal(id);
  const business = useBusinessOf(deal);
  const { update, updateWithUndo, say, patch, markSent, addPayment, removePayment } = useApp.getState();
  const work = useFinishWork(true);
  const due = useDue();
  const menu = useOpen();
  const confirm = useOpen();
  const tellAgain = useOpen();
  const ask = useOpen();
  const workDate = useOpen();
  const [sending, setSending] = useState<"quote" | "revised" | null>(null);
  const [paying, setPaying] = useState<Deal | null>(null);
  const [dating, setDating] = useState<Deal | null>(null);
  const [fixing, setFixing] = useState<number | null>(null); // 고칠 입금 기록
  const [dropping, setDropping] = useState<number | null>(null); // 지울 입금 기록
  const details = useOpen(); // 정산내역
  const [notYet, setNotYet] = useState(false); // 15-a에서 '아직이에요'를 눌렀는지
  // 보낸 견적을 고치고 돌아오면 다시 보낼지 묻는다(9-e).
  useEffect(() => {
    if (!tell || !deal) return;
    router.setParams({ tell: undefined });
    tellAgain.show();
  }, [tell, deal]);
  if (!deal) return <NotFound />;

  const { stage } = deal;
  const total = quoteTotal(deal);
  const left = remaining(deal);
  const received = paidTotal(deal);
  const waiting = stage === "sent";
  const working = stage === "working";
  const canEdit = waiting || ["confirmed", "working", "done"].includes(stage);
  const prepaid = isPrepaid(deal);
  const deposit = depositSplit(deal.deposit, total);
  const askDeposit = working && deposit !== null && received === 0 && !notYet;
  const collecting = ["working", "done", "billing"].includes(stage);
  const drop = dropping === null ? undefined : deal.payments[dropping];
  const payKind = (p: Payment) => `${shortDate(p.date)} ${p.deposit ? "계약금" : p.method}`;

  const edit = () => {
    patch({ form: null });
    router.push(`/estimate/edit?id=${deal.id}`);
  };
  const resend = () => (missingBusiness(business).length ? ask.show() : setSending("quote"));

  const at = currentStep(stage) + 1;
  const steps: Step[] = [
    { label: "견적서 작성" },
    { label: "견적서 발송" },
    {
      label: "견적 확정",
      note: deal.acceptedAt
        ? `${stampDay(deal.acceptedAt)} ${deal.acceptedBy === "owner" ? "직접 확정" : "고객이 수락"}`
        : deal.viewedAt
          ? `${stampDay(deal.viewedAt)} 고객이 견적서를 열어 봤어요`
          : "고객이 아직 견적서를 열지 않았어요",
      action:
        stage === "confirmed" ? (
          <Button small kind="dark" label="작업 확정" onPress={() => updateWithUndo(deal.id, () => ({ stage: "working" }), "작업 중으로 옮겼어요")} />
        ) : (
          <Button small kind="dark" label="견적 확정" onPress={confirm.show} />
        ),
      more: (
        <>
          <Text className="text-sm text-neutral-500">
            {stage === "confirmed" ? "일정을 확인하고 작업을 확정하세요." : "고객이 링크에서 수락하면 자동으로 완료돼요. 전화·문자로 확정했다면 직접 확정할 수 있어요."}
          </Text>
          {waiting ? <Button small kind="white" label="견적서 다시 보내기" onPress={resend} /> : null}
        </>
      ),
    },
    {
      label: "작업 · 납품",
      note: workLabel(deal.workDate, deal.workTime, true) || "작업 일정 미정",
      action: <Button small kind="dark" label="작업 완료" onPress={() => work.finish(deal)} />,
      more: deal.workDate ? undefined : <Button small kind="white" label="일정 입력" onPress={workDate.show} />,
    },
    {
      label: "청구",
      badge: deal.billedAt ? undefined : prepaid ? "생략" : deal.skippedAt || stage === "paid" ? "건너뜀" : undefined,
      note: "아직 보내지 않았어요",
      action: <Button small kind="dark" label="청구서 보내기" onPress={() => router.push(`/deal/${deal.id}/bill`)} />,
    },
    {
      label: "입금 확인",
      note: deal.dueDate ? `입금 예정일 ${shortDate(deal.dueDate)}` : "입금 예정일 미정",
      action: <Button small kind="dark" label="입금 기록" onPress={() => setPaying(deal)} />,
      more: deal.dueDate ? (
        <Button small kind="white" label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
      ) : (
        <Button small kind="white" label="입금 예정일 입력" onPress={() => setDating(deal)} />
      ),
    },
  ];

  const who = fullName(deal);
  const lastPaid = lastPaidDate(deal);
  const paidLabelText = received && collecting ? paidLabel(deal) : null;

  return (
    <Screen
      title="거래 상세"
      page="deal"
      smallTitle
      left="back"
      right={canEdit ? { label: "•••", onPress: menu.show, accessibilityLabel: "거래 메뉴" } : undefined}
      footer={paid && stage === "paid" ? <Button label="확인" onPress={() => router.dismissTo("/settle")} /> : undefined}
    >
      <View className="gap-4 pt-2">
        <View className="gap-4 rounded-xl bg-white p-4 pb-[17px]">
          <View className="gap-2">
            <View className="flex-row items-center justify-between gap-2">
              <View className="shrink flex-row flex-wrap gap-1.5">
                <Badge tone="tint" text={statusLabel(deal)} />
                {paidLabelText ? <Badge text={paidLabelText} /> : null}
              </View>
              <Text className="text-xs text-neutral-500">{deal.no}</Text>
            </View>
            <View className="flex-row flex-wrap gap-x-2">
              {who ? <Text className="shrink text-base font-bold text-neutral-600">{who}</Text> : null}
              <Text className="shrink text-base text-neutral-600">{deal.title}</Text>
            </View>
          </View>
          <Rule />
          <Info
            icon="calendar"
            label={deal.doneAt ? "작업일" : "작업 예정일"}
            accessibilityLabel={`작업 예정일 ${workLabel(deal.workDate, deal.workTime, true) || "미정"} 변경`}
            onPress={working ? workDate.show : undefined}
          >
            {workLabel(deal.workDate, deal.workTime, true) || "미정"}
          </Info>
          <Info
            icon="credit-card"
            label={stage === "paid" ? (prepaid ? "받은 금액 · 선불" : received ? "받은 금액" : "받을 돈이 없어요") : left < 0 ? "더 받은 금액" : "남은 금액"}
            accessibilityLabel={`${left < 0 ? "더 받은 금액" : stage === "paid" ? "받은 금액" : "남은 금액"} ${formatWon(stage === "paid" ? received : Math.abs(left))}, 정산내역`}
            expanded={details.open}
            onPress={collecting || stage === "paid" ? (details.open ? details.hide : details.show) : undefined}
          >
            <Won size="base" amount={stage === "paid" ? received : Math.abs(left)} />
          </Info>
          {details.open && (collecting || stage === "paid") ? (
            <View className="gap-2 rounded-xl bg-neutral-100 p-2.5">
              <Text className="text-xs font-medium text-neutral-500">정산내역</Text>
              <Amounts deal={deal} onFix={collecting ? setFixing : undefined} />
            </View>
          ) : null}
          {stage === "paid" && left < 0 ? <Text className="text-sm text-neutral-600">견적보다 {formatWon(-left)} 더 받았어요</Text> : null}
          {stage !== "paid" ? (
            <Info icon="calendar" label="입금 예정일" accessibilityLabel={`입금 예정일 ${deal.dueDate ? longDate(deal.dueDate) : "미정"} 변경`} onPress={() => setDating(deal)}>
              {deal.dueDate ? `${longDate(deal.dueDate)} · ${due(deal).badge}` : "미정"}
            </Info>
          ) : prepaid && deal.doneAt ? (
            <Info icon="check" label="거래 완료">
              {stampDay(deal.doneAt)}
            </Info>
          ) : !prepaid && lastPaid ? (
            <Info icon="check" label="입금 완료">
              {shortDate(lastPaid)}
            </Info>
          ) : null}
          {deal.phone ? (
            <Info
              icon="phone"
              label="연락처"
              right={
                <View className="flex-row gap-2">
                  <Round icon="phone" label="전화" onPress={() => void call(deal.phone)} />
                  <Round icon="message-square" label="문자" onPress={() => void text(deal.phone)} />
                </View>
              }
            >
              {deal.phone}
            </Info>
          ) : null}
          {working || (collecting && left > 0) ? (
            <View className="flex-row gap-2">
              {working ? (
                <View className="flex-1">
                  <Tile label="일정 등록" onPress={workDate.show} />
                </View>
              ) : null}
              {left > 0 ? (
                <View className="flex-1">
                  <Tile icon="plus" label="입금 기록" onPress={() => setPaying(deal)} />
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {askDeposit ? (
          <View className="gap-4 rounded-xl bg-main-tint p-4">
            <View>
              <Text className="text-base font-semibold text-main-ink">계약금을 받으셨나요?</Text>
              <Text className="text-xs text-neutral-600">견적서상의 계약금과 달라도 입력할 수 있어요</Text>
            </View>
            <Row label="견적서상의 계약금" value={formatWon(deposit.before)} />
            <View className="flex-row gap-[8.5px]">
              <View className="flex-1">
                <Tile
                  low
                  tone="primary"
                  label="받았어요"
                  accessibilityLabel={`계약금 ${formatWon(deposit.before)} 받았어요`}
                  onPress={() => addPayment(deal.id, { amount: deposit.before, date: todayInSeoul(), method: "계좌이체", deposit: true })}
                />
              </View>
              <View className="flex-1">
                <Tile low tone="soft" label="아직이에요" onPress={() => setNotYet(true)} />
              </View>
            </View>
            <View className="-my-3">
              <TextLink center label="금액이 달라요" onPress={() => setPaying(deal)} />
            </View>
          </View>
        ) : null}

        <View className="gap-4 rounded-xl bg-white p-4">
          <Title>진행 단계</Title>
          <View className="-mx-3">
            {steps.map(({ label, note, badge, action, more }, i) => {
              const n = i + 1;
              const done = n < at;
              if (n === at)
                return (
                  <View key={`now-${label}`} className={`gap-3 rounded-xl bg-main-soft p-4 ${i ? "mt-3" : ""}`}>
                    <View className="flex-row items-center gap-4">
                      <View className="h-7 w-7 items-center justify-center self-start rounded-full bg-main-line">
                        <Text className="text-base font-semibold text-main-ink">{n}</Text>
                      </View>
                      <View className="flex-1" accessible accessibilityLabel={`${n}단계 ${label} 진행 중. ${note ?? ""}`}>
                        <Text className="text-base font-semibold text-main-ink">{label}</Text>
                        {note ? <Text className="text-sm text-neutral-600">{note}</Text> : null}
                      </View>
                      <View className="min-w-[99px]">{action}</View>
                    </View>
                    {more}
                  </View>
                );
              return (
                <View
                  key={label}
                  className={`flex-row items-center gap-4 px-4 ${i === 0 ? "" : i === at ? "mt-3" : "mt-4"}`}
                  accessible
                  accessibilityLabel={`${n}단계 ${label} ${done ? (badge ?? "완료") : "예정"}`}
                >
                  <View className={`h-5 w-5 items-center justify-center rounded-full ${done ? "bg-main-tint" : "bg-neutral-200"}`}>
                    {done ? <Icon name="check" size={12} color="#a7b5ff" /> : <Text className="text-xs font-semibold text-neutral-400">{n}</Text>}
                  </View>
                  <Text className={`text-base font-medium ${done ? "text-[#b1b6db]" : "text-neutral-400"}`}>{label}</Text>
                  {done && badge ? <Badge text={badge} /> : null}
                </View>
              );
            })}
          </View>
        </View>

        {waiting || stage === "confirmed" ? (
          <Pressable className="gap-4 rounded-xl bg-white p-4 active:opacity-60" accessibilityRole="button" onPress={() => router.push(`/estimate/${deal.id}/preview`)}>
            <View className="flex-row items-center justify-between gap-3">
              <Title>견적 내용</Title>
              <Text className="text-xs text-neutral-500">견적서 보기 ›</Text>
            </View>
            {deal.lines.map((line, i) => (
              <Row key={i} label={line.quantity !== 1 ? `${line.name} × ${line.quantity}${line.unit}` : line.name} value={formatWon(lineAmount(line))} />
            ))}
            <Line />
            <Row label={`합계 (부가세 ${VAT_LABEL[deal.vatMode]})`} value={formatWon(total)} />
          </Pressable>
        ) : (
          <TextLink center label="견적서 보기 ›" onPress={() => router.push(`/estimate/${deal.id}/preview`)} />
        )}

        {stage === "billing" ? <Button label={deal.billedAt ? "청구서 고치기 · 다시 보내기" : "청구서 보내기"} kind="white" onPress={() => router.push(`/deal/${deal.id}/bill`)} /> : null}
        {prepaid && !paid ? (
          <Pressable
            className="flex-row items-center gap-4 rounded-xl bg-white p-4 active:bg-neutral-200"
            accessibilityRole="button"
            onPress={() => router.push(`/deal/${deal.id}/bill`)}
          >
            <View className="flex-1">
              <Text className="text-xs font-medium text-neutral-500">현장에서 추가 금액이 생겼나요?</Text>
              <Text className="text-base font-semibold text-neutral-600">추가 금액 청구하기</Text>
            </View>
            <Icon name="chevron-right" size={16} />
          </Pressable>
        ) : null}
      </View>

      <Sheet open={menu.open} onClose={menu.hide} title="거래 메뉴">
        <MenuItem
          title="견적서 수정하기"
          text={waiting ? "고친 뒤 고객에게 다시 알려요" : "고쳐도 고객의 수락은 그대로 유지돼요"}
          onPress={() => {
            menu.hide();
            edit();
          }}
        />
      </Sheet>
      <Dialog
        open={confirm.open}
        onClose={confirm.hide}
        title="고객과 견적을 확정했나요?"
        text="전화나 문자로 확정했다면 직접 확정할 수 있어요. 확정하면 견적 확정 목록에 들어가요."
      >
        <View className="rounded-xl bg-neutral-100 p-3">
          <Row label={dealName(deal)} value={formatWon(total)} />
        </View>
        <Pair>
          <Button label="취소" kind="plain" onPress={confirm.hide} />
          <Button
            label="확정하기"
            onPress={() => {
              confirm.hide();
              updateWithUndo(deal.id, () => ({ stage: "confirmed", acceptedAt: now(), acceptedBy: "owner" }), "견적을 확정했어요");
              router.replace("/stage/confirmed");
            }}
          />
        </Pair>
      </Dialog>
      <Dialog open={tellAgain.open} onClose={tellAgain.hide} title="고친 견적서를 다시 보낼까요?" text={"보내지 않아도 고객이 받은 링크에서\n고친 내용을 볼 수 있어요."}>
        <Pair>
          <Button label="나중에" kind="plain" onPress={tellAgain.hide} />
          <Button
            label="다시 보내기"
            onPress={() => {
              tellAgain.hide();
              setSending("revised");
            }}
          />
        </Pair>
      </Dialog>
      <Dialog open={drop !== undefined} onClose={() => setDropping(null)} title="입금 기록을 삭제할까요?">
        {drop ? (
          <>
            <Text className="text-center text-base font-semibold text-neutral-900">
              {payKind(drop)} · {formatWon(drop.amount)}
            </Text>
            <View className="gap-1 rounded-xl bg-neutral-100 p-3">
              <Text className="text-sm font-semibold text-neutral-900">삭제하면</Text>
              <Text className="text-sm text-neutral-600">
                {working && deposit && deal.payments.length === 1 ? "계약금을 받았는지 다시 물어봐요" : `남은 금액이 ${formatWon(left + drop.amount)}으로 바뀌어요`}
              </Text>
            </View>
          </>
        ) : null}
        <Text className="text-center text-sm text-neutral-500">삭제한 기록은 되돌릴 수 없어요.</Text>
        <Pair>
          <Button
            label="취소"
            kind="plain"
            onPress={() => {
              setFixing(dropping);
              setDropping(null);
            }}
          />
          <Button
            label="삭제"
            onPress={() => {
              if (dropping !== null) removePayment(deal.id, dropping);
              setDropping(null);
              setNotYet(false);
              say("입금 기록을 삭제했어요");
            }}
          />
        </Pair>
      </Dialog>
      <BusinessAsk open={ask.open} onClose={ask.hide} business={business} />
      <SendSheet
        open={sending !== null}
        onClose={() => setSending(null)}
        kind={sending ?? "quote"}
        deal={deal}
        onSent={(via) => {
          markSent(deal.id, via);
          if (sending === "revised") say("고객에게 알렸어요");
          else router.push(`/estimate/${deal.id}/sent`);
        }}
      />
      <DateSheet
        open={workDate.open}
        onClose={workDate.hide}
        title="작업 일시"
        withTime
        date={deal.workDate}
        time={deal.workTime}
        onSave={(date, time) => {
          update(deal.id, (d) => ({ workDate: date, workTime: time, ...(d.dueDate && date && { dueDate: followDue(d.dueDate, d.workDate, date, todayInSeoul()) }) }));
          say(`작업 일정을 저장했어요 · ${workLabel(date, time)}`);
        }}
      />
      <PaymentSheet deal={paying} onClose={() => setPaying(null)} onPaid={() => router.setParams({ paid: "1" })} />
      <PaymentSheet
        deal={fixing === null ? null : deal}
        index={fixing ?? undefined}
        onClose={() => setFixing(null)}
        onPaid={() => router.setParams({ paid: "1" })}
        onDelete={() => {
          setDropping(fixing);
          setFixing(null);
        }}
      />
      <DueSheet
        deal={dating}
        onClose={() => setDating(null)}
        onSaved={() => {
          if (stage !== "billing") return;
          router.dismissTo("/");
          router.push("/stage/billing");
        }}
      />
      {work.sheet}
    </Screen>
  );
}

const Title = ({ children }: { children: string }) => (
  <Text className="text-lg font-semibold text-neutral-600" accessibilityRole="header">
    {children}
  </Text>
);

type InfoProps = {
  icon: IconName;
  label: string;
  children: ReactNode;
  /** 있으면 줄 전체를 누를 수 있고 오른쪽에 꺾쇠가 붙는다 */
  onPress?: () => void;
  /** 아래로 펼치는 줄일 때 */
  expanded?: boolean;
  right?: ReactNode;
  accessibilityLabel?: string;
};

function Info({ icon, label, children, onPress, expanded, right, accessibilityLabel }: InfoProps) {
  const body = (
    <>
      <View className="h-10 w-10 items-center justify-center rounded-full bg-main-tint">
        <Icon name={icon} size={16} color={COLOR.main} />
      </View>
      <View className="flex-1">
        <Text className="text-2xs font-medium text-[#98a2af]">{label}</Text>
        {typeof children === "string" ? <Text className="text-sm font-medium text-neutral-600">{children}</Text> : children}
      </View>
      {onPress ? (
        <View style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}>
          <Icon name="chevron-down" size={16} />
        </View>
      ) : (
        right
      )}
    </>
  );
  const row = "min-h-[40px] flex-row items-center gap-4";
  return onPress ? (
    <Pressable className={`${row} active:opacity-60`} hitSlop={{ top: 2, bottom: 2 }} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ expanded }} onPress={onPress}>
      {body}
    </Pressable>
  ) : (
    <View className={row}>{body}</View>
  );
}

const Round = ({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) => (
  <Pressable className="h-9 w-9 items-center justify-center rounded-full bg-neutral-100 active:bg-neutral-200" hitSlop={4} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
    <Icon name={icon} size={16} />
  </Pressable>
);

function MenuItem({ title, text, onPress }: { title: string; text: string; onPress: () => void }) {
  return (
    <Pressable className="min-h-[64px] justify-center gap-0.5 active:opacity-50" accessibilityRole="button" onPress={onPress}>
      <Text className="text-base font-semibold text-neutral-900">{title}</Text>
      <Text className="text-sm text-neutral-500">{text}</Text>
    </Pressable>
  );
}
