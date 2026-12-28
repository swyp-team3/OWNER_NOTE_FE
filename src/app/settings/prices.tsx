import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Sheet } from "../../components/overlay";
import { Button, Card, Empty, Field, Pair, Screen } from "../../components/ui";
import { readWon } from "../../features/estimate/form";
import { shortDate } from "../../lib/deal/date";
import { formatNumber, formatWon } from "../../lib/deal/deal";
import { useApp, type Price } from "../../store/useApp";

// 23-c 단가 관리
export default function Prices() {
  const prices = useApp((s) => s.prices);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Price | "new" | null>(null);
  const items = prices.filter((p) => p.name.includes(query.trim()));
  return (
    <Screen title="단가 관리" left="back" tab="settings" right={{ label: "+ 추가", onPress: () => setEditing("new") }}>
      <Field placeholder="품목 검색" value={query} onChangeText={setQuery} />
      {items.length === 0 ? (
        <Empty mark="₩" title={query ? "찾는 품목이 없어요" : "저장한 단가가 없어요"} text={query ? "다른 이름으로 찾아 보세요." : "자주 쓰는 품목과 단가를 저장해 두면\n견적을 쓸 때 바로 넣을 수 있어요."} />
      ) : (
        <Card className="gap-0 py-1">
          {items.map((p, i) => (
            <Pressable
              key={p.name}
              className={`min-h-[64px] flex-row items-center gap-3 active:opacity-50 ${i ? "border-t border-neutral-200" : ""}`}
              accessibilityRole="button"
              onPress={() => setEditing(p)}
            >
              <View className="flex-1 gap-0.5">
                <Text className="text-[15px] font-semibold text-neutral-900">{p.name}</Text>
                <Text className="text-[13px] text-neutral-600">최근 사용 {shortDate(p.usedAt)}</Text>
              </View>
              <Text className="text-[15px] font-bold text-neutral-900">{formatWon(p.unitPrice)}</Text>
            </Pressable>
          ))}
        </Card>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "단가 추가" : "단가 수정"}>
        {editing ? <Body old={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      </Sheet>
    </Screen>
  );
}

function Body({ old, onClose }: { old: Price | null; onClose: () => void }) {
  const { patch, savePrice } = useApp.getState();
  const [name, setName] = useState(old?.name ?? "");
  const [price, setPrice] = useState<number | null>(old?.unitPrice ?? null);
  const [tried, setTried] = useState(false);
  const drop = () => old && patch({ prices: useApp.getState().prices.filter((p) => p.name !== old.name) });
  const save = () => {
    setTried(true);
    if (!name.trim() || price === null) return;
    drop();
    savePrice(name.trim(), price);
    onClose();
  };
  return (
    <>
      <Field label="품목명" need="필수" placeholder="예) 에어컨 청소 (벽걸이)" value={name} error={tried && !name.trim() ? "품목명을 입력해 주세요" : undefined} onChangeText={setName} />
      <Field
        label="단가"
        need="필수"
        suffix="원"
        placeholder="0"
        keyboardType="number-pad"
        value={price === null ? "" : formatNumber(price)}
        error={tried && price === null ? "단가를 입력해 주세요" : undefined}
        onChangeText={(v) => setPrice(readWon(v))}
      />
      {old ? (
        <Pair wide>
          <Button
            label="삭제"
            kind="plain"
            onPress={() => {
              drop();
              onClose();
            }}
          />
          <Button label="저장" onPress={save} />
        </Pair>
      ) : (
        <Button label="저장" onPress={save} />
      )}
    </>
  );
}
