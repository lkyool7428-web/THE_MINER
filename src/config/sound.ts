import type { LayerId } from './balance';

// 소리의 값(음높이, 길이, 크기, 악보). 모든 소리는 외부 파일 없이 이 값으로 만들어 낸다.
// 게임 규칙 수치는 balance.ts에, 화면 표시용 값은 theme.ts에 둔다.

/** 음이 있는 소리. from에서 to로 음높이(Hz)가 미끄러진다 */
export interface ToneSpec {
  readonly type: 'tone';
  readonly wave: OscillatorType;
  readonly from: number;
  readonly to: number;
  readonly ms: number;
  readonly gain: number;
  readonly delayMs?: number;
  readonly attackMs?: number;
  /** 가장 커진 뒤 작아지기 전까지 그대로 끄는 시간 */
  readonly holdMs?: number;
}

/** 음이 없는 거친 소리. 거르는 높이(Hz)가 from에서 to로 움직인다 */
export interface NoiseSpec {
  readonly type: 'noise';
  readonly filter: 'lowpass' | 'bandpass' | 'highpass';
  readonly from: number;
  readonly to: number;
  readonly q?: number;
  readonly ms: number;
  readonly gain: number;
  readonly delayMs?: number;
  readonly attackMs?: number;
  readonly holdMs?: number;
}

export type SoundSpec = ToneSpec | NoiseSpec;

/** 층마다 바위의 재질이 다르므로 때리는 소리도 다르다 */
export const HIT_SOUNDS: Readonly<Record<LayerId, readonly SoundSpec[]>> = {
  crust: [
    { type: 'noise', filter: 'lowpass', from: 1500, to: 350, ms: 75, gain: 0.5 },
    { type: 'tone', wave: 'triangle', from: 170, to: 75, ms: 85, gain: 0.45 },
  ],
  mantle: [
    { type: 'noise', filter: 'bandpass', from: 1900, to: 800, q: 1.2, ms: 65, gain: 0.7 },
    { type: 'tone', wave: 'triangle', from: 230, to: 100, ms: 80, gain: 0.42 },
  ],
  outerCore: [
    { type: 'noise', filter: 'bandpass', from: 2600, to: 1300, q: 1.5, ms: 60, gain: 0.55 },
    { type: 'tone', wave: 'sine', from: 430, to: 350, ms: 130, gain: 0.26 },
    { type: 'tone', wave: 'triangle', from: 150, to: 80, ms: 80, gain: 0.35 },
  ],
  innerCore: [
    { type: 'noise', filter: 'highpass', from: 3200, to: 2400, ms: 45, gain: 0.3 },
    { type: 'tone', wave: 'sine', from: 890, to: 860, ms: 150, gain: 0.18 },
    { type: 'tone', wave: 'sine', from: 1420, to: 1400, ms: 100, gain: 0.09 },
    { type: 'tone', wave: 'triangle', from: 180, to: 90, ms: 80, gain: 0.35 },
  ],
};

