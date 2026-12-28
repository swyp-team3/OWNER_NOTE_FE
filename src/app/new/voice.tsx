import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Linking, Platform, Pressable, TextInput, View } from "react-native";
import { Art } from "../../components/art";
import { COLOR, Icon } from "../../components/icon";
import { fontOf, Text } from "../../components/text";
import { Dialog, Sheet } from "../../components/overlay";
import { Button, Card, Pair, Screen } from "../../components/ui";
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

  return (
    <Screen
      title="말로 견적 쓰기"
      left="close"
      onLeft={() => router.dismissTo("/")}
      footer={
        <Pair wide>
          <Button label="다시 말하기" kind="plain" disabled={busy || !text} onPress={again} />
          <Button
            label="완료"
            disabled={!text.trim()}
            onPress={() => {
              if (listening) toggle();
              setStep("organizing");
            }}
          />
        </Pair>
      }
    >
      <Card>
        <View className="flex-row flex-wrap items-center justify-between gap-x-3">
          <Text className="text-base font-semibold text-neutral-900" accessibilityRole="header">
            이 6가지를 말해 주세요
          </Text>
          <Text className="text-xs text-neutral-600">순서는 상관없어요</Text>
        </View>
        <View className="flex-row flex-wrap gap-y-2">
          {talks.map(([label, on]) => (
            <View key={label} className="w-1/3 flex-row items-center gap-1" accessible accessibilityLabel={`${label} ${on ? "들어감" : "아직 없음"}`}>
              <Text className={`text-sm ${on ? "font-medium text-main" : "text-neutral-700"}`}>{label}</Text>
              {on ? <Icon name="check" size={14} color={COLOR.main} /> : null}
            </View>
          ))}
        </View>
      </Card>
      <View className="grow rounded-xl bg-white">
        <TextInput
          className="min-h-[200px] grow p-4 text-lg leading-8 text-neutral-900"
          style={fontOf("font-medium")}
          accessibilityLabel="말한 내용"
          placeholder={"예) 내일 오후 두 시에 강남 래미안 101동 1203호, 김민수 고객님 댁 에어컨 두 대 청소하고 십육만 원이요"}
          placeholderTextColor="#8d939d"
          multiline
          textAlignVertical="top"
          editable={!busy}
          value={text}
          onChangeText={setText}
        />
        <Text className="px-4 pb-3 text-xs leading-5 text-neutral-600" accessibilityLiveRegion="polite">
          {MESSAGE[phase]}
          {(phase === "error" || phase === "modelFailed") && errorCode ? ` (${errorCode})` : ""}
        </Text>
        <View className="min-h-[60px] justify-center border-t border-neutral-200 px-4 py-2">
          {busy ? (
            <View className="flex-row items-center gap-2">
              {listening ? <View className="h-2 w-2 rounded-full bg-danger" /> : null}
              <Text className="text-sm text-neutral-600">
                {listening
                  ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
                  : phase === "starting"
                    ? "마이크를 켜는 중"
                    : "글로 옮기는 중"}
              </Text>
              <View className="flex-1 items-center overflow-hidden">{listening ? <Wave /> : null}</View>
              <Pressable
                className="h-11 w-11 items-center justify-center rounded-full bg-main-soft active:bg-main-tint"
                accessibilityRole="button"
                accessibilityLabel="말하기 멈춤"
                onPress={toggle}
              >
                <View className="h-3.5 w-3.5 rounded-sm bg-main" />
              </Pressable>
            </View>
          ) : (
            <Button small kind="soft" icon="mic" label={text.trim() ? "이어서 말하기" : "눌러서 말하기"} onPress={toggle} />
          )}
        </View>
      </View>
      {Platform.OS === "web" ? (
        <Text className="text-center text-xs leading-5 text-neutral-600">
          웹에서는 브라우저가 음성을 글로 바꿔요.{"\n"}실제 고객 정보는 말하지 마세요.
        </Text>
      ) : null}

      <OrganizeDialogs step={step} failText="다시 말하거나 직접 입력해 주세요." againLabel="다시 말하기" onClose={() => setStep("talk")} onAgain={again} />
      <Sheet
        open={phase === "denied" && !deniedSeen}
        onClose={() => setDeniedSeen(true)}
        title="마이크 권한이 필요해요"
        text="말로 견적을 쓰려면 마이크를 사용할 수 있어야 해요."
      >
        {Platform.OS === "web" ? (
          <Card soft>
            <Text className="text-sm font-medium text-neutral-900">주소창 왼쪽 버튼 {">"} 마이크 허용</Text>
          </Card>
        ) : (
          <Button label="설정에서 권한 켜기" onPress={() => void Linking.openSettings()} />
        )}
        <Button label="직접 입력하기" kind="plain" onPress={() => router.replace(startBlank())} />
      </Sheet>
    </Screen>
  );
}

