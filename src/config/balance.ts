// 게임의 모든 수치. GAME_DESIGN.md와 항상 함께 고친다.
// 장비, 전투, 랭킹 수치는 이후 단계에서 사용한다.

export type Material = 'stone' | 'silver' | 'gold';
export type GearTier = 'basic' | 'stone' | 'silver' | 'gold';

/** 낮은 등급부터 순서대로 */
export const GEAR_TIERS: readonly GearTier[] = ['basic', 'stone', 'silver', 'gold'];

// ── 입력과 화면 (CLAUDE.md) ─────────────────────
export const INPUT = {
  maxTapsPerWindow: 15,
  windowMs: 1000,
} as const;

/** 화면이 멈췄다 돌아왔을 때 한 번에 흘려보낼 최대 시간. 다른 앱에 다녀온 사이 공격받지 않게 한다 */
export const MAX_FRAME_MS = 250;

export const SCREEN = {
  width: 360,
  height: 640,
  minButtonSize: 44,
} as const;

// ── 1장. 핵심 흐름 ──────────────────────────────
export const SCORE_PER_METER = 1;

// ── 2장. 채굴 ───────────────────────────────────
export const MATERIALS_PER_ORE = 2;

export interface DepthZone {
  /** 이 깊이(m)부터 적용 */
  readonly fromDepth: number;
  readonly blockHp: number;
  /** 구간 시작부터 everyMeters마다 체력이 amount만큼 늘어난다 */
  readonly hpGrowth?: { readonly everyMeters: number; readonly amount: number };
  readonly oreChance: Readonly<Record<Material, number>>;
}

/** 얕은 구간부터 순서대로 */
export const DEPTH_ZONES: readonly [DepthZone, ...DepthZone[]] = [
  { fromDepth: 0, blockHp: 3, oreChance: { stone: 0.25, silver: 0, gold: 0 } },
  { fromDepth: 100, blockHp: 6, oreChance: { stone: 0.2, silver: 0.14, gold: 0 } },
  { fromDepth: 300, blockHp: 12, oreChance: { stone: 0.12, silver: 0.14, gold: 0.1 } },
  { fromDepth: 600, blockHp: 20, oreChance: { stone: 0.1, silver: 0.12, gold: 0.14 } },
  {
    fromDepth: 1000,
    blockHp: 30,
    hpGrowth: { everyMeters: 50, amount: 3 },
    oreChance: { stone: 0.1, silver: 0.12, gold: 0.14 },
  },
];

export const DIAMOND = { depth: 1000, blockHp: 300 } as const;

/** 재료를 얻는 데 필요한 최소 곡괭이 등급 */
export const REQUIRED_PICKAXE: Readonly<Record<Material, GearTier>> = {
  stone: 'basic',
  silver: 'stone',
  gold: 'silver',
};

// ── 3장. 장비 ───────────────────────────────────
/** 내구도 Infinity는 닳지 않음을 뜻한다 */
export const PICKAXES: Readonly<Record<GearTier, { power: number; durability: number }>> = {
  basic: { power: 1, durability: Infinity },
  stone: { power: 2, durability: 200 },
  silver: { power: 4, durability: 400 },
  gold: { power: 7, durability: 800 },
};

export const SWORDS: Readonly<Record<GearTier, { attack: number; durability: number }>> = {
  basic: { attack: 2, durability: Infinity },
  stone: { attack: 5, durability: 80 },
  silver: { attack: 9, durability: 120 },
  gold: { attack: 15, durability: 160 },
};

/** basic은 갑옷 없음. 닳을 갑옷이 없으므로 Infinity로 둔다 */
export const ARMORS: Readonly<
  Record<GearTier, { damageReduction: number; durability: number }>
> = {
  basic: { damageReduction: 0, durability: Infinity },
  stone: { damageReduction: 0.2, durability: 20 },
  silver: { damageReduction: 0.4, durability: 30 },
  gold: { damageReduction: 0.6, durability: 40 },
};

export const CRAFT_COST = { pickaxe: 10, sword: 8, armor: 12 } as const;
export const DURABILITY_LOSS_PER_USE = 1;
export const DURABILITY_WARNING_RATIO = 0.2;

// ── 4장. 전투 ───────────────────────────────────
export const COMBAT = {
  playerMaxHp: 100,
  enemyAttackIntervalMs: 2000,
  enemyAttackWarningMs: 500,
  minDamage: 1,
} as const;

/** 체력과 공격력은 base + perMeter × 깊이 */
export const CENTIPEDE = {
  hp: { base: 50, perMeter: 0.4 },
  attack: { base: 8, perMeter: 0.022 },
  firstDepth: 100,
  interval: { min: 70, max: 130 },
  healOnKill: 30,
  /** 용의 고정 등장 깊이와 겹치면 미루는 거리(m) */
  delayOnDragonDepth: 1,
} as const;

export const DRAGON = {
  hp: { base: 100, perMeter: 0.5 },
  attack: { base: 12, perMeter: 0.018 },
  fixedDepths: [500, 1000],
  /** 이 깊이를 넘으면 등장하는 적이 chance 확률로 용이 된다 */
  randomAfterDepth: 1000,
  randomChance: 0.25,
  healOnKill: 50,
} as const;

// ── 5장. 랭킹 ───────────────────────────────────
export const RANKING = {
  nicknameLength: { min: 2, max: 10 },
  topCount: 100,
  minDepth: 0,
  maxMetersPerSecond: 8,
  /** 다이아 획득 기록은 깊이가 이 값을 넘어야 한다 */
  diamondDepthOver: 1000,
  /** 이보다 오래 걸린 기록은 받지 않는다 (24시간) */
  maxPlayMs: 86_400_000,
  /** 등록 요청 제한. 실제 제한은 supabase/migrations의 submit_score가 한다 */
  rateLimit: { perClient: 10, clientWindowMinutes: 10, total: 120, totalWindowMinutes: 1 },
} as const;
