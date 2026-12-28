import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "../components/text";
import { LeaveDialog } from "../components/overlay";
import { Button, Card, goBack, Heading, Pair, Screen, Segment } from "../components/ui";
import { BusinessFields, useBusinessForm } from "../features/deal/BusinessForm";
import { missingBusiness, VAT_LABEL } from "../features/estimate/form";
import type { VatMode } from "../lib/quote/calculateQuote";
import { useApp, vatFor } from "../store/useApp";

export const VAT_ITEMS = (["separate", "included", "none"] as VatMode[]).map((key) => ({ key, label: VAT_LABEL[key] }));

// 5 내 정보 입력: first(견적서 쓰기 전), send(보내기 전), quote(이 견적서에만). 없으면 23-b 내 정보
export default function Business() {
  const { mode, from } = useLocalSearchParams<{ mode?: "first" | "send" | "quote"; from?: string }>();
  return mode ? <Fill mode={mode} from={from} /> : <Settings />;
}

/** 나가기를 막고, 허락한 뒤에 움직인다. */
function useLeave(blocked: boolean, onLeave: (move: () => void) => void) {
  const navigation = useNavigation();
  const [done, setDone] = useState<(() => void) | null>(null);
  usePreventRemove(blocked && !done, ({ data }) => onLeave(() => navigation.dispatch(data.action)));
  // 막기를 푼 다음에 이동한다.
  useEffect(() => done?.(), [done]);
  return (move: () => void) => setDone(() => move);
}

function Fill({ mode, from }: { mode: "first" | "send" | "quote"; from?: string }) {
  const { patch, editForm } = useApp.getState();
  const saved = useApp((s) => s.business);
  const own = useApp((s) => s.form?.business ?? null);
  // 설정에 내 정보가 다 있으면 견적서에서 고친 것은 그 견적서에만 쓴다.
  const [onlyHere] = useState(mode === "quote" && (own !== null || missingBusiness(saved).length === 0));
  const form = useBusinessForm(own ?? saved);
  const first = mode === "first";
  const review = from === "review";
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  // 뒤로 가면 쓴 만큼 남겨 두고, 보낼 때 없는 것만 묻는다. 이 견적서에만 쓰는 정보는 버려지므로 먼저 묻는다.
  const keep = () => {
    if (form.dirty && !onlyHere) patch({ business: form.tidy() });
  };
  const back = (move: () => void) => {
    if (onlyHere && form.dirty) return setLeaving(() => move);
    keep();
    go(review ? () => router.replace("/new/review") : move);
  };
  const go = useLeave(form.dirty || review, back);

  const save = () => {
    const business = form.check();
    if (!business) return;
    if (onlyHere) editForm({ business });
    else {
      patch({ business });
      if (first) editForm({ vatMode: vatFor(useApp.getState()) });
    }
    go(first ? () => router.replace("/estimate/edit") : () => goBack("/list"));
  };
  const later = () => {
    keep();
    go(() => router.replace("/estimate/edit"));
  };

  return (
    <Screen
      title="내 정보 입력"
      left="back"
      onLeft={() => back(() => goBack("/new"))}
      footer={
        first ? (
          <Pair wide>
            <Button label="나중에 입력" kind="plain" onPress={later} />
            <Button label="저장하고 계속" onPress={save} />
          </Pair>
        ) : (
          <Button label={mode === "send" ? "저장하고 계속" : "저장"} onPress={save} />
        )
      }
    >
      <View className="gap-1 pb-1">
        <Text className="text-xl font-bold text-neutral-900">{onlyHere ? "이 견적서에만 적용돼요" : "내 정보를 알려 주세요"}</Text>
        <Text className="text-sm leading-5 text-neutral-600">{onlyHere ? "다음 견적서에도 바꾸려면 설정의 내 정보에서 고쳐 주세요" : "한 번만 입력하면 돼요"}</Text>
      </View>
      <BusinessFields form={form} />
      <LeaveDialog
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        onLeave={() => {
          setLeaving(null);
          if (leaving) go(leaving);
        }}
        title="저장하지 않고 나갈까요?"
        text="지금 나가면 고친 내용이 사라져요."
      />
    </Screen>
  );
}

function Settings() {
  const { patch, say } = useApp.getState();
  const saved = useApp((s) => s.business);
  const now = useApp(vatFor);
  const form = useBusinessForm(saved);
  const [vat, setVat] = useState<VatMode | null>(null); // 고르지 않았으면 null
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const dirty = form.dirty || (vat !== null && vat !== now);
  const go = useLeave(dirty, (move) => setLeaving(() => move));

  return (
    <Screen
      title="내 정보"
      left="back"
      onLeft={() => goBack("/settings")}
      footer={
        <Button
          label="저장"
          onPress={() => {
            const business = form.check();
            if (!business) return;
            patch({ business, ...(vat && { vatDefault: vat }) });
            say("내 정보를 저장했어요");
            go(() => goBack("/settings"));
          }}
        />
      }
    >
      <BusinessFields form={form} />
      <Card>
        <Heading>부가세 기본값</Heading>
        <Segment items={VAT_ITEMS} value={vat ?? now} onChange={setVat} />
      </Card>
      <LeaveDialog
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        onLeave={() => {
          setLeaving(null);
          if (leaving) go(leaving);
        }}
        title="저장하지 않고 나갈까요?"
        text="지금 나가면 고친 내용이 사라져요."
      />
    </Screen>
  );
}
