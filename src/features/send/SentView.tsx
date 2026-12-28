import { router, useFocusEffect } from "expo-router";
import type { ReactNode } from "react";
import { BackHandler, View } from "react-native";
import { Text } from "../../components/text";
import { Card, Pair, Screen, type Tab } from "../../components/ui";

type Step = { label: string; note: string; done?: boolean };

/** 잘 보냈다고 알려 주는 화면(9, 16-e) */
export function SentView({ title, text, steps, tab, children }: { title: string; text: string; steps: Step[]; tab: Tab; children: [ReactNode, ReactNode] }) {
  // 다 보낸 뒤의 뒤로 가기는 쓰던 화면이 아니라 홈으로 간다.
  useFocusEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      router.dismissTo("/");
      return true;
    });
    return () => back.remove();
  });
  const now = steps.findIndex((step) => !step.done);
  return (
    <Screen tab={tab} footer={<Pair>{children}</Pair>}>
      <View className="grow items-center justify-center gap-4 py-8">
        <View className="h-24 w-24 items-center justify-center rounded-full bg-neutral-900">
          <Text className="text-4xl text-white">✓</Text>
        </View>
        <Text className="text-2xl font-bold text-neutral-900" accessibilityRole="header">
          {title}
        </Text>
        <Text className="text-center text-[15px] leading-6 text-neutral-600">{text}</Text>
        <Card soft className="w-full">
          {steps.map(({ label, note, done }, i) => (
            <View key={label} className="flex-row items-center gap-3">
              <View className={`h-6 w-6 items-center justify-center rounded-full border ${done ? "border-neutral-900 bg-neutral-900" : "border-neutral-400 bg-white"}`}>
                <Text className={`text-xs font-bold ${done ? "text-white" : "text-neutral-700"}`}>{done ? "✓" : i + 1}</Text>
              </View>
              <Text className={`flex-1 text-[15px] ${i === now ? "font-bold" : ""} ${done || i === now ? "text-neutral-900" : "text-neutral-500"}`}>{label}</Text>
              <Text className="text-[13px] text-neutral-600">{note}</Text>
            </View>
          ))}
        </Card>
      </View>
    </Screen>
  );
}
