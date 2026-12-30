import type { GearTier, Material as Metal } from '../../config/balance';
import { GOLD, SILVER } from './blockArt';
import {
  ARM_FRAME,
  GRIP,
  LAMP,
  LAMP_LENS,
  LAMP_RIM,
  LEATHER,
  LINE,
  MINER_FRAME,
  ROPE,
  TOOL_FRAME,
  WOOD,
} from './minerArt';
import { Painter, type Material, type Part } from './painter';
import { blob, box, ellipse, limb, line, polygon, type Point } from './shapes';

/** 내구도에 따른 균열 단계. 0은 멀쩡한 상태 */
export const WEAR_STAGES = [0, 1, 2] as const;

const ROUGH_STONE: Material = {
  color: 0x9aa4ad,
  mottle: 0.4,
  mottleScale: 0.3,
  bump: 1.1,
  bumpScale: 0.42,
  gloss: 0.05,
  sharpness: 8,
};
const PLATE: Readonly<Record<Metal, Material>> = {
  stone: ROUGH_STONE,
  silver: { ...SILVER, bump: 0.05, mottle: 0.1 },
  gold: { ...GOLD, bump: 0.06, mottle: 0.1 },
};
/** 판과 판 사이를 잇는 테두리 */
const TRIM: Readonly<Record<Metal, Material>> = {
  stone: LEATHER,
  silver: { color: 0x4f6f94, metal: [0x1c2c42, 0x35506f, 0x5c81a8, 0xa9c9e6], gloss: 0.3 },
  gold: { color: 0xa3202c, mottle: 0.15, gloss: 0.35, sharpness: 18 },
};
const PLUME: Material = { color: 0xc92a3a, bump: 0.9, bumpScale: 0.7, grain: [1.6, 0.5], mottle: 0.3 };
const GEM: Material = { color: 0x2f9dff, gloss: 0.9, sharpness: 22 };
const CRACK: Material = { color: 0x0d0a0c, emission: 1 };
const HOT: Material = { color: 0xff4a1c, emission: 0.7, bump: 0.8, bumpScale: 0.5 };
const HOT_CRACK: Material = { color: 0xffe680, emission: 1 };

/** 균열 단계마다 더해지는 금. 단계가 오르면 앞 단계의 금도 남는다 */
function cracks(
  painter: Painter,
  stages: readonly (readonly (readonly Point[])[])[],
  wear: number,
  material: Material = CRACK,
): Painter {
  const lines = stages.slice(0, wear).flat();
  return painter
    .clone()
    .add(...lines.flatMap((points) => line(points, 0.5 + wear * 0.08, material, { clip: true })));
}

function legPlates(x: number, plate: Material, trim: Material): readonly Part[] {
  return [
    limb([x * 0.78, -24.6], [x * 0.92, -18.6], 6.6, 5.8, plate, LINE),
    limb([x, -13.4], [x, -7], 5.8, 5.6, plate, LINE),
    ellipse(x + 1.2, -16, 4.6, 3.9, plate, LINE),
    box(x + 2.7, -4.2, 7.9, 4.2, 3.8, plate, LINE),
    limb([x - 5, -8.4], [x + 5.6, -8.4], 1.1, 1.1, trim, { shadow: 1 }),
  ];
}

/** 등급마다 다른 투구 장식. 멀리서도 윤곽으로 구별된다 */
const CRESTS: Readonly<Record<Metal, readonly Part[]>> = {
  // 울퉁불퉁한 돌덩이
  stone: [
    ellipse(-7, -79, 4.8, 4.2, ROUGH_STONE, LINE),
    ellipse(1.6, -82.4, 5, 3.9, ROUGH_STONE, LINE),
  ],
  // 뒤로 뻗은 날카로운 날
  silver: [
    polygon([[7, -79], [1, -89], [-12, -91], [-23, -82], [-13, -83.5], [-5, -79]], PLATE.silver, {
      ...LINE,
      round: 2,
    }),
  ],
  // 붉은 깃털
  gold: [
    blob([[2, -85.6, 4.6], [-5, -87.4, 5], [-12.4, -84.6, 4.8], [-17.6, -78, 4.2], [-19.6, -70.6, 3]], PLUME, LINE),
  ],
};

