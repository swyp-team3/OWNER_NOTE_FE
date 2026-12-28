import { router } from "expo-router";
import { View } from "react-native";
import { Art } from "../components/art";
import { Text } from "../components/text";
import { Button, Screen } from "../components/ui";
import { useApp } from "../store/useApp";

// 개발할 때와 팀 시험용 웹에만 있다. 출시 빌드에서는 번들에서 빠진다.
const fillSamples =
  __DEV__ || process.env.EXPO_PUBLIC_DEMO === "1" ? (require("../dev/DevTools") as typeof import("../dev/DevTools")).fillSamples : null;

// 1-a 첫 실행
export default function Start() {
  const patch = useApp((s) => s.patch);
  const go = () => {
    patch({ started: true });
    router.replace("/login");
  };
  return (
    <Screen
      open
      white
      footer={
        <>
          <Button label="시작하기" onPress={go} />
          {fillSamples ? (
            <Button
              small
              kind="plain"
              label="예시 거래로 둘러보기 (시험용)"
              onPress={() => {
                fillSamples();
                router.replace("/");
              }}
            />
          ) : null}
        </>
      }
    >
      <View className="gap-1.5 pt-10">
        <Text className="text-2xl font-semibold leading-9 text-neutral-900" accessibilityRole="header">
          음성으로{"\n"}견적서를 작성해 보세요
        </Text>
        <Text className="text-sm text-neutral-600">견적서 작성부터 입금 확인까지 관리</Text>
      </View>
      <View className="grow items-center justify-center py-10">
        <Art name="mic" size={176} />
      </View>
    </Screen>
  );
}
