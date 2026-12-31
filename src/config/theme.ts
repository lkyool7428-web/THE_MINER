import type { LayerId, Material } from './balance';

// 화면 표시용 값(색, 위치, 연출 시간). 게임 규칙 수치는 balance.ts에 둔다.

/** 고해상도 화면에서 흐려지지 않게 기준 해상도의 몇 배로 그릴지 */
export const RENDER_SCALE = 3;

export const FONT_FAMILY =
  '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

export const COLORS = {
  shaft: 0x2b1d14,
  hud: 0x1b1410,
  hpBack: 0x1b1410,
  hpFill: 0x80ed99,
  button: 0x2f80ed,
  buttonPressed: 0x1c5fb8,
  buttonDisabled: 0x4a4038,
  panel: 0x2b1d14,
  panelEdge: 0x8a6a50,
  dim: 0x000000,
  hpLow: 0xff5a4f,
  playerHp: 0xc93a3a,
  fever: 0xe8702a,
  feverActive: 0xff2e4d,
  /** 무리한 채굴로 달아오른 곡괭이, 임계 돌파의 빛, 용의 화염 */
  heated: 0xff3b1f,
  overdrive: 0xffb020,
  flame: 0xff7a1a,
  rage: 0xff1f3d,
  /** 화석 공룡의 갈비뼈 안쪽에서 새어 나오는 빛 */
  fossilGlow: 0xff2a10,
  skillReady: 0xffd166,
  heal: 0x80ed99,
  healLight: 0xd8ffe2,
  boneShard: 0xe0d2ae,
  boneShardDark: 0x8a7350,
  lampLight: 0xffe296,
  enemyShard: 0xc23a40,
  enemyShardDark: 0x5e1a24,
  tnt: 0xe03131,
  water: 0x4dabf7,
  waterLight: 0xd0ebff,
  lava: 0xff6b00,
  lavaLight: 0xffe066,
  subFlag: 0xd8c7b8,
  bestLine: 0x80ed99,
  bestText: '#80ed99',
  diamond: 0x3fa9ff,
  diamondLight: 0xa8dcff,
  text: '#ffffff',
  subText: '#d8c7b8',
  warnText: '#ffd166',
  dangerText: '#ff8a80',
  healText: '#80ed99',
  timeLowText: '#ff4d4d',
  criticalText: '#ffd43b',
  feverText: '#ff9f43',
  overdriveText: '#ffb020',
  flameText: '#ff9f43',
  diamondText: '#a8dcff',
  disabledText: '#b5a99e',
} as const;

export interface LayerLook {
  /** 층의 끝에 가까워질수록 바위에 섞이는 색 */
  readonly tintTo: number;
  /** 튀는 파편의 색 */
  readonly shards: readonly number[];
  /** 아래에서 올라오는 빛의 세기 (0~1) */
  readonly glow: number;
  /** 층 이름의 색 */
  readonly nameColor: string;
}

export const LAYER_LOOKS: Readonly<Record<LayerId, LayerLook>> = {
  crust: { tintTo: 0xe8a48c, shards: [0x9a6a45, 0x6d5140, 0xb98a62], glow: 0, nameColor: '#f3cfa4' },
  mantle: { tintTo: 0xffb894, shards: [0x74463f, 0x4f302d, 0xff7a22], glow: 0.25, nameColor: '#ff8a5c' },
  outerCore: { tintTo: 0xe89a94, shards: [0xd9621a, 0x8a2f0a, 0xffa04a], glow: 0.45, nameColor: '#ffb454' },
  innerCore: { tintTo: 0xff9c8c, shards: [0xb0697a, 0x7c3a4c, 0xffe0a8], glow: 0.5, nameColor: '#fff1dc' },
};

/** 마지막 층을 끝까지 내려갔을 때의 빛 */
export const MAX_GLOW = 0.65;

