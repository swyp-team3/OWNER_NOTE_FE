import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { todayInSeoul } from "../lib/receivable/receivable";

// 앱을 켜 둔 채 자정이 지나도 돌아올 때 날짜가 바뀐다.
export function useToday(): string {
  const [today, setToday] = useState(() => todayInSeoul());
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") setToday(todayInSeoul());
    });
    return () => sub.remove();
  }, []);
  return today;
}
