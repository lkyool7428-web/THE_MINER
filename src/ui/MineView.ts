import * as Phaser from 'phaser';
import { MINE_VIEW, SCREEN } from '../config/balance';
import { COLORS, GEAR_BAR, GEAR_COLORS, GLOW, HUD, MATERIAL_COLORS, WORLD } from '../config/theme';
import type { Block } from '../core/mining';
import type { RunState } from '../core/run';
import { addDiamond } from './diamond';
import { FloatingText } from './FloatingText';
import { ART_SIZE, drawRock, getPalette } from './layerArt';

const CENTER_X = SCREEN.width / 2;
const SIZE = WORLD.blockSize;
const SHAFT_LEFT = CENTER_X - SIZE / 2;
const SHAFT_RIGHT = CENTER_X + SIZE / 2;
const CENTER_COLUMN = Math.floor(MINE_VIEW.columns / 2);
const MINE_WIDTH = SIZE * MINE_VIEW.columns;
const MINE_LEFT = CENTER_X - MINE_WIDTH / 2;
/** 광부 위쪽으로 보이는 줄 수. 내려가는 동안 빈틈이 없게 한 줄 더 그린다 */
const ROWS_ABOVE = Math.ceil((WORLD.groundY - HUD.height) / SIZE) + 1;

/** 블록 그림을 실제 크기에 맞춰 줄이는 비율 */
const ART_SCALE = SIZE / ART_SIZE;

/** 블록 안 광석 조각 [x, y, 크기] */
const ORE_CHIPS = [
  [18, 18, 20],
  [58, 14, 16],
  [38, 42, 24],
  [14, 60, 16],
  [66, 60, 18],
] as const;
/** 어느 층에서도 광석이 구별되게 두르는 어두운 테두리 */
const ORE_OUTLINE = 3;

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
  /** 내려갈 때 함께 움직이는 땅. 핵의 빛은 움직이지 않도록 둘 사이에 둔다 */
  private readonly world: readonly [
    back: Phaser.GameObjects.Container,
    front: Phaser.GameObjects.Container,
  ];
  private readonly surface: Phaser.GameObjects.Container;
  /** 가운데 줄을 뺀 벽, 양옆 칸, 파 내려온 통로 */
  private readonly surroundings: Phaser.GameObjects.Graphics;
  /** 아래에서 올라오는 핵의 빛 */
  private readonly glow: Phaser.GameObjects.Graphics;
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
    this.surroundings = scene.add.graphics();
    this.blocks = Array.from({ length: MINE_VIEW.previewRows + 1 }, (_, row) =>
      scene.add
        .graphics({ x: SHAFT_LEFT, y: WORLD.groundY + row * SIZE })
        .setScale(ART_SCALE),
    );
    this.diamond = addDiamond(scene, CENTER_X, WORLD.groundY + SIZE / 2, 0.6 * ART_SCALE);
    this.glow = scene.add.graphics();
    this.glow
      .fillGradientStyle(GLOW.color, GLOW.color, GLOW.color, GLOW.color, 0, 0, 1, 1)
      .fillRect(0, GEAR_BAR.top - GLOW.height, SCREEN.width, GLOW.height);

    const back = scene.add.container(0, 0, [this.surroundings, this.surface]);
    // 빛이 광석의 색을 바꾸지 않게 가운데 줄을 빛보다 앞에 그린다
    const front = scene.add.container(0, 0, [...this.blocks, this.diamond]);
    back.setBelow(this.glow);
    this.world = [back, front];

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
      this.drawSurroundings(state.depth);
      this.glow.setAlpha(getPalette(state.depth).glow);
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
    for (const container of this.world) {
      this.scene.tweens.killTweensOf(container);
      container.y = SIZE;
    }
    this.scene.tweens.add({ targets: [...this.world], y: 0, duration: WORLD.scrollMs });
  }

  showPopup(message: string, color: string): void {
    this.popup.show(message, color);
  }

  /** 칸마다 그 깊이의 층으로 그려, 다가오는 층이 아래에서부터 보이게 한다 */
  private drawSurroundings(depth: number): void {
    const g = this.surroundings.clear();
    for (let row = -ROWS_ABOVE; row <= MINE_VIEW.previewRows; row += 1) {
      const blockDepth = depth + row;
      if (blockDepth < 0) continue;
      const y = WORLD.groundY + row * SIZE;
      const { wall, shaft } = getPalette(blockDepth);
      g.fillStyle(wall).fillRect(0, y, SCREEN.width, SIZE);
      if (row < 0) g.fillStyle(shaft).fillRect(SHAFT_LEFT, y, SIZE, SIZE);
      // 양옆 칸은 재료가 없는 자리라 바탕만 그린다
      for (let column = 0; column < MINE_VIEW.columns; column += 1) {
        if (column === CENTER_COLUMN) continue;
        const x = MINE_LEFT + column * SIZE;
        drawRock(g, x, y, ART_SCALE, blockDepth, blockDepth + column);
        g.fillStyle(COLORS.dim, WORLD.sideShade).fillRect(x, y, SIZE, SIZE);
      }
    }
  }

  private drawBlock(g: Phaser.GameObjects.Graphics, block: Block, depth: number): void {
    g.clear();
    drawRock(g, 0, 0, 1, depth, depth + CENTER_COLUMN);
    if (block.kind !== 'soil' && block.kind !== 'diamond') {
      for (const [x, y, size] of ORE_CHIPS) {
        const outer = size + ORE_OUTLINE * 2;
        g.fillStyle(COLORS.crack).fillRect(x - ORE_OUTLINE, y - ORE_OUTLINE, outer, outer);
        g.fillStyle(MATERIAL_COLORS[block.kind]).fillRect(x, y, size, size);
      }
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
