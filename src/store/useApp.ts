import { Platform } from "react-native";
import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import { emptyForm, pricedLines, type BusinessInfo, type EstimateForm, type GivenCustomer } from "../features/estimate/form";
import { formatWon, nextQuoteNo, settledStage, type Adjustment, type Deal, type Payment, type SendVia } from "../lib/deal/deal";
import type { VatMode } from "../lib/quote/calculateQuote";
import { todayInSeoul } from "../lib/receivable/receivable";
import { disk } from "./disk";

export type Price = { name: string; unitPrice: number; usedAt: string };
export type Toast = { id: number; text: string; undo?: () => void };

type Data = {
  started: boolean; // 첫 실행 화면을 지났는지
  signedIn: string | null; // 로그인 방식 이름. 실제 로그인은 아직 연결하지 않았다.
  deals: Deal[];
  business: BusinessInfo | null;
  vatDefault: VatMode | null; // null이면 사업자등록번호가 있을 때 별도, 없을 때 미적용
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
  editPayment: (id: string, index: number, payment: Payment) => void;
  removePayment: (id: string, index: number) => void;
  adjust: (id: string, kind: "added" | "deducted", items: Adjustment[]) => void;
  savePrice: (name: string, unitPrice: number) => void;
};

export const INITIAL: Data = {
  started: false,
  signedIn: null,
  deals: [],
  business: null,
  vatDefault: null,
  prices: [],
  heard: "",
  pasted: false,
  form: null,
  given: null,
  alerts: { viewed: true, due: true },
  readAt: null,
};

/** 새 견적의 부가세 */
export const vatFor = ({ vatDefault, business }: Pick<Data, "vatDefault" | "business">): VatMode => vatDefault ?? (business?.number ? "separate" : "none");

const now = () => new Date().toISOString();
// 다 쓰지 않은 견적은 남기지 않는다(6-b). 웹은 새로 고침을 견디게 둔다.
const PASSING = ["toast", "voiceHidden", "given", ...(Platform.OS === "web" ? [] : ["form", "heard", "pasted"])];

