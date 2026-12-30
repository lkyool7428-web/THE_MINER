import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, DAMAGE_TEXT, ENEMY, WORLD } from '../config/theme';
import { isAttackWarning, type Enemy, type EnemyKind } from '../core/combat';
import { FloatingText } from './FloatingText';
import { ENEMY_NAMES } from './labels';
import { addText } from './view';

const CENTER_X = SCREEN.width / 2;
const SIZE = WORLD.blockSize;

/** 지네 몸통 마디 [x, y]. 꼬리부터 머리 쪽으로 */
const SEGMENTS = [
  [-92, 34],
  [-70, 24],
  [-48, 30],
  [-26, 36],
  [-4, 30],
  [14, 14],
] as const;

/** 적의 모습과 체력, 공격 예고 */
export class EnemyView {
  private readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Container;
  private readonly shapes: Readonly<Record<EnemyKind, Phaser.GameObjects.Graphics>>;
  private readonly glow: Phaser.GameObjects.Ellipse;
  private readonly warning: Phaser.GameObjects.Text;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;
  private readonly damageText: FloatingText;

  constructor(private readonly scene: Phaser.Scene) {
    const centerY = WORLD.groundY + SIZE / 2;
    const hole = scene.add.rectangle(CENTER_X, centerY, SIZE, SIZE, COLORS.dim, ENEMY.holeAlpha);
    this.glow = scene.add.ellipse(0, 0, ENEMY.glowWidth, ENEMY.glowHeight, COLORS.hpLow, 0.45);
    this.shapes = { centipede: this.drawCentipede(), dragon: this.drawDragon() };
    this.body = scene.add.container(CENTER_X, centerY, [
      this.glow,
      this.shapes.centipede,
      this.shapes.dragon,
    ]).setScale(ENEMY.scale);
    this.warning = addText(scene, ENEMY.warningX, ENEMY.warningY, '!', 48, COLORS.dangerText);
    this.warning.setStroke('#1b1410', 6);

    const { barY, barWidth, barHeight } = ENEMY;
    const barBack = scene.add.rectangle(
      CENTER_X,
      barY,
      barWidth + 4,
      barHeight + 4,
      COLORS.hpBack,
    );
    this.hpFill = scene.add
      .rectangle(CENTER_X - barWidth / 2, barY, barWidth, barHeight, COLORS.hpLow)
      .setOrigin(0, 0.5);
    this.label = addText(scene, CENTER_X, ENEMY.labelY, '', 14).setStroke('#1b1410', 4);
    this.root = scene.add.container(0, 0, [
      hole,
      this.body,
      this.warning,
      barBack,
      this.hpFill,
      this.label,
    ]);
    this.damageText = new FloatingText(scene, ENEMY.damageY, ENEMY.damageRise, ENEMY.damageMs, ENEMY.damageX);
  }

  update(enemy: Enemy | null): void {
    this.root.setVisible(enemy !== null);
    if (!enemy) return;
    this.shapes.centipede.setVisible(enemy.kind === 'centipede');
    this.shapes.dragon.setVisible(enemy.kind === 'dragon');
    const warning = isAttackWarning(enemy);
    this.warning.setVisible(warning);
    this.glow.setVisible(warning);
    this.hpFill.scaleX = enemy.hp / enemy.maxHp;
    this.label.setText(
      `${ENEMY_NAMES[enemy.kind]} ${Math.ceil(enemy.hp)}/${Math.ceil(enemy.maxHp)}`,
    );
  }

  playHurt(damage: number, critical: number): void {
    const size = DAMAGE_TEXT.criticalSizes[critical];
    if (size) {
      this.damageText.show(`${damage}!`, COLORS.criticalText, { size, ms: DAMAGE_TEXT.criticalMs });
    } else {
      this.damageText.show(`-${damage}`);
    }
    this.moveBody(ENEMY.hurtOffset, ENEMY.hurtMs);
  }

  playAttack(): void {
    this.moveBody(-ENEMY.lungeOffset, ENEMY.lungeMs);
  }

  /** 몸을 offset만큼 밀었다가 제자리로 돌려놓는다 */
  private moveBody(offset: number, duration: number): void {
    const homeY = WORLD.groundY + SIZE / 2;
    this.scene.tweens.killTweensOf(this.body);
    this.body.y = homeY + offset;
    this.scene.tweens.add({ targets: this.body, y: homeY, duration });
  }

  private drawCentipede(): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics();
    g.lineStyle(4, COLORS.centipedeLeg);
    for (const [x, y] of SEGMENTS) {
      g.lineBetween(x, y, x - 8, y + 24).lineBetween(x, y, x + 8, y + 24);
      g.lineBetween(x, y, x - 8, y - 22).lineBetween(x, y, x + 6, y - 22);
    }
    for (const [x, y] of SEGMENTS) {
      g.fillStyle(COLORS.centipede).fillCircle(x, y, 16);
      g.fillStyle(COLORS.centipedeLight).fillCircle(x, y, 8);
    }
    // 머리, 더듬이, 턱, 눈
    g.lineStyle(3, COLORS.centipedeLeg);
    g.lineBetween(30, -24, 14, -46).lineBetween(46, -24, 62, -46);
    g.fillStyle(COLORS.centipedeLight)
      .fillTriangle(26, 6, 34, 6, 34, 24)
      .fillTriangle(42, 6, 50, 6, 42, 24);
    g.fillStyle(COLORS.centipedeHead).fillCircle(38, -8, 22);
    g.fillStyle(COLORS.eye).fillCircle(30, -10, 5).fillCircle(46, -10, 5);
    return g;
  }

  private drawDragon(): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics();
    for (const side of [-1, 1]) {
      // 날개와 뿔
      g.fillStyle(COLORS.dragonWing)
        .fillTriangle(side * 24, 10, side * 118, -44, side * 84, 22)
        .fillTriangle(side * 24, 10, side * 84, 22, side * 52, 44);
      g.fillStyle(COLORS.horn).fillTriangle(side * 14, -26, side * 30, -20, side * 36, -56);
    }
    g.fillStyle(COLORS.dragon).fillRect(-32, -28, 64, 44).fillRect(-22, 14, 44, 30);
    g.fillStyle(COLORS.dragonLight).fillRect(-16, 22, 32, 18);
    g.fillStyle(COLORS.eye)
      .fillTriangle(-26, -16, -8, -6, -24, -2)
      .fillTriangle(26, -16, 8, -6, 24, -2);
    g.fillStyle(COLORS.crack).fillRect(-12, 26, 6, 5).fillRect(6, 26, 6, 5);
    g.fillStyle(COLORS.horn).fillTriangle(-20, 44, -10, 44, -15, 54).fillTriangle(20, 44, 10, 44, 15, 54);
    return g;
  }
}
