import { Text as RNText, type TextProps } from "react-native";

/** 아이폰은 기본값이면 한글을 낱말 중간에서 꺾는다. 화면 글자는 모두 이것을 쓴다. */
export const Text = (props: TextProps) => <RNText lineBreakStrategyIOS="hangul-word" {...props} />;
