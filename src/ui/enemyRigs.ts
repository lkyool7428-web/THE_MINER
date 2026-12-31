import * as Phaser from 'phaser';
import { COLORS, ENEMY, RENDER_SCALE } from '../config/theme';
import type { EnemyKind } from '../core/combat';
import { ENEMY_ART, type EnemyPart } from './art/enemyArt';
import { TEXTURE } from './art/textures';

/** 적의 자세. 각 값은 0(평소)에서 1(끝까지) */
export interface Pose {
  /** 움직임의 기준 시간(초). 분노하면 빨리 흐른다 */
  readonly time: number;
  readonly windup: number;
  readonly lunge: number;
  readonly hurt: number;
  readonly flame: number;
  readonly death: number;
  readonly enraged: boolean;
}

export interface Rig {
  readonly root: Phaser.GameObjects.Container;
  readonly images: readonly Phaser.GameObjects.Image[];
  /** 불이 나오는 입의 위치 */
  readonly mouth: readonly [x: number, y: number];
  apply(pose: Pose): void;
}

const BASE_SCALE = 1 / (RENDER_SCALE * ENEMY.scale);

/** 관절을 중심으로 돌아가는 그림 */
function addPart(scene: Phaser.Scene, part: EnemyPart): Phaser.GameObjects.Image {
  const { left, top, width, height } = ENEMY_ART[part].frame;
  return scene.add
    .image(0, 0, TEXTURE.enemy(part))
    .setOrigin(-left / width, -top / height)
    .setScale(BASE_SCALE);
}

function mirror(image: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
  return image.setScale(-BASE_SCALE, BASE_SCALE);
}

function pickEyes(kind: EnemyKind, { hurt, death, enraged }: Pose): string {
  // 연타 중에도 원래 표정이 보이게 맞은 직후에만 눈을 감는다
  if (hurt > 0.5 || death > 0) return TEXTURE.enemy(`${kind}-eyes-hurt`);
  return TEXTURE.enemy(`${kind}-eyes-${enraged ? 'rage' : 'calm'}`);
}

/** 머리부터 꼬리까지 몸이 지나가는 자리 */
const SPINE = [
  [-3, -12],
  [-24, 0],
  [-42, 15],
  [-31, 34],
  [-8, 37],
  [15, 29],
  [38, 21],
  [61, 26],
  [82, 36],
  [101, 33],
] as const;
const TAIL_SHRINK = 0.045;

export function createCentipede(scene: Phaser.Scene): Rig {
  const segments = SPINE.slice(1).map(([x, y], i) => {
    const [frontX, frontY] = SPINE[i] ?? [x, y];
    return {
      x,
      y,
      heading: Math.atan2(frontY - y, frontX - x),
      scale: 1 - i * TAIL_SHRINK,
      shell: addPart(scene, 'centipede-segment'),
      legs: [addPart(scene, 'centipede-leg'), addPart(scene, 'centipede-leg')] as const,
    };
  });
  const head = addPart(scene, 'centipede-head');
  const eyes = addPart(scene, 'centipede-eyes-calm');
  const fangs = [addPart(scene, 'centipede-fang'), mirror(addPart(scene, 'centipede-fang'))] as const;
  const [headX, headY] = SPINE[0];
  const headGroup = scene.add.container(headX, headY, [...fangs, head, eyes]);
  // 꼬리부터 그려 머리가 맨 앞에 오게 한다
  const body = [...segments].reverse().flatMap(({ shell, legs }) => [...legs, shell]);

  return {
    root: scene.add.container(0, 0, [...body, headGroup]),
    images: [...body, ...fangs, head, eyes],
    mouth: [0, 0],
    apply(pose) {
      const { time, windup, lunge, hurt, death } = pose;
      segments.forEach(({ x, y, heading, scale, shell, legs }, i) => {
        const wave = Math.sin(time * 3.2 - i * 0.75) * 3;
        const side = i % 2 === 0 ? 1 : -1;
        // 예고 때는 몸을 웅크리고, 처치되면 마디가 흩어진다
        const px = x * (1 - windup * 0.16 + death * 0.7) - Math.sin(heading) * wave;
        const py = y * (1 - windup * 0.1) + Math.cos(heading) * wave + death * death * 46 - death * 20;
        const rotation = heading + Math.cos(time * 3.2 - i * 0.75) * 0.1 + death * side * 2.4;
        shell.setPosition(px, py).setRotation(rotation).setScale(BASE_SCALE * scale);
        legs.forEach((leg, legIndex) => {
          const flip = legIndex === 0 ? 1 : -1;
          const reach = 10 * scale * flip;
          const step = Math.sin(time * 9 + i * 1.4 + legIndex * Math.PI) * (0.32 + windup * 0.2);
          leg
            .setPosition(px - Math.sin(rotation) * reach, py + Math.cos(rotation) * reach)
            .setRotation(rotation + step)
            .setScale(BASE_SCALE * scale, BASE_SCALE * scale * flip);
        });
      });
      headGroup
        .setPosition(headX, headY + Math.sin(time * 2.4) * 1.6 + windup * 7 - lunge * 6 + death * 18)
        .setRotation(Math.sin(time * 1.7) * 0.05 + Math.sin(hurt * 20) * 0.2 * hurt + death * 0.9);
      // 예고 때 턱을 활짝 벌렸다가 덤비며 다문다
      const open = 0.08 + Math.sin(time * 5) * 0.06 + windup * 0.75 - lunge * 0.3;
      fangs[0].setPosition(9, 9).setRotation(-open);
      fangs[1].setPosition(-9, 9).setRotation(open);
      eyes.setTexture(pickEyes('centipede', pose));
    },
  };
}

