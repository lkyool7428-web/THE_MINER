import { RULES_V2 } from '../config/balance';

const TARGET_MS = 1000 / RULES_V2.targetFps;
/** 목표보다 이만큼 느리면 파편을 줄이고, 이만큼 안으로 돌아오면 다시 늘린다 */
const SLOW_RATIO = 1.3;
const FAST_RATIO = 1.1;
const MIN_RATIO = 0.2;
const DOWN_PER_FRAME = 0.02;
const UP_PER_FRAME = 0.004;
/** 최근 프레임일수록 크게 반영하는 비율 */
const SMOOTHING = 0.1;
/** 다른 탭에 다녀온 것처럼 긴 프레임은 느려진 것으로 보지 않는다 */
const IGNORE_OVER_MS = 250;

/** 화면이 느려지면 파편 수부터 줄인다 */
export class FrameBudget {
  private averageMs = TARGET_MS;
  private ratio = 1;

  /** 파편 수에 곱하는 비율 (0~1) */
  get shardRatio(): number {
    return this.ratio;
  }

  addFrame(deltaMs: number): void {
    if (deltaMs > IGNORE_OVER_MS) return;
    this.averageMs += (deltaMs - this.averageMs) * SMOOTHING;
    if (this.averageMs > TARGET_MS * SLOW_RATIO) {
      this.ratio = Math.max(MIN_RATIO, this.ratio - DOWN_PER_FRAME);
    } else if (this.averageMs < TARGET_MS * FAST_RATIO) {
      this.ratio = Math.min(1, this.ratio + UP_PER_FRAME);
    }
  }
}
