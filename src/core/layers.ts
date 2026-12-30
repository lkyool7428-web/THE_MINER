import { LAYERS, MOOD_STEP_METERS, type Layer } from '../config/balance';

export interface LayerPosition {
  readonly layer: Layer;
  /** 이어지는 아래층. 마지막 층이면 null */
  readonly next: Layer | null;
  /** 층 안에서 내려온 정도. 0에서 시작해 1보다 작고, 일정 깊이마다 한 단계씩 커진다 */
  readonly progress: number;
}

/** 이 깊이가 어느 층의 어디쯤인지 */
export function getLayerPosition(depth: number): LayerPosition {
  let index = 0;
  LAYERS.forEach((layer, i) => {
    if (depth >= layer.fromDepth) index = i;
  });
  const layer = LAYERS[index] ?? LAYERS[0];
  const next = LAYERS[index + 1] ?? null;
  if (!next) return { layer, next, progress: 0 };
  const steps = Math.floor((depth - layer.fromDepth) / MOOD_STEP_METERS);
  return { layer, next, progress: (steps * MOOD_STEP_METERS) / (next.fromDepth - layer.fromDepth) };
}
