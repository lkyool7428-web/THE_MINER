import {
  ARMORS,
  CRAFT_COST,
  DURABILITY_LOSS_PER_USE,
  DURABILITY_WARNING_RATIO,
  GEAR_TIERS,
  PICKAXES,
  RULES_V2,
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
  /** 이번 사용으로 임계 돌파가 켜졌는지 */
  readonly enteredOverdrive: boolean;
}

export type RepairStatus = 'ok' | 'basicTier' | 'fullDurability' | 'notEnoughMaterials';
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

/** 장비에 보이는 균열 단계. 0은 멀쩡한 상태이고 내구도가 기준 이하로 떨어질 때마다 1씩 오른다 */
export function getGearCrackStage(gear: Gear, slot: GearSlot): number {
  const { tier, durability } = gear[slot];
  if (tier === 'basic') return 0;
  const max = getMaxDurability(slot, tier);
  return RULES_V2.gearCrackRatios.filter((ratio) => durability <= max * ratio).length;
}

/** 임계 돌파 중인지. 갑옷과 닳지 않는 기본 장비에는 없다 */
export function isOverdrive(gear: Gear, slot: GearSlot): boolean {
  const { tier, durability } = gear[slot];
  if (slot === 'armor' || tier === 'basic') return false;
  return durability <= getMaxDurability(slot, tier) * RULES_V2.overdrive.maxDurabilityRatio;
}

/** 임계 돌파로 커지는 피해 배율. 아니면 1 */
export function getOverdriveMultiplier(gear: Gear, slot: GearSlot): number {
  return isOverdrive(gear, slot) ? RULES_V2.overdrive.damageMultiplier : 1;
}

/** 장비를 한 번 쓴다. 내구도가 0이 되면 한 등급 아래로 내려가고 내구도는 절반만 남는다 */
export function wearGear(
  gear: Gear,
  slot: GearSlot,
  amount: number = DURABILITY_LOSS_PER_USE,
): WearResult {
  const item = gear[slot];
  if (item.tier === 'basic') return { brokeTo: null, becameLow: false, enteredOverdrive: false };

  const wasLow = isLowDurability(gear, slot);
  const wasOverdrive = isOverdrive(gear, slot);
  item.durability -= amount;
  if (item.durability > 0) {
    return {
      brokeTo: null,
      becameLow: !wasLow && isLowDurability(gear, slot),
      enteredOverdrive: !wasOverdrive && isOverdrive(gear, slot),
    };
  }
  const brokeTo = GEAR_TIERS[GEAR_TIERS.indexOf(item.tier) - 1] ?? 'basic';
  gear[slot] = {
    tier: brokeTo,
    durability: getMaxDurability(slot, brokeTo) * RULES_V2.brokenGearDurabilityRatio,
  };
  return { brokeTo, becameLow: false, enteredOverdrive: false };
}

export function getRepairStatus(
  gear: Gear,
  materials: Readonly<Materials>,
  slot: GearSlot,
): RepairStatus {
  const { tier, durability } = gear[slot];
  if (tier === 'basic') return 'basicTier';
  if (durability >= getMaxDurability(slot, tier)) return 'fullDurability';
  return materials[tier] >= RULES_V2.repair.cost[slot] ? 'ok' : 'notEnoughMaterials';
}

/** 같은 등급의 재료로 바로 고친다. 고칠 수 없으면 아무것도 바꾸지 않는다 */
export function repair(gear: Gear, materials: Materials, slot: GearSlot): RepairStatus {
  const status = getRepairStatus(gear, materials, slot);
  const item = gear[slot];
  if (status === 'ok' && item.tier !== 'basic') {
    const max = getMaxDurability(slot, item.tier);
    materials[item.tier] -= RULES_V2.repair.cost[slot];
    item.durability = Math.min(max, item.durability + max * RULES_V2.repair.restoreRatio);
  }
  return status;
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
