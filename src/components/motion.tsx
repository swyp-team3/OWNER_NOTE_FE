import LottieView from "lottie-react-native";
import { useEffect, useRef } from "react";
import { END, SHOWN, type MotionProps } from "./motionRange";

/** Lottie 그림. 웹은 motion.web.tsx를 쓴다. */
export function Motion({ source, size, on, shown = false, still }: MotionProps) {
  // 켤 때의 값만 쓴다. 도는 중에 바뀌어도 처음으로 돌아가지 않는다.
  const start = useRef(0);
  useEffect(() => {
    start.current = shown ? SHOWN : 0;
  });
  const view = useRef<LottieView>(null);
  useEffect(() => {
    if (still) view.current?.play(SHOWN, SHOWN);
    else if (on) view.current?.play(start.current, END);
    else view.current?.pause();
  }, [on, still]);
  return (
    <LottieView
      ref={view}
      source={source as never}
      loop={false}
      progress={still ? SHOWN / END : undefined}
      onAnimationFinish={(cancelled) => {
        if (!cancelled && on && !still) view.current?.play(SHOWN, END);
      }}
      style={{ width: size, height: size }}
    />
  );
}
