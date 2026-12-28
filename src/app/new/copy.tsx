import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Button, Empty, Field, Screen } from "../../components/ui";
import { dealToForm } from "../../features/estimate/form";
import { stamp } from "../../lib/deal/date";
import { formatWon, quoteTotal, statusLabel } from "../../lib/deal/deal";
import { useApp } from "../../store/useApp";

// 2-d 지난 거래 복사
export default function CopyDeal() {
  const deals = useApp((s) => s.deals);
  const patch = useApp((s) => s.patch);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const past = deals.filter((d) => d.stage !== "draft" && `${d.customerName} ${d.title}`.includes(query.trim()));
  const deal = past.find((d) => d.id === picked);
  return (
    <Screen
      title="지난 거래 복사"
      left="back"
      tab="new"
      footer={
        <Button
          label="이 내용으로 쓰기"
          disabled={!deal}
          onPress={() => {
            patch({ form: dealToForm(deal!, true) });
            router.replace("/estimate/edit");
          }}
        />
      }
    >
      <Field placeholder="고객 이름이나 작업으로 검색" value={query} onChangeText={setQuery} />
      {past.length === 0 ? (
        <Empty
          mark="✓"
          title={query ? "찾는 거래가 없어요" : "지난 거래가 없어요"}
          text={query ? "다른 이름으로 찾아 보세요." : "견적을 보내면 여기에서 다시 쓸 수 있어요."}
        />
      ) : null}
      {past.map((d) => {
        const on = d.id === picked;
        return (
          <Pressable
            key={d.id}
            className={`min-h-[68px] flex-row items-center justify-between gap-3 rounded-2xl px-4 py-3 ${on ? "border-2 border-neutral-900 bg-neutral-100" : "border border-neutral-300"}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => setPicked(d.id)}
          >
            <View className="flex-1 gap-0.5">
              <Text className="text-[15px] font-bold text-neutral-900">{d.title}</Text>
              <Text className="text-[13px] text-neutral-600">
                {[d.customerName, stamp(d.createdAt).split(" ")[0], statusLabel(d)].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <Text className="text-[15px] font-bold text-neutral-900">{formatWon(quoteTotal(d))}</Text>
          </Pressable>
        );
      })}
    </Screen>
  );
}
