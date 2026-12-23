import { useState } from "react";
import { Text, View } from "react-native";
import { Sheet, useOpen } from "../../components/overlay";
import { Button, Chips, Field, PickField } from "../../components/ui";
import { businessErrors, EMPTY_BUSINESS, formatPhone, type BusinessErrors, type BusinessInfo } from "../estimate/form";
import { useApp } from "../../store/useApp";

const BANKS = ["국민", "신한", "우리", "하나", "농협", "기업", "카카오뱅크", "토스뱅크", "케이뱅크", "새마을금고", "우체국", "SC제일", "수협", "신협", "부산", "대구(iM)", "광주", "전북", "경남", "제주"].map(
  (bank) => ({ key: bank, label: bank }),
);

/** 이름·계좌 입력 칸. save()가 true면 저장된 것이다. */
export function useBusinessForm() {
  const saved = useApp((s) => s.business);
  const patch = useApp((s) => s.patch);
  const [info, setInfo] = useState<BusinessInfo>(saved ?? EMPTY_BUSINESS);
  const [errors, setErrors] = useState<BusinessErrors>({});
  const set = (key: keyof BusinessInfo) => (value: string) => {
    setInfo((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
  };
  const save = () => {
    const found = businessErrors(info);
    setErrors(found ?? {});
    if (found) return false;
    const trimmed = Object.fromEntries(Object.entries(info).map(([k, v]) => [k, v.trim()])) as BusinessInfo;
    trimmed.number = trimmed.number.replace(/\D/g, "").replace(/^(\d{3})(\d{2})(\d{5})$/, "$1-$2-$3");
    patch({ business: trimmed, businessAsked: true });
    return true;
  };
  return { info, errors, set, save };
}

export function BusinessFields({ form, numberHint }: { form: ReturnType<typeof useBusinessForm>; numberHint?: string }) {
  const { info, errors, set } = form;
  const bank = useOpen();
  return (
    <View className="gap-4">
      <Field label="이름 또는 상호명" need="필수" placeholder="예) 김사장 에어컨" value={info.name} error={errors.name} onChangeText={set("name")} />
      <Field
        label="연락처"
        need="필수"
        placeholder="010-0000-0000"
        keyboardType="phone-pad"
        value={info.phone}
        error={errors.phone}
        onChangeText={(v) => set("phone")(formatPhone(v))}
      />
      <View className="gap-2">
        <Text className="text-base font-bold text-neutral-900">입금 계좌</Text>
        <PickField value={info.bank} placeholder="은행 선택" action="›" onPress={bank.show} />
        {errors.bank ? <Text className="text-[13px] font-semibold text-neutral-900">{errors.bank}</Text> : null}
        <Field placeholder="계좌번호" keyboardType="numbers-and-punctuation" value={info.account} error={errors.account} onChangeText={(v) => set("account")(v.replace(/[^\d-]/g, ""))} />
        <Field placeholder="예금주" value={info.holder} error={errors.holder} onChangeText={set("holder")} />
      </View>
      <Field
        label="사업자등록번호"
        need="선택"
        placeholder="000-00-00000"
        keyboardType="numbers-and-punctuation"
        value={info.number}
        error={errors.number}
        hint={numberHint}
        onChangeText={set("number")}
      />
      <Sheet open={bank.open} onClose={bank.hide} title="은행 선택">
        <Chips
          items={BANKS}
          value={info.bank}
          onChange={(value) => {
            set("bank")(value);
            bank.hide();
          }}
        />
        <Button label="닫기" kind="plain" onPress={bank.hide} />
      </Sheet>
    </View>
  );
}
