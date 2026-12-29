import * as Phaser from 'phaser';
import { COLORS } from '../config/theme';

/** 파란 다이아몬드 그림. 가운데가 (x, y)이고 원래 너비는 120 */
export function addDiamond(
  scene: Phaser.Scene,
  x: number,
  y: number,
  scale = 1,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y }).setScale(scale);
  g.fillStyle(COLORS.diamond).fillTriangle(-60, -20, 60, -20, 0, 55);
  g.fillStyle(COLORS.diamondLight)
    .fillTriangle(-60, -20, -35, -55, -20, -20)
    .fillTriangle(-20, -20, 0, -55, 20, -20)
    .fillTriangle(60, -20, 35, -55, 20, -20);
  g.fillStyle(COLORS.diamond)
    .fillTriangle(-35, -55, 0, -55, -20, -20)
    .fillTriangle(35, -55, 0, -55, 20, -20);
  return g;
}
