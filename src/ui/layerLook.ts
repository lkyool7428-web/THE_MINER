import type { LayerId } from '../config/balance';
import { LAYER_LOOKS, MAX_GLOW } from '../config/theme';
import { getLayerPosition } from '../core/layers';

const CHANNELS: readonly number[] = [16, 8, 0];

function mix(from: number, to: number, amount: number): number {
  return CHANNELS.reduce((color, shift) => {
    const start = (from >> shift) & 0xff;
    return color | (Math.round(start + (((to >> shift) & 0xff) - start) * amount) << shift);
  }, 0);
}

/** 두 색을 겹쳐 어둡게 한다 */
export function multiply(a: number, b: number): number {
  return CHANNELS.reduce(
    (color, shift) =>
      color | (Math.round((((a >> shift) & 0xff) * ((b >> shift) & 0xff)) / 255) << shift),
    0,
  );
}

export function gray(brightness: number): number {
  return Math.round(brightness * 255) * 0x010101;
}

/** 이 깊이의 모습. 내려갈수록 아래층에 조금씩 가까워진다 */
export function getLayerLook(depth: number): {
  id: LayerId;
  tint: number;
  glow: number;
  shards: readonly number[];
} {
  const { layer, next, progress } = getLayerPosition(depth);
  const look = LAYER_LOOKS[layer.id];
  const nextGlow = next ? LAYER_LOOKS[next.id].glow : MAX_GLOW;
  return {
    id: layer.id,
    tint: mix(0xffffff, look.tintTo, progress),
    glow: look.glow + (nextGlow - look.glow) * progress,
    shards: look.shards,
  };
}
