import { INPUT } from '../config/balance';

/** 최근 1초 동안 받아들인 입력 수를 세어, 제한을 넘는 입력을 거른다 */
export class TapLimiter {
  private accepted: number[] = [];

  /** 입력을 받아들이면 true, 너무 빨라 무시하면 false */
  tryAccept(nowMs: number): boolean {
    this.accepted = this.accepted.filter((time) => nowMs - time < INPUT.windowMs);
    if (this.accepted.length >= INPUT.maxTapsPerWindow) return false;
    this.accepted.push(nowMs);
    return true;
  }
}