/** 바위 틈의 마그마와 녹은 금속이 흐르는 움직임 */
export const ROCK_LIGHT = {
  frames: 10,
  frameMs: 130,
  /** 그림의 선명도. 번지는 빛이라 낮아도 된다 */
  density: 1.5,
  /** 자리마다 다른 밝기. 광석이 있는 가운데 줄은 광석보다 튀지 않게 한다 */
  alpha: { center: 0.5, side: 0.85, wall: 0.45, shaft: 0.25 },
} as const;

/** 층이 바뀔 때 크게 나오는 이름. 적의 모습과 알림을 가리지 않는 높이에 둔다 */
export const LAYER_BANNER = {
  y: 420,
  size: 58,
  depthY: 468,
  depthSize: 18,
  startScale: 1.35,
  inMs: 260,
  holdMs: 1100,
  outMs: 600,
} as const;

/** 그림에 곱하는 밝기. 빛이 닿지 않는 곳일수록 어둡다 */
export const SHADE = {
  side: 0xa89c94,
  wall: 0x55504c,
  shaft: 0x4a423e,
  /** 가운데 줄에서 한 칸 내려갈 때마다 어두워지는 정도 */
  perRow: 0.05,
  /** 땅 위의 햇빛이 다 사라지는 깊이(칸)와, 땅 위에서의 어둠 */
  daylightRows: 5,
  surfaceDarkness: 0.35,
} as const;

/** 핵의 빛은 숨 쉬듯 천천히 밝아졌다 어두워진다 */
export const GLOW = { color: 0xff5a1f, height: 300, breath: 0.12, breathMs: 3200 } as const;

export const MATERIAL_COLORS: Readonly<Record<Material, number>> = {
  stone: 0x9aa0a6,
  silver: 0xe3ebf3,
  gold: 0xffc21a,
};

export const HUD = {
  height: 110,
  /** 지금 있는 층의 이름 */
  layerX: 25,
  layerSize: 15,
  depthX: 104,
  depthY: 21,
  materialY: 52,
  hpBar: { y: 76, width: 320, height: 18 },
  diamondGap: 24,
  diamondScale: 0.24,
  materialGap: 100,
  iconSize: 22,
  iconToText: 16,
} as const;

export const TIMER = {
  x: 250,
  y: 21,
  size: 36,
  blinkMs: 250,
  blinkAlpha: 0.55,
  bonusX: 326,
  bonusY: 30,
  bonusRise: 18,
  bonusMs: 1100,
  bonusSize: 20,
  bounceScale: 1.25,
  bounceMs: 260,
} as const;

export const WORLD = {
  /** 캐는 블록과 미리 보이는 5칸이 장비 표시줄 위까지 꼭 맞게 들어가는 크기 */
  blockSize: 56,
  /** 플레이어가 서 있는 높이. 캐는 블록의 윗면 */
  groundY: 208,
  minerScale: 0.85,
  blockBarInset: 5,
  blockBarHeight: 5,
  scrollMs: 110,
  hitMs: 70,
  hitOffset: 5,
  swingAngle: 78,
  swingMs: 190,
  /** 한 번에 여러 칸 내려갈 때 한 칸마다 더해지는 시간 */
  fallMsPerRow: 45,
  damageX: 246,
  damageY: 236,
  damageRise: 26,
  damageMs: 420,
  popupMs: 800,
  popupRise: 28,
  popupX: 270,
  popupY: 176,
} as const;

/** 곡괭이가 칸 가운데를 찍도록 광부를 조금 왼쪽에 세운다 */
export const MINER = { x: 172, lampGlow: 64, toolGlow: 58 } as const;

/** 처음 화면의 광부. y는 발이 닿는 높이다 */
export const TITLE_MINER = {
  x: 172,
  y: 278,
  scale: 1.9,
} as const;

/** 은과 금이 반짝이는 주기 */
export const SPARKLE = { everyMs: 1900, ms: 520, stepMs: 620, size: 20 } as const;

