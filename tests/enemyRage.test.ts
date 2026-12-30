import { describe, expect, it } from 'vitest';
import type { GearTier } from '../src/config/balance';
import { isAttackWarning, isEnraged, isFlameNext, type Enemy } from '../src/core/combat';
import type { Rng } from '../src/core/rng';
import { createRun, tap, tick, type RunState } from '../src/core/run';

const PLAIN: Rng = () => 0.99;

function fight(depth: number, armor: GearTier = 'basic'): { run: RunState; enemy: Enemy } {
  const run = createRun(PLAIN, { depth, gear: { armor } });
  if (!run.enemy) throw new Error('적이 없음');
  return { run, enemy: run.enemy };
}

describe('분노', () => {
  it('체력이 30%일 때는 아니고, 그 아래로 내려가는 공격에 한 번만 알린다', () => {
    const { run, enemy } = fight(100);
    enemy.hp = enemy.maxHp * 0.3 + 2;
    expect(tap(run, PLAIN)).toMatchObject({ type: 'attack', enraged: false });
    expect(isEnraged(enemy)).toBe(false);
    expect(tap(run, PLAIN)).toMatchObject({ enraged: true });
    expect(isEnraged(enemy)).toBe(true);
    expect(tap(run, PLAIN)).toMatchObject({ enraged: false });
  });

  it('이미 시작된 공격은 그대로 오고, 그다음부터 1.5초마다 공격한다', () => {
    const { run, enemy } = fight(100);
    tick(run, 500);
    enemy.hp = 1;
    expect(tick(run, 1499)).toHaveLength(0);
    expect(tick(run, 1)).toHaveLength(1);
    expect(tick(run, 1499)).toHaveLength(0);
    expect(tick(run, 1)).toHaveLength(1);
    expect(tick(run, 3000)).toHaveLength(2);
  });

  it('분노해도 공격 0.5초 전에 예고한다', () => {
    const { run, enemy } = fight(100);
    enemy.hp = 1;
    tick(run, 2000);
    tick(run, 999);
    expect(isAttackWarning(enemy)).toBe(false);
    tick(run, 1);
    expect(isAttackWarning(enemy)).toBe(true);
  });
});

describe('용의 화염', () => {
  it('3번째 공격마다 나오고 피해가 1.5배다', () => {
    const { run } = fight(500);
    const attacks = Array.from({ length: 6 }, () => {
      run.hp = 100;
      return tick(run, 2000)[0];
    });
    // 500m 용의 공격력은 14 + 10 = 24
    expect(attacks.map((attack) => attack?.flame)).toEqual([false, false, true, false, false, true]);
    expect(attacks.map((attack) => attack?.damage)).toEqual([24, 24, 36, 24, 24, 36]);
  });

  it('갑옷으로 줄어들고, 맞기 전에 화염인지 알 수 있다', () => {
    const { run, enemy } = fight(500, 'silver');
    expect(isFlameNext(enemy)).toBe(false);
    tick(run, 4000);
    expect(isFlameNext(enemy)).toBe(true);
    expect(tick(run, 2000)).toMatchObject([{ flame: true, damage: 22 }]);
    expect(isFlameNext(enemy)).toBe(false);
  });

  it('지네는 화염을 뿜지 않는다', () => {
    const { run } = fight(100);
    expect(tick(run, 6000).map(({ flame }) => flame)).toEqual([false, false, false]);
  });
});
