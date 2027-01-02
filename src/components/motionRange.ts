export type MotionProps = {
  source: object;
  size: number;
  /** 켜지면 처음부터 한 번 나오고, 그 뒤로는 반복 구간만 돈다 */
  on: boolean;
  /** 이미 나온 그림으로 켠다. 등장을 건너뛰고 반복 구간부터 돈다 */
  shown?: boolean;
  /** 움직임 줄이기. 다 나온 모습으로 멈춰 있는다 */
  still: boolean;
};

// 그림 파일의 구간(디자인팀 README 2027-01-02): 0~90 등장, 90~330 반복
export const SHOWN = 90;
export const END = 330;
