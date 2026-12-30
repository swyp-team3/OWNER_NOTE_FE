import { router } from "expo-router";
import { Fragment, useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { Text } from "../../components/text";
import { Dialog, Sheet, useOpen } from "../../components/overlay";
import { Button, Chips, Field, Line, Pair, PickField } from "../../components/ui";
import { businessErrors, EMPTY_BUSINESS, formatBizNumber, formatPhone, MAX_LENGTH, missingBusiness, type BusinessErrors, type BusinessInfo } from "../estimate/form";
import { Duo, Panel } from "../estimate/parts";

const BANKS = ["국민", "신한", "우리", "하나", "농협", "기업", "카카오뱅크", "토스뱅크", "케이뱅크", "새마을금고", "우체국", "SC제일", "수협", "신협", "부산", "대구(iM)", "광주", "전북", "경남", "제주"].map(
  (bank) => ({ key: bank, label: bank }),
);
const ORDER = ["name", "ceo", "phone", "number", "address", "bizType", "bizItem", "bank", "account", "holder"] as const;
const SHOP_NEEDS = 6; // 사업자등록번호를 뺀 가게 정보 칸 수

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

export const PanelTitle = ({ text }: { text: string }) => (
  <Text className="text-lg font-semibold text-neutral-950" accessibilityRole="header">
    {text}
  </Text>
);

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
    <>
      <Panel className="gap-4 p-4">
        <PanelTitle text="가게 정보" />
        <Field label="상호명" need="필수" placeholder="예) 김사장 에어컨" maxLength={MAX_LENGTH.name} {...field("name")} />
        <Field label="대표자" need="필수" placeholder="예) 김사장" maxLength={MAX_LENGTH.name} {...field("ceo")} />
        <Field label="연락처" need="필수" placeholder="010-0000-0000" keyboardType="phone-pad" maxLength={MAX_LENGTH.phone} {...field("phone")} onChangeText={(v) => set("phone")(formatPhone(v))} />
        <Field label="사업자등록번호" need="선택" placeholder="000-00-00000" keyboardType="numbers-and-punctuation" maxLength={MAX_LENGTH.bizNumber} {...field("number")} />
        <Field label="사업장 주소" need="필수" placeholder="주소를 입력해 주세요" maxLength={MAX_LENGTH.address} {...field("address")} />
        <Line />
        <Pair>
          <Field label="업태" need="필수" placeholder="예) 서비스" maxLength={MAX_LENGTH.name} {...field("bizType")} />
          <Field label="종목" need="필수" placeholder="예) 에어컨 청소" maxLength={MAX_LENGTH.name} {...field("bizItem")} />
        </Pair>
        <Text className="text-xs text-neutral-600">사업자등록증에 적혀 있어요. 사업자가 아니면 하는 일을 그대로 써 주세요.</Text>
      </Panel>
      <Panel className="gap-4 p-4">
        <PanelTitle text="입금 계좌" />
        <PickField label="은행" need="필수" value={info.bank} placeholder="은행을 선택해 주세요" icon="chevron-down" error={errors.bank} onPress={bank.show} />
        <Field label="계좌번호" need="필수" placeholder="숫자만 입력해 주세요" keyboardType="number-pad" maxLength={MAX_LENGTH.account} {...field("account")} onChangeText={(v) => set("account")(v.replace(/[^\d-]/g, ""))} />
        <Field label="예금주" need="필수" placeholder="예금주 이름을 입력해 주세요" maxLength={MAX_LENGTH.name} {...field("holder")} />
      </Panel>
      <Sheet open={bank.open} onClose={bank.hide} title="은행 선택">
        <Chips
          line
          items={BANKS}
          value={info.bank}
          onChange={(value) => {
            set("bank")(value);
            bank.hide();
          }}
        />
      </Sheet>
    </>
  );
}

/** 5-a 내 정보 안내. 없는 것만 알려 준다. */
export function BusinessAsk({ open, onClose, business }: { open: boolean; onClose: () => void; business: BusinessInfo | null }) {
  const missing = missingBusiness(business);
  const shop = missing.filter((name) => name !== "계좌");
  const rows = [
    ...(shop.length ? [{ label: "가게 정보", note: shop.length < SHOP_NEEDS ? shop.join(" · ") : "미입력" }] : []),
    ...(missing.length > shop.length ? [{ label: "입금 계좌", note: "미입력" }] : []),
  ];
  return (
    <Dialog open={open} onClose={onClose} title="내 정보를 입력해 주세요">
      <View className="mt-1 gap-5">
        <View className="rounded-lg bg-neutral-100 px-4 py-1">
          {rows.map(({ label, note }, i) => (
            <Fragment key={label}>
              {i ? <Line /> : null}
              <View className="flex-row items-center justify-between gap-4 py-3">
                <Text className="text-base font-medium text-neutral-950">{label}</Text>
                <Text className="shrink text-right text-sm text-neutral-600">{note}</Text>
              </View>
            </Fragment>
          ))}
        </View>
        <Duo left={100}>
          <Button label="취소" kind="plain" onPress={onClose} />
          <Button
            label="입력하기"
            onPress={() => {
              onClose();
              router.push("/business?mode=send");
            }}
          />
        </Duo>
      </View>
    </Dialog>
  );
}
