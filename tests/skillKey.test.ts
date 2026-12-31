import { expect, it } from 'vitest';
import { getSkillKey } from '../src/core/skillKey';

const key = (code: string, change = {}) => ({
  code,
  repeat: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...change,
});

it('숫자 1, 2, 3은 화면에 놓인 순서대로 스킬을 쓴다', () => {
  expect(['Digit1', 'Digit2', 'Digit3'].map((code) => getSkillKey(key(code)))).toEqual([
    'drill',
    'heal',
    'slash',
  ]);
  expect(getSkillKey(key('Numpad3'))).toBe('slash');
});

it('다른 키, 반복 입력, 함께 누른 단축키는 무시한다', () => {
  expect(getSkillKey(key('Digit4'))).toBeNull();
  expect(getSkillKey(key('Space'))).toBeNull();
  expect(getSkillKey(key('Digit1', { repeat: true }))).toBeNull();
  expect(getSkillKey(key('Digit1', { ctrlKey: true }))).toBeNull();
});
