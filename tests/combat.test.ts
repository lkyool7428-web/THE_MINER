import { describe, expect, it } from 'vitest';
import {
  createEnemy,
  getDamageTaken,
  getEnemyKindAt,
  isAttackWarning,
  rollNextEnemyDepth,
} from '../src/core/combat';
import { createRng, type Rng } from '../src/core/rng';

const fixed = (value: number): Rng => () => value;

describe('받는 피해', () => {
  it.each([
    ['basic', 20],
    ['stone', 16],
    ['silver', 12],
    ['gold', 8],
  ] as const)('공격력 20을 %s 갑옷으로 받으면 %i', (armor, damage) => {
    expect(getDamageTaken(20, armor)).toBe(damage);
  });

  it('반올림한다', () => {
    // 100m 지네: 10 + 2.6 = 12.6
    const { attack } = createEnemy('centipede', 100);
    expect(getDamageTaken(attack, 'basic')).toBe(13);
    expect(getDamageTaken(attack, 'stone')).toBe(10);
    expect(getDamageTaken(attack, 'silver')).toBe(8);
    expect(getDamageTaken(attack, 'gold')).toBe(5);
  });

  it('아무리 줄어도 최소 1이다', () => {
    expect(getDamageTaken(0.5, 'gold')).toBe(1);
  });
});

describe('적의 능력치', () => {
  it.each([
    ['centipede', 100, 168, 12.6],
    ['dragon', 500, 666, 24],
    ['dragon', 1000, 1116, 34],
  ] as const)('%s %im: 체력 %d, 공격력 %d', (kind, depth, hp, attack) => {
    const enemy = createEnemy(kind, depth);
    expect(enemy.maxHp).toBeCloseTo(hp);
    expect(enemy.attack).toBeCloseTo(attack);
  });

  it('공격 0.5초 전부터 예고한다', () => {
    const enemy = createEnemy('centipede', 100);
    enemy.nextAttackMs = 501;
    expect(isAttackWarning(enemy)).toBe(false);
    enemy.nextAttackMs = 500;
    expect(isAttackWarning(enemy)).toBe(true);
  });
});

describe('적 등장 깊이', () => {
  it('다음 등장은 70~130m 뒤이고 양 끝 값도 나온다', () => {
    const rng = createRng(1);
    const gaps = Array.from({ length: 5000 }, () => rollNextEnemyDepth(2000, rng) - 2000);
    expect(Math.min(...gaps)).toBe(70);
    expect(Math.max(...gaps)).toBe(130);
  });

  it('용의 고정 깊이와 겹치면 1m 뒤로 미룬다', () => {
    expect(rollNextEnemyDepth(430, fixed(0))).toBe(501);
    expect(rollNextEnemyDepth(930, fixed(0))).toBe(1001);
    expect(rollNextEnemyDepth(429, fixed(0))).toBe(499);
  });

  it('500m와 1,000m에는 항상 용이 나온다', () => {
    expect(getEnemyKindAt(500, 560, fixed(0.99))).toBe('dragon');
    expect(getEnemyKindAt(1000, 1001, fixed(0.99))).toBe('dragon');
  });

  it('1,000m까지는 예정된 깊이에 지네만 나온다', () => {
    expect(getEnemyKindAt(99, 100, fixed(0))).toBeNull();
    expect(getEnemyKindAt(100, 100, fixed(0))).toBe('centipede');
    expect(getEnemyKindAt(999, 999, fixed(0))).toBe('centipede');
  });

  it('1,000m를 넘으면 25%가 용이다', () => {
    const rng = createRng(5);
    const rolls = 20_000;
    let dragons = 0;
    for (let i = 0; i < rolls; i += 1) {
      if (getEnemyKindAt(1200, 1200, rng) === 'dragon') dragons += 1;
    }
    expect(dragons / rolls).toBeCloseTo(0.25, 1);
  });
});
