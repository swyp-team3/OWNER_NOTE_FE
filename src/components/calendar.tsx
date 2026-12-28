import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";
import { longDate, monthCells, timeLabel } from "../lib/deal/date";
import { Sheet } from "./overlay";
import { Button, Label } from "./ui";
import { useToday } from "./useToday";

type Range = { min?: string; max?: string }; // 이 날짜 밖은 고를 수 없다

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 피그마의 달력은 두 가지다. 입금 기록 안의 달력과, 날짜 창(2-c)의 달력(sheet) */
export function Calendar({ value, onChange, sheet = false, min = "", max = "9999" }: { value: string | null; onChange: (date: string) => void; sheet?: boolean } & Range) {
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
  const arrow = (step: -1 | 1) => (
    <Pressable
      className="active:opacity-50"
      hitSlop={{ top: 10, bottom: 10, left: step === 1 ? 8 : 12, right: step === 1 ? 12 : 8 }}
      accessibilityRole="button"
      accessibilityLabel={step === 1 ? "다음 달" : "이전 달"}
      onPress={() => move(step)}
    >
      <Icon name={step === 1 ? "chevron-right" : "chevron-left"} size={24} />
    </Pressable>
  );
  const turn = (step: -1 | 1) => (
    <Pressable
      className="h-11 w-11 items-center justify-center active:opacity-50"
      accessibilityRole="button"
      accessibilityLabel={step === 1 ? "다음 달" : "이전 달"}
      onPress={() => move(step)}
    >
      <Icon name={step === 1 ? "chevron-right" : "chevron-left"} size={20} color="#3e444e" />
    </Pressable>
  );
  if (sheet)
    return (
      <View className="gap-3">
        <View className="h-11 flex-row items-center justify-between">
          {turn(-1)}
          <Text className="text-lg font-semibold text-neutral-900">
            {year}년 {month}월
          </Text>
          {turn(1)}
        </View>
        <View>
          <View className="h-8 flex-row items-center">
            {DAYS.map((day) => (
              <Text key={day} className="flex-1 text-center text-xs text-neutral-500">
                {day}
              </Text>
            ))}
          </View>
          {Array.from({ length: cells.length / 7 }, (_, week) => (
            <View key={week} className="h-11 flex-row">
              {cells.slice(week * 7, week * 7 + 7).map((date, i) => (
                <View key={i} className="flex-1 items-center justify-center">
                  {date ? (
                    <Pressable
                      className={`h-10 w-10 items-center justify-center rounded-full active:opacity-50 ${date === value ? "bg-main" : date === today ? "bg-main-soft" : ""}`}
                      hitSlop={2}
                      disabled={blocked(date)}
                      accessibilityRole="button"
                      accessibilityLabel={longDate(date)}
                      accessibilityState={{ selected: date === value, disabled: blocked(date) }}
                      onPress={() => onChange(date)}
                    >
                      <Text className={`text-base ${date === value ? "font-semibold text-white" : date === today ? "font-medium text-main" : blocked(date) ? "text-neutral-400" : "text-neutral-900"}`}>{Number(date.slice(8))}</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          ))}
        </View>
      </View>
    );
  return (
    <View>
      <View className="h-10 flex-row items-end justify-between pb-[3px] pl-2 pr-1.5">
        <Text className="text-base font-semibold text-black">
          {year}년 {month}월
        </Text>
        <View className="flex-row gap-4">
          {arrow(-1)}
          {arrow(1)}
        </View>
      </View>
      <View className="gap-1 py-2">
        <View className="flex-row justify-between">
          {DAYS.map((day) => (
            <Text key={day} className="w-[38px] shrink text-center text-sm font-medium text-neutral-400">
              {day}
            </Text>
          ))}
        </View>
        <View className="gap-[7px] pt-[3px]">
          {Array.from({ length: cells.length / 7 }, (_, week) => (
            <View key={week} className={`flex-row items-center justify-between ${week ? "h-11" : "h-[38px]"}`}>
              {cells.slice(week * 7, week * 7 + 7).map((date, i) =>
                date ? (
                  <Pressable
                    key={date}
                    className={`h-[38px] w-[38px] shrink items-center justify-center rounded-full active:opacity-50 ${date === value ? "bg-main" : date === today ? "bg-main-tint" : ""} ${blocked(date) ? "opacity-30" : ""}`}
                    hitSlop={3}
                    disabled={blocked(date)}
                    accessibilityRole="button"
                    accessibilityLabel={longDate(date)}
                    accessibilityState={{ selected: date === value, disabled: blocked(date) }}
                    onPress={() => onChange(date)}
                  >
                    <Text className={`text-xl ${date === value ? "text-white" : date === today ? "text-main" : "text-black"}`}>{Number(date.slice(8))}</Text>
                  </Pressable>
                ) : (
                  <View key={i} className="h-[38px] w-[38px] shrink" />
                ),
              )}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const TIMES = Array.from({ length: 34 }, (_, i) => `${String(6 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

type DateSheetProps = Range & {
  open: boolean;
  onClose: () => void;
  title: string;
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
    <Sheet open={props.open} onClose={props.onClose} title={props.title} bare="date">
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
      <Calendar sheet value={date} onChange={setDate} min={min} max={max} />
      {withTime ? (
        <View className="gap-1.5">
          <Label text="시간" need="선택" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {[null, ...times].map((t) => (
              <Pressable
                key={t ?? "none"}
                className={`h-9 justify-center rounded-full border active:opacity-60 ${t === time ? "border-main-line bg-main-tint px-3" : "border-neutral-200 bg-neutral-200 px-[11px]"}`}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityState={{ selected: t === time }}
                onPress={() => setTime(t)}
              >
                <Text className={`text-sm font-medium ${t === time ? "text-main-deep" : "text-neutral-500"}`}>{t ? timeLabel(t) : "미정"}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <View className="gap-2 px-4 pt-4">
      <Button
        label={date ? `${longDate(date).replace(/ \(.\)/, "")}${withTime && time ? ` ${timeLabel(time)}` : ""} 선택` : withTime && time ? `날짜 없이 ${timeLabel(time)} 선택` : "날짜를 골라 주세요"}
        disabled={!date && !(withTime && time)}
        onPress={() => save(date, time)}
      />
      {clearLabel && (first || firstTime) ? <Button label={clearLabel} kind="plain" onPress={() => save(null, null)} /> : null}
      </View>
    </>
  );
}
