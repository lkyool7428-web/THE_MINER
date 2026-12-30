import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  hasSeenGuide,
  loadBest,
  loadSettings,
  markGuideSeen,
  saveIfBest,
  saveSettings,
} from '../src/services/storage';

function fakeStorage(initial?: string) {
  let value = initial ?? null;
  const storage = {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next;
    },
  };
  return () => storage;
}

describe('최고 기록 저장', () => {
  it('더 깊은 기록만 저장한다', () => {
    const storage = fakeStorage();
    expect(loadBest(storage)).toBeNull();
    expect(saveIfBest({ depth: 120, hasDiamond: false }, storage)).toBe(true);
    expect(saveIfBest({ depth: 80, hasDiamond: false }, storage)).toBe(false);
    expect(saveIfBest({ depth: 120, hasDiamond: false }, storage)).toBe(false);
    expect(loadBest(storage)).toEqual({ depth: 120, hasDiamond: false });
    expect(saveIfBest({ depth: 1001, hasDiamond: true }, storage)).toBe(true);
    expect(loadBest(storage)).toEqual({ depth: 1001, hasDiamond: true });
  });

  it.each(['망가진 값', '{"depth":"깊음"}', '{"depth":-5}', '3'])(
    '저장된 값이 잘못되면 기록이 없는 것으로 본다: %s',
    (value) => {
      expect(loadBest(fakeStorage(value))).toBeNull();
    },
  );

  it('저장소를 쓸 수 없어도 오류가 나지 않는다', () => {
    const blocked = () => {
      throw new Error('차단됨');
    };
    expect(loadBest(blocked)).toBeNull();
    expect(saveIfBest({ depth: 10, hasDiamond: false }, blocked)).toBe(true);
  });
});

describe('기기에 남는 값', () => {
  function keyedStorage(initial: Record<string, string>) {
    const values = new Map(Object.entries(initial));
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    };
    return { values, open: () => storage };
  }

  it.each(['blue-diamond-mine.best', 'blue-diamond-mine.best.v2'])('이전 규칙의 최고 기록은 지우지 않고, 지금 규칙의 기록과 섞지 않는다: %s', (oldKey) => {
    const old = '{"depth":1500,"hasDiamond":true}';
    const { values, open } = keyedStorage({ [oldKey]: old });
    expect(loadBest(open)).toBeNull();
    expect(saveIfBest({ depth: 90, hasDiamond: false }, open)).toBe(true);
    expect(loadBest(open)?.depth).toBe(90);
    expect(values.get(oldKey)).toBe(old);
  });

  it('첫 안내는 한 번만 나오고, 저장할 수 없는 기기에서는 나오지 않는다', () => {
    const { open } = keyedStorage({});
    expect(hasSeenGuide(open)).toBe(false);
    markGuideSeen(open);
    expect(hasSeenGuide(open)).toBe(true);
    const blocked = () => {
      throw new Error('막힘');
    };
    expect(hasSeenGuide(blocked)).toBe(true);
    expect(() => markGuideSeen(blocked)).not.toThrow();
  });
});

describe('설정 저장', () => {
  it('저장한 설정을 그대로 불러온다', () => {
    const storage = fakeStorage();
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
    const changed = { ...DEFAULT_SETTINGS, reduceShake: true, bgmVolume: 0, sfxVolume: 10, sfxMuted: true };
    saveSettings(changed, storage);
    expect(loadSettings(storage)).toEqual(changed);
  });

  it('음량이 없던 때에 저장한 설정도 그대로 이어 쓴다', () => {
    const storage = fakeStorage('{"reduceShake":true,"reduceFlash":false}');
    expect(loadSettings(storage)).toEqual({ ...DEFAULT_SETTINGS, reduceShake: true });
  });

  it.each([
    '망가진 값',
    '3',
    '{"reduceShake":"네"}',
    '{"bgmVolume":99,"sfxVolume":-1}',
    '{"bgmVolume":"크게","sfxVolume":2.5,"bgmMuted":1}',
  ])('잘못된 값은 처음 값으로 본다: %s', (value) => {
    expect(loadSettings(fakeStorage(value))).toEqual(DEFAULT_SETTINGS);
  });

  it('저장소를 쓸 수 없어도 오류가 나지 않는다', () => {
    const blocked = () => {
      throw new Error('막힘');
    };
    expect(loadSettings(blocked).reduceShake).toBe(false);
    expect(() => saveSettings(DEFAULT_SETTINGS, blocked)).not.toThrow();
  });
});
