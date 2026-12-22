import { create } from "zustand";
import type { EstimateForm } from "../features/estimate/estimate";
import { newSteps, type Deal, type Step, type StepState } from "../lib/deal/deal";

export type BusinessInfo = { name: string; phone: string; account: string; businessNumber: string };
export type DealInput = Pick<
  Deal,
  "customerName" | "jobName" | "workDate" | "address" | "lines" | "vatMode" | "sourceText"
>;

type DealsState = {
  deals: Deal[];
  business: BusinessInfo | null;
  draftText: string;
  draftForm: EstimateForm | null; // 새 견적에서 채우던 칸
  setDraftText: (text: string) => void;
  setDraftForm: (form: EstimateForm | null) => void;
  addDeal: (input: DealInput) => string;
  updateDeal: (id: string, patch: Partial<DealInput & Pick<Deal, "dueDate">>) => void;
  setStep: (id: string, step: Step, state: StepState) => void;
  setBusiness: (info: BusinessInfo) => void;
};

let nextId = 1;

// 서버가 없어 메모리에만 둔다. 앱을 끄면 사라진다. API가 나오면 deals·business를 TanStack Query로 옮긴다.
export const useDeals = create<DealsState>((set) => ({
  deals: [],
  business: null,
  draftText: "",
  draftForm: null,
  setDraftText: (draftText) => set(draftText.trim() === "" ? { draftText, draftForm: null } : { draftText }),
  setDraftForm: (draftForm) => set({ draftForm }),
  addDeal: (input) => {
    const id = String(nextId++);
    const deal: Deal = { ...input, id, steps: { ...newSteps(), write: "done" }, viewedAt: null, dueDate: null };
    set((s) => ({
      deals: [deal, ...s.deals],
      // 빠른 입력처럼 다른 글로 만든 견적이면 적어 둔 초안을 남긴다.
      ...(s.draftText.trim() === input.sourceText ? { draftText: "", draftForm: null } : {}),
    }));
    return id;
  },
  updateDeal: (id, patch) =>
    set((s) => ({ deals: s.deals.map((d) => (d.id === id ? { ...d, ...patch } : d)) })),
  setStep: (id, step, state) =>
    set((s) => ({
      deals: s.deals.map((d) => (d.id === id ? { ...d, steps: { ...d.steps, [step]: state } } : d)),
    })),
  setBusiness: (business) => set({ business }),
}));
