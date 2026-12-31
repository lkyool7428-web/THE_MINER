import * as Phaser from 'phaser';
import { RULES_V2 } from '../config/balance';
import { COLORS, MINER, SKILL_EFFECT, WORLD } from '../config/theme';
import { getGearCrackStage, isOverdrive, type Gear } from '../core/gear';
import {
  ARM_FRAME,
  GRIP,
  GRIP_ANGLE,
  LAMP,
  MINER_FRAME,
  SHOULDER,
  TOOL_FRAME,
} from './art/minerArt';
import { SKILL_ART } from './art/skillArt';
import { TEXTURE, type ArmorPart } from './art/textures';

interface Frame {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** 두 발 사이의 위치와 크기 */
interface Placement {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/** 광부와 입고 든 장비. 장비 상태를 받을 때마다 모습을 맞춘다 */
export class MinerView {
  /** 어깨를 중심으로 함께 돌아가는 두 팔. 도구는 앞쪽 팔에 있다 */
  private readonly arms: readonly [
    back: Phaser.GameObjects.Container,
    front: Phaser.GameObjects.Container,
  ];
  private readonly tool: Phaser.GameObjects.Image;
  private readonly toolGlow: Phaser.GameObjects.Image;
  private readonly armor: Readonly<Record<ArmorPart, Phaser.GameObjects.Image>>;
  private readonly root: Phaser.GameObjects.Container;
  /** 회전 드릴을 쓰는 동안 발밑에 보이는 날 */
  private readonly drill: Phaser.GameObjects.Image;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly placement: Placement = {
      x: MINER.x,
      y: WORLD.groundY,
      scale: WORLD.minerScale,
    },
  ) {
    const { x, y, scale } = placement;
    const place = (key: string, frame: Frame, origin = { x: 0, y: 0 }) =>
      scene.add
        .image(frame.left - origin.x, frame.top - origin.y, key)
        .setOrigin(0)
        .setDisplaySize(frame.width, frame.height);
    this.armor = {
      body: place(TEXTURE.armor('body', 'stone', 0), MINER_FRAME),
      near: place(TEXTURE.armor('near', 'stone', 0), ARM_FRAME, SHOULDER),
      far: place(TEXTURE.armor('far', 'stone', 0), ARM_FRAME, SHOULDER),
    };
    this.tool = place(TEXTURE.pickaxe('basic', 0), TOOL_FRAME);
    this.toolGlow = scene.add
      .image(0, -32, TEXTURE.glow)
      .setDisplaySize(MINER.toolGlow, MINER.toolGlow)
      .setBlendMode(Phaser.BlendModes.ADD);
    const held = scene.add
      .container(GRIP.x - SHOULDER.x, GRIP.y - SHOULDER.y, [this.toolGlow, this.tool])
      .setAngle(GRIP_ANGLE);
    this.arms = [
      scene.add.container(SHOULDER.x, SHOULDER.y, [
        place(TEXTURE.farArm, ARM_FRAME, SHOULDER),
        this.armor.far,
      ]),
      scene.add.container(SHOULDER.x, SHOULDER.y, [
        held,
        place(TEXTURE.nearArm, ARM_FRAME, SHOULDER),
        this.armor.near,
      ]),
    ];
    const lamp = scene.add
      .image(LAMP.x, LAMP.y, TEXTURE.glow)
      .setTint(COLORS.lampLight)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(MINER.lampGlow, MINER.lampGlow)
      .setAlpha(0.8);
    const { frame } = SKILL_ART.drill;
    this.drill = place(TEXTURE.skill('drill'), frame).setVisible(false);
    this.root = scene.add
      .container(x, y, [
        this.drill,
        this.arms[0],
        place(TEXTURE.minerBody, MINER_FRAME),
        this.armor.body,
        lamp,
        this.arms[1],
      ])
      .setScale(scale);
  }

  /** heated는 무리한 채굴로 곡괭이가 달아올랐는지 */
  update(gear: Gear, fighting: boolean, heated: boolean): void {
    const armorTier = gear.armor.tier;
    for (const part of ['body', 'near', 'far'] as const) {
      const image = this.armor[part].setVisible(armorTier !== 'basic');
      if (armorTier !== 'basic') {
        image.setTexture(TEXTURE.armor(part, armorTier, getGearCrackStage(gear, 'armor')));
      }
    }

    const slot = fighting ? 'sword' : 'pickaxe';
    const wear = getGearCrackStage(gear, slot);
    const swordTier = gear.sword.tier;
    // 칼이 없으면 맨손으로 싸운다
    this.tool.setVisible(!fighting || swordTier !== 'basic');
    if (!fighting) {
      this.tool.setTexture(
        heated ? TEXTURE.heatedPickaxe : TEXTURE.pickaxe(gear.pickaxe.tier, wear),
      );
    } else if (swordTier !== 'basic') {
      this.tool.setTexture(TEXTURE.sword(swordTier, wear));
    }
    const heatedNow = heated && !fighting;
    this.toolGlow
      .setVisible(heatedNow || isOverdrive(gear, slot))
      .setTint(heatedNow ? COLORS.heated : COLORS.overdrive);
  }

  /** 팽이처럼 돌며 드릴로 파고든다. 옆으로 납작해졌다 뒤집히는 모습으로 도는 느낌을 낸다 */
  spin(): void {
    const { spins, spinMs } = SKILL_EFFECT.drill;
    const { scale } = this.placement;
    this.scene.tweens.killTweensOf(this.root);
    this.drill.setVisible(true);
    this.scene.tweens.addCounter({
      from: 0,
      to: spins * Math.PI * 2,
      duration: spinMs,
      onUpdate: (tween) => {
        this.root.scaleX = Math.cos(tween.getValue() ?? 0) * scale;
      },
      onComplete: () => {
        this.root.scaleX = scale;
        this.drill.setVisible(false);
      },
    });
  }

  swing(fever: boolean): void {
    this.scene.tweens.killTweensOf([...this.arms]);
    for (const arm of this.arms) arm.angle = WORLD.swingAngle;
    // 피버 중에는 같은 시간에 세 번 휘두른다
    const speed = fever ? RULES_V2.fever.swingSpeedMultiplier : 1;
    this.scene.tweens.add({
      targets: [...this.arms],
      angle: 0,
      ease: 'Quad.easeIn',
      duration: WORLD.swingMs / speed,
      repeat: speed - 1,
    });
  }
}