type OrganizeProps = { step: string; failText: string; againLabel: string; onClose: () => void; onAgain: () => void };

/** 정리 중 창과 정리 실패 창. 그림이 제목 위에 있어 Dialog의 제목 자리는 비운다. */
export function OrganizeDialogs({ step, failText, againLabel, onClose, onAgain }: OrganizeProps) {
  return (
    <>
      <Dialog open={step === "organizing"} onClose={onClose} title="">
        <CloseX onPress={onClose} />
        <Organizing />
      </Dialog>
      <Dialog open={step === "failed"} onClose={onClose} title="">
        <CloseX onPress={onClose} />
        <View className="-mt-8 items-center gap-2 pb-2">
          <Art name="failed" size={112} />
          <Text className="pt-1 text-center text-lg font-semibold text-neutral-900" accessibilityRole="header">
            견적서로 정리하지 못했어요
          </Text>
          <Text className="text-center text-sm leading-5 text-neutral-600">{failText}</Text>
        </View>
        <Button label={againLabel} onPress={onAgain} />
        <Button label="직접 입력하기" kind="plain" onPress={() => router.replace(startBlank())} />
      </Dialog>
    </>
  );
}

const CloseX = ({ onPress }: { onPress: () => void }) => (
  <Pressable className="absolute right-1.5 top-1.5 z-10 h-11 w-11 items-center justify-center active:opacity-50" accessibilityRole="button" accessibilityLabel="닫기" onPress={onPress}>
    <Icon name="x" size={22} />
  </Pressable>
);

const PARTS = ["고객", "날짜", "주소", "작업", "수량", "금액"];

function Organizing() {
  const turn = useLoop(1000);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow((n) => Math.min(n + 1, PARTS.length - 1)), 110);
    return () => clearInterval(timer);
  }, []);
  return (
    <View className="-mt-8 items-center gap-4 pb-3">
      <View className="h-28 w-28 items-center justify-center">
        <Animated.View
          style={{ position: "absolute", width: 112, height: 112, transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }}
        >
          <View className="flex-1 rounded-full border-[3px] border-main-tint border-r-main border-t-main" />
        </Animated.View>
        <View className="h-24 w-24 items-center justify-center rounded-full bg-main-soft">
          <Art name="quote" size={52} />
        </View>
      </View>
      <Text className="text-center text-lg font-semibold text-neutral-900" accessibilityRole="header" accessibilityLiveRegion="polite">
        견적 항목으로 정리하고 있어요
      </Text>
      <View className="flex-row flex-wrap justify-center gap-1" accessible accessibilityLabel={PARTS.join(", ")}>
        {PARTS.map((part, i) => (
          <View key={part} className={`rounded-full px-2 py-1 ${i === now ? "bg-main" : i < now ? "bg-main-soft" : "bg-neutral-100"}`}>
            <Text className={`text-xs font-medium ${i === now ? "text-white" : i < now ? "text-main" : "text-neutral-500"}`}>{part}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const BARS = [6, 12, 20, 10, 26, 14, 18, 8, 22, 12, 6, 16, 24, 10, 28, 14, 20, 8, 18, 12, 24, 6, 14, 20, 10];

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
          <View className="w-[3px] flex-1 rounded-full bg-main" />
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
