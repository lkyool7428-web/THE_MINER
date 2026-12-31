import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, DAMAGE_TEXT, ENEMY, MINER, REDUCED, SKILL_EFFECT, WORLD } from '../config/theme';
import { isAttackWarning, isEnraged, isFlameNext, type Enemy, type EnemyKind } from '../core/combat';
import { getSettings } from '../services/settings';
import { TEXTURE } from './art/textures';
import { createCentipede, createDino, createDragon, type Rig } from './enemyRigs';
import { FloatingText } from './FloatingText';
import { ENEMY_NAMES } from './labels';
import { addText } from './view';

const CENTER_X = SCREEN.width / 2;
const RAGE_TINT = 0xffa896;
const HURT_TINT = 0xff8a80;
/** 맞는 순간 원래 색에 더하는 빛 */
const HURT_GLOW = 0x5a3026;
const DEAD_TINT = 0x8a8480;

/** 적의 모습과 체력, 공격 예고 */
export class EnemyView {
  private readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Container;
  private readonly rigs: Readonly<Record<EnemyKind, Rig>>;
  /** 공격 예고와 분노를 알리는 몸 둘레의 빛 */
  private readonly aura: Phaser.GameObjects.Image;
  private readonly warning: Phaser.GameObjects.Text;
  private readonly status: Phaser.GameObjects.Container;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;
  private readonly damageText: FloatingText;
  /** 광부 쪽으로 뿜는 불덩이 */
  private readonly puffs: readonly Phaser.GameObjects.Image[];
  /** 적을 가르고 지나가는 황금 검기 */
  private readonly slash: Phaser.GameObjects.Image;

  private kind: EnemyKind = 'centipede';
  private enraged = false;
  private isWarning = false;
  private isFlameWarning = false;
  private time = 0;
  private windup = 0;
  private flameGlow = 0;
  private hurtLeftMs = 0;
  private wasCritical = false;
  private lungeLeftMs = 0;
  private flameLeftMs = 0;
  /** 0보다 크면 쓰러지는 중이다. 게임은 이미 채굴로 넘어가 있다 */
  private deathLeftMs = 0;

