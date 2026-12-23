import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../store/useApp";

export type Tab = "home" | "list" | "new" | "settle" | "settings";

const TABS: { key: Tab; label: string; href: "/" | "/list" | "/new" | "/settle" | "/settings" }[] = [
  { key: "home", label: "홈", href: "/" },
  { key: "list", label: "견적 목록", href: "/list" },
  { key: "new", label: "견적 작성", href: "/new" },
  { key: "settle", label: "정산", href: "/settle" },
  { key: "settings", label: "설정", href: "/settings" },
];

export const goBack = (fallback: "/" | "/list" | "/new" | "/settings" = "/") =>
  router.canGoBack() ? router.back() : router.replace(fallback);

/** 안드로이드는 키보드가 화면을 밀어 올려, 하단 탭까지 올라오면 입력 칸이 가려진다. */
function useKeyboardUp() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subs = [Keyboard.addListener("keyboardDidShow", () => setUp(true)), Keyboard.addListener("keyboardDidHide", () => setUp(false))];
    return () => subs.forEach((sub) => sub.remove());
  }, []);
  return up;
}

function TabBar({ active, guard }: { active?: Tab; guard?: (go: () => void) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-row border-t border-neutral-200 bg-white pt-1.5" style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
      {TABS.map(({ key, label, href }) => {
        const on = key === active;
        const go = () => {
          useApp.setState({ given: null }); // 탭으로 떠나면 고객 상세에서 정해 둔 고객을 잊는다
          router.dismissTo(href);
        };
        return (
          <Pressable
            key={key}
            className="min-h-[52px] flex-1 items-center justify-end gap-1 active:opacity-50"
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={label}
            onPress={() => (guard ? guard(go) : go())}
          >
            {key === "new" ? (
              <View className="-mt-1 h-9 w-9 items-center justify-center rounded-full bg-neutral-900">
                <Text className="text-2xl leading-7 text-white">+</Text>
              </View>
            ) : (
              <View className={`h-[18px] w-[18px] rounded-[5px] border ${on ? "border-neutral-900 bg-neutral-900" : "border-neutral-400"}`} />
            )}
            <Text className={`text-xs ${on ? "font-bold text-neutral-900" : "text-neutral-600"}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type ScreenProps = {
  title?: string;
  left?: "back" | "close";
  onLeft?: () => void;
  right?: { label: string; onPress: () => void; accessibilityLabel?: string };
  tab?: Tab;
  gray?: boolean;
  footer?: ReactNode;
  /** 쓰던 내용이 있을 때 하단 탭 이동을 가로챈다 */
  guard?: (go: () => void) => void;
  hideTabs?: boolean;
  children: ReactNode;
};

export function Screen({ title, left, onLeft, right, tab, gray = false, footer, guard, hideTabs = false, children }: ScreenProps) {
  const keyboardUp = useKeyboardUp();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#fff" }}
      behavior="padding"
      enabled={Platform.OS === "android"}
    >
      <View style={{ paddingTop: insets.top }}>
        {title !== undefined ? (
          <View className="h-[52px] flex-row items-center justify-center px-16">
            <Text className="text-[17px] font-bold text-neutral-900" numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
            {left ? (
              <Pressable
                className="absolute left-1 h-11 w-11 items-center justify-center active:opacity-50"
                accessibilityRole="button"
                accessibilityLabel={left === "back" ? "뒤로" : "닫기"}
                onPress={onLeft ?? (() => goBack())}
              >
                <Text className={left === "back" ? "pb-1 text-[30px] leading-8 text-neutral-900" : "text-xl text-neutral-900"}>
                  {left === "back" ? "‹" : "✕"}
                </Text>
              </Pressable>
            ) : null}
            {right ? (
              <Pressable
                className="absolute right-1 h-11 min-w-[44px] items-center justify-center px-3 active:opacity-50"
                accessibilityRole="button"
                accessibilityLabel={right.accessibilityLabel ?? right.label}
                onPress={right.onPress}
              >
                <Text className="text-[15px] text-neutral-700">{right.label}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
      <ScrollView
        className={`flex-1 ${gray ? "bg-neutral-100" : "bg-white"}`}
        contentContainerClassName="grow gap-3 px-5 pb-8 pt-4"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer ? <View className="gap-2 border-t border-neutral-200 bg-white px-5 py-3">{footer}</View> : null}
      {keyboardUp ? null : hideTabs ? <View className="bg-white" style={{ height: insets.bottom }} /> : <TabBar active={tab} guard={guard} />}
    </KeyboardAvoidingView>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: "primary" | "plain" | "soft";
  small?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
};

export function Button({ label, onPress, kind = "primary", small = false, disabled = false, accessibilityLabel }: ButtonProps) {
  const box = {
    primary: "bg-neutral-900 active:bg-neutral-700",
    plain: "border border-neutral-300 bg-white active:bg-neutral-100",
    soft: "bg-neutral-200 active:bg-neutral-300",
  }[kind];
  return (
    <Pressable
      className={`items-center justify-center rounded-xl px-3 active:scale-[0.97] ${small ? "min-h-[44px]" : "min-h-[52px]"} ${box} ${disabled ? "opacity-40" : ""}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
    >
      <Text
        className={`text-center font-bold ${small ? "text-sm" : "text-base"} ${kind === "primary" ? "text-white" : "text-neutral-900"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function TextLink({ label, onPress, center = false }: { label: string; onPress: () => void; center?: boolean }) {
  return (
    <Pressable
      className={`min-h-[44px] justify-center px-2 active:opacity-50 ${center ? "self-center" : "self-start"}`}
      accessibilityRole="button"
      onPress={onPress}
    >
      <Text className="text-sm font-semibold text-neutral-700">{label}</Text>
    </Pressable>
  );
}

/** 버튼을 나란히 둔다 */
export function Pair({ children, wide = false }: { children: [ReactNode, ReactNode]; wide?: boolean }) {
  return (
    <View className="flex-row gap-2">
      <View className={wide ? "w-24" : "flex-1"}>{children[0]}</View>
      <View className="flex-1">{children[1]}</View>
    </View>
  );
}

type FieldProps = TextInputProps & { label?: string; need?: "필수" | "선택"; error?: string; hint?: string; suffix?: string };

export function Field({ label, need, error, hint, suffix, multiline, ...input }: FieldProps) {
  return (
    <View className="gap-1.5">
      {label ? <Label text={label} need={need} /> : null}
      <View
        className={`flex-row items-center rounded-xl border bg-white px-4 ${error ? "border-2 border-neutral-900" : "border-neutral-300"}`}
      >
        <TextInput
          className={`min-w-0 flex-1 py-3 text-base text-neutral-900 ${multiline ? "min-h-[88px]" : "min-h-[48px]"}`}
          accessibilityLabel={label ?? input.placeholder}
          placeholderTextColor="#737373"
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
          selectTextOnFocus={suffix === "원"} // 채워진 금액 뒤에 이어 적히지 않게
          {...input}
        />
        {suffix ? <Text className="pl-2 text-base text-neutral-700">{suffix}</Text> : null}
      </View>
      {error ? (
        <Text className="text-[13px] font-semibold text-neutral-900" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text className="text-[13px] text-neutral-600">{hint}</Text>
      ) : null}
    </View>
  );
}

export function Label({ text, need }: { text: string; need?: "필수" | "선택" }) {
  return (
    <Text className="text-sm font-medium text-neutral-800">
      {text}
      {need ? <Text className="text-[13px] text-neutral-500">  {need}</Text> : null}
    </Text>
  );
}

/** 누르면 고르는 창이 열리는 칸 */
export function PickField({ label, need, value, placeholder, action = "변경", onPress }: {
  label?: string;
  need?: "필수" | "선택";
  value: string;
  placeholder: string;
  action?: string;
  onPress: () => void;
}) {
  return (
    <View className="gap-1.5">
      {label ? <Label text={label} need={need} /> : null}
      <Pressable
        className="min-h-[50px] flex-row items-center justify-between gap-3 rounded-xl border border-neutral-300 bg-white px-4 active:bg-neutral-100"
        accessibilityRole="button"
        accessibilityLabel={`${label ?? placeholder} ${value || "비어 있음"}`}
        onPress={onPress}
      >
        <Text className={`flex-1 text-base ${value ? "text-neutral-900" : "text-neutral-500"}`}>{value || placeholder}</Text>
        <Text className="text-sm text-neutral-700">{action}</Text>
      </Pressable>
    </View>
  );
}

export function Card({ children, soft = false, className = "" }: { children: ReactNode; soft?: boolean; className?: string }) {
  return (
    <View className={`gap-3 rounded-2xl p-4 ${soft ? "bg-neutral-100" : "border border-neutral-200 bg-white"} ${className}`}>
      {children}
    </View>
  );
}

export function Heading({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View className="min-h-[24px] flex-row items-center justify-between gap-3">
      <Text className="shrink text-base font-bold text-neutral-900" accessibilityRole="header">
        {children}
      </Text>
      {typeof right === "string" ? <Text className="text-[13px] text-neutral-600">{right}</Text> : right}
    </View>
  );
}

export function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-start justify-between gap-4">
      <Text className={`shrink ${strong ? "text-base text-neutral-800" : "text-sm text-neutral-600"}`}>{label}</Text>
      <Text className={`shrink text-right font-bold text-neutral-900 ${strong ? "text-lg" : "text-sm"}`}>{value}</Text>
    </View>
  );
}

export function Line() {
  return <View className="h-px bg-neutral-200" />;
}

export function Badge({ text, dark = false }: { text: string; dark?: boolean }) {
  return (
    <View className={`self-start rounded-md px-1.5 py-0.5 ${dark ? "bg-neutral-700" : "bg-neutral-200"}`}>
      <Text className={`text-xs font-semibold ${dark ? "text-white" : "text-neutral-800"}`}>{text}</Text>
    </View>
  );
}

export function Chips<T extends string>({ items, value, onChange }: {
  items: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {items.map(({ key, label }) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            className={`min-h-[44px] justify-center rounded-full border px-4 active:opacity-60 ${on ? "border-neutral-900 bg-neutral-900" : "border-neutral-300 bg-white"}`}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
          >
            <Text className={`text-sm font-semibold ${on ? "text-white" : "text-neutral-700"}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Segment<T extends string>({ items, value, onChange }: {
  items: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <View className="flex-row rounded-xl bg-neutral-100 p-1">
      {items.map(({ key, label }) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            className={`min-h-[44px] flex-1 items-center justify-center rounded-lg ${on ? "border border-neutral-300 bg-white" : ""}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(key)}
          >
            <Text className={`text-[15px] ${on ? "font-bold text-neutral-900" : "text-neutral-600"}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Check({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      className="min-h-[44px] flex-row items-center gap-2.5"
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={onPress}
    >
      <CheckBox on={on} />
      <Text className="shrink text-[15px] text-neutral-800">{label}</Text>
    </Pressable>
  );
}

export function CheckBox({ on }: { on: boolean }) {
  return (
    <View className={`h-6 w-6 items-center justify-center rounded-md border ${on ? "border-neutral-900 bg-neutral-900" : "border-neutral-400 bg-white"}`}>
      <Text className="text-sm font-bold text-white">{on ? "✓" : ""}</Text>
    </View>
  );
}

export function MicIcon({ size = 28, color = "#fff" }: { size?: number; color?: string }) {
  const u = size / 14;
  return (
    <View style={{ width: size, height: size, alignItems: "center" }}>
      <View style={{ width: 5 * u, height: 8 * u, borderRadius: 3 * u, backgroundColor: color }} />
      <View
        style={{
          position: "absolute", top: 4 * u, width: 9 * u, height: 6 * u, borderWidth: u, borderTopWidth: 0,
          borderColor: color, borderBottomLeftRadius: 5 * u, borderBottomRightRadius: 5 * u,
        }}
      />
      <View style={{ position: "absolute", top: 10 * u, width: u, height: 2.5 * u, backgroundColor: color }} />
      <View style={{ position: "absolute", top: 12.5 * u, width: 6 * u, height: u, backgroundColor: color }} />
    </View>
  );
}

export function BellIcon({ size = 22, color = "#171717" }: { size?: number; color?: string }) {
  const u = size / 14;
  return (
    <View style={{ width: size, height: size, alignItems: "center" }}>
      <View style={{ width: 1.5 * u, height: 1.5 * u, borderRadius: u, backgroundColor: color }} />
      <View
        style={{
          width: 8 * u, height: 8.5 * u, borderWidth: u, borderBottomWidth: 0, borderColor: color,
          borderTopLeftRadius: 4 * u, borderTopRightRadius: 4 * u,
        }}
      />
      <View style={{ width: 11 * u, height: u, borderRadius: u, backgroundColor: color }} />
      <View style={{ marginTop: 0.7 * u, width: 3 * u, height: 1.5 * u, borderBottomLeftRadius: 2 * u, borderBottomRightRadius: 2 * u, backgroundColor: color }} />
    </View>
  );
}

/** 견적을 만드는 네 단계 표시 */
export function MakeSteps({ now }: { now: 1 | 2 | 3 | 4 }) {
  const names = ["정리 확인", "견적서 작성", "미리보기", "보내기"];
  return (
    <View className="flex-row items-center gap-2" accessible accessibilityLabel={`4단계 중 ${now}단계 ${names[now - 1]}`}>
      {names.map((name, i) => {
        const n = i + 1;
        return (
          <View key={name} className="flex-row items-center gap-2">
            {i ? <View className="h-px w-3 bg-neutral-300" /> : null}
            <View
              className={`h-6 w-6 items-center justify-center rounded-full border ${n <= now ? "border-neutral-900 bg-neutral-900" : "border-neutral-300 bg-white"}`}
            >
              <Text className={`text-xs font-bold ${n <= now ? "text-white" : "text-neutral-600"}`}>{n < now ? "✓" : n}</Text>
            </View>
            {n === now ? <Text className="text-sm font-bold text-neutral-900">{name}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

export function Empty({ mark, title, text, children }: { mark: string; title: string; text: string; children?: ReactNode }) {
  return (
    <View className="grow items-center justify-center gap-3 py-16">
      <View className="mb-2 h-20 w-20 items-center justify-center rounded-full bg-neutral-200">
        <Text className="text-3xl text-neutral-700">{mark}</Text>
      </View>
      <Text className="text-center text-xl font-bold text-neutral-900">{title}</Text>
      <Text className="text-center text-[15px] leading-6 text-neutral-600">{text}</Text>
      {children ? <View className="w-full gap-2 pt-3">{children}</View> : null}
    </View>
  );
}

export function NotFound() {
  return (
    <Screen title="거래 상세" left="back">
      <Empty mark="!" title="거래를 찾을 수 없어요" text={"삭제했거나 이 기기에 없는 거래예요."}>
        <Button label="홈으로" onPress={() => router.dismissTo("/")} />
      </Empty>
    </Screen>
  );
}
