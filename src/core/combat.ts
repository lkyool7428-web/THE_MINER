import {
  ARMORS,
  CENTIPEDE,
  COMBAT,
  DRAGON,
  RULES_V2,
  SWORDS,
  type GearTier,
} from '../config/balance';
import type { Rng } from './rng';

export type EnemyKind = 'centipede' | 'dragon';

export interface Enemy {
  readonly kind: EnemyKind;
  readonly maxHp: number;
  readonly attack: number;
  hp: number;
  /** 다음 공격까지 남은 시간 */
  nextAttackMs: number;
  /** 지금까지 한 공격 횟수. 용의 화염 순서를 센다 */
  attacksDone: number;
}

const ENEMIES = { centipede: CENTIPEDE, dragon: DRAGON } as const;
const DRAGON_DEPTHS: readonly number[] = DRAGON.fixedDepths;

export function createEnemy(kind: EnemyKind, depth: number): Enemy {
  const { hp, attack } = RULES_V2.enemies[kind];
  const maxHp = hp.base + hp.perMeter * depth;
  return {
    kind,
    maxHp,
    hp: maxHp,
    attack: attack.base + attack.perMeter * depth,
    nextAttackMs: COMBAT.enemyAttackIntervalMs,
    attacksDone: 0,
  };
}

export function isEnraged(enemy: Enemy): boolean {
  return enemy.hp < enemy.maxHp * RULES_V2.enemies.rage.belowHpRatio;
}

/** 공격을 마친 뒤 다음 공격까지의 간격. 분노하면 짧아진다 */
export function getAttackInterval(enemy: Enemy): number {
  return isEnraged(enemy)
    ? RULES_V2.enemies.rage.attackIntervalMs
    : COMBAT.enemyAttackIntervalMs;
}

/** 다음 공격이 용의 화염인지 */
export function isFlameNext(enemy: Enemy): boolean {
  const { everyAttacks } = RULES_V2.enemies.dragonFlame;
  return enemy.kind === 'dragon' && (enemy.attacksDone + 1) % everyAttacks === 0;
}

/** 갑옷으로 줄이기 전, 다음 공격의 공격력 */
export function getNextAttackPower(enemy: Enemy): number {
  const { damageMultiplier } = RULES_V2.enemies.dragonFlame;
  return enemy.attack * (isFlameNext(enemy) ? damageMultiplier : 1);
}

export function getHealOnKill(kind: EnemyKind): number {
  return ENEMIES[kind].healOnKill;
}

export function getSwordAttack(tier: GearTier): number {
  return SWORDS[tier].attack;
}

/** 갑옷을 적용해 실제로 받는 피해 */
export function getDamageTaken(attack: number, armor: GearTier): number {
  const reduced = Math.round(attack * (1 - ARMORS[armor].damageReduction));
  return Math.max(COMBAT.minDamage, reduced);
}

/** 공격 예고 동작을 보여줄 때인지 */
export function isAttackWarning(enemy: Enemy): boolean {
  return enemy.nextAttackMs <= COMBAT.enemyAttackWarningMs;
}

/** 이전 등장 깊이를 기준으로 다음 등장 깊이를 정한다. 용의 고정 깊이와 겹치면 뒤로 미룬다 */
export function rollNextEnemyDepth(previousDepth: number, rng: Rng): number {
  const { min, max } = CENTIPEDE.interval;
  const depth = previousDepth + min + Math.floor(rng() * (max - min + 1));
  return DRAGON_DEPTHS.includes(depth) ? depth + CENTIPEDE.delayOnDragonDepth : depth;
}

/** 이 깊이에 도착했을 때 만나는 적. 없으면 null */
export function getEnemyKindAt(
  depth: number,
  nextEnemyDepth: number,
  rng: Rng,
): EnemyKind | null {
  if (DRAGON_DEPTHS.includes(depth)) return 'dragon';
  if (depth !== nextEnemyDepth) return null;
  const canBeDragon = depth > DRAGON.randomAfterDepth;
  return canBeDragon && rng() < DRAGON.randomChance ? 'dragon' : 'centipede';
}
