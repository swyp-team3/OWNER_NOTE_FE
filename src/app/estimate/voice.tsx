import { router } from "expo-router";
import { useEffect } from "react";
import { Linking, Pressable, Text, TextInput, View } from "react-native";
import { Button, Screen } from "../../components/ui";
import { useVoiceInput, type VoicePhase } from "../../features/voice/useVoiceInput";
import { useDeals } from "../../store/useDeals";

const KEYBOARD_GUIDE = "키보드의 마이크 버튼으로 말해 주세요.";

const MESSAGE: Record<VoicePhase, string> = {
  idle: "버튼을 누르고 말해 주세요.",
  starting: "준비하고 있어요.",
  listening: "듣고 있어요.",
  finishing: "글로 옮기고 있어요.",
  done: "다 적었어요.\n틀린 곳은 직접 고칠 수 있어요.",
  noSpeech: "말소리를 듣지 못했어요.\n버튼을 누르고 다시 말해 주세요.",
  denied: `마이크 권한이 꺼져 있어요.\n${KEYBOARD_GUIDE}`,
  unsupported: `이 폰에서는 말하기 버튼을 쓸 수 없어요.\n${KEYBOARD_GUIDE}`,
  dictationOff:
    "아이폰의 받아쓰기가 꺼져 있거나 음성 파일이 없어요.\n설정의 일반 > 키보드에서 받아쓰기를 켜고\n다시 눌러 주세요.",
  modelDownloading: `한국어 음성 파일을 내려받고 있어요.\n그동안은 ${KEYBOARD_GUIDE}`,
  modelRequested: `한국어 음성 파일을 요청했어요.\n다 받으면 버튼을 다시 눌러 주세요.\n그동안은 ${KEYBOARD_GUIDE}`,
  modelReady: "한국어 음성 파일을 받았어요.\n버튼을 누르고 말해 주세요.",
  modelFailed: `한국어 음성 파일을 받지 못했어요.\n인터넷에 연결하고 다시 눌러 주세요.\n그동안은 ${KEYBOARD_GUIDE}`,
  error: `음성 인식에 문제가 생겼어요.\n${KEYBOARD_GUIDE}`,
};

const BUTTON: Partial<Record<VoicePhase, string>> = {
  starting: "취소",
  listening: "그만 말하기",
  finishing: "취소",
};

export default function VoiceEstimate() {
  const { phase, text, setText, errorCode, toggle } = useVoiceInput(useDeals.getState().draftText);
  const setDraftText = useDeals((s) => s.setDraftText);
  useEffect(() => setDraftText(text), [setDraftText, text]);
  const label = BUTTON[phase] ?? "말하기";
  const busy = phase === "starting" || phase === "listening" || phase === "finishing";

  return (
    <Screen title="말로 하기">
      <TextInput
        className="min-h-[140px] w-full rounded-2xl border border-slate-300 p-4 text-lg text-slate-900"
        accessibilityLabel="말한 내용"
        placeholder="말한 내용이 여기에 적혀요"
        placeholderTextColor="#64748b"
        multiline
        textAlignVertical="top"
        editable={!busy}
        value={text}
        onChangeText={setText}
      />
      <Text
        className="text-center text-base text-slate-700"
        accessibilityLiveRegion="polite"
        lineBreakStrategyIOS="hangul-word"
      >
        {MESSAGE[phase]}
      </Text>
      {(phase === "error" || phase === "modelFailed") && (
        <Text className="text-center text-sm text-slate-500">오류 코드: {errorCode}</Text>
      )}
      <Pressable
        className={`min-h-[56px] justify-center self-center rounded-full px-8 py-4 active:scale-[0.97] ${phase === "listening" ? "bg-red-600 active:bg-red-700" : "bg-blue-600 active:bg-blue-700"}`}
        accessibilityRole="button"
        onPress={toggle}
      >
        <Text className="text-lg font-semibold text-white">{label}</Text>
      </Pressable>
      {phase === "denied" && (
        <Pressable
          className="min-h-[44px] justify-center self-center px-4 active:opacity-50"
          accessibilityRole="button"
          onPress={() => void Linking.openSettings()}
        >
          <Text className="text-base font-semibold text-blue-700">설정에서 권한 켜기</Text>
        </Pressable>
      )}
      {text.trim() !== "" && (
        <View className="w-full">
          <Button
            label="견적 쓰기로"
            disabled={busy}
            onPress={() => router.push("/estimate/edit")}
          />
        </View>
      )}
    </Screen>
  );
}
