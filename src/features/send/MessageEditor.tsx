import { useState } from "react";
import { TextInput, View } from "react-native";
import { fontOf, Text } from "../../components/text";
import { Button, Pair } from "../../components/ui";

export const linkNote = (what: string) => `${what} 링크는 자동으로 붙어요`;

/** 보낼 메시지 고치기(8-a, 9-h, 16-f, 18-b)의 내용. 링크는 고칠 수 없다. */
export function MessageEditor({ value, note, max, onSave, onCancel }: { value: string; note?: string; max?: number; onSave: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(value);
  return (
    <>
      <View className="gap-1 rounded-xl border border-main bg-white p-4">
        <TextInput
          className="min-h-[132px] text-base leading-6 text-neutral-900"
          accessibilityLabel="보낼 메시지"
          autoFocus
          multiline
          maxLength={max}
          style={fontOf()}
          textAlignVertical="top"
          value={text}
          onChangeText={setText}
        />
        {note ? <Text className="text-xs text-neutral-600">{note}</Text> : null}
      </View>
      {max ? (
        <Text className="text-right text-xs text-neutral-600">
          {text.length} / {max}자
        </Text>
      ) : null}
      <Pair wide>
        <Button label="취소" kind="plain" onPress={onCancel} />
        <Button label="저장" disabled={!text.trim()} onPress={() => onSave(text.trim())} />
      </Pair>
    </>
  );
}
