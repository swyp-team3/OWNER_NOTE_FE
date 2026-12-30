import { Redirect, router, useFocusEffect, useLocalSearchParams, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, View, type TextInput } from "react-native";
import { Text } from "../../components/text";
import { DateSheet } from "../../components/calendar";
import { COLOR, Icon } from "../../components/icon";
import { useOpen, LeaveDialog } from "../../components/overlay";
import { Button, Chips, ErrorText, Field, goBack, Label, Line, MakeSteps, Screen, Segment } from "../../components/ui";
import { useToday } from "../../components/useToday";
import { dealToForm, depositSplit, formAmounts, formErrors, readWon, VAT_ITEMS, VAT_LABEL, type EstimateForm } from "../../features/estimate/form";
import { CUSTOMER_TYPES, CustomerSheet, NoteSheet, WorkSheet } from "../../features/estimate/InfoSheets";
import { ItemSheet, type ItemTarget } from "../../features/estimate/ItemSheet";
import { BottomBar, Panel } from "../../features/estimate/parts";
import { longDate, workLabel } from "../../lib/deal/date";
import { formatNumber, formatWon, type Deposit } from "../../lib/deal/deal";
import { lineAmount, sharedVat } from "../../lib/quote/calculateQuote";
import { useApp, useDeal } from "../../store/useApp";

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
  // 저장한 거래를 열면 그 내용으로 칸을 채운다. 뒤에 깔려 있을 때는 채우지 않는다. 앞에서 쓰는 새 견적을 덮기 때문이다.
  const ready = id ? form?.dealId === id : form !== null;
  useFocusEffect(
    useCallback(() => {
      if (deal && !ready) patch({ form: dealToForm(deal) });
    }, [deal, ready, patch]),
  );
  if (id && !deal) return <Redirect href="/list" />;
  if (!id && !form) return <Redirect href="/new" />;
  return form && ready ? <Editor key={id ?? "new"} form={form} sent={deal !== undefined && deal.stage !== "draft"} /> : null;
}

