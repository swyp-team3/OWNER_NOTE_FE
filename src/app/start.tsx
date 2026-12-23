import { router } from "expo-router";
import { Text, View } from "react-native";
import { Button, MicIcon, Screen, TextLink } from "../components/ui";
import { useApp } from "../store/useApp";

// 개발할 때와 팀 시험용 웹에만 있다. 출시 빌드에서는 번들에서 빠진다.
const fillSamples =
  __DEV__ || process.env.EXPO_PUBLIC_DEMO === "1" ? (require("../dev/DevTools") as typeof import("../dev/DevTools")).fillSamples : null;

// 1-a 첫 실행
export default function Start() {
  const patch = useApp((s) => s.patch);
  const go = (href: "/new" | "/login") => {
    patch({ started: true });
    router.replace("/");
    router.push(href);
  };
  return (
    <Screen
      hideTabs
      footer={
        <>
          <Button label="말로 첫 견적 써 보기" onPress={() => go("/new")} />
          <Text className="text-center text-[13px] text-neutral-600">가입 없이 바로 써 볼 수 있어요</Text>
          <TextLink label="이미 계정이 있어요" center onPress={() => go("/login")} />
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
      <View className="grow items-center justify-center gap-4 py-10">
        <View className="h-44 w-44 items-center justify-center rounded-full bg-neutral-100">
          <MicIcon size={72} color="#262626" />
        </View>
        <Text className="text-center text-3xl font-bold leading-10 tracking-tight text-neutral-900" accessibilityRole="header">
          말 한마디로{"\n"}견적서 끝
        </Text>
        <Text className="text-center text-[15px] leading-6 text-neutral-600">
          작업 내용을 말하면 견적서가 만들어지고,{"\n"}보낸 견적이 입금될 때까지 챙겨 드려요.
        </Text>
      </View>
    </Screen>
  );
}
