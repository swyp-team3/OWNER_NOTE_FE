import { Platform } from "react-native";
import { useSafeAreaInsets as useDevice } from "react-native-safe-area-context";

/** 피그마의 상태 줄 높이 */
const STATUS_BAR = 62;

/** 보여 주기용 웹의 폰 틀이 가리는 위아래 높이. 보통 웹에는 없다. */
const framed = (side: "top" | "bottom") => Number((typeof document !== "undefined" && document.documentElement.dataset[side]) || 0);

/** 상태 줄 높이는 폰마다 다르다(안드로이드가 낮다). 위쪽 자리를 피그마 값으로 맞춰 어느 폰에서나 같은 높이에서 시작하게 한다. */
export function useSafeAreaInsets() {
  const insets = useDevice();
  return Platform.OS === "web" ? { ...insets, top: framed("top") || insets.top, bottom: framed("bottom") || insets.bottom } : { ...insets, top: Math.max(insets.top, STATUS_BAR) };
}
