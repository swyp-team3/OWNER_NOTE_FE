import { Redirect, router, useLocalSearchParams, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View, type TextInput } from "react-native";
import { DateSheet } from "../../components/calendar";
import { Dialog, useOpen } from "../../components/overlay";
import { Button, Card, Chips, ErrorText, Field, Heading, Label, Line, MakeSteps, PickField, Row, Screen, Segment, TextLink } from "../../components/ui";
import { useToday } from "../../components/useToday";
import { dealToForm, depositSplit, followDue, formAmounts, formatBizNumber, formatPhone, formErrors, readWon, type EstimateForm } from "../../features/estimate/form";
import { ItemSheet, type ItemTarget } from "../../features/estimate/ItemSheet";
import { longDate, workLabel } from "../../lib/deal/date";
import { formatNumber, formatWon, type Deposit } from "../../lib/deal/deal";
import { lineAmount } from "../../lib/quote/calculateQuote";
import { useApp, useDeal } from "../../store/useApp";
import { VAT_ITEMS } from "../business";

const VAT_HINT = {
  separate: "별도: 품목 금액에 부가세 10%를 더해요",
  included: "포함: 품목 금액 안에 부가세가 들어 있어요",
  none: "미적용: 부가세를 넣지 않아요",
};
const CUSTOMER_TYPES = [
  { key: "person", label: "개인" },
  { key: "business", label: "사업자" },
] as const;

const DEPOSITS: { key: Deposit["kind"]; label: string }[] = [
  { key: "none", label: "없음" },
  { key: "30", label: "30%" },
  { key: "50", label: "50%" },
  { key: "all", label: "전액 선불" },
  { key: "custom", label: "직접 입력" },
];

// 6 견적서 작성, 6-c 사업자 고객, 6-b 나가기 확인, 9-d 발송 후 수정
export default function EditEstimate() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const deal = useDeal(id);
  const form = useApp((s) => s.form);
  const patch = useApp((s) => s.patch);
  // 저장한 거래를 열면 그 내용으로 칸을 채운다.
  const ready = id ? form?.dealId === id : form !== null;
  useEffect(() => {
    if (deal && !ready) patch({ form: dealToForm(deal) });
  }, [deal, ready, patch]);
  if (id && !deal) return <Redirect href="/list" />;
  if (!id && !form) return <Redirect href="/new" />;
  return form && ready ? <Editor key={form.dealId ?? "new"} form={form} sent={deal !== undefined && deal.stage !== "draft"} /> : null;
}

