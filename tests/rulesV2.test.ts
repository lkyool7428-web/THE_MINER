import { expect, it } from 'vitest';
import { COMBAT, RANKING, RULES_V2 } from '../src/config/balance';
import { createEnemy } from '../src/core/combat';
import { createGear, createItem, wearGear } from '../src/core/gear';

it('아직 구현하지 않은 8장 규칙은 모두 꺼져 있다', () => {
  const enabled = Object.entries(RULES_V2.enabled).flatMap(([rule, on]) => (on ? [rule] : []));
  expect(enabled).toEqual(['critical', 'fever', 'chainBreak', 'specialBlocks', 'timeLimit']);
});

it('빌런, 내구도, 서버 검증은 아직 1~7장의 규칙을 따른다', () => {
  expect(createEnemy('centipede', 100)).toMatchObject({ maxHp: 90, attack: 10.2 });
  expect(COMBAT.enemyAttackIntervalMs).toBe(2000);
  expect(RANKING.maxMetersPerSecond).toBe(8);
  const gear = createGear();
  gear.sword = { ...createItem('sword', 'silver'), durability: 1 };
  wearGear(gear, 'sword');
  expect(gear.sword).toEqual({ tier: 'stone', durability: 80 });
});

it('크리티컬 배율의 확률을 더하면 1이다', () => {
  const total = RULES_V2.critical.multipliers.reduce((sum, { chance }) => sum + chance, 0);
  expect(total).toBeCloseTo(1);
});
