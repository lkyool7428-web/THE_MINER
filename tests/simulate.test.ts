import { expect, it } from 'vitest';
import { playOnce } from '../scripts/simulate';

it('밸런스 점검의 자동 플레이는 시드가 같으면 결과가 같고, 제한시간이나 체력으로 끝난다', () => {
  const options = { tapsPerSecond: 5, repairRatio: 0.1, seed: 7 };
  const result = playOnce(options);
  expect(playOnce(options)).toEqual(result);
  expect(result.depth).toBeGreaterThan(100);
  expect(result.playMs).toBeGreaterThan(0);
});

it('장비를 만들지 않으면 시간이 지나도 다이아몬드에 닿지 못한다', () => {
  const bare = playOnce({ tapsPerSecond: 7, repairRatio: null, seed: 7 });
  expect(bare.depth).toBeLessThan(500);
  expect(bare.hasDiamond).toBe(false);
});
