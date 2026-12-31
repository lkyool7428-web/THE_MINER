import { describe, expect, it } from 'vitest';
import { createEnemy, getEnemyKindAt, rollNextEnemyDepth } from '../src/core/combat';
import type { Rng } from '../src/core/rng';
import { createRun, tap, tick } from '../src/core/run';

const PLAIN: Rng = () => 0.99;

describe('화석 공룡', () => {
  it('750m부터 500m마다 나온다', () => {
    const kinds = [250, 749, 750, 751, 1250, 1500, 1750].map((d) => getEnemyKindAt(d, 0, PLAIN));
    expect(kinds).toEqual([null, null, 'dino', null, 'dino', null, 'dino']);
  });

  it('다른 빌런의 등장 깊이와 겹치면 그 빌런을 1m 뒤로 미룬다', () => {
    expect(rollNextEnemyDepth(680, () => 0)).toBe(751);
    expect(rollNextEnemyDepth(1180, () => 0)).toBe(1251);
  });

  it('체력은 260 + 깊이, 공격력은 16 + 깊이 × 0.022다', () => {
    const enemy = createEnemy('dino', 750);
    expect(enemy.maxHp).toBeCloseTo(1010);
    expect(enemy.attack).toBeCloseTo(32.5);
  });

  it('두 번째 공격마다 불을 뿜어 피해가 1.5배다', () => {
    const run = createRun(PLAIN, { depth: 750, gear: {} });
    const attacks = Array.from({ length: 4 }, () => {
      run.hp = 100;
      return tick(run, 2000)[0];
    });
    expect(attacks.map((attack) => attack?.flame)).toEqual([false, true, false, true]);
    expect(attacks.map((attack) => attack?.damage)).toEqual([33, 49, 33, 49]);
  });

  it('처치하면 30초를 얻는다', () => {
    const run = createRun(PLAIN, { depth: 750, gear: {} });
    run.timeLeftMs = 10_000;
    run.enemy!.hp = 1;
    expect(tap(run, PLAIN)).toMatchObject({ defeated: { kind: 'dino', timeBonusMs: 30_000 } });
    expect(run.timeLeftMs).toBe(40_000);
  });
});
