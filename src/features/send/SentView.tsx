import { router, useFocusEffect } from "expo-router";
import type { ReactNode } from "react";
import { BackHandler, View } from "react-native";
import { COLOR, Icon } from "../../components/icon";
import { Dot, pastFade } from "../../components/steps";
import { Text } from "../../components/text";
import { Screen } from "../../components/ui";
import { Tile } from "../deal/parts";

/** 다 보낸 뒤의 뒤로 가기는 쓰던 화면이 아니라 홈으로 간다. */
export function useBackHome() {
  useFocusEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      router.dismissTo("/");
      return true;
    });
    return () => back.remove();
  });
}

/** 잘 보냈다고 알려 주는 화면(9 견적서, 16-e 청구서). steps의 마지막이 지금 단계다. */
export function SentView({ title, steps, children }: { title: string; steps: readonly string[]; children: ReactNode }) {
  useBackHome();
  const home = () => router.dismissTo("/");
  const last = steps.length - 1;
  return (
    <Screen page="sent" title="" left="back" onLeft={home}>
      <View className="items-center pt-[3.0625rem]">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-[#7683ff]">
          <Icon name="check" size={40} color={COLOR.white} />
        </View>
        <Text className="mt-6 text-center text-xl font-semibold text-neutral-900" accessibilityRole="header">
          {title}
        </Text>
        <View className="mt-2 w-full">{children}</View>
        <View className="mt-6 gap-2">
          {steps.map((label, i) => (
            <View key={label} className="flex-row items-center gap-2" style={i < last ? pastFade(last - i) : undefined} accessible accessibilityLabel={`${label} ${i < last ? "완료" : "진행 중"}`}>
              <Dot at={i < last ? "past" : "now"} />
              <Text className={`text-sm ${i < last ? "font-medium text-main-past" : "font-semibold text-main"}`}>{label}</Text>
            </View>
          ))}
        </View>
        <View className="mt-[4.5625rem] w-full">
          <Tile tone="done" label="홈으로" onPress={home} />
        </View>
      </View>
    </Screen>
  );
}
