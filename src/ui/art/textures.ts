import type * as Phaser from 'phaser';
import {
  LAYERS,
  SCREEN,
  SKILL_ORDER,
  type GearTier,
  type LayerId,
  type Material,
  type SkillKind,
} from '../../config/balance';
import { ENEMY, GEAR_BAR, HUD, MINER, RENDER_SCALE, ROCK_LIGHT, WORLD } from '../../config/theme';
import type { SpecialKind } from '../../core/mining';
import {
  CRACK_STAGES,
  hasRockLight,
  paintCracks,
  paintDiamond,
  paintOreIcon,
  paintOverlay,
  paintRock,
  paintRockLights,
  ROCK_VARIANTS,
} from './blockArt';
import { ENEMY_ART, paintEnemyPart, type EnemyPart } from './enemyArt';
import {
  paintArmorBody,
  paintArmorFarArm,
  paintArmorNearArm,
  paintHeatedPickaxe,
  paintPickaxe,
  paintSword,
} from './gearArt';
import { paintDarkness, paintGlow, paintShard, paintSky, paintSparkle, SHARD_SHAPES } from './lightArt';
import { LAMP, paintFarArm, paintMinerBody, paintNearArm } from './minerArt';
import { paintSkill } from './skillArt';

const METALS: readonly Material[] = ['stone', 'silver', 'gold'];
const OVERLAYS: readonly (Material | SpecialKind)[] = [...METALS, 'tnt', 'water', 'lava'];
/** 가장 큰 그림이라 조금 줄여 그려 준비 시간을 아낀다 */
const DIAMOND_DENSITY = 2;
/** 작게 쓰는 다이아몬드는 따로 줄여 그려야 가장자리가 거칠지 않다 */
const SMALL_DIAMOND_DENSITY = 0.75;

export type ArmorPart = 'body' | 'near' | 'far';

/** 그림의 이름. 그림은 시작할 때 한 번만 그려 두고 모든 화면이 함께 쓴다 */
export const TEXTURE = {
  rock: (layer: LayerId, variant: number) => `rock-${layer}-${variant}`,
  rockLight: (layer: LayerId, variant: number, frame: number) =>
    `rock-light-${layer}-${variant}-${frame}`,
  overlay: (kind: Material | SpecialKind) => `overlay-${kind}`,
  crack: (stage: number) => `crack-${stage}`,
  oreIcon: (kind: Material) => `icon-${kind}`,
  diamond: 'diamond',
  diamondSmall: 'diamond-small',
  minerBody: 'miner-body',
  nearArm: 'miner-near',
  farArm: 'miner-far',
  armor: (part: ArmorPart, tier: Material, wear: number) => `armor-${part}-${tier}-${wear}`,
  pickaxe: (tier: GearTier, wear: number) => `pickaxe-${tier}-${tier === 'basic' ? 0 : wear}`,
  heatedPickaxe: 'pickaxe-heated',
  sword: (tier: Material, wear: number) => `sword-${tier}-${wear}`,
  enemy: (part: EnemyPart) => part,
  skill: (kind: SkillKind) => `skill-${kind}`,
  glow: 'glow',
  sparkle: 'sparkle',
  darkness: 'darkness',
  sky: 'sky',
  shard: (shape: (typeof SHARD_SHAPES)[number]) => `shard-${shape}`,
} as const;

/** 화면을 멈추지 않고 조금씩 그릴 수 있게 나눈 일 */
export function createArtTasks(textures: Phaser.Textures.TextureManager): (() => void)[] {
  const tasks: (() => void)[] = [];
  const add = (key: string, paint: () => HTMLCanvasElement) => {
    tasks.push(() => {
      if (!textures.exists(key)) textures.addCanvas(key, paint());
    });
  };
  /** 균열 단계나 움직임의 장면마다 하나씩 있는 그림 */
  const addSeries = (keyOf: (wear: number) => string, paint: () => readonly HTMLCanvasElement[]) => {
    tasks.push(() => {
      if (textures.exists(keyOf(0))) return;
      paint().forEach((canvas, wear) => textures.addCanvas(keyOf(wear), canvas));
    });
  };

  for (const { id } of LAYERS) {
    for (let i = 0; i < ROCK_VARIANTS; i += 1) {
      add(TEXTURE.rock(id, i), () => paintRock(id, i, RENDER_SCALE));
      if (hasRockLight(id)) {
        addSeries(
          (frame) => TEXTURE.rockLight(id, i, frame),
          () => paintRockLights(id, i, ROCK_LIGHT.density, ROCK_LIGHT.frames),
        );
      }
    }
  }
  for (const kind of OVERLAYS) add(TEXTURE.overlay(kind), () => paintOverlay(kind, RENDER_SCALE));
  for (let stage = 1; stage <= CRACK_STAGES; stage += 1) {
    add(TEXTURE.crack(stage), () => paintCracks(stage, RENDER_SCALE));
  }
  add(TEXTURE.diamond, () => paintDiamond(DIAMOND_DENSITY));
  add(TEXTURE.diamondSmall, () => paintDiamond(SMALL_DIAMOND_DENSITY));

  const density = RENDER_SCALE * WORLD.minerScale;
  add(TEXTURE.minerBody, () => paintMinerBody(density));
  add(TEXTURE.nearArm, () => paintNearArm(density));
  add(TEXTURE.farArm, () => paintFarArm(density));
  addSeries((wear) => TEXTURE.pickaxe('basic', wear), () => paintPickaxe('basic', density));
  add(TEXTURE.heatedPickaxe, () => paintHeatedPickaxe(density));
  for (const tier of METALS) {
    add(TEXTURE.oreIcon(tier), () => paintOreIcon(tier, RENDER_SCALE));
    addSeries((wear) => TEXTURE.pickaxe(tier, wear), () => paintPickaxe(tier, density));
    addSeries((wear) => TEXTURE.sword(tier, wear), () => paintSword(tier, density));
    addSeries((wear) => TEXTURE.armor('body', tier, wear), () => paintArmorBody(tier, density));
    addSeries((wear) => TEXTURE.armor('near', tier, wear), () => paintArmorNearArm(tier, density));
    addSeries((wear) => TEXTURE.armor('far', tier, wear), () => paintArmorFarArm(tier, density));
  }
  for (const part of Object.keys(ENEMY_ART) as EnemyPart[]) {
    add(TEXTURE.enemy(part), () => paintEnemyPart(part, RENDER_SCALE * ENEMY.scale));
  }

  for (const kind of SKILL_ORDER) add(TEXTURE.skill(kind), () => paintSkill(kind, RENDER_SCALE));

  add(TEXTURE.glow, () => paintGlow(128));
  add(TEXTURE.sparkle, () => paintSparkle(48));
  add(TEXTURE.sky, () => paintSky(SCREEN.width, WORLD.groundY - HUD.height, RENDER_SCALE));
  for (const shape of SHARD_SHAPES) add(TEXTURE.shard(shape), () => paintShard(shape, RENDER_SCALE));
  add(TEXTURE.darkness, () =>
    paintDarkness(
      SCREEN.width,
      GEAR_BAR.top - HUD.height,
      MINER.x + LAMP.x * WORLD.minerScale,
      WORLD.groundY + LAMP.y * WORLD.minerScale - HUD.height,
    ),
  );
  return tasks;
}
