import "../../global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Appearance, Platform, View } from "react-native";
import { ToastHost } from "../components/overlay";

// 안드로이드는 app.json의 userInterfaceStyle만으로는 확인 창이 폰의 다크 모드를 따라간다.
if (Platform.OS !== "web") Appearance.setColorScheme("light");

export default function RootLayout() {
  return (
    <View className="flex-1 bg-neutral-300">
      <View className="mx-auto w-full max-w-[430px] flex-1 bg-white">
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
