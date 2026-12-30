import { VOLUME } from '../config/sound';
import { loadSettings, saveSettings, type Settings } from './storage';

export type ToggleKey = 'reduceShake' | 'reduceFlash';
/** 음량을 따로 조절하는 소리의 종류 */
export type SoundChannel = 'bgm' | 'sfx';

let current = loadSettings();
const listeners: (() => void)[] = [];

/** 지금 설정. 바꾸면 진행 중인 판에도 바로 적용되도록 쓸 때마다 읽는다 */
export function getSettings(): Settings {
  return current;
}

export function onSettingsChange(listener: () => void): void {
  listeners.push(listener);
}

export function toggleSetting(key: ToggleKey): void {
  change({ [key]: !current[key] });
}

export function toggleMute(channel: SoundChannel): void {
  change(
    channel === 'bgm' ? { bgmMuted: !current.bgmMuted } : { sfxMuted: !current.sfxMuted },
  );
}

/** 음량을 한 칸씩 바꾼다. 음소거 중이었으면 바꾼 소리를 들을 수 있게 음소거를 푼다 */
export function changeVolume(channel: SoundChannel, amount: number): void {
  const volume = channel === 'bgm' ? current.bgmVolume : current.sfxVolume;
  const next = Math.min(VOLUME.max, Math.max(0, volume + amount));
  change(
    channel === 'bgm'
      ? { bgmVolume: next, bgmMuted: false }
      : { sfxVolume: next, sfxMuted: false },
  );
}

function change(changes: Partial<Settings>): void {
  current = { ...current, ...changes };
  saveSettings(current);
  for (const listener of listeners) listener();
}