const BODY_CRACKS: readonly (readonly (readonly Point[])[])[] = [
  [
    [[-9, -48], [-5, -43], [-6.4, -39], [-1, -35]],
    [[-6, -81], [-3.4, -76], [-5, -72]],
    [[8, -24], [5.4, -20], [7.4, -16]],
  ],
  [
    [[-1, -35], [4, -37], [6.4, -33.4], [12, -34.6]],
    [[-6.4, -39], [-12, -36.6]],
    [[-3.4, -76], [2, -74], [3.4, -70]],
    [[-9, -23], [-6.4, -18], [-9, -12], [-5.6, -6]],
    [[7.6, -12], [10, -8], [8, -3]],
    [[4, -37], [7, -43], [5, -48]],
  ],
];
const ARM_CRACKS: readonly (readonly (readonly Point[])[])[] = [
  [[[-10, -47], [-6, -44], [-7, -39]]],
  [[[-6, -44], [-1, -46]], [[4, -36], [7, -32], [11, -34]], [[14, -47], [17, -43], [21, -46]]],
];

function wearSet(
  painter: Painter,
  stages: readonly (readonly (readonly Point[])[])[],
): readonly HTMLCanvasElement[] {
  return WEAR_STAGES.map((wear) => cracks(painter, stages, wear).toCanvas());
}

/** 투구, 몸통, 다리 갑옷. 균열 단계 순서로 돌려준다 */
export function paintArmorBody(tier: Metal, density: number): readonly HTMLCanvasElement[] {
  const { left, top, width, height } = MINER_FRAME;
  const plate = PLATE[tier];
  const trim = TRIM[tier];
  const dome = ellipse(1.2, -67, 14.6, 15.8, plate, { outline: 0.9 });
  const painter = new Painter(left, top, width, height, density, 43).add(
    ...legPlates(7.5, plate, trim),
    ...legPlates(-7.5, plate, trim),
    // 몸통. 가운데 능선과 배의 겹친 판
    box(-6.4, -24.6, 6.2, 4.4, 2.2, plate, LINE),
    box(6.6, -24.6, 5.8, 4.4, 2.2, plate, LINE),
    box(0.4, -30.2, 13, 4.4, 3.2, plate, LINE),
    box(0, -41, 13.6, 10.4, 7.4, plate, LINE),
    limb([5, -49], [5.4, -33], 1.5, 0.9, plate, { shadow: 1.2 }),
    limb([-11.6, -27.4], [12.4, -27.4], 1.5, 1.5, trim, { shadow: 1.2 }),
    ellipse(4.2, -27.4, 2.6, 2.4, tier === 'gold' ? GEM : plate, { shadow: 1, outline: 0.6 }),
    // 목과 투구. 눈은 가리지 않는다
    limb([-6.6, -51.4], [9.8, -50.8], 3.2, 2.9, plate, LINE),
    box(-7, -60, 5, 7.6, 3.4, plate, LINE),
    ...(tier === 'silver' ? CRESTS.silver : []),
    {
      ...dome,
      shape: (x, y) => Math.min(dome.shape(x, y), -65.6 - y),
      height: (x, y) =>
        14 * Math.sqrt(Math.max(0, 1 - ((x - 1.2) / 15) ** 2 - ((y + 67) / 16.4) ** 2)),
    },
    ...(tier === 'silver' ? [] : CRESTS[tier]),
    limb([-13, -66.8], [17.2, -66], 2.6, 2.3, tier === 'stone' ? plate : trim, LINE),
    ellipse(LAMP.x, LAMP.y, 4.8, 5.1, LAMP_RIM, LINE),
    ellipse(LAMP.x + 0.5, LAMP.y, 3.1, 3.4, LAMP_LENS),
  );
  return wearSet(painter, BODY_CRACKS);
}

