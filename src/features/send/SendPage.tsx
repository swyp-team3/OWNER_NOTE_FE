import { useState, type ReactNode } from "react";
import { Platform, Pressable, TextInput, View } from "react-native";
import { COLOR, Icon } from "../../components/icon";
import { fontOf, Text } from "../../components/text";
import { Badge, Screen } from "../../components/ui";
import { remaining, type Deal, type SendVia } from "../../lib/deal/deal";
import { useApp, useBusinessOf } from "../../store/useApp";
import { DealHead, Tile, Twin, useDue } from "../deal/parts";
import { QuotePaper } from "../deal/QuotePaper";
import { KakaoButton } from "./KakaoButton";
import { savePaper } from "./savePaper";
import { copyText, openSend, quoteLink } from "./share";

type Props = {
  title: string;
  deal: Deal;
  /** PDF로 저장할 종이 */
  paper: "quote" | "bill";
  message: string;
  onMessage: (text: string) => void;
  onSent: (copied: boolean) => void;
  /** 보내기 직전에 확인한다. 글을 돌려주면 보내지 않고 그 글을 알린다. */
  blocked?: () => string | undefined;
  /** 상태 표시. 없으면 입금 예정일까지 남은 날 */
  badge?: string;
  /** PDF 저장 없이 문자와 카카오만 */
  short?: boolean;
  /** 메시지 위에 두는 것(입금 안내의 말투) */
  children?: ReactNode;
};

/** 메시지를 그 자리에서 고치고 보낼 방법을 고르는 화면(16-d 청구서 보내기, 18 입금 안내 보내기) */
export function SendPage({ title, deal, paper, message, onMessage, onSent, blocked, badge, short = false, children }: Props) {
  const business = useBusinessOf(deal);
  const say = useApp((s) => s.say);
  const due = useDue()(deal);
  const [saving, setSaving] = useState(false);
  const link = quoteLink(deal);
  const empty = !message.trim();

  const send = async (via: SendVia) => {
    const reason = blocked?.();
    if (reason) return say(reason);
    const result = await openSend(via, deal.phone, `${message.trim()}\n\n${link}`);
    if (result === "failed") return say("보내지 못했어요. 연결을 확인해 주세요", () => void send(via), "다시 시도");
    onSent(result === "copied");
  };
  const savePdf = async () => {
    if (saving) return;
    setSaving(true);
    const saved = await savePaper(deal, business, paper);
    setSaving(false);
    if (!saved) return say("PDF를 만들지 못했어요", () => void savePdf(), "다시 시도");
    say(`${paper === "bill" ? "청구서를" : "견적서를"} PDF로 저장했어요`);
  };

  return (
    <Screen
      title={title}
      left="back"
      footer={
        paper === "bill" && !short ? (
          <View className="gap-2.5">
            <KakaoButton label="카카오로 보내기" disabled={empty} onPress={() => void send("kakao")} />
            <Twin>
              <Tile tone="white" label="문자로 보내기" disabled={empty} onPress={() => void send("sms")} />
              <Tile tone="white" label={saving ? "만드는 중" : "PDF로 저장"} onPress={() => void savePdf()} />
            </Twin>
          </View>
        ) : (
          <Twin>
            <Tile tone="white" label="문자로 보내기" disabled={empty} onPress={() => void send("sms")} />
            <KakaoButton label="카카오로 보내기" disabled={empty} onPress={() => void send("kakao")} />
          </Twin>
        )
      }
    >
      <View className="gap-4 rounded-xl bg-white p-4">
        <Badge text={badge ?? due.badge} tone={badge ? "main" : due.tone} />
        <DealHead deal={deal} label="청구금액" amount={remaining(deal)} />
      </View>
      <View className="gap-6 rounded-xl bg-white p-4">
        {children}
        <View className="gap-4">
          <View className="gap-1.5">
            <Copy label="안내 메시지" text={message} />
            <TextInput
              className="min-h-[7.625rem] rounded-xl border border-neutral-200 bg-white p-3 text-base text-neutral-700"
              accessibilityLabel="안내 메시지"
              multiline
              scrollEnabled={false}
              // 웹의 여러 줄 칸은 글 길이에 맞춰 커지지 않는다.
              {...(Platform.OS === "web" && { rows: message.split("\n").length + 1 })}
              style={fontOf()}
              textAlignVertical="top"
              value={message}
              onChangeText={onMessage}
            />
          </View>
          <View className="gap-1.5">
            <Copy label="링크" text={link} />
            <View className="rounded-xl border border-neutral-200 bg-neutral-100 p-3">
              <Text className="text-base text-neutral-400" numberOfLines={1}>
                {link}
              </Text>
            </View>
          </View>
        </View>
      </View>
      {Platform.OS === "web" ? (
        <View nativeID="print-source" style={{ display: "none" }}>
          <QuotePaper deal={deal} business={business} kind={paper} />
        </View>
      ) : null}
    </Screen>
  );
}

function Copy({ label, text }: { label: string; text: string }) {
  const say = useApp((s) => s.say);
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-sm text-neutral-700">{label}</Text>
      <Pressable
        className="flex-row items-center gap-1 active:opacity-50"
        hitSlop={{ top: 13, bottom: 13, left: 12, right: 12 }}
        accessibilityRole="button"
        accessibilityLabel={`${label} 복사`}
        onPress={() => void copyText(text).then((result) => say(result === "copied" ? `${label}를 복사했어요` : "복사하지 못했어요. 글을 길게 눌러 복사해 주세요"))}
      >
        <Icon name="copy" size={16} color={COLOR.gray} />
        <Text className="text-xs text-neutral-500">복사</Text>
      </Pressable>
    </View>
  );
}
