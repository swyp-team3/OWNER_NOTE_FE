import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useScale } from "../../components/scale";
import { Text } from "../../components/text";
import { formatNumber, fullName, type Deal } from "../../lib/deal/deal";
import type { BusinessInfo } from "../estimate/form";
import { closing, customerNo, dots, paperData, paperFrom, paperNo, paperNotes, paperSums } from "./paper";

/** 가장 긴 글이 한 줄에 들어가는 칸 너비. 숫자는 한글의 반보다 조금 넓다 */
const fit = (values: (string | number)[], min: number) =>
  Math.ceil(Math.max(min, ...values.map((v) => [...String(v)].reduce((n, c) => n + (/[,. -]/.test(c) ? 3.4 : /\d/.test(c) ? 7 : 11), 2))));

type CellProps = { children: ReactNode; /** 글자 11 기준의 너비. 없으면 남는 만큼 */ w?: number; align?: "center" | "right"; head?: boolean };

function Cell({ children, w, align, head = false }: CellProps) {
  const scale = useScale();
  return (
    <View style={w ? { width: w * scale } : { flex: 1 }}>
      <Text className={`text-2xs leading-4 ${head ? "text-neutral-500" : "text-neutral-900"} ${align === "center" ? "text-center" : align === "right" ? "text-right" : ""}`}>{children}</Text>
    </View>
  );
}

/** 이름 옆으로 선이 이어지는 묶음 제목 */
const Rule = ({ name }: { name: string }) => (
  <View className="flex-row items-center gap-2.5">
    <Text className="text-2xs leading-4 text-neutral-700">{name}</Text>
    <View className="h-px flex-1 bg-neutral-400" />
  </View>
);

const Info = ({ name, value }: { name: string; value: string }) => (
  <View className="flex-row gap-3">
    <Text className="w-[2.625rem] text-xs text-neutral-600">{name}</Text>
    <Text className="flex-1 text-xs text-neutral-600">{value}</Text>
  </View>
);

type PaperProps = { deal: Deal; business: BusinessInfo | null; kind?: "quote" | "bill"; onOpenQuote?: () => void };

