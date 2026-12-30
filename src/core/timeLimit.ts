import { RULES_V2 } from '../config/balance';
import type { EnemyKind } from './combat';
import type { Rng } from './rng';

const { timeLimit } = RULES_V2;

export interface TimeState {
  /** 남은 제한시간. 0이 되면 판이 끝난다 */
  timeLeftMs: number;
}

export function createTimeState(): TimeState {
  return { timeLeftMs: timeLimit.startMs };
}

/** 화면에 보여줄 남은 초. 0은 정말로 시간이 끝났을 때만 나온다 */
export function getSecondsLeft(state: TimeState): number {
  return Math.ceil(state.timeLeftMs / 1000);
}

export function isTimeLow(state: TimeState): boolean {
  return state.timeLeftMs <= timeLimit.warningMs;
}

/** 직접 깬 광석에서 재료를 얻었을 때의 시간 보너스. 없으면 0 */
export function rollOreTimeBonus(rng: Rng): number {
  return rng() < timeLimit.oreBonus.chance ? timeLimit.oreBonus.ms : 0;
}

export function getKillTimeBonus(kind: EnemyKind): number {
  return timeLimit.killBonusMs[kind];
}

/** 시간을 더한다. 최대치를 넘는 만큼은 버린다 */
export function addTime(state: TimeState, ms: number): void {
  state.timeLeftMs = Math.min(timeLimit.maxMs, state.timeLeftMs + ms);
}
