import "../../global.css";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Appearance, Platform, View } from "react-native";
import { ToastHost } from "../components/overlay";
import "../components/scale";

// 안드로이드는 app.json의 userInterfaceStyle만으로는 확인 창이 폰의 다크 모드를 따라간다.
if (Platform.OS !== "web") Appearance.setColorScheme("light");

export default function RootLayout() {
  const [ready, failed] = useFonts({
    "Pretendard-Regular": require("../../assets/fonts/Pretendard-Regular.ttf"),
    "Pretendard-Medium": require("../../assets/fonts/Pretendard-Medium.ttf"),
    "Pretendard-SemiBold": require("../../assets/fonts/Pretendard-SemiBold.ttf"),
    "Pretendard-Bold": require("../../assets/fonts/Pretendard-Bold.ttf"),
  });
  if (!ready && !failed) return null;
  return (
    <View className="flex-1 bg-neutral-200">
      <View className="mx-auto w-full max-w-[768px] flex-1 bg-white">
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          {["index", "list", "new/index", "settle", "settings/index"].map((name) => (
            <Stack.Screen key={name} name={name} options={{ animation: "none" }} />
          ))}
        </Stack>
        <ToastHost />
      </View>
    </View>
  );
}
