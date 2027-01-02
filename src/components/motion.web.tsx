import lottie, { type AnimationItem } from "lottie-web/build/player/lottie_light";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { END, SHOWN, type MotionProps } from "./motionRange";

export function Motion({ source, size, on, shown = false, still }: MotionProps) {
  // 켤 때의 값만 쓴다. 도는 중에 바뀌어도 처음으로 돌아가지 않는다.
  const start = useRef(0);
  useEffect(() => {
    start.current = shown ? SHOWN : 0;
  });
  const box = useRef<View>(null);
  const item = useRef<AnimationItem | null>(null);
  useEffect(() => {
    // 재생기가 자료를 고쳐 쓰므로 사본을 준다.
    const made = lottie.loadAnimation({ container: box.current as unknown as Element, renderer: "svg", loop: false, autoplay: false, animationData: structuredClone(source) });
    item.current = made;
    return () => {
      item.current = null;
      made.destroy();
    };
  }, [source]);
  useEffect(() => {
    const made = item.current;
    if (!made) return;
    if (still) return made.goToAndStop(SHOWN, true);
    if (!on) return made.pause();
    const again = () => made.playSegments([SHOWN, END], true);
    made.addEventListener("complete", again);
    made.playSegments([start.current, END], true);
    // 화면을 떠날 때는 위에서 먼저 없앤다. 없앤 재생기에 다시 부르면 멈춘다.
    return () => {
      if (item.current === made) made.removeEventListener("complete", again);
    };
  }, [on, still, source]);
  return <View ref={box} style={{ width: size, height: size }} />;
}