function Editor({ form, sent }: { form: EstimateForm; sent: boolean }) {
  const navigation = useNavigation();
  const editForm = useApp((s) => s.editForm);
  const saveForm = useApp((s) => s.saveForm);
  const patch = useApp((s) => s.patch);
  const remove = useApp((s) => s.remove);
  const say = useApp((s) => s.say);
  const saved = useApp((s) => s.business);
  const business = form.business ?? saved;
  const today = useToday();
  const [first] = useState(() => JSON.stringify(form));
  const [item, setItem] = useState<ItemTarget>(null);
  const [tried, setTried] = useState(false);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const [done, setDone] = useState(false);
  const next = useRef<(() => void) | null>(null);
  const workDate = useOpen();
  const dueDate = useOpen();
  const titleInput = useRef<TextInput>(null);
  const depositInput = useRef<TextInput>(null);

  const errors = tried ? formErrors(form) : null;
  const amounts = formAmounts(form);
  const tooMuch = form.deposit.kind === "custom" && form.deposit.amount > (amounts?.total ?? 0);
  const split = tooMuch ? null : depositSplit(form.deposit, amounts?.total ?? 0);
  const dirty = !sent || JSON.stringify(form) !== first;

  usePreventRemove(dirty && !done, ({ data }) => setLeaving(() => () => navigation.dispatch(data.action)));
  // 막기를 푼 다음에 이동해야 저장하고 나갈 때 다시 묻지 않는다.
  useEffect(() => {
    if (done) next.current?.();
  }, [done]);
  const go = (move: () => void) => {
    next.current = move;
    setDone(true);
  };

  const save = () => {
    // 바뀐 것이 없으면 고객 수락과 진행 기록을 그대로 둔다.
    if (!dirty) return go(() => (patch({ form: null }), router.back()));
    setTried(true);
    const found = formErrors(form);
    if (found) {
      say("확인할 칸이 있어요");
      // 빈칸으로 옮긴다. 품목은 고칠 창을 바로 연다.
      const bad = form.lines.findIndex((line) => !line.name.trim() || line.unitPrice === null);
      if (found.title) titleInput.current?.focus();
      else if (found.lines) setItem({ index: bad < 0 ? null : bad });
      else depositInput.current?.focus();
      return;
    }
    go(() => {
      const id = saveForm();
      if (sent) router.dismissTo(`/deal/${id}?tell=1`);
      else router.replace(`/estimate/${id}/preview`);
    });
  };
  const discard = () => {
    const move = leaving;
    setLeaving(null);
    go(() => {
      move?.();
      if (!sent && form.dealId) remove(form.dealId);
      patch({ form: null });
    });
  };

  return (
    <Screen
      title="견적서 작성"
      left="back"
      onLeft={() => (dirty ? setLeaving(() => () => router.dismissTo(sent ? `/deal/${form.dealId}` : "/new")) : go(() => (patch({ form: null }), router.back())))}
      guard={dirty ? (move) => setLeaving(() => move) : undefined}
      tab={sent ? "list" : "new"}
      gray
      footer={
        <>
          <Text className="text-center text-[13px] text-neutral-600">합계 {amounts ? formatWon(amounts.total) : "계산할 수 없음"}</Text>
          <Button label={sent ? "수정 내용 저장" : "미리보기"} onPress={save} />
        </>
      }
    >
      {sent ? null : <MakeSteps now={2} />}
      <Card>
        <Heading>고객 정보</Heading>
        <Field label="고객 이름" need="선택" placeholder="예) 김민수" value={form.customerName} onChangeText={(customerName) => editForm({ customerName })} />
        <Field
          label="연락처"
          need="선택"
          placeholder="010-0000-0000"
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={(v) => editForm({ phone: formatPhone(v) })}
        />
        <View className="gap-1.5">
          <Label text="고객 구분" />
          <Segment items={CUSTOMER_TYPES} value={form.customerType} onChange={(customerType) => editForm({ customerType })} />
        </View>
        {form.customerType === "business" ? (
          <>
            <Field label="상호" need="선택" placeholder="예) ○○카페" value={form.company} onChangeText={(company) => editForm({ company })} />
            <Field
              label="사업자등록번호"
              need="선택"
              placeholder="000-00-00000"
              keyboardType="numbers-and-punctuation"
              value={form.companyNumber}
              onChangeText={(v) => editForm({ companyNumber: formatBizNumber(v) })}
            />
          </>
        ) : null}
        <Field label="주소" need="선택" placeholder="작업할 곳의 주소" value={form.address} onChangeText={(address) => editForm({ address })} />
      </Card>

      <Card>
        <Heading>작업 정보</Heading>
        <Field
          inputRef={titleInput}
          label="견적 제목"
          need="필수"
          placeholder="예) 에어컨 청소 2대"
          value={form.title}
          error={errors?.title}
          hint="견적 목록과 고객 화면에 보이는 이름이에요"
          onChangeText={(title) => editForm({ title })}
        />
        <PickField label="작업 일시" need="선택" value={workLabel(form.workDate, form.workTime, true)} placeholder="날짜 선택" onPress={workDate.show} />
      </Card>

      <Card>
        <Heading right={`${form.lines.length}개`}>견적 품목</Heading>
        {form.lines.map((line, i) => (
          <Pressable
            key={i}
            className={`min-h-[60px] flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-2.5 active:bg-neutral-200 ${tried && (!line.name.trim() || line.unitPrice === null) ? "border-2 border-red-600" : ""}`}
            accessibilityRole="button"
            accessibilityHint="품목 고치기"
            onPress={() => setItem({ index: i })}
          >
            <View className="flex-1 gap-0.5">
              <Text className="text-[15px] font-bold text-neutral-900">{line.name || "품목 이름 없음"}</Text>
              <Text className="text-[13px] text-neutral-600">
                {line.quantity}
                {line.unit} × {line.unitPrice === null ? "금액 없음" : formatWon(line.unitPrice)}
              </Text>
            </View>
            <Text className="text-[15px] font-bold text-neutral-900">{line.unitPrice === null ? "금액 입력" : formatWon(lineAmount({ ...line, unitPrice: line.unitPrice }))}</Text>
            <Text className="text-lg text-neutral-500">›</Text>
          </Pressable>
        ))}
        {errors?.lines ? <ErrorText text={errors.lines} /> : null}
        <View className="self-start">
          <Button small kind="plain" label="+ 품목 추가" onPress={() => setItem({ index: null })} />
        </View>
      </Card>

      <Card>
        <Heading>부가세</Heading>
        <Segment items={VAT_ITEMS} value={form.vatMode} onChange={(vatMode) => editForm({ vatMode })} />
        <Text className="text-[13px] text-neutral-600">{VAT_HINT[form.vatMode]}</Text>
      </Card>

      <Card>
        <Heading>금액</Heading>
        {amounts ? (
          <>
            <Row label="공급가액" value={formatWon(amounts.supply)} />
            {form.vatMode === "none" ? null : <Row label="부가세 (10%)" value={formatWon(amounts.vat)} />}
            <Line />
            <Row strong label="최종 견적 금액" value={formatWon(amounts.total)} />
          </>
        ) : (
          <Text className="text-[15px] text-neutral-900">금액이 너무 커서 계산할 수 없어요</Text>
        )}
      </Card>

      <Card>
        <Heading right="선택">계약금</Heading>
        <Chips items={DEPOSITS} value={form.deposit.kind} onChange={(kind) => editForm({ deposit: { ...form.deposit, kind } })} />
        {form.deposit.kind === "custom" ? (
          <Field
            inputRef={depositInput}
            placeholder="먼저 받을 금액"
            accessibilityLabel="계약금"
            suffix="원"
            keyboardType="number-pad"
            value={form.deposit.amount ? formatNumber(form.deposit.amount) : ""}
            error={errors?.deposit ?? (tooMuch ? "최종 견적 금액보다 클 수 없어요" : undefined)}
            onChangeText={(v) => editForm({ deposit: { kind: "custom", amount: readWon(v) ?? 0 } })}
          />
        ) : null}
        {split ? (
          <>
            <Row label="작업 전에 받을 계약금" value={formatWon(split.before)} />
            <Row label="작업 후 받을 잔금" value={formatWon(split.after)} />
            <Text className="text-[13px] text-neutral-600">견적서 결제 조건에 함께 표시돼요.</Text>
          </>
        ) : null}
      </Card>

      <Card>
        <Heading right="선택">입금 예정일</Heading>
        <PickField
          value={form.dueDate ? `${longDate(form.dueDate)}${form.dueDate === form.workDate ? " (작업 당일)" : ""}` : ""}
          placeholder="날짜 선택"
          onPress={dueDate.show}
        />
        <Text className="text-[13px] text-neutral-600">받을 돈 목록에서 D-day로 알려 드려요</Text>
      </Card>

      <Card>
        <Heading right="선택">고객에게 전달할 내용</Heading>
        <Field placeholder="예) 주차 공간이 있으면 미리 알려 주세요" multiline value={form.note} onChangeText={(note) => editForm({ note })} />
      </Card>

      <Pressable className="active:opacity-60" accessibilityRole="button" onPress={() => router.push("/business?mode=quote")}>
        <Card>
          <Heading right={business ? "변경" : "입력"}>내 정보 (자동 채움)</Heading>
          {business ? (
            <>
              <Row label="상호" value={business.name} />
              <Row label="연락처" value={business.phone} />
              <Row label="입금 계좌" value={`${business.bank} ${business.account}`} />
              {business.number ? <Row label="사업자등록번호" value={business.number} /> : null}
            </>
          ) : (
            <Text className="text-sm text-neutral-600">견적서를 보내기 전에 입력해 주세요</Text>
          )}
        </Card>
      </Pressable>

      <ItemSheet target={item} onClose={() => setItem(null)} />
      <DateSheet
        open={workDate.open}
        onClose={workDate.hide}
        title="작업 일시"
        withTime
        date={form.workDate}
        time={form.workTime}
        clearLabel="날짜 지우기"
        onSave={(date, time) => editForm({ workDate: date, workTime: time, dueDate: followDue(form.dueDate, form.workDate, date, today) })}
      />
      <DateSheet
        open={dueDate.open}
        onClose={dueDate.hide}
        min={today}
        title="입금 예정일"
        text="고객이 언제 입금하기로 했나요?"
        date={form.dueDate}
        clearLabel="예정일 지우기"
        onSave={(date) => editForm({ dueDate: date })}
      />
      <Dialog
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        title={sent ? "수정을 그만할까요?" : "작성을 그만할까요?"}
        text={sent ? "지금 나가면 고친 내용이 사라져요." : "지금 나가면 작성한 내용이 사라져요."}
      >
        <Button label="나가기" onPress={discard} />
        <TextLink label="계속 쓰기" center onPress={() => setLeaving(null)} />
      </Dialog>
    </Screen>
  );
}
