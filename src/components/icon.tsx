import { Image } from "react-native";
import { useScale } from "./scale";

// 피그마 DesignSystem의 아이콘 원본. 그곳에 없는 clipboard, message-square, phone, rotate-ccw, x만 Feather다.
const ICONS = {
  bell: require("../../assets/icons/bell.png"),
  calendar: require("../../assets/icons/calendar.png"),
  check: require("../../assets/icons/check.png"),
  "chevron-down": require("../../assets/icons/chevron-down.png"),
  "chevron-left": require("../../assets/icons/chevron-left.png"),
  "chevron-right": require("../../assets/icons/chevron-right.png"),
  clipboard: require("../../assets/icons/clipboard.png"),
  copy: require("../../assets/icons/copy.png"),
  "credit-card": require("../../assets/icons/credit-card.png"),
  "edit-2": require("../../assets/icons/edit-2.png"),
  "file-text": require("../../assets/icons/file-text.png"),
  home: require("../../assets/icons/home.png"),
  "home-fill": require("../../assets/icons/home-fill.png"),
  "message-square": require("../../assets/icons/message-square.png"),
  mic: require("../../assets/icons/mic.png"),
  minus: require("../../assets/icons/minus.png"),
  phone: require("../../assets/icons/phone.png"),
  plus: require("../../assets/icons/plus.png"),
  "rotate-ccw": require("../../assets/icons/rotate-ccw.png"),
  user: require("../../assets/icons/user.png"),
  x: require("../../assets/icons/x.png"),
};
export type IconName = keyof typeof ICONS;

export const COLOR = { dark: "#222832", ink: "#040811", gray: "#6f737c", hint: "#a4a8af", main: "#4f42ff", white: "#ffffff" };

/** 피그마의 그림자. card는 견적서 쓰기 화면의 카드, float는 홈 카드, action은 고르는 카드 */
export const SHADOW = {
  card: { boxShadow: "0 1px 3px rgba(23,28,41,0.06)" },
  float: { boxShadow: "0 2px 24px rgba(16,16,67,0.16)" },
  action: { boxShadow: "0 2px 16px rgba(16,16,67,0.06)" },
  sheet: { boxShadow: "0 6px 18px rgba(16,16,67,0.24)" },
};

export const Icon = ({ name, size = 20, color = COLOR.dark }: { name: IconName; size?: number; color?: string }) => {
  const side = size * useScale();
  return <Image source={ICONS[name]} style={{ width: side, height: side, tintColor: color }} accessible={false} />;
};
