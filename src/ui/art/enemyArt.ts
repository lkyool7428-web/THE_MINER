import type { EnemyKind } from '../../core/combat';
import { Painter, type Material, type Part } from './painter';
import { blob, box, ellipse, limb, polygon, type Point } from './shapes';

// 적은 부분마다 따로 그려 게임에서 움직인다. 좌표는 각 부분이 이어지는 관절이 (0, 0)이다.

export interface Frame {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export type EnemyPart =
  | 'centipede-segment'
  | 'centipede-leg'
  | 'centipede-head'
  | 'centipede-fang'
  | 'dragon-wing'
  | 'dragon-body'
  | 'dragon-head'
  | 'dragon-jaw'
  | 'dino-vertebra'
  | 'dino-ribs'
  | 'dino-arm'
  | 'dino-leg'
  | 'dino-skull'
  | 'dino-jaw'
  | EyePart;
type EyePart = `${EnemyKind}-eyes-${'calm' | 'rage' | 'hurt'}`;

const LINE = { outline: 1.1, shadow: 3 } as const;

const SHELL: Material = { color: 0x9a2b35, mottle: 0.25, mottleScale: 0.12, bump: 0.35, gloss: 0.6, sharpness: 22 };
const SHELL_DARK: Material = { ...SHELL, color: 0x5e1a24, gloss: 0.4 };
const AMBER: Material = { color: 0xe08a2e, mottle: 0.2, gloss: 0.45, sharpness: 18 };
const BONE: Material = { color: 0xeadab8, mottle: 0.2, mottleScale: 0.3, bump: 0.2, gloss: 0.25 };
const SCALE: Material = { color: 0x35795a, mottle: 0.35, mottleScale: 0.16, bump: 1.1, bumpScale: 0.34, gloss: 0.3, sharpness: 16 };
const SCALE_DARK: Material = { ...SCALE, color: 0x22523f };
const BELLY: Material = { color: 0xc4b06a, mottle: 0.2, bump: 0.3, gloss: 0.2 };
const MEMBRANE: Material = { color: 0x9c4a34, mottle: 0.35, mottleScale: 0.08, bump: 0.7, bumpScale: 0.16 };
const MOUTH: Material = { color: 0x5a1018, emission: 0.6 };
const NOSTRIL: Material = { color: 0x10201a, emission: 1 };
const EYE_CALM: Material = { color: 0xffd84a, emission: 0.85 };
const EYE_RAGE: Material = { color: 0xff2a1a, emission: 1 };
const EYE_CORE: Material = { color: 0xfff0c0, emission: 1 };
const PUPIL: Material = { color: 0x160806, emission: 1 };

function eyes(
  mood: 'calm' | 'rage' | 'hurt',
  spots: readonly (readonly [x: number, y: number, rx: number, ry: number])[],
): readonly Part[] {
  return spots.flatMap(([x, y, rx, ry]) => {
    const side = Math.sign(x) || 1;
    if (mood === 'hurt') {
      // 꽉 감은 눈
      return [
        limb([x - rx * side, y - ry * 0.7], [x + rx * 0.6 * side, y], 1.5, 1.3, PUPIL),
        limb([x - rx * side, y + ry * 0.7], [x + rx * 0.6 * side, y], 1.5, 1.3, PUPIL),
      ];
    }
    const rage = mood === 'rage';
    return [
      ellipse(x, y, rx + 1.4, ry + 1.4, PUPIL),
      ellipse(x, y, rx, ry, rage ? EYE_RAGE : EYE_CALM),
      ...(rage
        ? [ellipse(x, y, rx * 0.4, ry * 0.4, EYE_CORE)]
        : [ellipse(x, y, rx * 0.24, ry * 0.86, PUPIL)]),
      // 분노하면 눈썹처럼 내려온 그늘로 사나워 보인다
      ...(rage
        ? [
            polygon(
              [[x - (rx + 3) * side, y + 0.5], [x + (rx + 3) * side, y - ry - 1], [x - (rx + 3) * side, y - ry - 3.5]],
              PUPIL,
            ),
          ]
        : []),
    ];
  });
}

const CENTIPEDE_EYES = [[-9, -5, 4.6, 5], [9, -5, 4.6, 5]] as const;
const DRAGON_EYES = [[-16, -15, 6, 4.8], [16, -15, 6, 4.8]] as const;
const CENTIPEDE_EYE_FRAME: Frame = { left: -20, top: -17, width: 40, height: 24 };
const DRAGON_EYE_FRAME: Frame = { left: -30, top: -29, width: 60, height: 28 };

const DINO_LINE = { outline: 1, shadow: 2.4 } as const;
const FOSSIL: Material = { color: 0xd8c59a, mottle: 0.45, mottleScale: 0.14, bump: 0.7, bumpScale: 0.4, gloss: 0.12 };
const FOSSIL_DARK: Material = { ...FOSSIL, color: 0x8f7a54 };
const TOOTH: Material = { color: 0xf3ead0, mottle: 0.15, gloss: 0.35 };
const HOLLOW: Material = { color: 0x24090a, emission: 1 };
const EMBER: Material = { color: 0xff3a14, emission: 1 };
const EMBER_DIM: Material = { color: 0x8a1a0c, emission: 1 };
const DINO_EYE: Point = [-19, -23];
const DINO_EYE_FRAME: Frame = { left: -31, top: -35, width: 24, height: 22 };

/** 눈동자 없이 눈구멍 안에서 타오르는 붉은 빛 */
function dinoEye(mood: 'calm' | 'rage' | 'hurt'): readonly Part[] {
  const [x, y] = DINO_EYE;
  if (mood === 'hurt') return [ellipse(x, y, 3.4, 1.6, EMBER_DIM)];
  const size = mood === 'rage' ? 6.6 : 4.6;
  return [
    ellipse(x, y, size, size * 0.9, EMBER),
    ellipse(x - 0.6, y, size * 0.45, size * 0.42, EYE_CORE),
  ];
}

function teeth(xs: readonly number[], baseY: number, length: number): readonly Part[] {
  return xs.map((x, i) =>
    polygon([[x - 2.7, baseY], [x + 2.7, baseY], [x + 0.6, baseY + length * (i % 2 ? 0.72 : 1)]], TOOTH, {
      round: 1.8,
      outline: 0.6,
    }),
  );
}

/** 왼쪽을 바라보는 티라노사우루스의 화석. 머리와 턱은 턱관절, 다리와 팔은 몸에 붙는 곳이 (0, 0)이다 */
const DINO_ART = {
  'dino-vertebra': {
    frame: { left: -8, top: -15, width: 16, height: 26 },
    parts: () => [
      limb([0, -3], [2.4, -12.6], 2.6, 1.3, FOSSIL_DARK, { outline: 0.8 }),
      limb([0, 3], [2, 9], 2, 0.9, FOSSIL_DARK, { outline: 0.8 }),
      box(0, 0, 5.6, 4.8, 2.4, FOSSIL, DINO_LINE),
    ],
  },
  // 등뼈, 갈비뼈, 골반. 갈비뼈 사이는 비어 있어 안쪽의 빛이 비친다
  'dino-ribs': {
    frame: { left: -10, top: -20, width: 92, height: 66 },
    parts: () => [
      ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => {
        const x = 4 + i * 7.6;
        const long = 34 - Math.abs(i - 2) * 4.2;
        const curve: readonly Point[] = [[x, 2], [x + 5, long * 0.45], [x + 1.4, long * 0.85], [x - 5, long]];
        return curve.slice(1).map((to, step) =>
          limb(curve[step] ?? to, to, 2.6 - step * 0.45, 2.2 - step * 0.45, FOSSIL, { outline: 0.8, shadow: 1.4 }),
        );
      }),
      limb([1, 35], [22, 31], 2.2, 1.4, FOSSIL_DARK, { outline: 0.8 }),
      // 골반과 아래로 뻗은 두 뼈
      limb([64, 4], [56, 24], 4, 3, FOSSIL_DARK, DINO_LINE),
      limb([68, 4], [76, 22], 3.6, 2, FOSSIL_DARK, DINO_LINE),
      blob([[60, -3, 9], [70, -3, 8]], FOSSIL, { ...DINO_LINE, round: 8 }),
      ellipse(65, 1, 3.4, 3, HOLLOW),
      ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [
        limb([i * 7.6, -3], [i * 7.6 + 2.4, -15 + Math.abs(i - 3)], 2.8, 1.5, FOSSIL_DARK, { outline: 0.8 }),
        box(i * 7.6, 0, 4.6, 4.6, 2.4, FOSSIL, { outline: 0.9, shadow: 1.6 }),
      ]),
    ],
  },
  'dino-arm': {
    frame: { left: -22, top: -5, width: 28, height: 28 },
    parts: () => [
      limb([0, 0], [-3, 9], 2.6, 2, FOSSIL, DINO_LINE),
      limb([-3, 9], [-12, 12], 2, 1.6, FOSSIL, DINO_LINE),
      limb([-12, 12], [-18, 11], 1.4, 0.5, TOOTH, { outline: 0.6 }),
      limb([-12, 12], [-16, 18], 1.4, 0.5, TOOTH, { outline: 0.6 }),
    ],
  },
  'dino-leg': {
    frame: { left: -30, top: -9, width: 46, height: 80 },
    parts: () => [
      limb([0, 0], [-11, 25], 5, 4, FOSSIL, DINO_LINE),
      limb([-11, 25], [5, 45], 4, 2.6, FOSSIL, DINO_LINE),
      limb([-7, 26], [8, 44], 1.8, 1.4, FOSSIL_DARK, { outline: 0.7 }),
      limb([5, 45], [-4, 61], 3.2, 2.8, FOSSIL, DINO_LINE),
      ellipse(-11, 25, 4.8, 4.4, FOSSIL, { outline: 0.9 }),
      ...([[-22, 63], [-14, 66], [5, 66]] as const).flatMap(([x, y]) => [
        limb([-4, 61], [x, y], 2.6, 2, FOSSIL, { outline: 0.8, shadow: 1.2 }),
        limb([x, y], [x + Math.sign(x) * 5, y + 2.4], 1.9, 0.5, TOOTH, { outline: 0.6 }),
      ]),
    ],
  },
  'dino-skull': {
    frame: { left: -82, top: -44, width: 98, height: 62 },
    parts: () => [
      ...teeth([-70, -63.5, -57, -50.5, -44, -37.5, -31, -25], -2, 14),
      polygon(
        [
          [9, -5], [12, -26], [-3, -37], [-21, -38], [-34, -32], [-55, -29],
          [-70, -22], [-77, -11], [-74, -1], [-48, 1], [-24, 0], [-8, 6], [4, 5],
        ],
        FOSSIL,
        { ...DINO_LINE, round: 8 },
      ),
      // 가벼운 머리뼈의 구멍들
      ellipse(DINO_EYE[0], DINO_EYE[1], 8.2, 8, HOLLOW, { outline: 1 }),
      polygon([[-31, -22], [-48, -21], [-53, -9], [-34, -7]], HOLLOW, { round: 3 }),
      ellipse(-67, -16, 4.4, 3.2, HOLLOW),
      ellipse(0, -19, 4.6, 8.4, HOLLOW),
      ellipse(-14, -7, 4.8, 3.6, HOLLOW),
      limb([-36, -33], [-10, -35], 3.4, 2.8, FOSSIL, DINO_LINE),
      limb([-73, -5], [-26, -4], 1.6, 1.6, FOSSIL_DARK, { shadow: 1 }),
    ],
  },
  'dino-jaw': {
    frame: { left: -78, top: -10, width: 90, height: 32 },
    parts: () => [
      ...teeth([-65, -58.5, -52, -45.5, -39, -32.5], 6, -11),
      polygon(
        [[5, -3], [6, 6], [-12, 14], [-40, 14], [-64, 13], [-72, 7], [-69, 3], [-40, 5], [-20, 2]],
        FOSSIL,
        { ...DINO_LINE, round: 5 },
      ),
      ellipse(-13, 7, 5, 2.4, HOLLOW),
    ],
  },
  'dino-eyes-calm': { frame: DINO_EYE_FRAME, parts: () => dinoEye('calm') },
  'dino-eyes-rage': { frame: DINO_EYE_FRAME, parts: () => dinoEye('rage') },
  'dino-eyes-hurt': { frame: DINO_EYE_FRAME, parts: () => dinoEye('hurt') },
} satisfies Partial<Record<EnemyPart, { frame: Frame; parts: () => readonly Part[] }>>;

