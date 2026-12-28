import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Button, Card, MicIcon, Screen } from "../../components/ui";
import { startBlank } from "../../features/estimate/organize";
import { useApp } from "../../store/useApp";

const WAYS = [
  { href: "/new/paste", title: "카톡·문자 붙여넣기", text: "고객이 보낸 문의 메시지를 그대로 붙여넣어요" },
  { href: null, title: "직접 입력", text: "견적서 칸을 직접 채워요" },
] as const;

// 2-a 작성 방법 선택
export default function NewEstimate() {
  const given = useApp((s) => s.given);
  return (
    <Screen title="새 견적" left="close" onLeft={() => {
        useApp.setState({ given: null });
        router.dismissTo("/");
      }} tab="new">
      {given ? (
        <Card soft>
          <View className="flex-row items-center gap-3">
            <Text className="flex-1 text-[15px] font-semibold text-neutral-900">{given.customerName} 님 견적을 써요</Text>
            <Button small kind="plain" label="고객 빼기" onPress={() => useApp.setState({ given: null })} />
          </View>
        </Card>
      ) : null}
      <Pressable
        className="items-center gap-3 rounded-2xl border border-neutral-300 px-5 py-7 active:scale-[0.98] active:bg-neutral-100"
        accessibilityRole="button"
        onPress={() => router.push("/new/voice")}
      >
        <View className="h-[88px] w-[88px] items-center justify-center rounded-full bg-neutral-900">
          <MicIcon size={38} />
        </View>
        <Text className="text-xl font-bold text-neutral-900">말로 견적 쓰기</Text>
        <Text className="text-center text-[15px] leading-6 text-neutral-600">작업 내용을 말하면 견적서 항목으로{"\n"}정리해 드려요</Text>
      </Pressable>
      <Text className="pt-1 text-sm text-neutral-600">다른 방법</Text>
      {WAYS.map(({ href, title, text }) => (
        <Pressable
          key={title}
          className="min-h-[72px] flex-row items-center justify-between gap-3 rounded-2xl border border-neutral-300 px-4 py-3 active:bg-neutral-100"
          accessibilityRole="button"
          onPress={() => router.push(href ?? startBlank())}
        >
          <View className="flex-1 gap-0.5">
            <Text className="text-base font-bold text-neutral-900">{title}</Text>
            <Text className="text-[13px] text-neutral-600">{text}</Text>
          </View>
          <Text className="text-xl text-neutral-500">›</Text>
        </Pressable>
      ))}
    </Screen>
  );
}
