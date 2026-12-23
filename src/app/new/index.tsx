import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Button, MicIcon, Screen } from "../../components/ui";
import { useApp } from "../../store/useApp";

const WAYS = [
  { href: "/new/paste", title: "카톡·문자 붙여넣기", text: "고객이 보낸 문의 메시지를 그대로 붙여넣어요" },
  { href: "/new/quick", title: "빠르게 직접 입력", text: "고객 이름·작업 날짜·금액만 입력해요" },
  { href: "/new/copy", title: "지난 거래 복사", text: "비슷한 작업을 다시 할 때 그대로 가져와요" },
] as const;

// 2-a 작성 방법 선택
export default function NewEstimate() {
  const form = useApp((s) => s.form);
  const draft = useApp((s) => s.deals.find((d) => d.stage === "draft"));
  const unfinished = form && !form.dealId && form.lines.length ? form : null;
  const target = unfinished ?? draft;
  return (
    <Screen title="새 견적" left="close" onLeft={() => router.dismissTo("/")} tab="new">
      {target ? (
        <View className="flex-row items-center gap-3 rounded-2xl bg-neutral-100 p-4">
          <View className="flex-1 gap-1">
            <Text className="text-[13px] text-neutral-600">작성 중인 견적이 있어요</Text>
            <Text className="text-[15px] font-semibold text-neutral-900">{[target.customerName, target.title].filter(Boolean).join(" · ") || "제목 없는 견적"}</Text>
          </View>
          <Button small kind="plain" label="이어서 쓰기" onPress={() => router.push(unfinished ? "/estimate/edit" : `/estimate/edit?id=${draft!.id}`)} />
        </View>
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
          key={href}
          className="min-h-[72px] flex-row items-center justify-between gap-3 rounded-2xl border border-neutral-300 px-4 py-3 active:bg-neutral-100"
          accessibilityRole="button"
          onPress={() => router.push(href)}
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
