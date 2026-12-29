import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, MATERIAL_COLORS, WORLD } from '../config/theme';
import type { MiningState } from '../core/mining';
import { addText } from './view';

const CENTER_X = SCREEN.width / 2;
const SIZE = WORLD.blockSize;
const SHAFT_LEFT = CENTER_X - SIZE / 2;
const SHAFT_RIGHT = CENTER_X + SIZE / 2;

/** 벽의 흙 알갱이 [x, 블록 안에서의 y, 크기]. 블록 높이마다 반복된다 */
const WALL_SPECKS = [
  [18, 20, 12],
  [62, 58, 16],
  [98, 14, 8],
  [36, 80, 8],
  [250, 30, 14],
  [300, 70, 10],
  [334, 16, 16],
  [266, 82, 8],
] as const;

/** 블록 안 광석 조각 [x, y, 크기] */
const ORE_CHIPS = [
  [18, 18, 20],
  [58, 14, 16],
  [38, 42, 24],
  [14, 60, 16],
  [66, 60, 18],
] as const;

/** 체력이 줄 때 차례로 나타나는 금 [x1, y1, x2, y2] */
const CRACKS = [
  [48, 0, 38, 30],
  [38, 30, 56, 52],
  [38, 30, 10, 44],
  [56, 52, 86, 40],
  [56, 52, 44, 92],
] as const;

/** 땅과 블록, 광부를 그린다. 게임 규칙은 모르고 상태를 보여주기만 한다 */
export class MineView {
  private readonly world: Phaser.GameObjects.Container;
  private readonly surface: Phaser.GameObjects.Container;
  private readonly block: Phaser.GameObjects.Graphics;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly pickaxe: Phaser.GameObjects.Container;
  private readonly popup: Phaser.GameObjects.Text;

  constructor(private readonly scene: Phaser.Scene) {
    this.surface = scene.add.container(0, WORLD.groundY, [
      scene.add
        .rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.sky)
        .setOrigin(0, 1),
      scene.add.rectangle(0, 0, SHAFT_LEFT, 10, COLORS.grass).setOrigin(0),
      scene.add
        .rectangle(SHAFT_RIGHT, 0, SCREEN.width - SHAFT_RIGHT, 10, COLORS.grass)
        .setOrigin(0),
    ]);
    this.block = scene.add.graphics({ x: SHAFT_LEFT, y: WORLD.groundY });
    this.world = scene.add.container(0, 0, [this.drawWalls(), this.surface, this.block]);

    this.pickaxe = this.drawMiner();

    const barY = WORLD.groundY + SIZE + 16;
    scene.add.rectangle(CENTER_X, barY, SIZE + 4, 12, COLORS.hpBack);
    this.hpFill = scene.add
      .rectangle(SHAFT_LEFT, barY, SIZE, 8, COLORS.hpFill)
      .setOrigin(0, 0.5);
    this.popup = addText(scene, CENTER_X, WORLD.popupY, '', 18).setStroke('#1b1410', 5);
  }

  update(state: MiningState): void {
    this.surface.y = WORLD.groundY - state.depth * SIZE;
    this.surface.setVisible(this.surface.y > -SIZE);
    this.drawBlock(state);
    this.hpFill.scaleX = state.block.hp / state.block.maxHp;
  }

  playHit(): void {
    const { tweens } = this.scene;
    tweens.killTweensOf([this.block, this.pickaxe]);
    this.block.y = WORLD.groundY + WORLD.hitOffset;
    this.pickaxe.angle = WORLD.swingAngle;
    tweens.add({ targets: this.block, y: WORLD.groundY, duration: WORLD.hitMs });
    tweens.add({ targets: this.pickaxe, angle: 0, duration: WORLD.hitMs });
  }

  /** 땅이 한 칸 위로 올라오는 움직임으로 내려가는 느낌을 준다 */
  playDescend(): void {
    this.scene.tweens.killTweensOf(this.world);
    this.world.y = SIZE;
    this.scene.tweens.add({ targets: this.world, y: 0, duration: WORLD.scrollMs });
  }

  showPopup(message: string, color: string): void {
    // 연타 중 문구가 겹치지 않게 하나의 글자를 다시 쓴다
    this.scene.tweens.killTweensOf(this.popup);
    this.popup.setText(message).setColor(color).setAlpha(1).setY(WORLD.popupY);
    this.scene.tweens.add({
      targets: this.popup,
      y: WORLD.popupY - WORLD.popupRise,
      alpha: 0,
      ease: 'Quad.easeIn',
      duration: WORLD.popupMs,
    });
  }

  private drawWalls(): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics();
    // 내려가는 동안에도 빈틈이 없게 화면 위아래로 넉넉히 그린다
    const top = WORLD.groundY - SIZE * 5;
    const bottom = SCREEN.height + SIZE;
    g.fillStyle(COLORS.soil).fillRect(0, top, SCREEN.width, bottom - top);
    g.fillStyle(COLORS.soilDark);
    for (let y = top; y < bottom; y += SIZE) {
      for (const [x, dy, size] of WALL_SPECKS) g.fillRect(x, y + dy, size, size);
    }
    g.fillStyle(COLORS.shaft).fillRect(SHAFT_LEFT, top, SIZE, WORLD.groundY - top);
    return g;
  }

  private drawBlock({ block }: MiningState): void {
    const g = this.block.clear();
    g.fillStyle(COLORS.soil).fillRect(0, 0, SIZE, SIZE);
    if (block.kind !== 'soil') {
      g.fillStyle(MATERIAL_COLORS[block.kind]);
      for (const [x, y, size] of ORE_CHIPS) g.fillRect(x, y, size, size);
    }
    const damage = 1 - block.hp / block.maxHp;
    g.lineStyle(4, COLORS.crack);
    for (const [x1, y1, x2, y2] of CRACKS.slice(0, Math.ceil(damage * CRACKS.length))) {
      g.lineBetween(x1, y1, x2, y2);
    }
    g.lineStyle(4, COLORS.blockEdge).strokeRect(2, 2, SIZE - 4, SIZE - 4);
  }

  private drawMiner(): Phaser.GameObjects.Container {
    const y = WORLD.groundY;
    const body = this.scene.add.graphics({ x: CENTER_X - 10, y });
    body.fillStyle(COLORS.pants).fillRect(-12, -18, 10, 18).fillRect(2, -18, 10, 18);
    body.fillStyle(COLORS.clothes).fillRect(-14, -44, 28, 28);
    body.fillStyle(COLORS.skin).fillRect(-11, -64, 22, 20);
    body.fillStyle(COLORS.helmet).fillRect(-14, -72, 28, 12);
    body.fillStyle(COLORS.crack).fillRect(4, -57, 4, 5);

    const tool = this.scene.add.graphics();
    tool.fillStyle(COLORS.wood).fillRect(-2, -38, 5, 42);
    tool.fillStyle(COLORS.pickHead).fillRect(-16, -42, 34, 8);
    tool.fillStyle(COLORS.skin).fillRect(-5, -4, 10, 9);
    return this.scene.add.container(CENTER_X + 8, y - 32, [tool]);
  }
}
