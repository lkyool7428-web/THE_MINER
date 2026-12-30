import { describe, expect, it } from 'vitest';
import type { GearTier } from '../src/config/balance';
import { rollCritical } from '../src/core/burst';
import {
  createGear,
  getMaxDurability,
  isOverdrive,
  repair,
  wearGear,
  type GearSlot,
} from '../src/core/gear';
import type { BlockKind } from '../src/core/mining';
import { createRng, type Rng } from '../src/core/rng';
import { createRun, tap, type MineResult, type RunState } from '../src/core/run';

/** 크리티컬도 광석도 나오지 않는 난수 */
const PLAIN: Rng = () => 0.99;

function runWith(pickaxe: GearTier, kind: BlockKind, durability?: number): RunState {
  const run = createRun(PLAIN, { depth: 310, gear: { pickaxe } });
  run.block = { kind, hp: 1000, maxHp: 1000 };
  if (durability !== undefined) run.gear.pickaxe.durability = durability;
  return run;
}

function mineOnce(run: RunState, rng: Rng = PLAIN): MineResult {
  const result = tap(run, rng);
  if (result?.type !== 'mine') throw new Error('채굴이 아님');
  return result.hit;
}

describe('등급 차이 벌칙', () => {
  it('돌 곡괭이로 금을 때리면 내구도가 1타에 5씩 줄고 힘은 그대로다', () => {
    const run = runWith('stone', 'gold');
    expect(mineOnce(run)).toMatchObject({ penalized: true, damage: 2 });
    expect(run.gear.pickaxe.durability).toBe(195);
    mineOnce(run);
    expect(run.gear.pickaxe.durability).toBe(190);
  });

  it.each(['silver', 'gold'] as const)('나무 곡괭이로 %s을 때리면 힘이 절반이다', (kind) => {
    const run = runWith('basic', kind);
    expect(mineOnce(run)).toMatchObject({ penalized: true, damage: 0.5 });
    expect(run.block.hp).toBe(999.5);
    expect(run.gear.pickaxe.durability).toBe(Infinity);
  });

  it.each<[GearTier, BlockKind]>([
    ['basic', 'stone'],
    ['basic', 'soil'],
    ['basic', 'diamond'],
    ['stone', 'silver'],
    ['stone', 'lava'],
    ['silver', 'gold'],
    ['gold', 'stone'],
  ])('%s 곡괭이로 %s을 때리면 벌칙이 없다', (pickaxe, kind) => {
    const run = runWith(pickaxe, kind);
    const before = run.gear.pickaxe.durability;
    expect(mineOnce(run).penalized).toBe(false);
    expect(run.gear.pickaxe.durability).toBe(pickaxe === 'basic' ? before : before - 1);
  });

  it('남은 내구도가 5보다 적어도 벌칙으로 부서진다', () => {
    const run = runWith('stone', 'gold', 3);
    expect(mineOnce(run).pickaxeWear.brokeTo).toBe('basic');
  });
});

