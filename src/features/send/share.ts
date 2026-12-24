import { Linking, Platform, Share } from "react-native";
import type { BusinessInfo } from "../estimate/form";
import { accountText } from "../estimate/form";
import type { Deal } from "../../lib/deal/deal";

/** 고객용 웹 링크는 서버에서 만든다. 그 전에는 시험할 때만 EXPO_PUBLIC_TEST_LINK의 웹 주소를 넣는다. */
export const quoteLink = (deal: Deal) =>
  process.env.EXPO_PUBLIC_TEST_LINK ? `${process.env.EXPO_PUBLIC_TEST_LINK}/customer/${deal.id}` : "[견적서 링크]";

export type SendKind = "quote" | "revised" | "bill";

export function sendMessage(kind: SendKind, deal: Deal, business: BusinessInfo): string {
  const hello = `${deal.customerName} 님, 안녕하세요. ${business.name}입니다.`;
  const body = {
    quote: `요청하신 ${deal.title} 견적서 보내 드려요.\n아래 링크에서 확인 후 [수락]을 눌러 주세요.`,
    revised: "요청하신 내용을 반영해 견적서를 수정했어요.\n아래 링크에서 확인 부탁드려요.",
    bill: `${deal.title} 청구서 보내 드려요.\n아래 링크에서 금액과 계좌를 확인해 주세요.\n입금 계좌: ${accountText(business)}`,
  }[kind];
  return `${hello}\n${body}\n${quoteLink(deal)}`;
}

/** 글을 복사한다. 폰에는 복사 모듈이 아직 없어 공유 창(복사 버튼 포함)을 연다. */
export async function copyText(text: string): Promise<"copied" | "shared" | "failed"> {
  try {
    if (Platform.OS === "web") {
      await navigator.clipboard.writeText(text);
      return "copied";
    }
    await Share.share({ message: text });
    return "shared";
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
