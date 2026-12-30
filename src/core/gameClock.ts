import { MAX_FRAME_MS } from '../config/balance';

/**
 * 프레임 사이에 게임에서 흐른 시간을 잰다.
 * Phaser의 delta는 느린 기기에서 실제보다 짧게 잘려 적이 느려지므로 직접 잰다.
 */
export class GameClock {
  constructor(private lastAt: number) {}

  /** 지난번 뒤로 흐른 시간. 멈춰 있는 동안은 0이고, 그 시간은 나중에도 더해지지 않는다 */
  step(now: number, paused: boolean): number {
    const elapsedMs = Math.min(now - this.lastAt, MAX_FRAME_MS);
    this.lastAt = now;
    return paused ? 0 : elapsedMs;
  }

  /** 다른 탭에 다녀온 시간을 버린다 */
  skipTo(now: number): void {
    this.lastAt = now;
  }
}
