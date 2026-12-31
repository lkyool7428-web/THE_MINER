import { expect, it } from 'vitest';
import { RANKING, RULES_V2 } from '../src/config/balance';

it('8장 규칙이 모두 켜져 있다', () => {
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
    'rankingFlags',
    'versionedRanking',
    'skills',
    'fossilDino',
  ]);
});

it('서버의 속도 제한은 8-9를 따른다', () => {
  expect(RANKING.maxMetersPerSecond).toBe(12);
});

it('크리티컬 배율의 확률을 더하면 1이다', () => {
  const total = RULES_V2.critical.multipliers.reduce((sum, { chance }) => sum + chance, 0);
  expect(total).toBeCloseTo(1);
});
