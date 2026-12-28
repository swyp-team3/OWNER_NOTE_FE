import { View } from "react-native";
import { Text } from "../../components/text";
import { Dialog, useOpen } from "../../components/overlay";
import { Button, goBack, Pair, Screen } from "../../components/ui";
import { formatWon, isReceivable, remaining } from "../../lib/deal/deal";
import { INITIAL, useApp } from "../../store/useApp";

// 23-c 회원탈퇴 안내, 23-d 한 번 더 확인
export default function Leave() {
  const owed = useApp((s) => s.deals).filter(isReceivable);
  const { patch, say } = useApp.getState();
  const ask = useOpen();

  return (
    <Screen title="회원탈퇴" left="back" page="white" onLeft={() => goBack("/settings")} footer={<Button label="탈퇴하기" onPress={ask.show} />}>
      <Text className="text-lg font-semibold text-neutral-900">탈퇴하면 모든 기록이 사라져요</Text>
      <View className="gap-3 rounded-lg bg-neutral-100 p-4">
        <Text className="text-base font-semibold text-neutral-900">함께 삭제되는 것</Text>
        <Text className="text-sm text-neutral-700">
          내 정보 · 입금 계좌{"\n"}견적서 · 작업 · 청구서 · 입금 기록 전체{"\n"}고객에게 보낸 견적서 · 청구서 링크
        </Text>
      </View>
      {owed.length ? (
        <View className="gap-3 rounded-lg bg-neutral-100 p-4">
          <Text className="text-base font-semibold text-neutral-900">아직 받지 못한 돈이 있어요</Text>
          <Text className="text-sm text-neutral-700">
            {formatWon(owed.reduce((n, d) => n + remaining(d), 0))} · {owed.length}건
          </Text>
        </View>
      ) : null}
      <Text className="text-sm text-neutral-700">다시 가입해도 삭제된 기록은 되돌릴 수 없어요.</Text>
      <Dialog open={ask.open} onClose={ask.hide} title="정말 탈퇴할까요?" text={"모든 기록이 바로 삭제되고\n되돌릴 수 없어요."}>
        <Pair>
          <Button label="취소" kind="plain" onPress={ask.hide} />
          <Button
            label="탈퇴하기"
            onPress={() => {
              ask.hide();
              // 로그인이 풀리면 Screen이 로그인 화면(1-b)으로 보낸다.
              patch({ ...INITIAL, started: true });
              say("탈퇴했어요");
            }}
          />
        </Pair>
      </Dialog>
    </Screen>
  );
}