export const SOUNDS = {
  /** 블록이 깨져 내려갈 때 타격음에 겹친다 */
  blockBroken: [
    { type: 'noise', filter: 'lowpass', from: 2200, to: 240, ms: 170, gain: 0.5 },
    { type: 'noise', filter: 'bandpass', from: 1200, to: 600, ms: 60, gain: 0.3, delayMs: 60 },
  ],
  /** 재료를 얻었을 때 */
  oreGained: [
    { type: 'tone', wave: 'sine', from: 1319, to: 1319, ms: 130, gain: 0.13 },
    { type: 'tone', wave: 'sine', from: 1976, to: 1976, ms: 200, gain: 0.12, delayMs: 55 },
  ],
  critical: [
    { type: 'noise', filter: 'highpass', from: 2800, to: 4200, ms: 90, gain: 0.32 },
    { type: 'tone', wave: 'square', from: 620, to: 1240, ms: 110, gain: 0.14 },
    { type: 'tone', wave: 'sine', from: 1860, to: 1860, ms: 230, gain: 0.2, delayMs: 45 },
    { type: 'tone', wave: 'triangle', from: 140, to: 55, ms: 150, gain: 0.5 },
  ],
  feverStart: [
    { type: 'noise', filter: 'bandpass', from: 350, to: 5200, q: 1.4, ms: 480, gain: 0.4, attackMs: 260 },
    { type: 'tone', wave: 'sawtooth', from: 440, to: 440, ms: 150, gain: 0.24 },
    { type: 'tone', wave: 'sawtooth', from: 554, to: 554, ms: 150, gain: 0.24, delayMs: 80 },
    { type: 'tone', wave: 'sawtooth', from: 659, to: 659, ms: 150, gain: 0.24, delayMs: 160 },
    { type: 'tone', wave: 'sawtooth', from: 880, to: 890, ms: 480, gain: 0.3, delayMs: 240 },
  ],
  tnt: [
    { type: 'noise', filter: 'highpass', from: 1800, to: 900, ms: 70, gain: 0.6 },
    { type: 'noise', filter: 'lowpass', from: 2600, to: 70, ms: 1000, gain: 0.95 },
    { type: 'tone', wave: 'sine', from: 130, to: 26, ms: 850, gain: 0.95 },
    { type: 'noise', filter: 'bandpass', from: 900, to: 250, ms: 420, gain: 0.4, delayMs: 180 },
  ],
  chainBreak: [
    { type: 'noise', filter: 'lowpass', from: 2400, to: 160, ms: 420, gain: 0.7 },
    { type: 'tone', wave: 'triangle', from: 190, to: 50, ms: 300, gain: 0.6 },
    { type: 'noise', filter: 'bandpass', from: 1700, to: 800, ms: 90, gain: 0.45, delayMs: 90 },
    { type: 'noise', filter: 'bandpass', from: 1300, to: 600, ms: 90, gain: 0.4, delayMs: 180 },
  ],
  lava: [
    { type: 'noise', filter: 'lowpass', from: 1200, to: 180, ms: 650, gain: 0.75 },
    { type: 'noise', filter: 'highpass', from: 3500, to: 5500, ms: 600, gain: 0.16, delayMs: 60 },
    { type: 'tone', wave: 'sine', from: 160, to: 45, ms: 420, gain: 0.6 },
  ],
  /** 망치로 두 번 두드리고 맑게 울린다. 제작할 때도 쓴다 */
  repair: [
    { type: 'tone', wave: 'triangle', from: 1250, to: 1180, ms: 90, gain: 0.3 },
    { type: 'noise', filter: 'highpass', from: 3000, to: 3000, ms: 35, gain: 0.25 },
    { type: 'tone', wave: 'triangle', from: 1250, to: 1180, ms: 90, gain: 0.3, delayMs: 120 },
    { type: 'noise', filter: 'highpass', from: 3000, to: 3000, ms: 35, gain: 0.25, delayMs: 120 },
    { type: 'tone', wave: 'sine', from: 1175, to: 1175, ms: 180, gain: 0.2, delayMs: 240 },
    { type: 'tone', wave: 'sine', from: 1760, to: 1760, ms: 380, gain: 0.2, delayMs: 320 },
  ],
  gearBroken: [
    { type: 'noise', filter: 'bandpass', from: 3800, to: 500, q: 0.8, ms: 280, gain: 0.7 },
    { type: 'tone', wave: 'sawtooth', from: 520, to: 70, ms: 420, gain: 0.28 },
    { type: 'tone', wave: 'triangle', from: 2100, to: 1900, ms: 110, gain: 0.2, delayMs: 70 },
    { type: 'tone', wave: 'triangle', from: 1500, to: 1320, ms: 130, gain: 0.2, delayMs: 170 },
    { type: 'tone', wave: 'triangle', from: 980, to: 820, ms: 200, gain: 0.2, delayMs: 290 },
  ],
  overdriveStart: [
    { type: 'tone', wave: 'sawtooth', from: 220, to: 440, ms: 260, gain: 0.34 },
    { type: 'tone', wave: 'square', from: 932, to: 932, ms: 90, gain: 0.2, delayMs: 220 },
    { type: 'tone', wave: 'square', from: 932, to: 932, ms: 160, gain: 0.2, delayMs: 360 },
  ],
  /** 플레이어의 칼이나 주먹이 적을 맞힘 */
  enemyHurt: [
    { type: 'noise', filter: 'bandpass', from: 3400, to: 900, q: 0.9, ms: 90, gain: 0.6 },
    { type: 'tone', wave: 'triangle', from: 260, to: 110, ms: 80, gain: 0.36 },
  ],
  centipedeAttack: [
    { type: 'noise', filter: 'bandpass', from: 1600, to: 300, q: 1.1, ms: 200, gain: 0.7 },
    { type: 'tone', wave: 'sawtooth', from: 210, to: 60, ms: 260, gain: 0.42 },
    { type: 'tone', wave: 'square', from: 95, to: 42, ms: 180, gain: 0.3 },
  ],
  dragonAttack: [
    { type: 'noise', filter: 'lowpass', from: 1500, to: 200, ms: 340, gain: 0.7 },
    { type: 'tone', wave: 'sawtooth', from: 140, to: 38, ms: 420, gain: 0.5 },
    { type: 'tone', wave: 'square', from: 71, to: 32, ms: 340, gain: 0.3 },
  ],
  dragonFlame: [
    { type: 'noise', filter: 'bandpass', from: 380, to: 2200, q: 0.6, ms: 720, gain: 1, attackMs: 90 },
    { type: 'noise', filter: 'lowpass', from: 700, to: 120, ms: 700, gain: 0.6 },
    { type: 'tone', wave: 'sawtooth', from: 100, to: 40, ms: 600, gain: 0.42 },
  ],
  /** 화석 공룡이 뼈를 부딪치며 무는 소리 */
  dinoAttack: [
    { type: 'noise', filter: 'bandpass', from: 2600, to: 700, q: 1.6, ms: 90, gain: 0.7 },
    { type: 'noise', filter: 'lowpass', from: 1100, to: 120, ms: 460, gain: 0.75 },
    { type: 'tone', wave: 'sawtooth', from: 170, to: 30, ms: 560, gain: 0.5 },
    { type: 'tone', wave: 'triangle', from: 820, to: 560, ms: 70, gain: 0.3, delayMs: 70 },
  ],
  dinoFlame: [
    { type: 'tone', wave: 'sawtooth', from: 60, to: 150, ms: 260, gain: 0.45 },
    { type: 'noise', filter: 'bandpass', from: 300, to: 2600, q: 0.6, ms: 820, gain: 1, attackMs: 70 },
    { type: 'noise', filter: 'lowpass', from: 600, to: 90, ms: 820, gain: 0.7 },
    { type: 'tone', wave: 'sawtooth', from: 120, to: 32, ms: 720, gain: 0.45, delayMs: 120 },
  ],
  /** 회전 드릴: 모터가 돌며 바위를 가는 소리 */
  skillDrill: [
    { type: 'tone', wave: 'sawtooth', from: 130, to: 420, ms: 620, gain: 0.3, attackMs: 40, holdMs: 300 },
    { type: 'tone', wave: 'square', from: 65, to: 210, ms: 620, gain: 0.2, attackMs: 40, holdMs: 300 },
    { type: 'noise', filter: 'bandpass', from: 900, to: 2600, q: 0.8, ms: 640, gain: 0.6, holdMs: 320 },
    { type: 'noise', filter: 'lowpass', from: 1800, to: 90, ms: 420, gain: 0.7, delayMs: 480 },
  ],
  skillHeal: [
    { type: 'tone', wave: 'sine', from: 523, to: 523, ms: 220, gain: 0.24 },
    { type: 'tone', wave: 'sine', from: 659, to: 659, ms: 220, gain: 0.24, delayMs: 90 },
    { type: 'tone', wave: 'sine', from: 784, to: 784, ms: 240, gain: 0.24, delayMs: 180 },
    { type: 'tone', wave: 'sine', from: 1047, to: 1047, ms: 480, gain: 0.26, delayMs: 270 },
  ],
  skillSlash: [
    { type: 'noise', filter: 'bandpass', from: 900, to: 6500, q: 1.1, ms: 240, gain: 0.75, attackMs: 60 },
    { type: 'tone', wave: 'triangle', from: 2300, to: 1500, ms: 420, gain: 0.26, delayMs: 110 },
    { type: 'tone', wave: 'sine', from: 180, to: 40, ms: 380, gain: 0.7, delayMs: 120 },
  ],
  enemyDefeated: [
    { type: 'tone', wave: 'sawtooth', from: 280, to: 36, ms: 750, gain: 0.36 },
    { type: 'noise', filter: 'lowpass', from: 1500, to: 100, ms: 600, gain: 0.55 },
    { type: 'tone', wave: 'triangle', from: 659, to: 659, ms: 140, gain: 0.22, delayMs: 220 },
    { type: 'tone', wave: 'triangle', from: 988, to: 988, ms: 380, gain: 0.22, delayMs: 330 },
  ],
} as const satisfies Readonly<Record<string, readonly SoundSpec[]>>;

