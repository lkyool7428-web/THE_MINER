import type { LayerId, Material as OreKind } from '../../config/balance';
import { WORLD } from '../../config/theme';
import type { SpecialKind } from '../../core/mining';
import { fbm, hash } from './noise';
import { Painter, smoothstep, type Material, type Part } from './painter';
import { blob, box, ellipse, facets, line, polygon, tilted, type Point } from './shapes';

const SIZE = WORLD.blockSize;

/** 같은 그림이 되풀이되어 보이지 않게 번갈아 쓰는 바탕 블록의 수 */
export const ROCK_VARIANTS = 3;

const SOIL: Material = {
  color: 0x9a6a45,
  mottle: 0.55,
  mottleScale: 0.09,
  bump: 1.5,
  bumpScale: 0.3,
  gloss: 0.05,
  sharpness: 8,
};
const PEBBLES: readonly Material[] = [
  { color: 0x8a6f58, mottle: 0.3, mottleScale: 0.3, bump: 0.35, gloss: 0.1, sharpness: 12 },
  { color: 0x6d5140, mottle: 0.3, mottleScale: 0.3, bump: 0.35, gloss: 0.08, sharpness: 12 },
  { color: 0xa5805d, mottle: 0.3, mottleScale: 0.3, bump: 0.35, gloss: 0.1, sharpness: 12 },
];

const STONE: Material = {
  color: 0xaab4be,
  mottle: 0.35,
  mottleScale: 0.35,
  bump: 0.5,
  bumpScale: 0.7,
  gloss: 0.1,
  sharpness: 10,
};
export const SILVER: Material = {
  color: 0xe3ebf3,
  metal: [0x33445a, 0x647b94, 0xa3bbd0, 0xe4eef6, 0xffffff],
  mottle: 0.22,
  mottleScale: 0.4,
  bump: 0.22,
  bumpScale: 0.5,
  gloss: 0.5,
  sharpness: 40,
};
export const GOLD: Material = {
  color: 0xffc21a,
  metal: [0x6b3303, 0xb86a08, 0xf0a313, 0xffd23f, 0xfff3b0],
  bump: 0.45,
  bumpScale: 0.35,
  gloss: 0.7,
  sharpness: 36,
};

/** 가장자리를 거칠게 깎아 칸이 구별되게 하는 높이 */
function bevel(x: number, y: number, seed: number): number {
  const edge = Math.min(x, y, SIZE - x, SIZE - y) + fbm(x * 0.16, y * 0.16, seed + 5) * 1.6;
  return smoothstep(-0.6, 4.6, edge) * 4.2;
}

function fullBlock(material: Material, height: (x: number, y: number) => number): Part {
  return { material, bounds: [0, 0, SIZE, SIZE], shape: () => 1, height };
}

/** 블록에 박힌 자갈 */
function pebbles(variant: number, count: number, materials: readonly Material[]): readonly Part[] {
  const random = (i: number) => hash(i, variant, 977);
  return Array.from({ length: count }, (_, i): Part => {
    const radius = 1.6 + random(i * 5) * 2.8;
    const cx = 8 + random(i * 5 + 1) * (SIZE - 16);
    const cy = 8 + random(i * 5 + 2) * (SIZE - 16);
    const turn = random(i * 5 + 3) * 6;
    return facets(
      cx,
      cy,
      Array.from({ length: 7 }, (_, side) => [
        turn + (side / 7) * Math.PI * 2,
        radius * (0.8 + random(i * 41 + side) * 0.45),
        0.9,
      ]),
      radius * 0.55,
      materials[i % materials.length] ?? SOIL,
      { shadow: 1.6 },
    );
  });
}

const BASALT: Material = {
  color: 0x74463f,
  mottle: 0.5,
  mottleScale: 0.12,
  bump: 1.2,
  bumpScale: 0.28,
  gloss: 0.08,
  sharpness: 10,
};
const BASALT_LUMP: Material = { ...BASALT, color: 0x5f3a36, bump: 0.5 };
const MAGMA_EDGE: Material = { color: 0x8a1f0c, emission: 0.7 };
const MAGMA: Material = { color: 0xff7a22, emission: 1 };
const MOLTEN: Material = {
  color: 0xc2500f,
  mottle: 0.25,
  mottleScale: 0.14,
  metal: [0x2c0a05, 0x571806, 0x7f290a, 0xa8420f, 0xe8742a],
};
const CORE_LIGHT: Material = { color: 0xffbd70, emission: 1 };
const CORE_METAL: Material = {
  color: 0x8f3b45,
  metal: [0x2b1220, 0x532338, 0x7c3a4c, 0xb0697a, 0xf0c4c0],
  mottle: 0.2,
  mottleScale: 0.3,
  bump: 0.25,
  bumpScale: 0.4,
};

