import {
  DEPTH_ZONES,
  DIAMOND,
  GEAR_TIERS,
  MATERIALS_PER_ORE,
  MINE_VIEW,
  PICKAXES,
  REQUIRED_PICKAXE,
  type DepthZone,
  type GearTier,
  type Material,
} from '../config/balance';
import { createGear, wearGear, type Gear, type Materials, type WearResult } from './gear';
import type { Rng } from './rng';

export type BlockKind = 'soil' | 'diamond' | Material;

export interface Block {
  readonly kind: BlockKind;
  readonly maxHp: number;
  hp: number;
}

export interface MiningState {
  /** 지금까지 내려간 깊이(m). 바로 아래 블록의 깊이이기도 하다 */
  depth: number;
  block: Block;
  /** 그 아래에 이어지는 블록. 위에서부터 순서대로이며 화면에 미리 보인다 */
  readonly upcoming: Block[];
  readonly gear: Gear;
  readonly materials: Materials;
}

export interface BrokenBlock {
  readonly kind: BlockKind;
  /** 얻은 재료 개수. 흙, 다이아몬드이거나 곡괭이 등급이 부족하면 0 */
  readonly gained: number;
}

export interface HitResult {
  /** 이번 타격으로 깨진 블록. 아직 안 깨졌으면 null */
  readonly broken: BrokenBlock | null;
  readonly pickaxeWear: WearResult;
}

const ORE_ORDER: readonly Material[] = ['stone', 'silver', 'gold'];

export function getZone(depth: number): DepthZone {
  let current = DEPTH_ZONES[0];
  for (const zone of DEPTH_ZONES) {
    if (depth >= zone.fromDepth) current = zone;
  }
  return current;
}

export function getBlockHp(depth: number): number {
  const { blockHp, fromDepth, hpGrowth } = getZone(depth);
  if (!hpGrowth) return blockHp;
  return blockHp + Math.floor((depth - fromDepth) / hpGrowth.everyMeters) * hpGrowth.amount;
}

export function rollBlockKind(depth: number, rng: Rng): BlockKind {
  const { oreChance } = getZone(depth);
  const roll = rng();
  let threshold = 0;
  for (const ore of ORE_ORDER) {
    threshold += oreChance[ore];
    if (roll < threshold) return ore;
  }
  return 'soil';
}

export function canCollect(pickaxe: GearTier, material: Material): boolean {
  return GEAR_TIERS.indexOf(pickaxe) >= GEAR_TIERS.indexOf(REQUIRED_PICKAXE[material]);
}

function createBlock(depth: number, rng: Rng): Block {
  const maxHp = getBlockHp(depth);
  // 용을 이기면 다이아몬드로 바뀔 자리라, 얻지 못할 광석이 미리 보이지 않게 한다
  const kind = depth === DIAMOND.depth ? 'soil' : rollBlockKind(depth, rng);
  return { kind, maxHp, hp: maxHp };
}

export function createDiamondBlock(): Block {
  return { kind: 'diamond', maxHp: DIAMOND.blockHp, hp: DIAMOND.blockHp };
}

export function createMiningState(rng: Rng, depth = 0): MiningState {
  return {
    depth,
    block: createBlock(depth, rng),
    upcoming: Array.from({ length: MINE_VIEW.previewRows }, (_, index) =>
      createBlock(depth + index + 1, rng),
    ),
    gear: createGear(),
    materials: { stone: 0, silver: 0, gold: 0 },
  };
}

/** 바로 아래 블록을 1회 때린다. 부서지면 1m 내려가고 다음 블록이 나온다 */
export function hitBlock(state: MiningState, rng: Rng): HitResult {
  const { block } = state;
  // 이번 타격으로 곡괭이가 부서져도 힘과 재료 획득은 때린 순간의 등급을 따른다
  const { tier } = state.gear.pickaxe;
  const pickaxeWear = wearGear(state.gear, 'pickaxe');

  block.hp = Math.max(0, block.hp - PICKAXES[tier].power);
  if (block.hp > 0) return { broken: null, pickaxeWear };

  const { kind } = block;
  let gained = 0;
  if (kind !== 'soil' && kind !== 'diamond' && canCollect(tier, kind)) {
    gained = MATERIALS_PER_ORE;
    state.materials[kind] += gained;
  }
  state.depth += 1;
  state.upcoming.push(createBlock(state.depth + state.upcoming.length, rng));
  state.block = state.upcoming.shift() ?? createBlock(state.depth, rng);
  return { broken: { kind, gained }, pickaxeWear };
}
