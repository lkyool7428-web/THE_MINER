import {
  DEPTH_ZONES,
  DURABILITY_LOSS_PER_USE,
  DIAMOND,
  GEAR_TIERS,
  MATERIALS_PER_ORE,
  MINE_VIEW,
  PICKAXES,
  REQUIRED_PICKAXE,
  RULES_V2,
  type DepthZone,
  type GearTier,
  type Material,
} from '../config/balance';
import {
  createGear,
  getOverdriveMultiplier,
  isOverdrive,
  wearGear,
  type Gear,
  type Materials,
  type WearResult,
} from './gear';
import type { Rng } from './rng';

export type SpecialKind = 'tnt' | 'water' | 'lava';
export type BlockKind = 'soil' | 'diamond' | SpecialKind | Material;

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
  readonly damage: number;
  /** 곡괭이보다 등급이 너무 높은 광석을 때려 벌칙을 받았는지 */
  readonly penalized: boolean;
}

export interface HitOptions {
  /** 크리티컬과 피버를 곱한 피해 배율 */
  readonly multiplier?: number;
  /** 남은 체력과 상관없이 깨뜨린다 (연쇄 파쇄) */
  readonly shatter?: boolean;
}

const ORE_ORDER: readonly Material[] = ['stone', 'silver', 'gold'];
const SPECIAL_ORDER: readonly SpecialKind[] = ['tnt', 'water', 'lava'];

export function isOre(kind: BlockKind): kind is Material {
  return ORE_ORDER.some((ore) => ore === kind);
}

export function isSpecial(kind: BlockKind): kind is SpecialKind {
  return SPECIAL_ORDER.some((special) => special === kind);
}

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
  return rollSpecial(depth, rng) ?? 'soil';
}

/** 일반 흙이 나올 자리에 대신 나올 특수 블록. 없으면 null */
function rollSpecial(depth: number, rng: Rng): SpecialKind | null {
  const roll = rng();
  let threshold = 0;
  for (const kind of SPECIAL_ORDER) {
    const { fromDepth, chance } = RULES_V2.specialBlocks[kind];
    if (depth < fromDepth) continue;
    threshold += chance;
    if (roll < threshold) return kind;
  }
  return null;
}

export function canCollect(pickaxe: GearTier, material: Material): boolean {
  return GEAR_TIERS.indexOf(pickaxe) >= GEAR_TIERS.indexOf(REQUIRED_PICKAXE[material]);
}

/** 광석 등급이 곡괭이보다 너무 높아 벌칙을 받는 조합인지 */
export function hasTierPenalty(pickaxe: GearTier, kind: BlockKind): boolean {
  if (!isOre(kind)) return false;
  const gap = GEAR_TIERS.indexOf(kind) - GEAR_TIERS.indexOf(pickaxe);
  return gap >= RULES_V2.tierPenalty.minTierGap;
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
export function hitBlock(
  state: MiningState,
  rng: Rng,
  { multiplier = 1, shatter = false }: HitOptions = {},
): HitResult {
  const { block } = state;
  // 이번 타격으로 곡괭이가 부서져도 힘, 재료 획득, 임계 돌파는 때린 순간의 상태를 따른다
  const { tier } = state.gear.pickaxe;
  const penalized = hasTierPenalty(tier, block.kind);
  const { tierPenalty, overdrive } = RULES_V2;
  const oreAmount = isOverdrive(state.gear, 'pickaxe')
    ? overdrive.materialsPerOre
    : MATERIALS_PER_ORE;
  // 나무 곡괭이는 닳지 않으므로 내구도 대신 힘이 줄어든다
  const powerMultiplier = penalized && tier === 'basic' ? tierPenalty.basicPowerMultiplier : 1;
  const damage =
    PICKAXES[tier].power *
    powerMultiplier *
    getOverdriveMultiplier(state.gear, 'pickaxe') *
    multiplier;
  const pickaxeWear = wearGear(
    state.gear,
    'pickaxe',
    penalized ? tierPenalty.durabilityLoss : DURABILITY_LOSS_PER_USE,
  );

  block.hp = shatter ? 0 : Math.max(0, block.hp - damage);
  if (block.hp > 0) return { broken: null, pickaxeWear, damage, penalized };

  const gained = collect(state, block.kind, tier, oreAmount);
  descend(state, rng);
  return { broken: { kind: block.kind, gained }, pickaxeWear, damage, penalized };
}

/** 연쇄 파쇄나 낙하로 블록 하나를 지나친다. 광석은 적게 얻고 특수 블록은 발동하지 않는다 */
export function passBlock(state: MiningState, tier: GearTier, rng: Rng): BrokenBlock {
  const { kind } = state.block;
  const gained = collect(state, kind, tier, RULES_V2.materialsPerPassedOre);
  descend(state, rng);
  return { kind, gained };
}

/** 곡괭이 등급이 되면 재료를 얻고, 얻은 개수를 돌려준다 */
function collect(state: MiningState, kind: BlockKind, tier: GearTier, amount: number): number {
  if (!isOre(kind) || !canCollect(tier, kind)) return 0;
  state.materials[kind] += amount;
  return amount;
}

function descend(state: MiningState, rng: Rng): void {
  state.depth += 1;
  state.upcoming.push(createBlock(state.depth + state.upcoming.length, rng));
  state.block = state.upcoming.shift() ?? createBlock(state.depth, rng);
}
