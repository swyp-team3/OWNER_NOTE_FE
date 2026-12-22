import { useState } from "react";
import { Button, Field, Screen } from "../../components/ui";
import { useUnsavedGuard } from "../../components/useUnsavedGuard";
import { emptyForm, parseEstimate, type EstimateForm } from "../../features/estimate/estimate";
import { FormErrorNotice, FormTotal, VatPicker } from "../../features/estimate/fields";
import { useCreateEstimate } from "../../features/estimate/useCreateEstimate";

export default function QuickEstimate() {
  const create = useCreateEstimate();
  const [form, setForm] = useState<EstimateForm>(() => ({
    ...emptyForm(),
    lines: [{ name: "", quantity: "1", unitPrice: "" }],
  }));
  const leave = useUnsavedGuard(form);
  const [submitted, setSubmitted] = useState(false);
  const { input, errors: found } = parseEstimate(form, "");
  const errors = submitted ? found : null;
  const patch = (next: Partial<EstimateForm>) => setForm((prev) => ({ ...prev, ...next }));

  return (
    <Screen title="빠른 입력">
      <Field
        label="고객 이름"
        value={form.customerName}
        error={errors?.customerName}
        onChangeText={(customerName) => patch({ customerName })}
      />
      <Field
        label="작업일 (정해지지 않았으면 비워 두세요)"
        placeholder="예: 20261224"
        keyboardType="number-pad"
        value={form.workDate}
        error={errors?.workDate}
        onChangeText={(workDate) => patch({ workDate })}
      />
      <Field
        label="금액 (원)"
        keyboardType="number-pad"
        value={form.lines[0].unitPrice}
        error={errors?.lines[0].unitPrice}
        onChangeText={(unitPrice) => patch({ lines: [{ name: "", quantity: "1", unitPrice }] })}
      />
      <VatPicker value={form.vatMode} error={errors?.vatMode} onChange={(vatMode) => patch({ vatMode })} />
      <FormTotal form={form} error={errors?.total} />
      {errors && <FormErrorNotice />}
      <Button label="견적 만들기" onPress={() => (input ? leave(() => create(input)) : setSubmitted(true))} />
    </Screen>
  );
}
