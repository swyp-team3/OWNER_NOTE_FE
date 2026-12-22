import { router, useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Button, Screen } from "../../../components/ui";
import {
  currentStep,
  dealStatus,
  dealTotal,
  formatWon,
  STATUS_LABEL,
  STEP_LABEL,
  STEPS,
  type Step,
} from "../../../lib/deal/deal";
import { useToday } from "../../../components/useToday";
import { dueLabel } from "../../../lib/receivable/receivable";
import { useDeals } from "../../../store/useDeals";

const ACTION_LABEL: Record<Step, string> = {
  write: "견적서 쓰기",
  send: "발송하기",
  confirm: "확정",
  deliver: "납품 완료",
  bill: "청구 완료",
  pay: "받음",
};

export default function DealDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeals((s) => s.deals.find((d) => d.id === id));
  const setStep = useDeals((s) => s.setStep);
  const today = useToday();

  if (!deal) {
    return (
      <Screen title="거래를 찾을 수 없어요">
        <Text className="text-base text-slate-600">
          없는 거래예요.{"\n"}앱을 껐다 켜면 지금은 거래가 지워져요.
        </Text>
        <Button label="홈으로" onPress={() => router.dismissTo("/")} />
      </Screen>
    );
  }

  const current = currentStep(deal.steps);
  const status = dealStatus(deal);
  const total = dealTotal(deal);
  const edit = () => router.push(`/estimate/edit?id=${deal.id}`);
  const preview = () => router.push(`/estimate/${deal.id}/preview`);

  const runStep = (step: Step) => {
    if (step === "write") edit();
    else if (step === "send") preview();
    else setStep(deal.id, step, "done");
  };

  return (
    <Screen title={deal.customerName || "고객 이름 없음"}>
      <View className="gap-1">
        <Text className="text-base text-slate-700">{deal.jobName || "작업 이름 없음"}</Text>
        <Text className="text-3xl font-bold tracking-tight text-slate-900">{formatWon(total)}</Text>
        <Text className="text-base text-slate-700">상태: {STATUS_LABEL[status]}</Text>
        {deal.workDate ? <Text className="text-sm text-slate-600">작업일 {deal.workDate}</Text> : null}
        {deal.address ? <Text className="text-sm text-slate-600">{deal.address}</Text> : null}
        {deal.viewedAt ? <Text className="text-sm text-slate-600">고객이 견적서를 열어 봤어요.</Text> : null}
      </View>

      <View className="flex-row gap-3">
        <View className="flex-1">
          <Button label="고치기" kind="plain" onPress={edit} />
        </View>
        <View className="flex-1">
          <Button label="미리보기" kind="plain" onPress={preview} />
        </View>
      </View>

      <View>
        <Text className="pb-3 text-lg font-semibold text-slate-900" accessibilityRole="header">
          진행 단계
        </Text>
        {STEPS.map((step, i) => {
          const state = deal.steps[step];
          const isCurrent = step === current;
          const dot =
            state === "done"
              ? "border-slate-900 bg-slate-900"
              : isCurrent
                ? "border-blue-600 bg-blue-600"
                : "border-slate-300 bg-white";
          const stateText =
            state === "done" ? "완료" : state === "skipped" ? "건너뜀" : isCurrent ? "지금 할 일" : "아직";
          return (
            <View key={step} className="flex-row gap-3">
              <View className="items-center">
                <View className={`h-7 w-7 items-center justify-center rounded-full border ${dot}`}>
                  <Text
                    className={`text-xs font-semibold ${state === "done" || isCurrent ? "text-white" : "text-slate-600"}`}
                  >
                    {i + 1}
                  </Text>
                </View>
                {i < STEPS.length - 1 ? <View className="w-px flex-1 bg-slate-300" /> : null}
              </View>
              <View className="flex-1 gap-3 pb-6">
                <View className="min-h-[44px] flex-row justify-between gap-3">
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-slate-900">{STEP_LABEL[step]}</Text>
                    <Text className={`text-sm ${isCurrent ? "text-blue-700" : "text-slate-600"}`}>{stateText}</Text>
                  </View>
                  {state !== "todo" && step !== "write" && (status !== "paid" || step === "pay") ? (
                    <Pressable
                      className="min-h-[44px] min-w-[44px] justify-center px-2 active:opacity-50"
                      accessibilityRole="button"
                      accessibilityLabel={`${STEP_LABEL[step]} 되돌리기`}
                      onPress={() => setStep(deal.id, step, "todo")}
                    >
                      <Text className="text-sm font-semibold text-blue-700">되돌리기</Text>
                    </Pressable>
                  ) : null}
                </View>
                {isCurrent ? <Button label={ACTION_LABEL[step]} onPress={() => runStep(step)} /> : null}
                {isCurrent && step === "send" ? (
                  <Button label="이미 보냈어요" kind="plain" onPress={() => setStep(deal.id, "send", "done")} />
                ) : null}
                {isCurrent && step === "confirm" ? (
                  <Text className="text-sm text-slate-600">확정하거나 건너뛰면 받을 돈에 들어가요.</Text>
                ) : null}
                {isCurrent && step !== "write" && step !== "pay" ? (
                  <Button
                    label="이 단계 건너뛰기"
                    kind="plain"
                    onPress={() => setStep(deal.id, step, "skipped")}
                  />
                ) : null}
              </View>
            </View>
          );
        })}
        {current === null ? <Text className="text-base text-slate-700">모든 단계를 마쳤어요.</Text> : null}
      </View>

      <View className="gap-3">
        <Text className="text-lg font-semibold text-slate-900" accessibilityRole="header">
          입금
        </Text>
        <Text className="text-base text-slate-700">
          {deal.dueDate
            ? `입금 예정일 ${deal.dueDate}${status === "paid" ? "" : ` (${dueLabel(deal.dueDate, today)})`}`
            : "입금 예정일을 아직 넣지 않았어요."}
        </Text>
        <Button
          label={deal.dueDate ? "입금 예정일 고치기" : "입금 예정일 넣기"}
          kind="plain"
          onPress={() => router.push(`/deal/${deal.id}/due-date`)}
        />
        {status === "accepted" && total > 0 ? (
          <Button
            label="입금 안내 보내기"
            kind="plain"
            onPress={() => router.push(`/deal/${deal.id}/payment-notice`)}
          />
        ) : null}
      </View>
    </Screen>
  );
}
