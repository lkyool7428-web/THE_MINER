import * as Phaser from 'phaser';
import type { LayerId } from '../config/balance';
import { LAYER_BLEND, LAYER_PALETTES, type LayerPalette } from '../config/theme';
import { getLayerPosition } from '../core/layers';

/** 무늬 좌표의 기준 크기 */
export const ART_SIZE = 96;

/** 흙과 자갈 [x, y, 크기]. 칸마다 번갈아 쓴다 */
const PEBBLES = [
  [[18, 20, 12], [62, 58, 16], [36, 78, 8]],
  [[58, 16, 14], [22, 54, 10], [74, 74, 10]],
  [[30, 34, 16], [70, 26, 8], [54, 72, 12]],
] as const;

/** 바위 틈으로 흐르는 마그마 줄기. 이어지는 점 [x, y] */
const VEINS = [
  [[4, 30], [30, 42], [48, 28], [92, 50]],
  [[20, 92], [34, 62], [60, 56], [78, 4]],
  [[4, 70], [40, 78], [58, 60], [92, 72]],
] as const;

/** 녹은 금속의 물결 [x, y, 길이] */
const WAVES = [
  [[8, 18, 44], [40, 40, 48], [12, 62, 36], [52, 80, 36]],
  [[36, 14, 50], [10, 36, 40], [46, 58, 42], [8, 80, 48]],
  [[14, 24, 60], [30, 48, 34], [8, 70, 44], [58, 72, 30]],
] as const;

/** 단단한 금속 결정의 면 [x1, y1, x2, y2, x3, y3] */
const FACETS = [
  [[6, 6, 52, 6, 6, 48], [90, 90, 90, 44, 48, 90]],
  [[90, 6, 90, 50, 46, 6], [6, 90, 50, 90, 6, 46]],
  [[6, 6, 46, 6, 26, 40], [90, 90, 50, 90, 70, 54]],
] as const;

function pick<P extends readonly unknown[]>(patterns: P, index: number): P[number] {
  return patterns[index % patterns.length];
}

function mix(from: number, to: number, amount: number): number {
  const channel = (shift: number) => {
    const start = (from >> shift) & 0xff;
    return Math.round(start + (((to >> shift) & 0xff) - start) * amount) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

/** 이 깊이의 색. 내려갈수록 아래층의 색에 조금씩 가까워진다 */
export function getPalette(depth: number): LayerPalette {
  const { layer, next, progress } = getLayerPosition(depth);
  const from = LAYER_PALETTES[layer.id];
  if (!next || progress === 0) return from;
  const to = LAYER_PALETTES[next.id];
  const amount = progress * LAYER_BLEND;
  return {
    rock: mix(from.rock, to.rock, amount),
    detail: mix(from.detail, to.detail, amount),
    // 층의 경계가 또렷하게 보이도록 테두리는 섞지 않는다
    edge: from.edge,
    wall: mix(from.wall, to.wall, amount),
    shaft: mix(from.shaft, to.shaft, amount),
    glow: from.glow + (to.glow - from.glow) * progress,
  };
}

const DRAW_DETAIL: Readonly<
  Record<
    LayerId,
    (g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, pattern: number) => void
  >
> = {
  crust: (g, x, y, s, pattern) => {
    for (const [dx, dy, size] of pick(PEBBLES, pattern)) {
      g.fillRect(x + dx * s, y + dy * s, size * s, size * s);
    }
  },
  mantle: (g, x, y, s, pattern) => {
    const points = pick(VEINS, pattern);
    g.beginPath();
    points.forEach(([dx, dy], i) => {
      if (i === 0) g.moveTo(x + dx * s, y + dy * s);
      else g.lineTo(x + dx * s, y + dy * s);
    });
    g.strokePath();
  },
  outerCore: (g, x, y, s, pattern) => {
    for (const [dx, dy, length] of pick(WAVES, pattern)) {
      g.fillRect(x + dx * s, y + dy * s, length * s, 6 * s);
    }
  },
  innerCore: (g, x, y, s, pattern) => {
    for (const [x1, y1, x2, y2, x3, y3] of pick(FACETS, pattern)) {
      g.fillTriangle(x + x1 * s, y + y1 * s, x + x2 * s, y + y2 * s, x + x3 * s, y + y3 * s);
    }
  },
};

/** 재료가 없는 바탕 블록 하나 */
export function drawRock(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  depth: number,
  pattern: number,
): void {
  const { rock, detail, edge } = getPalette(depth);
  const size = ART_SIZE * scale;
  g.fillStyle(rock).fillRect(x, y, size, size);
  g.fillStyle(detail).lineStyle(5 * scale, detail);
  DRAW_DETAIL[getLayerPosition(depth).layer.id](g, x, y, scale, pattern);
  const line = 4 * scale;
  g.lineStyle(line, edge);
  g.strokeRect(x + line / 2, y + line / 2, size - line, size - line);
}
