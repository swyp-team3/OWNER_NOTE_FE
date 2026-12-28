import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { currentStep, formatWon, fullName, remaining, STEP_LABELS, type Deal } from "../../lib/deal/deal";
import { openDeal } from "./parts";

/** 점으로 잇는 진행 단계. 지난 단계는 채운 점, 지금 단계는 테두리가 있는 점 */
export function ProgressBar({ deal }: { deal: Deal }) {
  const now = currentStep(deal.stage);
  return (
    <View className="flex-row" accessible accessibilityLabel={`진행 단계 ${STEP_LABELS[now] ?? "입금 완료"}`}>
      {STEP_LABELS.map((label, i) => (
        <View key={label} className="flex-1 items-center gap-1">
          <View className="h-5 w-full items-center justify-center">
            {i ? <Dashes on={i <= now} side="left" /> : null}
            {i < STEP_LABELS.length - 1 ? <Dashes on={i < now} side="right" /> : null}
            {i === now ? (
              <View className="h-[18px] w-[18px] items-center justify-center rounded-full bg-main-line">
                <View className="h-2 w-2 rounded-full bg-main" />
              </View>
            ) : (
              <View className={`h-2 w-2 rounded-full ${i < now ? "bg-main" : "border border-neutral-300 bg-white"}`} />
            )}
          </View>
          <Text className={`text-xs ${i === now ? "font-semibold text-main" : i < now ? "text-neutral-700" : "text-neutral-500"}`}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

function Dashes({ on, side }: { on: boolean; side: "left" | "right" }) {
  return (
    <View className={`absolute flex-row justify-evenly ${side === "left" ? "left-0 right-1/2 pr-2" : "left-1/2 right-0 pl-2"}`}>
      {[0, 1, 2, 3].map((n) => (
        <View key={n} className={`h-px w-1 ${on ? "bg-main" : "bg-neutral-300"}`} />
      ))}
    </View>
  );
}

type Props = { deal: Deal; badge: ReactNode; amount?: boolean; arrow?: boolean; action?: ReactNode; below?: ReactNode };

/** 홈과 단계별 목록의 거래 카드 */
export function StageCard({ deal, badge, amount, arrow, action, below }: Props) {
  const who = fullName(deal);
  return (
    <View className="gap-3 rounded-xl bg-white p-4">
      <Pressable className="gap-1.5 active:opacity-60" accessibilityRole="button" accessibilityHint="거래 상세로 이동" onPress={() => openDeal(deal)}>
        <View className="flex-row items-center justify-between">
          {badge}
          {arrow ? <Icon name="chevron-right" size={18} /> : null}
        </View>
        <View className={action ? "gap-1 pr-24" : "gap-1"}>
          <View className="flex-row flex-wrap items-center gap-x-2">
            <Text className="text-base font-semibold text-neutral-900">{deal.title}</Text>
            {!amount && who ? <Text className="text-[15px] font-medium text-neutral-700">{who}</Text> : null}
          </View>
          {amount ? <Text className="text-[13px] text-neutral-600">{[who, formatWon(remaining(deal))].filter(Boolean).join("  |  ")}</Text> : null}
        </View>
      </Pressable>
      {action ? <View className="absolute right-4 top-10">{action}</View> : null}
      <ProgressBar deal={deal} />
      {below}
    </View>
  );
}
