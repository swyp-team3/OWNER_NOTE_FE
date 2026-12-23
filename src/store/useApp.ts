import { Platform } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { emptyForm, pricedLines, type BusinessInfo, type EstimateForm, type GivenCustomer } from "../features/estimate/form";
import { nextQuoteNo, quoteTotal, settledStage, type Adjustment, type Deal, type Payment, type SendVia } from "../lib/deal/deal";
import type { VatMode } from "../lib/quote/calculateQuote";
import { todayInSeoul } from "../lib/receivable/receivable";

export type Price = { name: string; unitPrice: number; usedAt: string };
export type Toast = { id: number; text: string; undo?: () => void };

type Data = {
  started: boolean; // 첫 실행 화면을 지났는지
  signedIn: string | null; // 로그인 방식 이름. 실제 로그인은 아직 연결하지 않았다.
  deals: Deal[];
  business: BusinessInfo | null;
  businessAsked: boolean;
  vatDefault: VatMode;
  prices: Price[];
  heard: string; // 말하거나 붙여넣은 글
  pasted: boolean; // heard가 붙여넣은 글인지
  form: EstimateForm | null; // 쓰고 있는 견적
  given: GivenCustomer | null; // 고객 상세에서 정해 둔 고객
  alerts: { viewed: boolean; due: boolean };
  readAt: string | null;
};

type State = Data & {
  toast: Toast | null;
  voiceHidden: boolean; // 홈의 '말로 견적'을 ×로 숨겼는지. 앱을 다시 열면 보인다.
  patch: (data: Partial<Data>) => void;
  say: (text: string, undo?: () => void) => void;
  hideToast: (id: number) => void;
  newForm: (values?: Partial<EstimateForm>) => void;
  editForm: (values: Partial<EstimateForm>) => void;
  saveForm: () => string;
  update: (id: string, change: (deal: Deal) => Partial<Deal>) => void;
  /** 바꾼 뒤 '되돌리기'가 달린 알림을 띄운다 */
  updateWithUndo: (id: string, change: (deal: Deal) => Partial<Deal>, text: string) => void;
  remove: (id: string) => void;
  markSent: (id: string, via: SendVia) => void;
  addPayment: (id: string, payment: Payment) => void;
  adjust: (id: string, kind: "added" | "deducted", items: Adjustment[]) => void;
  savePrice: (name: string, unitPrice: number) => void;
};

export const INITIAL: Data = {
  started: false,
  signedIn: null,
  deals: [],
  business: null,
  businessAsked: false,
  vatDefault: "separate",
  prices: [],
  heard: "",
  pasted: false,
  form: null,
  given: null,
  alerts: { viewed: true, due: true },
  readAt: null,
};

const now = () => new Date().toISOString();
const memory = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
let toastId = 0;

// 서버가 없어 앱 안에만 둔다. 웹은 그 브라우저에 남고, 폰은 앱을 끄면 사라진다. API가 나오면 deals·business부터 옮긴다.
export const useApp = create<State>()(
  persist(
    (set, get) => ({
      ...INITIAL,
      toast: null,
      voiceHidden: false,
      patch: (data) => set(data),
      say: (text, undo) => set({ toast: { id: ++toastId, text, undo } }),
      hideToast: (id) => set((s) => (s.toast?.id === id ? { toast: null } : s)),
      newForm: (values) => set((s) => ({ form: { ...emptyForm(s.vatDefault), ...values } })),
      editForm: (values) => set((s) => (s.form ? { form: { ...s.form, ...values } } : s)),

      saveForm: () => {
        const { form, deals } = get();
        if (!form) throw new Error("저장할 견적이 없습니다");
        const { dealId, spokenAmount: _, lines, ...rest } = form;
        const fields = { ...rest, customerName: rest.customerName.trim(), title: rest.title.trim(), lines: pricedLines(lines) };
        const old = deals.find((d) => d.id === dealId);
        if (old) {
          const sent = old.stage !== "draft";
          get().update(old.id, () => ({
            ...fields,
            // 보낸 뒤 고치면 고객 수락을 다시 받는다(와이어프레임 9-e).
            ...(sent && {
              stage: "sent" as const,
              acceptedAt: null,
              acceptedBy: null,
              doneAt: null,
              billedAt: null,
              revisedAt: now(),
              viewedAt: null, // 고친 견적은 고객이 아직 열지 않았다
              viewCount: 0,
              previous: { total: quoteTotal(old), names: old.lines.map((l) => l.name) },
            }),
          }));
          set({ form: null });
          return old.id;
        }
        const today = todayInSeoul();
        const kept = deals.filter((d) => d.stage !== "draft"); // 보내지 않고 닫은 견적은 이어 쓰지 않는다
        const no = nextQuoteNo(kept, today);
        const id = `${Date.now().toString(36)}${deals.length}`;
        const deal: Deal = {
          ...fields,
          id,
          no,
          stage: "draft",
          billNote: "",
          added: [],
          deducted: [],
          payments: [],
          createdAt: now(),
          sentAt: null,
          sentVia: null,
          viewedAt: null,
          viewCount: 0,
          acceptedAt: null,
          acceptedBy: null,
          doneAt: null,
          billedAt: null,
          canceledAt: null,
          revisedAt: null,
          previous: null,
        };
        set({ deals: [deal, ...kept], form: null, given: null, heard: "" });
        return id;
      },

      update: (id, change) => set((s) => ({ deals: s.deals.map((d) => (d.id === id ? { ...d, ...change(d) } : d)) })),
      updateWithUndo: (id, change, text) => {
        const before = get().deals.find((d) => d.id === id);
        if (!before) return;
        get().update(id, change);
        get().say(text, () => get().update(id, () => before));
      },
      remove: (id) => set((s) => ({ deals: s.deals.filter((d) => d.id !== id) })),
      markSent: (id, via) =>
        get().update(id, (d) => ({ sentAt: now(), sentVia: via, ...(d.stage === "draft" && { stage: "sent" as const }) })),
      addPayment: (id, payment) =>
        get().updateWithUndo(
          id,
          (d) => {
            const payments = [...d.payments, payment];
            return { payments, stage: settledStage({ ...d, payments }) };
          },
          `받음 처리했어요 · ${String(payment.amount).replace(/\B(?=(\d{3})+$)/g, ",")}원`,
        ),
      adjust: (id, kind, items) => get().update(id, (d) => ({ [kind]: items, stage: settledStage({ ...d, [kind]: items }) })),
      savePrice: (name, unitPrice) =>
        set((s) => ({ prices: [{ name, unitPrice, usedAt: todayInSeoul() }, ...s.prices.filter((p) => p.name !== name)] })),
    }),
    {
      name: "workandpay-v3",
      version: 1,
      storage: createJSONStorage(() => (Platform.OS === "web" ? localStorage : memory)),
      partialize: ({ toast: _, voiceHidden: __, given: ___, ...s }) => Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v !== "function")) as unknown as State,
    },
  ),
);



export const useDeal = (id: string | undefined) => useApp((s) => s.deals.find((d) => d.id === id));
