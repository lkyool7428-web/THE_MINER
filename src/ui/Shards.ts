import * as Phaser from 'phaser';
import { SHARDS } from '../config/theme';

/** 튀어 나가는 파편. 만들어 둔 조각을 돌려 써서 연타 중에도 개수가 늘지 않는다 */
export class Shards {
  private readonly pieces: readonly Phaser.GameObjects.Rectangle[];
  private next = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.pieces = Array.from({ length: SHARDS.poolSize }, () =>
      scene.add.rectangle(0, 0, 1, 1).setVisible(false),
    );
  }

  burst(x: number, y: number, count: number, size: number, colors: readonly number[]): void {
    for (let i = 0; i < count; i += 1) {
      const piece = this.pieces[this.next];
      this.next = (this.next + 1) % this.pieces.length;
      if (!piece) return;
      const angle = Math.random() * Math.PI * 2;
      const distance = SHARDS.distance * (0.4 + Math.random()) * (size / SHARDS.size);
      this.scene.tweens.killTweensOf(piece);
      piece
        .setPosition(x, y)
        .setSize(size, size)
        .setFillStyle(colors[i % colors.length])
        .setAlpha(1)
        .setAngle(Math.random() * 90)
        .setVisible(true);
      this.scene.tweens.add({
        targets: piece,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        angle: piece.angle + 180,
        alpha: 0,
        ease: 'Quad.easeOut',
        duration: SHARDS.ms,
        onComplete: () => piece.setVisible(false),
      });
    }
  }
}
