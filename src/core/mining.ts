import {
  DEPTH_ZONES,
  GEAR_TIERS,
  MATERIALS_PER_ORE,
  PICKAXES,
  REQUIRED_PICKAXE,
  type DepthZone,
  type GearTier,
  type Material,
} from '../config/balance';
import type { Rng } from './rng';

export type BlockKind = 'soil' | Material;

export interface Block {
  readonly kind: BlockKind;
  readonly maxHp: number;
  hp: number;
}

export interface MiningState {
  /** 지금까지 내려간 깊이(m). 바로 아래 블록의 깊이이기도 하다 */
  depth: number;
  block: Block;
  pickaxe: GearTier;
  readonly materials: Record<Material, number>;
}

export type HitResult =
  | { readonly broken: false }
  | {
      readonly broken: true;
      readonly kind: BlockKind;
      /** 얻은 재료 개수. 흙이거나 곡괭이 등급이 부족하면 0 */
      readonly gained: number;
    };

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
  return { kind: rollBlockKind(depth, rng), maxHp, hp: maxHp };
}

export function createMiningState(rng: Rng): MiningState {
  return {
    depth: 0,
    block: createBlock(0, rng),
    pickaxe: 'basic',
    materials: { stone: 0, silver: 0, gold: 0 },
  };
}

/** 바로 아래 블록을 1회 때린다. 부서지면 1m 내려가고 다음 블록이 나온다 */
export function hitBlock(state: MiningState, rng: Rng): HitResult {
  const { block } = state;
  block.hp = Math.max(0, block.hp - PICKAXES[state.pickaxe].power);
  if (block.hp > 0) return { broken: false };

  const { kind } = block;
  let gained = 0;
  if (kind !== 'soil' && canCollect(state.pickaxe, kind)) {
    gained = MATERIALS_PER_ORE;
    state.materials[kind] += gained;
  }
  state.depth += 1;
  state.block = createBlock(state.depth, rng);
  return { broken: true, kind, gained };
}
