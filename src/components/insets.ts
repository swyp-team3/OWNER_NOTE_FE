import { Platform } from "react-native";
import { useSafeAreaInsets as useDevice } from "react-native-safe-area-context";

/** 피그마의 상태 줄 높이 */
const STATUS_BAR = 62;

/** 상태 줄 높이는 폰마다 다르다(안드로이드가 낮다). 위쪽 자리를 피그마 값으로 맞춰 어느 폰에서나 같은 높이에서 시작하게 한다. */
export function useSafeAreaInsets() {
  const insets = useDevice();
  return Platform.OS === "web" ? insets : { ...insets, top: Math.max(insets.top, STATUS_BAR) };
}
