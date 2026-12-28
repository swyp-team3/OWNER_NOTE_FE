import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Linking, Modal, Platform, Pressable, TextInput, View } from "react-native";
import { Art } from "../../components/art";
import { COLOR, Icon } from "../../components/icon";
import { fontOf, Text } from "../../components/text";
import { Sheet } from "../../components/overlay";
import { Button, Card, Screen } from "../../components/ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useToday } from "../../components/useToday";
import { organize, startBlank } from "../../features/estimate/organize";
import { useVoiceInput, type VoicePhase } from "../../features/voice/useVoiceInput";
import { parseQuoteText } from "../../lib/parse/parseQuoteText";

const TYPE = "위 칸을 누르고 키보드의 마이크로 말하거나, 직접 적어 주세요.";

const MESSAGE: Record<VoicePhase, string> = {
  idle: "버튼을 누르고 말해 주세요",
  starting: "준비하고 있어요",
  listening: "말하는 대로 적혀요. 잠깐 쉬어도 계속 듣고 있어요",
  finishing: "글로 옮기고 있어요",
  done: "더 말하려면 버튼을 다시 눌러 주세요",
  noSpeech: "말소리를 듣지 못했어요. 다시 눌러 주세요",
  denied: "마이크 권한이 꺼져 있어요",
  unsupported: `${Platform.OS === "web" ? "이 브라우저" : "이 폰"}에서는 말하기 버튼을 쓸 수 없어요.\n${TYPE}`,
  dictationOff: "아이폰 설정의 일반 > 키보드에서 받아쓰기를 켜고 다시 눌러 주세요",
  modelDownloading: `한국어 음성 파일을 내려받고 있어요. 처음 한 번만 받고, 와이파이가 좋아요.\n${TYPE}`,
  modelRequested: "한국어 음성 파일을 요청했어요. 다 받으면 다시 눌러 주세요",
  modelReady: "음성 파일을 받았어요. 버튼을 누르고 말해 주세요",
  modelFailed: "음성 파일을 받지 못했어요. 인터넷에 연결하고 다시 눌러 주세요",
  error: `음성 인식에 문제가 생겼어요.\n${TYPE}`,
};

