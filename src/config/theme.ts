import type { Material } from './balance';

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
  diamond: 0x3fa9ff,
  diamondLight: 0xa8dcff,
  skin: 0xf2c9a1,
  helmet: 0xffc93c,
  clothes: 0x3d6cb9,
  pants: 0x26406e,
  wood: 0xa9713c,
  pickHead: 0xc69c6d,
  text: '#ffffff',
  subText: '#d8c7b8',
  warnText: '#ffd166',
} as const;

export const MATERIAL_COLORS: Readonly<Record<Material, number>> = {
  stone: 0x9aa0a6,
  silver: 0xe3ebf3,
  gold: 0xffc21a,
};

export const HUD = {
  height: 104,
  depthY: 32,
  materialY: 78,
  materialGap: 100,
  iconSize: 16,
  iconToText: 16,
} as const;

export const WORLD = {
  blockSize: 96,
  /** 플레이어가 서 있는 높이. 캐는 블록의 윗면 */
  groundY: 380,
  scrollMs: 110,
  hitMs: 70,
  hitOffset: 5,
  swingAngle: 55,
  popupMs: 800,
  popupRise: 50,
  popupY: 270,
} as const;
