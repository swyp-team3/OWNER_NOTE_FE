import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Icon, COLOR } from "../../../components/icon";
import { Dot, pastFade } from "../../../components/steps";
import { Text } from "../../../components/text";
import { NotFound, Screen } from "../../../components/ui";
import { Tile } from "../../../features/deal/parts";
import { useBackHome } from "../../../features/send/SentView";
import { monthDay } from "../../../lib/deal/date";
import { formatWon, remaining } from "../../../lib/deal/deal";
import { useDeal } from "../../../store/useApp";

const PAST = ["견적서 작성", "견적서 발송", "견적서 확정", "작업 · 납품", "청구"];

// 16-e 청구서 보내기 완료
export default function BillSent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  useBackHome();
  if (!deal) return <NotFound />;
  const home = () => router.dismissTo("/");
  return (
    <Screen page="sent" title="" left="back" onLeft={home}>
      <View className="grow items-center justify-center pb-10">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-[#7683ff]">
          <Icon name="check" size={40} color={COLOR.white} />
        </View>
        <Text className="mt-6 text-center text-xl font-semibold text-neutral-900" accessibilityRole="header">
          청구서를 보냈어요
        </Text>
        <Text className="mt-2 text-center text-base text-neutral-700">
          {deal.dueDate ? `${monthDay(deal.dueDate)}에 ` : ""}
          {formatWon(remaining(deal))}이 입금될 예정이에요.{"\n"}입금 확인 후 입금을 등록해주세요.
        </Text>
        <View className="mt-6 gap-2">
          {PAST.map((label, i) => (
            <View key={label} className="flex-row items-center gap-2" style={pastFade(PAST.length - i)} accessible accessibilityLabel={`${label} 완료`}>
              <Dot at="past" />
              <Text className="text-sm font-medium text-main-past">{label}</Text>
            </View>
          ))}
          <View className="flex-row items-center gap-2" accessible accessibilityLabel="입금 확인 진행 중">
            <Dot at="now" />
            <Text className="text-sm font-semibold text-main">입금 확인</Text>
          </View>
        </View>
        <View className="mt-[3.125rem] w-[8.1875rem]">
          <Tile tone="home" label="홈으로" onPress={home} />
        </View>
      </View>
    </Screen>
  );
}
