import type { GearTier, Material } from '../config/balance';

export const MATERIAL_NAMES: Readonly<Record<Material, string>> = {
  stone: '돌',
  silver: '은',
  gold: '금',
};

export const PICKAXE_NAMES: Readonly<Record<GearTier, string>> = {
  basic: '나무 곡괭이',
  stone: '돌 곡괭이',
  silver: '은 곡괭이',
  gold: '금 곡괭이',
};
