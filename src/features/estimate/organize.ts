import type { Href } from "expo-router";
import { parseQuoteText } from "../../lib/parse/parseQuoteText";
import { todayInSeoul } from "../../lib/receivable/receivable";
import { useApp, vatFor } from "../../store/useApp";
import { fillCustomer, fillSavedPrices, missingBusiness, nothingFound, parsedToForm } from "./form";

/** 글을 견적 칸으로 나눈다. 고객·작업·금액이 모두 빈칸이면 실패(false)다. AI 정리 API가 나오면 여기서 부른다. */
export function organize(text: string, pasted = false): boolean {
  const parsed = parseQuoteText(text, todayInSeoul());
  if (nothingFound(parsed)) return false;
  const state = useApp.getState();
  const form = fillCustomer(fillSavedPrices(parsedToForm(parsed, vatFor(state)), state.prices, text), state.given);
  state.patch({ heard: text, pasted, form, organized: JSON.stringify(form) });
  return true;
}

/** 견적서 쓰기로 갈 때 들르는 화면. 내 정보가 없으면 5번이 먼저다. */
export const nextToWrite = (): Href => (missingBusiness(useApp.getState().business).length ? "/business?mode=first" : "/estimate/edit");

/** 직접 입력: 빈 견적서를 준비한다. */
export function startBlank(): Href {
  useApp.getState().newForm();
  return nextToWrite();
}