// 2 말하는 중, 2-e 마이크 권한 없음, 3 AI 정리 중, 3-a 정리 실패
export default function VoiceEstimate() {
  const today = useToday();
  const insets = useSafeAreaInsets();
  const { phase, text, setText, errorCode, toggle } = useVoiceInput("");
  const [step, setStep] = useState<"talk" | "organizing" | "failed">("talk");
  const [deniedSeen, setDeniedSeen] = useState(false);
  const listening = phase === "listening";
  const busy = listening || phase === "starting" || phase === "finishing";
  const seconds = useSeconds(listening);
  const found = useMemo(() => parseQuoteText(text, today), [text, today]);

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

  const talks: [string, boolean][] = [
    ["고객 이름", Boolean(found.customerName)],
    ["날짜와 시간", Boolean(found.workDate)],
    ["주소", Boolean(found.address)],
    ["작업 내용", Boolean(found.title)],
    ["수량", found.hasQuantity],
    ["금액", found.amount !== null],
  ];
  const again = () => {
    setStep("talk");
    setText("");
  };

  const dialogs = <OrganizeDialogs step={step} onClose={() => setStep("talk")} onAgain={again} />;
  if (step !== "talk")
    return (
      <Screen title="말로 견적 쓰기" page="make" smallTitle left="close" onLeft={() => router.dismissTo("/")}>
        <OrganizingBody text={text} />
        {dialogs}
      </Screen>
    );

  return (
    <Screen
      title="말로 견적 쓰기"
      page="make"
      smallTitle
      left="close"
      onLeft={() => router.dismissTo("/")}
      footer={
        <View className="flex-row gap-2" style={{ marginBottom: -Math.min(insets.bottom, 16) }}>
          <View className="w-[120px]">
            <InkButton label="다시 말하기" disabled={busy || !text} onPress={again} />
          </View>
          <View className="flex-1">
            <Button
              mid
              label="완료"
              disabled={!text.trim()}
              onPress={() => {
                if (listening) toggle();
                setStep("organizing");
              }}
            />
          </View>
        </View>
      }
    >
      <View className="-mb-8 grow gap-4 pt-1">
        <Card>
          <View className="flex-row flex-wrap items-center justify-between gap-x-3">
            <Text className="text-sm font-semibold text-neutral-950" accessibilityRole="header">
              이 6가지를 말해 주세요
            </Text>
            <Text className="text-xs text-neutral-600">순서는 상관없어요</Text>
          </View>
          <View className="gap-2">
            {[talks.slice(0, 3), talks.slice(3)].map((row) => (
              <View key={row[0][0]} className="flex-row gap-2">
                {row.map(([label, on]) => (
                  <View key={label} className="flex-1 flex-row items-center gap-1" accessible accessibilityLabel={`${label} ${on ? "들어감" : "아직 없음"}`}>
                    <Text className={`text-sm ${on ? "font-medium text-main" : "text-neutral-700"}`}>{label}</Text>
                    {on ? <Icon name="check" size={16} color={COLOR.main} /> : null}
                  </View>
                ))}
              </View>
            ))}
          </View>
        </Card>
        <View className="grow rounded-xl border border-neutral-200 bg-white">
          <TextInput
            className="min-h-[200px] grow px-5 pb-3 pt-4 text-xl text-neutral-950"
            style={fontOf("font-medium")}
            accessibilityLabel="말한 내용"
            placeholder={"예) 내일 오후 두 시에 강남 래미안 101동 1203호, 김민수 고객님 댁 에어컨 두 대 청소하고 십육만 원이요"}
            placeholderTextColor={COLOR.hint}
            multiline
            textAlignVertical="top"
            editable={!busy}
            value={text}
            onChangeText={setText}
          />
          <Text className="px-5 pb-3 text-xs text-neutral-500" accessibilityLiveRegion="polite">
            {MESSAGE[phase]}
            {(phase === "error" || phase === "modelFailed") && errorCode ? ` (${errorCode})` : ""}
          </Text>
          <View className="min-h-[52px] justify-center border-t border-neutral-200 px-5 py-2">
            {busy ? (
              <View className="flex-row items-center gap-3">
                <View className="flex-row items-center gap-2">
                  {listening ? <View className="h-2 w-2 rounded-full bg-danger" /> : null}
                  <Text className="text-sm font-medium text-neutral-500">
                    {listening
                      ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
                      : phase === "starting"
                        ? "마이크를 켜는 중"
                        : "글로 옮기는 중"}
                  </Text>
                </View>
                <View className="flex-1 overflow-hidden">{listening ? <Wave /> : null}</View>
                <Pressable
                  className="h-7 w-7 items-center justify-center rounded-full bg-main-soft active:bg-main-tint"
                  accessibilityRole="button"
                  accessibilityLabel="말하기 멈춤"
                  hitSlop={8}
                  onPress={toggle}
                >
                  <View className="h-2.5 w-2.5 rounded-sm bg-main" />
                </Pressable>
              </View>
            ) : (
              <Button small kind="soft" icon="mic" label={text.trim() ? "이어서 말하기" : "눌러서 말하기"} onPress={toggle} />
            )}
          </View>
        </View>
        {Platform.OS === "web" ? (
          <Text className="text-center text-xs text-neutral-500">
            웹에서는 브라우저가 음성을 글로 바꿔요.{"\n"}실제 고객 정보는 말하지 마세요.
          </Text>
        ) : null}
      </View>

      <Sheet
        open={phase === "denied" && !deniedSeen}
        onClose={() => setDeniedSeen(true)}
        title="마이크 권한이 필요해요"
        bare="mic"
        text="말로 견적을 쓰려면 마이크를 사용할 수 있어야 해요."
      >
        <View className="gap-2 px-4 pb-0.5 pt-4">
          {Platform.OS === "web" ? (
            <Card soft>
              <Text className="text-sm font-medium text-neutral-900">주소창 왼쪽 버튼 {">"} 마이크 허용</Text>
            </Card>
          ) : (
            <Button label="설정에서 권한 켜기" onPress={() => void Linking.openSettings()} />
          )}
          <DirectButton />
        </View>
      </Sheet>
    </Screen>
  );
}

