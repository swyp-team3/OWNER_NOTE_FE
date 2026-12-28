import { router } from "expo-router";
import { useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { Text } from "../../components/text";
import { Dialog, Sheet, useOpen } from "../../components/overlay";
import { Button, Chips, Field, Pair, PickField } from "../../components/ui";
import { businessErrors, EMPTY_BUSINESS, formatBizNumber, formatPhone, missingBusiness, type BusinessErrors, type BusinessInfo } from "../estimate/form";

const BANKS = ["국민", "신한", "우리", "하나", "농협", "기업", "카카오뱅크", "토스뱅크", "케이뱅크", "새마을금고", "우체국", "SC제일", "수협", "신협", "부산", "대구(iM)", "광주", "전북", "경남", "제주"].map(
  (bank) => ({ key: bank, label: bank }),
);
const ORDER = ["name", "ceo", "address", "bizType", "bizItem", "phone", "bank", "account", "holder", "number"] as const;

/** 내 정보 입력 칸. check()는 빈칸이 있으면 그 칸으로 옮기고 null을 준다. */
export function useBusinessForm(start: BusinessInfo | null) {
  const [first] = useState<BusinessInfo>(start ?? EMPTY_BUSINESS);
  const [info, setInfo] = useState(first);
  const [errors, setErrors] = useState<BusinessErrors>({});
  const inputs = useRef<Partial<Record<keyof BusinessInfo, TextInput | null>>>({});
  const bank = useOpen();
  const set = (key: keyof BusinessInfo) => (value: string) => {
    setInfo((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
  };
  const tidy = () => {
    const trimmed = Object.fromEntries(Object.entries(info).map(([k, v]) => [k, v.trim()])) as BusinessInfo;
    return { ...trimmed, number: formatBizNumber(trimmed.number) };
  };
  const check = () => {
    const found = businessErrors(info);
    setErrors(found ?? {});
    if (!found) return tidy();
    const key = ORDER.find((k) => found[k]);
    if (key === "bank") bank.show();
    else if (key) inputs.current[key]?.focus();
    return null;
  };
  return { info, errors, set, tidy, check, inputs, bank, dirty: JSON.stringify(info) !== JSON.stringify(first) };
}

export function BusinessFields({ form }: { form: ReturnType<typeof useBusinessForm> }) {
  const { info, errors, set, inputs, bank } = form;
  const field = (key: Exclude<keyof BusinessInfo, "bank">) => ({
    value: info[key],
    error: errors[key],
    onChangeText: set(key),
    inputRef: (input: TextInput | null) => {
      inputs.current[key] = input;
    },
  });
  return (
    <View className="gap-4">
      <Pair>
        <Field label="이름 또는 상호명" need="필수" placeholder="예) 김사장 에어컨" {...field("name")} />
        <Field label="성명 (대표자)" need="필수" placeholder="예) 김사장" {...field("ceo")} />
      </Pair>
      <Field label="사업장 주소" need="필수" placeholder="예) 서울시 ○○구 ○○로 00" {...field("address")} />
      <Pair>
        <Field label="업태" need="필수" placeholder="예) 서비스" {...field("bizType")} />
        <Field label="종목" need="필수" placeholder="예) 에어컨 청소" {...field("bizItem")} />
      </Pair>
      <Field label="연락처" need="필수" placeholder="010-0000-0000" keyboardType="phone-pad" {...field("phone")} onChangeText={(v) => set("phone")(formatPhone(v))} />
      <View className="gap-2">
        <Text className="text-base font-bold text-neutral-900">
          입금 계좌<Text className="text-[13px] font-normal text-neutral-500">  필수</Text>
        </Text>
        <PickField value={info.bank} placeholder="은행 선택" action="›" error={errors.bank} onPress={bank.show} />
        <Field placeholder="계좌번호 (숫자만)" keyboardType="number-pad" {...field("account")} onChangeText={(v) => set("account")(v.replace(/[^\d-]/g, ""))} />
        <Field placeholder="예금주" {...field("holder")} />
      </View>
      <Field label="사업자등록번호" need="선택" placeholder="000-00-00000" keyboardType="numbers-and-punctuation" {...field("number")} />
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

/** 5-a 내 정보 안내. 없는 것만 알려 준다. */
export function BusinessAsk({ open, onClose, business }: { open: boolean; onClose: () => void; business: BusinessInfo | null }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="내 정보를 입력해 주세요"
      text={"견적서를 보내려면 내 정보가 필요해요.\n한 번 입력하면 다음부터 자동으로 채워져요."}
    >
      <View className="gap-1 rounded-xl bg-neutral-100 p-3">
        <Text className="text-[13px] text-neutral-600">아직 입력하지 않은 정보</Text>
        <Text className="text-[15px] font-bold leading-6 text-neutral-900">{missingBusiness(business).join(" · ")}</Text>
      </View>
      <Pair>
        <Button label="취소" kind="plain" onPress={onClose} />
        <Button
          label="입력하기"
          onPress={() => {
            onClose();
            router.push("/business?mode=send");
          }}
        />
      </Pair>
    </Dialog>
  );
}
