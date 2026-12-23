import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { Button, Card, Screen } from "../components/ui";
import { formatWon, quoteTotal } from "../lib/deal/deal";
import { useApp, useDeal } from "../store/useApp";

// 1-b 가입·로그인. 실제 로그인은 백엔드가 정해지면 붙인다.
export default function Login() {
  const { send } = useLocalSearchParams<{ send?: string }>();
  const deal = useDeal(send);
  const patch = useApp((s) => s.patch);
  const login = (name: string) => {
    patch({ signedIn: name, started: true });
    if (deal) router.dismissTo(`/estimate/${deal.id}/preview?send=1`);
    else router.dismissTo("/");
  };
  return (
    <Screen title="" left="close" hideTabs>
      <Text className="text-2xl font-bold leading-9 text-neutral-900" accessibilityRole="header">
        {deal ? "견적서를 보내려면\n로그인이 필요해요" : "로그인하고\n이어서 쓰세요"}
      </Text>
      <Text className="text-[15px] leading-6 text-neutral-600">
        {deal ? "작성한 견적은 그대로 남아 있어요.\n로그인하면 이어서 보낼 수 있어요." : "보낸 견적과 받을 돈을 한곳에서 볼 수 있어요."}
      </Text>
      {deal ? (
        <Card soft>
          <Text className="text-[13px] text-neutral-600">작성 중인 견적</Text>
          <Text className="text-base font-bold text-neutral-900">
            {deal.customerName} · {deal.title}
          </Text>
          <Text className="text-[15px] text-neutral-900">{formatWon(quoteTotal(deal))}</Text>
        </Card>
      ) : null}
      <View className="grow justify-end gap-2.5 pt-10">
        <Button label="네이버로 계속하기" kind="soft" onPress={() => login("네이버")} />
        <Button label="카카오로 계속하기" kind="soft" onPress={() => login("카카오")} />
        <Button label="Apple로 계속하기" kind="plain" onPress={() => login("Apple")} />
        <Text className="pt-1 text-center text-[13px] leading-5 text-neutral-600">
          계속하면 이용약관 및 개인정보 처리방침에 동의하게 됩니다.{"\n"}지금은 화면만 있고 실제 로그인은 하지 않아요.
        </Text>
      </View>
    </Screen>
  );
}
