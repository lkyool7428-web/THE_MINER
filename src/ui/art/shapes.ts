import type { Material, Part, Shape } from './painter';

export type Point = readonly [x: number, y: number];
type Options = Omit<Part, 'shape' | 'bounds' | 'material'>;

/** 두께가 달라지는 막대. 팔다리와 끈에 쓴다 */
export function limb(
  [x1, y1]: Point,
  [x2, y2]: Point,
  r1: number,
  r2: number,
  material: Material,
  options: Options = {},
): Part {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy || 1;
  const r = Math.max(r1, r2);
  return {
    round: r,
    ...options,
    material,
    bounds: [Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r],
    shape: (x, y) => {
      const t = Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / lengthSquared));
      return r1 + (r2 - r1) * t - Math.hypot(x - x1 - dx * t, y - y1 - dy * t);
    },
  };
}

export function ellipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  material: Material,
  options: Options = {},
): Part {
  const r = Math.min(rx, ry);
  return {
    round: r,
    ...options,
    material,
    bounds: [cx - rx, cy - ry, cx + rx, cy + ry],
    shape: (x, y) => (1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * r,
  };
}

export function box(
  cx: number,
  cy: number,
  halfWidth: number,
  halfHeight: number,
  corner: number,
  material: Material,
  options: Options = {},
): Part {
  return {
    round: corner,
    ...options,
    material,
    bounds: [cx - halfWidth, cy - halfHeight, cx + halfWidth, cy + halfHeight],
    shape: (x, y) => {
      const qx = Math.abs(x - cx) - halfWidth + corner;
      const qy = Math.abs(y - cy) - halfHeight + corner;
      return corner - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
    },
  };
}

/** 점을 이은 다각형 */
export function polygon(points: readonly Point[], material: Material, options: Options = {}): Part {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return {
    ...options,
    material,
    bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    shape: polygonShape(points),
  };
}

function polygonShape(points: readonly Point[]): Shape {
  return (x, y) => {
    let nearest = Infinity;
    let isInside = false;
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length] ?? [ax, ay];
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      nearest = Math.min(nearest, Math.hypot(x - ax - dx * t, y - ay - dy * t));
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) isInside = !isInside;
    });
    return isInside ? nearest : -nearest;
  };
}

/** 여러 평면으로 깎은 덩어리. 면마다 밝기가 달라 돌이나 결정처럼 보인다 */
export function facets(
  cx: number,
  cy: number,
  planes: readonly (readonly [angle: number, distance: number, slope: number])[],
  top: number,
  material: Material,
  options: Options = {},
): Part {
  const sides = planes.map(([angle, distance, slope]) => ({
    nx: Math.cos(angle),
    ny: Math.sin(angle),
    distance,
    slope,
  }));
  const reach = Math.max(...planes.map(([, distance]) => distance)) * 1.5;
  return {
    ...options,
    material,
    bounds: [cx - reach, cy - reach, cx + reach, cy + reach],
    shape: (x, y) => {
      let nearest = Infinity;
      for (const s of sides) {
        nearest = Math.min(nearest, s.distance - (x - cx) * s.nx - (y - cy) * s.ny);
      }
      return nearest;
    },
    height: (x, y) => {
      let lowest = top;
      for (const s of sides) {
        lowest = Math.min(lowest, (s.distance - (x - cx) * s.nx - (y - cy) * s.ny) * s.slope);
      }
      return lowest;
    },
  };
}

/** 여러 모양을 매끈하게 이어 붙인 덩어리 */
export function blob(
  circles: readonly (readonly [x: number, y: number, r: number])[],
  material: Material,
  options: Options = {},
): Part {
  const smooth = 1.6;
  return {
    round: Math.max(...circles.map(([, , r]) => r)),
    ...options,
    material,
    bounds: [
      Math.min(...circles.map(([x, , r]) => x - r - 1)),
      Math.min(...circles.map(([, y, r]) => y - r - 1)),
      Math.max(...circles.map(([x, , r]) => x + r + 1)),
      Math.max(...circles.map(([, y, r]) => y + r + 1)),
    ],
    shape: (x, y) => {
      let sum = 0;
      for (const [cx, cy, r] of circles) sum += Math.exp((r - Math.hypot(x - cx, y - cy)) / smooth);
      return Math.log(sum) * smooth;
    },
  };
}

/** 한쪽으로 기운 평평한 면. 보석을 깎은 면처럼 면 전체가 같은 밝기가 된다 */
export function tilted(
  points: readonly Point[],
  slopeX: number,
  slopeY: number,
  material: Material,
  options: Options = {},
): Part {
  return polygon(points, material, { ...options, height: (x, y) => x * slopeX + y * slopeY });
}

/** 꺾인 선. 균열과 마그마 줄기에 쓴다 */
export function line(
  points: readonly Point[],
  width: number,
  material: Material,
  options: Options = {},
): readonly Part[] {
  return points.slice(1).map((to, i) => {
    // 끝으로 갈수록 가늘어진다
    const at = (index: number) => width * (1 - (0.65 * index) / (points.length - 1));
    return limb(points[i] ?? to, to, at(i), at(i + 1), material, options);
  });
}
