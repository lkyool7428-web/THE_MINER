import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS } from '../config/theme';
import { addText } from './view';

const LABEL_SIZE = 22;

interface ButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  fontSize?: number;
  onClick: () => void;
}

/** 누른 뒤 버튼 위에서 떼면 실행되는 버튼. 꺼져 있어도 입력은 막아 채굴로 새지 않는다 */
export class Button {
  readonly parts: readonly Phaser.GameObjects.GameObject[];
  private readonly background: Phaser.GameObjects.Rectangle;
  private readonly text: Phaser.GameObjects.Text;
  private enabled = true;
  private pressed = false;

  constructor(scene: Phaser.Scene, options: ButtonOptions) {
    const { x, y, label, onClick } = options;
    this.background = scene.add
      .rectangle(
        x,
        y,
        Math.max(options.width, SCREEN.minButtonSize),
        Math.max(options.height, SCREEN.minButtonSize),
        COLORS.button,
      )
      .setInteractive({ useHandCursor: true });
    this.text = addText(scene, x, y, label, options.fontSize ?? LABEL_SIZE);
    this.parts = [this.background, this.text];

    this.background.on('pointerdown', () => {
      this.pressed = this.enabled;
      this.redraw();
    });
    this.background.on('pointerout', () => this.release());
    this.background.on('pointerup', () => {
      const clicked = this.pressed;
      this.release();
      if (clicked) onClick();
    });
  }

  setLabel(label: string): void {
    this.text.setText(label);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.pressed = false;
    this.redraw();
  }

  private release(): void {
    this.pressed = false;
    this.redraw();
  }

  private redraw(): void {
    const active = this.pressed ? COLORS.buttonPressed : COLORS.button;
    this.background.setFillStyle(this.enabled ? active : COLORS.buttonDisabled);
    this.text.setColor(this.enabled ? COLORS.text : COLORS.disabledText);
  }
}
