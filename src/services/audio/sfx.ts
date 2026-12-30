import type { LayerId } from '../../config/balance';
import { HIT_SOUNDS, SFX, SOUNDS, type SoundName, type SoundSpec } from '../../config/sound';
import { playSpec, type PlayOptions } from './synth';

/** 효과음을 낸다. 연타로 소리가 뭉개지거나 휴대폰이 버벅이지 않게 수를 제한한다 */
export class Sfx {
  private voices = 0;
  private readonly lastAt = new Map<string, number>();

  constructor(
    private readonly context: BaseAudioContext,
    private readonly output: AudioNode,
  ) {}

  play(name: SoundName, options: PlayOptions = {}): void {
    this.playAll(name, SOUNDS[name], options);
  }

  /** 가장 자주 나는 소리라 붐빌 때는 건너뛴다 */
  playHit(layer: LayerId, fever: boolean): void {
    if (this.voices >= SFX.maxVoices) return;
    const jitter = 1 + (Math.random() * 2 - 1) * SFX.pitchJitter;
    this.playAll('hit', HIT_SOUNDS[layer], { pitch: jitter * (fever ? SFX.feverPitch : 1) });
  }

  private playAll(key: string, specs: readonly SoundSpec[], options: PlayOptions): void {
    const now = this.context.currentTime;
    if (now - (this.lastAt.get(key) ?? -Infinity) < SFX.minGapMs / 1000) return;
    this.lastAt.set(key, now);
    for (const spec of specs) {
      this.voices += 1;
      playSpec(this.context, this.output, spec, now, {
        ...options,
        onEnded: () => {
          this.voices -= 1;
        },
      });
    }
  }
}