/** 아래 버튼 자리의 흰 바탕. 홈 막대 자리까지 덮는다. Screen의 footer 여백 16을 지우려고 -mt-4인 View의 첫 자리에 둔다. */
export function CtaBack({ line = false }: { line?: boolean }) {
  const insets = useSafeAreaInsets();
  return <View className={`absolute bg-white ${line ? "border-t border-neutral-200" : ""}`} style={{ top: 0, left: -16, right: -16, bottom: -16 - insets.bottom }} />;
}

/** 회색 바탕 위의 흰 버튼에 검은 글자. 공통 Button의 white는 글자가 보라다. */
export function InkButton({ label, small = false, disabled = false, onPress }: { label: string; small?: boolean; disabled?: boolean; onPress: () => void }) {
  if (disabled) return <Button label={label} small={small} mid={!small} disabled onPress={onPress} />;
  return (
    <Pressable
      className={`items-center justify-center bg-white px-4 active:scale-[0.97] active:bg-neutral-100 ${small ? "min-h-[36px] rounded-md" : "min-h-[44px] rounded-lg py-2"}`}
      accessibilityRole="button"
      hitSlop={small ? 4 : 0}
      onPress={onPress}
    >
      <Text className={`text-center font-medium text-neutral-950 ${small ? "text-sm" : "text-base"}`}>{label}</Text>
    </Pressable>
  );
}

const DirectButton = ({ white = false }: { white?: boolean }) => (
  <Pressable
    className={`min-h-[48px] items-center justify-center rounded-lg px-4 py-1 active:scale-[0.97] ${white ? "bg-white active:bg-neutral-100" : "bg-neutral-100 active:bg-neutral-200"}`}
    accessibilityRole="button"
    onPress={() => router.replace(startBlank())}
  >
    <Text className="text-center text-base font-medium text-neutral-600">직접 입력하기</Text>
  </Pressable>
);

const BLANKS = [
  ["고객", 96],
  ["작업 날짜", 136],
  ["주소", 199],
  ["품목 · 수량 · 금액", 168],
] as const;

/** 정리하는 동안 창 뒤에 보이는 화면 */
export function OrganizingBody({ text, pasted = false }: { text: string; pasted?: boolean }) {
  return (
    <View className="gap-[252px] pt-1">
      <View className="gap-1 rounded-xl bg-white px-4 py-3">
        <Text className="text-xs text-neutral-500">{pasted ? "붙여넣은 글" : "받아쓴 내용"}</Text>
        <Text className="text-sm text-neutral-700" numberOfLines={3}>
          {`"${text.trim()}"`}
        </Text>
      </View>
      <View className="border-t-2 border-neutral-900">
        {BLANKS.map(([label, width], i) => (
          <View key={label} className={`flex-row items-center gap-3 ${i ? "h-[49px] border-t border-neutral-200" : "h-12"}`}>
            <Text className="w-[120px] text-sm text-neutral-500">{label}</Text>
            <View className="h-4 shrink rounded bg-neutral-200" style={{ width }} />
          </View>
        ))}
      </View>
    </View>
  );
}

type OrganizeProps = { step: string; pasted?: boolean; onClose: () => void; onAgain: () => void };