/** 바위 틈으로 흐르는 마그마 줄기. 이어지는 점 [x, y] */
const VEINS: readonly (readonly Point[])[] = [
  [[0, 19], [9, 25], [18, 22], [28, 17], [41, 26], [56, 29]],
  [[13, 56], [18, 44], [23, 36], [35, 32], [40, 18], [46, 0]],
  [[0, 40], [13, 43], [23, 46], [33, 37], [44, 41], [56, 42]],
];

/** 단단한 금속 결정의 중심과 크기 [x, y, 반지름] */
const CRYSTALS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[15, 15, 14], [42, 12, 12], [13, 42, 12], [41, 40, 15], [28, 28, 8]],
  [[14, 12, 12], [40, 16, 15], [16, 40, 15], [44, 44, 11], [29, 29, 7]],
  [[28, 14, 14], [10, 34, 11], [32, 41, 14], [48, 28, 9], [10, 10, 9], [50, 50, 8]],
];

const ROCK_PARTS: Readonly<Record<LayerId, (variant: number, seed: number) => readonly Part[]>> = {
  crust: (variant, seed) => [
    fullBlock(SOIL, (x, y) => {
      // 흙이 층층이 쌓인 결을 얕은 턱으로 남긴다
      const strata = Math.sin(y * 0.42 + fbm(x * 0.05, y * 0.05, seed + 9) * 5) * 0.55;
      return bevel(x, y, seed) + strata;
    }),
    ...pebbles(variant, 6, PEBBLES),
  ],
  mantle: (variant, seed) => {
    const vein = VEINS[variant % VEINS.length] ?? [];
    return [
      fullBlock(BASALT, (x, y) => bevel(x, y, seed) + Math.abs(fbm(x * 0.09, y * 0.09, seed)) * 5),
      ...pebbles(variant + 7, 4, [BASALT_LUMP]),
      ...line(vein, 2.3, MAGMA_EDGE),
      ...line(vein, 1.1, MAGMA),
    ];
  },
  outerCore: (_, seed) => [
    fullBlock(MOLTEN, (x, y) => {
      const swirl = fbm(x * 0.05, y * 0.05, seed + 3) * 7;
      return bevel(x, y, seed) * 0.8 + Math.sin(y * 0.52 + x * 0.09 + swirl) * 1.5;
    }),
  ],
  innerCore: (variant) => [
    fullBlock(CORE_LIGHT, () => 0),
    ...(CRYSTALS[variant % CRYSTALS.length] ?? []).map(([cx, cy, radius], i) => {
      const turn = hash(i, variant, 31) * 3;
      const crystal = facets(
        cx,
        cy,
        Array.from({ length: 6 }, (_, side) => [
          turn + (side / 6) * Math.PI * 2,
          radius * (1.14 + hash(side, i + variant * 9, 32) * 0.35),
          0.35 + hash(side, i + variant * 9, 33) * 0.5,
        ]),
        radius * 0.42,
        CORE_METAL,
        { outline: 1.2 },
      );
      // 칸의 경계에도 달아오른 틈이 보이게 결정을 칸 안에 가둔다
      return {
        ...crystal,
        shape: (x: number, y: number) =>
          Math.min(crystal.shape(x, y), x - 1, y - 1, SIZE - 1 - x, SIZE - 1 - y),
      };
    }),
  ],
};

/** 재료가 없는 바탕 블록 */
export function paintRock(layer: LayerId, variant: number, density: number): HTMLCanvasElement {
  const seed = 11 + variant * 31;
  return new Painter(0, 0, SIZE, SIZE, density, seed)
    .add(...ROCK_PARTS[layer](variant, seed))
    .toCanvas();
}

type HotLayer = Exclude<LayerId, 'crust'>;

/** 빛의 색과, 바탕 그림에서 뜨거운 곳을 찾는 기준(빨강과 파랑의 차이) */
const ROCK_LIGHTS: Readonly<
  Record<HotLayer, { color: readonly [number, number, number]; hot: readonly [number, number] }>
> = {
  mantle: { color: [255, 176, 70], hot: [90, 200] },
  outerCore: { color: [255, 158, 62], hot: [40, 150] },
  innerCore: { color: [255, 238, 214], hot: [75, 130] },
};

/** 지각에는 스스로 빛나는 곳이 없다 */
export function hasRockLight(layer: LayerId): layer is HotLayer {
  return layer !== 'crust';
}

