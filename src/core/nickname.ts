import { RANKING } from '../config/balance';

const UNSAFE_CHARACTERS = /[\p{C}\p{Zl}\p{Zp}]/u;

/** 앞뒤 공백을 뺀 닉네임. 규칙에 맞지 않으면 null. 서버에서도 같은 규칙으로 다시 검사한다 */
export function parseNickname(raw: string): string | null {
  const name = raw.normalize('NFC').trim();
  const { min, max } = RANKING.nicknameLength;
  const { length } = [...name];
  if (length < min || length > max || UNSAFE_CHARACTERS.test(name)) return null;
  return name;
}
