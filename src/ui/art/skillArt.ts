import type { SkillKind } from '../../config/balance';
import type { Frame } from './enemyArt';
import { Painter, type Material, type Part } from './painter';
import { box, limb, polygon } from './shapes';

// 스킬 그림. 버튼의 아이콘과 쓸 때의 연출에 같은 그림을 쓴다.

const STEEL: Material = { color: 0xb8c4d0, metal: [0x3b4650, 0x7e8d9a, 0xdfe8ef, 0xffffff], gloss: 0.4 };
const GROOVE: Material = { color: 0x2c3740 };
const GOLD: Material = { color: 0xffc21a, metal: [0x7a4a08, 0xd99a1c, 0xffe07a, 0xfff6cf], gloss: 0.4 };
const CASE: Material = { color: 0xf2efe6, gloss: 0.25, mottle: 0.06 };
const CROSS: Material = { color: 0xe03131, gloss: 0.3 };
const HANDLE: Material = { color: 0x8a8f96, gloss: 0.3 };
const BLADE: Material = { color: 0xffc21a, emission: 0.85 };
const BLADE_CORE: Material = { color: 0xfff3c0, emission: 1 };

/** 가운데가 두껍고 양 끝이 뾰족한 초승달. offset이 작을수록 얇다 */
function crescent(radius: number, offset: number, material: Material): Part {
  return {
    material,
    round: 4,
    bounds: [-radius, -radius, radius, radius],
    shape: (x, y) => Math.min(radius - Math.hypot(x, y), Math.hypot(x, y - offset) - radius),
  };
}

export const SKILL_ART: Readonly<Record<SkillKind, { frame: Frame; parts: () => readonly Part[] }>> = {
  // 끝이 아래를 향한 드릴 날
  drill: {
    frame: { left: -18, top: -8, width: 36, height: 54 },
    parts: () => [
      box(0, -3, 14, 4, 2, GOLD, { outline: 1 }),
      polygon([[-15, 2], [15, 2], [1.2, 44], [-1.2, 44]], STEEL, { round: 9, outline: 1.1, shadow: 2 }),
      ...[0, 1, 2, 3].map((i) => {
        const half = 13.4 - i * 3.6;
        const y = 6 + i * 9;
        return { ...limb([-half, y], [half - 1.4, y + 5], 1.5, 1.5, GROOVE), clip: true };
      }),
    ],
  },
  heal: {
    frame: { left: -20, top: -20, width: 40, height: 38 },
    parts: () => [
      box(0, -13, 8, 5, 3, HANDLE, { outline: 1 }),
      box(0, 1, 18, 14, 4, CASE, { outline: 1.2, shadow: 2 }),
      box(0, 1, 3.4, 9.6, 1.2, CROSS, { shadow: 1 }),
      box(0, 1, 9.6, 3.4, 1.2, CROSS),
    ],
  },
  // 위로 볼록한 검기
  slash: {
    frame: { left: -46, top: -46, width: 92, height: 62 },
    parts: () => [
      crescent(44, 22, BLADE),
      crescent(41, 11, BLADE_CORE),
    ],
  },
};

export function paintSkill(kind: SkillKind, density: number): HTMLCanvasElement {
  const { frame, parts } = SKILL_ART[kind];
  return new Painter(frame.left, frame.top, frame.width, frame.height, density, 71)
    .add(...parts())
    .toCanvas();
}
