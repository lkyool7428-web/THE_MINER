import { expect, it } from 'vitest';
import { COMBAT, DEPTH_ZONES, RANKING, RULES_V2 } from '../src/config/balance';
import { createEnemy } from '../src/core/combat';
import { createGear, createItem, wearGear } from '../src/core/gear';

it('아직 구현하지 않은 8장 규칙은 모두 꺼져 있다', () => {
  expect(Object.values(RULES_V2.enabled).every((enabled) => enabled === false)).toBe(true);
});

it('게임은 아직 1~7장의 규칙으로 진행된다', () => {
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

it('층의 경계가 채굴 구간과 같다', () => {
  expect(RULES_V2.layers.map((layer) => layer.fromDepth)).toEqual(
    DEPTH_ZONES.map((zone) => zone.fromDepth),
  );
});
