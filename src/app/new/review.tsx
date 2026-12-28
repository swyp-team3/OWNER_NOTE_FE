import { Redirect, router, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { DateSheet } from "../../components/calendar";
import { Dialog, LeaveDialog, Sheet, useOpen } from "../../components/overlay";
import { useToday } from "../../components/useToday";
import { Button, Card, Field, Line, MakeSteps, Pair, Row, Screen } from "../../components/ui";
import { ItemSheet, type ItemTarget } from "../../features/estimate/ItemSheet";
import { followDue, formatPhone } from "../../features/estimate/form";
import { nextToWrite } from "../../features/estimate/organize";
import { bothTimes, workLabel } from "../../lib/deal/date";
import { formatWon } from "../../lib/deal/deal";
import { lineAmount } from "../../lib/quote/calculateQuote";
import { useApp } from "../../store/useApp";

type TextKey = "customerName" | "phone" | "address";
const LABEL: Record<TextKey, string> = { customerName: "고객", phone: "연락처", address: "주소" };

// 4 말한 내용 확인, 4-a 붙여넣은 글 확인
export default function Review() {
  const form = useApp((s) => s.form);
  const heard = useApp((s) => s.heard);
  const pasted = useApp((s) => s.pasted);
  const editForm = useApp((s) => s.editForm);
  const [editing, setEditing] = useState<TextKey | null>(null);
  const [value, setValue] = useState("");
  const [item, setItem] = useState<ItemTarget>(null);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const date = useOpen();
  const words = useOpen();
  const redo = useOpen();
  const [first] = useState(() => JSON.stringify(form));
  const today = useToday();
  const navigation = useNavigation();
  // 다시 말하기와 견적서 만들기는 화면을 바꾸는 이동이라 묻지 않는다.
  usePreventRemove(form !== null, ({ data }) => {
    const move = () => navigation.dispatch(data.action);
    if (["GO_BACK", "POP", "RESET"].includes(data.action.type)) setLeaving(() => move);
    else move();
  });
  if (!form) return <Redirect href="/new" />;

  const sum = form.lines.reduce((n, l) => n + lineAmount({ ...l, unitPrice: l.unitPrice ?? 0 }), 0);
  const again = () => router.replace(pasted ? "/new/paste" : "/new/voice");
  const againLabel = pasted ? "다시 붙여넣기" : "다시 말하기";
  const field = (key: TextKey) => (
    <Slot
      label={LABEL[key]}
      value={form[key]}
      onPress={() => {
        setValue(form[key]);
        setEditing(key);
      }}
    />
  );

  return (
    <Screen
      title="정리 결과 확인"
      left="close"
      onLeft={() => setLeaving(() => () => router.dismissTo("/"))}
      guard={(go) => setLeaving(() => go)}
      tab="new"
      footer={
        <Pair>
          <Button label={againLabel} kind="plain" onPress={() => (JSON.stringify(form) === first ? again() : redo.show())} />
          <Button
            label="견적서 만들기"
            onPress={() => {
              const next = nextToWrite();
              router.replace(next === "/estimate/edit" ? next : "/business?mode=first&from=review");
            }}
          />
        </Pair>
      }
    >
      <MakeSteps now={1} />
      <Card soft>
        <Text className="text-[15px] font-bold text-neutral-900">자동으로 정리한 초안이에요</Text>
        <Text className="text-sm leading-6 text-neutral-700">
          틀린 곳이 있으면 눌러서 고쳐 주세요. {pasted ? "글에 없는" : "말하지 않은"} 내용은 비워 두었어요. 지금은 AI를 연결하기 전이라 간단한 규칙으로 나눴어요.
        </Text>
        <Pressable className="min-h-[44px] justify-center self-start active:opacity-50" accessibilityRole="button" onPress={words.show}>
          <Text className="text-sm font-bold text-neutral-900">{pasted ? "붙여넣은 글 보기 ›" : "말한 내용 보기 ›"}</Text>
        </Pressable>
      </Card>
      {field("customerName")}
      {field("phone")}
      <View className="gap-2">
        <Slot label="작업 일시" value={[workLabel(form.workDate, form.workTime, true), form.vagueTime].filter(Boolean).join(" ")} onPress={date.show} />
        {form.vagueTime ? (
          <Pressable className="min-h-[44px] justify-center self-start rounded-xl bg-neutral-900 px-4 active:opacity-70" accessibilityRole="button" onPress={date.show}>
            <View className="absolute left-7 top-[-5px] h-3 w-3 rotate-45 bg-neutral-900" />
            <Text className="text-sm text-white">오전인지 오후인지 알 수 없어요. 눌러서 골라 주세요</Text>
          </Pressable>
        ) : null}
      </View>
      {field("address")}
      <Card>
        <Text className="text-[13px] text-neutral-600">작업 · 수량 · 금액</Text>
        {form.lines.map((line, i) => (
          <Pressable key={i} className="min-h-[48px] flex-row items-center justify-between gap-3 active:opacity-60" accessibilityRole="button" onPress={() => setItem({ index: i })}>
            <View className="flex-1 gap-0.5">
              <Text className="text-base font-bold text-neutral-900">{line.name || "작업 이름 없음"}</Text>
              <Text className="text-[13px] text-neutral-600">
                {line.quantity}
                {line.unit} × {line.unitPrice === null ? "금액 없음" : formatWon(line.unitPrice)}
              </Text>
            </View>
            <Text className="text-base font-bold text-neutral-900">{line.unitPrice === null ? "입력" : formatWon(lineAmount({ ...line, unitPrice: line.unitPrice }))}</Text>
            <Text className="text-sm text-neutral-700">수정</Text>
          </Pressable>
        ))}
        {form.lines.length === 0 ? <Button small kind="plain" label="+ 품목 추가" onPress={() => setItem({ index: null })} /> : null}
        <Line />
        <Row label={pasted ? "금액 합계" : "말한 금액 합계"} value={formatWon(sum)} />
      </Card>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing ? LABEL[editing] : ""}>
        <Field
          placeholder={editing ? LABEL[editing] : ""}
          keyboardType={editing === "phone" ? "phone-pad" : "default"}
          autoFocus
          value={value}
          onChangeText={(v) => setValue(editing === "phone" ? formatPhone(v) : v)}
        />
        <Button
          label="저장"
          onPress={() => {
            editForm({ [editing!]: value.trim() });
            setEditing(null);
          }}
        />
      </Sheet>
      <Sheet open={words.open} onClose={words.hide} title={pasted ? "붙여넣은 글" : "말한 내용"}>
        <Card soft>
          <Text className="text-base leading-7 text-neutral-900">{heard}</Text>
        </Card>
        <Button label="닫기" kind="plain" onPress={words.hide} />
      </Sheet>
      <DateSheet
        open={date.open}
        onClose={date.hide}
        title="작업 일시"
        withTime
        date={form.workDate}
        time={form.workTime}
        picks={form.vagueTime ? bothTimes(form.vagueTime) : undefined}
        clearLabel="날짜 지우기"
        onSave={(workDate, workTime) => editForm({ workDate, workTime, vagueTime: null, dueDate: followDue(form.dueDate, form.workDate, workDate, today) })}
      />
      <ItemSheet target={item} onClose={() => setItem(null)} />
      <Dialog open={redo.open} onClose={redo.hide} title="고친 내용이 사라져요" text={`${againLabel}를 누르면 지금 고친 내용이 지워지고 처음부터 다시 정리해요.`}>
        <Pair>
          <Button label="취소" kind="plain" onPress={redo.hide} />
          <Button
            label={againLabel}
            onPress={() => {
              redo.hide();
              again();
            }}
          />
        </Pair>
      </Dialog>
      <LeaveDialog
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        onLeave={() => {
          setLeaving(null);
          leaving?.();
        }}
        text="지금 나가면 정리한 내용이 사라져요."
      />
    </Screen>
  );
}

function Slot({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  const empty = useApp((s) => s.pasted) ? "글에 없어요" : "말하지 않았어요";
  return (
    <Pressable
      className={`min-h-[68px] flex-row items-center justify-between gap-3 rounded-2xl border px-4 py-3 active:bg-neutral-100 ${value ? "border-neutral-300" : "border-dashed border-neutral-400"}`}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value || empty} ${value ? "수정" : "입력"}`}
      onPress={onPress}
    >
      <View className="flex-1 gap-0.5">
        <Text className="text-[13px] text-neutral-600">{label}</Text>
        <Text className={`text-base ${value ? "font-semibold text-neutral-900" : "text-neutral-600"}`}>{value || empty}</Text>
      </View>
      <Text className="text-sm text-neutral-700">{value ? "수정" : "입력"}</Text>
    </Pressable>
  );
}