export type SoundName = keyof typeof SOUNDS;

export const SFX = {
  /** 같은 소리가 겹쳐 뭉개지지 않게 두는 최소 간격 */
  minGapMs: 35,
  /** 한꺼번에 울리는 소리가 이보다 많으면 타격음처럼 흔한 소리부터 뺀다 */
  maxVoices: 26,
  /** 연타가 기계음처럼 들리지 않게 음높이를 조금씩 흔드는 폭 */
  pitchJitter: 0.07,
  /** 크리티컬 배율이 1 오를 때마다 높아지고 커지는 정도 */
  criticalPitch: 0.12,
  criticalGain: 0.12,
  /** 피버 중의 타격음은 높고 날카롭다 */
  feverPitch: 1.45,
} as const;

// ── BGM ─────────────────────────────────────────
/** 함께 울리는 악기. 상황에 따라 악기가 들어오고 빠진다 */
export type Stem =
  | 'pad'
  | 'bass'
  | 'arp'
  | 'kick'
  | 'hat'
  | 'snare'
  | 'dread'
  | 'battle'
  | 'stab'
  | 'fever'
  | 'alarm';

export const MUSIC = {
  stepsPerBar: 16,
  stepsPerBeat: 4,
  /** 이 단계부터는 더 긴박해지지 않는다. 100m가 한 단계 */
  maxLevel: 15,
  baseBpm: 92,
  bpmPerLevel: 5,
  /** 가장 낮은 음(A1). 화음은 여기에 반음 수를 더한다 */
  rootHz: 55,
  /** 단계가 오를수록 막힌 소리가 트여 날카로워진다 */
  brightness: { baseHz: 700, perLevelHz: 260 },
  /** 깊은 곳은 악기가 많아 저절로 커지므로, 얕은 곳을 키우고 깊은 곳을 줄여 효과음이 묻히지 않게 한다 */
  loudness: { base: 1.6, perLevel: -0.06 },
  /** 악기 소리가 바뀌는 데 걸리는 시간. 뚝 끊기지 않게 한다 */
  fadeSeconds: 0.35,
  /** 제작 창이 열려 게임이 멈춘 동안의 크기 */
  pausedGain: 0.45,
  /** 이만큼 앞서 음을 예약한다. 화면이 잠깐 버벅여도 박자가 흔들리지 않는다 */
  lookaheadSeconds: 0.2,
  timerMs: 40,
} as const;

