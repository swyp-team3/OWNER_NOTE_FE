import { router } from "expo-router";
import { Button, Field, Screen } from "../../components/ui";
import { useDeals } from "../../store/useDeals";

export default function PasteEstimate() {
  const setDraftText = useDeals((s) => s.setDraftText);
  const text = useDeals((s) => s.draftText);

  return (
    <Screen title="문의 글 붙여넣기">
      <Field
        label="고객이 보낸 글"
        placeholder="카톡이나 문자에서 복사한 글을 붙여넣어 주세요."
        multiline
        style={{ minHeight: 200, textAlignVertical: "top" }}
        value={text}
        onChangeText={setDraftText}
      />
      <Button
        label="견적 쓰기로"
        disabled={text.trim() === ""}
        onPress={() => router.push("/estimate/edit")}
      />
    </Screen>
  );
}
