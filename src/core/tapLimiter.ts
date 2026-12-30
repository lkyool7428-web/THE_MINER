import { INPUT } from '../config/balance';

/** 타격과 타격 사이의 최소 간격 */
const HIT_INTERVAL_MS = INPUT.windowMs / INPUT.maxTapsPerWindow;

/**
 * 입력을 초당 최대 횟수에 맞춰 고른 간격의 타격으로 바꾼다.
 * 한꺼번에 들어온 입력은 잠깐 미뤄 두었다가 차례로 내보내고, 다 미룰 수 없는 입력만 버린다.
 */
export class TapLimiter {
  private pending = 0;
  private nextHitAt = -Infinity;

  /** 입력 한 번을 받고, 지금 바로 할 타격 횟수를 돌려준다 */
  press(nowMs: number): number {
    const hits = this.release(nowMs);
    if (this.pending < INPUT.maxPendingTaps) this.pending += 1;
    return hits + this.release(nowMs);
  }

  /** 미뤄 둔 입력 가운데 지금 할 차례가 된 타격 횟수. 매 프레임 부른다 */
  release(nowMs: number): number {
    let hits = 0;
    while (this.pending > 0 && nowMs >= this.nextHitAt) {
      // 프레임이 조금 늦게 와도 원래 간격을 지키고, 오래 쉬었으면 지금부터 다시 센다
      const late = nowMs - this.nextHitAt;
      this.nextHitAt = (late < HIT_INTERVAL_MS ? this.nextHitAt : nowMs) + HIT_INTERVAL_MS;
      this.pending -= 1;
      hits += 1;
    }
    return hits;
  }

  /** 미뤄 둔 입력을 버린다 */
  clear(): void {
    this.pending = 0;
  }
}