/** 층마다 다른 4마디 화음. 깊은 층일수록 불안한 화음을 쓴다 */
export const CHORDS: Readonly<Record<LayerId, readonly (readonly [number, number, number])[]>> = {
  crust: [[12, 15, 19], [8, 12, 15], [15, 19, 22], [10, 14, 17]],
  mantle: [[12, 15, 19], [8, 12, 15], [17, 20, 24], [7, 11, 14]],
  outerCore: [[12, 15, 19], [13, 17, 20], [12, 15, 19], [11, 14, 17]],
  innerCore: [[12, 15, 18], [13, 17, 20], [15, 18, 21], [11, 14, 17]],
};

/** x에서 소리를 낸다. 한 마디는 16칸. 앞의 숫자는 이 악보를 쓰기 시작하는 단계 */
export const PATTERNS: Readonly<
  Record<'bass' | 'arp' | 'kick' | 'hat' | 'snare' | 'dread', readonly (readonly [number, string])[]>
> = {
  bass: [
    [0, 'x.......x.......'],
    [1, 'x.....x.x.......'],
    [3, 'x..x..x.x..x..x.'],
    [6, 'x.x.x.x.x.x.x.x.'],
    [10, 'x.xxx.xxx.xxx.xx'],
  ],
  arp: [
    [0, 'x...x...x...x...'],
    [2, 'x..x..x...x..x..'],
    [5, 'x.x.x.x.x.x.x.x.'],
    [9, 'x.xxx.xxx.xxx.xx'],
    [12, 'xxxxxxxxxxxxxxxx'],
  ],
  kick: [
    [1, 'x...............'],
    [2, 'x.......x.......'],
    [4, 'x...x...x...x...'],
    [8, 'x...x..xx...x...'],
    [13, 'x..xx..xx..xx.x.'],
  ],
  hat: [
    [3, '....x.......x...'],
    [5, '..x...x...x...x.'],
    [7, 'x.x.x.x.x.x.x.x.'],
    [11, 'xxxxxxxxxxxxxxxx'],
  ],
  snare: [
    [6, '....x.......x...'],
    [10, '....x.......x..x'],
    [14, '....x..x....x.xx'],
  ],
  /** 핵에 가까워지면 깔리는 낮은 울림 */
  dread: [
    [6, 'x...............'],
    [10, 'x.......x.......'],
  ],
};

