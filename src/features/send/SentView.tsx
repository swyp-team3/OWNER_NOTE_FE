import { router, useFocusEffect } from "expo-router";
import type { ReactNode } from "react";
import { BackHandler, View } from "react-native";
import { COLOR, Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { Card, Pair, Screen } from "../../components/ui";
import { formatWon, quoteTotal, type Deal } from "../../lib/deal/deal";

type Step = { label: string; note: string; done?: boolean };

/** 잘 보냈다고 알려 주는 화면(9, 16-e) */
export function SentView({ title, text, deal, steps, children }: { title: string; text?: string; deal?: Deal; steps: Step[]; children: [ReactNode, ReactNode] }) {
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
    <Screen footer={<Pair wide>{children}</Pair>}>
      <View className="grow items-center justify-center gap-4 py-8">
        <View className="h-[76px] w-[76px] items-center justify-center rounded-full bg-main">
          <Icon name="check" size={36} color={COLOR.white} />
        </View>
        <Text className="text-2xl font-semibold text-neutral-900" accessibilityRole="header">
          {title}
        </Text>
        {text ? <Text className="text-center text-sm leading-6 text-neutral-600">{text}</Text> : null}
        {deal ? (
          <Card className="w-full">
            <View className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <View className="shrink gap-0.5">
                <Text className="text-base font-semibold text-neutral-900">{deal.customerName ? `${deal.customerName} 님` : "고객님"}</Text>
                <Text className="text-sm text-neutral-600">{deal.title}</Text>
              </View>
              <Text className="text-2xl font-bold text-neutral-900">{formatWon(quoteTotal(deal))}</Text>
            </View>
          </Card>
        ) : null}
        <Card className="w-full gap-5 py-5">
          {steps.map(({ label, note, done }, i) => (
            <View key={label} className="flex-row items-center gap-3">
              <View className={`h-6 w-6 items-center justify-center rounded-full ${done ? "bg-main-tint" : i === now ? "bg-main" : "bg-neutral-200"}`}>
                {done ? <Icon name="check" size={12} color={COLOR.main} /> : <Text className={`text-xs font-semibold ${i === now ? "text-white" : "text-neutral-600"}`}>{i + 1}</Text>}
              </View>
              <Text className={`flex-1 text-base ${i === now ? "font-semibold text-neutral-900" : "text-neutral-600"}`}>{label}</Text>
              <Text className={`text-xs ${i === now ? "font-medium text-main" : "text-neutral-600"}`}>{note}</Text>
            </View>
          ))}
        </Card>
      </View>
    </Screen>
  );
}
