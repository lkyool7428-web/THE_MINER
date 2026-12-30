import type { LayerId } from '../config/balance';
import { MUSIC, SFX, VOLUME, type SoundName } from '../config/sound';
import type { MusicState } from '../core/music';
import { Bgm } from './audio/bgm';
import { Sfx } from './audio/sfx';
import { getSettings, onSettingsChange } from './settings';

interface Engine {
  readonly context: AudioContext;
  readonly bgm: Bgm;
  readonly sfx: Sfx;
  readonly bgmBus: GainNode;
  readonly sfxBus: GainNode;
}

/** 브라우저가 소리를 허락하는 입력. 터치는 손을 떼는 순간에 허락된다 */
const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const;

export const CALM_MUSIC: MusicState = {
  depth: 0,
  calm: true,
  battle: false,
  fever: false,
  overdrive: false,
};

/** 첫 입력 전에는 소리를 낼 수 없어 null이다 */
let engine: Engine | null = null;
let music = CALM_MUSIC;
let musicPaused = false;

/** 소리를 쓸 준비를 한다. 처음 화면을 누르거나 키를 칠 때 켜지고, 다른 탭으로 가면 멈춘다 */
export function initSound(): void {
  for (const type of UNLOCK_EVENTS) {
    window.addEventListener(type, resume, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void engine?.context.suspend().catch(() => undefined);
    // 멈추는 중에 바로 돌아오면 아직 켜진 것처럼 보이므로 상태를 보지 않고 켠다
    else void engine?.context.resume().catch(() => undefined);
  });
  onSettingsChange(applyVolume);
  window.setInterval(() => {
    if (engine && isRunning(engine)) {
      engine.bgm.schedule(engine.context.currentTime + MUSIC.lookaheadSeconds);
    }
  }, MUSIC.timerMs);
}

export function playSound(name: SoundName): void {
  if (engine && isRunning(engine)) engine.sfx.play(name);
}

export function playHitSound(layer: LayerId, fever: boolean): void {
  if (engine && isRunning(engine)) engine.sfx.playHit(layer, fever);
}

/** 배율이 클수록 높고 크게 울린다 */
export function playCriticalSound(multiplier: number): void {
  if (!engine || !isRunning(engine)) return;
  const extra = multiplier - 2;
  engine.sfx.play('critical', {
    pitch: 1 + extra * SFX.criticalPitch,
    gain: 1 + extra * SFX.criticalGain,
  });
}

/** 매 프레임 불러도 된다. paused는 제작 창이 열려 게임이 멈췄는지 */
export function setMusic(state: MusicState, paused = false): void {
  music = state;
  engine?.bgm.setState(state);
  if (paused === musicPaused) return;
  musicPaused = paused;
  engine?.bgm.setPaused(paused);
}

function isRunning({ context }: Engine): boolean {
  return context.state === 'running';
}

/** 첫 입력에서 소리를 켜고, 전화나 다른 앱 때문에 멈춘 뒤에도 다시 켠다 */
function resume(): void {
  if (document.hidden) return;
  engine ??= createEngine();
  if (engine && !isRunning(engine)) void engine.context.resume().catch(() => undefined);
}

function createEngine(): Engine | null {
  try {
    const context = new AudioContext({ latencyHint: 'interactive' });
    // 여러 소리가 겹쳐도 찢어지지 않게 큰 소리를 눌러 준다
    const limiter = context.createDynamicsCompressor();
    limiter.connect(context.destination);
    const bgmBus = context.createGain();
    const sfxBus = context.createGain();
    bgmBus.gain.value = getBgmGain();
    sfxBus.gain.value = getSfxGain();
    bgmBus.connect(limiter);
    sfxBus.connect(limiter);
    const bgm = new Bgm(context, bgmBus);
    bgm.setState(music);
    if (musicPaused) bgm.setPaused(true);
    return { context, bgm, sfx: new Sfx(context, sfxBus), bgmBus, sfxBus };
  } catch {
    // 소리를 낼 수 없는 기기에서도 게임은 계속되어야 한다
    return null;
  }
}

/** 귀에는 크기가 곱절로 느껴지므로 제곱해 고르게 커지게 한다 */
function toGain(volume: number, muted: boolean): number {
  return muted ? 0 : (volume / VOLUME.max) ** 2;
}

function getBgmGain(): number {
  const { bgmVolume, bgmMuted } = getSettings();
  return toGain(bgmVolume, bgmMuted) * VOLUME.bgmGain;
}

function getSfxGain(): number {
  const { sfxVolume, sfxMuted } = getSettings();
  return toGain(sfxVolume, sfxMuted) * VOLUME.sfxGain;
}

function applyVolume(): void {
  if (!engine) return;
  const now = engine.context.currentTime;
  engine.bgmBus.gain.setTargetAtTime(getBgmGain(), now, VOLUME.fadeSeconds);
  engine.sfxBus.gain.setTargetAtTime(getSfxGain(), now, VOLUME.fadeSeconds);
}
