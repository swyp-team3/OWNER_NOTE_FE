import { router } from "expo-router";
import { Text, View } from "react-native";
import { Button, Screen } from "../../components/ui";
import { useDeals } from "../../store/useDeals";

// 출시 빌드에서는 __DEV__가 false라 이 파일이 번들에서 빠진다.
const DevTools = __DEV__ ? (require("../../dev/DevTools") as typeof import("../../dev/DevTools")).default : null;

export default function Me() {
  const business = useDeals((s) => s.business);

  return (
    <Screen title="내 정보" back={false}>
      <Text className="text-lg font-semibold text-slate-900" accessibilityRole="header">
        사업자 정보
      </Text>
      {business ? (
        <View className="gap-4 rounded-xl border border-slate-200 p-4">
          {[
            ["이름 또는 상호", business.name],
            ["연락처", business.phone],
            ["입금 계좌", business.account],
            ["사업자등록번호", business.businessNumber],
          ].map(([label, value]) => (
            <View key={label} className="gap-0.5">
              <Text className="text-sm text-slate-600">{label}</Text>
              <Text className="text-base text-slate-900">{value || "넣지 않음"}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text className="text-base text-slate-600">
          아직 사업자 정보가 없어요.{"\n"}넣어 두면 견적서와 입금 안내에 들어가요.
        </Text>
      )}
      <Button
        label={business ? "사업자 정보 고치기" : "사업자 정보 넣기"}
        onPress={() => router.push("/business-info")}
      />
      {DevTools ? <DevTools /> : null}
    </Screen>
  );
}
