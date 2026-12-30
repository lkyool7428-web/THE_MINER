import * as Phaser from 'phaser';
import { COLORS, ENEMY, RENDER_SCALE } from '../config/theme';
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

function pickEyes(kind: 'centipede' | 'dragon', { hurt, death, enraged }: Pose): string {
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