  constructor(scene: Phaser.Scene) {
    const cave = scene.add
      .image(CENTER_X, ENEMY.y, TEXTURE.glow)
      .setTint(COLORS.dim)
      .setDisplaySize(ENEMY.caveWidth, ENEMY.caveHeight);
    // 두 겹으로 겹쳐 적이 있는 가운데를 더 어둡게 한다
    const caveCore = scene.add
      .image(CENTER_X, ENEMY.y, TEXTURE.glow)
      .setTint(COLORS.dim)
      .setDisplaySize(ENEMY.caveWidth, ENEMY.caveHeight);
    this.aura = scene.add
      .image(0, 0, TEXTURE.glow)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(ENEMY.glowWidth * 1.5, ENEMY.glowHeight * 1.7);
    this.rigs = {
      centipede: createCentipede(scene),
      dragon: createDragon(scene),
      dino: createDino(scene),
    };
    this.body = scene.add
      .container(CENTER_X, ENEMY.y, [this.aura, ...Object.values(this.rigs).map(({ root }) => root)])
      .setScale(ENEMY.scale);
    this.warning = addText(scene, ENEMY.warningX, ENEMY.warningY, '!', 48, COLORS.dangerText);
    this.warning.setStroke('#1b1410', 6);

    const { barY, barWidth, barHeight } = ENEMY;
    const barBack = scene.add.rectangle(CENTER_X, barY, barWidth + 4, barHeight + 4, COLORS.hpBack);
    this.hpFill = scene.add
      .rectangle(CENTER_X - barWidth / 2, barY, barWidth, barHeight, COLORS.hpLow)
      .setOrigin(0, 0.5);
    this.label = addText(scene, CENTER_X, ENEMY.labelY, '', 14).setStroke('#1b1410', 4);
    this.status = scene.add.container(0, 0, [cave, caveCore, barBack, this.hpFill, this.label]);
    this.root = scene.add.container(0, 0, [this.status, this.body, this.warning]).setVisible(false);
    // 용과 광부보다 앞에 보이도록 나중에 만든다
    this.puffs = Array.from({ length: ENEMY.flamePuffs }, (_, i) =>
      scene.add
        .image(0, 0, TEXTURE.glow)
        .setTint(i % 3 === 0 ? COLORS.lavaLight : i % 3 === 1 ? COLORS.flame : COLORS.heated)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false),
    );
    this.slash = scene.add
      .image(CENTER_X, ENEMY.y, TEXTURE.skill('slash'))
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.damageText = new FloatingText(scene, ENEMY.damageY, ENEMY.damageRise, ENEMY.damageMs, ENEMY.damageX);
  }

  update(enemy: Enemy | null): void {
    this.status.setVisible(enemy !== null);
    this.isWarning = enemy !== null && isAttackWarning(enemy);
    this.isFlameWarning = this.isWarning && enemy !== null && isFlameNext(enemy);
    this.warning.setVisible(this.isWarning);
    if (enemy) {
      this.deathLeftMs = 0;
      this.kind = enemy.kind;
      this.enraged = isEnraged(enemy);
      // 화염은 색과 문구, 입가의 불빛으로 보통 공격과 구별한다
      this.warning
        .setText(this.isFlameWarning ? '화염!' : '!')
        .setFontSize(this.isFlameWarning ? 34 : 48)
        .setColor(this.isFlameWarning ? COLORS.flameText : COLORS.dangerText);
      this.label.setColor(this.enraged ? COLORS.timeLowText : COLORS.text);
      this.hpFill.scaleX = enemy.hp / enemy.maxHp;
      this.label.setText(
        `${this.enraged ? '분노한 ' : ''}${ENEMY_NAMES[enemy.kind]} ${Math.ceil(enemy.hp)}/${Math.ceil(enemy.maxHp)}`,
      );
    }
    this.root.setVisible(enemy !== null || this.deathLeftMs > 0);
  }

  /** 매 프레임 자세를 맞춘다. 게임이 멈춘 동안에는 부르지 않는다 */
  animate(deltaMs: number): void {
    this.animateFlame(deltaMs);
    if (!this.root.visible) return;
    this.time += (deltaMs / 1000) * (this.enraged ? ENEMY.rageSpeed : 1);
    const step = deltaMs / ENEMY.windupMs;
    this.windup = Phaser.Math.Clamp(this.windup + (this.isWarning ? step : -step), 0, 1);
    this.flameGlow = Phaser.Math.Clamp(this.flameGlow + (this.isFlameWarning ? step : -step), 0, 1);
    this.hurtLeftMs = Math.max(0, this.hurtLeftMs - deltaMs);
    this.lungeLeftMs = Math.max(0, this.lungeLeftMs - deltaMs);

    let death = 0;
    if (this.deathLeftMs > 0) {
      this.deathLeftMs -= deltaMs;
      if (this.deathLeftMs <= 0) {
        this.root.setVisible(false);
        return;
      }
      death = 1 - this.deathLeftMs / ENEMY.deathMs;
    }
    const hurt = this.hurtLeftMs / ENEMY.hurtMs;
    // 순식간에 덮쳤다가 천천히 물러난다
    const lunge = Math.sin(Math.PI * (this.lungeLeftMs / ENEMY.lungeMs) ** 2);
    const rig = this.rigs[this.kind];
    for (const other of Object.values(this.rigs)) other.root.setVisible(other === rig);
    rig.apply({
      time: this.time,
      windup: this.windup,
      lunge,
      hurt,
      flame: this.flameGlow,
      death,
      enraged: this.enraged,
    });
    this.body
      .setY(ENEMY.y + hurt * ENEMY.hurtOffset + this.windup * 5 - lunge * ENEMY.lungeOffset)
      .setAlpha(1 - death ** 2);
    this.tintBody(rig, death);
    this.updateAura(death);
  }

  playHurt(damage: number, critical: number): void {
    const size = DAMAGE_TEXT.criticalSizes[critical];
    if (size) {
      this.damageText.show(`${damage}!`, COLORS.criticalText, { size, ms: DAMAGE_TEXT.criticalMs });
    } else {
      this.damageText.show(`-${damage}`);
    }
    this.hurtLeftMs = ENEMY.hurtMs;
    this.wasCritical = critical > 1;
  }

  /** 황금 검기가 비스듬히 커지며 적을 가른다 */
  playSlash(damage: number): void {
    const { ms, size, textSize, angle } = SKILL_EFFECT.slash;
    this.damageText.show(`${Math.round(damage)}!`, COLORS.criticalText, {
      size: textSize,
      ms: DAMAGE_TEXT.criticalMs,
    });
    this.hurtLeftMs = ENEMY.hurtMs;
    this.wasCritical = true;
    const { tweens } = this.slash.scene;
    const scale = size / this.slash.width;
    tweens.killTweensOf(this.slash);
    this.slash
      .setVisible(true)
      .setAlpha(1)
      .setAngle(-angle)
      .setY(ENEMY.y - 40)
      .setScale(scale * 0.5);
    tweens.add({
      targets: this.slash,
      scale,
      angle,
      y: ENEMY.y + 34,
      alpha: { value: 0, ease: 'Quad.easeIn' },
      duration: ms,
      onComplete: () => this.slash.setVisible(false),
    });
  }

  playAttack(flame: boolean): void {
    this.lungeLeftMs = ENEMY.lungeMs;
    if (flame) this.flameLeftMs = ENEMY.flameMs;
  }

  /** 쓰러지는 모습. 적이 사라진 상태로 update를 부르기 전에 부른다 */
  playDeath(): void {
    this.deathLeftMs = ENEMY.deathMs;
    this.lungeLeftMs = 0;
  }

  private tintBody({ images }: Rig, death: number): void {
    const justHit = ENEMY.hurtMs - this.hurtLeftMs < ENEMY.flashMs;
    let tint = this.enraged ? RAGE_TINT : 0xffffff;
    let mode = Phaser.TintModes.MULTIPLY;
    if (death > 0) {
      tint = DEAD_TINT;
    } else if (justHit && getSettings().reduceFlash) {
      tint = HURT_TINT;
    } else if (justHit) {
      // 연타 중에 계속 하얗게 보이지 않도록 크리티컬만 번쩍인다
      tint = this.wasCritical ? 0xffffff : HURT_GLOW;
      mode = this.wasCritical ? Phaser.TintModes.FILL : Phaser.TintModes.ADD;
    }
    for (const image of images) image.setTint(tint).setTintMode(mode);
  }

  private updateAura(death: number): void {
    const pulse = getSettings().reduceFlash ? 0.8 : 0.75 + Math.sin(this.time * 5) * 0.25;
    const color = this.isFlameWarning ? COLORS.flame : this.isWarning ? COLORS.hpLow : COLORS.rage;
    const strength = this.isWarning ? this.windup : this.enraged ? ENEMY.rageAlpha * pulse : 0;
    this.aura.setTint(color).setAlpha(strength * (1 - death));
  }

  /** 불덩이가 입에서 차례로 나와 광부를 덮는다 */
  private animateFlame(deltaMs: number): void {
    if (this.flameLeftMs <= 0) return;
    this.flameLeftMs -= deltaMs;
    const elapsed = 1 - Math.max(0, this.flameLeftMs) / ENEMY.flameMs;
    const strength = getSettings().reduceFlash ? REDUCED.flameAlpha : 1;
    const { mouth } = this.rigs[this.kind];
    const fromX = CENTER_X + mouth[0] * ENEMY.scale;
    const fromY = ENEMY.y + mouth[1] * ENEMY.scale;
    const toY = WORLD.groundY - 62;
    this.puffs.forEach((puff, i) => {
      const progress = (elapsed - (i / this.puffs.length) * 0.5) / 0.5;
      const visible = progress > 0 && progress < 1;
      puff.setVisible(visible);
      if (!visible) return;
      const spread = Math.sin(i * 2.4) * 46 * progress;
      const size = 26 + progress * 74;
      puff
        .setPosition(fromX + (MINER.x - fromX) * progress + spread, fromY + (toY - fromY) * progress)
        .setDisplaySize(size, size)
        .setAlpha((1 - progress ** 3) * strength);
    });
  }
}
