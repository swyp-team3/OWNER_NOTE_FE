import { router } from "expo-router";
import { useRef } from "react";
import { useDeals, type DealInput } from "../../store/useDeals";

export function useCreateEstimate() {
  const addDeal = useDeals((s) => s.addDeal);
  const created = useRef(false);

  return (input: DealInput) => {
    // 화면이 넘어가는 사이 두 번 눌러도 견적은 하나만 만든다.
    if (created.current) return;
    created.current = true;
    const id = addDeal(input);
    const preview = { pathname: "/estimate/[id]/preview", params: { id } } as const;
    if (router.canDismiss()) {
      // 뒤로 가기로 입력 화면에 돌아와 같은 견적을 또 만들지 않게 입력 화면을 모두 닫는다.
      router.dismissAll();
      router.push(preview);
    } else {
      router.replace(preview);
    }
  };
}
