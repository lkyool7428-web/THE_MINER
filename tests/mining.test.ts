import { describe, expect, it } from 'vitest';
import {
  canCollect,
  createMiningState,
  getBlockHp,
  hitBlock,
  rollBlockKind,
  type BlockKind,
} from '../src/core/mining';
import { DIAMOND, MINE_VIEW, type GearTier } from '../src/config/balance';
import { getMaxDurability } from '../src/core/gear';
import { createRng, type Rng } from '../src/core/rng';

/** 항상 같은 값을 돌려주는 난수. 원하는 블록이 나오게 할 때 쓴다 */
const fixed = (value: number): Rng => () => value;
const SOIL = fixed(0.99);

function stateWithBlock(kind: BlockKind, pickaxe: GearTier = 'basic') {
  const state = createMiningState(SOIL);
  state.block = { kind, hp: 1, maxHp: 1 };
  state.gear.pickaxe = { tier: pickaxe, durability: getMaxDurability('pickaxe', pickaxe) };
  return state;
}

describe('블록 체력', () => {
  it.each([
    [0, 3],
    [99, 3],
    [100, 6],
    [299, 6],
    [300, 12],
    [599, 12],
    [600, 20],
    [999, 20],
    [1000, 30],
    [1049, 30],
    [1050, 33],
    [1100, 36],
  ])('%im 블록의 체력은 %i', (depth, hp) => {
    expect(getBlockHp(depth)).toBe(hp);
  });
});

describe('광석 확률', () => {
  it.each([
    [50, 0.25, 0, 0],
    [200, 0.2, 0.14, 0],
    [450, 0.12, 0.14, 0.1],
    [800, 0.1, 0.12, 0.14],
    [1500, 0.1, 0.12, 0.14],
  ])('%im에서 기획서의 비율대로 나온다', (depth, stone, silver, gold) => {
    const rng = createRng(1234);
    const rolls = 100_000;
    const counts: Record<BlockKind, number> = {
      soil: 0, diamond: 0, tnt: 0, water: 0, lava: 0, stone: 0, silver: 0, gold: 0,
    };
    for (let i = 0; i < rolls; i += 1) counts[rollBlockKind(depth, rng)] += 1;

    expect(counts.stone / rolls).toBeCloseTo(stone, 2);
    expect(counts.silver / rolls).toBeCloseTo(silver, 2);
    expect(counts.gold / rolls).toBeCloseTo(gold, 2);
    if (silver === 0) expect(counts.silver).toBe(0);
    if (gold === 0) expect(counts.gold).toBe(0);
  });

  it('시드가 같으면 같은 블록이 나온다', () => {
    const roll = (seed: number) => {
      const rng = createRng(seed);
      return Array.from({ length: 50 }, () => rollBlockKind(700, rng));
    };
    expect(roll(7)).toEqual(roll(7));
    expect(roll(7)).not.toEqual(roll(8));
  });
});

