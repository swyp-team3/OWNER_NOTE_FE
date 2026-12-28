import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { Text } from "../../components/text";
import { Sheet } from "../../components/overlay";
import { Button, ErrorText, Field, Label, Pair, Row, selectAll } from "../../components/ui";
import { formatNumber, formatWon } from "../../lib/deal/deal";
import { lineAmount } from "../../lib/quote/calculateQuote";
import { useApp } from "../../store/useApp";
import { readWon, retitle } from "./form";

export type ItemTarget = { index: number | null } | null; // index가 null이면 새 품목

/** 6-a 품목 추가·수정 */
export function ItemSheet({ target, onClose }: { target: ItemTarget; onClose: () => void }) {
  return (
    <Sheet open={target !== null} onClose={onClose} title={target?.index == null ? "품목 추가" : "품목 수정"}>
      {target ? <Body index={target.index} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Body({ index, onClose }: { index: number | null; onClose: () => void }) {
  const lines = useApp((s) => s.form?.lines ?? []);
  const title = useApp((s) => s.form?.title ?? "");
  const editForm = useApp((s) => s.editForm);
  const old = index === null ? null : lines[index];
  const [name, setName] = useState(old?.name ?? "");
  const [count, setCount] = useState(String(old?.quantity ?? 1));
  const [unit, setUnit] = useState(old?.unit ?? "");
  const [price, setPrice] = useState<number | null>(old?.unitPrice ?? null);
  const [tried, setTried] = useState(false);
  const quantity = Number(count);
  const step = (by: number) => setCount(String(Math.round((quantity + by) * 10) / 10));

  const save = () => {
    setTried(true);
    if (!name.trim() || price === null || !quantity) return;
    const line = { name: name.trim(), quantity, unit: unit.trim(), unitPrice: price };
    editForm({
      lines: index === null ? [...lines, line] : lines.map((l, i) => (i === index ? line : l)),
      ...(old && { title: retitle(title, old, line) }),
    });
    onClose();
  };

  return (
    <>
      <Field
        label="품목명"
        need="필수"
        placeholder="예) 에어컨 청소 (벽걸이)"
        value={name}
        error={tried && !name.trim() ? "품목명을 입력해 주세요" : undefined}
        onChangeText={setName}
      />
      <View className="flex-row gap-3">
        <View className="w-[136px] gap-1.5">
          <Label text="수량" />
          <View className="h-[50px] flex-row items-center justify-between rounded-xl border border-neutral-300">
            <Step label="수량 줄이기" text="−" disabled={quantity <= 1} onPress={() => step(-1)} />
            <TextInput
              className="h-12 min-w-0 flex-1 text-center text-base font-bold text-neutral-900"
              accessibilityLabel="수량"
              keyboardType="decimal-pad"
              {...selectAll(count)}
              value={count}
              onChangeText={(v) => /^\d{0,5}(\.\d?)?$/.test(v) && setCount(v)}
            />
            <Step label="수량 늘리기" text="+" disabled={quantity >= 99_998} onPress={() => step(1)} />
          </View>
        </View>
        <View className="flex-1">
          <Field label="단위" need="선택" placeholder="예) 대, 개, m²" maxLength={6} value={unit} onChangeText={setUnit} />
        </View>
      </View>
      {tried && !quantity ? <ErrorText text="수량을 입력해 주세요" /> : null}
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
      <View className="rounded-xl bg-neutral-100 p-4">
        <Row strong label="금액" value={formatWon(lineAmount({ quantity: quantity || 0, unitPrice: price ?? 0 }))} />
      </View>
      {index === null ? (
        <Button label="저장" onPress={save} />
      ) : (
        <Pair wide>
          <Button
            label="삭제"
            kind="plain"
            onPress={() => {
              editForm({ lines: lines.filter((_, i) => i !== index) });
              onClose();
            }}
          />
          <Button label="저장" onPress={save} />
        </Pair>
      )}
    </>
  );
}

function Step({ label, text, disabled, onPress }: { label: string; text: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      className={`h-12 w-11 items-center justify-center active:opacity-50 ${disabled ? "opacity-30" : ""}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
    >
      <Text className="text-xl text-neutral-900">{text}</Text>
    </Pressable>
  );
}
