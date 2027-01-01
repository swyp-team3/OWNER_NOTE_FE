import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { Icon, SHADOW } from "./icon";
import { useScale } from "./scale";
import { Text } from "./text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import { useApp } from "../store/useApp";
import { Button } from "./ui";

type OverlayProps = { open: boolean; onClose: () => void; title: string; text?: string; children?: ReactNode };
type SheetProps = OverlayProps & {
  /** 닫기 버튼이 없고 회색 칸을 담는 창(입금 기록, 금액 추가, 작업 완료) */
  form?: boolean;
  /** 내용이 스스로 스크롤하고 버튼은 창 아래에 붙어 있다 */
  pinned?: boolean;
  /** 닫기 버튼이 없는 흰 창(2-e 마이크 권한, 14-a 작업 완료, 제목도 없는 날짜 창) */
  bare?: "mic" | "finish" | "date";
};

/** 안드로이드는 창 안에서 자판이 떠 있어도 뒤로 가기를 창에 바로 넘긴다. 쓰던 것이 사라지지 않게 자판부터 닫는다. */
const backOut = (close: () => void) => (Keyboard.isVisible() ? Keyboard.dismiss() : close());

/** 아래에서 올라오는 창. 동작 줄이기를 켠 폰에서는 움직이지 않고 나타난다. */
export function Sheet({ open, onClose, title, text, form = false, pinned = false, bare, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!open) return;
    let alive = true;
    y.setValue(420);
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!alive) return;
      if (reduce) y.setValue(0);
      else Animated.spring(y, { toValue: 0, damping: 30, stiffness: 320, mass: 1, useNativeDriver: Platform.OS !== "web" }).start();
    });
    return () => {
      alive = false;
    };
  }, [open, y]);

  const inside = (
    <>
      <View className={`h-1 w-10 self-center rounded-sm ${bare === "finish" ? "mb-[1.375rem] bg-[#d0d0d0]" : form ? "mb-5 bg-[#d0d0d0]" : "bg-neutral-300"}`} />
      {bare === "date" ? null : <View className="flex-row items-start gap-2">
        <View className={`flex-1 ${bare ? "gap-1" : "gap-0.5"}`}>
          <Text className={bare ? "text-lg font-semibold text-neutral-900" : `text-xl font-semibold ${form ? "text-neutral-700" : "text-neutral-950"}`} accessibilityRole="header">
            {title}
          </Text>
          {text ? <Text className="text-sm text-neutral-600">{text}</Text> : null}
        </View>
        {bare || form ? null : <Pressable className="-mr-2.5 -mt-[0.4375rem] h-11 w-11 items-center justify-center active:opacity-50" accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose}>
          <Icon name="x" size={24} color="#3e444e" />
        </Pressable>}
      </View>}
      {children}
    </>
  );

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => backOut(onClose)} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View className={`flex-1 justify-end overflow-hidden ${bare === "finish" ? "bg-neutral-700/[0.52]" : "bg-neutral-950/60"}`}>
          <Pressable className="absolute inset-0" accessibilityRole="button" accessibilityLabel="창 닫기" onPress={onClose} />
          <Animated.View style={{ width: "100%", maxWidth: 768, alignSelf: "center", transform: [{ translateY: y }], flexShrink: 1, marginTop: Math.max(insets.top, 24) }}>
            <ToastHost inSheet />
            {pinned ? (
              <View className="shrink gap-5 rounded-t-3xl bg-white px-4 pt-4" style={[SHADOW.sheet, { paddingBottom: Math.max(insets.bottom, 34) }]} onAccessibilityEscape={onClose} accessibilityViewIsModal>
                {inside}
              </View>
            ) : (
            <ScrollView
              className="rounded-t-3xl bg-white"
              style={form || bare === "finish" ? SHADOW.sheet : undefined}
              accessibilityLabel={bare === "date" ? title : undefined}
              onAccessibilityEscape={onClose}
              contentContainerClassName={`px-4 ${form ? "gap-5 pt-4" : bare === "finish" ? "gap-0.5 pt-4" : bare === "date" ? "gap-3 pt-3" : bare ? "gap-4 pt-3" : "gap-4 pt-2"}`}
              contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, bare === "date" ? 52 : form || bare === "finish" ? 34 : 16) }}
              keyboardShouldPersistTaps="handled"
              accessibilityViewIsModal
            >
              {inside}
            </ScrollView>
            )}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** 가운데 확인 창 */
