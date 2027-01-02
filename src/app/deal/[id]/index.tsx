import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Art } from "../../../components/art";
import { COLOR, Icon, SHADOW } from "../../../components/icon";
import { Dot, pastFade } from "../../../components/steps";
import { Text } from "../../../components/text";
import { DateSheet } from "../../../components/calendar";
import { Dialog, Sheet, useOpen } from "../../../components/overlay";
import { Badge, Button, Card, Line, NotFound, Pair, Row, Screen, TextLink } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { Amounts, DealHead, DueSheet, PaymentSheet, Rule, Tile, useDue } from "../../../features/deal/parts";
import { useFinishWork } from "../../../features/deal/useFinishWork";
import { depositSplit, missingBusiness } from "../../../features/estimate/form";
import { call, text } from "../../../features/send/share";
import { SendSheet } from "../../../features/send/SendSheet";
import { longDate, monthDay, shortDate } from "../../../lib/deal/date";
import { isPrepaid, currentStep, dealName, formatWon, needsAccept, paidLabel, paidTotal, quoteTotal, remaining, statusLabel, type Deal } from "../../../lib/deal/deal";
import { lineAmount, taxedVat } from "../../../lib/quote/calculateQuote";
import { todayInSeoul } from "../../../lib/receivable/receivable";
import { useApp, useBusinessOf, useDeal } from "../../../store/useApp";

const dayOf = (at: string) => longDate(todayInSeoul(new Date(at)));
const now = () => new Date().toISOString();

type Step = { label: string; badge?: string; /** 여기부터는 지금 단계에만 보인다 */ note?: string; /** 작은 글자 두 줄 */ small?: boolean; /** 글 대신 누르는 줄 */ link?: { label: string; onPress: () => void }; action?: ReactNode; more?: ReactNode };