/** 화면 아래쪽의 장비 상태와 제작 버튼 */
export const GEAR_BAR = {
  top: 544,
  firstX: 48,
  gap: 88,
  nameY: 554,
  barY: 567,
  barWidth: 72,
  barHeight: 6,
  valueY: 579,
  /** 장비마다 하나씩 있는 즉시 수리 버튼 */
  repair: { y: 613, width: 82, height: 50, fontSize: 13 },
  button: { x: 312, y: 592, width: 76, height: 64 },
} as const;

/** 바로 다음 목표를 보여주는 줄. 피버 게이지 바로 아래에 둔다 */
export const GOAL_BAR = { y: 121, height: 20, size: 13, padding: 8, alpha: 0.78 } as const;

/** 목표를 넘어선 순간의 문구. 적과 층 이름을 가리지 않는 높이에 둔다 */
export const GOAL_CHEER = { y: 376, rise: 26, ms: 1900, size: 30, shards: 26, shardSize: 8 } as const;

/** 땅속의 깃발과 기록선. 세로 위치는 그 깊이의 바닥을 기준으로 잰다 */
export const GOAL_MARKER = {
  poleX: 216,
  poleHeight: 48,
  poleColor: 0xe8d9c5,
  flagWidth: 138,
  flagHeight: 19,
  flagGap: 1,
  notch: 7,
  padding: 6,
  textSize: 12,
  textColor: '#1b1410',
  /** 1위부터 금, 은, 동 */
  rankColors: [0xffc21a, 0xe3ebf3, 0xe09a5f],
  dash: 10,
  dashGap: 7,
  lineHeight: 3,
  lineLabelX: 8,
  /** 떨어지는 동안에도 보이도록 화면보다 넉넉하게 그린다 */
  rowsAbove: 14,
  rowsBelow: 7,
} as const;

export const NOTICE = { y: 144, rise: 8, ms: 1800 } as const;

export const ENEMY = {
  scale: 0.8,
  y: 258,
  caveWidth: 380,
  caveHeight: 230,
  barY: 318,
  barWidth: 200,
  barHeight: 10,
  labelY: 339,
  warningX: 100,
  warningY: 176,
  glowWidth: 230,
  glowHeight: 120,
  damageX: 300,
  damageY: 236,
  damageRise: 30,
  damageMs: 400,
  hurtOffset: 7,
  hurtMs: 170,
  flashMs: 60,
  lungeOffset: 44,
  lungeMs: 300,
  /** 예고 자세를 다 잡기까지 */
  windupMs: 130,
  deathMs: 800,
  rageAlpha: 0.75,
  rageSpeed: 2.3,
  /** 용의 화염이 광부 쪽으로 뿜어지는 시간 */
  flameMs: 560,
  flamePuffs: 18,
} as const;

/** 화면 오른쪽의 스킬 버튼. x와 y는 버튼 가운데, 나머지는 버튼 가운데를 기준으로 잰다 */
export const SKILL_BAR = {
  x: 324,
  firstY: 366,
  gap: 68,
  width: 68,
  height: 62,
  backAlpha: 0.88,
  disabledAlpha: 0.42,
  iconX: -15,
  iconY: -7,
  iconSize: 32,
  nameY: 21,
  nameSize: 11,
  costX: 9,
  costGap: 18,
  costSize: 12,
  oreSize: 13,
  oreToText: 15,
  shadeWidth: 34,
  shadeAlpha: 0.6,
  secondsSize: 22,
} as const;

/** 스킬을 쓸 때의 연출 */
export const SKILL_EFFECT = {
  drill: { spins: 4, spinMs: 560, shards: 40, shardSize: 9 },
  heal: { ms: 650, size: 150, shards: 12 },
  slash: { ms: 320, size: 250, textSize: 40, angle: 26 },
} as const;

