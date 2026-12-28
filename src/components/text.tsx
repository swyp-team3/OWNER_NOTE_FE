import { Platform, Text as RNText, type TextProps } from "react-native";

const FONTS = [
  [/\bfont-(bold|extrabold)\b/, "Pretendard-Bold"],
  [/\bfont-semibold\b/, "Pretendard-SemiBold"],
  [/\bfont-medium\b/, "Pretendard-Medium"],
] as const;

/** 폰은 굵기마다 글꼴 파일이 따로라 className의 굵기를 글꼴 이름으로 바꾼다. 웹은 global.css의 Pretendard가 굵기를 다 갖고 있다. */
export const fontOf = (className = "") =>
  Platform.OS === "web"
    ? undefined
    : { fontFamily: FONTS.find(([word]) => word.test(className))?.[1] ?? "Pretendard-Regular", fontWeight: "normal" as const };

/** 아이폰은 기본값이면 한글을 낱말 중간에서 꺾는다. 화면 글자는 모두 이것을 쓴다. */
export const Text = ({ style, ...props }: TextProps) => (
  <RNText lineBreakStrategyIOS="hangul-word" {...props} style={[fontOf(props.className), style]} />
);
