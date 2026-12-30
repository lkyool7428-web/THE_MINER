import * as Phaser from 'phaser';
import { SHARDS } from '../config/theme';
import type { SHARD_SHAPES } from './art/lightArt';
import { TEXTURE } from './art/textures';
import type { FrameBudget } from './frameBudget';

interface Piece {
  readonly image: Phaser.GameObjects.Image;
  velocityX: number;
  velocityY: number;
  spin: number;
  leftMs: number;
}

export interface ShardLook {
  readonly shape: (typeof SHARD_SHAPES)[number];
  readonly colors: readonly number[];
}

/** 튀어 올랐다 떨어지는 파편. 만들어 둔 조각을 돌려 써서 연타 중에도 개수가 늘지 않는다 */
export class Shards {
  private readonly pieces: readonly Piece[];
  private next = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly budget: FrameBudget,
  ) {
    this.pieces = Array.from({ length: SHARDS.poolSize }, () => ({
      image: scene.add.image(0, 0, TEXTURE.shard('rock')).setVisible(false),
      velocityX: 0,
      velocityY: 0,
      spin: 0,
      leftMs: 0,
    }));
  }

  burst(x: number, y: number, count: number, size: number, { shape, colors }: ShardLook): void {
    const actual = Math.max(1, Math.round(count * this.budget.shardRatio));
    for (let i = 0; i < actual; i += 1) {
      const piece = this.pieces[this.next];
      this.next = (this.next + 1) % this.pieces.length;
      if (!piece) return;
      // 위쪽으로 부채꼴처럼 퍼진다
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const speed = SHARDS.speed * (0.4 + Math.random() * 0.9) * Math.sqrt(size / SHARDS.size);
      piece.velocityX = Math.cos(angle) * speed;
      piece.velocityY = Math.sin(angle) * speed;
      piece.spin = (Math.random() - 0.5) * 16;
      piece.leftMs = SHARDS.ms;
      const pieceSize = size * (0.7 + Math.random() * 0.9);
      piece.image
        .setTexture(TEXTURE.shard(shape))
        .setPosition(x + (Math.random() - 0.5) * 24, y)
        .setDisplaySize(pieceSize, pieceSize)
        .setTint(colors[i % colors.length] ?? 0xffffff)
        .setRotation(Math.random() * Math.PI)
        .setVisible(true);
    }
  }

  animate(deltaMs: number): void {
    const seconds = deltaMs / 1000;
    for (const piece of this.pieces) {
      if (piece.leftMs <= 0) continue;
      piece.leftMs -= deltaMs;
      piece.velocityY += SHARDS.gravity * seconds;
      piece.image.x += piece.velocityX * seconds;
      piece.image.y += piece.velocityY * seconds;
      piece.image.rotation += piece.spin * seconds;
      piece.image
        .setAlpha(Math.min(1, (piece.leftMs / SHARDS.ms) * 2))
        .setVisible(piece.leftMs > 0);
    }
  }
}
