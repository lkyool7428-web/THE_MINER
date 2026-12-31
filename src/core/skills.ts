import { COMBAT, GEAR_MATERIALS, RULES_V2, type SkillKind } from '../config/balance';
import type { Materials } from './gear';
import type { RunState } from './run';

const { skills } = RULES_V2;

export type SkillStatus = 'ok' | 'unavailable' | 'cooldown' | 'notEnoughMaterials';

export interface SkillState {
  /** 스킬을 다시 쓸 수 있게 되는 진행 시각. 제작 창이 열린 시간은 세지 않는다 */
  readonly skillReadyMs: Record<SkillKind, number>;
}

export function createSkillState(): SkillState {
  return { skillReadyMs: { drill: 0, heal: 0, slash: 0 } };
}

export function getCooldownLeftMs(run: RunState, kind: SkillKind): number {
  return Math.max(0, run.skillReadyMs[kind] - run.playMs);
}

export function getSkillStatus(run: RunState, kind: SkillKind): SkillStatus {
  if (!isUseful(run, kind)) return 'unavailable';
  if (getCooldownLeftMs(run, kind) > 0) return 'cooldown';
  const cost = skills[kind].cost;
  return GEAR_MATERIALS.every((material) => run.materials[material] >= cost[material])
    ? 'ok'
    : 'notEnoughMaterials';
}

/** 지금 써서 효과가 있는 상황인지. 자원만 버리는 일을 막는다 */
function isUseful(run: RunState, kind: SkillKind): boolean {
  switch (kind) {
    case 'drill':
      return !run.enemy && run.block.kind !== 'diamond';
    case 'heal':
      return run.hp < COMBAT.playerMaxHp;
    case 'slash':
      return run.enemy !== null;
  }
}

/** 자원을 쓰고 재사용 시간을 시작한다 */
export function paySkill(run: RunState, kind: SkillKind): void {
  const { cost, cooldownMs } = skills[kind];
  for (const material of GEAR_MATERIALS) run.materials[material] -= cost[material];
  run.skillReadyMs[kind] = run.playMs + cooldownMs;
}

/** 두 시점 사이에 늘어난 재료 */
export function getGained(before: Readonly<Materials>, after: Readonly<Materials>): Materials {
  return {
    stone: after.stone - before.stone,
    silver: after.silver - before.silver,
    gold: after.gold - before.gold,
  };
}
