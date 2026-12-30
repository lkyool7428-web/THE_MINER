import * as Phaser from 'phaser';
import { COLORS, TIMER } from '../config/theme';
import { getSecondsLeft, isTimeLow, type TimeState } from '../core/timeLimit';
import { getSettings } from '../services/settings';
import { FloatingText } from './FloatingText';
import { addText } from './view';

/** 화면 위의 남은 시간과 시간 보너스 */
export class TimerView {
  private readonly text: Phaser.GameObjects.Text;
  private readonly bonusText: FloatingText;
  private low = false;

  constructor(private readonly scene: Phaser.Scene) {
    this.text = addText(scene, TIMER.x, TIMER.y, '', TIMER.size);
    this.bonusText = new FloatingText(
      scene,
      TIMER.bonusY,
      TIMER.bonusRise,
      TIMER.bonusMs,
      TIMER.bonusX,
    );
  }

  /** 깜빡임도 남은 시간에 맞추므로 시간이 멈추면 함께 멈춘다 */
  update(state: TimeState): void {
    this.text.setText(`${getSecondsLeft(state)}초`);
    const low = isTimeLow(state);
    if (low !== this.low) {
      this.low = low;
      this.text.setColor(low ? COLORS.timeLowText : COLORS.text);
    }
    const dimmed =
      low &&
      !getSettings().reduceFlash &&
      state.timeLeftMs > 0 &&
      Math.floor(state.timeLeftMs / TIMER.blinkMs) % 2 === 0;
    this.text.setAlpha(dimmed ? TIMER.blinkAlpha : 1);
  }

  /** seconds는 실제로 늘어난 초. 이미 최대치라 늘지 않았으면 0 */
  playBonus(seconds: number): void {
    this.bonusText.show(seconds > 0 ? `+${seconds}초` : '가득!', COLORS.healText, {
      size: TIMER.bonusSize,
    });
    this.scene.tweens.killTweensOf(this.text);
    this.text.setScale(TIMER.bounceScale);
    this.scene.tweens.add({
      targets: this.text,
      scale: 1,
      ease: 'Back.easeOut',
      duration: TIMER.bounceMs,
    });
  }
}
