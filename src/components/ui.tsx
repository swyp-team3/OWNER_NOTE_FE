import { Redirect, router } from "expo-router";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type TextInputProps } from "react-native";
import { Art } from "./art";
import { COLOR, Icon, SHADOW, type IconName } from "./icon";
import { useScale } from "./scale";
import { fontOf, Text } from "./text";
import { useSafeAreaInsets } from "./insets";
import { useApp } from "../store/useApp";

export type Tab = "home" | "list" | "settle" | "settings";

const TABS: { key: Tab; label: string; icon: IconName; href: "/" | "/list" | "/settle" | "/settings" }[] = [
  { key: "home", label: "홈", icon: "home", href: "/" },
  { key: "list", label: "견적", icon: "file-text", href: "/list" },
  { key: "settle", label: "정산", icon: "credit-card", href: "/settle" },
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
  const edge = 21 * useScale();
  const forget = () => useApp.setState({ given: null }); // 고객 상세에서 정해 둔 고객을 잊는다
  return (
    <View className="absolute inset-x-0 bottom-0 gap-3 px-[1.3125rem]" style={{ paddingBottom: Platform.OS === "ios" ? edge : Math.max(insets.bottom, edge) }} pointerEvents="box-none">
      {fab ? (
        <Pressable
          className="h-12 flex-row items-center gap-2 self-end rounded-full bg-main px-4 active:scale-[0.97] active:bg-main-pressed"
          style={SHADOW.sheet}
          accessibilityRole="button"
          accessibilityLabel="견적 만들기"
          onPress={() => {
            forget();
            router.push("/new");
          }}
        >
          <Icon name="plus" size={16} color={COLOR.white} />
          <Text className="text-base font-medium text-white">견적 만들기</Text>
        </Pressable>
      ) : null}
      <View className="h-[3.875rem] flex-row rounded-full bg-[#f8f8f8]/95 p-1" style={{ boxShadow: "0 8px 15px rgba(0,0,0,0.02), 0 0 0 0.5px #e8e8e8" }}>
        {TABS.map(({ key, label, icon, href }) => {
          const on = key === active;
          return (
            <Pressable
              key={key}
              className={`flex-1 items-center justify-center rounded-full active:opacity-50 ${on ? "bg-[#ededed]" : ""}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={label}
              onPress={() => {
                forget();
                router.dismissTo(href);
              }}
            >
              <Icon name={on && icon === "home" ? "home-fill" : icon} size={24} />
              <Text className={`text-xs ${on ? "font-semibold text-neutral-950" : "font-medium text-neutral-800"}`}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** 피그마 화면 바탕: 흰색, 견적서 쓰기, 진행 현황, 거래 상세, 청구서와 안내 */
const PAGE = { white: "#ffffff", make: "#f6f6f6", list: "#f6f6f6", deal: "#f6f6f6", bill: "#f6f6f6", sent: "#f2f5ff" };
/** 거래 상세, 청구서, 정산의 바탕은 위가 희고 아래로 옅은 회색이 된다. 웹과 폰의 속성 이름이 다르다. */
const FADE = "linear-gradient(180deg, #ffffff 0%, #f7f8f9 10%, #f3f4f6 100%)";
const fade = { backgroundImage: FADE, experimental_backgroundImage: FADE } as object;

/** 피그마 묶음마다 머리글, 입력 칸, 버튼 값이 다르다. new는 2-b~2-d, check는 4, make는 5~8번 */
export type Look = "base" | "new" | "check" | "make";
const useMake = () => ["check", "make"].includes(useContext(LookContext));
export const LookContext = createContext<Look>("base");

type ScreenProps = {
  look?: Look;
  title?: string;
  left?: "back" | "close";
  onLeft?: () => void;
  right?: { label: string; onPress: () => void; accessibilityLabel?: string };
  /** 하단 탭이 있는 첫 화면에만 적는다 */
  tab?: Tab;
  fab?: boolean;
  /** 바탕색. 피그마 화면마다 값이 다르다 */
  page?: keyof typeof PAGE;
  /** 화면 전체에 까는 그림 */
  backdrop?: ReactNode;
  /** 바탕이 위아래로 옅어지지 않는 화면(견적서 쓰기, 입력) */
  smallTitle?: boolean;
  /** 제목 아래에 붙어 함께 고정되는 것 */
  top?: ReactNode;
  footer?: ReactNode;
  /** 로그인하지 않아도 볼 수 있는 화면(고객 화면, 로그인) */
  open?: boolean;
  /** 끝 가까이 내렸을 때 */
  onEnd?: () => void;
  /** 바뀌면 맨 위로 올린다 */
  scrollKey?: string;
  children: ReactNode;
};

export function Screen({ title, left, onLeft, right, tab, fab = false, page = "bill", backdrop, look = "base", smallTitle = false, top, footer, open = false, onEnd, scrollKey, children }: ScreenProps) {
  const scroll = useRef<ScrollView>(null);
  useEffect(() => scroll.current?.scrollTo({ y: 0, animated: false }), [scrollKey]);
  const keyboardUp = useKeyboardUp();
  const scale = useScale();
  const insets = useSafeAreaInsets();
  const signedIn = useApp((s) => s.signedIn);
  const started = useApp((s) => s.started);
  if (!open && !signedIn) return <Redirect href={started ? "/login" : "/start"} />;
  const back = PAGE[page];
  const faded = !smallTitle && !top && (page === "deal" || page === "bill");
  return (
    <LookContext.Provider value={look}>
    <KeyboardAvoidingView
      style={[{ flex: 1, backgroundColor: back }, faded && fade]}
      behavior="padding"
      enabled={Platform.OS !== "web"}
    >
      {backdrop}
      <View style={{ paddingTop: insets.top, backgroundColor: backdrop || faded ? undefined : top ? PAGE.white : back }}>
        {title !== undefined ? (
          <View className={`flex-row items-center justify-center px-16 h-[1.875rem]`}>
            <Text className="text-xl font-medium text-neutral-900" numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
            {left ? (
              <Pressable
                className="absolute left-1.5 h-11 w-11 items-center justify-center active:opacity-50"
                accessibilityRole="button"
                accessibilityLabel={left === "back" ? "뒤로" : "닫기"}
                onPress={onLeft ?? (() => goBack())}
              >
                <Icon name={left === "back" ? "chevron-left" : "x"} size={24} color="#171c29" />
              </Pressable>
            ) : null}
            {right ? (
              <Pressable
                className="absolute right-1 h-11 min-w-[2.75rem] items-center justify-center px-3 active:opacity-50"
                accessibilityRole="button"
                accessibilityLabel={right.accessibilityLabel ?? right.label}
                onPress={right.onPress}
              >
                <Text className="text-xs font-semibold text-neutral-600">{right.label}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {top}
      </View>
      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName={`grow gap-3 px-4 pt-6`}
        contentContainerStyle={{ paddingBottom: tab ? insets.bottom + (fab ? 160 : 100) * scale : 32 }}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={100}
        onScroll={onEnd && (({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => contentOffset.y + layoutMeasurement.height > contentSize.height - 600 && onEnd())}
      >
        {children}
      </ScrollView>
      {footer ? <View className="gap-2 p-4">{footer}</View> : null}
      {keyboardUp ? null : tab ? <TabBar active={tab} fab={fab} /> : <View style={{ height: insets.bottom }} />}
    </KeyboardAvoidingView>
    </LookContext.Provider>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** 보라, 검정, 회색, 옅은 보라, 흰색(회색 바탕 위), 거래 상세의 지금 단계 */
  kind?: "primary" | "dark" | "plain" | "soft" | "white" | "step";
  icon?: IconName;
  /** 높이 36 */
  small?: boolean;
  /** 높이 44. 카드 안의 버튼 */
  mid?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
};

const BUTTON = {
  primary: ["bg-main active:bg-main-pressed", "text-white", COLOR.white],
  dark: ["bg-neutral-800 active:bg-neutral-900", "text-white", COLOR.white],
  plain: ["bg-neutral-100 active:bg-neutral-200", "text-neutral-950", COLOR.ink],
  soft: ["bg-main-soft active:bg-main-tint", "text-main", COLOR.main],
  white: ["bg-white active:bg-neutral-100", "text-main", COLOR.main],
  step: ["bg-main-line active:bg-main-halo", "text-main-strong", "#3527b7"],
} as const;

export function Button({ label, onPress, kind = "primary", icon, small = false, mid = false, disabled = false, accessibilityLabel }: ButtonProps) {
  const [box, ink, color] = BUTTON[kind];
  const plainWeight = useMake() && !small && !mid;
  return (
    <Pressable
      className={`flex-row items-center justify-center gap-2 px-4 active:scale-[0.97] ${small ? "min-h-[2.25rem] rounded-md" : `rounded-lg py-2 ${mid ? "min-h-[2.75rem]" : "min-h-[3rem]"}`} ${disabled ? "bg-neutral-200" : box}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={small ? 4 : 0}
      disabled={disabled}
      onPress={onPress}
    >
      {icon ? <Icon name={icon} size={16} color={disabled ? COLOR.hint : color} /> : null}
      <Text className={`text-center ${plainWeight ? "font-normal" : "font-medium"} ${small ? "text-sm" : "text-base"} ${disabled ? "text-neutral-400" : ink}`}>{label}</Text>
    </Pressable>
  );
}

export function TextLink({ label, onPress, center = false }: { label: string; onPress: () => void; center?: boolean }) {
  return (
    <Pressable
      className={`min-h-[2.75rem] justify-center px-2 active:opacity-50 ${center ? "self-center" : "self-start"}`}
      accessibilityRole="button"
      onPress={onPress}
    >
      <Text className="text-sm font-medium text-neutral-600">{label}</Text>
    </Pressable>
  );
}

/** 버튼을 나란히 둔다 */
export function Pair({ children, wide = false }: { children: [ReactNode, ReactNode]; wide?: boolean }) {
  return (
    <View className="flex-row gap-2">
      <View className={wide ? "w-[7rem]" : "flex-1"}>{children[0]}</View>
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
  const look = useContext(LookContext);
  const make = useMake();
  // 2-c 직접 입력은 단위가 숫자 바로 뒤에 붙는다.
  const tail = look !== "new";
  const select = suffix === "원" ? selectAll(input.value) : {};
  return (
    <View className="gap-1.5">
      {label ? <Label text={label} need={need} on={on && look !== "new"} /> : null}
      <View
        className={`flex-row items-center ${make && on ? "border-[1.5px] px-[0.65625rem]" : "border px-[0.6875rem]"} ${multiline && !make ? "rounded-xl" : make ? "rounded-lg" : "rounded-md"} ${error ? "border-danger bg-danger-soft" : on ? "border-main bg-white" : white ? "border-white bg-white" : "border-neutral-100 bg-neutral-100"}`}
      >
        {/* 한 줄 칸에 줄 높이가 있으면 아이폰에서 글자가 아래로 처진다 */}
        {suffix && !tail && input.value ? (
          <View className="absolute inset-y-0 left-[0.6875rem] flex-row items-center" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text className="text-[1rem] opacity-0">{input.value}</Text>
            <Text className="text-[1rem] text-neutral-700">{suffix}</Text>
          </View>
        ) : null}
        <TextInput
          ref={inputRef}
          className={`min-w-0 flex-1 px-0 ${multiline ? "text-base" : "text-[1rem]"} ${error ? "text-danger" : make ? "text-neutral-950" : "text-neutral-700"} ${multiline ? `min-h-[6rem] ${make ? "py-3" : "py-[0.6875rem]"}` : make && on ? "h-[2.8125rem] py-0" : "h-[2.875rem] py-0"}`}
          style={fontOf()}
          accessibilityLabel={label ?? input.placeholder}
          placeholderTextColor={make ? COLOR.gray : COLOR.hint}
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
        {suffix && tail ? <Text className={`pl-2 text-base ${look === "base" ? "text-neutral-400" : "text-neutral-700"}`}>{suffix}</Text> : null}
        {(on || look === "new") && input.value && !multiline ? (
          <Pressable
            className="-mr-3 h-11 w-11 items-center justify-center active:opacity-50"
            accessibilityRole="button"
            accessibilityLabel={`${label ?? "쓴 내용"} 지우기`}
            onPress={() => input.onChangeText?.("")}
          >
            <Art name="clear" size={18} />
          </Pressable>
        ) : null}
      </View>
      {error ? <ErrorText text={error} /> : hint ? <Text className="text-2xs text-neutral-500">{hint}</Text> : null}
    </View>
  );
}

export const ErrorText = ({ text }: { text: string }) => (
  <Text className="text-2xs text-danger" accessibilityLiveRegion="polite">
    {text}
  </Text>
);

/** plain은 칸이 아니라 고르는 것(부가세, 계약금, 고객 구분)의 이름 */
export function Label({ text, need, on = false, plain = false }: { text: string; need?: "필수" | "선택"; on?: boolean; plain?: boolean }) {
  const inside = useContext(LookContext);
  const look = plain ? "base" : inside;
  return (
    <Text className={`text-sm ${look === "check" || look === "make" ? "font-medium" : ""} ${on ? "text-main" : look === "make" ? "text-neutral-600" : "text-neutral-700"}`} accessibilityLabel={need ? `${text} ${need}` : text}>
      {text}
      {need === "필수" ? <Text className="text-sm text-danger"> *</Text> : need ? <Text className="text-sm text-neutral-600"> 선택</Text> : null}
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
  const look = useContext(LookContext);
  const make = useMake();
  return (
    <View className="gap-1.5">
      {label ? <Label text={label} need={need} /> : null}
      <Pressable
        className={`min-h-[3rem] flex-row items-center justify-between gap-2.5 ${make ? "rounded-lg" : "rounded-md"} border px-[0.6875rem] active:opacity-60 ${error ? "border-danger bg-danger-soft" : white ? "border-white bg-white" : "border-neutral-100 bg-neutral-100"}`}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? placeholder} ${value || "비어 있음"}`}
        onPress={onPress}
      >
        <Text className={`flex-1 text-base ${value ? (make ? "text-neutral-950" : "text-neutral-700") : make ? "text-neutral-500" : "text-neutral-400"}`}>{value || placeholder}</Text>
        <Icon name={icon} size={look === "base" ? 16 : 20} color={make ? "#505761" : look === "new" ? COLOR.gray : COLOR.dark} />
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
    <View className="min-h-[1.5rem] flex-row items-center justify-between gap-3">
      <Text className="shrink text-base font-semibold text-neutral-900" accessibilityRole="header">
        {children}
      </Text>
      {typeof right === "string" ? <Text className="text-xs text-neutral-500">{right}</Text> : right}
    </View>
  );
}

export function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-start justify-between gap-4">
      <Text className={`shrink ${strong ? "text-base text-neutral-700" : "text-sm text-neutral-500"}`}>{label}</Text>
      <Text className={`shrink text-right text-neutral-900 ${strong ? "text-lg font-bold" : "text-sm font-medium"}`}>{value}</Text>
    </View>
  );
}

export function Line() {
  return <View className="h-px bg-neutral-200" />;
}

const BADGE = {
  main: ["bg-main-soft", "text-main"],
  fill: ["bg-main", "text-white"],
  gray: ["bg-neutral-100", "text-neutral-600"],
  dark: ["bg-neutral-800", "text-white"],
  tint: ["bg-main-tint", "text-neutral-600"],
} as const;

/** 작은 표(피그마 tag). tint는 거래 상세의 지금 단계 */
export function Badge({ text, tone = "gray" }: { text: string; tone?: keyof typeof BADGE }) {
  const [box, ink] = BADGE[tone];
  return (
    <View className={`self-start rounded-md px-2 py-1 ${box}`}>
      <Text className={`text-2xs font-semibold ${ink}`}>{text}</Text>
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
            className={`justify-center rounded-full border ${on && !line ? "px-3" : "px-[0.6875rem]"} active:opacity-60 ${line ? "min-h-[2.375rem]" : "min-h-[2.25rem]"} ${on ? (line ? "border-main bg-main-soft" : "border-main-line bg-main-tint") : line ? "border-neutral-200 bg-white" : "border-neutral-200 bg-neutral-200"}`}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            hitSlop={4}
            onPress={() => onChange(key)}
          >
            <Text className={`text-sm ${line ? (on ? "font-semibold text-main" : "text-neutral-700") : on ? "font-medium text-main-deep" : "font-medium text-neutral-500"}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Segment<T extends string>({ items, value, onChange }: {
  items: readonly { key: T; label: string }[];
  value: T | null; // null이면 고른 것이 없다
  onChange: (key: T) => void;
}) {
  return (
    <View className="flex-row gap-1 rounded-lg bg-neutral-100 p-1">
      {items.map(({ key, label }) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            className={`min-h-[2.5rem] flex-1 items-center justify-center rounded-md ${on ? "bg-white" : ""}`}
            style={on ? SHADOW.card : undefined}
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(key)}
          >
            <Text className={`text-sm ${on ? "font-semibold text-neutral-950" : "text-neutral-700"}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 제목 아래 글자 탭 */
export function TextTabs<T extends string>({ items, value, onChange }: { items: readonly { key: T; label: string }[]; value: T; onChange: (key: T) => void }) {
  return (
    <View className="flex-row gap-5 border-b border-neutral-200 px-4">
      {items.map(({ key, label }) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            className="-mb-px h-[3.25rem] flex-1 items-center justify-center active:opacity-50"
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
          >
            <Text className={`text-base leading-7 ${on ? "font-semibold text-neutral-800" : "font-medium text-neutral-400"}`}>{label}</Text>
            {on ? <View className="absolute inset-x-0 bottom-0 h-[0.1875rem] rounded-full bg-neutral-800" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** 견적을 만드는 네 단계 표시 */
const MAKE = ["정리확인", "견적서 작성", "미리보기", "보내기"];

/** 견적서 쓰기의 진행 막대. 지난 단계와 지금 단계가 칠해진다 */
export function MakeSteps({ now }: { now: 1 | 2 | 3 | 4 }) {
  return (
    <View className={`flex-row gap-1 ${now === 1 ? "" : "px-4 pt-2"}`} accessible accessibilityLabel={`4단계 중 ${now}단계 ${MAKE[now - 1]}`}>
      {MAKE.map((name, i) => (
        <View key={name} className="flex-1 gap-0.5">
          <View className={`h-[0.3125rem] rounded-full ${i < now ? "bg-[#7683ff]" : "bg-neutral-200"}`} />
          <Text className={`text-xs ${i < now ? "font-semibold text-[#7683ff]" : "text-neutral-400"}`}>{name}</Text>
        </View>
      ))}
    </View>
  );
}

/** 누르면 아래로 펼쳐지는 목록 */
export function Dropdown<T extends string>({ label, items, value, onChange }: { label: string; items: readonly { key: T; label: string; icon?: IconName }[]; value: T; onChange: (key: T) => void }) {
  const [open, setOpen] = useState(false);
  const now = items.find((item) => item.key === value)!;
  return (
    <View className="gap-2">
      <Pressable
        className="h-12 flex-row items-center justify-between rounded-md bg-neutral-100 px-3 active:bg-neutral-200"
        accessibilityRole="button"
        accessibilityLabel={`${label} ${now.label}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
      >
        <Text className="text-base text-neutral-700">{now.label}</Text>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon name="chevron-down" size={16} />
        </View>
      </Pressable>
      {open ? (
        <View className="rounded-lg bg-white p-1" style={SHADOW.float}>
          {items.map((item) => {
            const on = item.key === value;
            const icon = on ? "check" : item.icon;
            return (
              <Pressable
                key={item.key}
                className={`h-12 flex-row items-center justify-between rounded-md px-3 ${on ? "bg-main-soft" : "active:bg-neutral-100"}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  onChange(item.key);
                  setOpen(false);
                }}
              >
                <Text className={`text-base ${on ? "text-main" : "text-neutral-700"}`}>{item.label}</Text>
                {icon ? <Icon name={icon} size={16} color={on ? COLOR.main : COLOR.gray} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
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
      <Text className="text-center text-sm text-neutral-500">{text}</Text>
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
