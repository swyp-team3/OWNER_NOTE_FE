import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, Linking, Platform, Pressable, TextInput, View } from "react-native";
import { Text } from "../../components/text";
import { Dialog, Sheet } from "../../components/overlay";
import { Button, Card, MicIcon, Screen } from "../../components/ui";
import { useToday } from "../../components/useToday";
import { organize, startBlank } from "../../features/estimate/organize";
import { useVoiceInput, type VoicePhase } from "../../features/voice/useVoiceInput";
import { parseQuoteText } from "../../lib/parse/parseQuoteText";

const TYPE = "아래 칸을 누르고 키보드의 마이크로 말하거나, 직접 적어 주세요.";

const MESSAGE: Record<VoicePhase, string> = {
  idle: "버튼을 누르고 말해 주세요",
  starting: "준비하고 있어요",
  listening: "말하는 대로 아래에 적혀요. 잠깐 쉬어도 계속 듣고 있어요",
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

  const chips: [string, boolean][] = [
    ["고객", Boolean(found.customerName)],
    ["날짜·시간", Boolean(found.workDate)],
    ["주소", Boolean(found.address)],
    ["작업 내용", Boolean(found.title)],
    ["수량", found.hasQuantity],
    ["금액", found.amount !== null],
  ];

  return (
    <Screen title="말로 견적 쓰기" left="close" onLeft={() => router.dismissTo("/")} tab="new">
      <Card soft>
        <Text className="text-sm text-neutral-700">이런 내용을 말해 주세요</Text>
        <View className="flex-row flex-wrap gap-2">
          {chips.map(([label, on]) => (
            <View
              key={label}
              className={`rounded-full border px-3 py-1.5 ${on ? "border-neutral-900 bg-neutral-900" : "border-neutral-300 bg-white"}`}
              accessible
              accessibilityLabel={`${label} ${on ? "들어감" : "아직 없음"}`}
            >
              <Text className={`text-sm font-semibold ${on ? "text-white" : "text-neutral-700"}`}>
                {on ? "✓ " : ""}
                {label}
              </Text>
            </View>
          ))}
        </View>
      </Card>
      <View className={`grow rounded-2xl border p-4 ${listening ? "border-red-600" : "border-neutral-300"}`}>
        <Text className="text-[13px] leading-5 text-neutral-600" accessibilityLiveRegion="polite">
          {MESSAGE[phase]}
          {(phase === "error" || phase === "modelFailed") && errorCode ? ` (${errorCode})` : ""}
        </Text>
        <TextInput
          className="min-h-[170px] grow pt-2 text-lg leading-8 text-neutral-900"
          accessibilityLabel="말한 내용"
          placeholder={"예) 내일 오후 두 시에 강남 래미안 101동 1203호, 김민수 고객님 댁 에어컨 두 대 청소하고 십육만 원이요"}
          placeholderTextColor="#737373"
          multiline
          textAlignVertical="top"
          editable={!busy}
          value={text}
          onChangeText={setText}
        />
      </View>
      <View className={`flex-row items-center gap-2 self-center rounded-full px-4 py-2 ${listening ? "bg-red-600" : "bg-neutral-100"}`}>
        {listening ? <View className="h-2.5 w-2.5 rounded-full bg-white" /> : null}
        <Text className={`text-[15px] font-semibold ${listening ? "text-white" : "text-neutral-600"}`}>
          {listening
            ? `듣고 있어요 ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
            : phase === "starting"
              ? "마이크를 켜는 중"
              : phase === "finishing"
                ? "글로 옮기는 중"
                : "마이크 꺼짐"}
        </Text>
      </View>
      <View className="flex-row items-center">
        <Side label="다시 말하기" disabled={busy || !text} onPress={() => setText("")} />
        <View>
          {listening ? <Pulse /> : null}
          <Pressable
            className={`h-[72px] w-[72px] items-center justify-center rounded-full active:scale-[0.95] ${listening ? "bg-red-600 active:bg-red-700" : "bg-neutral-900 active:bg-neutral-700"}`}
            accessibilityRole="button"
            accessibilityLabel={busy ? "말하기 멈춤" : "말하기"}
            onPress={toggle}
          >
            {busy ? <View className="h-6 w-6 rounded-md bg-white" /> : <MicIcon size={34} />}
          </Pressable>
        </View>
        <Side
          label="완료"
          bold
          disabled={!text.trim()}
          onPress={() => {
            if (listening) toggle();
            setStep("organizing");
          }}
        />
      </View>
      <Text className="text-center text-[15px] text-neutral-700">{listening ? "다 말했으면 빨간 버튼을 눌러 멈추세요" : " "}</Text>
      {Platform.OS === "web" ? (
        <Text className="text-center text-[13px] leading-5 text-neutral-600">
          웹에서는 브라우저가 음성을 글로 바꿔요.{"\n"}실제 고객 정보는 말하지 마세요.
        </Text>
      ) : null}

      <Dialog open={step === "organizing"} onClose={() => setStep("talk")} title="견적 항목으로 정리하고 있어요" text="고객 · 날짜 · 주소 · 작업 · 수량 · 금액">
        <ActivityIndicator size="large" color="#171717" style={{ marginVertical: 12 }} />
      </Dialog>
      <Dialog
        open={step === "failed"}
        onClose={() => setStep("talk")}
        title="정리가 잘 되지 않았어요"
        text={"말씀하신 내용을 견적서로 정리하지 못했어요.\n다시 말하거나 직접 입력해 주세요."}
      >
        <Button
          label="다시 말하기"
          onPress={() => {
            setStep("talk");
            setText("");
          }}
        />
        <Button label="직접 입력하기" kind="plain" onPress={() => router.replace(startBlank())} />
      </Dialog>
      <Sheet
        open={phase === "denied" && !deniedSeen}
        onClose={() => setDeniedSeen(true)}
        title="마이크 권한이 필요해요"
        text="말로 견적을 쓰려면 마이크를 사용할 수 있어야 해요."
      >
        <Card soft>
          <Text className="text-[15px] font-semibold text-neutral-900">
            {Platform.OS === "web" ? "주소창 왼쪽 버튼 > 마이크 허용" : "설정 > 워크앤페이 > 마이크 켜기"}
          </Text>
        </Card>
        {Platform.OS === "web" ? null : <Button label="설정에서 권한 켜기" onPress={() => void Linking.openSettings()} />}
        <Button label="직접 입력하기" kind="plain" onPress={() => router.replace(startBlank())} />
      </Sheet>
    </Screen>
  );
}

function Side({ label, onPress, disabled, bold = false }: { label: string; onPress: () => void; disabled: boolean; bold?: boolean }) {
  return (
    <Pressable
      className={`min-h-[52px] flex-1 items-center justify-center active:opacity-50 ${disabled ? "opacity-40" : ""}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      <Text className={`text-base text-neutral-900 ${bold ? "font-bold" : ""}`}>{label}</Text>
    </Pressable>
  );
}

// 듣는 동안 버튼 둘레로 퍼지는 고리. 동작 줄이기를 켠 폰에서는 멈춘 고리만 보인다.
function Pulse() {
  const wave = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    let live = true;
    const loop = Animated.loop(
      Animated.timing(wave, { toValue: 1, duration: 1400, useNativeDriver: Platform.OS !== "web" }),
    );
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!live || reduce) return;
      wave.setValue(0);
      loop.start();
    });
    return () => {
      live = false;
      loop.stop();
    };
  }, [wave]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: "#dc2626",
        opacity: wave.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
        transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
      }}
    />
  );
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
