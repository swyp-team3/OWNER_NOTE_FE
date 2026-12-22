import { useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";

/** 처음과 달라진 칸이 있으면 나가기 전에 묻는다. 저장한 뒤의 이동은 돌려준 함수로 감싸야 묻지 않는다. */
export function useUnsavedGuard(form: unknown, enabled = true) {
  const navigation = useNavigation();
  const [initial] = useState(() => JSON.stringify(form));
  const [leaving, setLeaving] = useState(false);
  const leave = useRef<(() => void) | null>(null);

  usePreventRemove(enabled && !leaving && JSON.stringify(form) !== initial, ({ data }) => {
    Alert.alert("저장하지 않고 나갈까요?", "저장하지 않은 내용은 사라져요.", [
      { text: "계속 쓰기", style: "cancel" },
      { text: "나가기", style: "destructive", onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  // 차단이 풀린 렌더 뒤에 이동해야 저장하고 나갈 때 묻지 않는다.
  useEffect(() => {
    if (leaving) leave.current?.();
  }, [leaving]);

  return (go: () => void) => {
    leave.current = go;
    setLeaving(true);
  };
}
