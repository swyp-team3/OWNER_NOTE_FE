import LottieView from "lottie-react-native";
import { useEffect, useRef } from "react";
import { END, SHOWN, type MotionProps } from "./motionRange";

/** Lottie 그림. 웹은 motion.web.tsx를 쓴다. */
export function Motion({ source, size, on, still }: MotionProps) {
  const view = useRef<LottieView>(null);
  useEffect(() => {
    if (still) view.current?.play(SHOWN, SHOWN);
    else if (on) view.current?.play(0, END);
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
