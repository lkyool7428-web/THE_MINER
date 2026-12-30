import {
  ARMORS,
  PICKAXES,
  SWORDS,
  type GearTier,
  type Material,
} from '../config/balance';
import type { EnemyKind } from '../core/combat';
import type { GearSlot } from '../core/gear';

export const MATERIALS: readonly Material[] = ['stone', 'silver', 'gold'];
export const GEAR_SLOTS: readonly GearSlot[] = ['pickaxe', 'sword', 'armor'];

export const MATERIAL_NAMES: Readonly<Record<Material, string>> = {
  stone: '돌',
  silver: '은',
  gold: '금',
};

export const SLOT_NAMES: Readonly<Record<GearSlot, string>> = {
  pickaxe: '곡괭이',
  sword: '칼',
  armor: '갑옷',
};

export const ENEMY_NAMES: Readonly<Record<EnemyKind, string>> = {
  centipede: '거대 지네',
  dragon: '용',
};

/** 얻은 재료를 "돌 +3 은 +1"처럼 잇는다. 없으면 빈 글자 */
export function formatGained(gained: Readonly<Record<Material, number>>): string {
  return MATERIALS.filter((material) => gained[material] > 0)
    .map((material) => `${MATERIAL_NAMES[material]} +${gained[material]}`)
    .join(' ');
}

export function formatDepth(depth: number): string {
  return `${depth.toLocaleString('ko-KR')}m`;
}

/** 75000 → "1:15" */
export function formatPlayTime(playMs: number): string {
  const seconds = Math.floor(playMs / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const BASIC_NAMES: Readonly<Record<GearSlot, string>> = {
  pickaxe: '나무 곡괭이',
  sword: '맨손',
  armor: '갑옷 없음',
};

export function getGearName(slot: GearSlot, tier: GearTier): string {
  return tier === 'basic' ? BASIC_NAMES[slot] : `${MATERIAL_NAMES[tier]} ${SLOT_NAMES[slot]}`;
}

export function getGearEffect(slot: GearSlot, tier: GearTier): string {
  switch (slot) {
    case 'pickaxe':
      return `힘 ${PICKAXES[tier].power}`;
    case 'sword':
      return `공격력 ${SWORDS[tier].attack}`;
    case 'armor':
      return `피해 -${Math.round(ARMORS[tier].damageReduction * 100)}%`;
  }
}
