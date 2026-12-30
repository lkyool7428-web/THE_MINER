import { LAST_LAYER_MOOD_METERS, LAYERS, MOOD_STEP_METERS, type Layer } from '../config/balance';

export interface LayerPosition {
  readonly layer: Layer;
  /** 이어지는 아래층. 마지막 층이면 null */
  readonly next: Layer | null;
  /** 층 안에서 내려온 정도. 0에서 시작해 일정 깊이마다 한 단계씩 커지고 1을 넘지 않는다 */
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
  const length = next ? next.fromDepth - layer.fromDepth : LAST_LAYER_MOOD_METERS;
  const steps = Math.floor((depth - layer.fromDepth) / MOOD_STEP_METERS);
  return { layer, next, progress: Math.min(1, (steps * MOOD_STEP_METERS) / length) };
}
