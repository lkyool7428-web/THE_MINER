import * as Phaser from 'phaser';
import { DIAMOND_FRAME } from './art/blockArt';
import { TEXTURE } from './art/textures';

/** 이 배율 이하로 쓸 때는 작은 그림이 더 깨끗하다 */
const SMALL_SCALE = 0.4;

/** 파란 다이아몬드 그림. 가운데가 (x, y)이고 원래 너비는 120 */
export function addDiamond(
  scene: Phaser.Scene,
  x: number,
  y: number,
  scale = 1,
): Phaser.GameObjects.Image {
  return scene.add
    .image(x, y, scale <= SMALL_SCALE ? TEXTURE.diamondSmall : TEXTURE.diamond)
    .setDisplaySize(DIAMOND_FRAME.width * scale, DIAMOND_FRAME.height * scale);
}
