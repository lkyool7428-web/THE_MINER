import type * as Phaser from 'phaser';
import { COLORS } from '../config/theme';
import type { SpecialKind } from '../core/mining';

/** 특수 블록의 표식. 96×96 기준이며, 광석(네모 조각)과 헷갈리지 않게 모양을 다르게 한다 */
export function drawSpecial(g: Phaser.GameObjects.Graphics, kind: SpecialKind): void {
  switch (kind) {
    case 'tnt':
      g.fillStyle(COLORS.crack).fillRect(14, 26, 68, 58);
      g.fillStyle(COLORS.tnt).fillRect(18, 30, 18, 50).fillRect(39, 30, 18, 50).fillRect(60, 30, 18, 50);
      g.fillStyle(COLORS.tntBand).fillRect(18, 46, 60, 16);
      g.lineStyle(5, COLORS.tntBand).lineBetween(48, 30, 56, 14);
      g.fillStyle(COLORS.lavaLight).fillCircle(58, 12, 7);
      return;
    case 'water':
      for (const [x, y, r] of [[34, 56, 18], [66, 40, 13], [66, 74, 9]] as const) {
        g.fillStyle(COLORS.crack).fillCircle(x, y, r + 3);
        g.fillTriangle(x - r - 1, y - 4, x + r + 1, y - 4, x, y - r * 2 - 5);
        g.fillStyle(COLORS.water).fillCircle(x, y, r);
        g.fillTriangle(x - r + 2, y - 5, x + r - 2, y - 5, x, y - r * 2);
        g.fillStyle(COLORS.waterLight).fillCircle(x - r / 3, y + r / 5, r / 4);
      }
      return;
    case 'lava':
      g.fillStyle(COLORS.crack).fillEllipse(48, 52, 80, 66);
      g.fillStyle(COLORS.lava).fillEllipse(48, 52, 70, 56);
      g.fillStyle(COLORS.lavaLight).fillEllipse(48, 56, 44, 32);
      g.fillStyle(COLORS.lava).fillCircle(40, 54, 6).fillCircle(58, 60, 4);
      return;
  }
}
