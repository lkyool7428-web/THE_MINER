import { describe, expect, it } from 'vitest';
import {
  CHORDS,
  HIT_SOUNDS,
  INSTRUMENTS,
  MODE_PATTERNS,
  MUSIC,
  PATTERNS,
  SOUNDS,
  type SoundSpec,
} from '../src/config/sound';
import { composeStep, createBar, getMusicLevel, type MusicState } from '../src/core/music';

const MINING: MusicState = {
  depth: 0,
  calm: false,
  battle: false,
  fever: false,
  overdrive: false,
};

/** 네 마디 동안 나오는 음 */
function compose(changes: Partial<MusicState>) {
  const state = { ...MINING, ...changes };
  const bar = createBar(state);
  return [0, 1, 2, 3].flatMap((index) =>
    Array.from({ length: MUSIC.stepsPerBar }, (_, step) => composeStep(state, bar, index, step)).flat(),
  );
}

const stemsOf = (changes: Partial<MusicState>) => new Set(compose(changes).map(({ stem }) => stem));

describe('BGM', () => {
  it('100m마다 한 단계씩 긴박해지고 가장 높은 단계에서 멈춘다', () => {
    expect([0, 99, 100, 299, 1000].map(getMusicLevel)).toEqual([0, 0, 1, 2, 10]);
    expect(getMusicLevel(99_999)).toBe(MUSIC.maxLevel);
  });

  it('단계가 오를 때마다 빨라지고, 1초에 나오는 음이 많아진다', () => {
    const levels = Array.from({ length: MUSIC.maxLevel + 1 }, (_, level) => {
      const depth = level * 100;
      const { bpm } = createBar({ ...MINING, depth });
      return { bpm, density: compose({ depth }).length * bpm };
    });
    levels.slice(1).forEach((current, i) => {
      expect(current.bpm).toBeGreaterThan(levels[i]?.bpm ?? Infinity);
      expect(current.density).toBeGreaterThan(levels[i]?.density ?? Infinity);
    });
  });

  it('전투, 피버, 임계 돌파는 서로 다른 악기로 구별된다', () => {
    const normal = stemsOf({ depth: 400 });
    for (const stem of ['battle', 'stab', 'fever', 'alarm'] as const) {
      expect(normal.has(stem)).toBe(false);
    }
    expect(stemsOf({ depth: 400, battle: true })).toContain('battle');
    expect(stemsOf({ depth: 400, battle: true })).not.toContain('arp');
    expect(stemsOf({ depth: 400, fever: true })).toContain('fever');
    expect(stemsOf({ depth: 400, overdrive: true })).toContain('alarm');
    expect(stemsOf({ depth: 400, battle: true, overdrive: true })).toContain('alarm');
  });

  it('게임 밖에서는 깊이와 상관없이 조용한 곡이 나온다', () => {
    expect(stemsOf({ depth: 1200, calm: true })).toEqual(new Set(['pad', 'arp']));
    expect(createBar({ ...MINING, depth: 1200, calm: true })).toMatchObject({ level: 0, layer: 'crust' });
  });
});

describe('소리의 값', () => {
  it('악보는 모두 한 마디 길이이고 화음은 네 마디씩이다', () => {
    const scores = [
      ...Object.values(PATTERNS).flatMap((list) => list.map(([, score]) => score)),
      ...Object.values(MODE_PATTERNS),
    ];
    for (const score of scores) expect(score).toMatch(/^[x.]{16}$/);
    for (const chords of Object.values(CHORDS)) expect(chords).toHaveLength(4);
  });

  it('모든 소리의 높이, 길이, 크기가 소리를 낼 수 있는 범위에 있다', () => {
    const specs: SoundSpec[] = [
      ...Object.values(HIT_SOUNDS).flat(),
      ...Object.values(SOUNDS).flat(),
      ...Object.values(INSTRUMENTS).flat(),
    ];
    for (const { from, to, ms, gain, attackMs = 0, holdMs = 0 } of specs) {
      expect(Math.min(from, to)).toBeGreaterThan(0);
      expect(ms).toBeGreaterThan(attackMs + holdMs);
      expect(gain).toBeGreaterThan(0);
      expect(gain).toBeLessThanOrEqual(1);
    }
  });
});
