import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Button, Empty, Field, Screen } from "../../components/ui";
import { dealToForm } from "../../features/estimate/form";
import { nextToWrite } from "../../features/estimate/organize";
import { stampDay } from "../../lib/deal/date";
import { formatWon, quoteTotal, statusLabel } from "../../lib/deal/deal";
import { useApp } from "../../store/useApp";
import { CtaBack } from "./voice";

// 2-d 지난 거래 복사
export default function CopyDeal() {
  const deals = useApp((s) => s.deals);
  const given = useApp((s) => s.given);
  const patch = useApp((s) => s.patch);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const past = deals.filter((d) => d.stage !== "draft" && `${d.customerName} ${d.title}`.includes(query.trim()));
  const deal = past.find((d) => d.id === picked);
  return (
    <Screen
      title="지난 거래 복사"
      page="white"
      smallTitle
      look="new"
      left="back"
      footer={
        <View className="-mt-4 px-4 pb-0.5 pt-4">
          <CtaBack />
          <Button
            label="이 내용으로 쓰기"
            disabled={!deal}
            onPress={() => {
              const form = dealToForm(deal!, true);
              // 고객 상세에서 정해 둔 고객이 있으면 작업만 가져온다.
              patch({ form: given && given.customerName !== form.customerName ? { ...form, ...given, company: "", companyNumber: "" } : form });
              router.replace(nextToWrite());
            }}
          />
        </View>
      }
    >
      <View className="-mb-4 grow gap-5 pt-2">
        <Field placeholder="고객 이름이나 작업으로 검색" value={query} onChangeText={setQuery} />
        {past.length === 0 ? (
          <Empty
            mark="✓"
            title={query ? "찾는 거래가 없어요" : "지난 거래가 없어요"}
            text={query ? "다른 이름으로 찾아 보세요." : "견적을 보내면 여기에서 다시 쓸 수 있어요."}
          />
        ) : null}
        <View className="gap-2">
          {past.map((d) => {
            const on = d.id === picked;
            return (
              <Pressable
                key={d.id}
                className={`min-h-[4.125rem] flex-row items-center gap-3 rounded-xl px-4 py-3 active:opacity-70 ${on ? "border border-neutral-300 bg-white" : "border border-neutral-50 bg-neutral-50"}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setPicked(d.id)}
              >
                <View className={`h-5 w-5 items-center justify-center rounded-full ${on ? "bg-neutral-800" : "border border-neutral-200 bg-white"}`}>
                  {on ? <View className="h-2 w-2 rounded-full bg-white" /> : null}
                </View>
                <View className="flex-1">
                  <Text className={`text-base text-neutral-900 ${on ? "font-semibold" : "font-medium"}`}>{d.title}</Text>
                  <Text className="text-xs text-neutral-500">
                    {[d.customerName, stampDay(d.createdAt), statusLabel(d)].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                <Text className={`text-sm text-neutral-900 ${on ? "font-semibold" : "font-medium"}`}>{formatWon(quoteTotal(d))}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}
