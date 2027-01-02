import { useState } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";
import { longDate, monthCells, monthDay } from "../lib/deal/date";
import { Sheet } from "./overlay";
import { Button } from "./ui";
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
      <View className="h-10 flex-row items-end justify-between pb-[0.1875rem]">
        <Text className="text-base font-semibold text-neutral-700">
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
            <Text key={day} className="w-[2.375rem] shrink text-center text-sm font-medium text-neutral-400">
              {day}
            </Text>
          ))}
        </View>
        <View className="gap-[0.4375rem] pt-[0.1875rem]">
          {Array.from({ length: cells.length / 7 }, (_, week) => (
            <View key={week} className={`flex-row items-center justify-between ${week ? "h-11" : "h-[2.375rem]"}`}>
              {cells.slice(week * 7, week * 7 + 7).map((date, i) =>
                date ? (
                  <Pressable
                    key={date}
                    className={`h-[2.375rem] w-[2.375rem] shrink items-center justify-center rounded-full active:opacity-50 ${date === value ? "bg-main-line" : ""} ${blocked(date) ? "opacity-30" : ""}`}
                    hitSlop={3}
                    disabled={blocked(date)}
                    accessibilityRole="button"
                    accessibilityLabel={longDate(date)}
                    accessibilityState={{ selected: date === value, disabled: blocked(date) }}
                    onPress={() => onChange(date)}
                  >
                    <Text className={`text-xl ${date === today ? "font-semibold text-main" : "text-neutral-700"}`}>{Number(date.slice(8))}</Text>
                  </Pressable>
                ) : (
                  <View key={i} className="h-[2.375rem] w-[2.375rem] shrink" />
                ),
              )}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

type DateSheetProps = Range & {
  open: boolean;
  onClose: () => void;
  title: string;
  date: string | null;
  clearLabel?: string;
  onSave: (date: string | null) => void;
};

export function DateSheet(props: DateSheetProps) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.title} bare="date">
      {props.open ? <DateBody {...props} /> : null}
    </Sheet>
  );
}

function DateBody({ date: first, clearLabel, min, max, onSave, onClose }: DateSheetProps) {
  const [date, setDate] = useState(first);
  const save = (d: string | null) => {
    onSave(d);
    onClose();
  };
  return (
    <>
      <Calendar sheet value={date} onChange={setDate} min={min} max={max} />
      <View className="gap-2 px-4 pt-4">
      <Button label={date ? `${monthDay(date)} 선택` : "날짜를 골라 주세요"} disabled={!date} onPress={() => save(date)} />
      {clearLabel && first ? <Button label={clearLabel} kind="plain" onPress={() => save(null)} /> : null}
      </View>
    </>
  );
}
