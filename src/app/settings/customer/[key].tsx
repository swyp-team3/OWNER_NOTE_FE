import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../../components/text";
import { Sheet, useOpen } from "../../../components/overlay";
import { Button, Empty, Field, Line, Row, Screen, Segment } from "../../../components/ui";
import { ContactButtons, openDeal } from "../../../features/deal/parts";
import { useCustomers, type Customer } from "../../../features/deal/useCustomers";
import { formatPhone, MAX_LENGTH } from "../../../features/estimate/form";
import { stamp } from "../../../lib/deal/date";
import { formatWon, isReceivable, chargedTotal, remaining, statusLabel } from "../../../lib/deal/deal";
import { useApp } from "../../../store/useApp";
import { TYPE } from "../customers";

// 23-e 고객 상세
export default function CustomerDetail() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const customer = useCustomers().find((c) => c.key === key);
  const patch = useApp((s) => s.patch);
  const edit = useOpen();
  if (!customer)
    return (
      <Screen title="고객 상세" left="back" page="list">
        <Empty mark="!" title="고객을 찾을 수 없어요" text="연락처를 바꿨거나 거래를 지운 고객이에요." />
      </Screen>
    );
  const { name, phone, address, customerType, deals } = customer;
  const real = deals.filter((d) => d.stage !== "draft");
  return (
    <Screen
      title="고객 상세"
      left="back"
      page="list"
      right={{ label: "편집", onPress: edit.show }}
      footer={
        <Button
          label="이 고객으로 견적 쓰기"
          onPress={() => {
            patch({ form: null, given: { customerName: name, phone, address, customerType } });
            router.dismissTo("/new");
          }}
        />
      }
    >
      <View className="gap-3 rounded-lg bg-white p-4">
        <Text className="text-lg font-semibold text-neutral-900">{name || "이름 없음"}</Text>
        <Text className="text-sm text-neutral-700">
          {[`${TYPE[customerType]} 고객`, phone].filter(Boolean).join(" · ")}
          {address ? `\n${address}` : ""}
        </Text>
        <ContactButtons phone={phone} />
      </View>
      <View className="gap-3 rounded-lg bg-white p-4">
        <Row label="총 거래" value={`${real.length}건 · ${formatWon(real.reduce((n, d) => n + chargedTotal(d), 0))}`} />
        <Row label="받을 돈" value={formatWon(deals.filter(isReceivable).reduce((n, d) => n + remaining(d), 0))} />
      </View>
      <View className="gap-3 rounded-lg bg-white p-4">
        {deals.map((d, i) => (
          <View key={d.id} className="gap-3">
            {i ? <Line /> : null}
            <Pressable className="min-h-[2.75rem] flex-row items-center gap-3 active:opacity-50" accessibilityRole="button" onPress={() => openDeal(d)}>
              <View className="flex-1 gap-0.5">
                <Text className="text-base font-semibold text-neutral-900">{d.title || "제목 없는 견적"}</Text>
                <Text className="text-xs text-neutral-500">
                  {stamp(d.createdAt).split(" ")[0]} · {statusLabel(d)}
                </Text>
              </View>
              <Text className="text-base font-semibold text-neutral-900">{formatWon(chargedTotal(d))}</Text>
            </Pressable>
          </View>
        ))}
      </View>
      <Sheet open={edit.open} onClose={edit.hide} title="고객 정보 편집">
        {edit.open ? <Body customer={customer} onClose={edit.hide} /> : null}
      </Sheet>
    </Screen>
  );
}

function Body({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone);
  const [address, setAddress] = useState(customer.address);
  const [customerType, setType] = useState(customer.customerType);
  const save = () => {
    if (!name.trim()) return;
    const ids = new Set(customer.deals.map((d) => d.id));
    const change = { customerName: name.trim(), phone: phone.trim(), customerType };
    // 다른 장소에서 한 거래의 주소는 덮어쓰지 않는다.
    useApp.setState((s) => ({
      deals: s.deals.map((d) => (ids.has(d.id) ? { ...d, ...change, address: d.address === customer.address ? address.trim() : d.address } : d)),
    }));
    onClose();
    // 연락처가 바뀌면 이 고객의 주소(key)도 바뀐다.
    router.replace(`/settings/customer/${encodeURIComponent(phone.replace(/\D/g, "") || name.trim())}`);
  };
  return (
    <>
      <Field label="고객 이름" need="필수" maxLength={MAX_LENGTH.name} value={name} error={name.trim() ? undefined : "고객 이름을 입력해 주세요"} onChangeText={setName} />
      <Field label="연락처" need="선택" maxLength={MAX_LENGTH.phone} keyboardType="phone-pad" value={phone} onChangeText={(v) => setPhone(formatPhone(v))} />
      <Segment
        items={[
          { key: "person", label: "개인" },
          { key: "business", label: "사업자" },
        ]}
        value={customerType}
        onChange={setType}
      />
      <Field label="주소" need="선택" maxLength={MAX_LENGTH.address} value={address} onChangeText={setAddress} />
      <Button label="저장" onPress={save} />
    </>
  );
}
