import * as Phaser from 'phaser';
import { MINE_VIEW, SCREEN } from '../config/balance';
import { COLORS, MATERIAL_COLORS, GEAR_COLORS, HUD, WORLD } from '../config/theme';
import type { Block } from '../core/mining';
import type { RunState } from '../core/run';
import { addDiamond } from './diamond';
import { FloatingText } from './FloatingText';

const CENTER_X = SCREEN.width / 2;
const SIZE = WORLD.blockSize;
const SHAFT_LEFT = CENTER_X - SIZE / 2;
const SHAFT_RIGHT = CENTER_X + SIZE / 2;
const CENTER_COLUMN = Math.floor(MINE_VIEW.columns / 2);
const MINE_WIDTH = SIZE * MINE_VIEW.columns;
const MINE_LEFT = CENTER_X - MINE_WIDTH / 2;
/** 광부 위쪽으로 보이는 줄 수. 내려가는 동안 빈틈이 없게 한 줄 더 그린다 */
const ROWS_ABOVE = Math.ceil((WORLD.groundY - HUD.height) / SIZE) + 1;

/** 블록 그림의 좌표 기준 크기. 실제 크기에 맞춰 줄여 그린다 */
const ART_SIZE = 96;
const ART_SCALE = SIZE / ART_SIZE;

