import { Painter, type Material, type Part } from './painter';
import { box, ellipse, limb } from './shapes';

// 좌표는 두 발 사이가 (0, 0)이고 위로 갈수록 y가 작아진다. 오른쪽을 비스듬히 본다.

/** 그림마다 담는 영역 [왼쪽, 위, 너비, 높이] */
export const MINER_FRAME = { left: -26, top: -94, width: 52, height: 98 } as const;
export const ARM_FRAME = { left: -18, top: -60, width: 50, height: 40 } as const;
export const TOOL_FRAME = { left: -25, top: -50, width: 50, height: 66 } as const;

/** 팔이 돌아가는 어깨, 곡괭이를 쥔 손, 쥔 각도 */
export const SHOULDER = { x: 0, y: -43 } as const;
export const GRIP = { x: 17, y: -35 } as const;
export const GRIP_ANGLE = 32;
/** 헬멧 조명의 자리 */
export const LAMP = { x: 11, y: -75 } as const;

const CLOTH = { bump: 0.2, bumpScale: 0.8, mottle: 0.2, mottleScale: 0.3 } as const;
const SKIN: Material = { color: 0xf0b98d, mottle: 0.06, gloss: 0.08, sharpness: 12 };
const HAIR: Material = { color: 0x4a2c1a, bump: 0.7, bumpScale: 0.9, grain: [2, 0.4] };
const SHIRT: Material = { color: 0xc4472f, ...CLOTH };
const SHIRT_FAR: Material = { color: 0x8f3324, ...CLOTH };
const DENIM: Material = { color: 0x3f68a3, ...CLOTH };
const DENIM_FAR: Material = { color: 0x2d4c7a, ...CLOTH };
export const LEATHER: Material = { color: 0x7a4a28, mottle: 0.3, mottleScale: 0.3, bump: 0.12, gloss: 0.22, sharpness: 14 };
const LEATHER_FAR: Material = { ...LEATHER, color: 0x573319 };
const GLOVE: Material = { color: 0xc9964f, mottle: 0.2, bump: 0.12, gloss: 0.1, sharpness: 12 };
const GLOVE_FAR: Material = { ...GLOVE, color: 0x96703b };
const SOLE: Material = { color: 0x2b1d15 };
const BRASS: Material = {
  color: 0xe0a83a,
  metal: [0x5a3608, 0xa86f18, 0xe0a83a, 0xffe08a],
  gloss: 0.5,
};
const HELMET: Material = {
  color: 0xf5b21c,
  mottle: 0.12,
  mottleScale: 0.3,
  bump: 0.12,
  gloss: 0.6,
  sharpness: 38,
};
export const LAMP_RIM: Material = { color: 0x777777, metal: [0x222831, 0x5b6673, 0xa3afbb, 0xeef3f7], gloss: 0.4 };
export const LAMP_LENS: Material = { color: 0xfff6c4, emission: 0.92 };
const EYE: Material = { color: 0xffffff, emission: 0.6 };
const DARK: Material = { color: 0x24150e, emission: 0.5 };
export const WOOD: Material = {
  color: 0xa8713d,
  mottle: 0.45,
  mottleScale: 0.35,
  bump: 0.45,
  bumpScale: 0.6,
  grain: [2.4, 0.22],
  gloss: 0.08,
  sharpness: 14,
};
export const ROPE: Material = { color: 0xd9c08c, bump: 0.8, bumpScale: 1.2, grain: [0.6, 2] };

export const LINE = { outline: 0.9, shadow: 2.2 } as const;

const DOME = ellipse(1.4, -67, 13.6, 14.6, HELMET, { outline: 0.9 });
/** 챙 아래를 잘라 낸 둥근 모자 */
const HELMET_DOME: Part = {
  ...DOME,
  shape: (x, y) => Math.min(DOME.shape(x, y), -66 - y),
  height: (x, y) => 13 * Math.sqrt(Math.max(0, 1 - ((x - 1.4) / 14) ** 2 - ((y + 67) / 15) ** 2)),
};

function boot(x: number, material: Material): readonly Part[] {
  return [
    limb([x, -12], [x, -5], 4.9, 5, material, LINE),
    box(x + 2.6, -3.9, 7.2, 3.7, 3.4, material, LINE),
    box(x + 2.6, -0.8, 7.6, 1.2, 0.9, SOLE),
    limb([x - 4.4, -12.6], [x + 4.6, -12.6], 1.5, 1.5, material, { shadow: 1 }),
  ];
}

