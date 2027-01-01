import { router } from "expo-router";
import { useEffect, useState } from "react";
import { TextInput, View } from "react-native";
import { COLOR } from "../../components/icon";
import { fontOf, Text } from "../../components/text";
import { Button, ErrorText, Screen } from "../../components/ui";
import { organize } from "../../features/estimate/organize";
import { readClipboard } from "../../features/send/share";
import { CtaBack, InkButton, OrganizeDialogs, OrganizingBody } from "./voice";

const MAX = 1000;

// 2-b 카톡·문자 붙여넣기, 3-b 정리 중, 3-c 정리 실패
export default function Paste() {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [on, setOn] = useState(false);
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
  const dialogs = (
    <OrganizeDialogs
      step={step}
      pasted
      onClose={() => setStep("write")}
      onAgain={() => {
        setStep("write");
        setText("");
      }}
    />
  );
  if (step !== "write")
    return (
      <Screen title="붙여넣기" page="make" smallTitle left="close" onLeft={() => setStep("write")}>
        <OrganizingBody pasted text={text} />
        {dialogs}
      </Screen>
    );
  return (
    <Screen
      title="붙여넣기"
      page="make"
      smallTitle
      look="new"
      left="back"
      footer={
        <View className="-mt-4 gap-4 pb-0.5">
          <CtaBack />
          <Text className="text-center text-xs text-neutral-500">고객·날짜·주소·작업·금액을 찾아 정리해요</Text>
          <View className="px-4">
            <Button label="견적 항목으로 정리" disabled={!text.trim()} onPress={() => setStep("organizing")} />
          </View>
        </View>
      }
    >
      <View className="-mb-4 grow gap-4 pt-2">
        <Text className="text-xl font-semibold text-neutral-900" accessibilityRole="header">
          고객에게 받은 메시지를{"\n"}붙여넣어 주세요
        </Text>
        <InkButton small label="클립보드에서 붙여넣기" onPress={() => void paste()} />
        <View className={`min-h-[17.5rem] grow rounded-xl border bg-white p-[0.6875rem] ${on ? "border-main" : "border-neutral-200"}`}>
          <TextInput
            className="grow p-0 text-base text-neutral-700"
            style={fontOf()}
            accessibilityLabel="고객 메시지"
            placeholder="예) 안녕하세요 사장님~ 내일 오후 2시쯤 에어컨 청소 가능할까요?"
            placeholderTextColor={COLOR.hint}
            multiline
            maxLength={MAX}
            textAlignVertical="top"
            value={text}
            onFocus={() => setOn(true)}
            onBlur={() => setOn(false)}
            onChangeText={(value) => {
              setText(value);
              setError("");
            }}
          />
          <Text className="text-right text-xs text-neutral-500">{text.length} / 1,000자</Text>
        </View>
        {error ? <ErrorText text={error} /> : null}
      </View>
      {dialogs}
    </Screen>
  );
}
