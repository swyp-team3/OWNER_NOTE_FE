import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "./text";
import { longDate, monthCells, timeLabel } from "../lib/deal/date";
import { Sheet } from "./overlay";
import { Button, Label } from "./ui";
import { useToday } from "./useToday";

type Range = { min?: string; max?: string }; // 이 날짜 밖은 고를 수 없다

export function Calendar({ value, onChange, min = "", max = "9999" }: { value: string | null; onChange: (date: string) => void } & Range) {
  const today = useToday();
  const [year, setYear] = useState(() => Number((value ?? today).slice(0, 4)));
  const [month, setMonth] = useState(() => Number((value ?? today).slice(5, 7)));
  const move = (step: number) => {
    const next = new Date(Date.UTC(year, month - 1 + step, 1));
    setYear(next.getUTCFullYear());
    setMonth(next.getUTCMonth() + 1);
  };
  const cells = monthCells(year, month);
  const blocked = (date: string) => date < min || date > max;
  return (
    <View className="rounded-2xl border border-neutral-200 p-2">
      <View className="flex-row items-center justify-between">
        {([-1, 1] as const).map((step) => (
          <Pressable
            key={step}
            className={`h-11 w-11 items-center justify-center active:opacity-50 ${step === 1 ? "order-3" : ""}`}
            accessibilityRole="button"
            accessibilityLabel={step === 1 ? "다음 달" : "이전 달"}
            onPress={() => move(step)}
          >
            <Text className="text-2xl text-neutral-800">{step === 1 ? "›" : "‹"}</Text>
          </Pressable>
        ))}
        <Text className="order-2 text-base font-bold text-neutral-900">
          {year}년 {month}월
        </Text>
      </View>
      <View className="flex-row">
        {["일", "월", "화", "수", "목", "금", "토"].map((day) => (
          <Text key={day} className="flex-1 py-1 text-center text-[13px] text-neutral-600">
            {day}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, week) => (
        <View key={week} className="flex-row">
          {cells.slice(week * 7, week * 7 + 7).map((date, i) =>
            date ? (
              <Pressable
                key={date}
                className={`h-11 flex-1 items-center justify-center active:opacity-50 ${blocked(date) ? "opacity-30" : ""}`}
                disabled={blocked(date)}
                accessibilityRole="button"
                accessibilityLabel={longDate(date)}
                accessibilityState={{ selected: date === value, disabled: blocked(date) }}
                onPress={() => onChange(date)}
              >
                <View
                  className={`h-9 w-9 items-center justify-center rounded-full ${date === value ? "bg-neutral-900" : date === today ? "border border-neutral-400" : ""}`}
                >
                  <Text className={`text-[15px] ${date === value ? "font-bold text-white" : "text-neutral-900"}`}>{Number(date.slice(8))}</Text>
                </View>
              </Pressable>
            ) : (
              <View key={i} className="h-11 flex-1" />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const TIMES = Array.from({ length: 34 }, (_, i) => `${String(6 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

type DateSheetProps = Range & {
  open: boolean;
  onClose: () => void;
  title: string;
  text?: string;
  date: string | null;
  time?: string | null;
  /** 먼저 보여 줄 시간 */
  picks?: string[];
  /** 시간도 함께 고른다 */
  withTime?: boolean;
  clearLabel?: string;
  onSave: (date: string | null, time: string | null) => void;
};

export function DateSheet(props: DateSheetProps) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.title} text={props.text}>
      {props.open ? <DateBody {...props} /> : null}
    </Sheet>
  );
}

function DateBody({ date: first, time: firstTime = null, withTime = false, picks = [], clearLabel, min, max, onSave, onClose }: DateSheetProps) {
  const [date, setDate] = useState(first);
  const [time, setTime] = useState(firstTime);
  const save = (d: string | null, t: string | null) => {
    onSave(d, t);
    onClose();
  };
  const times = [...new Set([...picks, ...(firstTime ? [firstTime] : []), ...TIMES])];
  return (
    <>
      <Calendar value={date} onChange={setDate} min={min} max={max} />
      {withTime ? (
        <View className="gap-1.5">
          <Label text="시간" need="선택" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {[null, ...times].map((t) => (
              <Pressable
                key={t ?? "none"}
                className={`min-h-[44px] justify-center rounded-full border px-4 ${t === time ? "border-neutral-900 bg-neutral-900" : "border-neutral-300"}`}
                accessibilityRole="button"
                accessibilityState={{ selected: t === time }}
                onPress={() => setTime(t)}
              >
                <Text className={`text-sm font-semibold ${t === time ? "text-white" : "text-neutral-700"}`}>{t ? timeLabel(t) : "미정"}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <Button
        label={date ? `${longDate(date)}${withTime && time ? ` ${timeLabel(time)}` : ""}로 저장` : "날짜를 골라 주세요"}
        disabled={!date}
        onPress={() => save(date, time)}
      />
      {clearLabel && first ? <Button label={clearLabel} kind="plain" onPress={() => save(null, null)} /> : null}
    </>
  );
}
