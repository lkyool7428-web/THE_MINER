import * as Phaser from 'phaser';
import { GEAR_TIERS, MINE_VIEW, RULES_V2, SCREEN, type GearTier } from '../config/balance';
import {
  BURST,
  COLORS,
  DAMAGE_TEXT,
  ENEMY,
  FLASH,
  GEAR_BAR,
  GLOW,
  HUD,
  MATERIAL_COLORS,
  MINER,
  REDUCED,
  SHADE,
  SHARDS,
  SPARKLE,
  WORLD,
} from '../config/theme';
import { isFever } from '../core/burst';
import type { GearSlot } from '../core/gear';
import { hasTierPenalty, isOre, isSpecial, type Block, type BlockKind } from '../core/mining';
import type { MineResult, RunState } from '../core/run';
import { getSettings } from '../services/settings';
import { CRACK_STAGES, ORE_SPARKLES, ROCK_VARIANTS } from './art/blockArt';
import { hash } from './art/noise';
import { TEXTURE } from './art/textures';
import { addDiamond } from './diamond';
import { FloatingText } from './FloatingText';
import type { FrameBudget } from './frameBudget';
import { GEAR_SLOTS } from './labels';
import { getLayerLook, gray, multiply } from './layerLook';
import { MinerView } from './MinerView';
import { Shards, type ShardLook } from './Shards';

const CENTER_X = SCREEN.width / 2;
const SIZE = WORLD.blockSize;
const CENTER_COLUMN = Math.floor(MINE_VIEW.columns / 2);
const MINE_LEFT = CENTER_X - (SIZE * MINE_VIEW.columns) / 2;
/** 광부 위쪽으로 보이는 줄 수. 내려가는 동안 빈틈이 없게 한 줄 더 그린다 */
const ROWS_ABOVE = Math.ceil((WORLD.groundY - HUD.height) / SIZE) + 1;
/** 한 번에 가장 많이 내려가는 칸 수. 떨어지는 동안 지나온 칸이 모두 보여야 한다 */
const MAX_FALL = Math.max(
  RULES_V2.specialBlocks.tnt.fallMeters,
  RULES_V2.specialBlocks.lava.fallMeters,
  ...RULES_V2.chainBreak.blocksByStep,
);
const FIRST_ROW = -ROWS_ABOVE - MAX_FALL + 1;
const BLAST_RADIUS = Math.floor(RULES_V2.specialBlocks.tnt.blastSize / 2);
const SPARKLES_PER_ROW = Math.max(...Object.values(ORE_SPARKLES).map((spots) => spots.length));

interface Tile {
  readonly image: Phaser.GameObjects.Image;
  readonly row: number;
  readonly column: number;
}

/** 가운데 줄의 블록 한 칸 */
interface BlockView {
  readonly rock: Phaser.GameObjects.Image;
  readonly overlay: Phaser.GameObjects.Image;
  readonly sparkles: readonly Phaser.GameObjects.Image[];
  kind: BlockKind;
}

