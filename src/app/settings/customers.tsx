import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Card, Empty, Field, Screen } from "../../components/ui";
import { useCustomers } from "../../features/deal/useCustomers";
import { shortDate } from "../../lib/deal/date";

export const TYPE = { person: "개인", business: "사업자" };

// 23-d 고객 관리
export default function Customers() {
  const customers = useCustomers();
  const [query, setQuery] = useState("");
  const q = query.trim();
  const digits = q.replace(/\D/g, "");
  const items = customers.filter((c) => c.name.includes(q) || (digits !== "" && c.phone.replace(/\D/g, "").includes(digits)));
  return (
    <Screen title="고객 관리" left="back" tab="settings">
      <Field placeholder="이름이나 연락처로 검색" value={query} onChangeText={setQuery} />
      {items.length === 0 ? (
        <Empty mark="✓" title={q ? "찾는 고객이 없어요" : "아직 고객이 없어요"} text={q ? "다른 이름으로 찾아 보세요." : "견적을 쓰면 고객이 자동으로 모여요."} />
      ) : (
        <Card className="gap-0 py-1">
          {items.map((c, i) => (
            <Pressable
              key={c.key}
              className={`min-h-[76px] flex-row items-center gap-3 py-2 active:opacity-50 ${i ? "border-t border-neutral-200" : ""}`}
              accessibilityRole="button"
              onPress={() => router.push(`/settings/customer/${encodeURIComponent(c.key)}`)}
            >
              <View className="flex-1 gap-0.5">
                <Text className="text-[15px] font-bold text-neutral-900">{c.name || "이름 없음"}</Text>
                <Text className="text-[13px] text-neutral-700">{[TYPE[c.customerType], c.phone].filter(Boolean).join(" · ")}</Text>
                <Text className="text-[13px] text-neutral-600">
                  거래 {c.deals.length}건 · 최근 {shortDate(c.last)}
                </Text>
              </View>
              <Text className="text-lg text-neutral-500">›</Text>
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}
