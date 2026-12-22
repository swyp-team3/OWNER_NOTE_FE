import { Tabs } from "expo-router";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#1d4ed8",
        tabBarInactiveTintColor: "#475569",
        // 아이콘 패키지가 없어 글자만 쓴다. tabBarIcon을 비워 두면 expo-router가 대체 글리프를 그린다.
        tabBarIcon: () => null,
        tabBarIconStyle: { display: "none" },
        tabBarLabelPosition: "beside-icon",
        tabBarLabelStyle: { fontSize: 15, fontWeight: "600", marginStart: 0, marginEnd: 0 },
        tabBarItemStyle: { flex: 1 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "홈" }} />
      <Tabs.Screen name="estimates" options={{ title: "견적" }} />
      <Tabs.Screen name="ledger" options={{ title: "장부" }} />
      <Tabs.Screen name="me" options={{ title: "내 정보" }} />
    </Tabs>
  );
}
