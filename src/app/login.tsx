import { router } from "expo-router";
import { Platform, Pressable, View } from "react-native";
import { Text } from "../components/text";
import { Screen } from "../components/ui";
import { GUEST, useApp } from "../store/useApp";

// 1-b 로그인. 실제 로그인은 백엔드가 정해지면 붙인다.
export default function Login() {
  const patch = useApp((s) => s.patch);
  const login = (name: string) => {
    patch({ signedIn: name, started: true });
    router.replace("/");
  };
  return (
    <Screen open white>
      <View className="gap-1.5 pb-8 pt-10">
        <Text className="text-2xl font-semibold leading-9 text-neutral-900" accessibilityRole="header">
          로그인하고{"\n"}시작해 보세요
        </Text>
        <Text className="text-sm text-neutral-600">견적서 작성부터 입금 확인까지 관리</Text>
      </View>
      <Social label="카카오로 계속하기" box="bg-[#fee500]" ink="text-black" onPress={() => login("카카오")} />
      {Platform.OS === "android" ? null : <Social label="Apple로 계속하기" box="bg-black" ink="text-white" onPress={() => login("Apple")} />}
      <Pressable className="min-h-[44px] items-center justify-center self-center px-4 active:opacity-50" accessibilityRole="button" onPress={() => login(GUEST)}>
        <Text className="text-sm text-neutral-600 underline">로그인 없이 둘러보기</Text>
      </Pressable>
      <Text className="mt-auto text-center text-xs leading-5 text-neutral-600">
        계속하면 이용약관 및 개인정보 처리방침에 동의하게 됩니다{"\n"}(지금은 화면만 있고 실제 로그인은 하지 않아요)
      </Text>
    </Screen>
  );
}

function Social({ label, box, ink, onPress }: { label: string; box: string; ink: string; onPress: () => void }) {
  return (
    <Pressable className={`min-h-[50px] items-center justify-center rounded-lg active:scale-[0.97] active:opacity-80 ${box}`} accessibilityRole="button" onPress={onPress}>
      <Text className={`text-base font-medium ${ink}`}>{label}</Text>
    </Pressable>
  );
}