export function createDragon(scene: Phaser.Scene): Rig {
  const wings = [addPart(scene, 'dragon-wing'), mirror(addPart(scene, 'dragon-wing'))] as const;
  const body = addPart(scene, 'dragon-body');
  const jaw = addPart(scene, 'dragon-jaw');
  const head = addPart(scene, 'dragon-head');
  const eyes = addPart(scene, 'dragon-eyes-calm');
  /** 화염 예고 때 입안에서 새어 나오는 불빛 */
  const ember = scene.add
    .image(0, 0, TEXTURE.glow)
    .setTint(COLORS.flame)
    .setBlendMode(Phaser.BlendModes.ADD);
  const headGroup = scene.add.container(0, 0, [jaw, head, ember, eyes]);

  return {
    root: scene.add.container(0, 0, [...wings, body, headGroup]),
    images: [...wings, body, jaw, head, eyes],
    mouth: [0, -17.5],
    apply(pose) {
      const { time, windup, lunge, hurt, flame, death } = pose;
      const flap = Math.sin(time * 2.6) * 0.13 - windup * 0.3 + lunge * 0.45 + hurt * 0.2 + death;
      wings[0].setPosition(18, 8).setRotation(flap);
      wings[1].setPosition(-18, 8).setRotation(-flap);
      const breath = Math.sin(time * 2.6 + 0.8);
      body.setPosition(0, 10 + breath).setScale(BASE_SCALE * (1 + breath * 0.012));
      headGroup
        .setPosition(Math.sin(time * 1.3) * 2, breath * 1.6 + windup * 8 - lunge * 8 + death * 22)
        .setRotation(Math.sin(time * 1.3) * 0.03 + Math.sin(hurt * 20) * 0.14 * hurt + death * 0.45);
      const open = Math.min(1, windup * 0.6 + flame * 0.6 + lunge * 0.5 + hurt * 0.3);
      jaw.setPosition(0, 5 + open * 14);
      ember
        .setPosition(0, 24)
        .setDisplaySize(54 + flame * 34, 46 + flame * 26)
        .setAlpha(flame);
      eyes.setTexture(pickEyes('dragon', pose));
    },
  };
}

/** 화석 공룡의 관절이 놓이는 자리 */
const DINO = {
  body: [30, -8],
  skull: [12, -24],
  hip: [92, -6],
  shoulder: [36, 20],
  tail: [100, -9],
  tailBones: 9,
  neckBones: 3,
  /** 평소에도 위에 있는 광부를 올려다본다 */
  headTilt: 0.2,
  /** 가장 강한 빌런이라 용보다 크게 보인다 */
  scale: 1.12,
  y: -4,
} as const;

