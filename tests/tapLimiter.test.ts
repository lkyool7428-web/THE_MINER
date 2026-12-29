import { describe, expect, it } from 'vitest';
import { TapLimiter } from '../src/core/tapLimiter';

function countAccepted(tapsPerSecond: number, seconds: number): number {
  const limiter = new TapLimiter();
  let accepted = 0;
  for (let i = 0; i < tapsPerSecond * seconds; i += 1) {
    // 소수 계산 오차가 끼지 않게 정수 밀리초로 맞춘다
    if (limiter.tryAccept(Math.round((i * 1000) / tapsPerSecond))) accepted += 1;
  }
  return accepted;
}

describe('입력 속도 제한', () => {
  it('초당 15회까지는 모두 받는다', () => {
    expect(countAccepted(10, 3)).toBe(30);
    expect(countAccepted(15, 3)).toBe(45);
  });

  it('초당 15회를 넘는 입력은 무시한다', () => {
    expect(countAccepted(50, 3)).toBe(45);
  });
});
