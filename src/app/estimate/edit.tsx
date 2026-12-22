import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button, Field, Screen } from "../../components/ui";
import { useUnsavedGuard } from "../../components/useUnsavedGuard";
import {
  dealToForm,
  emptyForm,
  emptyLine,
  parseEstimate,
  type EstimateForm,
  type LineForm,
} from "../../features/estimate/estimate";
import { FormErrorNotice, FormTotal, VatPicker } from "../../features/estimate/fields";
import { useCreateEstimate } from "../../features/estimate/useCreateEstimate";
import type { Deal } from "../../lib/deal/deal";
import { useDeals } from "../../store/useDeals";

export default function EditEstimate() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const deal = useDeals((s) => s.deals.find((d) => d.id === id));

  if (id && !deal) {
    return (
      <Screen title="견적 고치기">
        <Text className="text-base text-slate-700">견적을 찾을 수 없어요.</Text>
        <Button label="홈으로" onPress={() => router.replace("/")} />
      </Screen>
    );
  }
  return <EstimateEditor key={id ?? "new"} deal={deal} />;
}

function EstimateEditor({ deal }: { deal?: Deal }) {
  const create = useCreateEstimate();
  const updateDeal = useDeals((s) => s.updateDeal);
  const setDraftForm = useDeals((s) => s.setDraftForm);
  const [sourceText] = useState(() => deal?.sourceText ?? useDeals.getState().draftText.trim());
  const [restored, setRestored] = useState(() => !deal && useDeals.getState().draftForm !== null);
  const [form, setForm] = useState<EstimateForm>(() =>
    deal ? dealToForm(deal) : (useDeals.getState().draftForm ?? emptyForm()),
  );
  // 새 견적은 채우던 칸이 초안으로 남으므로 묻지 않는다.
  const leave = useUnsavedGuard(form, deal !== undefined);
  const [submitted, setSubmitted] = useState(false);
  const { input, errors: found } = parseEstimate(form, sourceText);
  const errors = submitted ? found : null;
  const [initialForm] = useState(form);

  // 원문을 고치러 뒤로 갔다 와도 채운 칸이 남는다.
  useEffect(() => {
    if (deal || form === initialForm) return;
    setDraftForm(JSON.stringify(form) === JSON.stringify(emptyForm()) ? null : form);
  }, [deal, form, initialForm, setDraftForm]);

  const patch = (next: Partial<EstimateForm>) => setForm((prev) => ({ ...prev, ...next }));
  const patchLine = (index: number, next: Partial<LineForm>) =>
    setForm((prev) => ({ ...prev, lines: prev.lines.map((line, i) => (i === index ? { ...line, ...next } : line)) }));

  const save = () => {
    if (!input) return setSubmitted(true);
    if (!deal) return create(input);
    updateDeal(deal.id, input);
    leave(() => {
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: "/estimate/[id]/preview", params: { id: deal.id } });
    });
  };

  return (
    <Screen title={deal ? "견적 고치기" : "견적 쓰기"}>
      {deal?.steps.send === "done" && (
        <Text className="text-base text-slate-700">
          이미 보낸 견적이에요. 고친 내용은 고객에게 다시 보내야 전해져요.
        </Text>
      )}
      {restored && (
        <View className="gap-3 rounded-xl border border-slate-200 p-4">
          <Text className="text-base text-slate-700">앞서 채우던 칸을 그대로 가져왔어요.</Text>
          <Button
            label="칸 비우기"
            kind="plain"
            onPress={() => {
              setForm(emptyForm());
              setRestored(false);
            }}
          />
        </View>
      )}
      {sourceText !== "" && (
        <View className="gap-1.5 rounded-xl bg-slate-100 p-4">
          <Text className="text-sm font-medium text-slate-700">적어 둔 글</Text>
          <Text className="text-base text-slate-900" selectable>
            {sourceText}
          </Text>
          <Text className="text-sm text-slate-600">이 글을 보면서 아래 칸을 채워 주세요.</Text>
        </View>
      )}
      <Field
        label="고객 이름"
        value={form.customerName}
        error={errors?.customerName}
        onChangeText={(customerName) => patch({ customerName })}
      />
      <Field label="작업명 (선택)" value={form.jobName} onChangeText={(jobName) => patch({ jobName })} />
      <Field
        label="작업일 (선택)"
        placeholder="예: 20261224"
        keyboardType="number-pad"
        value={form.workDate}
        error={errors?.workDate}
        onChangeText={(workDate) => patch({ workDate })}
      />
      <Field label="주소 (선택)" value={form.address} onChangeText={(address) => patch({ address })} />

      {form.lines.map((line, index) => (
        <View key={index} className="gap-3 rounded-xl border border-slate-200 p-4">
          <View className="min-h-[44px] flex-row items-center justify-between">
            <Text className="text-base font-semibold text-slate-900">품목 {index + 1}</Text>
            {form.lines.length > 1 && (
              <Pressable
                className="min-h-[44px] min-w-[44px] items-center justify-center px-2 active:opacity-50"
                accessibilityRole="button"
                accessibilityLabel={`품목 ${index + 1} 삭제`}
                onPress={() => setForm((prev) => ({ ...prev, lines: prev.lines.filter((_, i) => i !== index) }))}
              >
                <Text className="text-base font-semibold text-red-700">삭제</Text>
              </Pressable>
            )}
          </View>
          <Field
            label={form.lines.length > 1 ? "품목 이름" : "품목 이름 (선택)"}
            value={line.name}
            error={errors?.lines[index].name}
            onChangeText={(name) => patchLine(index, { name })}
          />
          <Field
            label="수량"
            keyboardType="number-pad"
            value={line.quantity}
            error={errors?.lines[index].quantity}
            onChangeText={(quantity) => patchLine(index, { quantity })}
          />
          <Field
            label="단가 (원)"
            keyboardType="number-pad"
            value={line.unitPrice}
            error={errors?.lines[index].unitPrice}
            onChangeText={(unitPrice) => patchLine(index, { unitPrice })}
          />
        </View>
      ))}
      <Button
        label="품목 추가"
        kind="plain"
        onPress={() => setForm((prev) => ({ ...prev, lines: [...prev.lines, emptyLine()] }))}
      />
      <VatPicker value={form.vatMode} error={errors?.vatMode} onChange={(vatMode) => patch({ vatMode })} />
      <FormTotal form={form} error={errors?.total} />
      {errors && <FormErrorNotice />}
      <Button label={deal ? "고친 내용 저장" : "견적 만들기"} onPress={save} />
    </Screen>
  );
}
