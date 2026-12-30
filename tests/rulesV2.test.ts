import { expect, it } from 'vitest';
import { RANKING, RULES_V2 } from '../src/config/balance';

it('아직 구현하지 않은 8장 규칙은 모두 꺼져 있다', () => {
  const enabled = Object.entries(RULES_V2.enabled).flatMap(([rule, on]) => (on ? [rule] : []));
  expect(enabled).toEqual([
    'critical',
    'fever',
    'chainBreak',
    'specialBlocks',
    'timeLimit',
    'tierPenalty',
    'overdrive',
    'repair',
    'breakPenalty',
    'strongEnemies',
    'gearLook',
    'layerNamesAndMusic',
  ]);
});

it('서버 검증은 아직 5장의 규칙을 따른다', () => {
  expect(RANKING.maxMetersPerSecond).toBe(8);
});

it('크리티컬 배율의 확률을 더하면 1이다', () => {
  const total = RULES_V2.critical.multipliers.reduce((sum, { chance }) => sum + chance, 0);
  expect(total).toBeCloseTo(1);
});
