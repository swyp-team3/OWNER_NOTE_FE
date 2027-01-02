import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Linking, Modal, Platform, Pressable, View } from "react-native";
import { Art } from "../../components/art";
import { COLOR, Icon, type IconName } from "../../components/icon";
import { useScale } from "../../components/scale";
import { Text } from "../../components/text";
import { Sheet } from "../../components/overlay";
import { Button, goBack, Pair, Screen } from "../../components/ui";
import { useSafeAreaInsets } from "../../components/insets";
import { organize, startBlank } from "../../features/estimate/organize";
import { MessageEditor } from "../../features/send/MessageEditor";
import { useVoiceInput, type VoicePhase } from "../../features/voice/useVoiceInput";

/** 말하기 막대의 두 줄 */
const MESSAGE: Record<VoicePhase, readonly [string, string]> = {
  idle: ["눌러서 말하기", "틀려도 나중에 고칠 수 있어요"],
  starting: ["준비하고 있어요", "잠시만 기다려 주세요"],
  listening: ["듣고 있어요", ""],
  finishing: ["글로 옮기고 있어요", "잠시만 기다려 주세요"],
  done: ["눌러서 이어 말하기", ""],
  noSpeech: ["소리를 듣지 못했어요", "다시 눌러서 말해 주세요"],
  denied: ["마이크가 꺼져 있어요", "눌러서 권한을 켜 주세요"],
  unsupported: ["말하기를 쓸 수 없어요", "위 칸을 눌러 적어 주세요"],
  dictationOff: ["받아쓰기가 꺼져 있어요", "설정 > 일반 > 키보드에서 켜기"],
  modelDownloading: ["음성 파일을 받고 있어요", "처음 한 번만 받아요"],
  modelRequested: ["음성 파일을 요청했어요", "다 받으면 다시 눌러 주세요"],
  modelReady: ["음성 파일을 받았어요", "눌러서 말해 주세요"],
  modelFailed: ["음성 파일을 받지 못했어요", "인터넷을 확인하고 다시 누르기"],
  error: ["음성 인식에 문제가 생겼어요", "다시 누르거나 적어 주세요"],
};

const ITEMS = "고객 이름 · 작업 날짜 · 주소 · 작업 내용 · 수량 · 금액";
const QUIET_MS = 5000; // 이만큼 새 글이 없으면 소리가 안 들린다고 알린다
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const toDirect = () => router.replace(startBlank());

