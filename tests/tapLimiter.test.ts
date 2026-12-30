import { describe, expect, it } from 'vitest';
import { TapLimiter } from '../src/core/tapLimiter';

const FRAME_MS = 16;

/** 정해진 시각에 누르면서 화면을 16ms마다 갱신하고, 타격이 나간 시각을 모두 돌려준다 */
function play(taps: readonly number[], untilMs: number): number[] {
  const limiter = new TapLimiter();
  const hits: number[] = [];
  const add = (now: number, count: number) => {
    for (let i = 0; i < count; i += 1) hits.push(now);
  };
  for (let now = 0; now < untilMs; now += 1) {
    for (const tap of taps) if (tap === now) add(now, limiter.press(now));
    if (now % FRAME_MS === 0) add(now, limiter.release(now));
  }
  return hits;
}

function steadyTaps(tapsPerSecond: number, seconds: number): number[] {
  return Array.from({ length: tapsPerSecond * seconds }, (_, i) =>
    Math.round((i * 1000) / tapsPerSecond),
  );
}

function longestStop(hits: readonly number[]): number {
  return Math.max(...hits.slice(1).map((time, i) => time - hits[i]!));
}

describe('입력 속도 제한', () => {
  it.each([5, 10, 12, 15])('초당 %i회는 하나도 버리지 않는다', (rate) => {
    expect(play(steadyTaps(rate, 3), 3500)).toHaveLength(rate * 3);
  });

  it('천천히 누르면 기다리지 않고 바로 때린다', () => {
    expect(play([100, 300, 500], 1000)).toEqual([100, 300, 500]);
  });

  it.each([20, 28, 50])('여러 손가락으로 초당 %i회 눌러도 끊기지 않고 초당 15회로 때린다', (rate) => {
    const hits = play(steadyTaps(rate, 4), 4000);
    expect(hits.length).toBeGreaterThanOrEqual(58);
    expect(hits.length).toBeLessThanOrEqual(60);
    expect(longestStop(hits)).toBeLessThan(100);
  });

  it('다섯 손가락으로 한꺼번에 누르면 모두 차례로 때린다', () => {
    const hits = play([100, 100, 100, 100, 100], 1000);
    expect(hits).toHaveLength(5);
    expect(hits[0]).toBe(100);
    expect(hits[4]! - hits[0]!).toBeGreaterThan(250);
    expect(hits[4]! - hits[0]!).toBeLessThan(300);
  });

  it('손을 떼면 밀린 타격은 0.3초 안에 끝난다', () => {
    const hits = play(steadyTaps(50, 2), 5000);
    expect(hits.at(-1)).toBeLessThan(2300);
  });

  it('창이 열리면 밀린 타격을 버린다', () => {
    const limiter = new TapLimiter();
    for (let i = 0; i < 5; i += 1) limiter.press(0);
    limiter.clear();
    expect(limiter.release(1000)).toBe(0);
  });
});
