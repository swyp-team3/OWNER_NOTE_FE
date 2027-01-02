import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, BackHandler, PanResponder, Platform, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Motion } from "../components/motion";
import { Text } from "../components/text";
import { Button } from "../components/ui";
import { useApp } from "../store/useApp";

// 개발할 때와 팀 시험용 웹에만 있다. 출시 빌드에서는 번들에서 빠진다.
const fillSamples =
  __DEV__ || process.env.EXPO_PUBLIC_DEMO === "1" ? (require("../dev/DevTools") as typeof import("../dev/DevTools")).fillSamples : null;

const PAGES = [
  { label: "음성 견적", title: "음성으로 견적을 작성해요", text: "항목과 금액을 말하면 견적서로 정리해 드려요" },
  { label: "견적 대기", title: "보낸 견적을 놓치지 않게", text: "답을 기다리는 견적을 한곳에서 확인하세요" },
  { label: "작업 중", title: "수락되면 바로 작업으로", text: "지금 하고 있는 작업을 모아서 볼 수 있어요" },
  { label: "작업 완료", title: "끝난 일은 깔끔하게 완료", text: "마친 작업을 완료해보세요" },
  { label: "진행 현황", title: "견적부터 완료까지 한눈에", text: "지금 챙길 일이 몇 건인지 바로 보여요" },
];
const LAST = PAGES.length - 1;
const ICONS: object[] = [
  require("../../assets/motion/onboarding-1-voice.json"),
  require("../../assets/motion/onboarding-2-quote.json"),
  require("../../assets/motion/onboarding-3-working.json"),
  require("../../assets/motion/onboarding-4-done.json"),
];
const TILES = [
  { label: "견적 대기", count: 2, x: 71.5 },
  { label: "작업 중", count: 3, x: 183.5 },
  { label: "작업 완료", count: 12, x: 295.5 },
];

// 피그마 온보딩1~5(375×812, 상태 줄 62)의 자리. 그림은 330 상자에 그리고 가운데 220만 보인다.
const ART = { size: 330, y: 290, small: 36 / 220, smallY: 276 };
const useNativeDriver = Platform.OS !== "web";
const touch = Platform.OS === "web" ? ({ touchAction: "pan-y" } as object) : null;
const STOPS = Array.from({ length: LAST * 4 + 1 }, (_, i) => i / 4);

