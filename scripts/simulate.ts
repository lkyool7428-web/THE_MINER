import { BALANCE_CHECK, COMBAT, GEAR_TIERS, RULES_V2, type Material } from '../src/config/balance';
import { craft, getMaxDurability, repair, type GearSlot } from '../src/core/gear';
import { createRng, type Rng } from '../src/core/rng';
import { claimEnd, createRun, isOver, tap, tick, useSkill, type RunState } from '../src/core/run';

const SLOTS: readonly GearSlot[] = ['pickaxe', 'sword', 'armor'];
/** 높은 등급부터 */
const CRAFT_ORDER: readonly Material[] = ['gold', 'silver', 'stone'];

export interface PlayOptions {
  readonly tapsPerSecond: number;
  readonly seed: number;
  /** 내구도가 이 비율 이하면 바로 수리한다. null이면 장비를 만들지도 고치지도 않는다 */
  readonly repairRatio: number | null;
}

export interface PlayResult {
  readonly depth: number;
  readonly hasDiamond: boolean;
  readonly playMs: number;
  readonly reason: 'hp' | 'time';
  /** 끝나는 순간 싸우고 있었는지 */
  readonly fighting: boolean;
}

/**
 * 한 판을 자동으로 끝까지 한다. 일정한 간격으로 누르고, 만들 수 있는 가장 높은 등급을
 * 바로 만들며, 내구도가 repairRatio 이하가 되면 바로 수리한다.
 * 금 장비를 한 번 다 갖춘 뒤부터 남는 자원으로 스킬을 쓴다.
 * 제작 창에서는 시간이 멈추므로 제작에 걸리는 시간은 없다고 본다.
 */
export function playOnce({ tapsPerSecond, seed, repairRatio }: PlayOptions): PlayResult {
  const rng = createRng(seed);
  const run = createRun(rng);
  const intervalMs = 1000 / tapsPerSecond;
  let hasFullGold = false;
  while (!isOver(run)) {
    tick(run, intervalMs);
    if (repairRatio !== null) {
      manageGear(run, repairRatio);
      hasFullGold ||= SLOTS.every((slot) => run.gear[slot].tier === 'gold');
      if (hasFullGold) useSkills(run, rng);
    }
    tap(run, rng);
  }
  const reason = claimEnd(run) ?? 'time';
  const { depth, hasDiamond, playMs, enemy } = run;
  return { depth, hasDiamond, playMs, reason, fighting: enemy !== null };
}

/** 효과를 거의 다 볼 수 있을 때만 쓴다 */
function useSkills(run: RunState, rng: Rng): void {
  const { heal, slash } = RULES_V2.skills;
  if (run.hp <= COMBAT.playerMaxHp - heal.hp) useSkill(run, 'heal', rng);
  const { enemy } = run;
  if (enemy && enemy.hp > enemy.maxHp * slash.maxHpRatio * BALANCE_CHECK.slashWorthRatio) {
    useSkill(run, 'slash', rng);
  }
  useSkill(run, 'drill', rng);
}

function manageGear({ gear, materials }: RunState, repairRatio: number): void {
  for (const slot of SLOTS) {
    for (const tier of CRAFT_ORDER) {
      if (GEAR_TIERS.indexOf(tier) <= GEAR_TIERS.indexOf(gear[slot].tier)) break;
      if (craft(gear, materials, slot, tier) === 'ok') break;
    }
    const { tier, durability } = gear[slot];
    if (durability <= getMaxDurability(slot, tier) * repairRatio) repair(gear, materials, slot);
  }
}

export interface Summary {
  readonly medianDepth: number;
  readonly p10Depth: number;
  readonly p90Depth: number;
  readonly diamondRate: number;
  readonly medianPlayMs: number;
  /** 체력이 아니라 시간이 다해 끝난 판의 비율 */
  readonly timeOutRate: number;
  readonly fightingRate: number;
  readonly fastestMetersPerSecond: number;
}

export function simulate(
  runs: number,
  options: Omit<PlayOptions, 'seed'>,
  firstSeed = 1,
): Summary {
  const results = Array.from({ length: runs }, (_, index) =>
    playOnce({ ...options, seed: firstSeed + index }),
  );
  const rate = (test: (result: PlayResult) => boolean) => results.filter(test).length / runs;
  const quantile = (values: readonly number[], ratio: number) =>
    [...values].sort((a, b) => a - b)[Math.floor((runs - 1) * ratio)] ?? 0;
  const depths = results.map(({ depth }) => depth);
  return {
    medianDepth: quantile(depths, 0.5),
    p10Depth: quantile(depths, 0.1),
    p90Depth: quantile(depths, 0.9),
    diamondRate: rate(({ hasDiamond }) => hasDiamond),
    medianPlayMs: quantile(results.map(({ playMs }) => playMs), 0.5),
    timeOutRate: rate(({ reason }) => reason === 'time'),
    fightingRate: rate(({ fighting }) => fighting),
    fastestMetersPerSecond: Math.max(
      ...results.map(({ depth, playMs }) => depth / (playMs / 1000)),
    ),
  };
}