/** 고객이 보는 견적서(7, 10)와 청구서(16-c, 17-a) 종이. 비어 있는 선택 칸은 줄을 숨긴다. */
export function QuotePaper({ deal, business, kind = "quote", onOpenQuote }: PaperProps) {
  const scale = useScale();
  const [box, setBox] = useState(0); // 품목표가 들어갈 너비
  const data = paperData(deal, business, kind);
  const { bill, from, rows, issued } = data;
  const sums = paperSums(deal, data);
  const w = {
    no: fit([rows.length], 21),
    unit: fit(rows.map((r) => r.unit), 22),
    count: fit(rows.map((r) => r.quantity), 22),
    price: fit(rows.map((r) => formatNumber(r.unitPrice)), 40),
    supply: fit(rows.map((r) => formatNumber(r.supply)), 46),
    vat: fit(rows.map((r) => formatNumber(r.vat)), 40),
  };
  const gap = 5;
  const numbers = w.unit + w.count + w.price + w.supply + w.vat + gap * 4;
  // 품명 칸이 좁아지면 품명을 윗줄로 올려, 세액이 화면 밖으로 나가지 않게 한다. 그래도 넘치는 금액만 옆으로 민다.
  const tall = box > 0 && (w.no + numbers + gap * 2 + 62) * scale > box;
  const width = Math.max(box, tall ? (numbers + 4) * scale : 0);

  const line = (cells: { no: ReactNode; name: ReactNode; unit: ReactNode; count: ReactNode; price: ReactNode; supply: ReactNode; vat: ReactNode }, head = false) => {
    const figures = (
      <>
        <Cell head={head} w={w.unit} align="center">{cells.unit}</Cell>
        <Cell head={head} w={w.count} align="center">{cells.count}</Cell>
        <Cell head={head} w={tall ? undefined : w.price} align="right">{cells.price}</Cell>
        <Cell head={head} w={tall ? undefined : w.supply} align="right">{cells.supply}</Cell>
        <Cell head={head} w={tall ? undefined : w.vat} align="right">{cells.vat}</Cell>
      </>
    );
    const title = (
      <>
        <Cell head={head} w={w.no}>{cells.no}</Cell>
        <Cell head={head}>{cells.name}</Cell>
      </>
    );
    return tall ? (
      <View className="gap-1">
        <View className="flex-row" style={{ gap: gap * scale }}>{title}</View>
        <View className="flex-row" style={{ gap: gap * scale }}>{figures}</View>
      </View>
    ) : (
      <View className="flex-row" style={{ gap: gap * scale }}>
        {title}
        {figures}
      </View>
    );
  };

  return (
    <View className="gap-4 bg-white p-3">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-lg font-semibold text-black" accessibilityRole="header">
          {bill ? "청구서" : "견적서"}
        </Text>
        <Text className="text-xs text-neutral-600">{paperNo(deal, bill)}</Text>
      </View>
      <View className="gap-2">
        <View className="gap-1">
          <Text className="text-2xs leading-4 text-neutral-700">수신자</Text>
          <Text className="text-sm font-semibold text-neutral-900">{fullName(deal) || "고객"} 귀하</Text>
          {customerNo(deal) ? <Text className="text-xs text-neutral-600">{customerNo(deal)}</Text> : null}
        </View>
        <View className="gap-1">
          <Info name="작업명" value={deal.title} />
          <Info name={bill ? "청구일" : "견적일"} value={dots(issued)} />
        </View>
      </View>

      <View>
        <Rule name="견적 내용" />
        <ScrollView horizontal contentContainerStyle={{ minWidth: "100%" }} onLayout={(e) => setBox(e.nativeEvent.layout.width)}>
          {/* 너비를 모를 때 그리면 폰은 그때 잰 품명 너비를 계속 써서 세액이 밖으로 밀린다 */}
          {box ? (
            <View style={{ width }}>
              <View className="px-0.5 py-3">{line({ no: "No.", name: "품명/규격", unit: "단위", count: "수량", price: "단가", supply: "공급가액", vat: "세액" }, true)}</View>
              {rows.map((row, i) => (
                <View key={i} className="border-t border-neutral-200 px-0.5 py-2">
                  {line({ no: i + 1, name: row.name, unit: row.unit, count: row.quantity, price: formatNumber(row.unitPrice), supply: formatNumber(row.supply), vat: formatNumber(row.vat) })}
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
        <View className="gap-1 border-t border-neutral-500 pt-3">
          {sums.slice(0, -1).map(([name, value], i) => (
            <View key={i} className="flex-row justify-between gap-3">
              <Text className="shrink text-2xs leading-4 text-neutral-900">{name}</Text>
              <Text className="text-2xs leading-4 text-neutral-900">{value}</Text>
            </View>
          ))}
          <View className="flex-row items-center justify-between gap-3 rounded bg-neutral-100 px-1 py-2">
            <Text className="text-2xs font-medium leading-4 text-neutral-900">{sums.at(-1)![0]}</Text>
            <Text className="shrink text-right text-sm font-semibold text-neutral-900">{sums.at(-1)![1]}</Text>
          </View>
        </View>
      </View>

      <View>
        <Rule name="기타 사항" />
        <View className="pt-1.5">
          {paperNotes(deal, data).map(([name, value], i) => {
            const open = bill && name === "견적 번호" ? onOpenQuote : undefined;
            return (
              <View key={name} className={`flex-row gap-3 py-2.5 ${i ? "border-t border-neutral-200" : ""}`}>
                <Text className="w-[3.25rem] text-2xs leading-4 text-neutral-600">{name}</Text>
                <Text className={`flex-1 text-2xs leading-4 text-neutral-600 ${open ? "underline" : ""}`} accessibilityRole={open ? "link" : undefined} onPress={open}>
                  {value}
                  {open ? " (견적서 보기)" : ""}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <View className="gap-1">
        <Rule name="공급자" />
        <Text className="text-sm font-semibold text-neutral-900">{from.name || "미입력"}</Text>
        <View className="flex-row flex-wrap gap-x-2 gap-y-1 pt-1">
          {paperFrom(data).map(([name, value]) => (
            <Text key={name} className="text-2xs leading-4 text-neutral-600">
              {name} <Text className="text-2xs font-medium leading-4 text-neutral-600"> {value}</Text>
            </Text>
          ))}
        </View>
      </View>
      <Text className="text-2xs leading-4 text-neutral-500">{closing(bill)}</Text>
    </View>
  );
}
