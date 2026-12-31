import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { AccessibilityInfo, Animated, PanResponder, Platform, useWindowDimensions } from "react-native";

const useNativeDriver = Platform.OS !== "web";
// 웹에서는 브라우저의 뒤로 가기 밀기가 먼저 가져가지 않게 한다.
const touch = Platform.OS === "web" ? ({ touchAction: "pan-y" } as object) : null;

/** 옆으로 밀어 앞뒤로 넘긴다. 돌려준 값을 Animated.View에 넣는다(className은 듣지 않는다). last면 다음으로 넘어가지 않고 살짝 끌려오다 돌아간다. */
export function useSwipe(turn: (step: -1 | 1) => void, last: boolean) {
  const { width } = useWindowDimensions();
  const x = useRef(new Animated.Value(0)).current;
  const still = useRef(false); // 움직임 줄이기
  const entering = useRef<{ from: number; velocity: number } | null>(null); // 넘긴 목록이 들어올 자리
  const latest = useRef({ turn, last, width });
  useEffect(() => {
    latest.current = { turn, last, width };
  });
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => (still.current = on));
  }, []);

  const { pan, settle } = useMemo(() => {
    const settle = (velocity: number) => Animated.spring(x, { toValue: 0, velocity: Math.max(-1.5, Math.min(1.5, velocity)) * 1000, stiffness: 300, damping: 35, mass: 1, useNativeDriver }).start();
    const pan = PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, { dx }) => {
        if (!still.current) x.setValue(dx < 0 && latest.current.last ? dx / 4 : dx);
      },
      onPanResponderRelease: (_, { dx, vx }) => {
        const { turn, last, width } = latest.current;
        const step = dx < 0 ? 1 : -1;
        // 손을 뗀 뒤 더 나아갈 거리까지 더해 넘길지 정한다. 되돌리는 중이면 넘기지 않는다.
        const go = Math.abs(dx + vx * 100) > width / 4 && dx * (dx + vx * 100) > 0 && !(step === 1 && last);
        if (still.current) x.setValue(0);
        else if (go) entering.current = { from: dx + step * width, velocity: vx };
        else settle(vx);
        if (go) turn(step);
      },
      onPanResponderTerminate: () => settle(0),
    });
    return { pan, settle };
  }, [x]);
  // 새 목록이 그려진 다음에 옮겨야 앞 목록이 반대쪽에 비치지 않는다.
  useLayoutEffect(() => {
    if (!entering.current) return;
    const { from, velocity } = entering.current;
    entering.current = null;
    x.setValue(from);
    settle(velocity);
  });

  return { panHandlers: pan.panHandlers, style: [touch, { transform: [{ translateX: x }] }] };
}