/** intensity는 화면 크기에 대한 비율. 일반 타격 < 크리티컬 < 연쇄 파쇄 < 용암 < 화염 < TNT 순으로 세다 */
export const SHAKE = {
  hit: { ms: 50, intensity: 0.0016 },
  enemy: { ms: 140, intensity: 0.008 },
  flame: { ms: 240, intensity: 0.014 },
  critical: { ms: 90, intensity: 0.004 },
  chain: { ms: 160, intensity: 0.008 },
  drill: { ms: 480, intensity: 0.009 },
  slash: { ms: 200, intensity: 0.011 },
  lava: { ms: 200, intensity: 0.011 },
  tnt: { ms: 340, intensity: 0.02 },
} as const;

export const DAMAGE_TEXT = {
  size: 15,
  /** 크리티컬 배율에 따른 글자 크기 */
  criticalSizes: { 2: 30, 3: 38, 4: 47, 5: 58 } as Readonly<Record<number, number>>,
  criticalMs: 750,
} as const;

/** gravity와 speed는 1초 기준 */
export const SHARDS = {
  poolSize: 90,
  size: 6,
  speed: 190,
  gravity: 620,
  ms: 560,
  counts: { hit: 3, broken: 8, perCritical: 4, tnt: 34, gearBroken: 14, enemyHurt: 4, enemyDefeated: 28 },
} as const;

/** 설정에서 줄이기를 켰을 때 */
export const REDUCED = { shake: 0.2, feverTintAlpha: 0.2, flameAlpha: 0.5 } as const;

/** TNT와 용암이 터질 때 화면이 번쩍이는 정도 */
export const FLASH = { tnt: 0.42, lava: 0.25, ms: 220 } as const;

/** 그림을 그리는 동안의 화면. budgetMs만큼 그리고 한 번씩 화면을 갱신한다 */
export const LOADING = { budgetMs: 24, barWidth: 200, barHeight: 10 } as const;

export const SETTINGS_WINDOW = {
  top: 130,
  width: 320,
  height: 376,
  titleY: 162,
  firstRowY: 218,
  rowGap: 58,
  labelX: 40,
  toggle: { x: 284, width: 84, height: 44 },
  /** 음량 줄이기와 키우기 버튼, 그 사이의 숫자 */
  volume: { downX: 126, valueX: 170, upX: 214, size: 44 },
  close: { y: 466, width: 140, height: 48 },
} as const;

/** 첫 판에만 나오는 안내 */
export const GUIDE_WINDOW = {
  top: 64,
  width: 336,
  height: 512,
  titleY: 98,
  firstRowY: 146,
  rowGap: 92,
  iconX: 46,
  iconSize: 48,
  textX: 82,
  button: { x: 180, y: 534, width: 220, height: 56 },
} as const;

export const BURST = {
  bar: { y: 97, width: 320, height: 14 },
  combo: { x: 62, y: 148, showFrom: 2 },
  tintAlpha: 0.42,
  frameWidth: 5,
} as const;

export const RESULT = {
  /** 쓰러진 뒤 결과 화면이 열리기까지 */
  openDelayMs: 900,
  buttonDelayMs: 700,
} as const;

export const RANKING_VIEW = {
  rowsPerPage: 10,
  firstRowY: 88,
  rowGap: 43,
  pagerY: 536,
  rankX: 26,
  nameX: 50,
  nameWidth: 158,
  diamondX: 224,
  depthX: 304,
  timeX: 350,
} as const;

export const CRAFT_WINDOW = {
  dimAlpha: 0.65,
  top: 36,
  width: 344,
  height: 568,
  titleY: 62,
  materialsY: 94,
  firstRowY: 124,
  rowGap: 132,
  cell: { offsetY: 60, width: 106, height: 86, gap: 112, fontSize: 13 },
  settings: { x: 104, y: 562, width: 140, height: 52 },
  close: { x: 256, y: 562, width: 140, height: 52 },
} as const;
