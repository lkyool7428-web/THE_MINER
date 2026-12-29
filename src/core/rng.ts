/** 0 이상 1 미만의 난수를 돌려주는 함수 */
export type Rng = () => number;

/** 같은 시드면 항상 같은 순서의 난수를 만든다 (mulberry32) */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