// 음성 견적(받아쓰기 1~7), 2-e 마이크 권한 없음
export default function VoiceEstimate() {
  const { phase, text, setText, errorCode, toggle } = useVoiceInput("");
  const [step, setStep] = useState<"talk" | "organizing" | "failed">("talk");
  const [editing, setEditing] = useState(false);
  const [deniedSeen, setDeniedSeen] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [quiet, setQuiet] = useState(false);
  const listening = phase === "listening";
  const busy = listening || phase === "starting" || phase === "finishing";
  const said = text.trim();
  const stopped = said && (phase === "idle" || phase === "done");

  useEffect(() => {
    if (!listening) return;
    const timer = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [listening]);
  useEffect(() => {
    setQuiet(false);
    if (!listening) return;
    const timer = setTimeout(() => setQuiet(true), QUIET_MS);
    return () => clearTimeout(timer);
  }, [listening, text]);
  useEffect(() => {
    if (phase !== "denied") setDeniedSeen(false);
  }, [phase]);
  useEffect(() => {
    if (step !== "organizing") return;
    const timer = setTimeout(() => {
      if (organize(text)) router.replace("/new/review");
      else setStep("failed");
    }, 700);
    return () => clearTimeout(timer);
  }, [step, text]);

  const again = () => {
    setText("");
    setSeconds(0);
    if (!busy) toggle();
  };
  const edit = () => {
    if (busy) toggle();
    setEditing(true);
  };
  const [line, note] = quiet ? ["소리가 잘 안 들려요", "조금 더 크게 말해 주세요"] : stopped ? MESSAGE.done : MESSAGE[phase];
  const under = quiet ? note : listening ? clock(seconds) : stopped ? (seconds ? `${clock(seconds)}에서 멈췄어요` : "이어서 말할 수 있어요") : `${note}${(phase === "error" || phase === "modelFailed") && errorCode ? ` (${errorCode})` : ""}`;

  return (
    <Screen
      title="음성 견적"
      page="list"
      smallTitle
      left="back"
      onLeft={() => goBack("/new")}
      right={{ label: "직접 입력하기", onPress: toDirect }}
      footer={
        <Button
          label="견적서 만들기"
          disabled={!said || busy}
          onPress={() => {
            setEditing(false);
            setStep("organizing");
          }}
        />
      }
    >
      <View className="-mb-[1.125rem] grow pt-2">
        <Text className="text-2xl font-semibold text-neutral-900" accessibilityRole="header">
          견적 내용을 말해주세요
        </Text>
        <Text className="pt-1.5 text-sm text-neutral-600">{said && !busy ? "빠진 게 있으면 이어서 말해 주세요" : "순서는 상관없어요. 이 6가지만 들어가면 돼요"}</Text>
        <Text className="pt-1 text-sm font-semibold text-main">{ITEMS}</Text>
        <View className="flex-row items-center justify-between pt-[1.125rem]">
          <Text className="text-sm text-neutral-700">{said || busy ? "말한 내용" : "예시"}</Text>
          {said && !busy ? (
            <View className="flex-row gap-4">
              <Tool icon="rotate-ccw" label="다시 말하기" onPress={again} />
              <Tool icon="edit-2" label="고치기" onPress={edit} />
            </View>
          ) : null}
        </View>
        <Pressable
          className={`mt-1.5 min-h-[10rem] grow rounded-xl border bg-white p-3 ${busy ? "border-main" : "border-neutral-200"} ${said || busy ? "" : "items-center justify-center"}`}
          accessibilityRole="button"
          accessibilityLabel={said || "말한 내용. 비어 있음"}
          accessibilityHint="누르면 직접 적거나 고칠 수 있어요"
          onPress={edit}
        >
          {said || busy ? (
            <Text className="text-lg font-medium text-neutral-900">
              {text}
              {listening ? <Text className="text-lg text-main">|</Text> : null}
            </Text>
          ) : (
            <>
              <Text className="text-center text-lg font-medium text-neutral-700">{"“내일 김민수 고객님 댁\n에어컨 청소 두 대요.\n주소는 강남 래미안 101동 1203호고,\n금액은 16만 원이에요.”"}</Text>
              {Platform.OS === "web" ? (
                <Text className="pt-4 text-center text-xs text-neutral-500">{"웹에서는 브라우저가 음성을 글로 바꿔요.\n실제 고객 정보는 말하지 마세요."}</Text>
              ) : null}
            </>
          )}
        </Pressable>
        <Pressable
          className="mt-3 h-[4.5rem] flex-row items-center rounded-full bg-white pl-6 pr-2 active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel={`${line}. ${listening ? "누르면 멈춰요" : under}`}
          onPress={() => {
            setEditing(false);
            toggle();
          }}
        >
          <View className="flex-1 gap-0.5" accessibilityLiveRegion="polite">
            <View className="flex-row items-center gap-1.5">
              {listening && !quiet ? <View className="h-2 w-2 rounded-full bg-danger" /> : null}
              <Text className="text-base font-semibold text-neutral-900">{line}</Text>
            </View>
            <Text className="text-sm text-neutral-600" numberOfLines={1}>{under}</Text>
          </View>
          {listening ? <Waves quiet={quiet} /> : null}
          <View className={`h-14 w-14 items-center justify-center rounded-full ${stopped ? "bg-[#7683ff]" : "bg-main"}`}>
            {busy ? (
              <View className="flex-row gap-1.5">
                <View className="h-[1.375rem] w-1.5 rounded-sm bg-white" />
                <View className="h-[1.375rem] w-1.5 rounded-sm bg-white" />
              </View>
            ) : (
              <Icon name="mic" size={24} color={COLOR.white} />
            )}
          </View>
        </Pressable>
      </View>

      <Sheet open={editing} onClose={() => setEditing(false)} title="받아쓴 글 고치기">
        {editing ? (
          <MessageEditor
            value={text}
            hint="잘못 받아쓴 곳만 고치면 돼요"
            onCancel={() => setEditing(false)}
            onSave={(value) => {
              setText(value);
              setEditing(false);
            }}
          />
        ) : null}
      </Sheet>
      <OrganizeDialogs
        step={step}
        onClose={() => setStep("talk")}
        onAgain={() => {
          setStep("talk");
          again();
        }}
      />
      <Sheet
        open={phase === "denied" && !deniedSeen}
        onClose={() => setDeniedSeen(true)}
        title="마이크 권한이 필요해요"
        bare="mic"
        text="말로 견적을 쓰려면 마이크를 사용할 수 있어야 해요."
      >
        <View className="items-center rounded bg-neutral-100 px-4 py-3">
          <Text className="text-sm text-neutral-600">{Platform.OS === "web" ? "주소창 왼쪽 버튼 > 마이크 허용" : "설정 > 워크엔 > 마이크 켜기"}</Text>
        </View>
        <View className="gap-2 pt-2">
          {Platform.OS === "web" ? null : <Button kind="dark" label="설정에서 권한 켜기" onPress={() => void Linking.openSettings()} />}
          <Button kind="white" label="직접 입력하기" onPress={toDirect} />
        </View>
      </Sheet>
    </Screen>
  );
}

function Tool({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable className="flex-row items-center gap-1 active:opacity-50" hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }} accessibilityRole="button" onPress={onPress}>
      <Icon name={icon} size={14} color={COLOR.gray} />
      <Text className="text-sm font-medium text-neutral-700">{label}</Text>
    </Pressable>
  );
}

