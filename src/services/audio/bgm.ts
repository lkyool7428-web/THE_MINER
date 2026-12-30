import { INSTRUMENTS, MUSIC, PITCHED_STEMS, type Stem } from '../../config/sound';
import {
  composeStep,
  createBar,
  getStepSeconds,
  type MusicBar,
  type MusicNote,
  type MusicState,
} from '../../core/music';
import { playSpec } from './synth';

const SEMITONES = 12;

/**
 * 게임 상황에 맞춰 곡을 이어서 연주한다.
 * 곡을 갈아 끼우지 않고 다음 음부터 바꾸므로, 울리던 음은 끝까지 울리고 박자가 이어진다.
 */
export class Bgm {
  /** 음높이가 있는 악기만 지나는 필터. 깊어질수록 소리가 트인다 */
  private readonly tone: BiquadFilterNode;
  private readonly mix: GainNode;
  private readonly pause: GainNode;
  private state: MusicState = {
    depth: 0,
    calm: true,
    battle: false,
    fever: false,
    overdrive: false,
  };
  private bar: MusicBar = createBar(this.state);
  private barIndex = 0;
  private step = 0;
  private nextAt = 0;

  constructor(
    private readonly context: BaseAudioContext,
    output: AudioNode,
  ) {
    this.mix = context.createGain();
    this.mix.gain.value = MUSIC.loudness.base;
    this.pause = context.createGain();
    this.mix.connect(this.pause).connect(output);
    this.tone = context.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = MUSIC.brightness.baseHz;
    this.tone.connect(this.mix);
  }

  setState(state: MusicState): void {
    this.state = state;
  }

  /** 게임이 멈춘 동안 작게 줄인다 */
  setPaused(paused: boolean): void {
    this.pause.gain.setTargetAtTime(
      paused ? MUSIC.pausedGain : 1,
      this.context.currentTime,
      MUSIC.fadeSeconds,
    );
  }

  /** until초까지 울릴 음을 미리 예약한다 */
  schedule(until: number): void {
    const now = this.context.currentTime;
    // 오래 멈췄다 돌아오면 밀린 음을 한꺼번에 내지 않고 지금부터 이어 간다
    if (this.nextAt < now) this.nextAt = now;
    while (this.nextAt < until) {
      if (this.step === 0) this.startBar();
      for (const note of composeStep(this.state, this.bar, this.barIndex, this.step)) {
        this.play(note, this.nextAt);
      }
      this.nextAt += getStepSeconds(this.bar);
      this.step += 1;
      if (this.step === MUSIC.stepsPerBar) {
        this.step = 0;
        this.barIndex += 1;
      }
    }
  }

  private startBar(): void {
    this.bar = createBar(this.state);
    const { base, perLevel } = MUSIC.loudness;
    this.mix.gain.setTargetAtTime(
      base + perLevel * this.bar.level,
      this.nextAt,
      MUSIC.fadeSeconds,
    );
    const { baseHz, perLevelHz } = MUSIC.brightness;
    this.tone.frequency.setTargetAtTime(
      baseHz + perLevelHz * this.bar.level,
      this.nextAt,
      MUSIC.fadeSeconds,
    );
  }

  private play({ stem, semitone }: MusicNote, at: number): void {
    const pitched = PITCHED_STEMS.has(stem);
    const pitch = pitched ? MUSIC.rootHz * 2 ** (semitone / SEMITONES) : 1;
    for (const spec of INSTRUMENTS[stem as Stem]) {
      playSpec(this.context, pitched ? this.tone : this.mix, spec, at, { pitch });
    }
  }
}
