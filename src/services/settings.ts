import { loadSettings, saveSettings, type Settings } from './storage';

let current = loadSettings();

/** 지금 설정. 바꾸면 진행 중인 판에도 바로 적용되도록 쓸 때마다 읽는다 */
export function getSettings(): Settings {
  return current;
}

export function toggleSetting(key: keyof Settings): void {
  current = { ...current, [key]: !current[key] };
  saveSettings(current);
}
