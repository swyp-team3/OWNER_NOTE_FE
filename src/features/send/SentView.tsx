import { router, useFocusEffect } from "expo-router";
import type { ReactNode } from "react";
import { BackHandler, View } from "react-native";
import { COLOR, Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { Screen } from "../../components/ui";
import { formatWon, quoteTotal, type Deal } from "../../lib/deal/deal";
import { BottomBar, Duo, Panel } from "../estimate/parts";

type Step = { label: string; note: string; done?: boolean };

/** 다 보낸 뒤의 뒤로 가기는 쓰던 화면이 아니라 홈으로 간다. */
export function useBackHome() {
  useFocusEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      router.dismissTo("/");
      return true;
    });
    return () => back.remove();
  });
}

/** 잘 보냈다고 알려 주는 화면(9) */
export function SentView({ title, text, deal, steps, children }: { title: string; text?: string; deal?: Deal; steps: Step[]; children: [ReactNode, ReactNode] }) {
  useBackHome();
  const now = steps.findIndex((step) => !step.done);
  return (
    <Screen
      page="make"
      smallTitle
      look="make"
      footer={
        <BottomBar>
          <Duo>{children}</Duo>
        </BottomBar>
      }
    >
      <View className="-mb-2 grow justify-center gap-4">
        <View className="items-center gap-4">
          <View className="h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-main">
            <Icon name="check" size={36} color={COLOR.white} />
          </View>
          <View className="gap-1">
            <Text className="text-center text-2xl font-semibold text-neutral-950" accessibilityRole="header">
              {title}
            </Text>
            {text ? <Text className="text-center text-sm text-neutral-600">{text}</Text> : null}
          </View>
        </View>
        {deal ? (
          <Panel className="flex-row items-center gap-3 p-4">
            <View className="flex-1 gap-0.5">
              <Text className="text-base font-semibold text-neutral-950">{deal.customerName ? `${deal.customerName} 님` : "고객님"}</Text>
              <Text className="text-sm text-neutral-700">{deal.title}</Text>
            </View>
            <Text className="text-2xl font-semibold text-neutral-950">{formatWon(quoteTotal(deal))}</Text>
          </Panel>
        ) : null}
        <Panel className="px-4 py-2">
          {steps.map(({ label, note, done }, i) => (
            <View key={label} className="flex-row items-center gap-3 py-3">
              <View className={`h-6 w-6 items-center justify-center rounded-full ${done ? "bg-main-tint" : i === now ? "bg-main" : "bg-neutral-200"}`}>
                {done ? <Icon name="check" size={12} color={COLOR.main} /> : <Text className={`text-xs font-semibold ${i === now ? "text-white" : "text-neutral-600"}`}>{i + 1}</Text>}
              </View>
              <Text className={`flex-1 ${i === now ? "text-lg font-semibold text-neutral-950" : "text-base text-neutral-600"}`}>{label}</Text>
              <Text className={`${i === now ? "text-sm font-medium text-main" : "text-xs text-neutral-600"}`}>{note}</Text>
            </View>
          ))}
        </Panel>
      </View>
    </Screen>
  );
}
