import { useFocusEffect } from "expo-router";
import {
  ExpoSpeechRecognitionModule as Speech,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

const LANG = "ko-KR";
const ANDROID_ERROR_LANGUAGE_UNAVAILABLE = 13;
const LOCALES_TIMEOUT_MS = 4000;
const MODEL_WAIT_MS = 60_000;
// 인식기는 말이 잠깐 멈추면 스스로 끝난다. 사용자가 멈출 때까지 다시 켜고, 이만큼 연달아 말이 없으면 끈다.
const QUIET_LIMIT = 3;

const listen = () => Speech.start({ lang: LANG, interimResults: true, requiresOnDeviceRecognition: true });

const isKorean = (locale: string) => /^kor?\b/i.test(locale.replace("_", "-"));

export type VoicePhase =
  | "idle"
  | "starting"
  | "listening"
  | "finishing"
  | "done"
  | "noSpeech"
  | "denied"
  | "unsupported"
  | "dictationOff"
  | "modelDownloading"
  | "modelRequested"
  | "modelReady"
  | "modelFailed"
  | "error";

// Android 12 이하에서는 라이브러리가 requiresOnDeviceRecognition을 무시하므로 시작 전에 막는다.
// iOS의 supportsOnDeviceRecognition()은 ko-KR이 아니라 기기 기본 언어를 보므로 쓰지 않는다.
// 대신 expo-speech-recognition 58.0.2 이상이 시작할 때 ko-KR을 확인한다. 그보다 낮추면 온라인 인식으로 넘어갈 수 있다.
function canRecognizeOnDevice() {
  const version = parseInt(String(Platform.Version), 10);
  if (Platform.OS === "android" ? version < 33 : Platform.OS !== "ios" || version < 17) {
    return false;
  }
  return Platform.OS === "ios" || Speech.supportsOnDeviceRecognition();
}

export function useVoiceInput(initialText = "") {
  const [phase, setPhaseState] = useState<VoicePhase>("idle");
  const [text, setTextState] = useState(initialText);
  const [errorCode, setErrorCode] = useState("");
  const phaseRef = useRef<VoicePhase>("idle");
  const textRef = useRef(initialText);
  const baseRef = useRef("");
  const heardRef = useRef(false);
  const roundHeardRef = useRef(false);
  const quietRef = useRef(0);
  const runRef = useRef(0);

  const setPhase = useCallback((next: VoicePhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);

  const setText = useCallback((next: string) => {
    textRef.current = next;
    setTextState(next);
  }, []);

  const fail = useCallback(
    (code: string) => {
      setErrorCode(code);
      setPhase("error");
    },
    [setPhase],
  );

  const cancel = useCallback(() => {
    const active = ["starting", "listening", "finishing"].includes(phaseRef.current);
    if (!active) return;
    runRef.current++;
    setPhase("idle");
    Speech.abort();
  }, [setPhase]);

  const requestModel = useCallback(async () => {
    const run = ++runRef.current;
    setPhase("modelDownloading");
    // 음성 서비스 연결이 실패하면 라이브러리가 응답을 주지 않아 화면이 멈춘다.
    const timer = setTimeout(() => {
      if (run === runRef.current) setPhase("modelRequested");
    }, MODEL_WAIT_MS);
    try {
      const { status } = await Speech.androidTriggerOfflineModelDownload({ locale: LANG });
      if (run === runRef.current) {
        setPhase(status === "download_success" ? "modelReady" : "modelRequested");
      }
    } catch (e) {
      if (run !== runRef.current) return;
      const code = String((e as { code?: unknown } | null)?.code ?? e);
      setErrorCode(code);
      // 12: 지원하지 않는 언어, 15: 내려받기 기능이 없는 음성 서비스
      setPhase(code === "error_12" || code === "error_15" ? "unsupported" : "modelFailed");
    } finally {
      clearTimeout(timer);
    }
  }, [setPhase]);

  const start = useCallback(async () => {
    const run = ++runRef.current;
    setPhase("starting");
    try {
      // 웹은 기기 안 인식을 고를 수 없어 브라우저의 인식을 쓴다.
      const available = Platform.OS === "web" ? Speech.isRecognitionAvailable() : canRecognizeOnDevice();
      if (!available) return setPhase("unsupported");

      const permission = await Speech.requestMicrophonePermissionsAsync();
      if (run !== runRef.current) return;
      if (!permission.granted) return setPhase("denied");

      if (Platform.OS === "android") {
        // 조회가 실패하거나 응답이 없거나 목록이 비면, 그대로 시작하고 인식기의 오류 코드로 판단한다.
        const found = await Promise.race([
          Speech.getSupportedLocales({}).catch(() => null),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), LOCALES_TIMEOUT_MS)),
        ]);
        if (run !== runRef.current) return;
        if (found?.locales.length) {
          if (!found.locales.some(isKorean)) return setPhase("unsupported");
          if (!found.installedLocales.some(isKorean)) return await requestModel();
        }
      }

      baseRef.current = textRef.current.trim();
      heardRef.current = false;
      roundHeardRef.current = false;
      quietRef.current = 0;
      listen();
    } catch (e) {
      if (run === runRef.current) fail(e instanceof Error ? e.message : String(e));
    }
  }, [fail, requestModel, setPhase]);

  const toggle = useCallback(() => {
    if (phaseRef.current === "listening") {
      setPhase("finishing");
      Speech.stop();
    } else if (phaseRef.current === "starting" || phaseRef.current === "finishing") {
      cancel();
    } else {
      void start();
    }
  }, [cancel, setPhase, start]);

  useSpeechRecognitionEvent("start", () => {
    const starting = phaseRef.current === "starting";
    if (starting && AppState.currentState !== "background") return setPhase("listening");
    if (phaseRef.current === "listening" || phaseRef.current === "finishing") return;
    // 준비 중에 취소했거나 앱을 나간 뒤 늦게 켜진 마이크를 끈다.
    if (starting) setPhase("idle");
    Speech.abort();
  });

  useSpeechRecognitionEvent("result", ({ results }) => {
    if (phaseRef.current !== "listening" && phaseRef.current !== "finishing") return;
    const transcript = results[0]?.transcript.trim();
    if (!transcript) return;
    heardRef.current = true;
    roundHeardRef.current = true;
    setText([baseRef.current, transcript].filter(Boolean).join(" "));
  });

  useSpeechRecognitionEvent("error", ({ error, code, message }) => {
    if (error === "aborted") return;
    if (!["starting", "listening", "finishing"].includes(phaseRef.current)) return;
    if (error === "no-speech" || error === "speech-timeout") {
      // 듣는 중이면 바로 뒤에 오는 end에서 이어 들을지 정한다.
      if (phaseRef.current !== "listening") setPhase(heardRef.current ? "done" : "noSpeech");
    } else if (error === "not-allowed") {
      // iOS는 마이크 권한을 먼저 확인했으므로 대개 기기 안 한국어 인식 불가다. 1700(인식 권한 거절)만 따로 보인다.
      if (Platform.OS !== "ios") setPhase("denied");
      else if (message === "Request is not authorized.") fail(message);
      else setPhase("unsupported");
    } else if (error === "service-not-allowed" && Platform.OS === "ios") {
      setPhase("dictationOff");
    } else if (Platform.OS === "android" && code === ANDROID_ERROR_LANGUAGE_UNAVAILABLE) {
      void requestModel();
    } else if (error === "language-not-supported") {
      setPhase("unsupported");
    } else {
      fail(code == null ? error : `${error} ${code}`);
    }
  });

  // 취소한 앞 회차의 end가 늦게 올 수 있어 starting일 때는 무시한다.
  useSpeechRecognitionEvent("end", () => {
    if (phaseRef.current !== "listening" && phaseRef.current !== "finishing") return;
    quietRef.current = roundHeardRef.current ? 0 : quietRef.current + 1;
    if (phaseRef.current === "finishing" || quietRef.current >= QUIET_LIMIT) {
      return setPhase(heardRef.current ? "done" : "noSpeech");
    }
    baseRef.current = textRef.current.trim();
    roundHeardRef.current = false;
    try {
      listen();
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e));
    }
  });

  useFocusEffect(useCallback(() => cancel, [cancel]));

  useEffect(() => {
    // Android는 마이크 권한 창이 떠도 background가 되므로 starting은 취소하지 않는다.
    const sub = AppState.addEventListener("change", (state) => {
      if (
        state === "background" &&
        (phaseRef.current === "listening" || phaseRef.current === "finishing")
      ) {
        cancel();
      }
    });
    return () => sub.remove();
  }, [cancel]);

  return { phase, text, setText, errorCode, toggle };
}
