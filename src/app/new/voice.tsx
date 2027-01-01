import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, Linking, Modal, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Art } from "../../components/art";
import { COLOR } from "../../components/icon";
import { useScale } from "../../components/scale";
import { fontOf, Text } from "../../components/text";
import { Sheet } from "../../components/overlay";
import { Button, goBack, Pair, Screen } from "../../components/ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { organize, startBlank } from "../../features/estimate/organize";
import { useVoiceInput, type VoicePhase } from "../../features/voice/useVoiceInput";

const TYPE = "위 글을 누르고 키보드의 마이크로 말하거나, 직접 적어 주세요.";

const MESSAGE: Record<VoicePhase, string> = {
  idle: "눌러서 말하기",
  starting: "준비하고 있어요",
  listening: "듣고 있어요",
  finishing: "글로 옮기고 있어요",
  done: "눌러서 이어 말하기",
  noSpeech: "말소리를 듣지 못했어요. 다시 눌러 주세요",
  denied: "마이크 권한이 꺼져 있어요",
  unsupported: `${Platform.OS === "web" ? "이 브라우저" : "이 폰"}에서는 말하기 버튼을 쓸 수 없어요.\n${TYPE}`,
  dictationOff: "아이폰 설정의 일반 > 키보드에서 받아쓰기를 켜고 다시 눌러 주세요",
  modelDownloading: `한국어 음성 파일을 내려받고 있어요. 처음 한 번만 받고, 와이파이가 좋아요.\n${TYPE}`,
  modelRequested: "한국어 음성 파일을 요청했어요. 다 받으면 다시 눌러 주세요",
  modelReady: "음성 파일을 받았어요. 눌러서 말해 주세요",
  modelFailed: "음성 파일을 받지 못했어요. 인터넷에 연결하고 다시 눌러 주세요",
  error: `음성 인식에 문제가 생겼어요.\n${TYPE}`,
};

const ITEMS = ["고객 이름", "날짜와 시간", "주소", "작업 내용", "수량", "금액"];
const toDirect = () => router.replace(startBlank());

// 2-a 음성 견적, 2-e 마이크 권한 없음, 정리 중, 정리 실패
export default function VoiceEstimate() {
  const { phase, text, setText, errorCode, toggle } = useVoiceInput("");
  const [step, setStep] = useState<"talk" | "organizing" | "failed">("talk");
  const [editing, setEditing] = useState(false);
  const [deniedSeen, setDeniedSeen] = useState(false);
  const listening = phase === "listening";
  const busy = listening || phase === "starting" || phase === "finishing";
  const said = text.trim();

  // 웹은 브라우저가 음성을 밖으로 보내므로 안내를 읽고 눌러야 켠다.
  useEffect(() => {
    if (Platform.OS !== "web") toggle();
  }, [toggle]);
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

  return (
    <Screen
      title="음성 견적"
      left="back"
      onLeft={() => goBack("/new")}
      right={{ label: "직접입력하기", onPress: toDirect }}
      backdrop={<Glow loud={busy && !said} moving={listening} />}
      footer={
        <Button
          label="견적서 만들기"
          disabled={!said}
          onPress={() => {
            if (listening) toggle();
            setEditing(false);
            setStep("organizing");
          }}
        />
      }
    >
      <View className="-mb-4 grow px-4 pt-[1.1875rem]">
        {editing ? (
          <TextInput
            className="p-0 text-2xl font-semibold leading-9 text-neutral-800"
            style={fontOf("font-semibold")}
            accessibilityLabel="말한 내용"
            autoFocus
            multiline
            scrollEnabled={false}
            value={text}
            onChangeText={setText}
            onBlur={() => setEditing(false)}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={said || "견적 내용을 말해주세요"}
            accessibilityHint="누르면 직접 적거나 고칠 수 있어요"
            onPress={() => {
              if (busy) toggle();
              setEditing(true);
            }}
          >
            <Text className="text-2xl font-semibold leading-9 text-neutral-800">{said ? `“ ${said} “` : "견적 내용을 말해주세요"}</Text>
          </Pressable>
        )}
        <View className="gap-1 pt-5">
          {ITEMS.map((item) => (
            <Text key={item} className={`text-sm ${said ? "text-neutral-600" : "text-neutral-700"}`}>
              {item}
            </Text>
          ))}
        </View>
        <Pressable
          className="min-h-[8.75rem] grow items-center justify-end active:opacity-60"
          accessibilityRole="button"
          accessibilityLabel={listening ? "듣고 있어요. 누르면 멈춰요" : MESSAGE[phase]}
          onPress={() => {
            setEditing(false);
            toggle();
          }}
        >
          <Text className={`text-center text-sm font-semibold ${busy ? "text-white" : "text-neutral-800"}`} accessibilityLiveRegion="polite">
            {MESSAGE[phase]}
            {(phase === "error" || phase === "modelFailed") && errorCode ? ` (${errorCode})` : ""}
          </Text>
          {Platform.OS === "web" && !busy ? (
            <Text className="pt-1 text-center text-xs text-neutral-700">
              웹에서는 브라우저가 음성을 글로 바꿔요.{"\n"}실제 고객 정보는 말하지 마세요.
            </Text>
          ) : null}
        </Pressable>
      </View>

      <OrganizeDialogs
        step={step}
        onClose={() => setStep("talk")}
        onAgain={() => {
          setStep("talk");
          setText("");
          if (!busy) toggle();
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
          <Text className="text-sm text-neutral-600">{Platform.OS === "web" ? "주소창 왼쪽 버튼 > 마이크 허용" : "설정 > 워크앤페이 > 마이크 켜기"}</Text>
        </View>
        <View className="gap-2 pt-2">
          {Platform.OS === "web" ? null : <Button kind="dark" label="설정에서 권한 켜기" onPress={() => void Linking.openSettings()} />}
          <Button kind="white" label="직접 입력하기" onPress={toDirect} />
        </View>
      </Sheet>
    </Screen>
  );
}

const LOUD = require("../../../assets/art/voice-loud.png");
const QUIET = require("../../../assets/art/voice-quiet.png");

/** 아래에서 번지는 보라 빛. 듣는 동안 천천히 숨 쉬고, 소리 크기를 재지는 않는다. */
function Glow({ loud, moving }: { loud: boolean; moving: boolean }) {
  const level = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let live = true;
    const to = (toValue: number, duration: number) => Animated.timing(level, { toValue, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== "web" });
    const [high, low] = loud ? [1, 0.65] : [0.35, 0];
    to(loud ? high : low, 300).start();
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (live && moving && !reduce) Animated.loop(Animated.sequence([to(high, 900), to(low, 900)])).start();
    });
    return () => {
      live = false;
      level.stopAnimation();
    };
  }, [level, loud, moving]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={QUIET} style={{ width: "100%", height: "100%" }} resizeMode="stretch" accessible={false} />
      <Animated.Image source={LOUD} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%", opacity: level }]} resizeMode="stretch" accessible={false} />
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
