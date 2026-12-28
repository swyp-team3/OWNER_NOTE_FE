import { router } from "expo-router";
import { Text } from "../components/text";
import { Button, Card } from "../components/ui";
import { copyText } from "../features/send/share";
import { INITIAL, useApp } from "../store/useApp";
import { sampleDeals } from "./sampleDeals";

export function fillSamples() {
  useApp.getState().patch({
    started: true,
    deals: sampleDeals(),
    business: { name: "김사장 에어컨", ceo: "김사장", address: "서울시 ○○구 ○○로 00", bizType: "서비스", bizItem: "에어컨 청소", phone: "010-0000-0000", bank: "국민", account: "000-000-000000", holder: "김사장", number: "" },
    signedIn: "카카오",
  });
}

export default function DevTools() {
  const { patch, say } = useApp.getState();
  return (
    <Card className="border-dashed border-neutral-500">
      <Text className="text-base font-bold text-neutral-900">시험용 (출시 앱에는 없음)</Text>
      <Text className="text-xs leading-5 text-neutral-500">넣은 내용은 이 기기에만 있고 다른 사람에게 보이지 않아요. 실제 고객 정보는 넣지 마세요.</Text>
      <Button
        small
        kind="plain"
        label="예시 거래로 채우기"
        onPress={() => {
          fillSamples();
          say("예시 거래를 넣었어요");
          router.dismissTo("/");
        }}
      />
      <Button
        small
        kind="plain"
        label="붙여넣기 시험 글 복사"
        onPress={() => {
          void copyText("안녕하세요 김민수예요. 내일 오후 2시에 에어컨 두 대 청소 부탁드려요. 16만원 맞죠? 010-0000-1111 강남구 ○○로 12");
          say("시험 글을 복사했어요");
        }}
      />
      <Button
        small
        kind="plain"
        label="모두 지우고 첫 화면부터"
        onPress={() => {
          patch(INITIAL);
        }}
      />
    </Card>
  );
}