const BARS = [8, 16, 10, 24, 14, 30, 18, 26, 12, 20, 32, 16, 22, 10];

/** 듣는 동안 움직이는 막대. 소리 크기를 재지는 않는다. */
function Waves({ quiet }: { quiet: boolean }) {
  const beat = useLoop(1200);
  const scale = useScale();
  return (
    <View className="mr-7 h-8 flex-row items-center gap-1" accessible={false}>
      {(quiet ? BARS.slice(0, 8) : BARS).map((height, i) => {
        const at = (i % 7) / 7;
        const size = quiet ? 4 : height;
        return (
          <Animated.View
            key={i}
            style={{
              width: 4 * scale,
              height: size * scale,
              borderRadius: 2,
              backgroundColor: quiet ? "#d1d5db" : "#7683ff",
              transform: [{ scaleY: quiet ? 1 : beat.interpolate({ inputRange: [0, at, at + 0.001, 1], outputRange: [1 - at * 0.5, 0.5, 0.5, 1 - at * 0.5], extrapolate: "clamp" }) }],
            }}
          />
        );
      })}
    </View>
  );
}

/** 아래 버튼 자리의 흰 바탕. 홈 막대 자리까지 덮는다. Screen의 footer 여백 16을 지우려고 -mt-4인 View의 첫 자리에 둔다. */
export function CtaBack({ line = false }: { line?: boolean }) {
  const insets = useSafeAreaInsets();
  const gap = 16 * useScale();
  return <View className={`absolute bg-white ${line ? "border-t border-neutral-200" : ""}`} style={{ top: 0, left: -gap, right: -gap, bottom: -gap - insets.bottom }} />;
}

/** 회색 바탕 위의 흰 버튼에 검은 글자. 공통 Button의 white는 글자가 보라다. */
export function InkButton({ label, small = false, disabled = false, onPress }: { label: string; small?: boolean; disabled?: boolean; onPress: () => void }) {
  if (disabled) return <Button label={label} small={small} mid={!small} disabled onPress={onPress} />;
  return (
    <Pressable
      className={`items-center justify-center bg-white px-4 active:scale-[0.97] active:bg-neutral-100 ${small ? "min-h-[2.25rem] rounded-md" : "min-h-[2.75rem] rounded-lg py-2"}`}
      accessibilityRole="button"
      hitSlop={small ? 4 : 0}
      onPress={onPress}
    >
      <Text className={`text-center font-medium text-neutral-950 ${small ? "text-sm" : "text-base"}`}>{label}</Text>
    </Pressable>
  );
}

const BLANKS = [
  ["고객", 96],
  ["작업 날짜", 136],
  ["주소", 199],
  ["품목 · 수량 · 금액", 168],
] as const;

