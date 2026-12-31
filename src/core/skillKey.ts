import { SKILL_ORDER, type SkillKind } from '../config/balance';
import type { KeyPress } from './spaceKey';

/** 숫자 1, 2, 3으로 쓰는 스킬. 길게 눌러 반복되는 입력과 단축키는 무시한다 */
export function getSkillKey({ code, repeat, ctrlKey, altKey, metaKey }: KeyPress): SkillKind | null {
  if (repeat || ctrlKey || altKey || metaKey) return null;
  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
  return SKILL_ORDER[Number(digit) - 1] ?? null;
}
