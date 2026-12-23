import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { addDays, shortDate, workLabel } from "../../lib/deal/date";
import { formatNumber, formatWon, koreanAmount, remaining, type Deal } from "../../lib/deal/deal";
import { calculateQuote } from "../../lib/quote/calculateQuote";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { accountText, type BusinessInfo } from "../estimate/form";

const day = (iso: string) => todayInSeoul(new Date(iso));
const dots = (date: string) => date.split("-").map(Number).join(". ") + ".";

function Cell({ children, w, head = false, right = false, bold = false, last = false }: {
  children: ReactNode;
  w?: number;
  head?: boolean;
  right?: boolean;
  bold?: boolean;
  last?: boolean;
}) {
  return (
    <View
      className={`justify-center px-1.5 py-2 ${head ? "bg-neutral-200" : ""} ${last ? "" : "border-r border-neutral-300"}`}
      style={w ? { width: w } : { flex: 1 }}
    >
      <Text className={`text-xs text-neutral-900 ${right ? "text-right" : ""} ${bold || head ? "font-bold" : ""}`}>{children}</Text>
    </View>
  );
}

const Table = ({ children }: { children: ReactNode }) => <View className="border border-neutral-700">{children}</View>;
const Tr = ({ children, top = true }: { children: ReactNode; top?: boolean }) => (
  <View className={`flex-row ${top ? "border-t border-neutral-300" : ""}`}>{children}</View>
);

/** 고객이 보는 견적서·청구서 종이 */
export function QuotePaper({ deal, business, kind = "quote" }: { deal: Deal; business: BusinessInfo | null; kind?: "quote" | "bill" }) {
  const bill = kind === "bill";
  const { supply, vat, total } = calculateQuote(deal.lines, deal.vatMode);
  const due = bill ? remaining(deal) : total;
  const issued = day(bill ? (deal.billedAt ?? new Date().toISOString()) : deal.createdAt);
  // 줄마다 부가세를 나눠 보여 주되, 마지막 줄에서 합계와 맞춘다.
  let vatLeft = vat;
  const rows = deal.lines.map((line, i) => {
    const amount = line.quantity * line.unitPrice;
    const share =
      i === deal.lines.length - 1 ? vatLeft : deal.vatMode === "separate" ? Math.floor(amount / 10) : deal.vatMode === "included" ? Math.floor(amount / 11) : 0;
    vatLeft -= share;
    return { ...line, supply: deal.vatMode === "included" ? amount - share : amount, vat: share };
  });

  return (
    <View className="gap-3 border border-neutral-800 bg-white p-3">
      <Text className="py-1 text-center text-2xl font-bold tracking-[12px] text-neutral-900">{bill ? "청구서" : "견적서"}</Text>
      <View className="flex-row items-end justify-between gap-2">
        <View className="shrink">
          <Text className="text-base font-bold text-neutral-900">{deal.customerName || "고객"} 귀하</Text>
          <Text className="text-xs text-neutral-600">아래와 같이 {bill ? "청구" : "견적"}합니다.</Text>
        </View>
        <View className="items-end">
          <Text className="text-xs text-neutral-600">{bill ? `청구번호 ${deal.no.replace("Q", "B")}` : `견적번호 ${deal.no}`}</Text>
          <Text className="text-xs text-neutral-600">
            {bill ? "청구일자" : "견적일자"} {dots(issued)}
          </Text>
          <Text className="text-xs text-neutral-600">
            {bill ? (deal.dueDate ? `입금기한 ${dots(deal.dueDate)}` : "입금기한 협의") : `유효기간 ${dots(addDays(issued, 14))}까지`}
          </Text>
        </View>
      </View>

      <Table>
        <Tr top={false}>
          <Cell head last>
            공급자
          </Cell>
        </Tr>
        {[
          ["상호", business?.name || "보낼 때 채워져요"],
          ...(business?.number ? [["등록번호", business.number]] : []),
          ["연락처", business?.phone || "보낼 때 채워져요"],
        ].map(([label, value]) => (
          <Tr key={label}>
            <Cell w={76} head>
              {label}
            </Cell>
            <Cell last>{value}</Cell>
          </Tr>
        ))}
      </Table>

      <Table>
        <Tr top={false}>
          <Cell w={92} head>
            {bill ? "청구금액\n(남은 금액)" : "합계금액"}
          </Cell>
          <View className="flex-1 items-end justify-center px-2 py-2">
            <Text className="text-right text-sm font-bold text-neutral-900">일금 {koreanAmount(Math.max(due, 0))} 원정</Text>
            <Text className="text-sm font-bold text-neutral-900">(₩{formatNumber(due)})</Text>
          </View>
        </Tr>
      </Table>

      <Table>
        <Tr top={false}>
          <Cell head>품명</Cell>
          <Cell w={34} head>
            수량
          </Cell>
          <Cell w={70} head right>
            단가
          </Cell>
          <Cell w={74} head right>
            공급가액
          </Cell>
          <Cell w={62} head right last>
            세액
          </Cell>
        </Tr>
        {rows.map((row, i) => (
          <Tr key={i}>
            <Cell>{row.name}</Cell>
            <Cell w={34}>{row.quantity}</Cell>
            <Cell w={70} right>
              {formatNumber(row.unitPrice)}
            </Cell>
            <Cell w={74} right>
              {formatNumber(row.supply)}
            </Cell>
            <Cell w={62} right last>
              {formatNumber(row.vat)}
            </Cell>
          </Tr>
        ))}
        {[
          ["공급가액 합계", formatNumber(supply)],
          ["세액 합계", formatNumber(vat)],
          [deal.vatMode === "none" ? "총 합계" : "총 합계 (부가세 포함)", formatWon(total)],
          ...(bill
            ? [
                ...deal.added.map((a) => [`추가 · ${a.name}`, `+ ${formatNumber(a.amount)}`]),
                ...deal.deducted.map((a) => [`차감 · ${a.name}`, `- ${formatNumber(a.amount)}`]),
                ...deal.payments.map((p) => [`받은 돈 · ${shortDate(p.date)}${p.deposit ? " 계약금" : ""}`, `- ${formatNumber(p.amount)}`]),
                ["청구금액", formatWon(due)],
              ]
            : []),
        ].map(([label, value], i) => (
          <Tr key={i}>
            <Cell head>{label}</Cell>
            <Cell w={136} right bold last>
              {value}
            </Cell>
          </Tr>
        ))}
      </Table>

      <Table>
        {[
          ...(bill
            ? [["견적번호", deal.no]]
            : [
                ["작업 일시", workLabel(deal.workDate, deal.workTime) || "협의"],
                ["작업 장소", deal.address || "협의"],
                ["입금 예정일", deal.dueDate ? shortDate(deal.dueDate, true) : "협의"],
              ]),
          ["입금 계좌", business ? accountText(business) : "보낼 때 채워져요"],
          ...((bill ? deal.billNote : deal.note) ? [["비고", bill ? deal.billNote : deal.note]] : []),
        ].map(([label, value], i) => (
          <Tr key={label} top={i > 0}>
            <Cell w={76} head>
              {label}
            </Cell>
            <Cell last>{value}</Cell>
          </Tr>
        ))}
      </Table>
      <Text className="text-center text-xs text-neutral-500">
        {bill ? "이 청구서는 세금계산서를 대신하지 않습니다." : deal.vatMode === "none" ? "부가세를 적용하지 않은 금액입니다." : "위 금액은 부가가치세 포함 금액입니다."}
      </Text>
    </View>
  );
}