const WING_TIPS: readonly Point[] = [[112, -42], [104, -10], [88, 20], [58, 34], [22, 30]];

/** 갈래 사이가 안으로 파인 박쥐 날개 */
function wingOutline(): readonly Point[] {
  const edge = WING_TIPS.slice(1).flatMap((tip, i): Point[] => {
    const [px, py] = WING_TIPS[i] ?? tip;
    return [[(px + tip[0]) / 2 - 7, (py + tip[1]) / 2 - 7], tip];
  });
  return [[0, 0], [54, -46], [112, -42], ...edge];
}

export const ENEMY_ART: Readonly<Record<EnemyPart, { frame: Frame; parts: () => readonly Part[] }>> = {
  // 진행 방향이 오른쪽인 몸통 마디
  'centipede-segment': {
    frame: { left: -19, top: -18, width: 38, height: 36 },
    parts: () => [
      ellipse(0, 0, 16, 14.5, SHELL_DARK, LINE),
      ellipse(2, 0, 13.4, 13.4, SHELL, { ...LINE, round: 11 }),
      limb([5, -9.5], [5, 9.5], 1.9, 1.9, AMBER, { round: 2.4, shadow: 1.2 }),
      ellipse(-3.4, -5.4, 2.4, 2, AMBER, { shadow: 1 }),
      ellipse(-3.4, 5.4, 2.4, 2, AMBER, { shadow: 1 }),
    ],
  },
  'centipede-leg': {
    frame: { left: -9, top: -3, width: 18, height: 24 },
    parts: () => [
      limb([0, 0], [-4.6, 9], 2.6, 2.1, AMBER, { outline: 0.8 }),
      limb([-4.6, 9], [2.4, 18.6], 2, 0.6, AMBER, { outline: 0.8, shadow: 1 }),
    ],
  },
  'centipede-head': {
    frame: { left: -40, top: -44, width: 80, height: 70 },
    parts: () => [
      limb([-8, -16], [-20, -32], 1.9, 1.4, AMBER, { outline: 0.6 }),
      limb([-20, -32], [-35, -38], 1.4, 0.5, AMBER, { outline: 0.6 }),
      limb([8, -16], [20, -32], 1.9, 1.4, AMBER, { outline: 0.6 }),
      limb([20, -32], [35, -38], 1.4, 0.5, AMBER, { outline: 0.6 }),
      blob([[0, -3, 18], [-9, 1, 12], [9, 1, 12], [0, 9, 10]], SHELL, { ...LINE, round: 17 }),
      limb([0, -20], [0, -9], 1.6, 0.8, AMBER, { shadow: 1 }),
      ellipse(0, 13, 6.4, 3.6, MOUTH, { outline: 0.8 }),
    ],
  },
  // 오른쪽 턱. 왼쪽은 뒤집어 쓴다
  'centipede-fang': {
    frame: { left: -14, top: -4, width: 22, height: 28 },
    parts: () => [
      limb([0, 0], [4, 10], 4, 3.2, SHELL_DARK, { outline: 0.8 }),
      limb([4, 10], [-8.6, 21], 3.1, 0.6, BONE, LINE),
    ],
  },
  'centipede-eyes-calm': { frame: CENTIPEDE_EYE_FRAME, parts: () => eyes('calm', CENTIPEDE_EYES) },
  'centipede-eyes-rage': { frame: CENTIPEDE_EYE_FRAME, parts: () => eyes('rage', CENTIPEDE_EYES) },
  'centipede-eyes-hurt': { frame: CENTIPEDE_EYE_FRAME, parts: () => eyes('hurt', CENTIPEDE_EYES) },

  // 오른쪽 날개. 어깨가 (0, 0)
  'dragon-wing': {
    frame: { left: -6, top: -56, width: 126, height: 94 },
    parts: () => [
      polygon(wingOutline(), MEMBRANE, { ...LINE, round: 2 }),
      ...WING_TIPS.slice(1, 4).map(([x, y]) =>
        limb([54, -46], [x, y], 2.3, 0.8, SCALE_DARK, { shadow: 2 }),
      ),
      limb([0, 0], [54, -46], 5, 3.4, SCALE, LINE),
      limb([54, -46], [112, -42], 3.2, 1, SCALE, LINE),
      limb([54, -46], [50, -54], 2.2, 0.5, BONE, { outline: 0.6 }),
    ],
  },
  'dragon-body': {
    frame: { left: -46, top: -14, width: 92, height: 62 },
    parts: () => [
      blob([[0, 14, 24], [-14, 20, 17], [14, 20, 17]], SCALE_DARK, { ...LINE, round: 22 }),
      ...[4, 12, 20, 28].map((y) =>
        box(0, y, 14 - Math.abs(y - 16) * 0.2, 4.6, 3.6, BELLY, { shadow: 1.6, outline: 0.7 }),
      ),
      ...[-1, 1].flatMap((side) => [
        limb([side * 26, 20], [side * 33, 33], 7.6, 6.4, SCALE, LINE),
        ...[-6, 0, 6].map((offset) =>
          limb([side * 33 + offset, 36], [side * 33 + offset * 1.3, 44], 2.6, 0.6, BONE, {
            outline: 0.6,
            shadow: 1.4,
          }),
        ),
      ]),
    ],
  },
  'dragon-head': {
    frame: { left: -50, top: -64, width: 100, height: 92 },
    parts: () => [
      ...[-1, 1].flatMap((side) => [
        limb([side * 17, -28], [side * 32, -44], 5.4, 3.6, BONE, LINE),
        limb([side * 32, -44], [side * 31, -61], 3.6, 0.6, BONE, LINE),
        polygon(
          [[side * 24, -18], [side * 46, -28], [side * 40, -16], [side * 45, -6], [side * 26, -4]],
          MEMBRANE,
          { ...LINE, round: 2 },
        ),
      ]),
      blob([[0, -18, 20], [-15, -13, 14], [15, -13, 14], [0, 4, 15], [-7, 10, 9], [7, 10, 9]], SCALE, {
        ...LINE,
        round: 19,
      }),
      ...[-34, -26, -18].map((y, i) =>
        polygon([[-3.6, y + 5], [0, y - 5], [3.6, y + 5]], BONE, { round: 2, shadow: 1.6, outline: 0.6 + i * 0.1 }),
      ),
      ...[-1, 1].flatMap((side) => [
        limb([side * 7, -17], [side * 25, -23], 3.4, 2.8, SCALE_DARK, { shadow: 2 }),
        ellipse(side * 6, 5, 2.4, 1.7, NOSTRIL),
        polygon([[side * 9, 16], [side * 15.4, 13.6], [side * 12.4, 25]], BONE, {
          round: 2,
          outline: 0.6,
          shadow: 1.4,
        }),
        polygon([[side * 2, 18], [side * 6.4, 17.4], [side * 4.4, 23]], BONE, {
          round: 1.6,
          outline: 0.6,
        }),
      ]),
    ],
  },
  // 머리 뒤에 두고 아래로 내려 입을 벌린다
  'dragon-jaw': {
    frame: { left: -22, top: -14, width: 44, height: 42 },
    parts: () => [
      blob([[0, 6, 15], [0, 13, 11]], SCALE_DARK, { ...LINE, round: 12 }),
      ellipse(0, 4, 13, 12.5, MOUTH, { outline: 1 }),
      ellipse(0, 10, 6, 5, { color: 0xc2464e, gloss: 0.3 }, { shadow: 1.4 }),
      ...[-1, 1].map((side) =>
        polygon([[side * 8, 15], [side * 13, 12], [side * 10, 5]], BONE, { round: 1.6, outline: 0.6 }),
      ),
    ],
  },
  'dragon-eyes-calm': { frame: DRAGON_EYE_FRAME, parts: () => eyes('calm', DRAGON_EYES) },
  'dragon-eyes-rage': { frame: DRAGON_EYE_FRAME, parts: () => eyes('rage', DRAGON_EYES) },
  'dragon-eyes-hurt': { frame: DRAGON_EYE_FRAME, parts: () => eyes('hurt', DRAGON_EYES) },
  ...DINO_ART,
};

export function paintEnemyPart(part: EnemyPart, density: number): HTMLCanvasElement {
  const { frame, parts } = ENEMY_ART[part];
  return new Painter(frame.left, frame.top, frame.width, frame.height, density, 61)
    .add(...parts())
    .toCanvas();
}