/** 땅과 블록, 광부를 그린다. 게임 규칙은 모르고 상태를 보여주기만 한다 */
export class MineView {
  /** 내려갈 때 함께 움직이는 땅. 어둠과 핵의 빛은 움직이지 않도록 둘 사이에 둔다 */
  private readonly world: readonly [
    back: Phaser.GameObjects.Container,
    front: Phaser.GameObjects.Container,
  ];
  private readonly surface: Phaser.GameObjects.Image;
  /** 벽, 양옆 칸, 파 내려온 통로 */
  private readonly tiles: readonly Tile[];
  private readonly darkness: Phaser.GameObjects.Image;
  /** 아래에서 올라오는 핵의 빛 */
  private readonly glow: Phaser.GameObjects.Graphics;
  /** 첫 번째가 지금 캐는 블록이다 */
  private readonly blocks: readonly BlockView[];
  private readonly cracks: Phaser.GameObjects.Image;
  private readonly diamond: Phaser.GameObjects.Image;
  private drawnDepth: number | null = null;
  private readonly hpBack: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly miner: MinerView;
  private readonly popup: FloatingText;
  private readonly damageText: FloatingText;
  private readonly shards: Shards;
  private readonly flash: Phaser.GameObjects.Rectangle;
  private readonly feverTint: Phaser.GameObjects.Rectangle;
  private readonly feverFrame: Phaser.GameObjects.Rectangle;
  private fever = false;
  private sparkleMs = 0;
  private lastTiers: Readonly<Record<GearSlot, GearTier>> | null = null;
  /** TNT가 터진 깊이. 양옆 칸까지 빈 자리로 그린다 */
  private blastDepth: number | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    budget: FrameBudget,
  ) {
    const mineHeight = GEAR_BAR.top - HUD.height;
    const addTile = (x: number, y: number, key: string) =>
      scene.add.image(x, y, key).setOrigin(0).setDisplaySize(SIZE, SIZE);

    this.tiles = this.createTiles(addTile);
    this.surface = scene.add
      .image(0, WORLD.groundY, TEXTURE.sky)
      .setOrigin(0, 1)
      .setDisplaySize(SCREEN.width, WORLD.groundY - HUD.height);
    const back = scene.add.container(0, 0, [...this.tiles.map(({ image }) => image), this.surface]);
    this.darkness = scene.add
      .image(0, HUD.height, TEXTURE.darkness)
      .setOrigin(0)
      .setDisplaySize(SCREEN.width, mineHeight);
    this.glow = scene.add.graphics();
    this.glow
      .fillGradientStyle(GLOW.color, GLOW.color, GLOW.color, GLOW.color, 0, 0, 1, 1)
      .fillRect(0, GEAR_BAR.top - GLOW.height, SCREEN.width, GLOW.height);
    this.feverTint = scene.add
      .rectangle(0, HUD.height, SCREEN.width, mineHeight, COLORS.feverActive)
      .setOrigin(0)
      .setVisible(false);

    // 빛과 어둠이 광석의 색을 바꾸지 않게 가운데 줄을 앞에 그린다
    this.blocks = Array.from({ length: MINE_VIEW.previewRows + 1 }, (_, row): BlockView => {
      const x = CENTER_X - SIZE / 2;
      const y = WORLD.groundY + row * SIZE;
      return {
        rock: addTile(x, y, TEXTURE.rock('crust', 0)),
        overlay: addTile(x, y, TEXTURE.overlay('stone')),
        sparkles: Array.from({ length: SPARKLES_PER_ROW }, () =>
          scene.add.image(0, 0, TEXTURE.sparkle).setBlendMode(Phaser.BlendModes.ADD).setVisible(false),
        ),
        kind: 'soil',
      };
    });
    this.diamond = addDiamond(scene, CENTER_X, WORLD.groundY + SIZE / 2 - 1, 0.41);
    this.cracks = addTile(CENTER_X - SIZE / 2, WORLD.groundY, TEXTURE.crack(1));
    const front = scene.add.container(0, 0, [
      ...this.blocks.flatMap(({ rock, overlay, sparkles }) => [rock, overlay, ...sparkles]),
      this.diamond,
      this.cracks,
    ]);
    this.world = [back, front];
    this.feverFrame = scene.add
      .rectangle(
        CENTER_X,
        HUD.height + mineHeight / 2,
        SCREEN.width - BURST.frameWidth,
        mineHeight - BURST.frameWidth,
      )
      .setStrokeStyle(BURST.frameWidth, COLORS.feverActive)
      .setVisible(false);

    this.miner = new MinerView(scene);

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
    this.shards = new Shards(scene, budget);
    this.flash = scene.add
      .rectangle(0, HUD.height, SCREEN.width, mineHeight, COLORS.lavaLight)
      .setOrigin(0)
      .setAlpha(0);
    this.damageText = new FloatingText(
      scene,
      WORLD.damageY,
      WORLD.damageRise,
      WORLD.damageMs,
      WORLD.damageX,
    );
    this.popup = new FloatingText(scene, WORLD.popupY, WORLD.popupRise, WORLD.popupMs, WORLD.popupX);
  }

  /** 피버의 붉은 배경. 시간이 지나 꺼지는 순간을 놓치지 않게 매 프레임 부른다 */
  updateFever(state: RunState): void {
    this.fever = isFever(state) && !state.enemy;
    this.feverTint
      .setVisible(this.fever)
      .setAlpha(getSettings().reduceFlash ? REDUCED.feverTintAlpha : BURST.tintAlpha);
    this.feverFrame.setVisible(this.fever);
  }

  /** 파편과 광석의 반짝임. 게임이 멈춘 동안에는 부르지 않는다 */
  animate(deltaMs: number): void {
    this.shards.animate(deltaMs);
    this.sparkleMs += deltaMs;
    this.blocks.forEach(({ kind, sparkles, rock }, row) => {
      const spots = isOre(kind) ? ORE_SPARKLES[kind] : [];
      sparkles.forEach((sparkle, i) => {
        const spot = spots[i];
        const elapsed = (this.sparkleMs + i * SPARKLE.stepMs + row * 370) % SPARKLE.everyMs;
        const visible = spot !== undefined && elapsed < SPARKLE.ms;
        sparkle.setVisible(visible);
        if (!spot || !visible) return;
        const size = Math.sin((elapsed / SPARKLE.ms) * Math.PI) * SPARKLE.size;
        sparkle
          .setPosition(rock.x + spot[0], rock.y + spot[1])
          .setDisplaySize(size, size)
          .setRotation(elapsed / SPARKLE.ms);
      });
    });
  }

  update(state: RunState): void {
    this.updateFever(state);
    this.surface.y = WORLD.groundY - state.depth * SIZE;
    if (this.drawnDepth !== state.depth) {
      this.drawTiles(state.depth);
      this.glow.setAlpha(getLayerLook(state.depth).glow);
      const daylight = Math.max(0, 1 - state.depth / SHADE.daylightRows);
      this.darkness.setAlpha(1 - daylight * (1 - SHADE.surfaceDarkness));
      this.drawnDepth = state.depth;
    }
    [state.block, ...state.upcoming].forEach((block, row) => this.drawBlock(block, row, state.depth));
    this.diamond.setVisible(state.block.kind === 'diamond');
    this.drawCracks(state.block);

    const { pickaxe } = state.gear;
    const fighting = state.enemy !== null;
    // 나무 곡괭이는 내구도가 줄지 않으므로 달아오르지 않는다
    const heated = pickaxe.tier !== 'basic' && hasTierPenalty(pickaxe.tier, state.block.kind);
    this.miner.update(state.gear, fighting, heated);
    this.showBrokenGear(state);

    // 전투 중에는 같은 자리에 적의 체력이 나온다
    this.hpBack.setVisible(!fighting);
    this.hpFill.setVisible(!fighting);
    this.hpFill.scaleX = state.block.hp / state.block.maxHp;
  }

  /** 채굴 1타의 움직임, 피해 숫자, 파편. depth는 때리기 전의 깊이 */
  playHit({ damage, critical, broken, fallen, special }: MineResult, depth: number): void {
    const { tweens } = this.scene;
    const [current] = this.blocks;
    if (current) {
      const targets = [current.rock, current.overlay, this.cracks];
      tweens.killTweensOf(targets);
      for (const target of targets) target.y = WORLD.groundY + WORLD.hitOffset;
      tweens.add({ targets, y: WORLD.groundY, duration: WORLD.hitMs });
    }
    this.playSwing();

    const size = DAMAGE_TEXT.criticalSizes[critical];
    if (size) {
      this.damageText.show(`${damage}!`, COLORS.criticalText, { size, ms: DAMAGE_TEXT.criticalMs });
    } else {
      this.damageText.show(`${damage}`, COLORS.text, { size: DAMAGE_TEXT.size });
    }

    const { counts } = SHARDS;
    const isTnt = special?.kind === 'tnt';
    // 아직 깨지지 않았으면 지금 때린 블록의 재질이 튄다
    const kind = broken?.kind ?? current?.kind ?? 'soil';
    const count =
      (broken ? counts.broken : counts.hit) +
      (critical - 1) * counts.perCritical +
      (isTnt ? counts.tnt : 0);
    const shardSize = SHARDS.size + (critical - 1) * 1.5 + (isTnt ? 5 : 0);
    this.shards.burst(CENTER_X, WORLD.groundY + 4, count, shardSize, getShardLook(kind, depth));
    if (critical > 1) {
      this.shards.burst(CENTER_X, WORLD.groundY, critical * 2, SHARDS.size, {
        shape: 'metal',
        colors: [COLORS.lavaLight, MATERIAL_COLORS.gold],
      });
    }

    if (isTnt) {
      this.blastDepth = depth;
      this.playFlash(FLASH.tnt);
    } else if (special?.kind === 'lava') {
      this.playFlash(FLASH.lava);
    }
    if (fallen > 0) this.playDescend(fallen);
  }

  /** 칼에 맞은 적에게서 튀는 조각 */
  playEnemyShards(defeated: boolean): void {
    const { enemyHurt, enemyDefeated } = SHARDS.counts;
    this.shards.burst(CENTER_X, ENEMY.y - 14, defeated ? enemyDefeated : enemyHurt, SHARDS.size, {
      shape: 'rock',
      colors: [COLORS.enemyShard, COLORS.lavaLight, COLORS.enemyShardDark],
    });
  }

  playSwing(): void {
    this.miner.swing(this.fever);
  }

  showPopup(message: string, color: string): void {
    this.popup.show(message, color);
  }

  private playFlash(alpha: number): void {
    if (getSettings().reduceFlash) return;
    this.scene.tweens.killTweensOf(this.flash);
    this.flash.setAlpha(alpha);
    this.scene.tweens.add({ targets: this.flash, alpha: 0, duration: FLASH.ms });
  }

  /** 땅이 위로 올라오는 움직임으로 내려가는 느낌을 준다 */
  private playDescend(rows: number): void {
    for (const container of this.world) {
      this.scene.tweens.killTweensOf(container);
      container.y = SIZE * rows;
    }
    this.scene.tweens.add({
      targets: [...this.world],
      y: 0,
      duration: WORLD.scrollMs + (rows - 1) * WORLD.fallMsPerRow,
    });
  }

  /** 등급이 내려간 장비는 이전 재질의 파편을 튀긴다 */
  private showBrokenGear({ gear }: RunState): void {
    const last = this.lastTiers;
    this.lastTiers = {
      pickaxe: gear.pickaxe.tier,
      sword: gear.sword.tier,
      armor: gear.armor.tier,
    };
    if (!last) return;
    for (const slot of GEAR_SLOTS) {
      const before = last[slot];
      if (before === 'basic' || GEAR_TIERS.indexOf(gear[slot].tier) >= GEAR_TIERS.indexOf(before)) {
        continue;
      }
      this.shards.burst(MINER.x, WORLD.groundY - 36, SHARDS.counts.gearBroken, SHARDS.size, {
        shape: before === 'stone' ? 'rock' : 'metal',
        colors: [MATERIAL_COLORS[before]],
      });
    }
  }

  /** 화면 가장자리에 걸치는 벽까지, 움직이는 동안 보일 수 있는 칸을 모두 만들어 둔다 */
  private createTiles(
    addTile: (x: number, y: number, key: string) => Phaser.GameObjects.Image,
  ): readonly Tile[] {
    const tiles: Tile[] = [];
    for (let row = FIRST_ROW; row <= MINE_VIEW.previewRows; row += 1) {
      for (let column = -1; column <= MINE_VIEW.columns; column += 1) {
        // 가운데 줄 아래쪽은 블록이 따로 있다
        if (column === CENTER_COLUMN && row >= 0) continue;
        const x = MINE_LEFT + column * SIZE;
        const y = WORLD.groundY + row * SIZE;
        tiles.push({ image: addTile(x, y, TEXTURE.rock('crust', 0)), row, column });
      }
    }
    return tiles;
  }

  /** 칸마다 그 깊이의 층으로 그려, 다가오는 층이 아래에서부터 보이게 한다 */
  private drawTiles(depth: number): void {
    // 여러 칸을 떨어지는 동안에는 지나온 칸까지 보인다
    const fallen = this.drawnDepth === null ? 1 : Math.max(1, depth - this.drawnDepth);
    for (const { image, row, column } of this.tiles) {
      const blockDepth = depth + row;
      const visible = blockDepth >= 0 && row > -ROWS_ABOVE - fallen;
      image.setVisible(visible);
      if (!visible) continue;
      const isWall = column < 0 || column >= MINE_VIEW.columns;
      const isBlasted =
        this.blastDepth !== null && Math.abs(blockDepth - this.blastDepth) <= BLAST_RADIUS;
      const isShaft = row < 0 && !isWall && (column === CENTER_COLUMN || isBlasted);
      this.setRock(image, blockDepth, column, isShaft ? SHADE.shaft : isWall ? SHADE.wall : SHADE.side);
    }
  }

  private setRock(
    image: Phaser.GameObjects.Image,
    depth: number,
    column: number,
    shade: number,
  ): void {
    const { id, tint } = getLayerLook(depth);
    const variant = Math.floor(hash(depth, column, 19) * ROCK_VARIANTS);
    image.setTexture(TEXTURE.rock(id, variant)).setTint(multiply(tint, shade));
  }

  private drawBlock({ kind }: Block, row: number, depth: number): void {
    const view = this.blocks[row];
    if (!view) return;
    const shade = gray(1 - row * SHADE.perRow);
    view.kind = kind;
    this.setRock(view.rock, depth + row, CENTER_COLUMN, shade);
    const hasOverlay = isOre(kind) || isSpecial(kind);
    view.overlay.setVisible(hasOverlay);
    if (hasOverlay) view.overlay.setTexture(TEXTURE.overlay(kind)).setTint(shade);
  }

  private drawCracks({ hp, maxHp }: Block): void {
    const stage = Math.ceil((1 - hp / maxHp) * CRACK_STAGES);
    this.cracks.setVisible(stage > 0);
    if (stage > 0) this.cracks.setTexture(TEXTURE.crack(Math.min(stage, CRACK_STAGES)));
  }
}

/** 재질에 맞는 파편 */
function getShardLook(kind: BlockKind, depth: number): ShardLook {
  switch (kind) {
    case 'stone':
      return { shape: 'rock', colors: [MATERIAL_COLORS.stone, ...getLayerLook(depth).shards] };
    case 'silver':
    case 'gold':
      return { shape: 'metal', colors: [MATERIAL_COLORS[kind], getLayerLook(depth).shards[0] ?? 0] };
    case 'diamond':
      return { shape: 'metal', colors: [COLORS.diamond, COLORS.diamondLight] };
    case 'water':
      return { shape: 'drop', colors: [COLORS.water, COLORS.waterLight] };
    case 'lava':
      return { shape: 'drop', colors: [COLORS.lava, COLORS.lavaLight] };
    case 'tnt':
      return { shape: 'rock', colors: [COLORS.lava, COLORS.lavaLight, COLORS.tnt] };
    case 'soil':
      return { shape: 'rock', colors: getLayerLook(depth).shards };
  }
}
