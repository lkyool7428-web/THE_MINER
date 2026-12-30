import { describe, expect, it } from 'vitest';
import { isNewSpacePress, isSpaceKey } from '../src/core/spaceKey';

const key = (change = {}) => ({
  code: 'Space',
  repeat: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...change,
});

describe('스페이스바', () => {
  it('길게 눌러 반복 입력이 이어져도 1회로 센다', () => {
    const held = [key(), ...Array.from({ length: 50 }, () => key({ repeat: true }))];
    expect(held.filter(isNewSpacePress)).toHaveLength(1);
  });

  it('반복 입력도 스페이스바로는 알아보아 스크롤을 막을 수 있다', () => {
    expect(isSpaceKey(key({ repeat: true }))).toBe(true);
  });

  it.each([{ code: 'Enter' }, { ctrlKey: true }, { altKey: true }, { metaKey: true }])(
    '다른 키나 단축키는 입력이 아니다: %j',
    (change) => expect(isNewSpacePress(key(change))).toBe(false),
  );
});
