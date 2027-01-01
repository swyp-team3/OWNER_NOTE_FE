import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useScale } from "../../components/scale";
import { Text } from "../../components/text";
import { shortDate } from "../../lib/deal/date";
import { formatNumber, formatWon, fullName, koreanAmount, type Deal } from "../../lib/deal/deal";
import type { BusinessInfo } from "../estimate/form";
import { closing, customerNo, dots, paperData, paperNo } from "./paper";

/** 가장 긴 숫자가 한 줄에 들어가는 칸 너비. 쉼표와 점은 숫자의 반이다 */
const fit = (values: (string | number)[], min: number) => Math.max(min, ...values.map((v) => [...String(v)].reduce((n, c) => n + (c === "," || c === "." ? 3.8 : 7.6), 10)));

type CellProps = { children: ReactNode; w?: number; look?: "head" | "label"; align?: "center" | "right"; bold?: boolean; last?: boolean };

/** w는 글자 12 기준의 너비 */
function Cell({ children, w, look, align, bold = look === "head", last = false }: CellProps) {
  const scale = useScale();
  return (
    <View
      className={`justify-center px-1 py-2 ${look === "head" ? "bg-neutral-200" : look === "label" ? "bg-neutral-100" : ""} ${last ? "" : "border-r border-neutral-300"}`}
      style={w ? { width: w * scale } : { flex: 1, flexShrink: 1 }}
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
  const scale = useScale();
  const [box, setBox] = useState(0); // 품목표가 들어갈 너비
  const { bill, from, rows, supply, vat, due, issued, vatNote, terms, work, account, note, quoteSum } = paperData(deal, business, kind);

  const no = paperNo(deal, bill);
  const w = {
    no: 30,
    unit: Math.max(30, ...rows.map((r) => r.unit.length * 12 + 8)),
    count: fit(rows.map((r) => r.quantity), 32),
    price: fit(rows.map((r) => formatNumber(r.unitPrice)), 48),
    supply: fit([formatNumber(supply)], 56),
    vat: fit([formatNumber(vat)], 46),
  };
  const numbers = (bill ? 0 : w.unit) + w.count + w.price + w.supply + w.vat;
  // 품명 칸이 좁아지면 품명을 윗줄로 올려, 세액과 총 합계가 화면 밖으로 나가지 않게 한다. 그래도 넘치는 금액만 옆으로 민다.
  const tall = box > 0 && (w.no + numbers + 90) * scale > box;
  const minWidth = tall ? numbers * scale + 2 : 0;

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
      <Text className="py-1 text-center text-2xl font-bold tracking-[0.75rem] text-neutral-900">{bill ? "청구서" : "견적서"}</Text>
      <View className="flex-row items-end justify-between gap-2">
        <View className="shrink">
          <Text className="text-base font-bold text-neutral-900">{fullName(deal) || "고객"} 귀하</Text>
          {customerNo(deal) ? <Text className="text-xs text-neutral-900">{customerNo(deal)}</Text> : null}
          <Text className="text-xs text-neutral-500">아래와 같이 {bill ? "청구" : "견적"}합니다.</Text>
        </View>
        <View className="items-end">
          {no ? <Text className="text-xs text-neutral-500">{`${bill ? "청구번호" : "견적번호"} ${no}`}</Text> : null}
          <Text className="text-xs text-neutral-500">
            {bill ? "청구일자" : "견적일자"} {dots(issued)}
          </Text>
          {bill ? (
            deal.dueDate ? <Text className="text-xs text-neutral-500">입금 예정일 {dots(deal.dueDate)}</Text> : null
          ) : (
            <Text className="text-xs text-neutral-500">유효기간 견적일로부터 14일</Text>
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
        {from.bizType && from.bizItem ? (
          <Twin items={[["업태", from.bizType], ["종목", from.bizItem]]} />
        ) : from.bizType || from.bizItem ? (
          <Wide label={from.bizType ? "업태" : "종목"} value={from.bizType || from.bizItem} />
        ) : null}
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
        {/* 너비를 모를 때 그리면 폰은 그때 잰 품명 너비를 계속 써서 세액이 밖으로 밀린다 */}
        {box ? <View style={{ width: Math.max(box, minWidth) }}>
          <Table>
            {tall ? (
              <Tr top={false}>
                <Cell w={w.no} look="head" align="center">
                  No
                </Cell>
                <Cell look="head" align="center" last>
                  품명 / 규격
                </Cell>
              </Tr>
            ) : null}
            <Tr top={tall}>
              {tall ? null : (
                <>
                  <Cell w={w.no} look="head" align="center">
                    No
                  </Cell>
                  <Cell look="head" align="center">
                    품명 / 규격
                  </Cell>
                </>
              )}
              {bill ? null : (
                <Cell w={tall ? undefined : w.unit} look="head" align="center">
                  단위
                </Cell>
              )}
              <Cell w={tall && bill ? undefined : w.count} look="head" align="center">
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
              <View key={i}>
              {tall ? (
                <Tr>
                  <Cell w={w.no} align="center">
                    {i + 1}
                  </Cell>
                  <Cell last>{row.name}</Cell>
                </Tr>
              ) : null}
              <Tr>
                {tall ? null : (
                  <>
                    <Cell w={w.no} align="center">
                      {i + 1}
                    </Cell>
                    <Cell>{row.name}</Cell>
                  </>
                )}
                {bill ? null : (
                  <Cell w={tall ? undefined : w.unit} align="center">
                    {row.unit}
                  </Cell>
                )}
                <Cell w={tall && bill ? undefined : w.count} align="right">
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
              </View>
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
                {deal.payments.map((p, i) => <View key={i}>{total(`기입금 · ${shortDate(p.date)}${p.deposit ? " 계약금" : ""}`, `− ${formatNumber(p.amount)}`)}</View>)}
                {total("청구금액", formatWon(due), true)}
              </>
            ) : (
              total(`총 합계 (${vatNote})`, formatWon(quoteSum), true)
            )}
          </Table>
        </View> : null}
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
        {closing(deal, bill)}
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
