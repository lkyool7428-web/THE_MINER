import { describe, expect, it } from 'vitest';
import { createGoals, GoalTracker } from '../src/core/goals';
import { getBestResultText, getCheerText, getGoalText } from '../src/ui/labels';

const leaders = [
  { nickname: '일등', depth: 300 },
  { nickname: '이등', depth: 200 },
  { nickname: '삼등', depth: 100 },
];

function track(depth: number, best: number | null = 150, top = leaders) {
  const tracker = new GoalTracker(depth);
  tracker.setGoals(createGoals(top, best));
  return tracker;
}

describe('다음 목표', () => {
  it('바로 아래의 목표까지 남은 거리를 보여준다', () => {
    expect(getGoalText(track(76), 76)).toBe('3위까지 24m');
    expect(getGoalText(track(142), 142)).toBe('내 기록까지 8m');
    expect(getGoalText(track(151), 151)).toBe('2위까지 49m');
    expect(getGoalText(track(100), 100)).toBe('3위와 같은 깊이!');
    expect(getGoalText(track(150), 150)).toBe('내 기록과 같은 깊이!');
  });

  it('모두 넘었으면 지금 상황을, 목표가 없으면 아무것도 보여주지 않는다', () => {
    expect(getGoalText(track(301), 301)).toBe('1위 기록을 넘었어요!');
    expect(getGoalText(track(151, 150, []), 151)).toBe('내 최고 기록 경신 중!');
    expect(getGoalText(track(50, null, []), 50)).toBe('');
  });

  it('랭킹이 없으면 내 기록만, 0m 기록은 목표에서 뺀다', () => {
    expect(createGoals([], 40)).toEqual([{ kind: 'best', depth: 40 }]);
    expect(createGoals([{ nickname: '영미터', depth: 0 }], null)).toEqual([]);
  });

  it('깊이가 같으면 낮은 순위부터 목표로 삼는다', () => {
    const same = [
      { nickname: '가가', depth: 100 },
      { nickname: '나나', depth: 100 },
    ];
    expect(getGoalText(track(90, 100, same), 90)).toBe('2위까지 10m');
  });
});

describe('결과 화면의 최고 기록', () => {
  it.each([
    [140, 102, '최고 기록까지 38m'],
    [140, 165, '최고 기록 경신! +25m'],
    [140, 140, '최고 기록과 같은 깊이!'],
    [null, 90, '첫 최고 기록 달성!'],
    [null, 0, '최고 기록에 도전하세요'],
  ])('이전 기록 %s, 이번 %im: %s', (previous, depth, text) => {
    expect(getBestResultText(previous, depth)).toBe(text);
  });
});

describe('목표를 넘어서는 순간', () => {
  it('기록보다 깊어질 때 한 번만 알린다', () => {
    const tracker = track(98);
    expect(tracker.advance(99)).toBeNull();
    expect(tracker.advance(100)).toBeNull();
    expect(getCheerText(tracker.advance(101)!)).toBe('3위 돌파!');
    expect(tracker.advance(101)).toBeNull();
    expect(tracker.advance(102)).toBeNull();
  });

  it('한 번에 여러 목표를 지나면 가장 높은 순위만 알린다', () => {
    expect(track(95).advance(205)).toMatchObject({ rank: 2 });
    expect(getCheerText(track(145).advance(155)!)).toBe('내 최고 기록 돌파!');
  });

  it('랭킹이 늦게 도착하면 이미 지나온 목표는 축하하지 않는다', () => {
    const tracker = new GoalTracker(0);
    tracker.advance(120);
    tracker.setGoals(createGoals(leaders, null));
    expect(tracker.advance(121)).toBeNull();
    expect(getGoalText(tracker, 121)).toBe('2위까지 79m');
  });
});
