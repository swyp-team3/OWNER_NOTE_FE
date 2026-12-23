import { router } from "expo-router";
import { useState } from "react";
import { Platform, Text, TextInput } from "react-native";
import { Button, Screen } from "../../components/ui";
import { organize } from "../../features/estimate/organize";

const MAX = 1000;

// 2-b 카톡·문자 붙여넣기
export default function Paste() {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const paste = async () => {
    try {
      setText((await navigator.clipboard.readText()).slice(0, MAX));
      setError("");
    } catch {
      setError("붙여넣기를 허용하지 않았어요. 칸을 길게 눌러 붙여 주세요.");
    }
  };
  return (
    <Screen
      title="붙여넣기"
      left="back"
      tab="new"
      footer={
        <>
          <Text className="text-center text-[13px] text-neutral-600">고객·날짜·주소·작업·금액을 찾아 정리해요</Text>
          <Button
            label="견적 항목으로 정리"
            disabled={!text.trim()}
            onPress={() => {
              if (organize(text, true)) router.replace("/new/review");
              else setError("견적에 넣을 내용을 찾지 못했어요. 직접 입력으로 써 주세요.");
            }}
          />
        </>
      }
    >
      <Text className="text-xl font-bold leading-8 text-neutral-900" accessibilityRole="header">
        고객에게 받은 메시지를{"\n"}붙여넣어 주세요
      </Text>
      {/* 폰에는 클립보드 모듈이 아직 없어 칸을 길게 눌러 붙인다. */}
      {Platform.OS === "web" ? <Button label="클립보드에서 붙여넣기" kind="soft" small onPress={() => void paste()} /> : null}
      <TextInput
        className="min-h-[280px] grow rounded-2xl border-2 border-neutral-800 p-4 text-base leading-7 text-neutral-900"
        accessibilityLabel="고객 메시지"
        placeholder="예) 안녕하세요 사장님~ 내일 오후 2시쯤 에어컨 청소 가능할까요?"
        placeholderTextColor="#737373"
        multiline
        maxLength={MAX}
        textAlignVertical="top"
        value={text}
        onChangeText={(value) => {
          setText(value);
          setError("");
        }}
      />
      <Text className="text-right text-[13px] text-neutral-600">{text.length} / 1,000자</Text>
      {error ? <Text className="text-sm font-semibold text-neutral-900">{error}</Text> : null}
    </Screen>
  );
}
