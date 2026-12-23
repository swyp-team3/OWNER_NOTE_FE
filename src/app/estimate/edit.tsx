import { Redirect, router, useLocalSearchParams, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { DateSheet } from "../../components/calendar";
import { Dialog, Sheet, useOpen } from "../../components/overlay";
import { Button, Card, Field, Heading, Label, Line, MakeSteps, Pair, PickField, Row, Screen, Segment } from "../../components/ui";
import { dealToForm, formAmounts, formatPhone, formErrors, type EstimateForm } from "../../features/estimate/form";
import { ItemSheet, type ItemTarget } from "../../features/estimate/ItemSheet";
import { longDate, workLabel } from "../../lib/deal/date";
import { formatWon } from "../../lib/deal/deal";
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

// 6 견적서 작성, 6-b 나가기 확인, 9-d 발송 후 수정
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
  const say = useApp((s) => s.say);
  const business = useApp((s) => s.business);
  const prices = useApp((s) => s.prices);
  const [first] = useState(() => JSON.stringify(form));
  const [item, setItem] = useState<ItemTarget>(null);
  const [tried, setTried] = useState(false);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const [done, setDone] = useState(false);
  const next = useRef<(() => void) | null>(null);
  const workDate = useOpen();
  const dueDate = useOpen();
  const priceList = useOpen();

  const errors = tried ? formErrors(form) : null;
  const amounts = formAmounts(form);
  const dirty = form.dealId === null || JSON.stringify(form) !== first;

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
    setTried(true);
    if (formErrors(form)) return say("빠진 칸이 있어요. 확인해 주세요");
    go(() => {
      const id = saveForm();
      if (sent) router.dismissTo(`/deal/${id}?tell=1`);
      else router.replace(`/estimate/${id}/preview`);
    });
  };
  const keep = () => {
    setLeaving(null);
    go(() => {
      saveForm();
      say("임시 저장했어요");
      router.dismissTo("/list");
    });
  };
  const discard = () => {
    const move = leaving;
    setLeaving(null);
    go(() => {
      patch({ form: null });
      move?.();
    });
  };

  return (
    <Screen
      title="견적서 작성"
      left="back"
      onLeft={() => (dirty ? setLeaving(() => () => router.dismissTo(sent ? `/deal/${form.dealId}` : "/new")) : go(() => (patch({ form: null }), router.back())))}
      right={sent ? undefined : { label: "임시 저장", onPress: keep }}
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
        <Field label="고객 이름" need="필수" placeholder="예) 김민수" value={form.customerName} error={errors?.customerName} onChangeText={(customerName) => editForm({ customerName })} />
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
        <Field label="주소" need="선택" placeholder="작업할 곳의 주소" value={form.address} onChangeText={(address) => editForm({ address })} />
      </Card>

      <Card>
        <Heading>작업 정보</Heading>
        <Field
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
            className="min-h-[60px] flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-2.5 active:bg-neutral-200"
            accessibilityRole="button"
            accessibilityHint="품목 고치기"
            onPress={() => setItem({ index: i })}
          >
            <View className="flex-1 gap-0.5">
              <Text className="text-[15px] font-bold text-neutral-900">{line.name || "품목 이름 없음"}</Text>
              <Text className="text-[13px] text-neutral-600">
                {line.quantity} × {line.unitPrice === null ? "금액 없음" : formatWon(line.unitPrice)}
              </Text>
            </View>
            <Text className="text-[15px] font-bold text-neutral-900">{line.unitPrice === null ? "금액 입력" : formatWon(line.quantity * line.unitPrice)}</Text>
            <Text className="text-lg text-neutral-500">›</Text>
          </Pressable>
        ))}
        {errors?.lines ? <Text className="text-[13px] font-semibold text-neutral-900">{errors.lines}</Text> : null}
        <Pair>
          <Button small kind="plain" label="+ 품목 추가" onPress={() => setItem({ index: null })} />
          <Button small kind="plain" label="저장된 단가에서 추가" onPress={priceList.show} />
        </Pair>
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
        <Heading right="선택">입금 예정일</Heading>
        <PickField
          value={form.dueDate ? `${longDate(form.dueDate)}${form.dueDate === form.workDate ? " · 작업 당일" : ""}` : ""}
          placeholder="날짜 선택"
          onPress={dueDate.show}
        />
        <Text className="text-[13px] text-neutral-600">받을 돈 목록에서 D-day로 알려 드려요</Text>
      </Card>

      <Card>
        <Heading right="선택">고객에게 전달할 내용</Heading>
        <Field placeholder="예) 주차 공간이 있으면 미리 알려 주세요" multiline value={form.note} onChangeText={(note) => editForm({ note })} />
      </Card>

      <Pressable className="active:opacity-60" accessibilityRole="button" onPress={() => router.push("/business")}>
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
      <Sheet open={priceList.open} onClose={priceList.hide} title="저장된 단가">
        {prices.length === 0 ? (
          <Text className="text-[15px] leading-6 text-neutral-600">아직 저장한 단가가 없어요. 품목을 넣을 때 ‘이 단가를 저장해 다음에도 쓰기’를 켜 주세요.</Text>
        ) : null}
        {prices.map((p) => (
          <Pressable
            key={p.name}
            className="min-h-[56px] flex-row items-center justify-between gap-3 rounded-xl border border-neutral-300 px-4 active:bg-neutral-100"
            accessibilityRole="button"
            onPress={() => {
              editForm({ lines: [...form.lines, { name: p.name, quantity: 1, unitPrice: p.unitPrice }] });
              priceList.hide();
            }}
          >
            <Text className="flex-1 text-[15px] font-semibold text-neutral-900">{p.name}</Text>
            <Text className="text-[15px] font-bold text-neutral-900">{formatWon(p.unitPrice)}</Text>
          </Pressable>
        ))}
      </Sheet>
      <DateSheet
        open={workDate.open}
        onClose={workDate.hide}
        title="작업 일시"
        withTime
        date={form.workDate}
        time={form.workTime}
        clearLabel="날짜 지우기"
        onSave={(date, time) => editForm({ workDate: date, workTime: time, dueDate: form.dueDate === form.workDate ? date : form.dueDate })}
      />
      <DateSheet
        open={dueDate.open}
        onClose={dueDate.hide}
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
        text={sent ? "지금 나가면 고친 내용이 사라져요." : "지금 나가면 작성한 내용이 사라져요.\n임시 저장하면 견적 목록에서 이어서 쓸 수 있어요."}
      >
        {sent ? null : <Button label="임시 저장하고 나가기" onPress={keep} />}
        <Button label="저장하지 않고 나가기" kind="plain" onPress={discard} />
        <Button label="계속 쓰기" kind="soft" onPress={() => setLeaving(null)} />
      </Dialog>
    </Screen>
  );
}
