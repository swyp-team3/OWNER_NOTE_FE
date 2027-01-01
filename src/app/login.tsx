import { router } from "expo-router";
import { Platform, Pressable, View } from "react-native";
import { Art, type ArtName } from "../components/art";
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
    <Screen open page="white">
      <View className="-mt-6 gap-2 pb-9">
        <Text className="text-2xl font-medium text-black" accessibilityRole="header">
          로그인하고{"\n"}시작해 보세요
        </Text>
        <Text className="text-sm text-neutral-700">견적서 작성부터 입금 확인까지 관리</Text>
      </View>
      <Social art="kakao" size={18} label="카카오로 계속하기" box="bg-[#fee500]" ink="text-black/[0.85]" onPress={() => login("카카오")} />
      {Platform.OS === "android" ? null : <Social art="apple" size={21.33} label="Apple로 계속하기" box="bg-black" ink="text-white" onPress={() => login("Apple")} />}
      <Pressable className="mt-2 min-h-[2.25rem] items-center justify-center rounded-md px-4 py-1 active:bg-neutral-100" accessibilityRole="button" hitSlop={4} onPress={() => login(GUEST)}>
        <Text className="text-sm font-medium text-neutral-600 underline">로그인 없이 둘러보기</Text>
      </Pressable>
      <Text className="mt-auto text-center text-xs text-neutral-500">
        계속하면 이용약관 및 개인정보 처리방침에 동의하게 됩니다{"\n"}(지금은 화면만 있고 실제 로그인은 하지 않아요)
      </Text>
    </Screen>
  );
}

function Social({ art, size, label, box, ink, onPress }: { art: ArtName; size: number; label: string; box: string; ink: string; onPress: () => void }) {
  return (
    <Pressable className={`min-h-[3rem] flex-row items-center justify-center gap-3 rounded-md p-3 active:scale-[0.97] active:opacity-80 ${box}`} accessibilityRole="button" onPress={onPress}>
      <Art name={art} size={size} />
      <Text className={`text-base font-medium ${ink}`}>{label}</Text>
    </Pressable>
  );
}
