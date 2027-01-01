import type { ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { currentStep, formatWon, fullName, remaining, STEP_LABELS, type Deal } from "../../lib/deal/deal";
import { openDeal } from "./parts";

/** 점으로 잇는 진행 단계(피그마 stepItem, stepConnector). 점선은 4 칠하고 4 비운다. */
export function ProgressBar({ deal }: { deal: Deal }) {
  // 거래 카드의 지금 단계는 거래 상세와 다르다(피그마 1554:4326, 4696, 4802)
  const now = deal.stage === "confirmed" ? 1 : deal.stage === "billing" ? 4 : currentStep(deal.stage);
  // 점선이 화면 폭만큼 길어지므로 칸 수를 넉넉히 두고 넘치는 것은 자른다.
  const dashes = Math.ceil((useWindowDimensions().width - 104) / 40);
  return (
    <View className="flex-row py-[0.5625rem]" accessible accessibilityLabel={`진행 단계 ${STEP_LABELS[now] ?? "입금 완료"}`}>
      {STEP_LABELS.map((label, i) => {
        const last = i === STEP_LABELS.length - 1;
        return (
          <View key={label} className={last ? "w-10" : "flex-1"}>
            {last ? null : (
              <View className={`absolute -right-[0.425rem] top-[0.59375rem] h-px flex-row gap-1 overflow-hidden ${i === now ? "left-[2.0625rem]" : "left-[1.6875rem]"}`}>
                {Array.from({ length: dashes }, (_, n) => (
                  <View key={n} className={`h-px w-1 shrink-0 ${i < now ? "bg-main" : "bg-neutral-200"}`} />
                ))}
              </View>
            )}
            <View className="w-10 items-center gap-1">
              <View className={`h-[1.125rem] w-[1.125rem] items-center justify-center rounded-full ${i === now ? "bg-main-halo" : ""}`}>
                <View className={`h-2 w-2 rounded-full ${i <= now ? "bg-main" : "border-2 border-neutral-200 bg-white"}`} />
              </View>
              <Text className={`text-2xs ${i === now ? "font-semibold text-main" : i < now ? "text-neutral-600" : "text-neutral-500"}`}>{label}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

type Props = { deal: Deal; badge: ReactNode; amount?: boolean; arrow?: boolean; action?: ReactNode; below?: ReactNode };

/** 홈과 단계별 목록의 거래 카드 */
export function StageCard({ deal, badge, amount, arrow, action, below }: Props) {
  const who = fullName(deal);
  return (
    <View className="gap-2 rounded-lg bg-white p-4">
      <Pressable className="gap-2 active:opacity-60" accessibilityRole="button" accessibilityHint="거래 상세로 이동" onPress={() => openDeal(deal)}>
        <View className="flex-row items-center justify-between gap-2">
          {badge}
          {arrow ? <Icon name="chevron-right" size={16} /> : null}
        </View>
        {amount ? (
          <View className={`gap-1.5 ${action ? "pr-[5.875rem]" : ""}`}>
            <Text className="text-base font-semibold text-neutral-900">{deal.title}</Text>
            <View className="flex-row items-center gap-2">
              {who ? (
                <>
                  <Text className="shrink text-xs text-neutral-500">{who}</Text>
                  <View className="h-3 w-px bg-neutral-200" />
                </>
              ) : null}
              <Text className="text-xs text-neutral-500">{formatWon(remaining(deal))}</Text>
            </View>
          </View>
        ) : (
          <View className="flex-row items-center gap-2">
            <Text className="shrink text-base font-semibold text-neutral-900">{deal.title}</Text>
            {who ? (
              <>
                <View className="h-3 w-px bg-neutral-300" />
                <Text className="max-w-[50%] shrink-0 text-base font-semibold text-neutral-900">{who}</Text>
              </>
            ) : null}
          </View>
        )}
      </Pressable>
      {action ? <View className="absolute right-4 top-12">{action}</View> : null}
      <ProgressBar deal={deal} />
      {below}
    </View>
  );
}