/** 가까운 쪽 팔의 어깨, 팔뚝, 장갑 */
export function paintArmorNearArm(tier: Metal, density: number): readonly HTMLCanvasElement[] {
  const { left, top, width, height } = ARM_FRAME;
  const plate = PLATE[tier];
  const big = tier === 'gold' ? 1.2 : 0;
  const painter = new Painter(left, top, width, height, density, 47).add(
    limb([3, -32], [12.4, -34.4], 5, 4.4, plate, LINE),
    ellipse(GRIP.x, GRIP.y, 4.8, 4.5, plate, LINE),
    limb([16.4, -37.8], [20.6, -36.2], 1.4, 1.3, plate, { shadow: 0.8 }),
    limb([16.2, -34.8], [21, -33.4], 1.4, 1.3, plate, { shadow: 0.8 }),
    limb([12.4, -38.4], [13.6, -30.6], 1.1, 1.1, TRIM[tier], { shadow: 0.8 }),
    ellipse(2.4, -32.4, 4.6, 4.4, plate, LINE),
    ellipse(-5.4, -40.4, 7 + big, 6 + big, plate, LINE),
    ellipse(-6.4, -44.4, 8 + big, 6.6 + big, plate, LINE),
    ...(tier === 'stone' ? [] : [ellipse(-6.4, -44.6, 2, 2, TRIM[tier], { shadow: 0.8 })]),
  );
  return wearSet(painter, ARM_CRACKS);
}

/** 몸 뒤에 있는 먼 쪽 팔의 갑옷 */
export function paintArmorFarArm(tier: Metal, density: number): readonly HTMLCanvasElement[] {
  const { left, top, width, height } = ARM_FRAME;
  const plate = PLATE[tier];
  const painter = new Painter(left, top, width, height, density, 53).add(
    limb([15.4, -40.6], [21, -45], 4.6, 4.2, plate, LINE),
    ellipse(22.6, -45.6, 4.4, 4.2, plate, LINE),
    ellipse(11.4, -45, 6.4, 5.6, plate, LINE),
  );
  return wearSet(painter, ARM_CRACKS);
}

const WOOD_HEAD: Material = { ...WOOD, color: 0xc08a50, grain: [0.22, 2.4] };

/** 휘어진 곡괭이 날. 등급이 오를수록 넓고 날카롭다 */
function pickaxeHead(tier: GearTier, material: Material): readonly Part[] {
  const steps = 14;
  const { reach, thick, sharp } = {
    basic: { reach: 20, thick: 4, sharp: 2 },
    stone: { reach: 20.5, thick: 5.2, sharp: 3.2 },
    silver: { reach: 23, thick: 4, sharp: 1.5 },
    gold: { reach: 23.5, thick: 5, sharp: 1.7 },
  }[tier];
  const curve = (sign: number) =>
    Array.from({ length: steps + 1 }, (_, i): Point => {
      const t = (i / steps) * 2 - 1;
      return [t * reach, -34 + t * t * 9 + sign * (thick * (1 - Math.abs(t) ** sharp) + 0.2)];
    });
  const head = polygon([...curve(-1), ...curve(1).reverse()], material, { ...LINE, round: thick * 0.8 });
  if (tier === 'basic' || tier === 'stone') {
    return [
      head,
      limb([-3.6, -36.6], [3.6, -31.8], 1.1, 1.1, ROPE, { shadow: 0.8 }),
      limb([-3.6, -31.8], [3.6, -36.6], 1.1, 1.1, ROPE, { shadow: 0.8 }),
      limb([-2.6, -28.4], [2.6, -28.4], 1.1, 1.1, ROPE, { shadow: 0.8 }),
    ];
  }
  return [
    head,
    box(0, -34, 4.2, 5.6, 1.4, TRIM[tier], { ...LINE, round: 1.6 }),
    ellipse(0, -34, 2, 2, tier === 'gold' ? GEM : PLATE.silver, { shadow: 0.8 }),
  ];
}