// 거래 상세: 9-a 수락 기다리기, 9-e 다시 보낼지 묻기, 9-i 확정, 15·15-e 작업 중, 15-a 계약금 묻기, 15-b 계약금 받음, 15-f 일부만 받음, 15-g·15-h 입금 기록 수정·삭제, 15-c 입금 기다리기, 20-a 선불 완료, 21-d 전부 받음
export default function DealDetail() {
  const { id, tell, paid } = useLocalSearchParams<{ id: string; tell?: string; paid?: string }>();
  const deal = useDeal(id);
  const business = useBusinessOf(deal);
  const { update, updateWithUndo, say, patch, markSent, removePayment } = useApp.getState();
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
  const again = needsAccept(deal); // 고친 견적의 수락을 다시 기다리는 중
  const prepaid = isPrepaid(deal);
  const deposit = depositSplit(deal.deposit, total);
  const askDeposit = working && deposit !== null && received === 0 && !notYet;
  const collecting = ["working", "done", "billing"].includes(stage);
  const drop = dropping === null ? undefined : deal.payments[dropping];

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
      label: "견적서 확정",
      note: deal.acceptedAt ? `${dayOf(deal.acceptedAt)} ${deal.acceptedBy === "owner" ? "직접 확정" : "고객 수락"}` : "고객 수락 시 자동 확정돼요.\n직접 확정하기도 가능해요.",
      small: !deal.acceptedAt,
      action:
        stage === "confirmed" ? (
          <Button small kind="step" label="작업 확정" onPress={() => updateWithUndo(deal.id, () => ({ stage: "working" }), "작업 중으로 옮겼어요")} />
        ) : (
          <Button small kind="step" label="견적 확정" onPress={confirm.show} />
        ),
    },
    {
      label: "작업 · 납품",
      note: deal.workDate ? longDate(deal.workDate) : "작업일 미정",
      action: <Button small kind="step" label="작업 완료" onPress={() => work.finish(deal)} />,
      more: deal.workDate ? undefined : <Button small kind="white" label="일정 입력" onPress={workDate.show} />,
    },
    {
      label: "청구",
      badge: deal.billedAt ? undefined : prepaid ? "생략" : deal.skippedAt || stage === "paid" ? "건너뜀" : undefined,
      note: "아직 보내지 않았어요",
      action: <Button small kind="step" label="청구서 보내기" onPress={() => router.push(`/deal/${deal.id}/bill`)} />,
    },
    {
      label: "입금 확인",
      note: deal.dueDate ? `입금 예정일 ${shortDate(deal.dueDate)}` : undefined,
      link: deal.dueDate ? undefined : { label: "입금일 등록", onPress: () => setDating(deal) },
      action: <Button small kind="step" label="입금 완료" onPress={() => setPaying(deal)} />,
      more: deal.dueDate ? (
        <Button small kind="white" label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
      ) : undefined,
    },
  ];

  const settling = stage === "done" || stage === "billing";
  // 계약금을 기록한 뒤 작업 중에는 단추를 숨기고, 기록을 눌러 고친다(15-b, 15-f).
  const canPay = collecting && left > 0 && !(working && received > 0);
  const paidLabelText = received && collecting ? paidLabel(deal) : null;

  return (
    <Screen
      title="거래 상세"
      page="deal"
      left="back"
      right={canEdit || deal.phone ? { label: "•••", onPress: menu.show, accessibilityLabel: "거래 메뉴" } : undefined}
      tab="home"
    >
      <View className="gap-3">
        <View className="gap-4 rounded-xl bg-white p-4">
          <View className="flex-row flex-wrap gap-1">
            <Badge tone="main" text={statusLabel(deal)} />
            {paidLabelText ? <Badge text={paidLabelText} /> : null}
            {again ? <Badge text="다시 수락 대기" /> : null}
          </View>
          <DealHead deal={deal} label={left < 0 ? "더 받은 금액" : "남은 금액"} amount={Math.abs(left)} />
          <Rule />
          <View className="gap-2">
            <Head title="주요 일정">{settling && !deal.dueDate ? <Button small icon="calendar" label="입금일 등록" kind="plain" onPress={() => setDating(deal)} /> : null}</Head>
            <View className="gap-1">
              <Plan label={deal.doneAt ? "작업일" : "작업 예정일"} value={deal.workDate ? longDate(deal.workDate) : ""} onPress={!working ? undefined : deal.workDate ? edit : workDate.show} />
              {settling || (stage === "paid" && deal.dueDate) ? (
                <Plan label="입금 예정일" value={deal.dueDate ? `${longDate(deal.dueDate)}${stage === "paid" ? "" : ` · ${due(deal).badge}`}` : ""} onPress={stage === "paid" || !deal.dueDate ? undefined : () => setDating(deal)} />
              ) : null}
            </View>
          </View>
          <Rule />
          <View className="gap-2">
            <Head title="금액 내역">{canPay ? <Button small icon="plus" label="입금 기록" kind="plain" onPress={() => setPaying(deal)} /> : null}</Head>
            <Amounts deal={deal} onFix={collecting ? setFixing : undefined} />
          </View>
        </View>

        {waiting ? (
          <Notice title={`${deal.viewedAt ? `${monthDay(todayInSeoul(new Date(deal.viewedAt)))}에 열람한\n` : ""}고객 수락을 기다리고 있어요`} text="수락하면 견적 확정으로 바뀌어요.">
            <Tile low tone="soft" label="견적서 다시 보내기" onPress={resend} />
          </Notice>
        ) : null}
        {stage === "confirmed" && deal.acceptedAt ? (
          <Notice
            title="견적이 확정되었어요"
            text={`${deal.acceptedBy === "owner" ? "" : `${deal.customerName || "고객"}님이 `}${monthDay(todayInSeoul(new Date(deal.acceptedAt)))}에 ${deal.acceptedBy === "owner" ? "직접 확정했어요" : "견적을 수락했어요"}.\n일정을 확인하고 작업을 확정해주세요.`}
          />
        ) : null}
        {prepaid && !paid ? (
          <Notice title="현장에서 추가 금액이 생겼나요?" text="금액을 조정하여 청구할 수 있어요">
            <View className="flex-row gap-[0.53125rem]">
              <View className="flex-1">
                <Tile low tone="soft" label="정산을 완료해요" onPress={() => router.setParams({ paid: "1" })} />
              </View>
              <View className="flex-1">
                <Tile low tone="primary" label="청구서 보내기" onPress={() => router.push(`/deal/${deal.id}/bill`)} />
              </View>
            </View>
          </Notice>
        ) : null}
        {again ? (
          <View className="gap-3 rounded-xl bg-main-tint p-4">
            <View>
              <Text className="text-base font-semibold text-neutral-700">고친 견적서의 수락을 기다려요</Text>
              <Text className="text-xs text-neutral-600">{"작업은 그대로 이어 갈 수 있어요.\n전화·문자로 확인했다면 직접 확정하세요."}</Text>
            </View>
            <View className="flex-row gap-[0.53125rem]">
              <View className="flex-1">
                <Tile low tone="primary" label="다시 보내기" accessibilityLabel="고친 견적서 다시 보내기" onPress={() => (missingBusiness(business).length ? ask.show() : setSending("revised"))} />
              </View>
              <View className="flex-1">
                <Tile low tone="soft" label="직접 확정" onPress={confirm.show} />
              </View>
            </View>
          </View>
        ) : null}

        {askDeposit ? (
          <View className="gap-3 rounded-xl bg-main-tint p-4">
            <View>
              <Text className="text-base font-semibold text-neutral-700">계약금을 받으셨나요?</Text>
              <Text className="text-sm text-neutral-600">견적서상의 계약금과 달라도 입력할 수 있어요</Text>
            </View>
            <View className="flex-row gap-[0.53125rem]">
              <View className="flex-1">
                <Tile
                  low
                  tone="primary"
                  label="받았어요"
                  accessibilityLabel="계약금 받았어요"
                  onPress={() => setPaying(deal)}
                />
              </View>
              <View className="flex-1">
                <Tile low tone="soft" label="아직이에요" onPress={() => setNotYet(true)} />
              </View>
            </View>
          </View>
        ) : null}

        <View className="gap-4 rounded-xl bg-white p-4">
          <Text className={`text-base font-semibold ${at > steps.length ? "text-neutral-400" : "text-neutral-700"}`} accessibilityRole="header">
            진행 단계
          </Text>
          <View className={`-mx-3 ${at > steps.length ? "opacity-50" : ""}`}>
            {steps.map(({ label, note, small, link, badge, action, more }, i) => {
              const n = i + 1;
              const done = n < at;
              if (n === at)
                return (
                  <View key={`now-${label}`} className={`gap-3 rounded-xl bg-main-soft p-4 ${i ? "mt-3" : ""}`}>
                    <View className="flex-row items-center gap-4">
                      <Dot at="now" />
                      <View className="flex-1" accessible={!link} accessibilityLabel={`${n}단계 ${label} 진행 중. ${note ?? ""}`}>
                        <Text className="text-base font-semibold text-main-strong">{label}</Text>
                        {note ? <Text className={`${small ? "text-xs" : "text-sm"} text-neutral-500`}>{note}</Text> : null}
                        {link ? (
                          <Pressable className="flex-row items-center gap-1 self-start active:opacity-50" hitSlop={12} accessibilityRole="button" onPress={link.onPress}>
                            <Icon name="calendar" size={12} color={COLOR.gray} />
                            <Text className="text-sm text-neutral-500 underline">{link.label}</Text>
                          </Pressable>
                        ) : null}
                      </View>
                      <View className="min-w-[6.8125rem]">{action}</View>
                    </View>
                    {more}
                  </View>
                );
              return (
                <View
                  key={label}
                  className={`flex-row items-center gap-[1.3125rem] px-4 ${i === 0 ? "" : i === at ? "mt-3" : "mt-2"}`}
                  style={done && at <= steps.length ? pastFade(at - n) : undefined}
                  accessible
                  accessibilityLabel={`${n}단계 ${label} ${done ? (badge ?? "완료") : "예정"}`}
                >
                  <Dot at={done ? "past" : "next"} />
                  <Text className={`text-sm font-medium ${done ? "text-main-past" : "text-neutral-400"}`}>{label}</Text>
                  {done && badge ? <Badge text={badge} /> : null}
                </View>
              );
            })}
          </View>
          {stage === "paid" ? (
            <View className="self-center rounded-lg bg-main-mid/40 px-4 py-2">
              <Text className="text-center text-sm font-medium text-main-strong">{prepaid ? "선불로 입금 받아 거래를 완료했어요" : received ? "전액 입금 받아 거래를 완료했어요" : "받을 돈이 없어 거래를 완료했어요"}</Text>
            </View>
          ) : null}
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
            <Row label={`합계 (부가세 ${taxedVat(deal.lines, deal.vatMode) === "none" ? "미적용" : "포함"})`} value={formatWon(total)} />
          </Pressable>
        ) : (
          <TextLink center label="견적서 보기 ›" onPress={() => router.push(`/estimate/${deal.id}/preview`)} />
        )}

        {stage === "billing" ? <Button label={deal.billedAt ? "보낸 청구서 보기" : "청구서 보내기"} kind="white" onPress={() => router.push(`/deal/${deal.id}/${deal.billedAt ? "bill-preview" : "bill"}`)} /> : null}
      </View>

      <Sheet open={menu.open} onClose={menu.hide} title="거래 메뉴" bare="date">
        {canEdit ? <MenuItem
          icon="edit"
          title="견적서 수정하기"
          text={waiting ? "수정한 뒤 고객에게 다시 보내요" : "고객 수락이 취소되고 다시 수락받아야 해요\n작업 중인 거래 상태는 유지돼요"}
          onPress={() => {
            menu.hide();
            edit();
          }}
        /> : null}
        {deal.phone ? (
          <>
            <MenuItem icon="phone" title="전화하기" text={deal.phone} onPress={() => void call(deal.phone)} />
            <MenuItem icon="message-square" title="문자 보내기" text={deal.phone} onPress={() => void text(deal.phone)} />
          </>
        ) : null}
      </Sheet>
      <Dialog
        open={confirm.open}
        onClose={confirm.hide}
        title="고객과 견적을 확정했나요?"
        text={again ? "전화나 문자로 고친 내용을 확인받았다면\n직접 확정할 수 있어요." : "전화나 문자로 확정했다면 직접 확정할 수 있어요.\n확정하면 견적 확정 목록에 들어가요."}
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
              updateWithUndo(deal.id, () => ({ ...(!again && { stage: "confirmed" as const }), acceptedAt: now(), acceptedBy: "owner" }), "견적을 확정했어요");
              if (!again) router.replace("/stage/confirmed");
            }}
          />
        </Pair>
      </Dialog>
      <Dialog open={tellAgain.open} onClose={tellAgain.hide} title="고친 견적서를 다시 보낼까요?" text={"보내지 않아도 고객이 받은 링크에서\n고친 내용을 볼 수 있어요.\n이미 수락한 견적은 수락이 취소되고,\n고객이 다시 수락해야 해요."}>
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
      <Dialog
        open={drop !== undefined}
        onClose={() => setDropping(null)}
        title="입금 기록을 삭제할까요?"
        text={`${working && deposit && deal.payments.length === 1 ? "삭제하면 계약금 수령 여부를 다시 확인해요." : `삭제하면 남은 금액이 ${formatWon(left + (drop?.amount ?? 0))}으로 바뀌어요.`}\n삭제한 기록은 되돌릴 수 없어요.`}
      >
        {drop ? (
          <View className="flex-row items-center gap-1 rounded-lg bg-neutral-100 p-4">
            <Text className="text-sm text-neutral-700">{drop.deposit ? "계약금" : drop.method}</Text>
            <Text className="flex-1 text-sm text-neutral-400">{longDate(drop.date)}</Text>
            <Text className="text-sm font-medium text-neutral-700">{formatWon(drop.amount)}</Text>
          </View>
        ) : null}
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
            kind="dark"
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
        title="작업 날짜"
        date={deal.workDate}
        onSave={(date) => {
          update(deal.id, () => ({ workDate: date }));
          if (date) say(`작업일을 저장했어요 · ${shortDate(date, true)}`);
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
  <Text className="text-base font-semibold text-neutral-700" accessibilityRole="header">
    {children}
  </Text>
);

/** 일정 한 줄. 누르면 날짜를 바꾼다 */
function Plan({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable
      className={`flex-row items-center justify-between gap-3 active:opacity-50 ${onPress ? "min-h-[2.25rem]" : "min-h-[1.25rem]"}`}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${label} ${value || "미정"}${onPress ? " 변경" : ""}`}
      disabled={!onPress}
      onPress={onPress}
    >
      <Text className="text-sm text-neutral-700">{label}</Text>
      <View className="shrink flex-row items-center gap-0.5">
        <Text className={`shrink text-right text-sm font-medium ${value ? "text-neutral-700" : "text-neutral-400"}`}>{value || "미정"}</Text>
        {onPress ? <Icon name="chevron-right" size={16} /> : null}
      </View>
    </Pressable>
  );
}

/** 카드 안의 작은 제목과 오른쪽 단추 */
const Head = ({ title, children }: { title: string; children: ReactNode }) => (
  <View className={`flex-row items-center justify-between ${children ? "min-h-[2.25rem]" : ""}`}>
    <Text className="text-sm font-semibold text-neutral-700">{title}</Text>
    {children}
  </View>
);

/** 지금 할 일을 알려 주는 옅은 보라 카드 */
const Notice = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <View className="gap-4 rounded-xl bg-main-tint p-4">
    <View>
      <Text className="text-base font-semibold text-neutral-700">{title}</Text>
      <Text className="text-sm text-neutral-600">{text}</Text>
    </View>
    {children}
  </View>
);

function MenuItem({ icon, title, text, onPress }: { icon: "edit" | "phone" | "message-square"; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable className="flex-row items-center gap-3 rounded-lg bg-white p-3 active:bg-main-soft" style={SHADOW.action} accessibilityRole="button" onPress={onPress}>
      {icon === "edit" ? (
        <Art name="pencil" size={48} />
      ) : (
        <View className="h-12 w-12 items-center justify-center rounded-lg bg-main-tint">
          <Icon name={icon} size={20} color={COLOR.main} />
        </View>
      )}
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-medium text-neutral-700">{title}</Text>
        <Text className="text-xs text-neutral-600">{text}</Text>
      </View>
    </Pressable>
  );
}