// 1-a 첫 실행. 옆으로 밀거나 [다음]을 눌러 넘기고, 마지막 장에서 그림 셋이 진행 현황 카드로 모인다.
export default function Start() {
  const patch = useApp((s) => s.patch);
  const insets = useSafeAreaInsets();
  const { width: full, height } = useWindowDimensions();
  const width = Math.min(full, 768);
  const [page, setPage] = useState(0);
  const [still, setStill] = useState(false);
  const at = useRef(new Animated.Value(0)).current;
  const now = useRef(0); // 지금 화면에 보이는 자리. 움직이는 도중에 잡아도 거기서 이어 간다
  const unit = Math.min(width / 375, 1.15);
  const step = width * 0.6; // 한 장을 넘길 때 그림이 움직이는 거리
  const tall = Math.min((height - insets.top - insets.bottom) / 716, 1); // 짧은 폰에서는 세로 간격과 그림을 줄인다
  const y = (value: number) => insets.top + (value - 62) * tall;

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
    const id = at.addListener(({ value }) => (now.current = value));
    return () => at.removeListener(id);
  }, [at]);

  const go = (to: number, velocity = 0) => {
    setPage(to);
    if (still) at.setValue(to);
    else Animated.spring(at, { toValue: to, velocity, stiffness: 150, damping: 23, mass: 1, useNativeDriver }).start();
  };
  const latest = useRef({ page, go, still, step });
  useEffect(() => {
    latest.current = { page, go, still, step };
  });
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      const { page, go } = latest.current;
      if (page > 0) go(page - 1);
      return page > 0;
    });
    return () => back.remove();
  }, []);

  const pan = useMemo(() => {
    let from = 0;
    const end = (dx: number, vx: number) => {
      const { page, go, step } = latest.current;
      const landing = from - (dx + vx * 100) / step; // 손을 뗀 뒤 더 나아갈 거리까지 본다
      go(Math.max(0, Math.min(LAST, Math.max(page - 1, Math.min(page + 1, Math.round(landing))))), (-vx * 1000) / step);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => at.stopAnimation((value) => (from = value)),
      onPanResponderMove: (_, { dx }) => {
        if (latest.current.still) return;
        const to = from - dx / latest.current.step;
        at.setValue(to < 0 ? to / 4 : to > LAST ? LAST + (to - LAST) / 4 : to);
      },
      onPanResponderRelease: (_, { dx, vx }) => end(dx, vx),
      onPanResponderTerminate: () => end(0, 0),
    });
  }, [at]);

  const leave = () => {
    patch({ started: true });
    router.replace("/login");
  };
  const along = (value: (at: number) => number) => at.interpolate({ inputRange: STOPS, outputRange: STOPS.map(value), extrapolate: "clamp" });
  const textShift = still ? 0 : width * 0.4;
  const card = along((a) => Math.max(0, (a - LAST + 0.75) / 0.75));

  return (
    <View className="flex-1 bg-[#f6f6f6]">
      <View className="flex-1" {...pan.panHandlers} style={touch}>
        {fillSamples ? (
          <Pressable
            className="absolute left-1 z-10 min-h-[2.75rem] justify-center px-3 active:opacity-50"
            style={{ top: insets.top - 7 }}
            accessibilityRole="button"
            onPress={() => {
              fillSamples();
              router.replace("/");
            }}
          >
            <Text className="text-xs text-neutral-500 underline">예시 거래로 둘러보기 (시험용)</Text>
          </Pressable>
        ) : null}
        {page < LAST ? (
          <Pressable className="absolute right-1 z-10 min-h-[2.75rem] justify-center px-3 active:opacity-50" style={{ top: insets.top - 7 }} accessibilityRole="button" onPress={leave}>
            <Text className="text-sm font-semibold text-neutral-600">건너뛰기</Text>
          </Pressable>
        ) : null}

        <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Animated.View
            style={[styles.card, { top: y(238), left: (width - 343 * unit) / 2, width: 343 * unit, height: 100 * unit, borderRadius: 8 * unit, opacity: card }]}
          >
            {[111, 223].map((x) => (
              <View key={x} style={[styles.rule, { left: x * unit, top: 12 * unit, height: 76 * unit }]} />
            ))}
            {TILES.map(({ label, count, x }) => (
              <View key={label} className="absolute flex-row items-center justify-center gap-[3px]" style={{ left: (x - 16 - 50) * unit, width: 100 * unit, top: 60 * unit }}>
                <Text className="text-sm text-neutral-500">{label}</Text>
                <Text className="text-sm font-semibold text-neutral-900">
                  <Count to={count} on={page === LAST} still={still} />
                </Text>
              </View>
            ))}
          </Animated.View>
          {ICONS.map((source, i) => {
            const size = ART.size * unit * tall;
            const tile = i > 0 ? TILES[i - 1] : null;
            const away = (a: number) => Math.abs(a - i);
            const inCard = (a: number) => (tile && a > LAST - 1 ? a - (LAST - 1) : 0); // 마지막 장으로 넘어간 만큼
            const mix = (a: number, from: number, to: number) => from + (to - from) * inCard(a);
            const small = ART.small / tall;
            return (
              <Animated.View
                key={i}
                style={{
                  position: "absolute",
                  left: (width - size) / 2,
                  top: y(ART.y) - size / 2,
                  opacity: along((a) => (still ? Number(away(a) < 0.5 || inCard(a) === 1) : Math.max(1 - away(a) / 0.85, Math.min(1, inCard(a) / 0.6), 0))),
                  transform: [
                    { translateX: along((a) => mix(a, still ? 0 : (i - Math.min(a, tile ? LAST - 1 : a)) * step, tile ? (tile.x - 187.5) * unit : 0)) },
                    { translateY: along((a) => mix(a, 0, y(238) + (ART.smallY - 238) * unit - y(ART.y))) },
                    { scale: along((a) => mix(a, still ? 1 : 1 - Math.min(1, Math.abs(Math.min(a, tile ? LAST - 1 : a) - i)) * 0.15, small)) },
                  ],
                }}
              >
                <Motion source={source} size={size} on={page === i || (page === LAST && tile !== null)} shown={page === LAST} still={still} />
              </Animated.View>
            );
          })}
        </View>

        {PAGES.map(({ label, title, text }, i) => (
          <Animated.View
            key={title}
            pointerEvents="none"
            accessibilityElementsHidden={page !== i}
            importantForAccessibility={page === i ? "auto" : "no-hide-descendants"}
            aria-hidden={page !== i}
            style={{ position: "absolute", left: 16, right: 16, alignItems: "center", top: y(420), opacity: along((a) => Math.max(0, 1 - Math.abs(a - i) * 2)), transform: [{ translateX: along((a) => (i - a) * textShift) }] }}
          >
            <Text className="text-sm font-semibold text-main">{label}</Text>
            <Text className="mt-2 text-center text-2xl font-semibold text-neutral-900" accessibilityRole="header">
              {title}
            </Text>
            <Text className="mt-2 text-center text-sm text-neutral-700">{text}</Text>
          </Animated.View>
        ))}

        <View className="absolute inset-x-4 gap-8" style={{ bottom: Math.max(34, insets.bottom + 8) }}>
          <View className="flex-row justify-center gap-1" accessible accessibilityLabel={`${PAGES.length}장 가운데 ${page + 1}번째`}>
            {PAGES.map(({ title }, i) => (
              <View key={title} className={`h-2 rounded-full ${page === i ? "w-[1.9375rem] bg-main" : "w-2"}`} style={page === i ? undefined : { backgroundColor: "#d9d9d9" }} />
            ))}
          </View>
          <Button label={page === LAST ? "시작하기" : "다음"} onPress={() => (page === LAST ? leave() : go(page + 1))} />
        </View>
      </View>
    </View>
  );
}

/** 마지막 장에 들어오면 0부터 센다. */
function Count({ to, on, still }: { to: number; on: boolean; still: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!on) return setShown(0);
    if (still) return setShown(to);
    const start = Date.now() + 250; // 그림이 카드에 닿을 때
    const timer = setInterval(() => {
      const part = Math.max(0, Math.min(1, (Date.now() - start) / 600));
      setShown(Math.round(to * part));
      if (part === 1) clearInterval(timer);
    }, 50);
    return () => clearInterval(timer);
  }, [to, on, still]);
  return shown;
}

const styles = StyleSheet.create({
  card: { position: "absolute", backgroundColor: "#fff", boxShadow: "0 2px 24px rgba(16,16,67,0.16)" },
  rule: { position: "absolute", width: 1, backgroundColor: "#e5e7eb" },
});
