import { router, type Href } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Button, Screen } from "../../components/ui";
import { useDeals } from "../../store/useDeals";

const METHODS: { title: string; description: string; href: Href }[] = [
  { title: "말로 하기", description: "작업 내용을 말하면 글로 적어요.", href: "/estimate/voice" },
  { title: "붙여넣기", description: "고객이 보낸 문의 글을 옮겨 와요.", href: "/estimate/paste" },
  { title: "빠른 입력", description: "고객 이름, 작업일, 금액만 넣어요.", href: "/estimate/quick" },
];

export default function NewEstimate() {
  const setDraftText = useDeals((s) => s.setDraftText);
  const hasDraft = useDeals((s) => s.draftText.trim() !== "");

  return (
    <Screen title="새 견적">
      <Text className="text-base text-slate-700">어떻게 쓸까요?</Text>
      <View className="gap-3">
        {METHODS.map(({ title, description, href }) => (
          <Pressable
            key={title}
            className="min-h-[76px] justify-center gap-1 rounded-xl border border-slate-300 bg-white px-5 py-4 active:scale-[0.98] active:bg-slate-100"
            accessibilityRole="button"
            onPress={() => router.push(href)}
          >
            <Text className="text-lg font-semibold text-slate-900">{title}</Text>
            <Text className="text-sm text-slate-600">{description}</Text>
          </Pressable>
        ))}
      </View>
      {hasDraft && (
        <View className="gap-3">
          <Text className="text-base text-slate-700">쓰다 만 견적이 있어요.</Text>
          <Button label="적어 둔 글로 견적 쓰기" kind="plain" onPress={() => router.push("/estimate/edit")} />
          <Button label="적어 둔 글 지우기" kind="plain" onPress={() => setDraftText("")} />
        </View>
      )}
    </Screen>
  );
}