/** 전투, 피버, 임계 돌파에서만 나오는 악보 */
export const MODE_PATTERNS = {
  battle: 'x..x..x.x.xx..x.',
  stab: 'x.....x.........',
  fever: 'xxxxxxxxxxxxxxxx',
  alarm: 'x.x.....x.x.....',
} as const;

/** 음높이가 있는 악기의 값은 from과 to가 배율이다. 1이면 악보의 음 그대로 */
export const INSTRUMENTS: Readonly<Record<Stem, readonly SoundSpec[]>> = {
  pad: [
    { type: 'tone', wave: 'sawtooth', from: 2, to: 2, ms: 3300, gain: 0.05, attackMs: 400, holdMs: 2000 },
    { type: 'tone', wave: 'sawtooth', from: 2.012, to: 2.012, ms: 3300, gain: 0.05, attackMs: 400, holdMs: 2000 },
  ],
  bass: [
    { type: 'tone', wave: 'sawtooth', from: 1, to: 1, ms: 230, gain: 0.26 },
    { type: 'tone', wave: 'sine', from: 1, to: 1, ms: 260, gain: 0.3 },
  ],
  arp: [{ type: 'tone', wave: 'triangle', from: 4, to: 4, ms: 210, gain: 0.17 }],
  kick: [{ type: 'tone', wave: 'sine', from: 135, to: 42, ms: 190, gain: 0.62 }],
  hat: [{ type: 'noise', filter: 'highpass', from: 7000, to: 7000, ms: 42, gain: 0.13 }],
  snare: [
    { type: 'noise', filter: 'bandpass', from: 1900, to: 1300, q: 0.7, ms: 140, gain: 0.36 },
    { type: 'tone', wave: 'triangle', from: 210, to: 130, ms: 90, gain: 0.2 },
  ],
  dread: [
    { type: 'tone', wave: 'sawtooth', from: 1, to: 0.944, ms: 1500, gain: 0.16, attackMs: 200 },
    { type: 'tone', wave: 'sawtooth', from: 1.06, to: 1, ms: 1500, gain: 0.12, attackMs: 200 },
  ],
  battle: [
    { type: 'tone', wave: 'triangle', from: 165, to: 62, ms: 210, gain: 0.55 },
    { type: 'noise', filter: 'lowpass', from: 800, to: 200, ms: 110, gain: 0.32 },
  ],
  stab: [
    { type: 'tone', wave: 'sawtooth', from: 2, to: 1.96, ms: 330, gain: 0.13 },
    { type: 'tone', wave: 'sawtooth', from: 2.12, to: 2.08, ms: 330, gain: 0.11 },
    { type: 'tone', wave: 'square', from: 1, to: 1, ms: 330, gain: 0.08 },
  ],
  fever: [{ type: 'tone', wave: 'square', from: 8, to: 8, ms: 110, gain: 0.075 }],
  alarm: [
    { type: 'tone', wave: 'square', from: 932, to: 932, ms: 70, gain: 0.06 },
    { type: 'tone', wave: 'sine', from: 78, to: 44, ms: 160, gain: 0.5 },
  ],
};

/** 음높이가 따로 있는 악기. 나머지는 INSTRUMENTS의 음높이를 그대로 쓴다 */
export const PITCHED_STEMS: ReadonlySet<Stem> = new Set<Stem>([
  'pad',
  'bass',
  'arp',
  'dread',
  'stab',
  'fever',
]);

/** 설정에서 고르는 음량. 0부터 max까지 한 칸씩 움직인다 */
export const VOLUME = {
  max: 10,
  step: 1,
  defaultBgm: 6,
  defaultSfx: 8,
  /** 음량이 가장 클 때 BGM이 효과음을 덮지 않게 줄이는 비율 */
  bgmGain: 0.8,
  sfxGain: 0.9,
  fadeSeconds: 0.04,
} as const;
