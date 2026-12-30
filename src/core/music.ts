import { MOOD_STEP_METERS, type LayerId } from '../config/balance';
import { CHORDS, MODE_PATTERNS, MUSIC, PATTERNS, type Stem } from '../config/sound';
import { getLayerPosition } from './layers';

/** BGM이 따라가는 게임의 상황 */
export interface MusicState {
  readonly depth: number;
  /** 게임 밖의 화면. 조용한 곡이 나온다 */
  readonly calm: boolean;
  readonly battle: boolean;
  readonly fever: boolean;
  /** 지금 쓰는 장비가 임계 돌파 중인지 */
  readonly overdrive: boolean;
}

/** 한 마디 동안 바뀌지 않는 값. 마디 중간에 박자와 화음이 뒤틀리지 않게 한다 */
export interface MusicBar {
  readonly layer: LayerId;
  readonly level: number;
  readonly bpm: number;
}

export interface MusicNote {
  readonly stem: Stem;
  /** 가장 낮은 음에서 올라간 반음 수. 음높이가 없는 악기는 0 */
  readonly semitone: number;
}

const HIT = 'x';
const OCTAVE = 12;

/** 100m마다 한 단계씩 오르는 긴박함 */
export function getMusicLevel(depth: number): number {
  return Math.min(MUSIC.maxLevel, Math.floor(depth / MOOD_STEP_METERS));
}

export function createBar({ depth, calm }: MusicState): MusicBar {
  const level = calm ? 0 : getMusicLevel(depth);
  return {
    level,
    layer: getLayerPosition(calm ? 0 : depth).layer.id,
    bpm: MUSIC.baseBpm + MUSIC.bpmPerLevel * level,
  };
}

export function getStepSeconds({ bpm }: MusicBar): number {
  return 60 / bpm / MUSIC.stepsPerBeat;
}

/** 이 단계의 악보에서 step번째 칸에 소리가 나는지 */
function plays(stem: keyof typeof PATTERNS, level: number, step: number): boolean {
  let pattern = '';
  for (const [fromLevel, candidate] of PATTERNS[stem]) {
    if (level >= fromLevel) pattern = candidate;
  }
  return pattern[step] === HIT;
}

/** 이 칸에서 울릴 음. bar는 곡이 시작된 뒤의 마디 번호 */
export function composeStep(
  state: MusicState,
  { layer, level }: MusicBar,
  bar: number,
  step: number,
): MusicNote[] {
  const chords = CHORDS[layer];
  const chord = chords[bar % chords.length] ?? CHORDS.crust[0] ?? [];
  const root = chord[0] ?? 0;
  const notes: MusicNote[] = [];
  const add = (stem: Stem, semitone = 0) => notes.push({ stem, semitone });
  // 화음을 오르내리며 쌓는다
  const climb = (index: number) =>
    (chord[index % chord.length] ?? 0) + (Math.floor(index / chord.length) % 2) * OCTAVE;

  if (step === 0) for (const semitone of chord) add('pad', semitone);
  if (state.calm) {
    if (plays('arp', 0, step)) add('arp', climb(step / MUSIC.stepsPerBeat));
    return notes;
  }

  if (plays('bass', level, step)) add('bass', root - OCTAVE);
  if (plays('dread', level, step)) add('dread', root - OCTAVE);
  for (const drum of ['kick', 'hat', 'snare'] as const) {
    if (plays(drum, level, step)) add(drum);
  }
  if (state.battle) {
    // 전투 중에는 가락 대신 북과 날카로운 화음이 나온다
    if (MODE_PATTERNS.battle[step] === HIT) add('battle');
    if (MODE_PATTERNS.stab[step] === HIT) add('stab', root);
  } else {
    if (plays('arp', level, step)) add('arp', climb(step));
    if (state.fever && MODE_PATTERNS.fever[step] === HIT) add('fever', climb(step + 1));
  }
  if (state.overdrive && MODE_PATTERNS.alarm[step] === HIT) add('alarm');
  return notes;
}
