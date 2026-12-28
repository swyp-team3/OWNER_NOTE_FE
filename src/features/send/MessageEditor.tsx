import { useState } from "react";
import { TextInput, View } from "react-native";
import { Text } from "../../components/text";
import { Button, Pair } from "../../components/ui";

export const linkNote = (what: string) => `${what} 링크는 메시지 끝에 자동으로 붙어요.`;

/** 보낼 메시지 고치기(8-a, 9-h, 16-f, 18-b)의 내용. 링크는 고칠 수 없다. */
export function MessageEditor({ value, max, onSave, onCancel }: { value: string; max?: number; onSave: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(value);
  return (
    <>
      <View className="gap-2 rounded-xl border-2 border-neutral-800 p-4">
        <TextInput
          className="min-h-[132px] text-base leading-6 text-neutral-900"
          accessibilityLabel="보낼 메시지"
          autoFocus
          multiline
          maxLength={max}
          textAlignVertical="top"
          value={text}
          onChangeText={setText}
        />
        <Text className="text-sm text-neutral-500">[링크] (자동 첨부)</Text>
      </View>
      {max ? (
        <Text className="text-right text-[13px] text-neutral-600">
          {text.length} / {max}자
        </Text>
      ) : null}
      <Pair>
        <Button label="취소" kind="plain" onPress={onCancel} />
        <Button label="저장" disabled={!text.trim()} onPress={() => onSave(text.trim())} />
      </Pair>
    </>
  );
}
