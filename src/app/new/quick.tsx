import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { SHADOW } from "../../components/icon";
import { Text } from "../../components/text";
import { DateSheet } from "../../components/calendar";
import { useOpen } from "../../components/overlay";
import { Button, Field, PickField, Screen } from "../../components/ui";
import { useCustomers } from "../../features/deal/useCustomers";
import { followDue, MAX_LENGTH, readWon } from "../../features/estimate/form";
import { nextToWrite } from "../../features/estimate/organize";
import { shortDate, workLabel } from "../../lib/deal/date";
import { formatNumber } from "../../lib/deal/deal";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";
import { CtaBack } from "./voice";

type Picked = { phone: string; address: string; customerType: "person" | "business" };

// 2-c 직접 입력
export default function Quick() {
  const newForm = useApp((s) => s.newForm);
  const customers = useCustomers();
  // 고객 상세의 '이 고객으로 견적 쓰기'에서 넘어온 고객
  const [given] = useState(() => useApp.getState().given);
  const [name, setName] = useState(given?.customerName ?? "");
  const [picked, setPicked] = useState<Picked | null>(given);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [tried, setTried] = useState(false);
  const calendar = useOpen();
  const typed = name.trim();
  const matches = typed && !picked ? customers.filter((c) => c.name.includes(typed)).slice(0, 3) : [];
  const price = readWon(amount);

  const make = () => {
    setTried(true);
    if (!name.trim() || price === null) return;
    const work = title.trim();
    newForm({
      customerName: name.trim(),
      ...(picked && { phone: picked.phone, address: picked.address, customerType: picked.customerType }),
      title: work,
      workDate: date,
      workTime: time,
      dueDate: followDue(date, date, date, todayInSeoul()),
      lines: [{ name: work || "작업", quantity: 1, unit: "", unitPrice: price }],
      spokenAmount: price,
    });
    router.replace(nextToWrite());
  };

  return (
    <Screen
      title="직접 입력"
      page="white"
      smallTitle
      look="new"
      left="back"
      footer={
        <View className="-mt-4 gap-4 pb-0.5">
          <CtaBack />
          <Text className="text-center text-xs text-neutral-500">품목·주소 등은 다음 화면에서 더 넣을 수 있어요</Text>
          <View className="px-4">
            <Button label="견적서 만들기" onPress={make} />
          </View>
        </View>
      }
    >
      <View className="-mb-4 gap-5 pt-2">
        <Text className="text-xl font-semibold text-neutral-900" accessibilityRole="header">
          꼭 필요한 것만 입력해요
        </Text>
        <View className="z-10">
          <Field
            label="고객 이름"
            need="필수"
            placeholder="예) 김민수"
            maxLength={MAX_LENGTH.name}
            value={name}
            error={tried && !name.trim() ? "고객 이름을 입력해 주세요" : undefined}
            onChangeText={(value) => {
              setName(value);
              setPicked(null);
            }}
          />
          {matches.length ? (
            <View className="absolute inset-x-0 top-full mt-1 rounded-lg border border-neutral-200 bg-white p-1" style={SHADOW.sheet}>
              {matches.map((c, i) => (
                <Pressable
                  key={c.key}
                  className={`min-h-[3.5rem] justify-center rounded px-2 py-[0.5625rem] active:bg-neutral-100 ${i === 0 ? "bg-neutral-100" : ""}`}
                  accessibilityRole="button"
                  onPress={() => {
                    setName(c.name);
                    setPicked(c);
                  }}
                >
                  <Text className="text-sm font-medium text-neutral-900">
                    {c.name.slice(0, c.name.indexOf(typed))}
                    <Text className="text-sm font-medium text-main">{typed}</Text>
                    {c.name.slice(c.name.indexOf(typed) + typed.length)}
                  </Text>
                  <Text className="text-xs text-neutral-500">{[c.phone, `최근 거래 ${shortDate(c.last)}`].filter(Boolean).join(" · ")}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
        <Field label="작업 내용 (선택)" placeholder="예) 에어컨 청소 2대" maxLength={MAX_LENGTH.title} value={title} onChangeText={setTitle} />
        <PickField label="작업 날짜 (선택)" value={workLabel(date, time, true)} placeholder="날짜 선택" onPress={calendar.show} />
        <Field
          label="금액"
          need="필수"
          suffix="원"
          placeholder="0"
          keyboardType="number-pad"
          value={amount}
          error={tried && price === null ? "금액을 입력해 주세요" : undefined}
          onChangeText={(value) => {
            const n = readWon(value);
            setAmount(n === null ? "" : formatNumber(n));
          }}
        />
      </View>
      <DateSheet
        open={calendar.open}
        onClose={calendar.hide}
        title="작업 날짜"
        withTime
        date={date}
        time={time}
        clearLabel="날짜 지우기"
        onSave={(d, t) => {
          setDate(d);
          setTime(t);
        }}
      />
    </Screen>
  );
}
