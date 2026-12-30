import { fbm } from './noise';

export type Rgb = readonly [r: number, g: number, b: number];

/** 0xRRGGBB를 0~1의 세 값으로 바꾼다 */
export function rgb(hex: number): Rgb {
  return [((hex >> 16) & 0xff) / 255, ((hex >> 8) & 0xff) / 255, (hex & 0xff) / 255];
}

/** 표면의 재질 */
export interface Material {
  readonly color: number;
  /** 색 얼룩의 세기와 촘촘함 */
  readonly mottle?: number;
  readonly mottleScale?: number;
  /** 표면의 울퉁불퉁함과 촘촘함 */
  readonly bump?: number;
  readonly bumpScale?: number;
  /** 가로세로 비율이 다른 결. 나뭇결은 한쪽으로 길다 */
  readonly grain?: readonly [x: number, y: number];
  /** 번들거림의 세기와 날카로움 */
  readonly gloss?: number;
  readonly sharpness?: number;
  /** 금속은 주변을 비추므로 빛 대신 반사 띠로 칠한다. 어두운 색에서 밝은 색 순 */
  readonly metal?: readonly number[];
  /** 스스로 빛나는 정도 (0~1) */
  readonly emission?: number;
}

/** 안쪽이면 양수, 바깥이면 음수인 경계까지의 거리 */
export type Shape = (x: number, y: number) => number;

export interface Part {
  readonly shape: Shape;
  readonly bounds: readonly [left: number, top: number, right: number, bottom: number];
  readonly material: Material;
  /** 가장자리가 둥글게 말리는 폭. 클수록 통통해 보인다 */
  readonly round?: number;
  /** 둥글게 말리는 대신 직접 정한 높이. 깎인 면이나 홈에 쓴다 */
  readonly height?: Shape;
  /** 아래에 깔린 그림에 드리우는 그림자의 폭 */
  readonly shadow?: number;
  /** 가장자리의 어두운 선 폭 */
  readonly outline?: number;
  /** 이미 그려진 그림 위에만 칠한다. 균열이 물건 밖으로 나가지 않게 한다 */
  readonly clip?: boolean;
}

/** 헬멧 조명이 있는 왼쪽 위에서 오는 빛 */
const LIGHT = normalize(-0.42, -0.72, 0.62);
const HALF = normalize(LIGHT[0], LIGHT[1], LIGHT[2] + 1);
const SHADOW_ALPHA = 0.6;

