import { Text, View } from "react-native";
import { Button } from "../components/ui";
import { useDeals } from "../store/useDeals";
import { dummyDeals } from "./dummyDeals";

const isDummy = (id: string) => id.startsWith("test-");

export default function DevTools() {
  const count = useDeals((s) => s.deals.filter((d) => isDummy(d.id)).length);
  const replace = (add: boolean) =>
    useDeals.setState((s) => ({
      deals: [...(add ? dummyDeals() : []), ...s.deals.filter((d) => !isDummy(d.id))],
    }));

  return (
    <View className="gap-3 rounded-xl border border-dashed border-slate-400 p-4">
      <Text className="text-base font-semibold text-slate-900">개발용 (출시 앱에는 없음)</Text>
      <Text className="text-sm text-slate-600">지금 테스트 거래 {count}건</Text>
      <Button label={count > 0 ? "테스트 거래 처음 상태로" : "테스트 거래 넣기"} kind="plain" onPress={() => replace(true)} />
      {count > 0 ? <Button label="테스트 거래 지우기" kind="plain" onPress={() => replace(false)} /> : null}
    </View>
  );
}
