import { describe, expect, it } from 'vitest';
import { loadBest, saveIfBest } from '../src/services/storage';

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
