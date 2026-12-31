import { CENTIPEDE, COMBAT, DIAMOND, RULES_V2, type GearTier, type SkillKind } from '../config/balance';
import {
  countMiningHit,
  createBurstState,
  getChainBlocks,
  getFeverMultiplier,
  rollCritical,
  tickBurst,
  type BurstState,
} from './burst';
import {
  createEnemy,
  getAttackInterval,
  getDamageTaken,
  getEnemyKindAt,
  getHealOnKill,
  getNextAttackPower,
  getSwordAttack,
  isEnraged,
  isFlameNext,
  rollNextEnemyDepth,
  type Enemy,
  type EnemyKind,
} from './combat';
import {
  createItem,
  getOverdriveMultiplier,
  isOverdrive,
  wearGear,
  type GearSlot,
  type Materials,
  type WearResult,
} from './gear';
import {
  createDiamondBlock,
  createMiningState,
  hitBlock,
  isSpecial,
  passBlock,
  type HitResult,
  type MiningState,
  type SpecialKind,
} from './mining';
import type { Rng } from './rng';
import {
  createSkillState,
  getGained,
  getSkillStatus,
  paySkill,
  type SkillState,
} from './skills';
import {
  addTime,
  createTimeState,
  getKillTimeBonus,
  rollOreTimeBonus,
  type TimeState,
} from './timeLimit';

/** 한 판의 전체 상태 */
export interface RunState extends MiningState, BurstState, TimeState, SkillState {
  hp: number;
  /** 제작 창이 열린 시간을 뺀 실제 진행 시간 */
  playMs: number;
  /** 싸우고 있는 적. 없으면 채굴 중 */
  enemy: Enemy | null;
  nextEnemyDepth: number;
  hasDiamond: boolean;
  /** 판이 끝난 처리를 이미 넘겨줬는지 */
  endClaimed: boolean;
}

/** 판이 끝난 이유: 체력 소진 또는 시간 초과 */
export type EndReason = 'hp' | 'time';

/** 시작 상태 지정. 테스트와 개발 모드에서만 쓴다 */
export interface RunSetup {
  readonly depth: number;
  readonly gear: Readonly<Partial<Record<GearSlot, GearTier>>>;
}

/** 직접 깬 특수 블록의 효과 */
export type SpecialEffect =
  | { readonly kind: 'tnt' }
  | { readonly kind: 'water'; readonly healed: number }
  | { readonly kind: 'lava'; readonly damage: number; readonly armorWear: WearResult };

export interface MineResult extends HitResult {
  /** 크리티컬 배율. 터지지 않았으면 1 */
  readonly critical: number;
  readonly feverStarted: boolean;
  /** 연쇄 파쇄로 깨질 칸 수. 연쇄 파쇄가 아니면 0 */
  readonly chainBlocks: number;
  readonly special: SpecialEffect | null;
  /** 이번 타격으로 실제로 내려간 거리(m) */
  readonly fallen: number;
  /** 직접 깬 블록과 지나친 블록에서 얻은 재료의 합 */
  readonly gained: Readonly<Materials>;
  /** 최대치로 자르기 전의 시간 보너스. 없으면 0 */
  readonly timeBonusMs: number;
}

export type TapResult =
  | { readonly type: 'mine'; readonly hit: MineResult }
  | {
      readonly type: 'attack';
      readonly damage: number;
      readonly critical: number;
      readonly swordWear: WearResult;
      /** 이번 공격으로 적이 분노했는지 */
      readonly enraged: boolean;
      readonly defeated: Defeated | null;
    };

/** 처치한 적과 그 보상 */
export interface Defeated {
  readonly kind: EnemyKind;
  readonly healed: number;
  readonly timeBonusMs: number;
}

export type SkillResult =
  | { readonly type: 'drill'; readonly fallen: number; readonly gained: Readonly<Materials> }
  | { readonly type: 'heal'; readonly healed: number }
  | {
      readonly type: 'slash';
      readonly damage: number;
      readonly enraged: boolean;
      readonly defeated: Defeated | null;
    };

export interface EnemyAttack {
  readonly damage: number;
  /** 화염 공격인지 */
  readonly flame: boolean;
  readonly armorWear: WearResult;
}

