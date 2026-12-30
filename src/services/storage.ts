import { VOLUME } from '../config/sound';

export interface BestRecord {
  readonly depth: number;
  readonly hasDiamond: boolean;
}

type RecordStorage = Pick<Storage, 'getItem' | 'setItem'>;

const BEST_KEY = 'blue-diamond-mine.best';

const NICKNAME_KEY = 'blue-diamond-mine.nickname';

/** 지난번에 등록한 닉네임. 없으면 빈 글자 */
export function loadNickname(): string {
  try {
    return localStorage.getItem(NICKNAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveNickname(nickname: string): void {
  try {
    localStorage.setItem(NICKNAME_KEY, nickname);
  } catch {
    // 저장하지 못해도 다음에 다시 입력하면 된다
  }
}

export interface Settings {
  readonly reduceShake: boolean;
  readonly reduceFlash: boolean;
  /** 0부터 VOLUME.max까지 */
  readonly bgmVolume: number;
  readonly sfxVolume: number;
  readonly bgmMuted: boolean;
  readonly sfxMuted: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  reduceShake: false,
  reduceFlash: false,
  bgmVolume: VOLUME.defaultBgm,
  sfxVolume: VOLUME.defaultSfx,
  bgmMuted: false,
  sfxMuted: false,
};

function toVolume(value: unknown, fallback: number): number {
  const valid = Number.isInteger(value) && Number(value) >= 0 && Number(value) <= VOLUME.max;
  return valid ? Number(value) : fallback;
}

const SETTINGS_KEY = 'blue-diamond-mine.settings';

/** 기기에 저장된 설정. 없거나 망가진 값은 처음 값으로 본다 */
export function loadSettings(getStorage: () => RecordStorage = () => localStorage): Settings {
  try {
    const saved = JSON.parse(getStorage().getItem(SETTINGS_KEY) ?? 'null') as Partial<
      Record<keyof Settings, unknown>
    > | null;
    return {
      reduceShake: saved?.reduceShake === true,
      reduceFlash: saved?.reduceFlash === true,
      bgmVolume: toVolume(saved?.bgmVolume, DEFAULT_SETTINGS.bgmVolume),
      sfxVolume: toVolume(saved?.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      bgmMuted: saved?.bgmMuted === true,
      sfxMuted: saved?.sfxMuted === true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(
  settings: Settings,
  getStorage: () => RecordStorage = () => localStorage,
): void {
  try {
    getStorage().setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // 저장하지 못해도 이번에 켠 동안에는 적용된다
  }
}

/** 기기에 저장된 최고 기록. 없거나 값이 망가졌거나 저장소를 쓸 수 없으면 null */
export function loadBest(getStorage: () => RecordStorage = () => localStorage): BestRecord | null {
  try {
    const value: unknown = JSON.parse(getStorage().getItem(BEST_KEY) ?? 'null');
    if (typeof value !== 'object' || value === null) return null;
    const { depth, hasDiamond } = value as Partial<Record<keyof BestRecord, unknown>>;
    if (typeof depth !== 'number' || !Number.isInteger(depth) || depth < 0) return null;
    return { depth, hasDiamond: hasDiamond === true };
  } catch {
    return null;
  }
}

/** 이전 기록보다 깊으면 저장하고 true를 돌려준다 */
export function saveIfBest(
  record: BestRecord,
  getStorage: () => RecordStorage = () => localStorage,
): boolean {
  const best = loadBest(getStorage);
  if (record.depth <= (best?.depth ?? 0)) return false;
  try {
    getStorage().setItem(BEST_KEY, JSON.stringify(record));
  } catch {
    // 저장소가 막힌 환경(사생활 보호 모드 등)에서도 게임은 계속되어야 한다
  }
  return true;
}
