import { router } from "expo-router";
import { Platform, View } from "react-native";
import { Text } from "../components/text";
import { Button, MicIcon, Screen } from "../components/ui";
import { useApp } from "../store/useApp";

// 1-b 로그인. 실제 로그인은 백엔드가 정해지면 붙인다.
export default function Login() {
  const patch = useApp((s) => s.patch);
  const login = (name: string) => {
    patch({ signedIn: name, started: true });
    router.replace("/");
  };
  return (
    <Screen hideTabs>
      <View className="grow items-center justify-center gap-4 py-10">
        <View className="h-28 w-28 items-center justify-center rounded-full bg-neutral-100">
          <MicIcon size={48} color="#262626" />
        </View>
        <Text className="text-center text-2xl font-bold leading-9 text-neutral-900" accessibilityRole="header">
          로그인하고{"\n"}시작해 보세요
        </Text>
        <Text className="text-center text-[15px] leading-6 text-neutral-600">견적서 작성부터 입금 확인까지{"\n"}한곳에서 관리할 수 있어요.</Text>
      </View>
      <View className="gap-2.5">
        <Button label="카카오로 계속하기" kind="soft" onPress={() => login("카카오")} />
        {Platform.OS === "android" ? null : <Button label="Apple로 계속하기" kind="plain" onPress={() => login("Apple")} />}
        <Text className="pt-1 text-center text-[13px] leading-5 text-neutral-600">
          계속하면 이용약관 및 개인정보 처리방침에 동의하게 됩니다{"\n"}(지금은 화면만 있고 실제 로그인은 하지 않아요)
        </Text>
      </View>
    </Screen>
  );
}
