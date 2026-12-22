import { Pressable, Text, View } from "react-native";
import { formatWon } from "../../lib/deal/deal";
import type { VatMode } from "../../lib/quote/calculateQuote";
import { formAmounts, VAT_LABEL, type EstimateForm } from "./estimate";

type VatPickerProps = { value: VatMode | null; onChange: (mode: VatMode) => void; error?: string };

export function VatPicker({ value, onChange, error }: VatPickerProps) {
  return (
    <View className="gap-1.5" accessibilityRole="radiogroup" accessibilityLabel="부가세">
      <Text className="text-sm font-medium text-slate-700">부가세</Text>
      <View className="flex-row gap-2">
        {(["separate", "included", "none"] as const).map((mode) => {
          const checked = value === mode;
          return (
            <Pressable
              key={mode}
              className={`min-h-[48px] flex-1 items-center justify-center rounded-xl border px-2 active:scale-[0.97] ${checked ? "border-blue-600 bg-blue-50" : "border-slate-300 bg-white"}`}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              onPress={() => onChange(mode)}
            >
              <Text className={`text-base font-semibold ${checked ? "text-blue-700" : "text-slate-900"}`}>
                {VAT_LABEL[mode]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text className="text-sm text-red-700">{error}</Text> : null}
    </View>
  );
}

export function AmountRow({ label, amount, strong = false }: { label: string; amount: number; strong?: boolean }) {
  const text = strong ? "text-lg font-bold text-slate-900" : "text-base text-slate-700";
  return (
    <View className="flex-row flex-wrap justify-between gap-x-4">
      <Text className={text}>{label}</Text>
      <Text className={text}>{formatWon(amount)}</Text>
    </View>
  );
}

export function FormTotal({ form, error }: { form: EstimateForm; error?: string }) {
  const amounts = formAmounts(form);
  return (
    <View className="gap-1.5 rounded-xl bg-slate-100 p-4">
      {amounts ? (
        <>
          <AmountRow label="공급가액" amount={amounts.supply} />
          <AmountRow label="부가세" amount={amounts.vat} />
          <AmountRow label="합계" amount={amounts.total} strong />
        </>
      ) : (
        <Text className="text-base text-slate-700">금액을 넣고 부가세 방식을 고르면 합계가 나와요.</Text>
      )}
      {error ? <Text className="text-sm text-red-700">{error}</Text> : null}
    </View>
  );
}

export function FormErrorNotice() {
  return (
    <Text className="text-sm text-red-700" accessibilityLiveRegion="polite">
      빨간 글씨로 표시한 곳을 확인해 주세요.
    </Text>
  );
}