/** 뼈만 남은 티라노사우루스. 눈과 갈비뼈 안쪽이 붉게 타오른다 */
export function createDino(scene: Phaser.Scene): Rig {
  const addGlow = (color: number) =>
    scene.add.image(0, 0, TEXTURE.glow).setTint(color).setBlendMode(Phaser.BlendModes.ADD);
  const bones = (count: number) => Array.from({ length: count }, () => addPart(scene, 'dino-vertebra'));
  const tail = bones(DINO.tailBones);
  const neck = bones(DINO.neckBones);
  const legs = [addPart(scene, 'dino-leg'), addPart(scene, 'dino-leg')] as const;
  const arms = [addPart(scene, 'dino-arm'), addPart(scene, 'dino-arm')] as const;
  const ribs = addPart(scene, 'dino-ribs');
  const skull = addPart(scene, 'dino-skull');
  const jaw = addPart(scene, 'dino-jaw');
  const eyes = addPart(scene, 'dino-eyes-calm');
  /** 갈비뼈 안쪽의 불씨와, 불을 뿜기 전에 입안으로 올라오는 빛 */
  const heart = addGlow(COLORS.fossilGlow);
  const heartCore = addGlow(COLORS.flame);
  const eyeGlow = addGlow(COLORS.fossilGlow).setPosition(-19, -23);
  const ember = addGlow(COLORS.flame).setPosition(-46, 6);
  const headGroup = scene.add.container(0, 0, [jaw, ember, skull, eyes, eyeGlow]);
  const [farLeg, nearLeg] = legs;
  const [farArm, nearArm] = arms;

  return {
    root: scene.add
      .container(0, DINO.y, [
        farLeg, farArm, ...tail, heart, heartCore, ribs, nearLeg, nearArm, ...neck, headGroup,
      ])
      .setScale(DINO.scale),
    images: [...legs, ...arms, ...tail, ...neck, ribs, skull, jaw],
    mouth: [-30, -52],
    apply(pose) {
      const { time, windup, lunge, hurt, flame, death, enraged } = pose;
      const breath = Math.sin(time * 2.2);
      // 처치되면 관절이 풀려 뼈가 와르르 무너진다
      const drop = death * death * 40;
      const bodyX = DINO.body[0] + windup * 5 - lunge * 6;
      const bodyY = DINO.body[1] + breath + drop * 0.6;
      ribs.setPosition(bodyX, bodyY).setRotation(windup * 0.05 - lunge * 0.08 + death * 0.25);

      tail.forEach((bone, i) => {
        const wave = Math.sin(time * 2.4 - i * 0.55) * (0.6 + i * 0.5);
        const side = i % 2 === 0 ? 1 : -1;
        bone
          .setPosition(
            DINO.tail[0] + i * 8.4 * (1 - i * 0.025) + windup * 4 + death * i * 3,
            DINO.tail[1] - i * i * 0.28 + wave + drop,
          )
          .setRotation(-i * 0.06 + wave * 0.03 + death * side * 1.8)
          .setScale(BASE_SCALE * (1 - i * 0.075));
      });
      legs.forEach((leg, i) => {
        const far = i === 0;
        leg
          .setPosition(DINO.hip[0] + (far ? 16 : -4), DINO.hip[1] + (far ? -3 : 0) + breath * 0.4 + drop * 0.3)
          .setRotation((far ? -0.12 : 0.04) - windup * 0.06 + death * (far ? -0.9 : 0.8));
      });
      arms.forEach((arm, i) => {
        arm
          .setPosition(DINO.shoulder[0] + i * -5, DINO.shoulder[1] + breath + drop)
          .setRotation(Math.sin(time * 6 + i * 1.6) * 0.18 + windup * 0.5 + death * 1.4);
      });

      const headX = DINO.skull[0] + windup * 9 - lunge * 8 + flame * 6;
      const headY = DINO.skull[1] + breath * 1.6 + windup * 5 - lunge * 8 + drop;
      neck.forEach((bone, i) => {
        const t = (i + 0.7) / DINO.neckBones;
        bone
          .setPosition(bodyX + (headX - bodyX) * t, bodyY + (headY - 6 - bodyY) * t)
          .setRotation(0.7 + death * (i - 1))
          .setScale(BASE_SCALE * 1.05);
      });
      headGroup
        .setPosition(headX, headY)
        .setRotation(
          DINO.headTilt +
            Math.sin(time * 1.4) * 0.03 +
            lunge * 0.2 +
            flame * 0.28 +
            Math.sin(hurt * 20) * 0.12 * hurt -
            death * 0.8,
        );
      // 턱은 관절에서 아래로 벌어진다
      const open = Math.min(1, 0.1 + windup * 0.75 + flame * 0.4 - lunge * 0.4 + hurt * 0.25);
      jaw.setPosition(0, 4).setRotation(-open * 0.5 - death * 0.6);
      eyes.setTexture(pickEyes('dino', pose));

      const pulse = 0.72 + breath * 0.14 + (enraged ? 0.14 : 0) + flame * 0.2;
      const alive = 1 - death;
      const size = 128 + flame * 30;
      heart.setPosition(bodyX + 24, bodyY + 17).setDisplaySize(size, size * 0.72).setAlpha(pulse * alive);
      heartCore
        .setPosition(bodyX + 22, bodyY + 17)
        .setDisplaySize(size * 0.7, size * 0.5)
        .setAlpha(pulse * alive);
      const eyeSize = enraged ? 40 : 28;
      eyeGlow.setDisplaySize(eyeSize, eyeSize).setAlpha(pulse * alive);
      ember.setDisplaySize(64 + flame * 30, 40 + flame * 22).setAlpha(flame);
    },
  };
}