/** 바위의 뜨거운 곳 위로 빛이 흘러가는 장면들. 차례로 보여주면 끊김 없이 되풀이된다 */
export function paintRockLights(
  layer: HotLayer,
  variant: number,
  density: number,
  frames: number,
): readonly HTMLCanvasElement[] {
  const base = paintRock(layer, variant, density);
  const { width, height } = base;
  const pixels = base.getContext('2d')?.getImageData(0, 0, width, height).data;
  if (!pixels) throw new Error('2D 캔버스를 만들 수 없습니다');
  const { color, hot } = ROCK_LIGHTS[layer];
  const seed = 11 + variant * 31;
  const turn = Math.PI * 2;
  // 장면마다 달라지지 않는 값은 한 번만 계산한다
  const heat = new Float32Array(width * height);
  const offset = new Float32Array(width * height);
  for (let i = 0; i < heat.length; i += 1) {
    const x = ((i % width) + 0.5) / density;
    const y = (Math.floor(i / width) + 0.5) / density;
    heat[i] = smoothstep(hot[0], hot[1], (pixels[i * 4] ?? 0) - (pixels[i * 4 + 2] ?? 0));
    // 가로로는 한 칸에 꼭 한 바퀴라 옆 칸으로 자연스럽게 이어진다
    offset[i] =
      layer === 'outerCore'
        ? y * 0.52 + x * 0.09 + fbm(x * 0.05, y * 0.05, seed + 3) * 7
        : (x / SIZE) * turn + (layer === 'mantle' ? y * 0.06 : 0);
  }
  // 색은 같고 밝기만 달라지므로 한 장을 고쳐 가며 찍어 낸다
  const image = new ImageData(width, height);
  for (let i = 0; i < heat.length; i += 1) image.data.set(color, i * 4);
  return Array.from({ length: frames }, (_, frame) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D 캔버스를 만들 수 없습니다');
    const phase = (frame / frames) * turn;
    for (let i = 0; i < heat.length; i += 1) {
      const wave = 0.5 + 0.5 * Math.sin((offset[i] ?? 0) - phase);
      const light = layer === 'innerCore' ? 0.35 + wave * 0.65 : wave ** 2;
      image.data[i * 4 + 3] = (heat[i] ?? 0) * light * 255;
    }
    context.putImageData(image, 0, 0);
    return canvas;
  });
}

/** 각진 회색 돌덩이 */
function stoneChunk(cx: number, cy: number, radius: number, seed: number): Part {
  const sides = 7;
  return facets(
    cx,
    cy,
    Array.from({ length: sides }, (_, i) => [
      ((i + hash(i, seed, 3) * 0.6) / sides) * Math.PI * 2,
      radius * (0.82 + hash(i, seed, 4) * 0.3),
      0.6 + hash(i, seed, 5) * 0.8,
    ]),
    radius * 0.62,
    STONE,
    { shadow: 3.4, outline: 1 },
  );
}

/** 길쭉하고 끝이 뾰족한 은 결정 */
function silverShard(cx: number, cy: number, length: number, width: number, angle: number): Part {
  const quarter = Math.PI / 2;
  return facets(
    cx,
    cy,
    [
      [angle + quarter, width, 1.3],
      [angle - quarter, width, 0.8],
      [angle + 0.62, length, 0.9],
      [angle - 0.62, length, 0.7],
      [angle + Math.PI, length * 0.9, 0.8],
    ],
    width * 1.1,
    SILVER,
    { shadow: 3.2, outline: 0.7 },
  );
}

const ORE_PARTS: Readonly<Record<OreKind, () => readonly Part[]>> = {
  stone: () => [
    stoneChunk(15, 15, 8, 1),
    stoneChunk(40, 13, 6.5, 2),
    stoneChunk(12, 41, 6.5, 3),
    stoneChunk(43, 42, 8, 4),
    stoneChunk(28, 29, 10.5, 5),
  ],
  silver: () => [
    silverShard(12, 14, 6, 3, -0.9),
    silverShard(45, 41, 6, 3.2, -2.1),
    silverShard(19, 31, 10, 4.4, -2.15),
    silverShard(37, 30, 11, 4.6, -1),
    silverShard(27, 25, 15, 6.2, -1.65),
    silverShard(33, 38, 8, 4.4, -1.35),
    silverShard(22, 40, 7, 3.8, -1.9),
  ],
  gold: () => [
    blob([[13, 14, 4.6], [18, 12, 4], [16, 18, 3.6]], GOLD, { shadow: 3.4, outline: 0.8 }),
    blob([[42, 15, 3.6], [45, 19, 3]], GOLD, { shadow: 3.4, outline: 0.8 }),
    blob([[12, 42, 3.8], [16, 44, 3]], GOLD, { shadow: 3.4, outline: 0.8 }),
    blob([[43, 42, 5], [38, 45, 3.6], [46, 37, 3.2]], GOLD, { shadow: 3.4, outline: 0.8 }),
    blob([[27, 28, 7], [34, 26, 5.4], [23, 33, 4.6], [31, 33, 5]], GOLD, { shadow: 3.8, outline: 0.8 }),
  ],
};

