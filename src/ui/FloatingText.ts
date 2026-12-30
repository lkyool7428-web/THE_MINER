import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS } from '../config/theme';
import { addText } from './view';

const FONT_SIZE = 18;

/** 떠오르며 사라지는 문구. 연타 중 겹치지 않게 글자 하나를 다시 쓴다 */
export class FloatingText {
  private readonly text: Phaser.GameObjects.Text;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly y: number,
    private readonly rise: number,
    private readonly durationMs: number,
    x: number = SCREEN.width / 2,
  ) {
    this.text = addText(scene, x, y, '', FONT_SIZE).setStroke('#1b1410', 5);
  }

  show(
    message: string,
    color: string = COLORS.text,
    { size = FONT_SIZE, ms = this.durationMs }: { size?: number; ms?: number } = {},
  ): void {
    this.scene.tweens.killTweensOf(this.text);
    this.text.setFontSize(size).setText(message).setColor(color).setAlpha(1).setY(this.y);
    this.scene.tweens.add({
      targets: this.text,
      y: this.y - this.rise,
      alpha: 0,
      ease: 'Quad.easeIn',
      duration: ms,
    });
  }
}
