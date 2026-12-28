import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "../components/text";
import { Button, goBack, Screen, Segment } from "../components/ui";
import { BusinessFields, PanelTitle, useBusinessForm } from "../features/deal/BusinessForm";
import { missingBusiness, VAT_LABEL } from "../features/estimate/form";
import { LeaveDialog } from "../components/overlay";
import { BottomBar, Duo, Panel } from "../features/estimate/parts";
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
    if (first && !review) {
      // 빠르게 쓰거나 복사한 견적은 돌아갈 쓰기 화면이 없어 작성 중으로 남긴다.
      const { deals, keepDraft, say } = useApp.getState();
      keepDraft();
      if (useApp.getState().deals !== deals) say("쓰던 견적을 견적 목록에 남겨 뒀어요");
    }
    go(review ? () => router.replace("/new/review") : move);
  };
  const go = useLeave(form.dirty || first, back);

  const save = () => {
    const business = form.check();
    if (!business) return;
    if (onlyHere) editForm({ business });
    else {
      // 말하거나 골라서 기본값과 달라진 부가세는 그대로 둔다.
      const before = vatFor(useApp.getState());
      patch({ business });
      if (first && useApp.getState().form?.vatMode === before) editForm({ vatMode: vatFor(useApp.getState()) });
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
      page="make"
      smallTitle
      look="make"
      left="back"
      onLeft={() => back(() => goBack("/new"))}
      footer={
        <BottomBar>
          {first ? (
            <Duo>
              <Button label="나중에 입력" kind="plain" onPress={later} />
              <Button label="저장하고 계속" onPress={save} />
            </Duo>
          ) : (
            <Button label={mode === "send" ? "저장하고 계속" : "저장"} onPress={save} />
          )}
        </BottomBar>
      }
    >
      <View className="-mb-2 gap-4">
        <View className="gap-1">
          <Text className="text-2xl font-semibold text-neutral-950">{onlyHere ? "이 견적서에만 적용돼요" : "내 정보를 알려 주세요"}</Text>
          <Text className="text-sm text-neutral-600">{onlyHere ? "다음 견적서에도 바꾸려면 설정의 내 정보에서 고쳐 주세요" : "한 번만 입력하면 돼요"}</Text>
        </View>
        <BusinessFields form={form} />
      </View>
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
      page="make"
      smallTitle
      look="make"
      left="back"
      onLeft={() => goBack("/settings")}
      footer={
        <BottomBar>
          <Button
            label="저장"
            onPress={() => {
              // 부가세만 바꿨으면 내 정보의 빈칸을 묻지 않는다.
              const onlyVat = !form.dirty && vat !== null && vat !== now;
              const business = onlyVat ? saved : form.check();
              if (!business && !onlyVat) return;
              patch({ business, ...(vat && { vatDefault: vat }) });
              say("내 정보를 저장했어요");
              go(() => goBack("/settings"));
            }}
          />
        </BottomBar>
      }
    >
      <View className="-mb-2 gap-4">
        <BusinessFields form={form} />
        <Panel className="gap-4 p-4">
          <PanelTitle text="부가세 기본값" />
          <Segment items={VAT_ITEMS} value={vat ?? now} onChange={setVat} />
        </Panel>
      </View>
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
