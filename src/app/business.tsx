import { router, useLocalSearchParams } from "expo-router";
import { Text } from "react-native";
import { Button, Card, goBack, Label, Pair, Screen, Segment } from "../components/ui";
import { BusinessFields, useBusinessForm } from "../features/deal/BusinessForm";
import { VAT_LABEL } from "../features/estimate/form";
import type { VatMode } from "../lib/quote/calculateQuote";
import { useApp } from "../store/useApp";

export const VAT_ITEMS = (["separate", "included", "none"] as VatMode[]).map((key) => ({ key, label: VAT_LABEL[key] }));

// 5 기본 정보 입력(first=1), 23-b 내 정보·입금 계좌
export default function Business() {
  const { first } = useLocalSearchParams<{ first?: string }>();
  const form = useBusinessForm();
  const vatDefault = useApp((s) => s.vatDefault);
  const patch = useApp((s) => s.patch);
  const say = useApp((s) => s.say);

  if (first)
    return (
      <Screen
        title="내 정보 입력"
        left="back"
        onLeft={() => router.replace("/new/review")}
        tab="new"
        footer={
          <>
            <Text className="text-center text-[13px] text-neutral-600">지금 건너뛰면 견적서를 보낼 때 다시 물어볼게요</Text>
            <Pair>
              <Button
                label="나중에 입력"
                kind="plain"
                onPress={() => {
                  patch({ businessAsked: true });
                  router.replace("/estimate/edit");
                }}
              />
              <Button label="저장하고 계속" onPress={() => form.save() && router.replace("/estimate/edit")} />
            </Pair>
          </>
        }
      >
        <Text className="text-[15px] text-neutral-700">견적서에 표시될 정보예요</Text>
        <Card soft>
          <Text className="text-[15px] font-bold text-neutral-900">지금 입력해 두면 나중에 입력하지 않아도 돼요</Text>
          <Text className="text-sm leading-6 text-neutral-700">다음 견적부터 자동으로 채워져요.{"\n"}설정에서 언제든 바꿀 수 있어요.</Text>
        </Card>
        <BusinessFields form={form} />
      </Screen>
    );

  return (
    <Screen
      title="내 정보"
      left="back"
      tab="settings"
      footer={
        <Button
          label="저장"
          onPress={() => {
            if (!form.save()) return;
            say("내 정보를 저장했어요");
            goBack("/settings");
          }}
        />
      }
    >
      <BusinessFields form={form} />
      <Label text="부가세 기본값" />
      <Segment items={VAT_ITEMS} value={vatDefault} onChange={(value) => patch({ vatDefault: value })} />
    </Screen>
  );
}