/** 흙 알갱이 무늬 [x, y, 크기]. 칸마다 번갈아 쓴다 */
const SPECKS = [
  [[18, 20, 12], [62, 58, 16], [36, 78, 8]],
  [[58, 16, 14], [22, 54, 10], [74, 74, 10]],
  [[30, 34, 16], [70, 26, 8], [54, 72, 12]],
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
  private readonly sides: Phaser.GameObjects.Graphics;
  /** 가운데 줄의 블록. 첫 번째가 지금 캐는 블록이다 */
  private readonly blocks: readonly Phaser.GameObjects.Graphics[];
  private drawnDepth: number | null = null;
  private readonly diamond: Phaser.GameObjects.Graphics;
  private readonly hpBack: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  /** 손과 도구. 휘두를 때 함께 돌아간다 */
  private readonly hand: Phaser.GameObjects.Container;
  private readonly pickaxe: Phaser.GameObjects.Container;
  private readonly sword: Phaser.GameObjects.Container;
  private readonly swordBlade: Phaser.GameObjects.Rectangle;
  private readonly pickaxeHead: Phaser.GameObjects.Rectangle;
  private readonly popup: FloatingText;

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
    this.sides = scene.add.graphics();
    this.blocks = Array.from({ length: MINE_VIEW.previewRows + 1 }, (_, row) =>
      scene.add
        .graphics({ x: SHAFT_LEFT, y: WORLD.groundY + row * SIZE })
        .setScale(ART_SCALE),
    );
    this.world = scene.add.container(0, 0, [
      this.drawWalls(),
      this.sides,
      this.surface,
      ...this.blocks,
    ]);
    this.diamond = addDiamond(scene, CENTER_X, WORLD.groundY + SIZE / 2, 0.6 * ART_SCALE);
    this.world.add(this.diamond);

    this.pickaxeHead = scene.add.rectangle(1, -38, 34, 8, COLORS.pickHead);
    this.pickaxe = scene.add.container(0, 0, [
      scene.add.rectangle(0.5, -17, 5, 42, COLORS.wood),
      this.pickaxeHead,
    ]);
    this.swordBlade = scene.add.rectangle(0, -26, 8, 34, COLORS.pickHead);
    this.sword = scene.add.container(0, 0, [
      this.swordBlade,
      scene.add.rectangle(0, -8, 20, 4, COLORS.wood),
    ]);
    this.hand = scene.add.container(8, -32, [
      this.pickaxe,
      this.sword,
      scene.add.rectangle(0, 0, 10, 9, COLORS.skin),
    ]);
    scene.add
      .container(CENTER_X, WORLD.groundY, [this.drawMiner(), this.hand])
      .setScale(WORLD.minerScale);

    const barWidth = SIZE - WORLD.blockBarInset * 2;
    const barY = WORLD.groundY + SIZE - WORLD.blockBarInset - WORLD.blockBarHeight;
    this.hpBack = scene.add.rectangle(
      CENTER_X,
      barY,
      barWidth + 2,
      WORLD.blockBarHeight + 2,
      COLORS.hpBack,
    );
    this.hpFill = scene.add
      .rectangle(CENTER_X - barWidth / 2, barY, barWidth, WORLD.blockBarHeight, COLORS.hpFill)
      .setOrigin(0, 0.5);
    this.popup = new FloatingText(scene, WORLD.popupY, WORLD.popupRise, WORLD.popupMs, WORLD.popupX);
  }

  update(state: RunState): void {
    this.surface.y = WORLD.groundY - state.depth * SIZE;
    this.surface.setVisible(this.surface.y > -SIZE);
    [state.block, ...state.upcoming].forEach((block, row) => {
      const graphics = this.blocks[row];
      if (graphics) this.drawBlock(graphics, block, state.depth + row);
    });
    if (this.drawnDepth !== state.depth) {
      this.drawSides(state.depth);
      this.drawnDepth = state.depth;
    }
    this.diamond.setVisible(state.block.kind === 'diamond');

    const { pickaxe, sword } = state.gear;
    const fighting = state.enemy !== null;
    this.pickaxe.setVisible(!fighting);
    this.pickaxeHead.setFillStyle(GEAR_COLORS[pickaxe.tier]);
    this.sword.setVisible(fighting && sword.tier !== 'basic');
    this.swordBlade.setFillStyle(GEAR_COLORS[sword.tier]);

    // 전투 중에는 같은 자리에 적의 체력이 나온다
    this.hpBack.setVisible(!fighting);
    this.hpFill.setVisible(!fighting);
    this.hpFill.scaleX = state.block.hp / state.block.maxHp;
  }

  playHit(): void {
    const { tweens } = this.scene;
    const [current] = this.blocks;
    if (current) {
      tweens.killTweensOf(current);
      current.y = WORLD.groundY + WORLD.hitOffset;
      tweens.add({ targets: current, y: WORLD.groundY, duration: WORLD.hitMs });
    }
    this.playSwing();
  }

  playSwing(): void {
    this.scene.tweens.killTweensOf(this.hand);
    this.hand.angle = WORLD.swingAngle;
    this.scene.tweens.add({ targets: this.hand, angle: 0, duration: WORLD.hitMs });
  }

  /** 땅이 한 칸 위로 올라오는 움직임으로 내려가는 느낌을 준다 */
  playDescend(): void {
    this.scene.tweens.killTweensOf(this.world);
    this.world.y = SIZE;
    this.scene.tweens.add({ targets: this.world, y: 0, duration: WORLD.scrollMs });
  }

  showPopup(message: string, color: string): void {
    this.popup.show(message, color);
  }

  /** 광산 바깥의 단단한 벽과, 가운데로 이어지는 빈 통로 */
  private drawWalls(): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics();
    // 내려가는 동안에도 빈틈이 없게 화면 위아래로 넉넉히 그린다
    const top = -SIZE;
    const height = SCREEN.height + SIZE * 2;
    g.fillStyle(COLORS.blockEdge).fillRect(0, top, SCREEN.width, height);
    g.fillStyle(COLORS.shaft).fillRect(SHAFT_LEFT, top, SIZE, WORLD.groundY - top);
    return g;
  }

  /** 양옆 칸. 재료가 없는 자리라 흙으로만 그린다 */
  private drawSides(depth: number): void {
    const g = this.sides.clear();
    for (let row = -ROWS_ABOVE; row <= MINE_VIEW.previewRows; row += 1) {
      const blockDepth = depth + row;
      if (blockDepth < 0) continue;
      for (let column = 0; column < MINE_VIEW.columns; column += 1) {
        if (column === CENTER_COLUMN) continue;
        const x = MINE_LEFT + column * SIZE;
        const y = WORLD.groundY + row * SIZE;
        this.drawSoil(g, x, y, ART_SCALE, blockDepth + column);
        g.fillStyle(COLORS.dim, WORLD.sideShade).fillRect(x, y, SIZE, SIZE);
      }
    }
  }

  private drawSoil(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    scale: number,
    pattern: number,
  ): void {
    const size = ART_SIZE * scale;
    g.fillStyle(COLORS.soil).fillRect(x, y, size, size);
    g.fillStyle(COLORS.soilDark);
    for (const [dx, dy, speck] of SPECKS[pattern % SPECKS.length] ?? SPECKS[0]) {
      g.fillRect(x + dx * scale, y + dy * scale, speck * scale, speck * scale);
    }
    const line = 4 * scale;
    g.lineStyle(line, COLORS.blockEdge);
    g.strokeRect(x + line / 2, y + line / 2, size - line, size - line);
  }

  private drawBlock(g: Phaser.GameObjects.Graphics, block: Block, depth: number): void {
    g.clear();
    this.drawSoil(g, 0, 0, 1, depth + CENTER_COLUMN);
    if (block.kind !== 'soil' && block.kind !== 'diamond') {
      g.fillStyle(MATERIAL_COLORS[block.kind]);
      for (const [x, y, size] of ORE_CHIPS) g.fillRect(x, y, size, size);
    }
    const damage = 1 - block.hp / block.maxHp;
    g.lineStyle(5, COLORS.crack);
    for (const [x1, y1, x2, y2] of CRACKS.slice(0, Math.ceil(damage * CRACKS.length))) {
      g.lineBetween(x1, y1, x2, y2);
    }
  }

  private drawMiner(): Phaser.GameObjects.Graphics {
    const body = this.scene.add.graphics({ x: -10, y: 0 });
    body.fillStyle(COLORS.pants).fillRect(-12, -18, 10, 18).fillRect(2, -18, 10, 18);
    body.fillStyle(COLORS.clothes).fillRect(-14, -44, 28, 28);
    body.fillStyle(COLORS.skin).fillRect(-11, -64, 22, 20);
    body.fillStyle(COLORS.helmet).fillRect(-14, -72, 28, 12);
    body.fillStyle(COLORS.crack).fillRect(4, -57, 4, 5);
    return body;
  }
}
