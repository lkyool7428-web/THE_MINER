import type { GearTier, LayerId, Material } from './balance';

// 화면 표시용 값(색, 위치, 연출 시간). 게임 규칙 수치는 balance.ts에 둔다.

/** 고해상도 화면에서 흐려지지 않게 기준 해상도의 몇 배로 그릴지 */
export const RENDER_SCALE = 3;

export const FONT_FAMILY =
  '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

export const COLORS = {
  sky: 0x8ecae6,
  grass: 0x6a994e,
  soil: 0x6f4e37,
  soilDark: 0x59402d,
  shaft: 0x2b1d14,
  blockEdge: 0x3d2a1c,
  crack: 0x24170f,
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
  heatedCrack: 0xffe066,
  overdrive: 0xffb020,
  flame: 0xff7a1a,
  rage: 0xff1f3d,
  tnt: 0xe03131,
  tntBand: 0xfff3bf,
  water: 0x4dabf7,
  waterLight: 0xd0ebff,
  lava: 0xff6b00,
  lavaLight: 0xffe066,
  diamond: 0x3fa9ff,
  diamondLight: 0xa8dcff,
  skin: 0xf2c9a1,
  helmet: 0xffc93c,
  clothes: 0x3d6cb9,
  pants: 0x26406e,
  wood: 0xa9713c,
  pickHead: 0xc69c6d,
  centipede: 0x8c2f39,
  centipedeLight: 0xd9713c,
  centipedeHead: 0xb23a48,
  centipedeLeg: 0xe09f3e,
  dragon: 0x2d6a4f,
  dragonLight: 0x74c69d,
  dragonWing: 0x1b4332,
  horn: 0xf1e3c6,
  eye: 0xffe066,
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

export interface LayerPalette {
  readonly rock: number;
  /** 자갈, 마그마 줄기, 물결, 결정 면 */
  readonly detail: number;
  readonly edge: number;
  /** 광산 바깥의 벽 */
  readonly wall: number;
  /** 파 내려온 빈 통로 */
  readonly shaft: number;
  /** 아래에서 올라오는 빛의 세기 (0~1) */
  readonly glow: number;
}

/** 광석이 묻히지 않게 바위는 어둡게 두고 틈새와 무늬로 열기를 나타낸다 */
export const LAYER_PALETTES: Readonly<Record<LayerId, LayerPalette>> = {
  crust: {
    rock: 0x6f4e37,
    detail: 0x59402d,
    edge: 0x3d2a1c,
    wall: 0x3d2a1c,
    shaft: 0x2b1d14,
    glow: 0,
  },
  mantle: {
    rock: 0x55302c,
    detail: 0xb8432a,
    edge: 0x2a1311,
    wall: 0x2a1311,
    shaft: 0x1f0d0b,
    glow: 0.25,
  },
  outerCore: {
    rock: 0x8a3114,
    detail: 0xd9651f,
    edge: 0x4a1408,
    wall: 0x4a1408,
    shaft: 0x340f07,
    glow: 0.45,
  },
  innerCore: {
    rock: 0x5e2436,
    detail: 0x8f3b45,
    edge: 0xffd9a0,
    wall: 0x7a2a1c,
    shaft: 0x3f1018,
    glow: 0.6,
  },
};

/** 층의 끝에서 다음 층의 색이 섞이는 최대 비율 */
export const LAYER_BLEND = 0.45;

export const GLOW = { color: 0xff7a1f, height: 260 } as const;

export const MATERIAL_COLORS: Readonly<Record<Material, number>> = {
  stone: 0x9aa0a6,
  silver: 0xe3ebf3,
  gold: 0xffc21a,
};

export const GEAR_COLORS: Readonly<Record<GearTier, number>> = {
  basic: COLORS.pickHead,
  ...MATERIAL_COLORS,
};

export const HUD = {
  height: 110,
  depthX: 104,
  depthY: 21,
  materialY: 52,
  hpBar: { y: 76, width: 320, height: 18 },
  diamondGap: 24,
  diamondScale: 0.24,
  materialGap: 100,
  iconSize: 16,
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
  /** 파지 않는 양옆 칸을 어둡게 하는 정도 */
  sideShade: 0.3,
  blockBarInset: 5,
  blockBarHeight: 5,
  scrollMs: 110,
  hitMs: 70,
  hitOffset: 5,
  swingAngle: 55,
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
  repair: { y: 613, width: 80, height: 46, fontSize: 13 },
  button: { x: 312, y: 592, width: 76, height: 64 },
} as const;

export const NOTICE = { y: 132, rise: 8, ms: 1800 } as const;

export const ENEMY = {
  scale: 0.8,
  holeAlpha: 0.65,
  barY: 306,
  barWidth: 200,
  barHeight: 10,
  labelY: 328,
  warningX: 100,
  warningY: 176,
  glowWidth: 230,
  glowHeight: 120,
  damageX: 300,
  damageY: 236,
  damageRise: 30,
  damageMs: 400,
  hurtOffset: 6,
  hurtMs: 80,
  lungeOffset: 44,
  lungeMs: 220,
  rageAlpha: 0.4,
  /** 용의 화염이 광부 쪽으로 뿜어지는 시간 */
  flameMs: 420,
} as const;

/** intensity는 화면 크기에 대한 비율. 크리티컬 < 연쇄 파쇄 < 용암 < 화염 < TNT 순으로 세다 */
export const SHAKE = {
  enemy: { ms: 140, intensity: 0.008 },
  flame: { ms: 240, intensity: 0.014 },
  critical: { ms: 90, intensity: 0.004 },
  chain: { ms: 160, intensity: 0.008 },
  lava: { ms: 200, intensity: 0.011 },
  tnt: { ms: 340, intensity: 0.02 },
} as const;

export const DAMAGE_TEXT = {
  size: 15,
  /** 크리티컬 배율에 따른 글자 크기 */
  criticalSizes: { 2: 30, 3: 38, 4: 47, 5: 58 } as Readonly<Record<number, number>>,
  criticalMs: 750,
} as const;

export const SHARDS = { poolSize: 60, size: 6, distance: 52, ms: 420 } as const;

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
  close: { y: 562, width: 160, height: 52 },
} as const;
