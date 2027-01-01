import { Redirect, router, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Art } from "../../components/art";
import { COLOR, Icon, SHADOW } from "../../components/icon";
import { Text } from "../../components/text";
import { DateSheet } from "../../components/calendar";
import { Dialog, LeaveDialog, Sheet, useOpen } from "../../components/overlay";
import { useToday } from "../../components/useToday";
import { Button, Card, Field, Line, MakeSteps, Pair, PickField, Screen } from "../../components/ui";
import { ItemSheet, type ItemTarget } from "../../features/estimate/ItemSheet";
import { followDue, formatPhone, MAX_LENGTH } from "../../features/estimate/form";
import { nextToWrite } from "../../features/estimate/organize";
import { bothTimes, timeLabel, workLabel } from "../../lib/deal/date";
import { formatWon } from "../../lib/deal/deal";
import { lineAmount } from "../../lib/quote/calculateQuote";
import { useApp } from "../../store/useApp";
import { CtaBack } from "./voice";

const BOX = "gap-4 rounded-xl bg-white p-4";

// 4 말한 내용 확인, 4-a 붙여넣은 글 확인
export default function Review() {
  const form = useApp((s) => s.form);
  const heard = useApp((s) => s.heard);
  const pasted = useApp((s) => s.pasted);
  const editForm = useApp((s) => s.editForm);
  const [item, setItem] = useState<ItemTarget>(null);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const date = useOpen();
  const words = useOpen();
  const redo = useOpen();
  const half = useOpen();
  const first = useApp((s) => s.organized);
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
  const make = () => {
    const next = nextToWrite();
    router.replace(next === "/estimate/edit" ? next : "/business?mode=first&from=review");
  };
  const pickHalf = (i: 0 | 1) => {
    const workTime = bothTimes(form.vagueTime ?? "0:00")[i];
    return (
      <Button
        label={timeLabel(workTime)}
        onPress={() => {
          half.hide();
          editForm({ workTime, vagueTime: null });
          make();
        }}
      />
    );
  };
  const missing = [
    !form.customerName.trim() && "이름",
    !form.phone.trim() && "연락처",
    !form.workDate ? "작업 일시" : form.vagueTime && "오전·오후",
    !form.address.trim() && "주소",
    !form.lines.length ? "품목" : form.lines.some((l) => l.unitPrice === null) && "금액",
  ].filter((name): name is string => Boolean(name));
  const [title, text] =
    missing.length === 0
      ? ["필요한 내용이 모두 있어요", "틀린 곳이 있으면 눌러서 고쳐 주세요"]
      : missing.length === 1
        ? [missing[0] === "금액" ? "금액만 채우면 돼요" : `${missing[0]}만 비어 있어요`, `나머지는 ${pasted ? "글" : "말한 내용"}에서 찾아 넣었어요`]
        : [`빈칸이 ${missing.length}곳 있어요`, `${missing.join(", ")} 칸을 채워 주세요`];
  const field = (key: "customerName" | "phone" | "address") => ({
    value: form[key],
    onChangeText: (value: string) => editForm({ [key]: key === "phone" ? formatPhone(value) : value.replace(/\n/g, " ") }),
    onBlur: () => editForm({ [key]: form[key].trim() }),
  });

  return (
    <Screen
      title="정리 결과 확인"
      page="make"
      smallTitle
      look="check"
      left="close"
      onLeft={() => setLeaving(() => () => router.dismissTo("/"))}
      footer={
        <View className="-mt-4 flex-row gap-2 pt-4">
          <CtaBack line />
          <View className={pasted ? "w-[8.5rem]" : "w-[7.5rem]"}>
            <Button label={againLabel} kind="plain" onPress={() => (JSON.stringify(form) === first ? again() : redo.show())} />
          </View>
          <View className="flex-1">
            <Button label="견적서 만들기" onPress={form.vagueTime ? half.show : make} />
          </View>
        </View>
      }
    >
      <View className="-mb-2 gap-4">
        <MakeSteps now={1} />
        <View className="flex-row items-center gap-3 rounded-xl bg-white p-4" style={SHADOW.card}>
          <View className="h-[3.25rem] w-[3.25rem] items-center justify-center rounded-xl bg-main-soft">
            <Art name="quote" size={36} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-base font-semibold text-neutral-950">{title}</Text>
            <Text className="text-sm text-neutral-700">{text}</Text>
            <Pressable className="flex-row items-center gap-0.5 self-start pt-1 active:opacity-50" accessibilityRole="button" hitSlop={{ top: 4, bottom: 16, right: 16 }} onPress={words.show}>
              <Text className="text-sm font-medium text-neutral-950">{pasted ? "붙여넣은 글 보기" : "말한 내용 보기"}</Text>
              <Icon name="chevron-right" size={16} color={COLOR.ink} />
            </Pressable>
          </View>
        </View>
        <View className={BOX} style={SHADOW.card}>
          <Text className="text-base font-semibold text-neutral-950" accessibilityRole="header">
            고객 정보
          </Text>
          <Field label="이름" placeholder="이름을 입력해 주세요" maxLength={MAX_LENGTH.name} {...field("customerName")} />
          <Field label="연락처" placeholder="연락처를 입력해 주세요" maxLength={MAX_LENGTH.phone} keyboardType="phone-pad" {...field("phone")} />
          <PickField
            label="작업 일시"
            value={[workLabel(form.workDate, form.workTime, true), form.vagueTime].filter(Boolean).join(" ")}
            placeholder="날짜를 선택해 주세요"
            onPress={date.show}
          />
          {form.vagueTime ? (
            <Pressable className="min-h-[2.75rem] justify-center self-start rounded-lg bg-neutral-800 px-4 py-2 active:opacity-70" accessibilityRole="button" onPress={date.show}>
              <View className="absolute left-7 top-[-0.3125rem] h-3 w-3 rotate-45 bg-neutral-800" />
              <Text className="text-sm text-white">오전인지 오후인지 알 수 없어요. 눌러서 골라 주세요</Text>
            </Pressable>
          ) : null}
          <Field label="주소" placeholder="주소를 입력해 주세요" maxLength={MAX_LENGTH.address} multiline className="min-h-[4.375rem] min-w-0 flex-1 px-0 py-[0.6875rem] text-base text-neutral-950" {...field("address")} />
        </View>
        <View className={BOX} style={SHADOW.card}>
          <View className="flex-row items-center gap-1" accessible accessibilityRole="header" accessibilityLabel={`견적 품목 ${form.lines.length}개`}>
            <Text className="text-base font-semibold text-neutral-950">견적 품목</Text>
            <Text className="text-sm text-neutral-600">{form.lines.length}개</Text>
          </View>
          {form.lines.length ? (
            <View className="gap-2">
              {form.lines.map((line, i) => (
                <Pressable
                  key={i}
                  className="min-h-[4.375rem] flex-row items-center gap-1 rounded-lg bg-neutral-50 p-3 active:bg-neutral-100"
                  accessibilityRole="button"
                  onPress={() => setItem({ index: i })}
                >
                  <View className="flex-1 gap-0.5">
                    <Text className="text-base font-medium text-neutral-950">{line.name || "작업 이름 없음"}</Text>
                    <Text className="text-sm text-neutral-600">
                      {line.quantity}
                      {line.unit}
                      {line.unitPrice === null ? "" : ` × ${formatWon(line.unitPrice)}`}
                    </Text>
                  </View>
                  <Text className={line.unitPrice === null ? "text-sm font-medium text-main" : "text-base font-semibold text-neutral-950"}>
                    {line.unitPrice === null ? "금액 입력" : formatWon(lineAmount({ ...line, unitPrice: line.unitPrice }))}
                  </Text>
                  <Icon name="chevron-right" size={16} color={line.unitPrice === null ? COLOR.main : COLOR.gray} />
                </Pressable>
              ))}
            </View>
          ) : (
            <Button small kind="plain" icon="plus" label="품목 추가" onPress={() => setItem({ index: null })} />
          )}
          <Line />
          <View className="flex-row items-center justify-between gap-4">
            <Text className="text-base font-medium text-neutral-950">금액 합계</Text>
            <Text className="shrink text-right text-xl font-semibold text-neutral-950">{formatWon(sum)}</Text>
          </View>
        </View>
      </View>

      <Sheet open={words.open} onClose={words.hide} title={pasted ? "붙여넣은 글" : "말한 내용"}>
        <Card soft>
          <Text className="text-base text-neutral-900">{heard}</Text>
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
        onSave={(workDate, workTime) => editForm({ workDate, workTime, vagueTime: workDate && !workTime ? form.vagueTime : null, dueDate: followDue(form.dueDate, form.workDate, workDate, today) })}
      />
      <ItemSheet target={item} onClose={() => setItem(null)} />
      <Dialog open={half.open} onClose={half.hide} title="오전인지 오후인지 골라 주세요" text={`${form.vagueTime ?? ""}이 오전인지 오후인지 알 수 없어요.`}>
        <Pair>
          {pickHalf(0)}
          {pickHalf(1)}
        </Pair>
        <Button
          label="시간은 나중에 정하기"
          kind="plain"
          onPress={() => {
            half.hide();
            editForm({ vagueTime: null });
            make();
          }}
        />
      </Dialog>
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
          useApp.getState().keepDraft();
          leaving?.();
        }}
        title="작성을 잠시 멈출까요?"
        text={"쓴 내용은 자동으로 저장돼요.\n견적 목록에서 이어서 쓸 수 있어요."}
      />
    </Screen>
  );
}
