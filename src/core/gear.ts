import {
  ARMORS,
  CRAFT_COST,
  DURABILITY_LOSS_PER_USE,
  DURABILITY_WARNING_RATIO,
  GEAR_TIERS,
  PICKAXES,
  SWORDS,
  type GearTier,
  type Material,
} from '../config/balance';

export type GearSlot = 'pickaxe' | 'sword' | 'armor';
export type Materials = Record<Material, number>;

export interface GearItem {
  tier: GearTier;
  durability: number;
}

export type Gear = Record<GearSlot, GearItem>;

export interface WearResult {
  /** 내구도가 다 닳아 내려간 등급. 부서지지 않았으면 null */
  readonly brokeTo: GearTier | null;
  /** 이번 사용으로 처음 경고 구간에 들어갔는지 */
  readonly becameLow: boolean;
}

export type CraftStatus = 'ok' | 'lowerTier' | 'fullDurability' | 'notEnoughMaterials';

const STATS: Readonly<Record<GearSlot, Readonly<Record<GearTier, { durability: number }>>>> = {
  pickaxe: PICKAXES,
  sword: SWORDS,
  armor: ARMORS,
};

export function getMaxDurability(slot: GearSlot, tier: GearTier): number {
  return STATS[slot][tier].durability;
}

export function createItem(slot: GearSlot, tier: GearTier): GearItem {
  return { tier, durability: getMaxDurability(slot, tier) };
}

export function createGear(): Gear {
  return {
    pickaxe: createItem('pickaxe', 'basic'),
    sword: createItem('sword', 'basic'),
    armor: createItem('armor', 'basic'),
  };
}

export function isLowDurability(gear: Gear, slot: GearSlot): boolean {
  const { tier, durability } = gear[slot];
  if (tier === 'basic') return false;
  return durability <= getMaxDurability(slot, tier) * DURABILITY_WARNING_RATIO;
}

/** 장비를 한 번 쓴다. 내구도가 0이 되면 한 등급 아래의 새 장비로 돌아간다 */
export function wearGear(gear: Gear, slot: GearSlot): WearResult {
  const item = gear[slot];
  if (item.tier === 'basic') return { brokeTo: null, becameLow: false };

  const wasLow = isLowDurability(gear, slot);
  item.durability -= DURABILITY_LOSS_PER_USE;
  if (item.durability > 0) {
    return { brokeTo: null, becameLow: !wasLow && isLowDurability(gear, slot) };
  }
  const brokeTo = GEAR_TIERS[GEAR_TIERS.indexOf(item.tier) - 1] ?? 'basic';
  gear[slot] = createItem(slot, brokeTo);
  return { brokeTo, becameLow: false };
}

export function getCraftStatus(
  gear: Gear,
  materials: Readonly<Materials>,
  slot: GearSlot,
  tier: Material,
): CraftStatus {
  const current = gear[slot];
  if (GEAR_TIERS.indexOf(tier) < GEAR_TIERS.indexOf(current.tier)) return 'lowerTier';
  if (tier === current.tier && current.durability >= getMaxDurability(slot, tier)) {
    return 'fullDurability';
  }
  return materials[tier] >= CRAFT_COST[slot] ? 'ok' : 'notEnoughMaterials';
}

/** 만들 수 있으면 재료를 쓰고 바로 장착한다. 만들 수 없으면 아무것도 바꾸지 않는다 */
export function craft(
  gear: Gear,
  materials: Materials,
  slot: GearSlot,
  tier: Material,
): CraftStatus {
  const status = getCraftStatus(gear, materials, slot, tier);
  if (status === 'ok') {
    materials[tier] -= CRAFT_COST[slot];
    gear[slot] = createItem(slot, tier);
  }
  return status;
}
