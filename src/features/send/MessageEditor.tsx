import { useState } from "react";
import { TextInput, View } from "react-native";
import { fontOf, Text } from "../../components/text";
import { Button } from "../../components/ui";
import { Duo } from "../estimate/parts";

export const linkNote = (what: string) => `${what} 링크는 자동으로 붙어요`;

/** 보낼 메시지 고치기(8-a, 9-h, 16-f, 18-b)와 받아쓴 글 고치기의 내용. 링크는 고칠 수 없다. note는 칸 위, hint는 칸 안 아래에 적는다. */
export function MessageEditor({ value, note, hint, max, onSave, onCancel }: { value: string; note?: string; hint?: string; max?: number; onSave: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(value);
  return (
    <>
      <View className="gap-1.5">
        {note ? <Text className="text-sm text-neutral-600">{note}</Text> : null}
        <View className="gap-2 rounded-xl border border-main bg-white p-3">
          <TextInput
            className="min-h-[6.375rem] p-0 text-base text-neutral-900"
            accessibilityLabel={hint ? "받아쓴 글" : "보낼 메시지"}
            autoFocus
            multiline
            maxLength={max}
            style={fontOf()}
            textAlignVertical="top"
            value={text}
            onChangeText={setText}
          />
          {hint ? <Text className="text-xs text-neutral-600">{hint}</Text> : null}
          {max ? (
            <Text className="text-right text-xs text-neutral-600">
              {text.length} / {max}자
            </Text>
          ) : null}
        </View>
      </View>
      <Duo>
        <Button label="취소" kind="plain" onPress={onCancel} />
        <Button kind="dark" label="저장" disabled={!text.trim()} onPress={() => onSave(text.trim())} />
      </Duo>
    </>
  );
}