export function createRun(rng: Rng, setup?: RunSetup): RunState {
  const depth = setup?.depth ?? 0;
  const run: RunState = {
    ...createMiningState(rng, depth),
    ...createBurstState(),
    ...createTimeState(),
    ...createSkillState(),
    hp: COMBAT.playerMaxHp,
    playMs: 0,
    enemy: null,
    nextEnemyDepth:
      depth <= CENTIPEDE.firstDepth ? CENTIPEDE.firstDepth : rollNextEnemyDepth(depth, rng),
    hasDiamond: depth > DIAMOND.depth,
    endClaimed: false,
  };
  for (const slot of ['pickaxe', 'sword', 'armor'] as const) {
    run.gear[slot] = createItem(slot, setup?.gear[slot] ?? 'basic');
  }
  meetEnemy(run, rng);
  return run;
}

export function isOver(run: RunState): boolean {
  return run.hp <= 0 || run.timeLeftMs <= 0;
}

/** 판이 끝났으면 그 이유를 처음 한 번만 돌려준다. 결과 화면이 두 번 열리지 않게 한다 */
export function claimEnd(run: RunState): EndReason | null {
  if (!isOver(run) || run.endClaimed) return null;
  run.endClaimed = true;
  return run.hp <= 0 ? 'hp' : 'time';
}

/** 입력 1회. 적이 있으면 칼로 공격하고, 없으면 땅을 판다. 판이 끝났으면 null */
export function tap(run: RunState, rng: Rng): TapResult | null {
  if (isOver(run)) return null;
  if (run.enemy) return attackEnemy(run, run.enemy, rng);
  return { type: 'mine', hit: mine(run, rng) };
}

/** 스킬 하나를 쓴다. 지금 쓸 수 없으면 아무것도 바꾸지 않고 null */
export function useSkill(run: RunState, kind: SkillKind, rng: Rng): SkillResult | null {
  if (isOver(run) || getSkillStatus(run, kind) !== 'ok') return null;
  paySkill(run, kind);
  const { skills } = RULES_V2;
  if (kind === 'heal') return { type: 'heal', healed: heal(run, skills.heal.hp) };
  if (kind === 'drill') {
    const startDepth = run.depth;
    const before = { ...run.materials };
    fall(run, startDepth + skills.drill.blocks, run.gear.pickaxe.tier, rng);
    const gained = getGained(before, run.materials);
    return { type: 'drill', fallen: run.depth - startDepth, gained };
  }
  const { enemy } = run;
  if (!enemy) return null;
  const damage = enemy.maxHp * skills.slash.maxHpRatio;
  return { type: 'slash', damage, ...damageEnemy(run, enemy, damage) };
}

function mine(run: RunState, rng: Rng): MineResult {
  const startDepth = run.depth;
  const before = { ...run.materials };
  const { tier } = run.gear.pickaxe;
  const critical = rollCritical(rng, isOverdrive(run.gear, 'pickaxe'));
  // 피버를 켠 타격은 다음 타격부터 세진다
  const multiplier = critical * getFeverMultiplier(run);
  const feverStarted = countMiningHit(run);
  // 다이아몬드 블록은 연쇄 파쇄로 깨지지 않는다
  const chainBlocks = run.block.kind === 'diamond' ? 0 : getChainBlocks(run.combo);

  const hit = hitBlock(run, rng, { multiplier, shatter: chainBlocks > 0 });
  let special: SpecialEffect | null = null;
  // 연쇄 파쇄로 터진 광석은 직접 깬 것으로 보지 않는다
  const timeBonusMs =
    hit.broken && hit.broken.gained > 0 && chainBlocks === 0 ? rollOreTimeBonus(rng) : 0;
  addTime(run, timeBonusMs);
  if (hit.broken) {
    const { kind } = hit.broken;
    if (kind === 'diamond') run.hasDiamond = true;
    meetEnemy(run, rng);
    if (isSpecial(kind)) special = applySpecial(run, kind);
    // 연쇄 파쇄와 특수 블록이 겹치면 더 긴 쪽만큼 내려간다
    const distance = Math.max(chainBlocks, isSpecial(kind) ? getFallMeters(kind) : 0);
    fall(run, startDepth + distance, tier, rng);
  }
  const gained = getGained(before, run.materials);
  const fallen = run.depth - startDepth;
  return { ...hit, critical, feverStarted, chainBlocks, special, fallen, gained, timeBonusMs };
}

function getFallMeters(kind: SpecialKind): number {
  return kind === 'water' ? 0 : RULES_V2.specialBlocks[kind].fallMeters;
}

