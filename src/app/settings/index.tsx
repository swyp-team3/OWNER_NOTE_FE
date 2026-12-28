import { router } from "expo-router";
import { type ReactNode } from "react";
import { Linking, Pressable, View } from "react-native";
import { Text } from "../../components/text";
import { Dialog, useOpen } from "../../components/overlay";
import { Button, Card, Line, Pair, Screen } from "../../components/ui";
import { VAT_LABEL } from "../../features/estimate/form";
import { useApp, vatFor } from "../../store/useApp";

// 예시 거래는 개발할 때와 팀 시험용 웹(EXPO_PUBLIC_DEMO=1)에만 있다. 출시 빌드에서는 번들에서 빠진다.
const DevTools =
  __DEV__ || process.env.EXPO_PUBLIC_DEMO === "1" ? (require("../../dev/DevTools") as typeof import("../../dev/DevTools")).default : null;

// 카카오톡 채널 주소. 정해질 때까지는 고객센터 메뉴를 숨긴다.
const HELP_URL = process.env.EXPO_PUBLIC_HELP_URL;

// 23 설정
export default function Settings() {
  const { business, signedIn, patch, say } = useApp();
  const vat = useApp(vatFor);
  const logout = useOpen();
  const soon = () => say("아직 준비하고 있어요");

  return (
    <Screen title="설정" tab="settings" gray>
      <Pressable
        className="min-h-[84px] flex-row items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4 active:bg-neutral-100"
        accessibilityRole="button"
        onPress={() => router.push("/business")}
      >
        <View className="h-12 w-12 rounded-full bg-neutral-200" />
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-bold text-neutral-900">{business?.name || "상호를 넣어 주세요"}</Text>
          <Text className="text-[13px] text-neutral-600">{[business?.phone, `${signedIn} 로그인`].filter(Boolean).join(" · ")}</Text>
        </View>
        <Text className="text-xl text-neutral-500">›</Text>
      </Pressable>

      <Group title="견적서">
        <Item title="내 정보 · 입금 계좌" text="견적서에 자동으로 들어가는 정보" onPress={() => router.push("/business")} />
        <Line />
        <Item title="부가세 기본값" value={VAT_LABEL[vat]} onPress={() => router.push("/business")} />
      </Group>
      <Card>
        {HELP_URL ? (
          <>
            <Item title="고객센터 · 문의" onPress={() => void Linking.openURL(HELP_URL).catch(() => say("카카오톡 채널을 열지 못했어요"))} />
            <Line />
          </>
        ) : null}
        <Item title="이용약관 · 개인정보 처리방침" onPress={soon} />
        <Line />
        <Item title="로그아웃" onPress={logout.show} />
        <Line />
        <Item title="회원탈퇴" onPress={() => router.push("/settings/leave")} />
      </Card>
      {DevTools ? <DevTools /> : null}

      <Dialog open={logout.open} onClose={logout.hide} title="로그아웃할까요?" text="다시 로그인하면 내 거래를 이어서 볼 수 있어요.">
        <Pair>
          <Button label="취소" kind="plain" onPress={logout.hide} />
          <Button
            label="로그아웃"
            onPress={() => {
              logout.hide();
              patch({ signedIn: null });
            }}
          />
        </Pair>
      </Dialog>
    </Screen>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <Text className="text-[13px] text-neutral-600">{title}</Text>
      {children}
    </Card>
  );
}

function Item({ title, text, value, onPress }: { title: string; text?: string; value?: string; onPress: () => void }) {
  return (
    <Pressable className="min-h-[44px] flex-row items-center gap-3 active:opacity-50" accessibilityRole="button" onPress={onPress}>
      <View className="flex-1 gap-0.5">
        <Text className="text-[15px] text-neutral-900">{title}</Text>
        {text ? <Text className="text-[13px] text-neutral-600">{text}</Text> : null}
      </View>
      {value ? <Text className="text-sm text-neutral-600">{value}</Text> : null}
      <Text className="text-lg text-neutral-500">›</Text>
    </Pressable>
  );
}