describe('임계 돌파', () => {
  it.each([
    ['pickaxe', 'stone', 20],
    ['pickaxe', 'gold', 80],
    ['sword', 'silver', 12],
  ] as const)('%s(%s)는 내구도 %i부터 켜진다', (slot, tier, limit) => {
    const gear = createGear();
    gear[slot] = { tier, durability: limit + 2 };
    expect(wearGear(gear, slot).enteredOverdrive).toBe(false);
    expect(isOverdrive(gear, slot)).toBe(false);
    expect(wearGear(gear, slot).enteredOverdrive).toBe(true);
    expect(isOverdrive(gear, slot)).toBe(true);
    expect(wearGear(gear, slot).enteredOverdrive).toBe(false);
  });

  it('나무 곡괭이, 맨손, 갑옷은 켜지지 않는다', () => {
    const gear = createGear();
    expect(isOverdrive(gear, 'pickaxe')).toBe(false);
    expect(isOverdrive(gear, 'sword')).toBe(false);
    gear.armor = { tier: 'gold', durability: 1 };
    expect(isOverdrive(gear, 'armor')).toBe(false);
  });

  it('피해가 2배이고 크리티컬, 피버 배율과 곱해진다', () => {
    const run = runWith('silver', 'soil', 40);
    expect(mineOnce(run).damage).toBe(8);
    run.feverMs = 5000;
    // 첫 난수는 크리티컬 여부, 두 번째는 배율. 0.6은 3배
    const values = [0.29, 0.6];
    expect(mineOnce(run, () => values.shift() ?? 0.99).damage).toBe(4 * 2 * 3 * 3);
  });

  it('칼도 피해가 2배이고, 곡괭이의 임계 상태와는 따로 센다', () => {
    const run = createRun(PLAIN, { depth: 100, gear: { pickaxe: 'stone', sword: 'stone' } });
    run.gear.pickaxe.durability = 5;
    expect(tap(run, PLAIN)).toMatchObject({ type: 'attack', damage: 5 });
    run.gear.sword.durability = 8;
    expect(tap(run, PLAIN)).toMatchObject({ type: 'attack', damage: 10 });
  });

  it('크리티컬 확률은 30%가 된다', () => {
    const rng = createRng(9);
    const rolls = 200_000;
    let criticals = 0;
    for (let i = 0; i < rolls; i += 1) if (rollCritical(rng, true) > 1) criticals += 1;
    expect(criticals / rolls).toBeCloseTo(0.3, 2);
  });

  it('직접 깬 광석은 4개, 지나친 광석은 그대로 1개를 얻는다', () => {
    const run = runWith('silver', 'silver', 40);
    run.block.hp = 1;
    expect(mineOnce(run).gained.silver).toBe(4);

    const chained = runWith('silver', 'silver', 40);
    chained.combo = 49;
    chained.upcoming.forEach((block, i) => {
      chained.upcoming[i] = { ...block, kind: i < 2 ? 'gold' : 'soil' };
    });
    expect(mineOnce(chained).gained).toEqual({ stone: 0, silver: 4, gold: 2 });
  });
});

describe('즉시 수리', () => {
  it.each([
    ['pickaxe', 'silver', 5, 40, 240],
    ['sword', 'gold', 4, 10, 90],
    ['armor', 'stone', 6, 1, 11],
  ] as const)('%s(%s): 재료 %i개로 내구도 %i이 %i이 된다', (slot, tier, cost, before, after) => {
    const gear = createGear();
    gear[slot] = { tier, durability: before };
    const materials = { stone: 0, silver: 0, gold: 0, [tier]: cost + 1 };
    expect(repair(gear, materials, slot)).toBe('ok');
    expect(gear[slot]).toEqual({ tier, durability: after });
    expect(materials[tier]).toBe(1);
  });

  it('최대치를 넘지 않는다', () => {
    const gear = createGear();
    gear.pickaxe = { tier: 'stone', durability: 199 };
    expect(repair(gear, { stone: 5, silver: 0, gold: 0 }, 'pickaxe')).toBe('ok');
    expect(gear.pickaxe.durability).toBe(200);
  });

  it.each<[string, GearSlot, GearTier, number, number]>([
    ['notEnoughMaterials', 'pickaxe', 'silver', 10, 4],
    ['fullDurability', 'sword', 'silver', getMaxDurability('sword', 'silver'), 50],
    ['basicTier', 'pickaxe', 'basic', Infinity, 50],
  ])('%s이면 아무것도 바꾸지 않는다', (status, slot, tier, durability, silver) => {
    const gear = createGear();
    gear[slot] = { tier, durability };
    const materials = { stone: 50, silver, gold: 50 };
    expect(repair(gear, materials, slot)).toBe(status);
    expect(gear[slot]).toEqual({ tier, durability });
    expect(materials).toEqual({ stone: 50, silver, gold: 50 });
  });
});
