import "../../global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Appearance } from "react-native";

// 안드로이드는 app.json의 userInterfaceStyle만으로는 확인 창이 폰의 다크 모드를 따라간다.
Appearance.setColorScheme("light");

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
