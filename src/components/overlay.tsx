import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../store/useApp";
import { Button } from "./ui";

type OverlayProps = { open: boolean; onClose: () => void; title: string; text?: string; children?: ReactNode };
type SheetProps = OverlayProps & { /** 흰 카드를 담는 회색 창 */ gray?: boolean };

/** 아래에서 올라오는 창. 동작 줄이기를 켠 폰에서는 움직이지 않고 나타난다. */
export function Sheet({ open, onClose, title, text, gray = false, children }: SheetProps) {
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

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View className="flex-1 justify-end overflow-hidden bg-black/45">
          <Pressable className="absolute inset-0" accessibilityRole="button" accessibilityLabel="창 닫기" onPress={onClose} />
          <Animated.View style={{ width: "100%", maxWidth: 768, alignSelf: "center", transform: [{ translateY: y }], maxHeight: "92%" }}>
            <ScrollView
              className={`rounded-t-3xl ${gray ? "bg-neutral-100" : "bg-white"}`}
              contentContainerClassName="gap-3 px-4 pt-3"
              contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
              keyboardShouldPersistTaps="handled"
              accessibilityViewIsModal
            >
              <View className="h-1 w-10 self-center rounded-full bg-neutral-300" />
              <View className="flex-row items-start gap-3 pt-2">
                <View className="flex-1 gap-1">
                  <Text className="text-lg font-semibold leading-7 text-neutral-900" accessibilityRole="header">
                    {title}
                  </Text>
                  {text ? <Text className="text-sm leading-5 text-neutral-600">{text}</Text> : null}
                </View>
                <Pressable className="-mr-2.5 -mt-2 h-11 w-11 items-center justify-center active:opacity-50" accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose}>
                  <Icon name="x" size={22} />
                </Pressable>
              </View>
              {children}
            </ScrollView>
          </Animated.View>
          <ToastHost />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** 가운데 확인 창 */
export function Dialog({ open, onClose, title, text, children }: OverlayProps) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-center bg-black/45 px-8">
        <Pressable className="absolute inset-0" accessibilityRole="button" accessibilityLabel="창 닫기" onPress={onClose} />
        <View className="w-full max-w-[400px] gap-3 self-center rounded-2xl bg-white p-4 pt-6" accessibilityViewIsModal>
          <Text className="text-center text-lg font-semibold text-neutral-900" accessibilityRole="header">
            {title}
          </Text>
          {text ? <Text className="text-center text-sm leading-5 text-neutral-600">{text}</Text> : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}

/** 화면 쪽 알림은 열린 창 아래에 깔리므로 창 안에도 하나 둔다. */
export function ToastHost() {
  const insets = useSafeAreaInsets();
  const toast = useApp((s) => s.toast);
  const hide = useApp((s) => s.hideToast);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => hide(toast.id), toast.undo ? 6000 : 2800);
    return () => clearTimeout(timer);
  }, [toast, hide]);
  if (!toast) return null;
  return (
    <View className="absolute inset-x-5" style={{ top: insets.top + 60 }} pointerEvents="box-none">
      <View className="min-h-[48px] flex-row items-center justify-between gap-3 rounded-xl bg-neutral-900 pl-4" accessibilityLiveRegion="polite">
        <Text className="shrink py-3 text-sm text-white">{toast.text}</Text>
        {toast.undo ? (
          <Pressable
            className="min-h-[48px] justify-center px-4 active:opacity-60"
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
      <Button label="계속 쓰기" onPress={onClose} />
      <Button label="나가기" kind="plain" onPress={onLeave} />
    </Dialog>
  );
}