export function Dialog({ open, onClose, title, text, children }: OverlayProps) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => backOut(onClose)} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-center bg-neutral-950/60 px-6">
        <Pressable className="absolute inset-0" accessibilityRole="button" accessibilityLabel="창 닫기" onPress={onClose} />
        <View className="w-full max-w-[400px] gap-4 self-center rounded-2xl bg-white p-4 pt-6" accessibilityViewIsModal>
          <Text className="text-center text-xl font-semibold text-neutral-950" accessibilityRole="header">
            {title}
          </Text>
          {text ? <Text className="-mt-3 text-center text-sm text-neutral-700">{text}</Text> : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}

/** 열려 있는 아래 창 수. 창이 있으면 알림은 창 위에만 띄워 두 번 보이고 두 번 읽히지 않게 한다. */
const useSheets = create(() => 0);

/** 화면 쪽 알림은 열린 창 아래에 깔리므로 창 바로 위에도 하나 둔다. 둘째 줄은 작은 글자로 나온다. */
export function ToastHost({ inSheet = false }: { inSheet?: boolean }) {
  const insets = useSafeAreaInsets();
  const scale = useScale();
  const toast = useApp((s) => s.toast);
  const hide = useApp((s) => s.hideToast);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => hide(toast.id), toast.undo ? 6000 : toast.text.includes("\n") ? 5000 : 2800);
    return () => clearTimeout(timer);
  }, [toast, hide]);
  const sheets = useSheets();
  useEffect(() => {
    if (!inSheet) return;
    useSheets.setState((n) => n + 1);
    return () => useSheets.setState((n) => n - 1);
  }, [inSheet]);
  if (!toast || (!inSheet && sheets)) return null;
  const [first, ...rest] = toast.text.split("\n");
  return (
    <View className={inSheet ? "mx-4 mb-3" : "absolute inset-x-5"} style={inSheet ? undefined : { top: insets.top + 60 * scale }} pointerEvents="box-none">
      <View className="min-h-[3rem] flex-row items-center justify-between gap-3 rounded-xl bg-neutral-950 pl-4" accessibilityLiveRegion="polite">
        <View className="shrink gap-0.5 py-3">
          <Text className={`text-sm text-white ${rest.length ? "font-semibold" : ""}`}>{first}</Text>
          {rest.length ? <Text className="text-xs text-neutral-300">{rest.join("\n")}</Text> : null}
        </View>
        {toast.undo ? (
          <Pressable
            className="min-h-[3rem] justify-center px-4 active:opacity-60"
            accessibilityRole="button"
            onPress={() => {
              toast.undo?.();
              hide(toast.id);
            }}
          >
            <Text className="text-sm font-semibold text-white">{toast.action}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** 열고 닫는 상태 */
export function useOpen() {
  const [open, setOpen] = useState(false);
  return { open, show: () => setOpen(true), hide: () => setOpen(false) };
}

/** 6-b 쓰던 것을 두고 나갈 때 묻는 창. */
export function LeaveDialog({ open, onClose, onLeave, title, text }: { open: boolean; onClose: () => void; onLeave: () => void; title: string; text: string }) {
  return (
    <Dialog open={open} onClose={onClose} title={title} text={text}>
      <View className="gap-2">
        <Button label="계속 쓰기" onPress={onClose} />
        <Button label="나가기" kind="plain" onPress={onLeave} />
      </View>
    </Dialog>
  );
}
