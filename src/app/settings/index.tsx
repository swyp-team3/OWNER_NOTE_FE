import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { Dialog, useOpen } from "../../components/overlay";
import { Badge, Button, Card, Check, Line, Pair, Screen } from "../../components/ui";
import { useCustomers } from "../../features/deal/useCustomers";
import { VAT_LABEL } from "../../features/estimate/form";
import { formatWon, isReceivable, remaining } from "../../lib/deal/deal";
import { INITIAL, useApp } from "../../store/useApp";

// 예시 거래는 개발할 때와 팀 시험용 웹(EXPO_PUBLIC_DEMO=1)에만 있다. 출시 빌드에서는 번들에서 빠진다.
const DevTools =
  __DEV__ || process.env.EXPO_PUBLIC_DEMO === "1" ? (require("../../dev/DevTools") as typeof import("../../dev/DevTools")).default : null;

// 23 설정, 23-g 회원 탈퇴
export default function Settings() {
  const { business, signedIn, vatDefault, prices, alerts, deals, patch, say } = useApp();
  const customers = useCustomers();
  const leave = useOpen();
  const [agreed, setAgreed] = useState(false);
  const owed = deals.filter(isReceivable);
  const soon = () => say("아직 준비하고 있어요");

  return (
    <Screen title="설정" tab="settings" gray>
      <Pressable
        className="min-h-[84px] flex-row items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4 active:bg-neutral-100"
        accessibilityRole="button"
        onPress={() => router.push(signedIn ? "/business" : "/login")}
      >
        <View className="h-12 w-12 rounded-full bg-neutral-200" />
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-bold text-neutral-900">{business?.name ?? (signedIn ? "상호를 넣어 주세요" : "로그인해 주세요")}</Text>
          <Text className="text-[13px] text-neutral-600">{[business?.phone, signedIn && `${signedIn} 로그인`].filter(Boolean).join(" · ") || "견적을 보내려면 로그인이 필요해요"}</Text>
        </View>
        <Text className="text-xl text-neutral-500">›</Text>
      </Pressable>

      <Group title="견적서">
        <Item title="내 정보 · 입금 계좌" text="견적서에 자동으로 들어가는 정보" onPress={() => router.push("/business")} />
        <Line />
        <Item title="부가세 기본값" value={VAT_LABEL[vatDefault]} onPress={() => router.push("/business")} />
      </Group>
      <Group title="자주 쓰는 정보">
        <Item title="단가 관리" value={`${prices.length}개`} onPress={() => router.push("/settings/prices")} />
        <Line />
        <Item title="고객 관리" value={`${customers.length}명`} onPress={() => router.push("/settings/customers")} />
      </Group>
      <Group title="알림">
        <Item title="알림 보기" onPress={() => router.push("/settings/alerts")} />
        <Line />
        <Toggle title="고객 열람 · 수락 알림" on={alerts.viewed} onChange={(viewed) => patch({ alerts: { ...alerts, viewed } })} />
        <Line />
        <Toggle title="입금 예정일 알림" text="예정일 당일 · 지난 뒤 알려 드려요" on={alerts.due} onChange={(on) => patch({ alerts: { ...alerts, due: on } })} />
      </Group>
      <Card>
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-bold text-neutral-900">곧 나올 유료 기능</Text>
          <Badge text="출시 예정" />
        </View>
        <Text className="text-[13px] text-neutral-600">거래 내역 내보내기, 증빙 발급 연동 등</Text>
        <Button small kind="plain" label="미리 신청하기" onPress={() => router.push("/settings/soon")} />
      </Card>
      <Card>
        <Item title="고객센터 · 문의" onPress={soon} />
        <Line />
        <Item title="이용약관 · 개인정보 처리방침" onPress={soon} />
        {signedIn ? (
          <>
            <Line />
            <Item
              title="로그아웃"
              onPress={() => {
                patch({ signedIn: null });
                say("로그아웃했어요");
              }}
            />
            <Line />
            <Item
              title="회원 탈퇴"
              faint
              onPress={() => {
                setAgreed(false);
                leave.show();
              }}
            />
          </>
        ) : null}
      </Card>
      {DevTools ? <DevTools /> : null}

      <Dialog open={leave.open} onClose={leave.hide} title="정말 탈퇴할까요?">
        <View className="gap-1 rounded-xl bg-neutral-100 p-3">
          {[
            "견적·거래·고객·단가 기록이 모두 삭제돼요",
            ...(owed.length ? [`받을 돈 ${formatWon(owed.reduce((n, d) => n + remaining(d), 0))}(${owed.length}건) 기록도 사라져요`] : []),
            "고객에게 보낸 견적 링크는 더 이상 열리지 않아요",
          ].map((text) => (
            <Text key={text} className="text-sm leading-6 text-neutral-800">
              · {text}
            </Text>
          ))}
        </View>
        <Check on={agreed} label="안내 내용을 확인했어요" onPress={() => setAgreed(!agreed)} />
        <Pair>
          <Button label="취소" kind="plain" onPress={leave.hide} />
          <Button
            label="탈퇴하기"
            disabled={!agreed}
            onPress={() => {
              leave.hide();
              patch(INITIAL);
              router.dismissTo("/");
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

function Item({ title, text, value, faint = false, onPress }: { title: string; text?: string; value?: string; faint?: boolean; onPress: () => void }) {
  return (
    <Pressable className="min-h-[44px] flex-row items-center gap-3 active:opacity-50" accessibilityRole="button" onPress={onPress}>
      <View className="flex-1 gap-0.5">
        <Text className={`text-[15px] ${faint ? "text-neutral-500" : "text-neutral-900"}`}>{title}</Text>
        {text ? <Text className="text-[13px] text-neutral-600">{text}</Text> : null}
      </View>
      {value ? <Text className="text-sm text-neutral-600">{value}</Text> : null}
      <Text className="text-lg text-neutral-500">›</Text>
    </Pressable>
  );
}

function Toggle({ title, text, on, onChange }: { title: string; text?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <View className="min-h-[44px] flex-row items-center gap-3">
      <View className="flex-1 gap-0.5">
        <Text className="text-[15px] text-neutral-900">{title}</Text>
        {text ? <Text className="text-[13px] text-neutral-600">{text}</Text> : null}
      </View>
      <Switch accessibilityLabel={title} value={on} onValueChange={onChange} trackColor={{ true: "#171717", false: "#a3a3a3" }} thumbColor="#fff" {...({ activeThumbColor: "#fff" } as object)} />
    </View>
  );
}
