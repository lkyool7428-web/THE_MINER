import { clamp01, Painter, smoothstep, type Material } from './painter';
import { ellipse, facets } from './shapes';

/** 빛은 부드럽게 번지므로 작게 그려 늘린다 */
const DETAIL = 0.25;

function paintAlpha(
  width: number,
  height: number,
  detail: number,
  color: readonly [number, number, number],
  alphaAt: (x: number, y: number) => number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * detail);
  canvas.height = Math.ceil(height * detail);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D 캔버스를 만들 수 없습니다');
  const image = context.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < canvas.width * canvas.height; i += 1) {
    const x = ((i % canvas.width) + 0.5) / detail;
    const y = (Math.floor(i / canvas.width) + 0.5) / detail;
    image.data.set([...color, clamp01(alphaAt(x, y)) * 255], i * 4);
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** 헬멧 조명이 닿지 않는 곳의 어둠. 가운데 줄은 다음 블록을 고를 수 있게 끝까지 밝게 둔다 */
export function paintDarkness(
  width: number,
  height: number,
  lampX: number,
  lampY: number,
): HTMLCanvasElement {
  return paintAlpha(width, height, DETAIL, [7, 4, 12], (x, y) => {
    const dx = Math.abs(x - lampX);
    const dy = y - lampY;
    const around = 1 - smoothstep(30, 150, Math.hypot(dx, dy));
    const beam = dy > 0 ? 1 - smoothstep(34 + dy * 0.12, 90 + dy * 0.2, dx) : 0;
    const reach = 1 - 0.3 * smoothstep(120, height, dy);
    return 0.72 * (1 - Math.max(around, beam * reach));
  });
}

/** 가운데가 밝은 둥근 빛. 흰색이라 색을 입혀 쓴다 */
export function paintGlow(size: number): HTMLCanvasElement {
  return paintAlpha(size, size, 1, [255, 255, 255], (x, y) => {
    const r = Math.hypot(x - size / 2, y - size / 2) / (size / 2);
    return Math.max(0, 1 - r) ** 2.2;
  });
}

/** 네 갈래로 뻗는 반짝임 */
export function paintSparkle(size: number): HTMLCanvasElement {
  return paintAlpha(size, size, 1, [255, 255, 255], (x, y) => {
    const dx = Math.abs(x / size - 0.5) * 2;
    const dy = Math.abs(y / size - 0.5) * 2;
    const rays = Math.max(0, 1 - dx - dy * 14) + Math.max(0, 1 - dy - dx * 14);
    return rays + Math.max(0, 1 - Math.hypot(dx, dy) * 4);
  });
}

export const SHARD_SHAPES = ['rock', 'metal', 'drop'] as const;
const SHARD_SIZE = 12;
const SHARD_MATERIALS: Readonly<Record<(typeof SHARD_SHAPES)[number], Material>> = {
  rock: { color: 0xf4f4f4, bump: 0.6, bumpScale: 0.8, mottle: 0.2 },
  metal: { color: 0xffffff, metal: [0x555555, 0x999999, 0xdddddd, 0xffffff], gloss: 0.6 },
  drop: { color: 0xffffff, emission: 0.6, gloss: 0.8 },
};

/** 파편 하나. 흰색으로 그려 재질의 색을 입혀 쓴다 */
export function paintShard(
  shape: (typeof SHARD_SHAPES)[number],
  density: number,
): HTMLCanvasElement {
  const center = SHARD_SIZE / 2;
  const material = SHARD_MATERIALS[shape];
  const planes = {
    rock: [[0.2, 4.2, 0.8], [1.4, 3.4, 1.1], [2.7, 4, 0.6], [3.9, 3.2, 1], [5.2, 4, 0.7]],
    metal: [[0, 5.4, 0.6], [1.5, 1.9, 1.2], [3.1, 5, 0.6], [4.6, 1.9, 0.9]],
    drop: [],
  } as const;
  const part =
    shape === 'drop'
      ? ellipse(center, center, 3.6, 3.6, material)
      : facets(center, center, planes[shape], 2.4, material, { outline: 0.6 });
  return new Painter(0, 0, SHARD_SIZE, SHARD_SIZE, density, 3).add(part).toCanvas();
}

/** 땅 위의 하늘과 언덕, 풀 */
export function paintSky(width: number, height: number, density: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width * density;
  canvas.height = height * density;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D 캔버스를 만들 수 없습니다');
  context.scale(density, density);
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#3f6f9e');
  sky.addColorStop(0.7, '#a9c4cf');
  sky.addColorStop(1, '#f0d3a4');
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  const sun = context.createRadialGradient(58, 40, 4, 58, 40, 70);
  sun.addColorStop(0, 'rgba(255, 246, 214, 1)');
  sun.addColorStop(0.14, 'rgba(255, 236, 180, 0.7)');
  sun.addColorStop(1, 'rgba(255, 226, 160, 0)');
  context.fillStyle = sun;
  context.fillRect(0, 0, width, height);
  // 멀수록 옅은 산등성이
  for (const [color, base, size, step] of [
    ['#7f9aa6', 34, 13, 0.021],
    ['#56766f', 22, 9, 0.034],
    ['#3d5a41', 11, 5, 0.06],
  ] as const) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, height);
    for (let x = 0; x <= width; x += 3) {
      const wave = Math.sin(x * step + base) + Math.sin(x * step * 2.3) * 0.5;
      context.lineTo(x, height - base - wave * size * 0.6);
    }
    context.lineTo(width, height);
    context.fill();
  }
  for (let i = 0; i < width; i += 1) {
    const sway = Math.sin(i * 7.3) * 2.6;
    const tall = 5 + Math.abs(Math.sin(i * 3.1)) * 6;
    context.strokeStyle = ['#4f7a35', '#6b9a45', '#3b6230'][i % 3] ?? '#4f7a35';
    context.lineWidth = 1.1;
    context.beginPath();
    context.moveTo(i, height + 1);
    context.quadraticCurveTo(i, height - tall * 0.6, i + sway, height - tall);
    context.stroke();
  }
  return canvas;
}