function applySpecial(run: RunState, kind: SpecialKind): SpecialEffect {
  if (kind === 'tnt') return { kind };
  if (kind === 'water') {
    return { kind, healed: heal(run, RULES_V2.specialBlocks.water.heal) };
  }
  const damage = getDamageTaken(RULES_V2.specialBlocks.lava.damage, run.gear.armor.tier);
  run.hp = Math.max(0, run.hp - damage);
  const { armorWear } = RULES_V2.specialBlocks.lava;
  return { kind, damage, armorWear: wearGear(run.gear, 'armor', armorWear) };
}

/** 한 칸씩 내려가며 목표 깊이까지 간다. 빌런을 만나거나 다이아몬드 블록이 있으면 멈춘다 */
function fall(run: RunState, targetDepth: number, tier: GearTier, rng: Rng): void {
  while (
    run.depth < targetDepth &&
    !run.enemy &&
    run.block.kind !== 'diamond' &&
    !isOver(run)
  ) {
    passBlock(run, tier, rng);
    meetEnemy(run, rng);
  }
}

/** 체력을 회복하고 실제로 늘어난 양을 돌려준다 */
function heal(run: RunState, amount: number): number {
  const before = run.hp;
  run.hp = Math.min(COMBAT.playerMaxHp, run.hp + amount);
  return run.hp - before;
}

/** 시간을 흘려보내고, 그동안 적이 한 공격을 돌려준다 */
export function tick(run: RunState, elapsedMs: number): EnemyAttack[] {
  const attacks: EnemyAttack[] = [];
  const { enemy } = run;
  if (isOver(run)) return attacks;
  // 남은 시간보다 오래 지났으면 시간이 끝난 순간까지만 흘려보낸다
  const passedMs = Math.min(elapsedMs, run.timeLeftMs);
  run.timeLeftMs -= passedMs;
  run.playMs += passedMs;
  if (!enemy) {
    // 전투 중에는 피버와 콤보의 시간이 멈춘다
    tickBurst(run, passedMs);
    return attacks;
  }

  enemy.nextAttackMs -= passedMs;
  while (enemy.nextAttackMs <= 0 && run.hp > 0) {
    // 분노해도 이미 시작된 공격은 당기지 않고, 그다음 공격부터 빨라진다
    enemy.nextAttackMs += getAttackInterval(enemy);
    const flame = isFlameNext(enemy);
    const damage = getDamageTaken(getNextAttackPower(enemy), run.gear.armor.tier);
    enemy.attacksDone += 1;
    run.hp = Math.max(0, run.hp - damage);
    attacks.push({ damage, flame, armorWear: wearGear(run.gear, 'armor') });
  }
  return attacks;
}

/** 새 깊이에 도착했을 때 적이 있으면 전투를 시작한다 */
function meetEnemy(run: RunState, rng: Rng): void {
  const kind = getEnemyKindAt(run.depth, run.nextEnemyDepth, rng);
  if (!kind) return;
  run.enemy = createEnemy(kind, run.depth);
  if (run.depth === run.nextEnemyDepth) {
    run.nextEnemyDepth = rollNextEnemyDepth(run.depth, rng);
  }
}

function attackEnemy(run: RunState, enemy: Enemy, rng: Rng): TapResult {
  const critical = rollCritical(rng, isOverdrive(run.gear, 'sword'));
  const damage =
    getSwordAttack(run.gear.sword.tier) * getOverdriveMultiplier(run.gear, 'sword') * critical;
  const swordWear = wearGear(run.gear, 'sword');
  return { type: 'attack', damage, critical, swordWear, ...damageEnemy(run, enemy, damage) };
}

/** 적의 체력을 깎고, 쓰러뜨렸으면 보상을 준다 */
function damageEnemy(
  run: RunState,
  enemy: Enemy,
  damage: number,
): { readonly enraged: boolean; readonly defeated: Defeated | null } {
  const wasEnraged = isEnraged(enemy);
  enemy.hp = Math.max(0, enemy.hp - damage);
  if (enemy.hp > 0) return { enraged: !wasEnraged && isEnraged(enemy), defeated: null };

  const healed = heal(run, getHealOnKill(enemy.kind));
  const timeBonusMs = getKillTimeBonus(enemy.kind);
  addTime(run, timeBonusMs);
  run.enemy = null;
  // 1,000m의 용을 이겨야 다이아몬드 블록이 나온다
  if (run.depth === DIAMOND.depth) run.block = createDiamondBlock();
  return { enraged: false, defeated: { kind: enemy.kind, healed, timeBonusMs } };
}
