import { RULES_V2 } from '../config/balance';
import type { Rng } from './rng';

const { critical, fever, chainBreak } = RULES_V2;

/** 연타로 쌓이는 콤보와 피버 상태 */
export interface BurstState {
  /** 끊기지 않고 이어진 채굴 횟수 */
  combo: number;
  /** 마지막 채굴 뒤로 지난 시간. 전투와 제작 시간은 세지 않는다 */
  comboIdleMs: number;
  feverGauge: number;
  /** 남은 피버 시간. 0이면 피버가 아니다 */
  feverMs: number;
}

export function createBurstState(): BurstState {
  return { combo: 0, comboIdleMs: 0, feverGauge: 0, feverMs: 0 };
}

/** 이번 타격의 크리티컬 배율. 터지지 않으면 1. 임계 돌파 중에는 확률이 오른다 */
export function rollCritical(rng: Rng, overdrive = false): number {
  const chance = overdrive ? RULES_V2.overdrive.criticalChance : critical.chance;
  if (rng() >= chance) return 1;
  const roll = rng();
  let threshold = 0;
  for (const { multiplier, chance: share } of critical.multipliers) {
    threshold += share;
    if (roll < threshold) return multiplier;
  }
  return critical.multipliers[0].multiplier;
}

export function isFever(state: BurstState): boolean {
  return state.feverMs > 0;
}

export function getFeverMultiplier(state: BurstState): number {
  return isFever(state) ? fever.damageMultiplier : 1;
}

/** 이 콤보에서 한 번에 깨지는 칸 수(현재 블록 포함). 연쇄 파쇄가 아니면 0 */
export function getChainBlocks(combo: number): number {
  if (combo === 0 || combo % chainBreak.comboStep !== 0) return 0;
  const { blocksByStep } = chainBreak;
  const step = combo / chainBreak.comboStep - 1;
  return blocksByStep[Math.min(step, blocksByStep.length - 1)] ?? 0;
}

/** 채굴 1타를 센다. 이번 타격으로 피버가 켜졌으면 true */
export function countMiningHit(state: BurstState): boolean {
  state.combo += 1;
  state.comboIdleMs = 0;
  if (isFever(state)) return false;
  state.feverGauge += fever.gaugePerHit;
  if (state.feverGauge < fever.gaugeMax) return false;
  state.feverGauge = 0;
  state.feverMs = fever.durationMs;
  return true;
}

/** 채굴 중에 흐른 시간을 반영한다. 전투 중에는 부르지 않는다 */
export function tickBurst(state: BurstState, elapsedMs: number): void {
  state.feverMs = Math.max(0, state.feverMs - elapsedMs);
  if (state.combo === 0) return;
  state.comboIdleMs += elapsedMs;
  if (state.comboIdleMs >= chainBreak.comboTimeoutMs) {
    state.combo = 0;
    state.comboIdleMs = 0;
  }
}
