export type RemainingInput = { quoted: number; added?: number; deducted?: number; paid?: number };

function assertAmount(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label}: 0 이상의 안전한 정수여야 합니다 (받은 값: ${value})`);
  }
}

// 남은 금액 = 최초 견적 + 추가 − 차감 − 누적 입금 (PRD). 음수면 더 받은 금액이다.
export function remainingAmount({ quoted, added = 0, deducted = 0, paid = 0 }: RemainingInput): number {
  assertAmount(quoted, '최초 견적');
  assertAmount(added, '추가');
  assertAmount(deducted, '차감');
  assertAmount(paid, '누적 입금');
  const billed = quoted + added;
  assertAmount(billed, '최초 견적 + 추가');
  const remaining = billed - deducted - paid;
  if (!Number.isSafeInteger(remaining)) throw new RangeError('남은 금액이 계산할 수 있는 범위를 넘었습니다');
  return remaining;
}

function dayNumber(date: string): number {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`날짜는 실제로 있는 YYYY-MM-DD여야 합니다 (받은 값: ${date})`);
  }
  return ms / 86_400_000;
}

export function todayInSeoul(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
}

// 가정, 팀 확인 필요: 지난 건은 '3일 지남'처럼 날수를 붙이고, 예정일이 없으면 '예정일 미정'으로 보인다.
export function dueLabel(dueDate: string | null, today: string): string {
  if (dueDate === null) return '예정일 미정';
  const days = dayNumber(dueDate) - dayNumber(today);
  if (days === 0) return '오늘';
  return days > 0 ? `D-${days}` : `${-days}일 지남`;
}

// 가정, 팀 확인 필요: 예정일이 없는 거래는 맨 뒤에 둔다. 예정일이 같으면 받은 순서를 지킨다.
export function sortByDueDate<T extends { dueDate: string | null }>(items: readonly T[]): T[] {
  const key = ({ dueDate }: T) => (dueDate === null ? Number.MAX_SAFE_INTEGER : dayNumber(dueDate));
  return [...items].sort((a, b) => key(a) - key(b));
}