/** 팔과 도구를 뺀 몸. 휘두르는 동안에도 움직이지 않는다 */
export function paintMinerBody(density: number): HTMLCanvasElement {
  const { left, top, width, height } = MINER_FRAME;
  return new Painter(left, top, width, height, density, 23)
    .add(
      // 다리와 장화
      limb([5, -27], [7.5, -11], 6, 5, DENIM_FAR, LINE),
      ...boot(7.5, LEATHER_FAR),
      limb([-5, -27], [-7.5, -11], 6.4, 5.4, DENIM, LINE),
      ...boot(-7.5, LEATHER),
      // 몸통과 멜빵바지
      box(0, -38.5, 12.4, 13.5, 9, SHIRT, LINE),
      box(0.4, -29.5, 12.2, 7.6, 5.5, DENIM, { ...LINE, round: 7 }),
      box(3, -38, 7.8, 6.6, 2, DENIM, { ...LINE, round: 3 }),
      limb([-3.6, -43], [-7.4, -50], 1.7, 1.7, DENIM, { shadow: 1.4 }),
      limb([9, -43], [8.6, -50], 1.6, 1.6, DENIM, { shadow: 1.4 }),
      ellipse(-3.4, -42.4, 1.4, 1.4, BRASS, { shadow: 0.8 }),
      ellipse(9, -42.4, 1.3, 1.3, BRASS, { shadow: 0.8 }),
      box(3.4, -36.4, 4.2, 2.9, 0.9, DENIM, { shadow: 1, round: 1.2 }),
      limb([-11.4, -28.4], [12.2, -28.4], 1.9, 1.9, LEATHER, { shadow: 1.6 }),
      box(3.4, -28.4, 2.6, 2.4, 0.8, BRASS, { shadow: 1, round: 1 }),
      box(-8.4, -24.8, 3.7, 4.1, 1.6, LEATHER, { ...LINE, round: 2.4 }),
      // 머리
      ellipse(-3.4, -59, 9.6, 9.4, HAIR, LINE),
      ellipse(2.4, -60.4, 11.2, 10.6, SKIN, LINE),
      limb([-6, -51.6], [9.4, -50.8], 3, 2.7, { ...SHIRT, color: 0xe9d9b6 }, LINE),
      ellipse(-6.2, -59.6, 2.6, 3.2, SKIN, { outline: 0.8, shadow: 1 }),
      ellipse(3.4, -60.8, 2.7, 3.3, EYE, { outline: 0.6 }),
      ellipse(10.2, -60.8, 2.2, 3.2, EYE, { outline: 0.6 }),
      ellipse(4.5, -60.5, 1.5, 2.1, DARK),
      ellipse(10.9, -60.5, 1.3, 2.1, DARK),
      ellipse(4.9, -61.3, 0.6, 0.7, EYE),
      ellipse(11.2, -61.3, 0.5, 0.7, EYE),
      ellipse(8.4, -57, 2.4, 1.8, { ...SKIN, color: 0xe89f78 }, { shadow: 0.8 }),
      limb([4.6, -53.9], [9.4, -54.2], 0.6, 0.5, { color: 0x7a3a26, emission: 0.5 }),
      // 헬멧과 조명
      HELMET_DOME,
      limb([-3, -79.6], [-5.4, -69], 1.1, 1.6, HELMET, { shadow: 0.8 }),
      limb([-12.6, -67.4], [17, -66.6], 2.3, 2.1, HELMET, LINE),
      ellipse(LAMP.x, LAMP.y, 4.6, 4.9, LAMP_RIM, LINE),
      ellipse(LAMP.x + 0.5, LAMP.y, 3.1, 3.4, LAMP_LENS),
    )
    .toCanvas();
}

/** 도구를 쥔 가까운 쪽 팔 */
export function paintNearArm(density: number): HTMLCanvasElement {
  const { left, top, width, height } = ARM_FRAME;
  return new Painter(left, top, width, height, density, 29)
    .add(
      limb([4, -31.5], [13, -34.4], 4, 3.5, SHIRT, LINE),
      limb([-6.4, -44], [3, -32.4], 5.6, 4.6, SHIRT, LINE),
      limb([10.6, -33.6], [13.4, -34.4], 4, 4, GLOVE, LINE),
      ellipse(GRIP.x, GRIP.y, 4.6, 4.3, GLOVE, LINE),
      limb([16.4, -37.6], [20.4, -36], 1.3, 1.2, GLOVE, { shadow: 0.8 }),
      limb([16.2, -34.8], [20.8, -33.4], 1.3, 1.2, GLOVE, { shadow: 0.8 }),
    )
    .toCanvas();
}

/** 곡괭이 자루를 받치는 먼 쪽 팔. 몸 뒤에 그린다 */
export function paintFarArm(density: number): HTMLCanvasElement {
  const { left, top, width, height } = ARM_FRAME;
  return new Painter(left, top, width, height, density, 31)
    .add(
      limb([8, -45], [15.4, -40.6], 5, 4, SHIRT_FAR, LINE),
      limb([15.4, -40.6], [21, -45], 3.8, 3.4, SHIRT_FAR, LINE),
      ellipse(22.6, -45.6, 4, 3.8, GLOVE_FAR, LINE),
    )
    .toCanvas();
}
