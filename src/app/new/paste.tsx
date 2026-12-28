import { router } from "expo-router";
import { useEffect, useState } from "react";
import { TextInput } from "react-native";
import { fontOf, Text } from "../../components/text";
import { Button, ErrorText, Screen } from "../../components/ui";
import { organize } from "../../features/estimate/organize";
import { readClipboard } from "../../features/send/share";
import { OrganizeDialogs } from "./voice";

const MAX = 1000;

// 2-b 카톡·문자 붙여넣기, 3-b 정리 중, 3-c 정리 실패
export default function Paste() {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState<"write" | "organizing" | "failed">("write");
  useEffect(() => {
    if (step !== "organizing") return;
    const timer = setTimeout(() => {
      if (organize(text, true)) router.replace("/new/review");
      else setStep("failed");
    }, 700);
    return () => clearTimeout(timer);
  }, [step, text]);
  const paste = async () => {
    try {
      const copied = (await readClipboard()).slice(0, MAX);
      if (copied.trim()) setText(copied);
      setError(copied.trim() ? "" : "복사해 둔 글이 없어요. 메시지를 복사한 뒤 다시 눌러 주세요.");
    } catch {
      setError("붙여넣기를 허용하지 않았어요. 칸을 길게 눌러 붙여 주세요.");
    }
  };
  return (
    <Screen
      title="붙여넣기"
      left="back"
      footer={
        <>
          <Text className="text-center text-xs text-neutral-600">고객·날짜·주소·작업·금액을 찾아 정리해요</Text>
          <Button label="견적 항목으로 정리" disabled={!text.trim()} onPress={() => setStep("organizing")} />
        </>
      }
    >
      <Text className="text-xl font-semibold leading-8 text-neutral-900" accessibilityRole="header">
        고객에게 받은 메시지를{"\n"}붙여넣어 주세요
      </Text>
      <Button label="클립보드에서 붙여넣기" kind="white" small onPress={() => void paste()} />
      <TextInput
        className="min-h-[280px] grow rounded-xl border border-neutral-200 bg-white p-4 text-base leading-6 text-neutral-900 focus:border-main"
        style={fontOf()}
        accessibilityLabel="고객 메시지"
        placeholder="예) 안녕하세요 사장님~ 내일 오후 2시쯤 에어컨 청소 가능할까요?"
        placeholderTextColor="#8d939d"
        multiline
        maxLength={MAX}
        textAlignVertical="top"
        value={text}
        onChangeText={(value) => {
          setText(value);
          setError("");
        }}
      />
      <Text className="text-right text-xs text-neutral-600">{text.length} / 1,000자</Text>
      {error ? <ErrorText text={error} /> : null}
      <OrganizeDialogs
        step={step}
        failText="다시 붙여넣거나 직접 입력해 주세요."
        againLabel="다시 붙여넣기"
        onClose={() => setStep("write")}
        onAgain={() => {
          setStep("write");
          setText("");
        }}
      />
    </Screen>
  );
}
