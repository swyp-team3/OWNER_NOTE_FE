import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button, CheckBox, goBack, Screen } from "../../components/ui";
import { useApp } from "../../store/useApp";

const ITEMS = [
  { key: "alert", title: "입금 예정일 · 미수금 알림", text: "받을 돈을 자동으로 챙겨 알려 드려요" },
  { key: "export", title: "거래 내역 내보내기", text: "엑셀 파일로 한 번에 내려받아요" },
  { key: "receipt", title: "증빙 발급 연동", text: "현금영수증·세금계산서를 앱에서 바로 발급해요" },
];

// 23-f 유료 기능 미리 신청
export default function Soon() {
  const interests = useApp((s) => s.interests);
  const { patch, say } = useApp.getState();
  const [picked, setPicked] = useState(interests);
  return (
    <Screen
      title="곧 나올 기능"
      left="back"
      tab="settings"
      footer={
        <>
          <Text className="text-center text-[13px] text-neutral-600">지금은 모든 기능을 무료로 쓸 수 있어요</Text>
          <Button
            label="출시되면 알려 주세요"
            disabled={picked.length === 0}
            onPress={() => {
              patch({ interests: picked });
              say("관심 있는 기능을 저장했어요");
              goBack("/settings");
            }}
          />
        </>
      }
    >
      <Text className="text-xl font-bold leading-8 text-neutral-900" accessibilityRole="header">
        사장님 일을 더 줄여 줄{"\n"}기능을 준비하고 있어요
      </Text>
      <Text className="text-[15px] leading-6 text-neutral-600">관심 있는 기능을 골라 주시면{"\n"}출시할 때 가장 먼저 알려 드릴게요.</Text>
      {ITEMS.map(({ key, title, text }) => {
        const on = picked.includes(key);
        return (
          <Pressable
            key={key}
            className={`min-h-[72px] flex-row items-center gap-3 rounded-2xl px-4 py-3 ${on ? "border-2 border-neutral-900" : "border border-neutral-300"}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => setPicked(on ? picked.filter((k) => k !== key) : [...picked, key])}
          >
            <View className="flex-1 gap-0.5">
              <Text className="text-[15px] font-bold text-neutral-900">{title}</Text>
              <Text className="text-[13px] text-neutral-600">{text}</Text>
            </View>
            <CheckBox on={on} />
          </Pressable>
        );
      })}
    </Screen>
  );
}
