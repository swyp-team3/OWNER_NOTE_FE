import { nextBillNo, type Deal } from "../../lib/deal/deal";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";

/** 아직 보내지 않은 청구서에 보낼 때 붙을 번호를 채운다. */
export function useBillNo(deal: Deal): Deal {
  const deals = useApp((s) => s.deals);
  return deal.billNo || deal.billedAt ? deal : { ...deal, billNo: nextBillNo(deals, todayInSeoul()) };
}
