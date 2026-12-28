/** 말하기는 인식기가 끊을 때마다 회차를 새로 켠다. base는 앞 회차까지의 글, last는 바로 앞 회차가 마지막으로 준 말이다. */
export type Heard = { base: string; last: string; now: string };

export const begin = (text: string): Heard => ({ base: text.trim(), last: "", now: "" });

export const written = (h: Heard) => [h.base, h.now].filter(Boolean).join(" ");

export const nextRound = (h: Heard): Heard => ({ base: written(h), last: h.now || h.last, now: "" });

/** 새 회차의 첫 결과가 앞 회차의 말과 똑같으면 늦게 온 앞 회차의 확정 결과이므로 버린다(null). */
export function hear(h: Heard, transcript: string): Heard | null {
  const now = transcript.trim();
  if (!now || (!h.now && now === h.last)) return null;
  return { ...h, now };
}
