import { parseQuoteText } from "../../lib/parse/parseQuoteText";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { useApp } from "../../store/useApp";
import { fillCustomer, fillSavedPrices, parsedToForm } from "./form";

/** 글을 견적 칸으로 나눈다. 하나도 못 찾으면 false. AI 정리 API가 나오면 여기서 부른다. */
export function organize(text: string, pasted = false): boolean {
  const parsed = parseQuoteText(text, todayInSeoul());
  if (!parsed.customerName && !parsed.phone && !parsed.workDate && !parsed.address && !parsed.lines.length) return false;
  const { vatDefault, prices, given, patch } = useApp.getState();
  patch({ heard: text, pasted, form: fillCustomer(fillSavedPrices(parsedToForm(parsed, vatDefault), prices, text), given) });
  return true;
}
