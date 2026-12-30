import { Clipboard, Linking, Platform, Share } from "react-native";
import { monthDay } from "../../lib/deal/date";
import { formatWon, remaining, type Deal } from "../../lib/deal/deal";

/** 고객용 웹 링크는 서버에서 만든다. 그 전에는 시험할 때만 EXPO_PUBLIC_TEST_LINK의 웹 주소를 넣는다. */
export const quoteLink = (deal: Deal) =>
  process.env.EXPO_PUBLIC_TEST_LINK ? `${process.env.EXPO_PUBLIC_TEST_LINK}/customer/${deal.id}` : "[견적서 링크]";

export type SendKind = "quote" | "revised";

/** 앱이 미리 써 두는 메시지. 링크는 보낼 때 끝에 붙는다. */
export function sendMessage(kind: SendKind): string {
  return {
    quote: "안녕하세요. 요청하신 견적서 보내 드립니다.\n아래 링크에서 확인 후 수락을 눌러 주세요.",
    revised: "요청하신 내용을 반영해 견적서를 수정했어요.\n아래 링크에서 확인 후 수락을 눌러 주세요.",
  }[kind];
}

export const billMessage = (deal: Deal) =>
  `안녕하세요.\n${deal.title} 청구서 보내 드립니다.\n\n${formatWon(remaining(deal))}을 ${deal.dueDate ? `${monthDay(deal.dueDate)}까지 ` : ""}입금해 주세요.`;

// ponytail: React Native에 남아 있는 옛 클립보드. 빠지는 판으로 올릴 때 expo-clipboard로 바꾼다.
export const readClipboard = () => (Platform.OS === "web" ? navigator.clipboard.readText() : Clipboard.getString());

export async function copyText(text: string): Promise<"copied" | "failed"> {
  try {
    if (Platform.OS === "web") await navigator.clipboard.writeText(text);
    else Clipboard.setString(text);
    return "copied";
  } catch {
    return "failed";
  }
}

/** 공유 창이나 문자 앱을 연다. 웹에서 공유 창을 쓸 수 없으면 글을 복사한다. */
export async function openSend(via: "kakao" | "sms", phone: string, message: string): Promise<"opened" | "copied" | "failed"> {
  try {
    if (via === "sms") {
      const mark = Platform.OS === "ios" ? "&" : "?";
      await Linking.openURL(`sms:${phone.replace(/\D/g, "")}${mark}body=${encodeURIComponent(message)}`);
      return "opened";
    }
    if (Platform.OS === "web" && !navigator.share) return (await copyText(message)) === "copied" ? "copied" : "failed";
    await Share.share({ message });
    return "opened";
  } catch (e) {
    return (e as { name?: string } | null)?.name === "AbortError" ? "opened" : "failed";
  }
}

export const call = (phone: string) => Linking.openURL(`tel:${phone.replace(/\D/g, "")}`).catch(() => {});
export const text = (phone: string) => Linking.openURL(`sms:${phone.replace(/\D/g, "")}`).catch(() => {});
