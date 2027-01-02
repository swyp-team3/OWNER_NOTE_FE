import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { COLOR, Icon } from "../../components/icon";
import { fontOf, Text } from "../../components/text";
import { Sheet } from "../../components/overlay";
import { Button, ErrorText, Field, Label, Segment, selectAll } from "../../components/ui";
import { formatNumber, formatWon } from "../../lib/deal/deal";
import { lineAmount, type VatMode } from "../../lib/quote/calculateQuote";
import { useApp, vatFor } from "../../store/useApp";
import { MAX_LENGTH, readWon, retitle, VAT_HINT, VAT_ITEMS, type LineForm } from "./form";
import { Duo } from "./parts";

/** index가 null이면 새 품목. check면 빈칸을 처음부터 빨갛게 보인다 */
export type ItemTarget = { index: number | null; check?: boolean } | null;

/** 6-a 품목 추가·수정 */
export function ItemSheet({ target, onClose }: { target: ItemTarget; onClose: () => void }) {
  return (
    <Sheet open={target !== null} onClose={onClose} title={target?.index == null ? "품목 추가" : "품목 수정"}>
      {target ? <Body index={target.index} check={target.check} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Body({ index, check = false, onClose }: { index: number | null; check?: boolean; onClose: () => void }) {
  const lines = useApp((s) => s.form?.lines ?? []);
  const title = useApp((s) => s.form?.title ?? "");
  const whole = useApp((s) => s.form?.vatMode ?? "none");
  const usual = useApp(vatFor); // 새 품목에는 설정의 부가세 기본값이 먼저 들어간다
  const editForm = useApp((s) => s.editForm);
  const old = index === null ? null : lines[index];

  return (
    <LineFields
      old={old ? { ...old, vatMode: old.vatMode ?? whole } : null}
      usual={usual}
      check={check}
      hint={VAT_HINT}
      sumLabel="금액"
      sum={lineAmount}
      onSave={({ vatMode, ...rest }) => {
        const line = { ...rest, ...(vatMode !== whole && { vatMode }) };
        editForm({
          lines: index === null ? [...lines, line] : lines.map((l, i) => (i === index ? line : l)),
          ...(old && { title: retitle(title, old, line) }),
        });
        onClose();
      }}
      onRemove={
        old
          ? () => {
              editForm({ lines: lines.filter((_, i) => i !== index) });
              onClose();
            }
          : undefined
      }
    />
  );
}

type FullLine = LineForm & { unitPrice: number; vatMode: VatMode };
type LineFieldsProps = {
  old: (LineForm & { vatMode: VatMode }) | null;
  usual: VatMode;
  check?: boolean;
  hint: Record<VatMode, string>;
  sumLabel: string;
  /** 너무 커서 계산할 수 없으면 null */
  sum: (line: Omit<FullLine, "name" | "unit">) => number | null;
  /** 저장할 수 없는 금액이면 그 까닭 */
  refuse?: (sum: number | null) => string | undefined;
  onSave: (line: FullLine) => void;
  onRemove?: () => void;
  onCancel?: () => void;
};

/** 품목 한 줄을 쓰는 칸. 견적 품목(6-a)과 청구서의 추가·빼는 금액(16-a, 16-g)이 같이 쓴다. */
export function LineFields({ old, usual, check = false, hint, sumLabel, sum, refuse, onSave, onRemove, onCancel }: LineFieldsProps) {
  const [name, setName] = useState(old?.name ?? "");
  const [count, setCount] = useState(String(old?.quantity ?? 1));
  const [unit, setUnit] = useState(old?.unit ?? "");
  const [price, setPrice] = useState<number | null>(old?.unitPrice ?? null);
  const [vat, setVat] = useState<VatMode>(old?.vatMode ?? usual);
  const [tried, setTried] = useState(check);
  const quantity = Number(count);
  const total = sum({ quantity: quantity || 0, unitPrice: price ?? 0, vatMode: vat });
  const refused = price !== null && quantity ? refuse?.(total) : undefined;
  const step = (by: number) => setCount(String(Math.round((quantity + by) * 10) / 10));

  const save = () => {
    setTried(true);
    if (!name.trim() || price === null || !quantity || refused) return;
    onSave({ name: name.trim(), quantity, unit: unit.trim(), unitPrice: price, vatMode: vat });
  };

  return (
    <>
      <Field
        label="품목명"
        need="필수"
        placeholder="예) 에어컨 청소 (벽걸이)"
        maxLength={MAX_LENGTH.item}
        value={name}
        error={tried && !name.trim() ? "품목명을 입력해 주세요" : undefined}
        onChangeText={setName}
      />
      <View className="flex-row gap-2">
        <View className="w-[9.25rem] gap-1.5">
          <Label text="수량" />
          <View className="h-12 flex-row items-center rounded-lg bg-neutral-100 px-1">
            <Step label="수량 줄이기" icon="minus" disabled={quantity <= 1} onPress={() => step(-1)} />
            <TextInput
              className="h-12 min-w-0 flex-1 p-0 text-center text-[1rem] text-neutral-950"
              style={fontOf("font-semibold")}
              accessibilityLabel="수량"
              keyboardType="decimal-pad"
              {...selectAll(count)}
              value={count}
              onChangeText={(v) => /^\d{0,5}(\.\d?)?$/.test(v) && setCount(v)}
            />
            <Step label="수량 늘리기" icon="plus" disabled={quantity >= 99_998} onPress={() => step(1)} />
          </View>
          {tried && !quantity ? <ErrorText text="수량을 입력해 주세요" /> : null}
        </View>
        <View className="flex-1">
          <Field
            label="단가"
            need="필수"
            suffix="원"
            placeholder="0"
            keyboardType="number-pad"
            value={price === null ? "" : formatNumber(price)}
            error={tried && price === null ? "단가를 입력해 주세요" : refused}
            onChangeText={(v) => setPrice(readWon(v))}
          />
        </View>
      </View>
      <Field label="단위" need="선택" placeholder="예) 대, 개, m²" maxLength={6} value={unit} onChangeText={setUnit} />
      <View className="gap-1.5">
        <Label plain text="부가세" />
        <Segment items={VAT_ITEMS} value={vat} onChange={setVat} />
        <Text className="text-xs text-neutral-600">{hint[vat]}</Text>
      </View>
      <View className="flex-row flex-wrap items-center justify-between gap-x-4 rounded-lg bg-neutral-100 px-4 py-3">
        <Text className="text-sm font-medium text-neutral-700">{sumLabel}</Text>
        <Text className="text-xl font-semibold text-neutral-950">{total === null ? "계산할 수 없음" : formatWon(total)}</Text>
      </View>
      {onRemove || onCancel ? (
        <Duo left={88}>
          <Button label={onRemove ? "삭제" : "취소"} kind="plain" onPress={(onRemove ?? onCancel)!} />
          <Button kind="dark" label="저장" onPress={save} />
        </Duo>
      ) : (
        <Button kind="dark" label="저장" onPress={save} />
      )}
    </>
  );
}

function Step({ label, icon, disabled, onPress }: { label: string; icon: "minus" | "plus"; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      className="h-10 w-10 items-center justify-center rounded-md bg-white active:opacity-50"
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      <Icon name={icon} size={16} color={disabled ? COLOR.hint : COLOR.ink} />
    </Pressable>
  );
}