/** 알림이 뜨거나 글자를 칠 때마다 전체를 다시 쓰지 않도록, 남길 값이 바뀌었을 때만 쓴다. */
let written: Record<string, unknown> = {};
const storage: PersistStorage<State> = {
  getItem: (name) => {
    try {
      return JSON.parse(disk.getItem(name) ?? "null");
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    const next = value.state as unknown as Record<string, unknown>;
    const keys = Object.keys(next);
    if (keys.length === Object.keys(written).length && keys.every((key) => next[key] === written[key])) return;
    disk.setItem(name, JSON.stringify(value));
    written = next;
  },
  removeItem: (name) => disk.removeItem(name),
};
let toastId = 0;

// 서버가 없어 이 기기에만 둔다. 앱을 껐다 켜도 남는다. API가 나오면 deals·business부터 옮긴다.
export const useApp = create<State>()(
  persist(
    (set, get) => ({
      ...INITIAL,
      toast: null,
      voiceHidden: false,
      patch: (data) => set(data),
      say: (text, undo) => set({ toast: { id: ++toastId, text, undo } }),
      hideToast: (id) => set((s) => (s.toast?.id === id ? { toast: null } : s)),
      newForm: (values) => set((s) => ({ form: { ...emptyForm(vatFor(s)), ...values } })),
      editForm: (values) => set((s) => (s.form ? { form: { ...s.form, ...values } } : s)),

      saveForm: () => {
        const { form, deals } = get();
        if (!form) throw new Error("저장할 견적이 없습니다");
        const { dealId, spokenAmount: _, vagueTime: __, lines, ...rest } = form;
        const fields = { ...rest, customerName: rest.customerName.trim(), title: rest.title.trim(), company: rest.company.trim(), lines: pricedLines(lines) };
        const old = deals.find((d) => d.id === dealId);
        if (old) {
          const waiting = ["sent", "confirmed"].includes(old.stage);
          get().update(old.id, () => ({
            ...fields,
            // 확정 전까지는 고치면 수락을 다시 받는다. 작업 중부터는 수락을 그대로 둔다(기능명세서 '보낸 견적 고치기').
            ...(waiting && {
              stage: "sent" as const,
              acceptedAt: null,
              acceptedBy: null,
              viewedAt: null, // 고친 견적은 고객이 아직 열지 않았다
              viewCount: 0,
            }),
            // 고객이 열어 보기 전에 고친 견적은 처음 보낸 견적처럼 보인다.
            revisedAt: old.viewedAt || old.revisedAt ? now() : null,
          }));
          get().update(old.id, (d) => ({ stage: settledStage(d) }));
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
          skippedAt: null,
          revisedAt: null,
          changedAt: now(),
        };
        set({ deals: [deal, ...kept], form: null, given: null, heard: "" });
        return id;
      },

      update: (id, change) => set((s) => ({ deals: s.deals.map((d) => (d.id === id ? { ...d, changedAt: now(), ...change(d) } : d)) })),
      updateWithUndo: (id, change, text) => {
        const before = get().deals.find((d) => d.id === id);
        if (!before) return;
        const changed = change(before);
        // 이 동작이 바꾼 칸만 되돌린다. 그 뒤에 넣은 추가 금액 같은 것은 지키고, 상태는 남은 금액에 맞춘다.
        const old = Object.fromEntries(Object.keys(changed).map((key) => [key, before[key as keyof Deal]])) as Partial<Deal>;
        get().update(id, () => changed);
        get().say(text, () => get().update(id, (d) => ({ ...old, stage: settledStage({ ...d, ...old }) })));
      },
      remove: (id) => set((s) => ({ deals: s.deals.filter((d) => d.id !== id) })),
      markSent: (id, via) =>
        get().update(id, (d) => ({
          sentAt: now(),
          sentVia: via,
          business: d.business ?? get().business,
          ...(d.stage === "draft" && { stage: "sent" as const }),
        })),
      addPayment: (id, payment) => {
        const deal = get().deals.find((d) => d.id === id);
        const all = deal && settledStage({ ...deal, payments: [...deal.payments, payment] }) === "paid";
        get().updateWithUndo(
          id,
          (d) => {
            const payments = [...d.payments, payment];
            return { payments, stage: settledStage({ ...d, payments }) };
          },
          all ? "전액 받아 거래를 완료했어요" : `받음 처리했어요 · ${formatWon(payment.amount)}`,
        );
      },
      editPayment: (id, index, payment) =>
        get().updateWithUndo(
          id,
          (d) => {
            const payments = d.payments.map((p, i) => (i === index ? payment : p));
            return { payments, stage: settledStage({ ...d, payments }) };
          },
          `받은 돈을 고쳤어요 · ${formatWon(payment.amount)}`,
        ),
      removePayment: (id, index) =>
        get().update(id, (d) => {
          const payments = d.payments.filter((_, i) => i !== index);
          return { payments, stage: settledStage({ ...d, payments }) };
        }),
      adjust: (id, kind, items) => get().update(id, (d) => ({ [kind]: items, stage: settledStage({ ...d, [kind]: items }) })),
      savePrice: (name, unitPrice) =>
        set((s) => ({ prices: [{ name, unitPrice, usedAt: todayInSeoul() }, ...s.prices.filter((p) => p.name !== name)] })),
    }),
    {
      name: "workandpay-v3",
      version: 3, // 거래 모양이 바뀌면 올린다. 앞 버전의 내용은 버린다.
      storage,
      partialize: (s) => Object.fromEntries(Object.entries(s).filter(([key, v]) => typeof v !== "function" && !PASSING.includes(key))) as unknown as State,
    },
  ),
);

export const useDeal = (id: string | undefined) => useApp((s) => s.deals.find((d) => d.id === id));
/** 견적서·청구서에 넣을 내 정보 */
export const useBusinessOf = (deal: Deal | undefined) => useApp((s) => deal?.business ?? s.business);
