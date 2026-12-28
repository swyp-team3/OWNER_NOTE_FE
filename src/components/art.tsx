import { Image } from "react-native";

// 디자인팀 그림(피그마 DesignSystem의 Illust_Icon, action illust). 바꿀 때는 assets/art의 파일만 갈아 끼운다.
const ARTS = {
  quote: require("../../assets/art/quote.png"), // 견적 대기
  work: require("../../assets/art/work.png"), // 작업 중
  done: require("../../assets/art/done.png"), // 작업 완료
  dueDay: require("../../assets/art/dueDay.png"), // 입금 예정일 달력
  accepted: require("../../assets/art/accepted.png"), // 수락 달력
  viewed: require("../../assets/art/viewed.png"), // 견적서 열람
  empty: require("../../assets/art/empty.png"), // 빈 종이
  bill: require("../../assets/art/bill.png"), // 네모 칸: 청구서 보내기
  coins: require("../../assets/art/coins.png"), // 네모 칸: 입금 확인하기
  won: require("../../assets/art/won.png"), // 네모 칸: 금액
  paste: require("../../assets/art/paste.png"), // 네모 칸: 붙여넣기
  chat: require("../../assets/art/chat.png"), // 네모 칸: 지난 거래
  pencil: require("../../assets/art/pencil.png"), // 네모 칸: 직접 입력
  mic: require("../../assets/art/mic.png"), // 동그란 마이크
  failed: require("../../assets/art/failed.png"), // 동그란 정리 실패
};
export type ArtName = keyof typeof ARTS;

export const Art = ({ name, size = 28 }: { name: ArtName; size?: number }) => (
  <Image source={ARTS[name]} style={{ width: size, height: size }} accessible={false} />
);
