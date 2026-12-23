import { useMemo } from "react";
import { customerKey, type Deal } from "../../lib/deal/deal";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";

export type Customer = {
  key: string;
  name: string;
  phone: string;
  address: string;
  customerType: "person" | "business";
  last: string;
  deals: Deal[];
};

/** 거래에서 고객을 모은다. 연락처가 같으면 같은 고객, 연락처가 없으면 이름으로 묶는다. */
export function useCustomers(): Customer[] {
  const deals = useApp((s) => s.deals);
  return useMemo(() => {
    const map = new Map<string, Customer>();
    for (const deal of deals.filter((d) => d.stage !== "draft").sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      const key = customerKey(deal);
      if (!key) continue;
      const found = map.get(key);
      if (found) {
        found.deals.push(deal);
        found.address ||= deal.address;
      } else {
        const { customerName: name, phone, address, customerType } = deal;
        map.set(key, { key, name, phone, address, customerType, last: todayInSeoul(new Date(deal.createdAt)), deals: [deal] });
      }
    }
    return [...map.values()];
  }, [deals]);
}
