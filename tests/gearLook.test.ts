import { describe, expect, it } from 'vitest';
import { createGear, createItem, getGearCrackStage, getMaxDurability, wearGear } from '../src/core/gear';
import { FrameBudget } from '../src/ui/frameBudget';

describe('장비 균열 단계 (8-6)', () => {
  it.each([
    [1, 0],
    [0.51, 0],
    [0.5, 1],
    [0.21, 1],
    [0.2, 2],
    [0.01, 2],
  ])('내구도 비율 %f이면 %i단계', (ratio, stage) => {
    for (const slot of ['pickaxe', 'sword', 'armor'] as const) {
      const gear = createGear();
      gear[slot] = { tier: 'gold', durability: getMaxDurability(slot, 'gold') * ratio };
      expect(getGearCrackStage(gear, slot)).toBe(stage);
    }
  });

  it('닳지 않는 기본 장비에는 균열이 없다', () => {
    expect(getGearCrackStage(createGear(), 'pickaxe')).toBe(0);
  });

  it('부서져 내려간 장비는 내구도가 절반이라 균열이 1단계다', () => {
    const gear = createGear();
    gear.sword = { ...createItem('sword', 'gold'), durability: 1 };
    wearGear(gear, 'sword');
    expect(gear.sword.tier).toBe('silver');
    expect(getGearCrackStage(gear, 'sword')).toBe(1);
  });
});

describe('느려지면 파편 줄이기 (8-8)', () => {
  const run = (budget: FrameBudget, frames: number, ms: number) => {
    for (let i = 0; i < frames; i += 1) budget.addFrame(ms);
  };

  it('60프레임이면 그대로 두고, 느려지면 줄였다가 회복하면 되돌린다', () => {
    const budget = new FrameBudget();
    run(budget, 300, 1000 / 60);
    expect(budget.shardRatio).toBe(1);
    run(budget, 120, 33);
    expect(budget.shardRatio).toBeLessThan(0.5);
    expect(budget.shardRatio).toBeGreaterThan(0);
    run(budget, 600, 1000 / 60);
    expect(budget.shardRatio).toBe(1);
  });

  it('다른 탭에 다녀온 긴 프레임은 세지 않는다', () => {
    const budget = new FrameBudget();
    budget.addFrame(60_000);
    run(budget, 10, 1000 / 60);
    expect(budget.shardRatio).toBe(1);
  });
});
