import { Redirect, router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { DateSheet } from "../../components/calendar";
import { Dialog, Sheet, useOpen } from "../../components/overlay";
import { Badge, Button, Card, Field, Line, MakeSteps, Pair, Row, Screen } from "../../components/ui";
import { ItemSheet, type ItemTarget } from "../../features/estimate/ItemSheet";
import { formatPhone, savedPriceOf } from "../../features/estimate/form";
import { workLabel } from "../../lib/deal/date";
import { formatWon } from "../../lib/deal/deal";
import { useApp } from "../../store/useApp";

type TextKey = "customerName" | "phone" | "address";
const LABEL: Record<TextKey, string> = { customerName: "고객", phone: "연락처", address: "주소" };

// 4 정리 결과 확인
export default function Review() {
  const form = useApp((s) => s.form);
  const heard = useApp((s) => s.heard);
  const pasted = useApp((s) => s.pasted);
  const asked = useApp((s) => s.businessAsked);
  const prices = useApp((s) => s.prices);
  const editForm = useApp((s) => s.editForm);
  const [editing, setEditing] = useState<TextKey | null>(null);
  const [value, setValue] = useState("");
  const [item, setItem] = useState<ItemTarget>(null);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const date = useOpen();
  const words = useOpen();
  if (!form) return <Redirect href="/new" />;

  const sum = form.lines.reduce((n, l) => n + l.quantity * (l.unitPrice ?? 0), 0);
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
          <Button label={pasted ? "다시 붙여넣기" : "다시 말하기"} kind="plain" onPress={() => router.replace(pasted ? "/new/paste" : "/new/voice")} />
          <Button label="견적서 만들기" onPress={() => router.replace(asked ? "/estimate/edit" : "/business?first=1")} />
        </Pair>
      }
    >
      <MakeSteps now={1} />
      <Card soft>
        <Text className="text-[15px] font-bold text-neutral-900">자동으로 정리한 초안이에요</Text>
        <Text className="text-sm leading-6 text-neutral-700">
          틀린 곳이 있으면 눌러서 고쳐 주세요. {pasted ? "글에 없는" : "말하지 않은"} 내용은 비워 두었어요. 지금은 AI를 연결하기 전이라 간단한 규칙으로 나눴어요.
        </Text>
        <Pressable className="min-h-[36px] justify-center self-start active:opacity-50" accessibilityRole="button" onPress={words.show}>
          <Text className="text-sm font-bold text-neutral-900">{pasted ? "붙여넣은 글 보기 ›" : "말한 내용 보기 ›"}</Text>
        </Pressable>
      </Card>
      {field("customerName")}
      {field("phone")}
      <Slot label="작업 일시" value={workLabel(form.workDate, form.workTime, true)} onPress={date.show} />
      {field("address")}
      <Card>
        <Text className="text-[13px] text-neutral-600">작업 · 수량 · 금액</Text>
        {form.lines.map((line, i) => (
          <Pressable key={i} className="min-h-[48px] flex-row items-center justify-between gap-3 active:opacity-60" accessibilityRole="button" onPress={() => setItem({ index: i })}>
            <View className="flex-1 gap-0.5">
              <Text className="text-base font-bold text-neutral-900">{line.name || "작업 이름 없음"}</Text>
              <Text className="text-[13px] text-neutral-600">
                {line.quantity} × {line.unitPrice === null ? "금액 없음" : formatWon(line.unitPrice)}
              </Text>
              {form.spokenAmount === null && line.unitPrice !== null && savedPriceOf(line.name, prices)?.unitPrice === line.unitPrice ? (
                <Badge text={`저장된 단가 ${formatWon(line.unitPrice)} 적용`} />
              ) : null}
            </View>
            <Text className="text-base font-bold text-neutral-900">{line.unitPrice === null ? "입력" : formatWon(line.quantity * line.unitPrice)}</Text>
            <Text className="text-sm text-neutral-700">수정</Text>
          </Pressable>
        ))}
        {form.lines.length === 0 ? <Button small kind="plain" label="+ 품목 추가" onPress={() => setItem({ index: null })} /> : null}
        {sum ? (
          <>
            <Line />
            <Row label={form.spokenAmount === null ? "금액 합계" : pasted ? "적힌 금액 합계" : "말한 금액 합계"} value={formatWon(sum)} />
          </>
        ) : null}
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
        clearLabel="날짜 지우기"
        onSave={(workDate, workTime) => editForm({ workDate, workTime, dueDate: form.dueDate === form.workDate ? workDate : form.dueDate })}
      />
      <ItemSheet target={item} onClose={() => setItem(null)} />
      <Dialog open={leaving !== null} onClose={() => setLeaving(null)} title="작성을 그만할까요?" text="지금 나가면 정리한 내용이 사라져요.">
        <Pair>
          <Button label="계속 쓰기" kind="plain" onPress={() => setLeaving(null)} />
          <Button
            label="나가기"
            onPress={() => {
              setLeaving(null);
              leaving?.();
            }}
          />
        </Pair>
      </Dialog>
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