/** 광석이 반짝이는 자리 [x, y]. 돌은 반짝이지 않는다 */
export const ORE_SPARKLES: Readonly<Record<OreKind, readonly (readonly [number, number])[]>> = {
  stone: [],
  silver: [[25, 15], [42, 22], [14, 24]],
  gold: [[25, 24], [15, 12], [42, 39]],
};

const RED_PAPER: Material = { color: 0xd8342c, mottle: 0.12, mottleScale: 0.4, gloss: 0.25, sharpness: 16 };
const BAND: Material = { color: 0xf5e2b0, mottle: 0.12, bump: 0.1 };
const FUSE: Material = { color: 0xd9c08c, bump: 0.5, bumpScale: 1.4 };
const SPARK: Material = { color: 0xfff0a0, emission: 1 };
const WATER: Material = { color: 0x2f9be8, gloss: 0.9, sharpness: 26 };
const WATER_SHINE: Material = { color: 0xe4f5ff, emission: 1 };
const LAVA_RIM: Material = { color: 0x4a231b, bump: 1.1, bumpScale: 0.4, mottle: 0.3 };
const LAVA: Material = { color: 0xf4510b, emission: 0.75, bump: 0.8, bumpScale: 0.2 };
const LAVA_HOT: Material = { color: 0xffc83a, emission: 0.95 };

function waterDrop(x: number, y: number, r: number): readonly Part[] {
  const round = Array.from({ length: 13 }, (_, i): Point => {
    const angle = -0.35 + (i / 12) * (Math.PI + 0.7);
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
  });
  return [
    polygon([...round, [x, y - r * 2.1]], WATER, { round: r, shadow: 2.4, outline: 0.8 }),
    ellipse(x - r * 0.38, y - r * 0.1, r * 0.2, r * 0.34, WATER_SHINE),
  ];
}

/** 특수 블록의 표식. 광석과 헷갈리지 않게 덩어리가 아닌 다른 모양으로 그린다 */
const SPECIAL_PARTS: Readonly<Record<SpecialKind, () => readonly Part[]>> = {
  tnt: () => [
    ...[15, 28, 41].map((x) =>
      box(x, 32, 6.4, 16.5, 3, RED_PAPER, { round: 6.4, shadow: 2.6, outline: 0.9 }),
    ),
    box(28, 32, 19.6, 5, 1, BAND, { round: 1.4, shadow: 1.4 }),
    ...line([[28, 16], [30, 11], [35, 8]], 1.3, FUSE, { outline: 0.5 }),
    ellipse(36, 7.5, 3.4, 3.4, SPARK),
  ],
  water: () => [...waterDrop(21, 34, 11), ...waterDrop(39, 24, 7), ...waterDrop(40, 44, 5.4)],
  lava: () => [
    ellipse(28, 30, 23.5, 20, LAVA_RIM, { round: 5, shadow: 2.4 }),
    ellipse(28, 30.5, 19, 15.5, LAVA),
    blob([[24, 31, 6], [33, 28, 5], [31, 36, 4]], LAVA_HOT),
    ellipse(18, 27, 2.6, 2.4, LAVA_HOT),
    ellipse(39, 35.5, 2.2, 2, LAVA_HOT),
  ],
};

/** 어두운 홈을 먼저 깔아 어느 층의 바위 위에서도 또렷하게 보이게 한다 */
function withSockets(parts: readonly Part[]): readonly Part[] {
  const sockets = parts.map((part): Part => ({
    material: { color: 0x120a06, emission: 1 },
    bounds: [part.bounds[0] - 2, part.bounds[1] - 2, part.bounds[2] + 2, part.bounds[3] + 2],
    shape: (x, y) => part.shape(x, y) + 1.3,
  }));
  return [...sockets, ...parts];
}

/** 바탕 블록 위에 얹는 광석이나 특수 블록의 표식 */
export function paintOverlay(kind: OreKind | SpecialKind, density: number): HTMLCanvasElement {
  const parts =
    kind === 'tnt' || kind === 'water' || kind === 'lava'
      ? SPECIAL_PARTS[kind]()
      : ORE_PARTS[kind]();
  return new Painter(0, 0, SIZE, SIZE, density, 71).add(...withSockets(parts)).toCanvas();
}

