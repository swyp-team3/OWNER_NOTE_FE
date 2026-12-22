import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Button, Field, Screen } from "../components/ui";
import { useUnsavedGuard } from "../components/useUnsavedGuard";
import { parseBusiness } from "../features/estimate/estimate";
import { FormErrorNotice } from "../features/estimate/fields";
import { useDeals, type BusinessInfo } from "../store/useDeals";

const EMPTY: BusinessInfo = { name: "", phone: "", account: "", businessNumber: "" };

export default function BusinessInfoScreen() {
  const setBusiness = useDeals((s) => s.setBusiness);
  const [form, setForm] = useState<BusinessInfo>(() => useDeals.getState().business ?? EMPTY);
  const leave = useUnsavedGuard(form);
  const [submitted, setSubmitted] = useState(false);
  const { info, errors: found } = parseBusiness(form);
  const errors = submitted ? found : null;
  const set = (key: keyof BusinessInfo) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const save = () => {
    if (!info) return setSubmitted(true);
    setBusiness(info);
    leave(() => (router.canGoBack() ? router.back() : router.replace("/")));
  };

  return (
    <Screen title="사업자 정보">
      <Text className="text-base text-slate-700">견적서에 들어가는 내 정보예요.</Text>
      <Field label="이름 또는 상호명" value={form.name} error={errors?.name} onChangeText={set("name")} />
      <Field
        label="연락처"
        keyboardType="phone-pad"
        autoComplete="tel"
        value={form.phone}
        error={errors?.phone}
        onChangeText={set("phone")}
      />
      <Field
        label="입금 계좌"
        placeholder="은행, 계좌번호, 예금주"
        value={form.account}
        error={errors?.account}
        onChangeText={set("account")}
      />
      <Field
        label="사업자등록번호 (선택)"
        placeholder="숫자 10자리"
        keyboardType="number-pad"
        value={form.businessNumber}
        error={errors?.businessNumber}
        onChangeText={set("businessNumber")}
      />
      {errors && <FormErrorNotice />}
      <Button label="저장" onPress={save} />
    </Screen>
  );
}