/** 정리 중 창과 정리 실패 창. 그림이 제목 위에 있어 공통 Dialog를 쓰지 않는다. */
export function OrganizeDialogs({ step, pasted = false, onClose, onAgain }: OrganizeProps) {
  const failed = step === "failed";
  return (
    <Modal visible={failed || step === "organizing"} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-center bg-neutral-950/60 px-4">
        <Pressable className="absolute inset-0" accessibilityRole="button" accessibilityLabel="창 닫기" onPress={onClose} />
        <View className={`w-full max-w-[400px] items-center self-center rounded-2xl bg-white px-5 pt-8 ${failed ? "gap-2 pb-1" : "gap-5 pb-8"}`} accessibilityViewIsModal>
          {failed ? (
            <>
              <FailedArt />
              <Text className="text-center text-lg font-semibold text-neutral-900" accessibilityRole="header">
                견적서로 정리하지 못했어요
              </Text>
              <Text className="text-center text-sm text-neutral-600">{pasted ? "다시 붙여넣거나 직접 입력해 주세요." : "다시 말하거나 직접 입력해 주세요."}</Text>
              <View className={`w-full gap-2 px-4 pt-4 ${pasted ? "pb-[34px]" : "pb-4"}`}>
                <Button label={pasted ? "다시 붙여넣기" : "다시 말하기"} onPress={onAgain} />
                <DirectButton white={pasted} />
              </View>
            </>
          ) : (
            <Organizing art={pasted ? 52 : 64} />
          )}
          <Pressable className="absolute right-1.5 top-1.5 h-11 w-11 items-center justify-center active:opacity-50" accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose}>
            <Icon name="x" size={24} color={COLOR.gray} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const FailedArt = () => (
  <View className="h-28 w-28 items-center justify-center rounded-full border-4 border-neutral-100">
    <View className="h-[92px] w-[92px] items-center justify-center rounded-full bg-neutral-100">
      <Art name="quote" size={64} />
    </View>
    <View className="absolute left-[49px] top-[50px] h-[38px] w-[38px] items-center justify-center gap-[3px] rounded-full border-[3px] border-white bg-danger">
      <View className="h-2.5 w-[3.5px] rounded-sm bg-white" />
      <View className="h-[3.5px] w-[3.5px] rounded-sm bg-white" />
    </View>
  </View>
);

const PARTS = ["고객", "날짜", "주소", "작업", "수량", "금액"];

function Organizing({ art }: { art: number }) {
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
          style={{ position: "absolute", width: 112, height: 112, transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["45deg", "405deg"] }) }] }}
        >
          <View className="flex-1 rounded-full border-4 border-transparent border-r-main border-t-main" />
          <View className="absolute left-[15.8px] top-[15.8px] h-1 w-1 rounded-full bg-main" />
          <View className="absolute left-[92.2px] top-[92.2px] h-1 w-1 rounded-full bg-main" />
        </Animated.View>
        <View className="h-[92px] w-[92px] items-center justify-center rounded-full bg-main-soft">
          <Art name="quote" size={art} />
        </View>
      </View>
      <View className="w-full gap-4">
        <Text className="text-center text-lg font-semibold text-neutral-900" accessibilityRole="header" accessibilityLiveRegion="polite">
          견적 항목으로 정리하고 있어요
        </Text>
        <View className="flex-row flex-wrap justify-center gap-1" accessible accessibilityLabel={PARTS.join(", ")}>
          {PARTS.map((part, i) => (
            <View key={part} className={`rounded-full px-2 py-1 ${i === now ? "bg-main" : i < now ? "bg-main-soft" : "bg-neutral-100"}`}>
              <Text className={`text-xs ${i === now ? "font-semibold text-white" : i < now ? "font-semibold text-main" : "text-neutral-500"}`}>{part}</Text>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

const BAR = [6, 14, 23, 11, 28, 18, 8, 20, 13, 25, 10, 17, 5];
const BARS = [...BAR, ...BAR, ...BAR];

// 듣는 동안 움직이는 음파. 소리 크기를 재지는 않는다.
function Wave() {
  const wave = useLoop(900);
  const scale = [
    wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.45, 1] }),
    wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.55, 1, 0.55] }),
  ];
  return (
    <View className="h-7 flex-row items-center gap-[3px]" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {BARS.map((height, i) => (
        <Animated.View key={i} style={{ height, transform: [{ scaleY: scale[i % 2] }] }}>
          <View className="w-[3px] flex-1 rounded-[1.5px] bg-main" />
        </Animated.View>
      ))}
    </View>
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

function useSeconds(running: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
}