/** 정리하는 동안 창 뒤에 보이는 화면 */
export function OrganizingBody({ text, pasted = false }: { text: string; pasted?: boolean }) {
  const scale = useScale();
  return (
    <View className="gap-[15.75rem] pt-1">
      <View className="gap-1 rounded-xl bg-white px-4 py-3">
        <Text className="text-xs text-neutral-500">{pasted ? "붙여넣은 글" : "받아쓴 내용"}</Text>
        <Text className="text-sm text-neutral-700" numberOfLines={3}>
          {`"${text.trim()}"`}
        </Text>
      </View>
      <View className="border-t-2 border-neutral-900">
        {BLANKS.map(([label, width], i) => (
          <View key={label} className={`flex-row items-center gap-3 ${i ? "h-[3.0625rem] border-t border-neutral-200" : "h-12"}`}>
            <Text className="w-[7.5rem] text-sm text-neutral-500">{label}</Text>
            <View className="h-4 shrink rounded bg-neutral-200" style={{ width: width * scale }} />
          </View>
        ))}
      </View>
    </View>
  );
}

type OrganizeProps = { step: string; pasted?: boolean; onClose: () => void; onAgain: () => void };

/** 정리 중 창과 정리 실패 창. 시안에서 창은 화면 가운데보다 80 위에 있다. */
export function OrganizeDialogs({ step, pasted = false, onClose, onAgain }: OrganizeProps) {
  const failed = step === "failed";
  return (
    <Modal visible={failed || step === "organizing"} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-center bg-black/[0.72] px-4 pb-40">
        <Pressable className="absolute inset-0" accessibilityRole="button" accessibilityLabel="창 닫기" onPress={onClose} />
        <View className="w-full max-w-[400px] items-center gap-5 self-center rounded-xl bg-white px-4 py-8" accessibilityViewIsModal>
          {failed ? (
            <>
              <View className="h-[3.125rem] w-[3.125rem] items-center justify-center gap-1 rounded-full bg-danger">
                <View className="h-[0.9375rem] w-[0.3375rem] rounded-full bg-white" />
                <View className="h-[0.3375rem] w-[0.3375rem] rounded-full bg-white" />
              </View>
              <View className="w-full gap-4">
                <View className="gap-1">
                  <Text className="text-center text-lg font-semibold text-neutral-900" accessibilityRole="header">
                    견적서로 정리하지 못했어요
                  </Text>
                  <Text className="text-center text-sm text-neutral-600">{pasted ? "다시 붙여넣거나 직접 입력해 주세요." : "다시 말하거나 직접 입력해 주세요."}</Text>
                </View>
                <Pair>
                  <Button kind="plain" label="직접 입력하기" onPress={toDirect} />
                  <Button kind="dark" label={pasted ? "다시 붙여넣기" : "다시 말하기"} onPress={onAgain} />
                </Pair>
              </View>
            </>
          ) : (
            <Organizing />
          )}
        </View>
      </View>
    </Modal>
  );
}

const PARTS = ["고객", "날짜", "주소", "작업", "수량", "금액"];

function Organizing() {
  const turn = useLoop(1000);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow((n) => Math.min(n + 1, PARTS.length - 1)), 110);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      <View className="h-28 w-28 items-center justify-center">
        <View className="absolute inset-0 rounded-full border-4 border-neutral-100" />
        <Animated.View
          style={{ position: "absolute", width: "100%", height: "100%", transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["45deg", "405deg"] }) }] }}
        >
          <View className="flex-1 rounded-full border-4 border-transparent border-r-[#7683ff] border-t-[#7683ff]" />
        </Animated.View>
        <Art name="organizing" size={92} />
      </View>
      <View className="w-full gap-2">
        <Text className="text-center text-lg font-semibold text-neutral-900" accessibilityRole="header" accessibilityLiveRegion="polite">
          견적 항목으로 정리하고 있어요
        </Text>
        <View className="flex-row gap-1.5" accessible accessibilityLabel={PARTS.join(", ")}>
          {PARTS.map((part, i) => (
            <View key={part} className={`flex-1 items-center rounded-md py-1 ${i === now ? "bg-main" : i < now ? "bg-main-soft" : "bg-neutral-100"}`}>
              <Text className={`text-xs font-semibold ${i === now ? "text-white" : i < now ? "text-main" : "text-neutral-600"}`}>{part}</Text>
            </View>
          ))}
        </View>
      </View>
      <Text className="text-center text-sm text-neutral-600">화면을 나가면 정리가 중단돼요</Text>
    </>
  );
}

/** 0에서 1로 되풀이하는 값. 동작 줄이기를 켠 폰에서는 멈춰 있다. */
function useLoop(duration: number) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let live = true;
    const loop = Animated.loop(Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: Platform.OS !== "web" }));
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (live && !reduce) loop.start();
    });
    return () => {
      live = false;
      loop.stop();
    };
  }, [value, duration]);
  return value;
}
