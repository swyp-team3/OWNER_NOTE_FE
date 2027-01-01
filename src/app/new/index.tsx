import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Art } from "../../components/art";
import { COLOR, Icon, SHADOW } from "../../components/icon";
import { Text } from "../../components/text";
import { Button, Card, goBack, Screen, TextLink } from "../../components/ui";
import { startBlank } from "../../features/estimate/organize";
import { useApp } from "../../store/useApp";

const WAYS = [
  { href: "/new/paste", art: "paste", title: "카톡·문자 붙여넣기", text: "받은 문의 내용으로 견적서를 만들어요" },
  { href: "/new/quick", art: "pencil", title: "빠르게 직접 입력", text: "고객 이름과 금액만 있으면 돼요" },
  { href: "/new/copy", art: "chat", title: "지난 거래 복사", text: "비슷한 작업을 다시 할 때 그대로 가져와요" },
] as const;

// 2-a 작성 방법 선택
export default function NewEstimate() {
  const given = useApp((s) => s.given);
  return (
    <Screen
      title="새 견적"
      page="white"
      left="back"
      tab="home"
      onLeft={() => {
        useApp.setState({ given: null });
        goBack();
      }}
    >
      <View className="gap-6 pt-3">
        {given ? (
          <Card soft>
            <View className="flex-row items-center gap-3">
              <Text className="flex-1 text-base font-semibold text-neutral-900">{given.customerName} 님 견적을 써요</Text>
              <Button small kind="white" label="고객 빼기" onPress={() => useApp.setState({ given: null })} />
            </View>
          </Card>
        ) : null}
        <Pressable
          className="items-center gap-2 rounded-xl bg-white p-3 active:scale-[0.98] active:bg-neutral-50"
          style={SHADOW.float}
          accessibilityRole="button"
          onPress={() => router.push("/new/voice")}
        >
          <Art name="mic" size={72} />
          <View className="gap-1">
            <Text className="text-center text-sm font-semibold text-neutral-900">음성 견적 쓰기</Text>
            <Text className="text-center text-xs text-neutral-600">작업 내용을 말하면 견적서로 정리돼요</Text>
          </View>
        </Pressable>
        <View className="gap-2">
          {WAYS.map(({ href, art, title, text }) => (
            <Pressable
              key={href}
              className="min-h-[4.5rem] flex-row items-center gap-3 rounded-lg bg-neutral-50 p-3 active:bg-neutral-100"
              accessibilityRole="button"
              onPress={() => router.push(href)}
            >
              <Art name={art} size={48} />
              <View className="flex-1 gap-0.5">
                <Text className="text-sm font-semibold text-neutral-900">{title}</Text>
                <Text className="text-xs text-neutral-600">{text}</Text>
              </View>
              <View className="px-4">
                <Icon name="chevron-right" size={16} color={COLOR.main} />
              </View>
            </Pressable>
          ))}
          <TextLink center label="빈 견적서에 직접 쓰기 ›" onPress={() => router.push(startBlank())} />
        </View>
      </View>
    </Screen>
  );
}
