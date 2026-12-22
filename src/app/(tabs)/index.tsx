import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Button, Screen } from "../../components/ui";
import { formatWon, receivables, receivableTotal } from "../../lib/deal/deal";
import { useDeals } from "../../store/useDeals";
import { DealRow } from "./estimates";

const RECENT_COUNT = 5;

export default function Home() {
  const deals = useDeals((s) => s.deals);
  const count = receivables(deals).length;

  return (
    <Screen title="워크앤페이" back={false}>
      <Pressable
        className="gap-1 rounded-xl bg-slate-100 p-5 active:bg-slate-200"
        accessibilityRole="button"
        accessibilityHint="받을 돈 목록을 엽니다"
        onPress={() => router.navigate("/ledger")}
      >
        <Text className="text-base text-slate-700">받을 돈</Text>
        <Text className="text-3xl font-bold tracking-tight text-slate-900">{formatWon(receivableTotal(deals))}</Text>
        <Text className="text-sm text-slate-600">
          {count > 0 ? `${count}건 · 눌러서 목록 보기` : "아직 받을 돈이 없어요."}
        </Text>
      </Pressable>
      <Button label="새 견적" onPress={() => router.push("/estimate/new")} />
      <View>
        <Text className="text-lg font-semibold text-slate-900" accessibilityRole="header">
          최근 거래
        </Text>
        {deals.length === 0 ? (
          <Text className="py-4 text-base text-slate-600">
            아직 거래가 없어요.{"\n"}새 견적을 쓰면 여기에 보여요.
          </Text>
        ) : (
          deals.slice(0, RECENT_COUNT).map((deal) => <DealRow key={deal.id} deal={deal} />)
        )}
      </View>
    </Screen>
  );
}
