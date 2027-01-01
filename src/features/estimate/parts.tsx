import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SHADOW } from "../../components/icon";
import { useScale } from "../../components/scale";

/** 견적서 쓰기 화면의 흰 카드. 안쪽 여백과 간격은 화면마다 달라 className으로 준다. */
export const Panel = ({ children, className = "gap-3 p-4" }: { children: ReactNode; className?: string }) => (
  <View className={`rounded-xl bg-white ${className}`} style={SHADOW.card}>
    {children}
  </View>
);

/** 위에 선이 있는 흰 아래 칸. Screen의 footer 안에 넣는다. */
export function BottomBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="-m-4 border-t border-neutral-200 bg-white p-4">
      {children}
      <View className="absolute inset-x-0 bg-white" style={{ height: insets.bottom, bottom: -insets.bottom }} />
    </View>
  );
}

/** 왼쪽 버튼의 너비가 정해진 두 버튼 */
export const Duo = ({ children, left = 120 }: { children: [ReactNode, ReactNode]; left?: number }) => (
  <View className="flex-row gap-2">
    <View style={{ width: left * useScale() }}>{children[0]}</View>
    <View className="flex-1">{children[1]}</View>
  </View>
);
