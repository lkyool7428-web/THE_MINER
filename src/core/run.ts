import { CENTIPEDE, COMBAT, DIAMOND, type GearTier } from '../config/balance';
import {
  createEnemy,
  getDamageTaken,
  getEnemyKindAt,
  getHealOnKill,
  getSwordAttack,
  rollNextEnemyDepth,
  type Enemy,
  type EnemyKind,
} from './combat';
import { createItem, wearGear, type GearSlot, type WearResult } from './gear';
import {
  createDiamondBlock,
  createMiningState,
  hitBlock,
  type HitResult,
  type MiningState,
} from './mining';
import type { Rng } from './rng';

/** 한 판의 전체 상태 */
export interface RunState extends MiningState {
  hp: number;
  /** 제작 창이 열린 시간을 뺀 실제 진행 시간 */
  playMs: number;
  /** 싸우고 있는 적. 없으면 채굴 중 */
  enemy: Enemy | null;
  nextEnemyDepth: number;
  hasDiamond: boolean;
}

/** 시작 상태 지정. 테스트와 개발 모드에서만 쓴다 */
export interface RunSetup {
  readonly depth: number;
  readonly gear: Readonly<Partial<Record<GearSlot, GearTier>>>;
}

export type TapResult =
  | { readonly type: 'mine'; readonly hit: HitResult }
  | {
      readonly type: 'attack';
      readonly damage: number;
      readonly swordWear: WearResult;
      readonly defeated: { readonly kind: EnemyKind; readonly healed: number } | null;
    };

export interface EnemyAttack {
  readonly damage: number;
  readonly armorWear: WearResult;
}

export function createRun(rng: Rng, setup?: RunSetup): RunState {
  const depth = setup?.depth ?? 0;
  const run: RunState = {
    ...createMiningState(rng, depth),
    hp: COMBAT.playerMaxHp,
    playMs: 0,
    enemy: null,
    nextEnemyDepth:
      depth <= CENTIPEDE.firstDepth ? CENTIPEDE.firstDepth : rollNextEnemyDepth(depth, rng),
    hasDiamond: depth > DIAMOND.depth,
  };
  for (const slot of ['pickaxe', 'sword', 'armor'] as const) {
    run.gear[slot] = createItem(slot, setup?.gear[slot] ?? 'basic');
  }
  meetEnemy(run, rng);
  return run;
}

export function isOver(run: RunState): boolean {
  return run.hp <= 0;
}

/** 입력 1회. 적이 있으면 칼로 공격하고, 없으면 땅을 판다. 판이 끝났으면 null */
export function tap(run: RunState, rng: Rng): TapResult | null {
  if (isOver(run)) return null;
  if (run.enemy) return attackEnemy(run, run.enemy);

  const hit = hitBlock(run, rng);
  if (hit.broken) {
    if (hit.broken.kind === 'diamond') run.hasDiamond = true;
    meetEnemy(run, rng);
  }
  return { type: 'mine', hit };
}

/** 시간을 흘려보내고, 그동안 적이 한 공격을 돌려준다 */
export function tick(run: RunState, elapsedMs: number): EnemyAttack[] {
  const attacks: EnemyAttack[] = [];
  const { enemy } = run;
  if (isOver(run)) return attacks;
  run.playMs += elapsedMs;
  if (!enemy) return attacks;

  enemy.nextAttackMs -= elapsedMs;
  while (enemy.nextAttackMs <= 0 && !isOver(run)) {
    enemy.nextAttackMs += COMBAT.enemyAttackIntervalMs;
    const damage = getDamageTaken(enemy.attack, run.gear.armor.tier);
    run.hp = Math.max(0, run.hp - damage);
    attacks.push({ damage, armorWear: wearGear(run.gear, 'armor') });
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

function attackEnemy(run: RunState, enemy: Enemy): TapResult {
  const damage = getSwordAttack(run.gear.sword.tier);
  const swordWear = wearGear(run.gear, 'sword');
  enemy.hp = Math.max(0, enemy.hp - damage);
  if (enemy.hp > 0) return { type: 'attack', damage, swordWear, defeated: null };

  const hpBefore = run.hp;
  run.hp = Math.min(COMBAT.playerMaxHp, run.hp + getHealOnKill(enemy.kind));
  run.enemy = null;
  // 1,000m의 용을 이겨야 다이아몬드 블록이 나온다
  if (run.depth === DIAMOND.depth) run.block = createDiamondBlock();
  return {
    type: 'attack',
    damage,
    swordWear,
    defeated: { kind: enemy.kind, healed: run.hp - hpBefore },
  };
}
