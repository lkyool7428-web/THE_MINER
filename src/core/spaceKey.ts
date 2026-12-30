export interface KeyPress {
  readonly code: string;
  readonly repeat: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
}

/** 다른 키와 함께 누르지 않은 스페이스바인지. 한글 입력 상태에서도 같게 글쇠 위치로 판단한다 */
export function isSpaceKey({ code, ctrlKey, altKey, metaKey }: KeyPress): boolean {
  return code === 'Space' && !ctrlKey && !altKey && !metaKey;
}

/** 새로 누른 순간인지. 길게 누를 때 자동으로 반복되는 입력은 세지 않는다 */
export function isNewSpacePress(key: KeyPress): boolean {
  return isSpaceKey(key) && !key.repeat;
}
