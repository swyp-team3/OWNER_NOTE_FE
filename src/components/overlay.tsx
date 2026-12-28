import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { Text } from "./text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../store/useApp";
import { Button, TextLink } from "./ui";

type OverlayProps = { open: boolean; onClose: () => void; title: string; text?: string; children?: ReactNode };

/** 아래에서 올라오는 창. 동작 줄이기를 켠 폰에서는 움직이지 않고 나타난다. */
export function Sheet({ open, onClose, title, text, children }: OverlayProps) {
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
              className="rounded-t-3xl bg-white"
              contentContainerClassName="gap-3 px-5 pt-3"
              contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
              keyboardShouldPersistTaps="handled"
              accessibilityViewIsModal
            >
              <View className="h-1 w-10 self-center rounded-full bg-neutral-300" />
              <Text className="pt-2 text-xl font-bold text-neutral-900" accessibilityRole="header">
                {title}
              </Text>
              {text ? <Text className="text-[15px] leading-6 text-neutral-600">{text}</Text> : null}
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
        <View className="w-full max-w-[400px] gap-3 self-center rounded-2xl bg-white p-5" accessibilityViewIsModal>
          <Text className="text-lg font-bold text-neutral-900" accessibilityRole="header">
            {title}
          </Text>
          {text ? <Text className="text-[15px] leading-6 text-neutral-600">{text}</Text> : null}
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
        <Text className="shrink py-3 text-[15px] text-white">{toast.text}</Text>
        {toast.undo ? (
          <Pressable
            className="min-h-[48px] justify-center px-4 active:opacity-60"
            accessibilityRole="button"
            onPress={() => {
              toast.undo?.();
              hide(toast.id);
            }}
          >
            <Text className="text-[15px] font-bold text-white">되돌리기</Text>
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
export function LeaveDialog({ open, onClose, onLeave, title = "작성을 그만할까요?", text }: { open: boolean; onClose: () => void; onLeave: () => void; title?: string; text: string }) {
  return (
    <Dialog open={open} onClose={onClose} title={title} text={text}>
      <Button label="나가기" onPress={onLeave} />
      <TextLink label="계속 쓰기" center onPress={onClose} />
    </Dialog>
  );
}