const PICKAXE_CRACKS: readonly (readonly (readonly Point[])[])[] = [
  [[[-13, -36], [-9.6, -32], [-10.4, -28]], [[7, -39], [9, -34.6], [7, -31]]],
  [
    [[-9.6, -32], [-5, -34], [-4, -38]],
    [[13, -36], [14.6, -31.6], [17.6, -29]],
    [[9, -34.6], [13, -33]],
    [[-1.8, -20], [0.6, -15], [-0.6, -8]],
  ],
];

/** 곡괭이. 쥔 손이 (0, 0)이고 자루가 위로 뻗는다 */
export function paintPickaxe(tier: GearTier, density: number): readonly HTMLCanvasElement[] {
  const painter = pickaxeBase(density).add(
    ...pickaxeHead(tier, tier === 'basic' ? WOOD_HEAD : PLATE[tier]),
  );
  // 나무 곡괭이는 닳지 않는다
  return tier === 'basic' ? [painter.toCanvas()] : wearSet(painter, PICKAXE_CRACKS);
}

/** 무리한 채굴로 빨갛게 달아오른 곡괭이 */
export function paintHeatedPickaxe(density: number): HTMLCanvasElement {
  const painter = pickaxeBase(density).add(...pickaxeHead('stone', HOT));
  return cracks(painter, PICKAXE_CRACKS, 2, HOT_CRACK).toCanvas();
}

function pickaxeBase(density: number): Painter {
  const { left, top, width, height } = TOOL_FRAME;
  return new Painter(left, top, width, height, density, 37).add(
    limb([0, 12], [0, -37], 2.5, 2.1, WOOD, { outline: 0.8 }),
  );
}

const BLADES: Readonly<Record<Metal, readonly Point[]>> = {
  // 떼어 내 날을 세운 돌
  stone: [
    [-4.4, -8], [-6, -16], [-4.6, -21], [-6.2, -28], [-3.6, -36], [0.6, -42],
    [4, -35], [5.8, -27], [4.4, -20], [5.8, -14], [4.2, -8],
  ],
  silver: [[-3.6, -8], [-3.6, -40], [0, -48], [3.6, -40], [3.6, -8]],
  gold: [[-4, -8], [-3.6, -18], [-6.4, -34], [-4.4, -41], [0, -49], [4.4, -41], [6.4, -34], [3.6, -18], [4, -8]],
};
const SWORD_CRACKS: readonly (readonly (readonly Point[])[])[] = [
  [[[-5, -30], [-1, -27], [0.6, -22]]],
  [[[-1, -27], [3, -31], [5, -30]], [[4, -16], [0.6, -13], [-3, -15]], [[-3, -40], [0, -37], [3, -38]]],
];

export function paintSword(tier: Metal, density: number): readonly HTMLCanvasElement[] {
  const { left, top, width, height } = TOOL_FRAME;
  const plate = PLATE[tier];
  const guard = tier === 'stone' ? WOOD : tier === 'silver' ? TRIM.silver : PLATE.gold;
  const guardWidth = { stone: 7, silver: 9.5, gold: 11 }[tier];
  const painter = new Painter(left, top, width, height, density, 41).add(
    polygon(BLADES[tier], plate, { ...LINE, round: tier === 'stone' ? 3 : 3.4 }),
    ...(tier === 'stone' ? [] : [limb([0, -10], [0, -34], 0.9, 0.5, TRIM[tier], { round: 0.6 })]),
    limb([0, -6], [0, 8], 2.2, 2.2, tier === 'gold' ? TRIM.gold : LEATHER, { outline: 0.7 }),
    limb([-guardWidth, -7], [guardWidth, -7], 2, 2, guard, LINE),
    ellipse(0, 10, 3, 3, guard, LINE),
    ...(tier === 'gold' ? [ellipse(0, -7, 2.4, 2.4, GEM, { shadow: 0.8 })] : []),
    ...(tier === 'stone' ? [limb([-3.6, -9.6], [3.6, -9.6], 1.2, 1.2, ROPE, { shadow: 0.8 })] : []),
  );
  return wearSet(painter, SWORD_CRACKS);
}