function Editor({ form, sent }: { form: EstimateForm; sent: boolean }) {
  const navigation = useNavigation();
  const editForm = useApp((s) => s.editForm);
  const saveForm = useApp((s) => s.saveForm);
  const patch = useApp((s) => s.patch);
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
  const customerInfo = useOpen();
  const workInfo = useOpen();
  const note = useOpen();
  const dueDate = useOpen();
  const depositInput = useRef<TextInput>(null);

  const errors = tried ? formErrors(form) : null;
  const amounts = formAmounts(form);
  const vat = sharedVat(form.lines, form.vatMode);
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
      const empty = form.lines.findIndex((line) => !line.name.trim() || line.unitPrice === null);
      const sums = form.lines.map((line) => line.quantity * (line.unitPrice ?? 0));
      const bad = empty < 0 ? sums.indexOf(Math.max(...sums)) : empty; // 빈칸이 없으면 금액이 너무 큰 것이다
      if (found.title) workInfo.show();
      else if (found.lines) setItem({ index: bad < 0 ? null : bad, check: true });
      else depositInput.current?.focus();
      return;
    }
    // 정리 결과 확인에서 나갔다가 이어 쓰면 오전·오후를 아직 고르지 않은 채로 온다.
    if (form.vagueTime) {
      say(`작업 시간 ${form.vagueTime}이 오전인지 오후인지 골라 주세요`);
      workInfo.show();
      return;
    }
    go(() => {
      const id = saveForm();
      if (sent) router.dismissTo(`/deal/${id}?tell=1`);
      else router.replace(`/estimate/${id}/preview`);
    });
  };
  const leave = () => {
    const move = leaving;
    setLeaving(null);
    go(() => {
      move?.();
      if (sent) patch({ form: null });
      else useApp.getState().keepDraft();
    });
  };

  const customer = [form.customerName || (form.customerType === "business" && form.company) || "고객님", CUSTOMER_TYPES.find(({ key }) => key === form.customerType)?.label].join(" · ");
  const known = form.customerName || form.company || form.phone || form.address;
  const work = workLabel(form.workDate, form.workTime, true);

  const contact = [form.customerType === "business" && form.customerName && form.company, form.phone, form.address].filter(Boolean).join("\n");

  return (
    <Screen
      title="견적서 작성"
      page="make"
      smallTitle
      look="make"
      left="back"
      onLeft={() => (dirty ? setLeaving(() => () => (sent ? router.dismissTo(`/deal/${form.dealId}`) : goBack("/new"))) : go(() => (patch({ form: null }), router.back())))}
      footer={
        <BottomBar>
          <View className="flex-row items-center gap-4">
            <Text className="flex-1 text-xl font-semibold text-neutral-950" accessibilityLabel={`합계 ${amounts ? formatWon(amounts.total) : "계산할 수 없음"}`}>
              {amounts ? formatWon(amounts.total) : "계산할 수 없음"}
            </Text>
            <View className="w-[176px]">
              <Button label={sent ? "수정 내용 저장" : "미리보기"} onPress={save} />
            </View>
          </View>
        </BottomBar>
      }
    >
      <View className="-mb-2 gap-3">
        {sent ? null : <MakeSteps now={2} />}
        <Panel className="px-4 py-1">
          <Summary label="고객" title={known ? customer : ""} empty="고객 정보 입력" onPress={customerInfo.show}>
            {contact ? <Text className="text-sm text-neutral-600">{contact}</Text> : null}
          </Summary>
          <Line />
          <Summary label="작업" title={form.title} empty="견적 제목 입력" onPress={workInfo.show}>
            <Text className="text-sm text-neutral-600">{work || "작업 일시 미정"}</Text>
            {errors?.title ? <ErrorText text={errors.title} /> : null}
          </Summary>
        </Panel>

        <Panel>
          <View className="flex-row items-center justify-between">
            <Title text="견적 품목" note={`${form.lines.length}개`} />
            <Pressable className="-my-3 -mr-2 min-h-[44px] flex-row items-center gap-1 px-2 active:opacity-50" accessibilityRole="button" accessibilityLabel="품목 추가" onPress={() => setItem({ index: null })}>
              <Icon name="plus" size={16} color={COLOR.main} />
              <Text className="text-sm font-medium text-main">품목 추가</Text>
            </Pressable>
          </View>
          <View>
            {form.lines.map((line, i) => (
              <Fragment key={i}>
                {i ? <Line /> : null}
                <Pressable className="flex-row items-center gap-2 py-2 active:opacity-50" accessibilityRole="button" accessibilityHint="품목 고치기" onPress={() => setItem({ index: i })}>
                  <View className="flex-1 gap-0.5">
                    <Text className={`text-base ${tried && !line.name.trim() ? "text-danger" : "text-neutral-950"}`}>{line.name || "품목 이름 없음"}</Text>
                    <Text className="text-xs text-neutral-600">
                      {line.quantity}
                      {line.unit} × {line.unitPrice === null ? "금액 없음" : formatWon(line.unitPrice)}
                      {vat ? "" : ` · 부가세 ${VAT_LABEL[line.vatMode ?? form.vatMode]}`}
                    </Text>
                  </View>
                  <Text className={`text-base font-semibold ${tried && line.unitPrice === null ? "text-danger" : "text-neutral-950"}`}>
                    {line.unitPrice === null ? "금액 입력" : formatWon(lineAmount({ ...line, unitPrice: line.unitPrice }))}
                  </Text>
                  <Icon name="chevron-right" size={16} color={COLOR.gray} />
                </Pressable>
              </Fragment>
            ))}
          </View>
          {errors?.lines ? <ErrorText text={errors.lines} /> : null}
          <Line />
          <View className="gap-1.5">
            <Label plain text="부가세" />
            <Segment items={VAT_ITEMS} value={vat} onChange={(vatMode) => editForm({ vatMode, lines: form.lines.map(({ vatMode: _, ...line }) => line) })} />
            <Text className="text-xs text-neutral-600">{vat ? "품목마다 다르면 품목을 눌러 바꿀 수 있어요" : "품목마다 달라요. 여기서 고르면 모든 품목에 똑같이 적용돼요"}</Text>
          </View>
          {amounts ? (
            <>
              <View className="gap-1">
                <Sum label="공급가액" amount={amounts.supply} />
                {vat === "none" ? null : <Sum label="부가세 (10%)" amount={amounts.vat} />}
              </View>
              <View className="h-px bg-neutral-950" />
              <View className="flex-row flex-wrap items-center justify-between gap-x-4">
                <Text className="text-base font-semibold text-neutral-950">최종 견적 금액</Text>
                <Text className="text-2xl font-semibold text-main">{formatWon(amounts.total)}</Text>
              </View>
            </>
          ) : (
            <Text className="text-base text-neutral-950">금액이 너무 커서 계산할 수 없어요</Text>
          )}
        </Panel>

        <Panel>
          <Title text="돈 받는 방법" note="선택" />
          <View className="gap-2">
            <Label plain text="계약금" />
            <Chips line items={DEPOSITS} value={form.deposit.kind} onChange={(kind) => editForm({ deposit: { ...form.deposit, kind } })} />
          </View>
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
            <View className="gap-2">
              <Money label="작업 전 계약금" amount={split.before} />
              <Money label="작업 후 잔금" amount={split.after} />
            </View>
          ) : form.deposit.kind === "none" && amounts ? (
            <Money label="작업 후 받을 금액" amount={amounts.total} />
          ) : null}
          <Line />
          <Pressable
            className="min-h-[44px] flex-row items-center justify-between gap-3 active:opacity-50"
            accessibilityRole="button"
            accessibilityLabel={`입금 예정일 ${form.dueDate ? `${longDate(form.dueDate)} 변경` : "미정 입력"}`}
            onPress={dueDate.show}
          >
            <View className="flex-1 gap-0.5">
              <Text className="text-sm text-neutral-700">입금 예정일</Text>
              <Text className={`text-base font-medium ${form.dueDate ? "text-neutral-950" : "text-neutral-500"}`}>
                {form.dueDate ? `${longDate(form.dueDate)}${form.dueDate === form.workDate ? " · 작업 당일" : ""}` : "미정"}
              </Text>
            </View>
            <Text className="text-sm font-medium text-neutral-700">{form.dueDate ? "변경" : "입력"}</Text>
          </Pressable>
        </Panel>

        <Panel className="px-4 py-1">
          <Brief label="고객에게 전달할 내용" text={form.note.trim()} empty="선택 · 비고에 넣을 말이 있으면 써 주세요" onPress={note.show} />
          <Line />
          <Brief
            label="내 정보"
            text={business ? `${business.name} · ${business.bank} ${business.account}` : ""}
            empty="견적서를 보내기 전에 입력해 주세요"
            onPress={() => router.push("/business?mode=quote")}
          />
        </Panel>
      </View>

      <CustomerSheet open={customerInfo.open} onClose={customerInfo.hide} form={form} />
      <WorkSheet open={workInfo.open} onClose={workInfo.hide} form={form} error={errors?.title} />
      <NoteSheet open={note.open} onClose={note.hide} form={form} />
      <ItemSheet target={item} onClose={() => setItem(null)} />
      <DateSheet
        open={dueDate.open}
        onClose={dueDate.hide}
        min={today}
        title="입금 예정일"
        date={form.dueDate}
        clearLabel="예정일 지우기"
        onSave={(date) => editForm({ dueDate: date })}
      />
      <LeaveDialog
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        onLeave={leave}
        title={sent ? "수정을 그만할까요?" : "작성을 잠시 멈출까요?"}
        text={sent ? "지금 나가면 고친 내용이 사라져요." : "쓴 내용은 자동으로 저장돼요.\n견적 목록에서 이어서 쓸 수 있어요."}
      />
    </Screen>
  );
}

