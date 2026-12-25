import { useState, type ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { shortDate, timeLabel, weekday } from "../../lib/deal/date";
import { formatNumber, formatWon, fullName, koreanAmount, paidTotal, remaining, type Deal } from "../../lib/deal/deal";
import { calculateQuote, lineAmount, splitVat, vatShares } from "../../lib/quote/calculateQuote";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { depositSplit, EMPTY_BUSINESS, type BusinessInfo } from "../estimate/form";

const day = (iso: string) => todayInSeoul(new Date(iso));
const dots = (date: string) => date.split("-").map(Number).join(". ") + ".";
/** 가장 긴 글이 한 줄에 들어가는 칸 너비 */
const fit = (values: (string | number)[], min: number) => Math.max(min, ...values.map((v) => String(v).length * 7.4 + 10));

type CellProps = { children: ReactNode; w?: number; look?: "head" | "label"; align?: "center" | "right"; bold?: boolean; last?: boolean };

function Cell({ children, w, look, align, bold = look === "head", last = false }: CellProps) {
  return (
    <View
      className={`justify-center px-1 py-2 ${look === "head" ? "bg-neutral-200" : look === "label" ? "bg-neutral-100" : ""} ${last ? "" : "border-r border-neutral-300"}`}
      style={w ? { width: w } : { flex: 1 }}
    >
      <Text className={`text-xs text-neutral-900 ${align === "center" ? "text-center" : align === "right" ? "text-right" : "px-1"} ${bold ? "font-bold" : ""}`}>{children}</Text>
    </View>
  );
}

const Table = ({ children }: { children: ReactNode }) => <View className="border border-neutral-800">{children}</View>;
const Tr = ({ children, top = true }: { children: ReactNode; top?: boolean }) => (
  <View className={`flex-row ${top ? "border-t border-neutral-300" : ""}`}>{children}</View>
);

type PaperProps = { deal: Deal; business: BusinessInfo | null; kind?: "quote" | "bill"; onOpenQuote?: () => void };

/** 고객이 보는 견적서(7, 10)와 청구서(16-c, 17-a) 종이. 비어 있는 선택 칸은 줄을 숨긴다. */
export function QuotePaper({ deal, business, kind = "quote", onOpenQuote }: PaperProps) {
  const [box, setBox] = useState(0); // 품목표가 들어갈 너비
  const bill = kind === "bill";
  const from = { ...EMPTY_BUSINESS, ...business };
  const quote = calculateQuote(deal.lines, deal.vatMode);
  const due = bill ? Math.max(remaining(deal), 0) : quote.total;
  const issued = day(bill ? (deal.billedAt ?? new Date().toISOString()) : deal.createdAt);
  const shares = vatShares(deal.lines, deal.vatMode);
  const rows = bill
    ? [
        { name: `${deal.title}\n처음 견적`, unit: "", quantity: 1, unitPrice: quote.supply, supply: quote.supply, vat: quote.vat },
        ...deal.added.map((a) => {
          const { supply, vat } = splitVat(a.amount, deal.vatMode);
          return { name: `${a.name}\n추가`, unit: "", quantity: 1, unitPrice: supply, supply, vat };
        }),
      ]
    : deal.lines.map((line, i) => {
        const amount = lineAmount(line);
        return { ...line, supply: deal.vatMode === "included" ? amount - shares[i] : amount, vat: shares[i] };
      });
  const supply = rows.reduce((n, r) => n + r.supply, 0);
  const vat = rows.reduce((n, r) => n + r.vat, 0);
  const vatNote = deal.vatMode === "none" ? "부가세 미적용" : "부가세 포함";

  const w = {
    no: 30,
    unit: Math.max(30, ...rows.map((r) => r.unit.length * 12 + 8)),
    count: fit(rows.map((r) => r.quantity), 32),
    price: fit(rows.map((r) => formatNumber(r.unitPrice)), 48),
    supply: fit([formatNumber(supply)], 56),
    vat: fit([formatNumber(vat)], 46),
  };
  // 금액이 커서 품명 칸이 좁아지면 품목표만 옆으로 밀어 본다.
  const minWidth = w.no + (bill ? 0 : w.unit) + w.count + w.price + w.supply + w.vat + 56;

  const split = depositSplit(deal.deposit, quote.total);
  const after = `작업 완료 후${deal.dueDate ? ` · ${shortDate(deal.dueDate)}` : ""}`;
  const rate = { none: "", "30": " 30%", "50": " 50%", all: "", custom: "" }[deal.deposit.kind];
  const terms = !split
    ? `${formatWon(quote.total)} (${after})`
    : split.after === 0
      ? `전액 선불 ${formatWon(split.before)} (작업 전)`
      : `계약금${rate} ${formatWon(split.before)} (작업 전)\n잔금 ${formatWon(split.after)} (${after})`;
  const work = deal.workDate ? `${dots(deal.workDate)} (${weekday(deal.workDate)})${deal.workTime ? ` ${timeLabel(deal.workTime)}` : ""}` : "일정 협의";
  const account = from.account ? `${from.bank} ${from.account} (예금주 ${from.holder})` : "미입력";
  const note = bill ? deal.billNote : deal.note;
  const total = (label: string, value: string, strong = false) => (
    <Tr key={label}>
      <Cell look="head" align="center" bold={strong}>
        {label}
      </Cell>
      <Cell w={w.supply + w.vat} align="right" bold={strong} last>
        {value}
      </Cell>
    </Tr>
  );

  return (
    <View className="-mx-3 gap-3 border border-neutral-800 bg-white p-2">
      <Text className="py-1 text-center text-2xl font-bold tracking-[12px] text-neutral-900">{bill ? "청구서" : "견적서"}</Text>
      <View className="flex-row items-end justify-between gap-2">
        <View className="shrink">
          <Text className="text-base font-bold text-neutral-900">{fullName(deal) || "고객"} 귀하</Text>
          <Text className="text-xs text-neutral-600">아래와 같이 {bill ? "청구" : "견적"}합니다.</Text>
        </View>
        <View className="items-end">
          <Text className="text-xs text-neutral-600">{bill ? `청구번호 ${deal.no.replace("Q", "B")}` : `견적번호 ${deal.no}`}</Text>
          <Text className="text-xs text-neutral-600">
            {bill ? "청구일자" : "견적일자"} {dots(issued)}
          </Text>
          {bill ? (
            deal.dueDate ? <Text className="text-xs text-neutral-600">입금 예정일 {dots(deal.dueDate)}</Text> : null
          ) : (
            <Text className="text-xs text-neutral-600">유효기간 견적일로부터 14일</Text>
          )}
        </View>
      </View>

      <Table>
        <Tr top={false}>
          <Cell look="head" align="center" last>
            공급자
          </Cell>
        </Tr>
        {from.number ? <Wide label="등록번호" value={from.number} /> : null}
        <Twin items={[["상호", from.name], ["성명", from.ceo]]} />
        <Wide label="사업장 주소" value={from.address} />
        <Twin items={[["업태", from.bizType], ["종목", from.bizItem]]} />
        <Wide label="전화" value={from.phone} />
      </Table>

      <Table>
        {bill ? null : <Wide top={false} label="작업명" value={deal.title} />}
        <Tr top={!bill}>
          <Cell w={104} look="head" align="center">
            {bill ? "청구금액\n(남은 금액)" : "합계금액\n(공급가액+세액)"}
          </Cell>
          <View className="flex-1 items-end justify-center px-2 py-2">
            <Text className="text-right text-sm font-bold text-neutral-900">일금 {koreanAmount(due)} 원정</Text>
            <Text className="text-sm font-bold text-neutral-900">(₩{formatNumber(due)})</Text>
          </View>
        </Tr>
      </Table>

      <ScrollView horizontal contentContainerStyle={{ minWidth: "100%" }} onLayout={(e) => setBox(e.nativeEvent.layout.width)}>
        <View style={{ width: box ? Math.max(box, minWidth) : "100%" }}>
          <Table>
            <Tr top={false}>
              <Cell w={w.no} look="head" align="center">
                No
              </Cell>
              <Cell look="head" align="center">
                품명 / 규격
              </Cell>
              {bill ? null : (
                <Cell w={w.unit} look="head" align="center">
                  단위
                </Cell>
              )}
              <Cell w={w.count} look="head" align="center">
                수량
              </Cell>
              <Cell w={w.price} look="head" align="center">
                단가
              </Cell>
              <Cell w={w.supply} look="head" align="center">
                공급가액
              </Cell>
              <Cell w={w.vat} look="head" align="center" last>
                세액
              </Cell>
            </Tr>
            {rows.map((row, i) => (
              <Tr key={i}>
                <Cell w={w.no} align="center">
                  {i + 1}
                </Cell>
                <Cell>{row.name}</Cell>
                {bill ? null : (
                  <Cell w={w.unit} align="center">
                    {row.unit}
                  </Cell>
                )}
                <Cell w={w.count} align="right">
                  {row.quantity}
                </Cell>
                <Cell w={w.price} align="right">
                  {formatNumber(row.unitPrice)}
                </Cell>
                <Cell w={w.supply} align="right">
                  {formatNumber(row.supply)}
                </Cell>
                <Cell w={w.vat} align="right" last>
                  {formatNumber(row.vat)}
                </Cell>
              </Tr>
            ))}
            <Tr>
              <Cell look="head" align="center">
                합 계
              </Cell>
              <Cell w={w.supply} align="right" bold>
                {formatNumber(supply)}
              </Cell>
              <Cell w={w.vat} align="right" bold last>
                {formatNumber(vat)}
              </Cell>
            </Tr>
            {bill ? (
              <>
                {total(`합계 (${vatNote})`, formatNumber(supply + vat))}
                {deal.deducted.length ? deal.deducted.map((a, i) => <View key={i}>{total(`빼는 금액 · ${a.name}`, `− ${formatNumber(a.amount)}`)}</View>) : total("빼는 금액", "0")}
                {paidTotal(deal)
                  ? deal.payments.map((p, i) => <View key={i}>{total(`기입금 · ${shortDate(p.date)}${p.deposit ? " 계약금" : ""}`, `− ${formatNumber(p.amount)}`)}</View>)
                  : null}
                {total("청구금액", formatWon(due), true)}
              </>
            ) : (
              total(`총 합계 (${vatNote})`, formatWon(quote.total), true)
            )}
          </Table>
        </View>
      </ScrollView>

      <Table>
        {bill ? (
          <Tr top={false}>
            <Cell w={76} look="label">
              견적 번호
            </Cell>
            <View className="flex-1 justify-center">
              <Text
                className="px-2 py-2 text-xs text-neutral-900 underline"
                accessibilityRole={onOpenQuote ? "link" : undefined}
                onPress={onOpenQuote}
              >
                {deal.no} (견적서 보기)
              </Text>
            </View>
          </Tr>
        ) : (
          <>
            <Wide top={false} label="작업 일시" value={work} />
            {deal.address ? <Wide label="작업 장소" value={deal.address} /> : null}
            <Wide label="결제 조건" value={terms} />
          </>
        )}
        <Wide label="입금 계좌" value={account} />
        {note ? <Wide label="비고" value={note} /> : null}
      </Table>
      <Text className="pb-1 text-center text-xs text-neutral-500">
        {bill ? "이 청구서는 세금계산서를 대신하지 않습니다." : deal.vatMode === "none" ? "부가가치세를 적용하지 않은 금액입니다." : "위 금액은 부가가치세 포함 금액입니다."}
      </Text>
    </View>
  );
}

function Wide({ label, value, top }: { label: string; value: string; top?: boolean }) {
  return (
    <Tr top={top}>
      <Cell w={76} look="label">
        {label}
      </Cell>
      <Cell last>{value || "미입력"}</Cell>
    </Tr>
  );
}

function Twin({ items: [a, b] }: { items: [[string, string], [string, string]] }) {
  return (
    <Tr>
      <Cell w={76} look="label">
        {a[0]}
      </Cell>
      <Cell>{a[1] || "미입력"}</Cell>
      <Cell w={42} look="label">
        {b[0]}
      </Cell>
      <Cell last>{b[1] || "미입력"}</Cell>
    </Tr>
  );
}