function normalize(x: number, y: number, z: number): Rgb {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function smoothstep(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

function sampleRamp(ramp: readonly Rgb[], t: number, channel: 0 | 1 | 2): number {
  const position = clamp01(t) * (ramp.length - 1);
  const index = Math.min(ramp.length - 2, Math.floor(position));
  const from = ramp[index]?.[channel] ?? 0;
  const to = ramp[index + 1]?.[channel] ?? from;
  return from + (to - from) * (position - index);
}

/** 모양의 높낮이를 계산하고 빛을 비춰 명암이 있는 그림을 만든다 */
export class Painter {
  private readonly width: number;
  private readonly height: number;
  /** 색(0~1)과 투명도를 곱하지 않은 채로 담는다 */
  private readonly pixels: Float32Array;

  /** left, top은 그림 왼쪽 위의 좌표, density는 좌표 1칸에 들어가는 픽셀 수 */
  constructor(
    private readonly left: number,
    private readonly top: number,
    width: number,
    height: number,
    private readonly density: number,
    private readonly seed = 1,
  ) {
    // 나눗셈의 아주 작은 오차로 한 줄이 늘어나지 않게 한다
    this.width = Math.ceil(width * density - 1e-6);
    this.height = Math.ceil(height * density - 1e-6);
    this.pixels = new Float32Array(this.width * this.height * 4);
  }

  /** 지금까지 그린 것을 복사한다. 같은 바탕에 균열만 다르게 얹을 때 쓴다 */
  clone(): Painter {
    const { left, top, width, height, density, seed } = this;
    const copy = new Painter(left, top, width / density, height / density, density, seed);
    copy.pixels.set(this.pixels.subarray(0, copy.pixels.length));
    return copy;
  }

  add(...parts: readonly Part[]): this {
    for (const part of parts) this.paint(part);
    return this;
  }

  private paint(part: Part): void {
    const { density, seed } = this;
    const { shape, material, round = 4, shadow = 0, outline = 0 } = part;
    const margin = shadow + 1;
    const x0 = Math.max(0, Math.floor((part.bounds[0] - margin - this.left) * density));
    const y0 = Math.max(0, Math.floor((part.bounds[1] - margin - this.top) * density));
    const x1 = Math.min(this.width, Math.ceil((part.bounds[2] + margin - this.left) * density));
    const y1 = Math.min(this.height, Math.ceil((part.bounds[3] + margin - this.top) * density));
    if (x1 <= x0 || y1 <= y0) return;

    // 기울기를 재려고 오른쪽과 아래로 한 칸씩 더 계산한다
    const stride = x1 - x0 + 1;
    const inside = new Float32Array(stride * (y1 - y0 + 1));
    const heights = new Float32Array(inside.length);
    const { bump = 0, bumpScale = 0.5, grain = [1, 1] } = material;
    for (let py = y0; py <= y1; py += 1) {
      for (let px = x0; px <= x1; px += 1) {
        const x = this.left + (px + 0.5) / density;
        const y = this.top + (py + 0.5) / density;
        const i = (py - y0) * stride + px - x0;
        const depth = shape(x, y);
        inside[i] = depth;
        if (depth < -1) continue;
        let h: number;
        if (part.height) h = part.height(x, y);
        else {
          const rim = round - Math.min(Math.max(depth, 0), round);
          h = Math.sqrt(round * round - rim * rim);
        }
        if (bump > 0) h += bump * fbm(x * bumpScale * grain[0], y * bumpScale * grain[1], seed);
        heights[i] = h;
      }
    }

    const color = rgb(material.color);
    const ramp = material.metal?.map(rgb);
    const { mottle = 0, mottleScale = 0.12, gloss = 0, sharpness = 20, emission = 0 } = material;
    for (let py = y0; py < y1; py += 1) {
      for (let px = x0; px < x1; px += 1) {
        const i = (py - y0) * stride + px - x0;
        const depth = inside[i] ?? -1;
        const target = (py * this.width + px) * 4;
        const visible = part.clip ? (this.pixels[target + 3] ?? 0) : 1;
        const cover = clamp01(depth * density + 0.5) * visible;
        if (shadow > 0 && cover < 1 && depth > -shadow) {
          this.darken(target, 1 - SHADOW_ALPHA * (1 + depth / shadow) ** 2);
        }
        if (cover <= 0) continue;

        const h = heights[i] ?? 0;
        const n = normalize(
          -((heights[i + 1] ?? h) - h) * density,
          -((heights[i + stride] ?? h) - h) * density,
          1,
        );
        const diffuse = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
        const shine =
          gloss * Math.max(0, n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]) ** sharpness;
        const x = this.left + (px + 0.5) / density;
        const y = this.top + (py + 0.5) / density;
        const tone =
          1 +
          (mottle > 0
            ? mottle * fbm(x * mottleScale * grain[0], y * mottleScale * grain[1], seed + 57, 3)
            : 0);
        const edge = outline > 0 ? 0.42 + 0.58 * smoothstep(0, outline, depth) : 1;
        // 위를 향한 면일수록 밝은 쪽을 비춘다
        const mirror = 0.5 - n[1] * n[2] * 0.95 - n[0] * 0.22;
        for (const channel of [0, 1, 2] as const) {
          const lit = ramp
            ? sampleRamp(ramp, mirror * (0.85 + 0.15 * tone), channel) * tone
            : color[channel] * tone * (0.34 - n[1] * 0.12 + diffuse * 0.86);
          const value = (lit * (1 - emission) + color[channel] * emission) * edge + shine;
          this.blend(target, channel, value, cover);
        }
        const alpha = this.pixels[target + 3] ?? 0;
        this.pixels[target + 3] = cover + alpha * (1 - cover);
      }
    }
  }

  private darken(target: number, amount: number): void {
    for (let channel = 0; channel < 3; channel += 1) {
      this.pixels[target + channel] = (this.pixels[target + channel] ?? 0) * amount;
    }
  }

  private blend(target: number, channel: number, value: number, cover: number): void {
    const alpha = this.pixels[target + 3] ?? 0;
    const before = this.pixels[target + channel] ?? 0;
    const total = cover + alpha * (1 - cover);
    this.pixels[target + channel] =
      (clamp01(value) * cover + before * alpha * (1 - cover)) / Math.max(total, 1e-4);
  }

  toCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.width;
    canvas.height = this.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D 캔버스를 만들 수 없습니다');
    const image = context.createImageData(this.width, this.height);
    // Uint8ClampedArray가 반올림과 범위 제한을 맡는다
    for (let i = 0; i < this.pixels.length; i += 1) image.data[i] = (this.pixels[i] ?? 0) * 255;
    context.putImageData(image, 0, 0);
    return canvas;
  }
}
