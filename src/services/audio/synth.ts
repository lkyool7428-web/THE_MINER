import type { SoundSpec } from '../../config/sound';

/** 소리를 끝까지 줄일 때의 크기. 지수 곡선은 0에 닿을 수 없다 */
const SILENT = 0.0001;
const DEFAULT_ATTACK_MS = 3;
const NOISE_SECONDS = 2;

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** 거친 소리의 바탕. 한 번만 만들어 함께 쓴다 */
function getNoise(context: BaseAudioContext): AudioBuffer {
  const existing = noiseBuffers.get(context);
  if (existing) return existing;
  const buffer = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
  noiseBuffers.set(context, buffer);
  return buffer;
}

export interface PlayOptions {
  /** 음높이 배율 */
  readonly pitch?: number;
  readonly gain?: number;
  readonly onEnded?: () => void;
}

/** 값에 적힌 대로 소리를 만들어 at초에 낸다 */
export function playSpec(
  context: BaseAudioContext,
  output: AudioNode,
  spec: SoundSpec,
  at: number,
  { pitch = 1, gain = 1, onEnded }: PlayOptions = {},
): void {
  const start = at + (spec.delayMs ?? 0) / 1000;
  const end = start + spec.ms / 1000;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(SILENT, start);
  const peak = spec.gain * gain;
  const loudAt = start + (spec.attackMs ?? DEFAULT_ATTACK_MS) / 1000;
  envelope.gain.linearRampToValueAtTime(peak, loudAt);
  envelope.gain.setValueAtTime(peak, loudAt + (spec.holdMs ?? 0) / 1000);
  envelope.gain.exponentialRampToValueAtTime(SILENT, end);
  envelope.connect(output);

  let source: AudioScheduledSourceNode;
  if (spec.type === 'tone') {
    const oscillator = context.createOscillator();
    oscillator.type = spec.wave;
    glide(oscillator.frequency, spec.from * pitch, spec.to * pitch, start, end);
    oscillator.connect(envelope);
    oscillator.start(start);
    source = oscillator;
  } else {
    const noise = context.createBufferSource();
    noise.buffer = getNoise(context);
    noise.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = spec.filter;
    filter.Q.value = spec.q ?? 0.7;
    glide(filter.frequency, spec.from * pitch, spec.to * pitch, start, end);
    noise.connect(filter).connect(envelope);
    // 연타해도 매번 똑같이 들리지 않게 시작하는 자리를 바꾼다
    noise.start(start, Math.random() * NOISE_SECONDS);
    source = noise;
  }
  source.stop(end);
  source.onended = () => {
    envelope.disconnect();
    onEnded?.();
  };
}

function glide(param: AudioParam, from: number, to: number, start: number, end: number): void {
  param.setValueAtTime(from, start);
  if (to !== from) param.exponentialRampToValueAtTime(to, end);
}
