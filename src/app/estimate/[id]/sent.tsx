import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Text } from "../../../components/text";
import { NotFound } from "../../../components/ui";
import { SentView } from "../../../features/send/SentView";
import { formatWon, fullName, quoteTotal } from "../../../lib/deal/deal";
import { useDeal } from "../../../store/useApp";

// 9 견적서 보내기 완료
export default function Sent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  if (!deal) return <NotFound />;
  const who = fullName(deal);
  return (
    <SentView title="견적서를 보냈어요" steps={["견적서 작성", "견적서 발송", "견적서 확정"]}>
      <View className="items-center gap-2 rounded-xl bg-white p-4">
        <View className="flex-row flex-wrap items-center justify-center gap-x-1">
          <Text className="text-base text-neutral-700">{who ? `${who}님` : "고객님"}</Text>
          <View className="h-3.5 w-px bg-neutral-200" />
          <Text className="text-base text-neutral-700">{deal.title}</Text>
        </View>
        <Text className="text-xl font-semibold text-neutral-900">{formatWon(quoteTotal(deal))}</Text>
      </View>
    </SentView>
  );
}
