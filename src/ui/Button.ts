import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS } from '../config/theme';
import { addText } from './view';

const LABEL_SIZE = 22;

/** 누른 뒤 버튼 위에서 떼면 실행되는 버튼 */
export function addButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  onClick: () => void,
): void {
  const background = scene.add
    .rectangle(
      x,
      y,
      Math.max(width, SCREEN.minButtonSize),
      Math.max(height, SCREEN.minButtonSize),
      COLORS.button,
    )
    .setInteractive({ useHandCursor: true });
  addText(scene, x, y, label, LABEL_SIZE);

  let pressed = false;
  const release = () => {
    pressed = false;
    background.setFillStyle(COLORS.button);
  };
  background.on('pointerdown', () => {
    pressed = true;
    background.setFillStyle(COLORS.buttonPressed);
  });
  background.on('pointerout', release);
  background.on('pointerup', () => {
    if (!pressed) return;
    release();
    onClick();
  });
}