describe('채굴', () => {
  it('나무 곡괭이로 첫 블록을 세 번 때리면 1m 내려간다', () => {
    const state = createMiningState(SOIL);
    expect(hitBlock(state, SOIL).broken).toBeNull();
    expect(hitBlock(state, SOIL).broken).toBeNull();
    expect(state.depth).toBe(0);
    expect(hitBlock(state, SOIL).broken).toEqual({ kind: 'soil', gained: 0 });
    expect(state.depth).toBe(1);
    expect(state.block.hp).toBe(3);
  });

  it('100m에 도착하면 다음 블록은 체력 6이다', () => {
    const state = createMiningState(SOIL);
    for (let i = 0; i < 300; i += 1) hitBlock(state, SOIL);
    expect(state.depth).toBe(100);
    expect(state.block.maxHp).toBe(6);
  });

  it('돌 블록을 깨면 돌 2개를 얻는다', () => {
    const state = stateWithBlock('stone');
    expect(hitBlock(state, SOIL).broken).toEqual({ kind: 'stone', gained: 2 });
    expect(state.materials).toEqual({ stone: 2, silver: 0, gold: 0 });
  });

  it.each(['silver', 'gold'] as const)(
    '나무 곡괭이로 %s 블록을 깨면 내려가지만 재료는 없다',
    (kind) => {
      const state = stateWithBlock(kind);
      // 등급 차이 벌칙으로 힘이 절반이라 한 번에 깨지는 체력으로 맞춘다
      state.block.hp = 0.5;
      expect(hitBlock(state, SOIL).broken).toEqual({ kind, gained: 0 });
      expect(state.depth).toBe(1);
      expect(state.materials).toEqual({ stone: 0, silver: 0, gold: 0 });
    },
  );

  it('은은 돌 곡괭이부터, 금은 은 곡괭이부터 얻는다', () => {
    expect(canCollect('basic', 'silver')).toBe(false);
    expect(canCollect('stone', 'silver')).toBe(true);
    expect(canCollect('stone', 'gold')).toBe(false);
    expect(canCollect('silver', 'gold')).toBe(true);
  });

  it('돌 곡괭이로는 은을 얻지만 금은 얻지 못하고, 은 곡괭이로는 금을 얻는다', () => {
    expect(hitBlock(stateWithBlock('silver', 'stone'), SOIL).broken?.gained).toBe(2);
    expect(hitBlock(stateWithBlock('gold', 'stone'), SOIL).broken?.gained).toBe(0);
    expect(hitBlock(stateWithBlock('gold', 'silver'), SOIL).broken?.gained).toBe(2);
  });

  it('곡괭이 등급이 높으면 블록 체력이 더 많이 줄어든다', () => {
    const state = stateWithBlock('soil', 'gold');
    state.block = { kind: 'soil', hp: 20, maxHp: 20 };
    hitBlock(state, SOIL);
    expect(state.block.hp).toBe(13);
  });

  it('때릴 때마다 곡괭이 내구도가 1 줄고, 칼과 갑옷은 그대로다', () => {
    const state = stateWithBlock('soil', 'stone');
    const { sword, armor } = structuredClone(state.gear);
    hitBlock(state, SOIL);
    expect(state.gear.pickaxe.durability).toBe(199);
    expect(state.gear.sword).toEqual(sword);
    expect(state.gear.armor).toEqual(armor);
  });

  it('마지막 내구도로 깬 블록은 부서지기 전 등급으로 재료를 얻는다', () => {
    const state = stateWithBlock('silver', 'stone');
    state.gear.pickaxe.durability = 1;
    const result = hitBlock(state, SOIL);
    // 임계 돌파 중이라 2개 대신 4개를 얻는다
    expect(result.broken?.gained).toBe(4);
    expect(result.pickaxeWear.brokeTo).toBe('basic');
  });
});

describe('미리 보이는 블록', () => {
  it('아래 5칸이 보이고, 보였던 블록이 순서대로 올라온다', () => {
    const rng = createRng(3);
    const state = createMiningState(rng, 95);
    for (let i = 0; i < 40; i += 1) {
      expect(state.upcoming).toHaveLength(MINE_VIEW.previewRows);
      const expected = [...state.upcoming];
      const { depth } = state;
      state.block.hp = 0.5;
      hitBlock(state, rng);
      expect(state.depth).toBe(depth + 1);
      expect([state.block, ...state.upcoming.slice(0, -1)]).toEqual(expected);
    }
  });

  it('미리 보이는 블록의 체력은 그 깊이의 체력이다', () => {
    const { upcoming } = createMiningState(SOIL, 97);
    expect(upcoming.map((block) => block.maxHp)).toEqual([3, 3, 6, 6, 6]);
  });

  it('다이아몬드가 나올 자리에는 얻지 못할 광석을 보여주지 않는다', () => {
    const ore = fixed(0);
    const state = createMiningState(ore, DIAMOND.depth - 2);
    expect(state.upcoming.map((block) => block.kind)).toEqual([
      'stone', 'soil', 'stone', 'stone', 'stone',
    ]);
  });
});
