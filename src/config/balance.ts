// 게임의 모든 수치. GAME_DESIGN.md와 항상 함께 고친다.
// 8장(6단계)의 수치는 아래 RULES_V2에 모아 두었다. 1~7장과 다르면 8장을 따른다.

export type Material = 'stone' | 'silver' | 'gold';
export type GearTier = 'basic' | 'stone' | 'silver' | 'gold';
export type SkillKind = 'drill' | 'heal' | 'slash';

export const GEAR_MATERIALS: readonly Material[] = ['stone', 'silver', 'gold'];
/** 화면에 놓인 순서. PC에서는 차례로 숫자 1, 2, 3이다 */
export const SKILL_ORDER: readonly SkillKind[] = ['drill', 'heal', 'slash'];

/** 낮은 등급부터 순서대로 */
export const GEAR_TIERS: readonly GearTier[] = ['basic', 'stone', 'silver', 'gold'];

// ── 입력과 화면 (CLAUDE.md) ─────────────────────
export const INPUT = {
  maxTapsPerWindow: 15,
  windowMs: 1000,
  /** 여러 손가락으로 한꺼번에 눌렀을 때 미뤄 두었다가 차례로 때리는 횟수 */
  maxPendingTaps: 4,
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

/** 광산 화면 구성 (8-1). 플레이어는 가운데 줄만 판다 */
export const MINE_VIEW = {
  columns: 5,
  /** 지금 캐는 블록 아래로 미리 보이는 칸 수 */
  previewRows: 5,
} as const;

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

// ── 8-7. 지구의 층 (화면 분위기) ────────────────
export type LayerId = 'crust' | 'mantle' | 'outerCore' | 'innerCore';

export interface Layer {
  readonly id: LayerId;
  readonly name: string;
  readonly fromDepth: number;
}

/** 얕은 층부터 순서대로 */
export const LAYERS: readonly [Layer, ...Layer[]] = [
  { id: 'crust', name: '지각', fromDepth: 0 },
  { id: 'mantle', name: '맨틀', fromDepth: 300 },
  { id: 'outerCore', name: '외핵', fromDepth: 600 },
  { id: 'innerCore', name: '내핵', fromDepth: 1000 },
];

/** 이만큼 내려갈 때마다 색이 한 단계씩 바뀐다 */
export const MOOD_STEP_METERS = 100;

/** 끝이 없는 마지막 층에서 색이 다 바뀌기까지의 거리(m) */
export const LAST_LAYER_MOOD_METERS = 1000;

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

/** 체력과 공격력은 8-5의 RULES_V2.enemies에 있다 */
export const CENTIPEDE = {
  firstDepth: 100,
  interval: { min: 70, max: 130 },
  /** 8-5에서 처치 회복을 없앴다 */
  healOnKill: 0,
  /** 용과 화석 공룡의 고정 등장 깊이와 겹치면 미루는 거리(m) */
  delayOnFixedDepth: 1,
} as const;

export const DRAGON = {
  fixedDepths: [500, 1000],
  /** 이 깊이를 넘으면 등장하는 적이 chance 확률로 용이 된다 */
  randomAfterDepth: 1000,
  randomChance: 0.25,
  healOnKill: 0,
} as const;

/** 8-5. 가장 강한 빌런. 정해진 깊이마다 나온다 */
export const DINO = { firstDepth: 750, everyMeters: 500, healOnKill: 0 } as const;

// ── 5장. 랭킹 ───────────────────────────────────
export const RANKING = {
  nicknameLength: { min: 2, max: 10 },
  topCount: 100,
  minDepth: 0,
  /** 8-9에서 초당 8m를 10m로, 규칙 버전 3에서 12m로 바꿨다 */
  maxMetersPerSecond: 12,
  /** 다이아 획득 기록은 깊이가 이 값을 넘어야 한다 */
  diamondDepthOver: 1000,
  /** 이보다 오래 걸린 기록은 받지 않는다 (24시간) */
  maxPlayMs: 86_400_000,
  /** 등록 요청 제한. 실제 제한은 supabase/migrations의 submit_score가 한다 */
  rateLimit: { perClient: 10, clientWindowMinutes: 10, total: 120, totalWindowMinutes: 1 },
} as const;

// ── 8장. 6단계 확장 규칙 (규칙 버전 4) ──────────
// enabled가 false인 규칙은 아직 게임에 적용하지 않은 것이다.
export const RULES_V2 = {
  version: 4,

  enabled: {
    critical: true,
    fever: true,
    chainBreak: true,
    specialBlocks: true,
    timeLimit: true,
    tierPenalty: true,
    overdrive: true,
    repair: true,
    breakPenalty: true,
    strongEnemies: true,
    gearLook: true,
    layerNamesAndMusic: true,
    rankingFlags: true,
    versionedRanking: true,
    skills: true,
    fossilDino: true,
  },

  // 8-2. 크리티컬, 피버, 연쇄 파쇄
  critical: {
    chance: 0.1,
    /** 크리티컬이 터졌을 때 배율별 확률. 합은 1 */
    multipliers: [
      { multiplier: 2, chance: 0.5 },
      { multiplier: 3, chance: 0.3 },
      { multiplier: 4, chance: 0.15 },
      { multiplier: 5, chance: 0.05 },
    ],
  },
  fever: {
    gaugePerHit: 1,
    gaugeMax: 60,
    durationMs: 5000,
    damageMultiplier: 3,
    /** 연출용. 피해에 다시 곱하지 않는다 */
    swingSpeedMultiplier: 3,
  },
  chainBreak: {
    comboStep: 50,
    /** 50, 100, 150콤보에 깨지는 칸 수(현재 블록 포함). 그 뒤로는 마지막 값을 쓴다 */
    blocksByStep: [3, 5, 7],
    comboTimeoutMs: 1500,
  },
  /** 연쇄 파쇄와 낙하로 지나친 광석에서 얻는 재료 */
  materialsPerPassedOre: 1,

  // 8-3. 특수 블록. 일반 흙이 나올 자리에 chance 확률로 나온다
  specialBlocks: {
    tnt: { fromDepth: 50, chance: 0.015, blastSize: 5, fallMeters: 10 },
    water: { fromDepth: 100, chance: 0.0075, heal: 10 },
    lava: { fromDepth: 300, chance: 0.015, damage: 10, armorWear: 1, fallMeters: 5 },
  },

  // 8-4. 내구도와 도박
  tierPenalty: {
    /** 광석 등급이 곡괭이보다 이만큼 이상 높을 때 적용한다 */
    minTierGap: 2,
    durabilityLoss: 5,
    /** 내구도가 무한인 나무 곡괭이는 대신 힘이 줄어든다 */
    basicPowerMultiplier: 0.5,
  },
  overdrive: {
    maxDurabilityRatio: 0.1,
    damageMultiplier: 2,
    criticalChance: 0.3,
    materialsPerOre: 4,
  },
  repair: {
    cost: { pickaxe: 5, sword: 4, armor: 6 },
    restoreRatio: 0.5,
  },
  /** 부서져 한 등급 내려간 장비에 남는 내구도 비율 */
  brokenGearDurabilityRatio: 0.5,

  // 8-5. 강화된 빌런. 등장 간격은 4장 그대로고 처치 회복은 없다.
  // 체력과 공격력은 base + perMeter × 깊이
  enemies: {
    centipede: {
      hp: { base: 96, perMeter: 0.72 },
      attack: { base: 10, perMeter: 0.026 },
    },
    dragon: {
      hp: { base: 216, perMeter: 0.9 },
      attack: { base: 14, perMeter: 0.02 },
    },
    dino: {
      hp: { base: 260, perMeter: 1 },
      attack: { base: 16, perMeter: 0.022 },
    },
    rage: { belowHpRatio: 0.3, attackIntervalMs: 1500 },
    /** everyAttacks번째 공격마다 불을 뿜는다. 지네는 뿜지 않는다 */
    flames: {
      dragon: { everyAttacks: 3, damageMultiplier: 1.5 },
      dino: { everyAttacks: 2, damageMultiplier: 1.5 },
    },
  },

  // 8-6. 장비 외형. 내구도가 이 비율 이하가 될 때마다 균열이 늘어난다
  gearCrackRatios: [0.5, 0.2],

  // 8-8. 그래픽
  targetFps: 60,

  // 8-9. 랭킹 깃발. 서버의 속도 제한은 RANKING.maxMetersPerSecond에 있다
  ranking: { flagCount: 3 },

  // 8-11. 제한시간
  timeLimit: {
    startMs: 60_000,
    maxMs: 60_000,
    /** 남은 시간이 이 값 이하면 빨갛게 깜빡인다 */
    warningMs: 10_000,
    /** 직접 깬 광석에서 재료를 얻었을 때 */
    oreBonus: { chance: 0.012, ms: 3000 },
    killBonusMs: { centipede: 15_000, dragon: 30_000, dino: 30_000 },
  },

  // 8-12. 스킬. 세 자원을 함께 쓴다
  skills: {
    drill: { cost: { stone: 30, silver: 20, gold: 10 }, cooldownMs: 15_000, blocks: 10 },
    heal: { cost: { stone: 20, silver: 30, gold: 12 }, cooldownMs: 15_000, hp: 20 },
    slash: { cost: { stone: 40, silver: 20, gold: 15 }, cooldownMs: 15_000, maxHpRatio: 0.3 },
  },
} as const;

// ── 8-10. 밸런스 기준 ───────────────────────────
/** 연타 속도별 목표. 내구도 5%에서 수리할 때의 값이다. scripts/balance.mjs가 모의 실행 결과와 비교한다 */
export const BALANCE_TARGETS = [
  { tapsPerSecond: 3, medianDepth: 100, diamondRate: 0 },
  { tapsPerSecond: 5, medianDepth: 296, diamondRate: 0 },
  { tapsPerSecond: 7, medianDepth: 583, diamondRate: 0 },
] as const;

export const BALANCE_CHECK = {
  runs: 2000,
  /** 자동 플레이가 수리하는 내구도 비율. 첫 번째가 기준이고 나머지는 참고용이다 */
  repairRatios: [0.05, 0.1],
  /** 장비를 만들지 않는 판을 잴 때의 연타 속도 */
  bareTapsPerSecond: 7,
  /** 자동 플레이는 적의 남은 체력이 검기 피해의 이 비율을 넘을 때만 검기를 쓴다 */
  slashWorthRatio: 0.8,
} as const;
