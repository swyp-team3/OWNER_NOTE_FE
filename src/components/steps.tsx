import { View } from "react-native";

/** 세로 진행 단계의 점: 지난 단계, 지금 단계, 남은 단계 */
export const Dot = ({ at }: { at: "past" | "now" | "next" }) => (
  <View className={`h-[1.125rem] w-[1.125rem] items-center justify-center rounded-full ${at === "now" ? "bg-main-halo" : ""}`}>
    <View className={`h-2 w-2 rounded-full ${at === "now" ? "bg-main" : at === "past" ? "bg-[#7683ff]" : "border-[1.5px] border-neutral-200 bg-white"}`} />
  </View>
);

/** 지난 단계는 지금에서 멀수록 옅어진다 */
export const pastFade = (away: number) => ({ opacity: Math.max(1 - (away - 1) * 0.25, 0.4) });
