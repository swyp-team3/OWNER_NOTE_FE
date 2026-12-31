const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

const utc = (date: string) => new Date(`${date}T00:00:00Z`);

export function addDays(date: string, days: number): string {
  return new Date(utc(date).getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

/** '2026-12'에서 달을 옮긴다 */
export function addMonths(month: string, step: number): string {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m - 1 + step, 1)).toISOString().slice(0, 7);
}

export function weekday(date: string): string {
  return DAYS[utc(date).getUTCDay()];
}

/** 12/22 (화) */
export function shortDate(date: string, withDay = false): string {
  const [, month, day] = date.split('-').map(Number);
  return `${month}/${day}${withDay ? ` (${weekday(date)})` : ''}`;
}

/** 12월 22일 (화) */
export function longDate(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일 (${weekday(date)})`;
}

/** 12월 22일 */
export const monthDay = (date: string) => longDate(date).split(' (')[0];

/** 오후 2:00 */
export function timeLabel(time: string): string {
  const [hour, minute] = time.split(':').map(Number);
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${String(minute).padStart(2, '0')}`;
}

/** '2:00'이 오전일 때와 오후일 때. ['02:00', '14:00'] */
export function bothTimes(vague: string): string[] {
  const [hour, minute] = vague.split(':');
  return [0, 12].map((half) => `${String((Number(hour) % 12) + half).padStart(2, '0')}:${minute}`);
}

export function workLabel(date: string | null, time: string | null, long = false): string {
  if (!date) return time ? `날짜 미정 ${timeLabel(time)}` : '';
  return `${long ? longDate(date) : shortDate(date, true)}${time ? ` ${timeLabel(time)}` : ''}`;
}

/** 그 주의 일요일 */
export const weekEnd = (date: string) => addDays(date, (7 - utc(date).getUTCDay()) % 7);

/** ISO 시각을 서울 시각 '12/21 13:42'로 */
export function stamp(iso: string): string {
  const local = new Date(Date.parse(iso) + 9 * 3_600_000).toISOString();
  return `${shortDate(local.slice(0, 10))} ${local.slice(11, 16)}`;
}

/** ISO 시각을 서울 날짜 '12/21'로 */
export const stampDay = (iso: string) => stamp(iso).split(' ')[0];

/** 달력 칸. 앞뒤 빈칸은 null */
export function monthCells(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = [
    ...Array<null>(first).fill(null),
    ...Array.from({ length: count }, (_, i) => `${year}-${String(month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`),
  ];
  while (cells.length % 7) cells.push(null);
  return cells;
}
