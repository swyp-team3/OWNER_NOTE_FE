import { Image } from "react-native";

// Feather Icons(피그마 댓글 #113). data/feather를 work/tools/icons.py로 구운 그림이다.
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
  user: require("../../assets/icons/user.png"),
  x: require("../../assets/icons/x.png"),
};
export type IconName = keyof typeof ICONS;

export const COLOR = { dark: "#212832", gray: "#7b828d", main: "#4e41ff", white: "#ffffff" };

export const Icon = ({ name, size = 20, color = COLOR.dark }: { name: IconName; size?: number; color?: string }) => (
  <Image source={ICONS[name]} style={{ width: size, height: size, tintColor: color }} accessible={false} />
);
