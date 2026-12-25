import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { DateSheet } from "../../../components/calendar";
import { Dialog, Sheet, useOpen } from "../../../components/overlay";
import { Badge, Button, Card, Heading, Line, NotFound, Pair, Row, Screen, TextLink } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { ContactButtons, DueSheet, PaymentSheet, useDue } from "../../../features/deal/parts";
import { useFinishWork } from "../../../features/deal/useFinishWork";
import { depositSplit, followDue, missingBusiness, VAT_LABEL } from "../../../features/estimate/form";
import { SendSheet } from "../../../features/send/SendSheet";
import { shortDate, stampDay, workLabel } from "../../../lib/deal/date";
import { dealName, formatWon, fullName, paidTotal, quoteTotal, remaining, statusLabel, type Deal } from "../../../lib/deal/deal";
import { lineAmount } from "../../../lib/quote/calculateQuote";
import { todayInSeoul } from "../../../lib/receivable/receivable";
import { useApp, useBusinessOf, useDeal } from "../../../store/useApp";

const now = () => new Date().toISOString();

type Step = { label: string; note: string; badge?: string; action?: ReactNode };

// 거래 상세: 9-a 수락 기다리기, 9-i 확정, 15·15-e 작업 중, 15-a 계약금 묻기, 15-b 계약금 받음, 15-c 입금 기다리기, 20-a 선불 완료, 21-d 전부 받음
export default function DealDetail() {
  const { id, tell, paid } = useLocalSearchParams<{ id: string; tell?: string; paid?: string }>();
  const deal = useDeal(id);
  const business = useBusinessOf(deal);
  const { update, updateWithUndo, say, patch, markSent, markSaved, addPayment, removePayment } = useApp.getState();
  const work = useFinishWork(true);
  const due = useDue();
  const menu = useOpen();
  const confirm = useOpen();
  const warn = useOpen();
  const erase = useOpen();
  const ask = useOpen();
  const workDate = useOpen();
  const [sending, setSending] = useState<"quote" | "revised" | null>(null);
  const [paying, setPaying] = useState<Deal | null>(null);
  const [dating, setDating] = useState<Deal | null>(null);
  const [dropping, setDropping] = useState<number | null>(null); // 지울 입금 기록
  const [notYet, setNotYet] = useState(false); // 15-a에서 '아직이에요'를 눌렀는지
  // 보낸 견적을 고치고 돌아오면 고객에게 알릴 창을 연다.
  useEffect(() => {
    if (!tell || !deal) return;
    router.setParams({ tell: undefined });
    if (deal.sentAt) setSending("revised");
    else if (deal.stage === "saved") setSending("quote");
    else say("고친 내용을 저장했어요");
  }, [tell, deal, say]);
  if (!deal || deal.stage === "canceled") return <NotFound />;

  const { stage } = deal;
  const total = quoteTotal(deal);
  const left = remaining(deal);
  const received = paidTotal(deal);
  const waiting = stage === "saved" || stage === "sent";
  const working = stage === "working";
  const canEdit = waiting || ["confirmed", "working", "done"].includes(stage);
  const prepaid = stage === "paid" && !deal.billedAt && !deal.skippedAt;
  const deposit = depositSplit(deal.deposit, total);
  const askDeposit = working && deposit !== null && received === 0 && !notYet;
  // 돈을 받은 거래는 금액 계산이 위에 있고 진행 단계는 확정부터 보인다(15-b, 15-c).
  const short = received > 0 && ["working", "done", "billing"].includes(stage);
  const depositOnly = received > 0 && deal.payments.every((p) => p.deposit);

  const edit = () => {
    patch({ form: null });
    router.push(`/estimate/edit?id=${deal.id}`);
  };
  const resend = () => (missingBusiness(business).length ? ask.show() : setSending("quote"));

  const at = { draft: 1, saved: 3, sent: 3, confirmed: 3, working: 4, done: 5, billing: 6, paid: 7 }[stage];
  const dueText = deal.dueDate ? `입금 예정일 ${shortDate(deal.dueDate)}` : "입금 예정일 미정";
  const steps: Step[] = [
    { label: "견적서 작성", note: "" },
    { label: "견적서 발송", note: "", badge: deal.sentAt ? undefined : "PDF로 저장" },
    {
      label: "견적 확정",
      note: deal.acceptedAt
        ? `${stampDay(deal.acceptedAt)} ${deal.acceptedBy === "owner" ? "직접 확정" : at === 3 ? "고객이 링크에서 수락" : "고객 수락"}`
        : "고객이 링크에서 수락하면 자동으로 완료돼요.\n전화·문자로 확정했다면 직접 확정할 수 있어요.",
      action:
        stage === "confirmed" ? (
          <Button small label="작업 확정" onPress={() => updateWithUndo(deal.id, () => ({ stage: "working" }), "작업 중으로 옮겼어요")} />
        ) : (
          <Pair>
            <Button small label="확정" onPress={confirm.show} />
            <Button small kind="plain" label={deal.sentAt ? "다시 보내기" : "보내기"} onPress={resend} />
          </Pair>
        ),
    },
    {
      label: "작업 · 납품",
      note:
        at > 4
          ? deal.doneAt
            ? `${stampDay(deal.doneAt)} 작업 완료`
            : ""
          : deal.workDate
            ? working
              ? `작업 ${workLabel(deal.workDate, deal.workTime)}`
              : `작업 예정 ${shortDate(deal.workDate, true)}`
            : "작업 일정 미정",
      action: (
        <Pair>
          <Button small label="작업 완료" onPress={() => work.finish(deal)} />
          <Button small kind="plain" label={deal.workDate ? "날짜 변경" : "일정 입력"} onPress={workDate.show} />
        </Pair>
      ),
    },
    {
      label: "청구",
      badge: deal.billedAt ? undefined : deal.skippedAt ? "건너뜀" : prepaid ? "생략" : undefined,
      note:
        at === 5
          ? "청구서를 아직 보내지 않았어요"
          : at > 5
            ? deal.billedAt
              ? `${stampDay(deal.billedAt)} 청구서 보냄`
              : "청구서 없이 넘어감 (작업 완료 때 선택)"
            : working
              ? "작업 완료 때 청구서를 보낼지 정해요"
              : "금액이 바뀌면 청구서를 보내요",
      action: (
        <Pair>
          <Button small label="청구서 보내기" onPress={() => router.push(`/deal/${deal.id}/bill`)} />
          <Button small kind="plain" label="받음" onPress={() => setPaying(deal)} />
        </Pair>
      ),
    },
    {
      label: "입금 확인",
      note:
        at === 6
          ? `남은 ${formatWon(left)} · ${dueText}`
          : askDeposit
            ? "받은 돈 기록 전"
            : received && at < 6
              ? left <= 0
                ? `${formatWon(received)} 모두 받음`
                : `${depositOnly ? "계약금 " : ""}${formatWon(received)} 받음 · 남은 ${formatWon(left)}`
              : dueText,
      action: (
        <Pair>
          <Button small label="받음" onPress={() => setPaying(deal)} />
          {deal.dueDate ? (
            <Button small kind="plain" label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
          ) : (
            <Button small kind="plain" label="입금 예정일 입력" onPress={() => setDating(deal)} />
          )}
        </Pair>
      ),
    },
  ];
  const offset = short ? 2 : 0;
  const shown = steps.slice(offset);

  const who = fullName(deal);
  const lastPaid = deal.payments.at(-1)?.date;
  const when =
    stage === "paid"
      ? prepaid
        ? deal.doneAt && `${stampDay(deal.doneAt)} 완료`
        : lastPaid && `${shortDate(lastPaid)} 입금 완료`
      : deal.workDate
        ? `작업 ${workLabel(deal.workDate, deal.workTime)}`
        : "작업 일정 미정";

  return (
    <Screen
      title="거래 상세"
      left="back"
      right={canEdit ? { label: "•••", onPress: menu.show, accessibilityLabel: "거래 메뉴" } : undefined}
      tab="list"
      gray
      footer={paid && stage === "paid" ? <Button label="확인" onPress={() => router.dismissTo("/settle")} /> : undefined}
    >
      <Card>
        <View className="flex-row items-center justify-between gap-2">
          <View className="shrink flex-row flex-wrap gap-1.5">
            <Badge dark={!waiting && stage !== "confirmed"} text={statusLabel(deal)} />
            {short ? <Badge text={left <= 0 ? "모두 받음" : depositOnly ? "계약금 받음" : "일부 받음"} /> : null}
          </View>
          {short || stage === "paid" ? null : <Text className="text-[13px] text-neutral-600">{deal.no}</Text>}
        </View>
        <Text className="text-xl font-bold text-neutral-900">{deal.title}</Text>
        <Text className="text-[15px] leading-6 text-neutral-700">
          {[who && `${who} 님`, when].filter(Boolean).join(" · ")}
          {deal.phone && stage !== "paid" ? `\n${deal.phone}` : ""}
        </Text>
        {short ? (
          <>
            <Line />
            <Row label="견적 금액" value={formatWon(total)} />
            {deal.added.map((a, i) => (
              <Row key={`a${i}`} label={`추가 · ${a.name}`} value={`+ ${formatWon(a.amount)}`} />
            ))}
            {deal.deducted.map((a, i) => (
              <Row key={`d${i}`} label={`차감 · ${a.name}`} value={`− ${formatWon(a.amount)}`} />
            ))}
            {deal.payments.map((p, i) => (
              <View key={i} className="flex-row items-center gap-1">
                <Text className="shrink text-sm text-neutral-600">
                  받은 돈 · {shortDate(p.date)} {p.deposit ? "계약금" : p.method}
                </Text>
                <Pressable
                  className="-my-3 min-h-[44px] min-w-[44px] items-center justify-center active:opacity-50"
                  accessibilityRole="button"
                  accessibilityLabel={`${shortDate(p.date)} ${formatWon(p.amount)} 기록 삭제`}
                  onPress={() => setDropping(i)}
                >
                  <Text className="text-[13px] text-neutral-600 underline">삭제</Text>
                </Pressable>
                <Text className="flex-1 text-right text-sm font-bold text-neutral-900">{formatWon(p.amount)}</Text>
              </View>
            ))}
            <Row strong label={left < 0 ? "더 받은 돈" : "남은 금액"} value={formatWon(Math.abs(left))} />
            {left > 0 ? <Button small kind="plain" label="+ 입금 기록" onPress={() => setPaying(deal)} /> : null}
          </>
        ) : (
          <>
            <Text className="text-2xl font-bold tracking-tight text-neutral-900">
              {stage === "paid" ? (received ? `${formatWon(received)} 받음${prepaid ? " · 선불" : ""}` : "받을 돈 없음") : formatWon(["done", "billing"].includes(stage) ? left : total)}
            </Text>
            {stage === "paid" && left < 0 ? <Text className="text-sm text-neutral-700">견적보다 {formatWon(-left)} 더 받았어요</Text> : null}
            {stage === "paid" ? null : <ContactButtons phone={deal.phone} />}
          </>
        )}
      </Card>

      {waiting || stage === "confirmed" ? (
        <View className="gap-1 rounded-2xl bg-neutral-900 p-4">
          <Text className="text-[13px] text-neutral-300">다음 할 일</Text>
          <Text className="text-base font-bold text-white">
            {stage === "confirmed" ? "견적이 확정됐어요" : stage === "saved" ? "PDF로만 저장한 견적이에요" : "고객 수락을 기다리고 있어요"}
          </Text>
          <Text className="text-sm leading-6 text-neutral-200">
            {stage === "confirmed"
              ? `${deal.acceptedBy === "owner" ? `${stampDay(deal.acceptedAt!)}에 직접 확정했어요.` : `${deal.customerName ? `${deal.customerName} 님이 ` : "고객님이 "}${stampDay(deal.acceptedAt!)}에 수락했어요.`} 일정을 확인하고 작업을 확정하세요.`
              : stage === "saved"
                ? "고객이 작업을 맡기기로 했다면 직접 확정해 주세요."
                : deal.viewedAt
                  ? `${deal.customerName ? `${deal.customerName} 님이 ` : "고객님이 "}${stampDay(deal.viewedAt)}에 견적서를 열어 봤어요. 수락하면 이 화면에 표시돼요.`
                  : `${deal.customerName ? `${deal.customerName} 님이 ` : "고객님이 "}아직 견적서를 열지 않았어요. 수락하면 이 화면에 표시돼요.`}
          </Text>
        </View>
      ) : null}

      {askDeposit ? (
        <View className="gap-3 rounded-2xl border-2 border-neutral-900 bg-white p-4">
          <Text className="text-[13px] font-semibold text-neutral-700">다음 할 일</Text>
          <Text className="text-lg font-bold text-neutral-900">계약금 {formatWon(deposit.before)}을 받았나요?</Text>
          <Text className="text-sm leading-6 text-neutral-700">견적서에 적은 계약금이에요. [받았어요]를 누르면 오늘 날짜로 바로 기록돼요.</Text>
          <Pair>
            <Button label="받았어요" onPress={() => addPayment(deal.id, { amount: deposit.before, date: todayInSeoul(), method: "계좌이체", deposit: true })} />
            <Button label="아직이에요" kind="plain" onPress={() => setNotYet(true)} />
          </Pair>
          <TextLink label="금액이나 날짜가 달라요 ›" onPress={() => setPaying(deal)} />
        </View>
      ) : null}

      {short || stage === "paid" ? null : <Heading right={`${at} / 6`}>진행 단계</Heading>}
      <Card>
        {shown.map(({ label, note, badge, action }, i) => {
          const n = i + 1 + offset;
          const done = n < at && !(badge === "건너뜀" && stage !== "paid");
          const current = n === at;
          const showNote = note && (n >= at || short || badge === "건너뜀") && stage !== "paid";
          return (
            <View key={label} className="flex-row gap-3">
              <View className="items-center">
                <View
                  className={`h-7 w-7 items-center justify-center rounded-full ${done ? "bg-neutral-900" : current ? "border-2 border-neutral-900 bg-white" : "border border-neutral-300 bg-white"}`}
                >
                  <Text className={`text-[13px] font-bold ${done ? "text-white" : current ? "text-neutral-900" : "text-neutral-500"}`}>{done ? "✓" : n}</Text>
                </View>
                {i < shown.length - 1 ? <View className={`min-h-[14px] w-0.5 flex-1 ${done ? "bg-neutral-900" : "bg-neutral-200"}`} /> : null}
              </View>
              <View className="flex-1 gap-1.5 pb-4">
                <View className="min-h-[28px] flex-row items-center gap-2">
                  <Text className={`text-base ${done || current ? "font-bold text-neutral-900" : "text-neutral-600"}`}>{label}</Text>
                  {current ? <Badge dark text="진행 중" /> : badge && n < at ? <Badge text={badge} /> : done ? <Badge text="완료" /> : null}
                </View>
                {showNote ? <Text className="text-[13px] leading-5 text-neutral-600">{note}</Text> : null}
                {current ? action : null}
              </View>
            </View>
          );
        })}
      </Card>

      {waiting || stage === "confirmed" ? (
        <Card>
          <Pressable className="gap-3 active:opacity-60" accessibilityRole="button" onPress={() => router.push(`/estimate/${deal.id}/preview`)}>
            <Heading right="견적서 보기 ›">견적 내용</Heading>
            {deal.lines.map((line, i) => (
              <Row key={i} label={line.quantity !== 1 ? `${line.name} × ${line.quantity}${line.unit}` : line.name} value={formatWon(lineAmount(line))} />
            ))}
            <Line />
            <Row label={`합계 (부가세 ${VAT_LABEL[deal.vatMode]})`} value={formatWon(total)} />
          </Pressable>
          <Line />
          <Pressable className="gap-3 active:opacity-60" accessibilityRole="button" onPress={() => setDating(deal)}>
            <Heading right="입금 예정일 변경 ›">받을 돈</Heading>
            <Row label="받을 금액" value={formatWon(left)} />
            <Row label="입금 예정일" value={deal.dueDate ? `${shortDate(deal.dueDate, true)} · ${due(deal).label}` : "미정"} />
          </Pressable>
        </Card>
      ) : (
        <View className="flex-row flex-wrap justify-center gap-x-6">
          <TextLink label="견적서 보기 ›" onPress={() => router.push(`/estimate/${deal.id}/preview`)} />
          {deal.dueDate && stage !== "paid" ? <TextLink label="입금 예정일 변경 ›" onPress={() => setDating(deal)} /> : null}
        </View>
      )}

      {stage === "billing" ? <Button label={deal.billedAt ? "청구서 고치기 · 다시 보내기" : "청구서 보내기"} kind="plain" onPress={() => router.push(`/deal/${deal.id}/bill`)} /> : null}
      {prepaid && !paid ? (
        <Pressable
          className="min-h-[72px] flex-row items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 active:bg-neutral-100"
          accessibilityRole="button"
          onPress={() => router.push(`/deal/${deal.id}/bill`)}
        >
          <View className="flex-1 gap-0.5">
            <Text className="text-[13px] text-neutral-600">현장에서 추가 금액이 생겼나요?</Text>
            <Text className="text-base font-bold text-neutral-900">추가 금액 청구하기</Text>
          </View>
          <Text className="text-xl text-neutral-500">›</Text>
        </Pressable>
      ) : null}

      <Sheet open={menu.open} onClose={menu.hide} title="거래 메뉴">
        <MenuItem
          title="견적서 수정하기"
          text={waiting ? "고친 뒤 고객에게 다시 알려요" : "확정된 견적은 다시 수락받아야 해요. 작업 중이면 그대로예요"}
          onPress={() => {
            menu.hide();
            if (stage === "confirmed") warn.show();
            else edit();
          }}
        />
        {waiting ? (
          <MenuItem
            title="견적 취소하기"
            text="고객 링크에 “취소된 견적”으로 표시돼요"
            onPress={() => {
              menu.hide();
              erase.show();
            }}
          />
        ) : null}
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
      <Dialog
        open={warn.open}
        onClose={warn.hide}
        title={deal.acceptedBy === "owner" ? "수정하면 견적 확정이 취소돼요" : "수정하면 고객 수락이 취소돼요"}
        text={`${deal.acceptedBy === "owner" || !deal.customerName ? "" : `${deal.customerName} 님이 `}${deal.acceptedAt ? `${stampDay(deal.acceptedAt)}에 ` : ""}${deal.acceptedBy === "owner" ? "직접 확정한" : "수락한"} 견적이에요. 수정하면 고객에게 다시 보내고 수락을 받아야 해요.`}
      >
        <View className="rounded-xl bg-neutral-100 p-3">
          <Text className="text-sm leading-5 text-neutral-800">작업 후 금액만 바뀌었다면 청구서로 추가·차감하는 것이 더 간편해요.</Text>
        </View>
        <Pair>
          <Button label="취소" kind="plain" onPress={warn.hide} />
          <Button
            label="수정하기"
            onPress={() => {
              warn.hide();
              edit();
            }}
          />
        </Pair>
      </Dialog>
      <Dialog open={erase.open} onClose={erase.hide} title="견적을 취소할까요?" text={`${dealName(deal)}\n취소하면 되돌릴 수 없어요.`}>
        <Pair>
          <Button
            label="닫기"
            kind="plain"
            onPress={() => {
              erase.hide();
              menu.show();
            }}
          />
          <Button
            label="견적 취소"
            onPress={() => {
              erase.hide();
              router.dismissTo("/list");
              // 목록에서는 사라지고, 고객 링크에 취소했다는 표시만 남는다.
              update(deal.id, () => ({ stage: "canceled", canceledAt: now() }));
              say("견적을 취소했어요");
            }}
          />
        </Pair>
      </Dialog>
      <Dialog
        open={dropping !== null}
        onClose={() => setDropping(null)}
        title="입금 기록을 삭제할까요?"
        text={dropping === null || !deal.payments[dropping] ? "" : `${shortDate(deal.payments[dropping].date)} ${formatWon(deal.payments[dropping].amount)} 기록을 지우고 남은 금액을 다시 계산해요.`}
      >
        <Pair>
          <Button label="취소" kind="plain" onPress={() => setDropping(null)} />
          <Button
            label="삭제"
            onPress={() => {
              if (dropping !== null) removePayment(deal.id, dropping);
              setDropping(null);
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
          say(sending === "revised" ? "고객에게 알렸어요" : "견적서를 보냈어요");
        }}
        onSaved={() => {
          markSaved(deal.id);
          say("견적서를 PDF로 저장했어요");
        }}
      />
      <DateSheet
        open={workDate.open}
        onClose={workDate.hide}
        title="작업 일시"
        text="날짜만 바꾸면 고객의 수락은 그대로예요."
        withTime
        date={deal.workDate}
        time={deal.workTime}
        clearLabel="날짜 지우기"
        onSave={(date, time) => {
          update(deal.id, (d) => ({ workDate: date, workTime: time, ...(d.dueDate && date && { dueDate: followDue(d.dueDate, d.workDate, date, todayInSeoul()) }) }));
          say(date ? `작업 일정을 저장했어요 · ${workLabel(date, time)}` : "작업 일정을 지웠어요");
        }}
      />
      <PaymentSheet deal={paying} onClose={() => setPaying(null)} onPaid={() => router.setParams({ paid: "1" })} />
      <DueSheet deal={dating} onClose={() => setDating(null)} />
      {work.sheet}
    </Screen>
  );
}

function MenuItem({ title, text, onPress }: { title: string; text: string; onPress: () => void }) {
  return (
    <Pressable className="min-h-[64px] justify-center gap-0.5 active:opacity-50" accessibilityRole="button" onPress={onPress}>
      <Text className="text-base font-bold text-neutral-900">{title}</Text>
      <Text className="text-[13px] leading-5 text-neutral-600">{text}</Text>
    </Pressable>
  );
}
