import { Redirect, router } from "expo-router";
import { useEffect, useState, type ReactNode, type Ref } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type TextInputProps } from "react-native";
import { COLOR, Icon, type IconName } from "./icon";
import { fontOf, Text } from "./text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../store/useApp";

export type Tab = "home" | "list" | "settle" | "settings";

const TABS: { key: Tab; label: string; icon: IconName; href: "/" | "/list" | "/settle" | "/settings" }[] = [
  { key: "home", label: "홈", icon: "home", href: "/" },
  { key: "list", label: "견적", icon: "file-text", href: "/list" },
  { key: "settle", label: "결제", icon: "credit-card", href: "/settle" },
  { key: "settings", label: "마이", icon: "user", href: "/settings" },
];

export const goBack = (fallback: "/" | "/list" | "/new" | "/settings" = "/") =>
  router.canGoBack() ? router.back() : router.replace(fallback);

/** 키보드가 뜨면 아래 단추만 키보드 위로 올리고, 하단 탭은 숨긴다. */
function useKeyboardUp() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const ios = Platform.OS === "ios";
    const subs = [
      Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () => setUp(true)),
      Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setUp(false)),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, []);
  return up;
}

/** 떠 있는 하단 탭. 홈이 아니면 오른쪽 위에 견적 만들기 버튼을 함께 띄운다(피그마 댓글 #91). */
function TabBar({ active, fab }: { active: Tab; fab: boolean }) {
  const insets = useSafeAreaInsets();
  const forget = () => useApp.setState({ given: null }); // 고객 상세에서 정해 둔 고객을 잊는다
  return (
    <View className="absolute inset-x-0 bottom-0 gap-3 px-5" style={{ paddingBottom: Math.max(insets.bottom, 12) }} pointerEvents="box-none">
      {fab ? (
        <Pressable
          className="min-h-[48px] flex-row items-center gap-1.5 self-end rounded-full bg-main pl-4 pr-5 active:scale-[0.97] active:bg-main-pressed"
          style={{ boxShadow: "0 4px 14px rgba(33,40,50,0.22)" }}
          accessibilityRole="button"
          accessibilityLabel="견적 만들기"
          onPress={() => {
            forget();
            router.push("/new");
          }}
        >
          <Icon name="plus" color={COLOR.white} />
          <Text className="text-[15px] font-semibold text-white">견적 만들기</Text>
        </Pressable>
      ) : null}
      <View className="flex-row rounded-full border border-white bg-white/95 p-1" style={{ boxShadow: "0 2px 16px rgba(33,40,50,0.16)" }}>
        {TABS.map(({ key, label, icon, href }) => {
          const on = key === active;
          return (
            <Pressable
              key={key}
              className={`min-h-[52px] flex-1 items-center justify-center gap-0.5 rounded-full active:opacity-50 ${on ? "bg-neutral-200" : ""}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={label}
              onPress={() => {
                forget();
                router.dismissTo(href);
              }}
            >
              <Icon name={on && icon === "home" ? "home-fill" : icon} />
              <Text className={`text-xs text-neutral-900 ${on ? "font-semibold" : ""}`}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

type ScreenProps = {
  title?: string;
  left?: "back" | "close";
  onLeft?: () => void;
  right?: { label: string; onPress: () => void; accessibilityLabel?: string };
  /** 하단 탭이 있는 첫 화면에만 적는다 */
  tab?: Tab;
  fab?: boolean;
  /** 바탕이 흰 화면 */
  white?: boolean;
  /** 제목 아래에 붙어 함께 고정되는 것 */
  top?: ReactNode;
  footer?: ReactNode;
  /** 로그인하지 않아도 볼 수 있는 화면(고객 화면, 로그인) */
  open?: boolean;
  children: ReactNode;
};

export function Screen({ title, left, onLeft, right, tab, fab = false, white = false, top, footer, open = false, children }: ScreenProps) {
  const keyboardUp = useKeyboardUp();
  const insets = useSafeAreaInsets();
  const signedIn = useApp((s) => s.signedIn);
  const started = useApp((s) => s.started);
  if (!open && !signedIn) return <Redirect href={started ? "/login" : "/start"} />;
  const back = white ? "bg-white" : "bg-neutral-100";
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: footer ? "#fff" : white ? "#fff" : "#f3f4f6" }}
      behavior="padding"
      enabled={Platform.OS !== "web"}
    >
      <View className={back} style={{ paddingTop: insets.top }}>
        {title !== undefined ? (
          <View className="h-[52px] flex-row items-center justify-center px-16">
            <Text className="text-lg font-medium text-neutral-900" numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
            {left ? (
              <Pressable
                className="absolute left-1.5 h-11 w-11 items-center justify-center active:opacity-50"
                accessibilityRole="button"
                accessibilityLabel={left === "back" ? "뒤로" : "닫기"}
                onPress={onLeft ?? (() => goBack())}
              >
                <Icon name={left === "back" ? "chevron-left" : "x"} size={24} />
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
        {top}
      </View>
      <ScrollView
        className={`flex-1 ${back}`}
        contentContainerClassName="grow gap-3 px-4 pt-3"
        contentContainerStyle={{ paddingBottom: tab ? insets.bottom + (fab ? 160 : 100) : 32 }}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer ? <View className="gap-2 bg-white px-4 py-3">{footer}</View> : null}
      {keyboardUp ? null : tab ? <TabBar active={tab} fab={fab} /> : <View style={{ height: insets.bottom }} />}
    </KeyboardAvoidingView>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** 보라, 검정, 회색, 옅은 보라, 흰색(회색 바탕 위) */
  kind?: "primary" | "dark" | "plain" | "soft" | "white";
  icon?: IconName;
  small?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
};

const BUTTON = {
  primary: ["bg-main active:bg-main-pressed", "text-white", COLOR.white],
  dark: ["bg-neutral-900 active:bg-neutral-700", "text-white", COLOR.white],
  plain: ["bg-neutral-100 active:bg-neutral-200", "text-neutral-900", COLOR.dark],
  soft: ["bg-main-soft active:bg-main-tint", "text-main", COLOR.main],
  white: ["bg-white active:bg-main-soft", "text-main", COLOR.main],
} as const;

export function Button({ label, onPress, kind = "primary", icon, small = false, disabled = false, accessibilityLabel }: ButtonProps) {
  const [box, ink, color] = BUTTON[kind];
  return (
    <Pressable
      className={`flex-row items-center justify-center gap-1.5 rounded-lg px-3 active:scale-[0.97] ${small ? "min-h-[44px]" : "min-h-[50px]"} ${disabled ? "bg-neutral-200" : box}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
    >
      {icon ? <Icon name={icon} size={18} color={disabled ? "#a3a8b0" : color} /> : null}
      <Text className={`text-center font-medium ${small ? "text-sm" : "text-base"} ${disabled ? "text-neutral-400" : ink}`}>{label}</Text>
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
      <Text className="text-sm font-medium text-neutral-700">{label}</Text>
    </Pressable>
  );
}

/** 버튼을 나란히 둔다 */
export function Pair({ children, wide = false }: { children: [ReactNode, ReactNode]; wide?: boolean }) {
  return (
    <View className="flex-row gap-2">
      <View className={wide ? "w-[112px]" : "flex-1"}>{children[0]}</View>
      <View className="flex-1">{children[1]}</View>
    </View>
  );
}

/** 칸을 누르면 적힌 숫자를 통째로 골라 이어 적히지 않게 한다.
 *  안드로이드의 selectTextOnFocus는 첫 글자를 쓴 뒤에 다시 골라서 다음 글자가 첫 글자를 지운다(RN 0.86). */
export const selectAll = (text = ""): TextInputProps =>
  Platform.OS === "android" ? { onFocus: (e) => (e.currentTarget as unknown as TextInput).setSelection(0, text.length) } : { selectTextOnFocus: true };

type FieldProps = TextInputProps & {
  label?: string;
  need?: "필수" | "선택";
  error?: string;
  hint?: string;
  suffix?: string;
  /** 회색 바탕이나 회색 창 위에서는 흰 칸 */
  white?: boolean;
  inputRef?: Ref<TextInput>;
};

export function Field({ label, need, error, hint, suffix, white = false, multiline, inputRef, onFocus, onBlur, ...input }: FieldProps) {
  const [on, setOn] = useState(false);
  const select = suffix === "원" ? selectAll(input.value) : {};
  return (
    <View className="gap-1.5">
      {label ? <Label text={label} need={need} on={on} /> : null}
      <View
        className={`flex-row items-center rounded-lg border px-3 ${error ? "border-danger bg-danger/5" : on ? "border-main bg-white" : white ? "border-white bg-white" : "border-neutral-100 bg-neutral-100"}`}
      >
        <TextInput
          ref={inputRef}
          className={`min-w-0 flex-1 text-base text-neutral-900 ${multiline ? "min-h-[96px] py-3" : "h-12 py-0"}`}
          style={fontOf()}
          accessibilityLabel={label ?? input.placeholder}
          placeholderTextColor="#8d939d"
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
          {...select}
          {...input}
          onFocus={(e) => {
            setOn(true);
            select.onFocus?.(e);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setOn(false);
            onBlur?.(e);
          }}
        />
        {suffix ? <Text className="pl-2 text-base text-neutral-600">{suffix}</Text> : null}
        {on && input.value && !multiline ? (
          <Pressable
            className="-mr-3 h-11 w-11 items-center justify-center active:opacity-50"
            accessibilityRole="button"
            accessibilityLabel={`${label ?? "쓴 내용"} 지우기`}
            onPress={() => input.onChangeText?.("")}
          >
            <View className="h-4 w-4 items-center justify-center rounded-full bg-neutral-300">
              <Icon name="x" size={10} color={COLOR.white} />
            </View>
          </Pressable>
        ) : null}
      </View>
      {error ? <ErrorText text={error} /> : hint ? <Text className="text-[13px] text-neutral-600">{hint}</Text> : null}
    </View>
  );
}

export const ErrorText = ({ text }: { text: string }) => (
  <Text className="text-[13px] font-medium text-danger" accessibilityLiveRegion="polite">
    {text}
  </Text>
);

export function Label({ text, need, on = false }: { text: string; need?: "필수" | "선택"; on?: boolean }) {
  return (
    <Text className={`text-sm font-medium ${on ? "text-main" : "text-neutral-700"}`} accessibilityLabel={need ? `${text} ${need}` : text}>
      {text}
      {need === "필수" ? <Text className="text-sm text-danger"> *</Text> : need ? <Text className="text-[13px] text-neutral-500"> 선택</Text> : null}
    </Text>
  );
}

/** 누르면 고르는 창이 열리는 칸 */
export function PickField({ label, need, value, placeholder, icon = "calendar", white = false, error, onPress }: {
  label?: string;
  error?: string;
  need?: "필수" | "선택";
  value: string;
  placeholder: string;
  icon?: IconName;
  white?: boolean;
  onPress: () => void;
}) {
  return (
    <View className="gap-1.5">
      {label ? <Label text={label} need={need} /> : null}
      <Pressable
        className={`min-h-[50px] flex-row items-center justify-between gap-3 rounded-lg border px-3 active:opacity-60 ${error ? "border-danger bg-danger/5" : white ? "border-white bg-white" : "border-neutral-100 bg-neutral-100"}`}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? placeholder} ${value || "비어 있음"}`}
        onPress={onPress}
      >
        <Text className={`flex-1 text-base ${value ? "text-neutral-900" : "text-neutral-500"}`}>{value || placeholder}</Text>
        <Icon name={icon} />
      </Pressable>
      {error ? <ErrorText text={error} /> : null}
    </View>
  );
}

export function Card({ children, soft = false, className = "" }: { children: ReactNode; soft?: boolean; className?: string }) {
  return (
    <View className={`gap-3 rounded-xl p-4 ${soft ? "bg-neutral-100" : "bg-white"} ${className}`}>
      {children}
    </View>
  );
}

export function Heading({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View className="min-h-[24px] flex-row items-center justify-between gap-3">
      <Text className="shrink text-base font-semibold text-neutral-900" accessibilityRole="header">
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
      <Text className={`shrink text-right text-neutral-900 ${strong ? "text-lg font-bold" : "text-sm font-medium"}`}>{value}</Text>
    </View>
  );
}

export function Line() {
  return <View className="h-px bg-neutral-200" />;
}

/** 작은 표. main은 눈에 띄어야 하는 상태 */
export function Badge({ text, main = false }: { text: string; main?: boolean }) {
  return (
    <View className={`self-start rounded-md px-1.5 py-1 ${main ? "bg-main-tint" : "bg-neutral-100"}`}>
      <Text className={`text-xs font-medium ${main ? "text-main-deep" : "text-neutral-700"}`}>{text}</Text>
    </View>
  );
}

export function Chips<T extends string>({ items, value, line = false, onChange }: {
  items: readonly { key: T; label: string }[];
  value: T | readonly T[];
  /** 고르지 않은 것을 테두리만 있는 흰색으로 */
  line?: boolean;
  onChange: (key: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {items.map(({ key, label }) => {
        const on = typeof value === "string" ? key === value : value.includes(key);
        return (
          <Pressable
            key={key}
            className={`min-h-[44px] justify-center rounded-full border px-4 active:opacity-60 ${on ? "border-main/40 bg-main-tint" : line ? "border-neutral-200 bg-white" : "border-neutral-200 bg-neutral-200"}`}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
          >
            <Text className={`text-sm ${on ? "font-semibold text-main-deep" : "font-medium text-neutral-600"}`}>{label}</Text>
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
    <View className="flex-row rounded-lg bg-neutral-100 p-1">
      {items.map(({ key, label }) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            className={`min-h-[44px] flex-1 items-center justify-center rounded-md ${on ? "bg-white" : ""}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(key)}
          >
            <Text className={`text-sm font-medium ${on ? "text-main" : "text-neutral-600"}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 제목 아래 글자 탭 */
export function TextTabs<T extends string>({ items, value, onChange }: { items: readonly { key: T; label: string }[]; value: T; onChange: (key: T) => void }) {
  return (
    <View className="flex-row border-b border-neutral-200 px-4">
      {items.map(({ key, label }) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            className={`-mb-px min-h-[44px] flex-1 items-center justify-center border-b-2 active:opacity-50 ${on ? "border-neutral-900" : "border-transparent"}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
          >
            <Text className={`text-[15px] ${on ? "font-semibold text-neutral-900" : "text-neutral-500"}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 견적을 만드는 네 단계 표시 */
export function MakeSteps({ now }: { now: 1 | 2 | 3 | 4 }) {
  const names = ["정리 확인", "견적서 작성", "미리보기", "보내기"];
  return (
    <View className="flex-row pb-1" accessible accessibilityLabel={`4단계 중 ${now}단계 ${names[now - 1]}`}>
      {names.map((name, i) => {
        const n = i + 1;
        const on = n === now;
        return (
          <View key={name} className="flex-1 items-center gap-1">
            <View className="h-8 w-full items-center justify-center">
              {i ? <View className={`absolute left-0 right-1/2 h-px ${n <= now ? "bg-main/60" : "bg-neutral-300"}`} style={{ marginRight: 20 }} /> : null}
              {i < 3 ? <View className={`absolute left-1/2 right-0 h-px ${n < now ? "bg-main/60" : "bg-neutral-300"}`} style={{ marginLeft: 20 }} /> : null}
              <View className={`items-center justify-center rounded-full ${on ? "h-8 w-8 bg-main" : n < now ? "h-6 w-6 bg-main-tint" : "h-6 w-6 bg-neutral-200"}`}>
                {n < now ? <Icon name="check" size={12} color={COLOR.main} /> : <Text className={`text-xs font-semibold ${on ? "text-white" : "text-neutral-600"}`}>{n}</Text>}
              </View>
            </View>
            <Text className={`text-xs ${on ? "font-semibold text-main" : "text-neutral-600"}`}>{name}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function Empty({ mark, title, text, children }: { mark: string; title: string; text: string; children?: ReactNode }) {
  return (
    <View className="grow items-center justify-center gap-3 py-16">
      <View className="mb-2 h-20 w-20 items-center justify-center rounded-full bg-main-tint">
        <Text className="text-3xl text-main">{mark}</Text>
      </View>
      <Text className="text-center text-lg font-semibold text-neutral-900">{title}</Text>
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
