import * as Phaser from 'phaser';
import { COLORS, FONT_FAMILY, RENDER_SCALE } from '../config/theme';

/** 360×640 좌표를 그대로 쓰면서 선명하게 그리도록 카메라를 맞춘다 */
export function setupCamera(scene: Phaser.Scene): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE);
}

export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  fontSize: number,
  color: string = COLORS.text,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: FONT_FAMILY,
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color,
      align: 'center',
      // 한글 윗부분이 잘리지 않게 여백을 둔다
      padding: { x: 2, y: 3 },
    })
    .setResolution(RENDER_SCALE)
    .setOrigin(0.5);
}
