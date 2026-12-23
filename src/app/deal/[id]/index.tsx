import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Dialog, Sheet, useOpen } from "../../../components/overlay";
import { Badge, Button, Card, Heading, Line, NotFound, Pair, Row, Screen, TextLink } from "../../../components/ui";
import { ContactButtons, DueSheet, PaymentSheet, useDue } from "../../../features/deal/parts";
import { useFinishWork } from "../../../features/deal/useFinishWork";
import { dealToForm } from "../../../features/estimate/form";
import { SendSheet } from "../../../features/send/SendSheet";
import { shortDate, stamp, workLabel } from "../../../lib/deal/date";
import { depositTotal, formatWon, paidTotal, quoteTotal, remaining, statusLabel, type Deal } from "../../../lib/deal/deal";
import { useApp, useDeal } from "../../../store/useApp";

const VIA = { kakao: "카카오톡", sms: "문자" };
const VAT = { separate: "부가세 포함", included: "부가세 포함", none: "부가세 미적용" };
const now = () => new Date().toISOString();

// 9-a 확정 대기, 15 작업, 15-b 계약금 받은 거래, 20 거래 완료, 9-i 취소된 거래
export default function DealDetail() {
  const { id, tell } = useLocalSearchParams<{ id: string; tell?: string }>();
  const deal = useDeal(id);
  const business = useApp((s) => s.business);
  const { update, updateWithUndo, say, patch, markSent } = useApp.getState();
  const finishWork = useFinishWork();
  const due = useDue();
  const menu = useOpen();
  const confirm = useOpen();
  const warn = useOpen();
  const erase = useOpen();
  const [telling, setTelling] = useState(false);
  const [paying, setPaying] = useState<Deal | null>(null);
  const [dating, setDating] = useState<Deal | null>(null);
  // 보낸 견적을 고치고 돌아오면 고객에게 알릴 창을 연다.
  useEffect(() => {
    if (!tell) return;
    router.setParams({ tell: undefined });
    setTelling(true);
  }, [tell]);
  if (!deal) return <NotFound />;

  const { stage } = deal;
  const total = quoteTotal(deal);
  const left = remaining(deal);
  const received = paidTotal(deal);
  const deposit = depositTotal(deal);
  const accepted = !["draft", "sent", "canceled"].includes(stage);
  const live = !["paid", "canceled"].includes(stage);
  const edit = () => {
    patch({ form: null });
    router.push(`/estimate/edit?id=${deal.id}`);
  };

  // 1~6단계 가운데 지금 단계. 끝난 거래는 7이다.
  const at = { draft: 1, sent: 3, canceled: 3, confirmed: 4, working: 4, billing: deal.billedAt ? 6 : 5, paid: 7 }[stage];
  const steps: { label: string; note: string; action?: ReactNode }[] = [
    { label: "견적서 작성", note: stamp(deal.createdAt) },
    {
      label: "견적서 발송",
      note: [deal.sentAt && `${stamp(deal.sentAt)} ${VIA[deal.sentVia ?? "kakao"]}`, deal.viewedAt && `고객 열람 ${stamp(deal.viewedAt)} (${deal.viewCount}회)`]
        .filter(Boolean)
        .join(" · "),
    },
    {
      label: "견적 확정",
      note:
        stage === "canceled"
          ? `${stamp(deal.canceledAt!)} 사장님이 취소`
          : deal.acceptedAt
            ? `${stamp(deal.acceptedAt)} ${deal.acceptedBy === "owner" ? "직접 확정" : "고객이 링크에서 수락"}`
            : "고객이 링크에서 수락하면 자동으로 완료돼요. 전화·문자로 확정했다면 직접 확정할 수 있어요.",
      action: <Button small label="확정" onPress={confirm.show} />,
    },
    {
      label: "작업 · 납품",
      note: deal.doneAt ? `${stamp(deal.doneAt)} 완료` : deal.workDate ? `작업 ${workLabel(deal.workDate, deal.workTime)}` : "작업일 미정",
      action:
        stage === "confirmed" ? (
          <Button small label="작업 확정" onPress={() => updateWithUndo(deal.id, () => ({ stage: "working" }), "작업 중으로 옮겼어요")} />
        ) : (
          <Button small label="작업 완료" onPress={() => finishWork(deal)} />
        ),
    },
    {
      label: "청구",
      note: deal.billedAt ? `${stamp(deal.billedAt)} 청구서 보냄` : stage === "paid" ? "청구서 없이 완료" : "금액이 바뀌면 청구서로 알려요",
      action: <Button small label="청구서 쓰기" onPress={() => router.push(`/deal/${deal.id}/bill`)} />,
    },
    {
      label: "입금 확인",
      note:
        stage === "paid"
          ? deal.payments.map((p) => `${shortDate(p.date)} ${p.method} ${formatWon(p.amount)}`).join("\n")
          : received
            ? `${deposit === received ? "계약금" : "받은 돈"} ${formatWon(received)} · 남은 금액 ${formatWon(left)}`
            : deal.dueDate
              ? `입금 예정일 ${shortDate(deal.dueDate)}`
              : "입금 예정일 미정",
      action: (
        <Pair>
          <Button small kind="plain" label="입금 안내" onPress={() => router.push(`/deal/${deal.id}/notice`)} />
          <Button small label="받음" onPress={() => setPaying(deal)} />
        </Pair>
      ),
    },
  ];
  const shown = stage === "canceled" ? steps.slice(0, 3) : steps;

  return (
    <Screen
      title="거래 상세"
      left="back"
      right={live ? { label: "•••", onPress: menu.show, accessibilityLabel: "거래 메뉴" } : undefined}
      tab="list"
      gray
    >
      <Card>
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row gap-1.5">
            <Badge dark={stage !== "sent"} text={stage === "confirmed" && deal.acceptedBy === "customer" ? "수락" : statusLabel(deal)} />
            {received && live ? <Badge text={deposit === received ? "계약금 받음" : "일부 받음"} /> : null}
          </View>
          <Text className="text-[13px] text-neutral-600">{deal.no}</Text>
        </View>
        <Text className="text-xl font-bold text-neutral-900">{deal.title}</Text>
        <Text className="text-[15px] leading-6 text-neutral-700">
          {[`${deal.customerName} 님`, deal.workDate && `작업 ${workLabel(deal.workDate, deal.workTime)}`].filter(Boolean).join(" · ")}
          {deal.phone ? `\n${deal.phone}` : ""}
        </Text>
        {(live && left !== total) || (stage === "paid" && received !== total) ? (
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
              <Row key={i} label={`받은 돈 · ${shortDate(p.date)}${p.deposit ? " 계약금" : ""}`} value={`− ${formatWon(p.amount)}`} />
            ))}
            {live ? <Row strong label="남은 금액" value={formatWon(left)} /> : <Row strong label="받은 금액" value={formatWon(received)} />}
          </>
        ) : (
          <Text className="text-2xl font-bold tracking-tight text-neutral-900">{stage === "paid" ? `${formatWon(received)} 받음` : formatWon(total)}</Text>
        )}
        {live ? <ContactButtons phone={deal.phone} /> : null}
        {accepted && live && left > 0 ? <Button small kind="plain" label="+ 입금 기록" onPress={() => setPaying(deal)} /> : null}
      </Card>

      {stage === "sent" ? (
        <View className="gap-1 rounded-2xl bg-neutral-900 p-4">
          <Text className="text-[13px] text-neutral-300">다음 할 일</Text>
          <Text className="text-base font-bold text-white">고객 수락을 기다리고 있어요</Text>
          <Text className="text-sm leading-6 text-neutral-200">
            {deal.viewedAt
              ? `${deal.customerName} 님이 ${stamp(deal.viewedAt)}에 견적서를 열어 봤어요. 수락하면 알려 드릴게요.`
              : `${deal.customerName} 님이 아직 견적서를 열지 않았어요.`}
          </Text>
        </View>
      ) : null}

      {live ? <Heading right={`${Math.min(at, 6)} / 6`}>진행 단계</Heading> : null}
      <Card>
        {shown.map(({ label, note, action }, i) => {
          const n = i + 1;
          const done = n < at;
          const current = n === at && stage !== "canceled";
          const canceled = n === at && stage === "canceled";
          return (
            <View key={label} className="flex-row gap-3">
              <View className="items-center">
                <View
                  className={`h-7 w-7 items-center justify-center rounded-full ${done ? "bg-neutral-900" : current ? "border-2 border-neutral-900 bg-white" : "border border-neutral-300 bg-white"}`}
                >
                  <Text className={`text-[13px] font-bold ${done ? "text-white" : current ? "text-neutral-900" : "text-neutral-500"}`}>
                    {done ? "✓" : canceled ? "–" : n}
                  </Text>
                </View>
                {i < shown.length - 1 ? <View className={`min-h-[14px] w-0.5 flex-1 ${done ? "bg-neutral-900" : "bg-neutral-200"}`} /> : null}
              </View>
              <View className="flex-1 gap-1.5 pb-4">
                <View className="min-h-[28px] flex-row items-center gap-2">
                  <Text className={`text-base ${done || current ? "font-bold text-neutral-900" : "text-neutral-600"}`}>{label}</Text>
                  {done ? <Badge text="완료" /> : current ? <Badge dark text="진행 중" /> : canceled ? <Badge dark text="취소됨" /> : null}
                </View>
                {note ? <Text className="text-[13px] leading-5 text-neutral-600">{note}</Text> : null}
                {current && action ? <View className={n === 6 ? "" : "self-start min-w-[132px]"}>{action}</View> : null}
              </View>
            </View>
          );
        })}
      </Card>

      {deposit && live ? (
        <View className="rounded-2xl bg-neutral-900 p-4">
          <Text className="text-[15px] text-white">계약금 {formatWon(deposit)}이 있어요</Text>
        </View>
      ) : null}

      {stage === "billing" && deal.billedAt ? (
        <Button label="청구서 고치기 · 다시 보내기" kind="plain" onPress={() => router.push(`/deal/${deal.id}/bill`)} />
      ) : null}

      {stage === "canceled" ? (
        <Button
          label="이 견적으로 새로 쓰기"
          kind="plain"
          onPress={() => {
            patch({ form: dealToForm(deal, true) });
            router.push("/estimate/edit");
          }}
        />
      ) : (
        <Card>
          <Pressable className="gap-3 active:opacity-60" accessibilityRole="button" onPress={() => router.push(`/estimate/${deal.id}/preview`)}>
            <Heading right="견적서 보기 ›">견적 내용</Heading>
            {deal.lines.map((line, i) => (
              <Row key={i} label={line.quantity > 1 ? `${line.name} × ${line.quantity}` : line.name} value={formatWon(line.quantity * line.unitPrice)} />
            ))}
            <Line />
            <Row label={`합계 (${VAT[deal.vatMode]})`} value={formatWon(total)} />
          </Pressable>
          {live ? (
            <>
              <Line />
              <Pressable className="gap-3 active:opacity-60" accessibilityRole="button" onPress={() => setDating(deal)}>
                <Heading right="입금 예정일 변경 ›">받을 돈</Heading>
                <Row label="받을 금액" value={formatWon(left)} />
                <Row label="입금 예정일" value={deal.dueDate ? `${shortDate(deal.dueDate, true)} · ${due(deal).label}` : "미정"} />
              </Pressable>
            </>
          ) : null}
        </Card>
      )}
      <TextLink label="고객 화면 보기 ›" center onPress={() => router.push(`/customer/${deal.id}`)} />

      <Sheet open={menu.open} onClose={menu.hide} title="거래 메뉴">
        <MenuItem
          title="견적서 수정하기"
          text="고객 수락 후에는 다시 수락받아야 해요"
          onPress={() => {
            menu.hide();
            if (accepted) warn.show();
            else edit();
          }}
        />
        <MenuItem
          title="견적 취소하기"
          text="고객 링크에 “취소된 견적”으로 표시돼요"
          onPress={() => {
            menu.hide();
            erase.show();
          }}
        />
      </Sheet>
      <Dialog
        open={confirm.open}
        onClose={confirm.hide}
        title="고객과 견적을 확정했나요?"
        text="전화나 문자로 확정했다면 직접 확정할 수 있어요. 확정 후에는 작업 단계로 넘어가요."
      >
        <View className="rounded-xl bg-neutral-100 p-3">
          <Row label={`${deal.customerName} · ${deal.title}`} value={formatWon(total)} />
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
        text={`${deal.acceptedBy === "owner" ? "" : `${deal.customerName} 님이 `}${deal.acceptedAt ? `${stamp(deal.acceptedAt)}에 ` : ""}${deal.acceptedBy === "owner" ? "직접 확정한" : "수락한"} 견적이에요. 수정하면 고객에게 다시 보내고 수락을 받아야 해요.`}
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
      <Dialog open={erase.open} onClose={erase.hide} title="견적을 취소할까요?" text={`${deal.customerName} · ${deal.title}\n취소하면 되돌릴 수 없어요.`}>
        <Pair>
          <Button label="닫기" kind="plain" onPress={erase.hide} />
          <Button
            label="견적 취소"
            onPress={() => {
              erase.hide();
              // 지우지 않고 이 화면에 '취소된 거래'로 남긴다(와이어프레임 9-i, 팀 결정 12-23).
              update(deal.id, () => ({ stage: "canceled", canceledAt: now() }));
              say("견적을 취소했어요");
            }}
          />
        </Pair>
      </Dialog>
      <SendSheet
        open={telling}
        onClose={() => setTelling(false)}
        onLater={() => setTelling(false)}
        kind="revised"
        deal={deal}
        onSent={(via) => {
          markSent(deal.id, via);
          say(business ? "고객에게 알렸어요" : "알렸어요. 내 정보도 채워 주세요");
        }}
      />
      <PaymentSheet deal={paying} onClose={() => setPaying(null)} />
      <DueSheet deal={dating} onClose={() => setDating(null)} />
    </Screen>
  );
}

function MenuItem({ title, text, onPress }: { title: string; text: string; onPress: () => void }) {
  return (
    <Pressable className="min-h-[64px] justify-center gap-0.5 active:opacity-50" accessibilityRole="button" onPress={onPress}>
      <Text className="text-base font-bold text-neutral-900">{title}</Text>
      <Text className="text-[13px] text-neutral-600">{text}</Text>
    </Pressable>
  );
}