const Title = ({ text, note }: { text: string; note: string }) => (
  <View className="flex-row items-center gap-1" accessible accessibilityRole="header" accessibilityLabel={`${text} ${note}`}>
    <Text className="text-base font-semibold text-neutral-950">{text}</Text>
    <Text className="text-sm text-neutral-600">{note}</Text>
  </View>
);

const Sum = ({ label, amount }: { label: string; amount: number }) => (
  <View className="flex-row items-center justify-between gap-4">
    <Text className="text-sm text-neutral-600">{label}</Text>
    <Text className="shrink text-right text-sm text-neutral-600">{formatWon(amount)}</Text>
  </View>
);

const Money = ({ label, amount }: { label: string; amount: number }) => (
  <View className="flex-row items-center justify-between gap-4">
    <Text className="text-sm text-neutral-700">{label}</Text>
    <Text className="shrink text-right text-base font-semibold text-neutral-950">{formatWon(amount)}</Text>
  </View>
);

function Summary({ label, title, empty, onPress, children }: { label: string; title: string; empty: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable className="flex-row items-center gap-2 py-3 active:opacity-50" accessibilityRole="button" accessibilityHint={`${label} 정보 고치기`} onPress={onPress}>
      <View className="flex-1 gap-0.5">
        <Text className="text-xs text-neutral-600">{label}</Text>
        <Text className={`text-lg font-semibold ${title ? "text-neutral-950" : "text-neutral-500"}`}>{title || empty}</Text>
        {children}
      </View>
      <Icon name="chevron-right" size={16} color={COLOR.gray} />
    </Pressable>
  );
}

function Brief({ label, text, empty, onPress }: { label: string; text: string; empty: string; onPress: () => void }) {
  return (
    <Pressable className="flex-row items-center gap-2 py-3 active:opacity-50" accessibilityRole="button" onPress={onPress}>
      <View className="flex-1 gap-0.5">
        <Text className="text-xs text-neutral-600">{label}</Text>
        <Text className={`text-sm ${text ? "text-neutral-700" : "text-neutral-500"}`} numberOfLines={1}>
          {text || empty}
        </Text>
      </View>
      <Icon name="chevron-right" size={16} color={COLOR.gray} />
    </Pressable>
  );
}
