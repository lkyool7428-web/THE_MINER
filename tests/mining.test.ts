import { describe, expect, it } from 'vitest';
import {
  canCollect,
  createMiningState,
  getBlockHp,
  hitBlock,
  rollBlockKind,
  type BlockKind,
  type MiningState,
} from '../src/core/mining';
import { createRng, type Rng } from '../src/core/rng';

/** 항상 같은 값을 돌려주는 난수. 원하는 블록이 나오게 할 때 쓴다 */
const fixed = (value: number): Rng => () => value;
const SOIL = fixed(0.99);

function stateWithBlock(kind: BlockKind, pickaxe: MiningState['pickaxe'] = 'basic') {
  const state = createMiningState(SOIL);
  state.block = { kind, hp: 1, maxHp: 1 };
  state.pickaxe = pickaxe;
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
    const counts: Record<BlockKind, number> = { soil: 0, stone: 0, silver: 0, gold: 0 };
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
    expect(hitBlock(state, SOIL)).toEqual({ broken: false });
    expect(hitBlock(state, SOIL)).toEqual({ broken: false });
    expect(state.depth).toBe(0);
    expect(hitBlock(state, SOIL)).toEqual({ broken: true, kind: 'soil', gained: 0 });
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
    expect(hitBlock(state, SOIL)).toEqual({ broken: true, kind: 'stone', gained: 2 });
    expect(state.materials).toEqual({ stone: 2, silver: 0, gold: 0 });
  });

  it.each(['silver', 'gold'] as const)(
    '나무 곡괭이로 %s 블록을 깨면 내려가지만 재료는 없다',
    (kind) => {
      const state = stateWithBlock(kind);
      expect(hitBlock(state, SOIL)).toEqual({ broken: true, kind, gained: 0 });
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
});