/** 재료 개수 옆의 작은 그림. 너비와 높이는 20 */
export const ORE_ICON_SIZE = 20;

export function paintOreIcon(kind: OreKind, density: number): HTMLCanvasElement {
  const part = {
    stone: () => [stoneChunk(10, 10, 7.4, 5)],
    silver: () => [silverShard(7, 11, 6, 3, -2), silverShard(12, 9, 8, 4, -1.3)],
    gold: () => [blob([[9, 10, 4.6], [13, 9, 3.6], [11, 13, 3.4]], GOLD, { outline: 0.8 })],
  }[kind]();
  return new Painter(0, 0, ORE_ICON_SIZE, ORE_ICON_SIZE, density, 71)
    .add(...withSockets(part))
    .toCanvas();
}

/** 남은 체력에 따라 차례로 나타나는 금 */
const CRACK_LINES: readonly (readonly (readonly Point[])[])[] = [
  [[[27, 0], [25, 8], [29, 14], [23, 20]]],
  [[[23, 20], [14, 22], [11, 28], [3, 30]], [[23, 20], [30, 25], [31, 32]]],
  [
    [[31, 32], [40, 30], [45, 24], [55, 22]],
    [[31, 32], [27, 40], [29, 47], [26, 56]],
    [[29, 14], [38, 11], [43, 4]],
  ],
  [
    [[27, 40], [17, 43], [13, 50], [5, 53]],
    [[40, 30], [44, 39], [42, 46], [51, 54]],
    [[11, 28], [8, 18], [11, 11]],
  ],
];
export const CRACK_STAGES = CRACK_LINES.length;
const CRACK_DARK: Material = { color: 0x0c0605, emission: 1 };
const CRACK_EDGE: Material = { color: 0xe0c3a4, emission: 0.6 };

/** 1단계부터 CRACK_STAGES단계까지의 금. 아래쪽에 밝은 테두리를 두어 파인 것처럼 보인다 */
export function paintCracks(stage: number, density: number): HTMLCanvasElement {
  const lines = CRACK_LINES.slice(0, stage).flat();
  const width = 0.75 + stage * 0.13;
  return new Painter(0, 0, SIZE, SIZE, density)
    .add(
      ...lines.flatMap((points) =>
        line(points.map(([x, y]): Point => [x + 0.7, y + 0.8]), width * 0.8, CRACK_EDGE),
      ),
      ...lines.flatMap((points) => line(points, width, CRACK_DARK)),
    )
    .toCanvas();
}

/** 다이아몬드 그림의 크기. 가운데가 (0, 0)이다 */
export const DIAMOND_FRAME = { left: -64, top: -60, width: 128, height: 120 } as const;
const ICE: Material = {
  color: 0x3fa9ff,
  metal: [0x0b3a8c, 0x1668cf, 0x2f9dff, 0x7fcaff, 0xe9f8ff],
  gloss: 0.35,
  sharpness: 30,
};

/** 파란 다이아몬드. 깎인 면마다 기울기를 다르게 해 빛을 나눠 받는다 */
export function paintDiamond(density: number): HTMLCanvasElement {
  const { left, top, width, height } = DIAMOND_FRAME;
  const face = (slopeX: number, slopeY: number, ...points: Point[]) =>
    tilted(points, slopeX, slopeY, ICE, { outline: 0.7 });
  const mirrored = ([x, y]: Point): Point => [-x, y];
  const sides = ([
    [0.5, 0.7, [-60, -20], [-36, -52], [-26, -20]],
    [0.1, 1.1, [-36, -52], [0, -52], [-26, -20]],
    [0.75, -0.25, [-60, -20], [-26, -20], [0, 56]],
  ] as const).flatMap(([slopeX, slopeY, a, b, c]) => [
    face(slopeX, slopeY, a, b, c),
    face(-slopeX * 0.6, slopeY * 0.55, mirrored(a), mirrored(b), mirrored(c)),
  ]);
  return new Painter(left, top, width, height, density, 5)
    .add(
      polygon([[-62, -20], [-37, -54.5], [37, -54.5], [62, -20], [0, 59]], {
        color: 0x0a2a66,
        emission: 1,
      }),
      ...sides,
      face(0, 0.35, [-26, -20], [0, -52], [26, -20]),
      face(0, -0.12, [-26, -20], [26, -20], [0, 56]),
    )
    .toCanvas();
}
