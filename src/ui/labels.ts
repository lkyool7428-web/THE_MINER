import {
  ARMORS,
  PICKAXES,
  GEAR_MATERIALS,
  SWORDS,
  type GearTier,
  type Material,
  type SkillKind,
} from '../config/balance';
import type { EnemyKind } from '../core/combat';
import type { GearSlot } from '../core/gear';
import type { Goal, GoalTracker } from '../core/goals';

export const MATERIALS = GEAR_MATERIALS;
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
  dino: '화석 공룡',
};

export const SKILL_LABELS: Readonly<Record<SkillKind, { name: string; short: string }>> = {
  drill: { name: '회전 드릴', short: '드릴' },
  heal: { name: '응급 치료', short: '치료' },
  slash: { name: '황금 검기', short: '검기' },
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

function getGoalName(goal: Goal): string {
  return goal.kind === 'rank' ? `${goal.rank}위` : '내 기록';
}

/** "3위까지 24m". 목표를 모두 넘었으면 지금 상황을, 목표가 없으면 빈 글자를 돌려준다 */
export function getGoalText({ next, highestPassed }: GoalTracker, depth: number): string {
  if (next) {
    const left = next.depth - depth;
    if (left > 0) return `${getGoalName(next)}까지 ${formatDepth(left)}`;
    return `${getGoalName(next)}${next.kind === 'rank' ? '와' : '과'} 같은 깊이!`;
  }
  if (!highestPassed) return '';
  return highestPassed.kind === 'rank' ? '1위 기록을 넘었어요!' : '내 최고 기록 경신 중!';
}

export function getCheerText(goal: Goal): string {
  return goal.kind === 'rank' ? `${goal.rank}위 돌파!` : '내 최고 기록 돌파!';
}

/** 결과 화면에서 이번 깊이를 이전 최고 기록과 비교한다. 이전 기록이 없으면 previous는 null */
export function getBestResultText(previous: number | null, depth: number): string {
  if (depth === 0 && previous === null) return '최고 기록에 도전하세요';
  if (previous === null) return '첫 최고 기록 달성!';
  if (depth === previous) return '최고 기록과 같은 깊이!';
  return depth > previous
    ? `최고 기록 경신! +${formatDepth(depth - previous)}`
    : `최고 기록까지 ${formatDepth(previous - depth)}`;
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
