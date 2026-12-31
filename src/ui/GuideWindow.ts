import * as Phaser from 'phaser';
import { RULES_V2, SCREEN } from '../config/balance';
import { COLORS, CRAFT_WINDOW, GUIDE_WINDOW } from '../config/theme';
import { TEXTURE } from './art/textures';
import { Button } from './Button';
import { addText } from './view';

const CENTER_X = SCREEN.width / 2;
const { overdrive } = RULES_V2;

const TIPS: readonly { icon: string; title: string; body: string }[] = [
  {
    icon: TEXTURE.pickaxe('basic', 0),
    title: '연타',
    body: '화면을 두드리거나 스페이스바를 눌러\n땅을 파고, 적이 나오면 공격해요',
  },
  {
    icon: TEXTURE.pickaxe('gold', 0),
    title: '제작',
    body: '돌, 은, 금을 모아 장비를 만들어요\n제작 창을 여는 동안 시간이 멈춰요',
  },
  {
    icon: TEXTURE.heatedPickaxe,
    title: '수리와 임계 돌파',
    body: `내구도가 ${overdrive.maxDurabilityRatio * 100}% 이하면 피해가 ${overdrive.damageMultiplier}배!\n수리할지, 부서질 때까지 쓸지 골라요`,
  },
  {
    icon: TEXTURE.skill('drill'),
    title: '스킬',
    body: '돌, 은, 금이 모두 모이면 오른쪽 버튼이\n켜져요. PC에서는 숫자 1, 2, 3이에요',
  },
];

/** 첫 판에만 나오는 안내. 닫을 때까지 게임은 시작되지 않는다 */
export class GuideWindow {
  private readonly root: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, onClose: () => void) {
    const { top, width, height, titleY, firstRowY, rowGap, iconX, iconSize, textX } = GUIDE_WINDOW;
    const dim = scene.add
      .rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.dim, CRAFT_WINDOW.dimAlpha)
      .setOrigin(0)
      .setInteractive();
    const panel = scene.add
      .rectangle(CENTER_X, top + height / 2, width, height, COLORS.panel)
      .setStrokeStyle(2, COLORS.panelEdge);
    const tips = TIPS.flatMap(({ icon, title, body }, index) => {
      const y = firstRowY + index * rowGap;
      const image = scene.add.image(iconX, y + 22, icon).setOrigin(0.5);
      image.setScale(iconSize / Math.max(image.width, image.height));
      return [
        image,
        addText(scene, textX, y, title, 18, COLORS.warnText).setOrigin(0, 0.5),
        addText(scene, textX, y + 36, body, 14)
          .setOrigin(0, 0.5)
          .setAlign('left')
          .setLineSpacing(4),
      ];
    });
    const start = new Button(scene, {
      ...GUIDE_WINDOW.button,
      label: '알겠어요, 시작!',
      onClick: () => {
        this.root.setVisible(false);
        onClose();
      },
    });
    this.root = scene.add.container(0, 0, [
      dim,
      panel,
      addText(scene, CENTER_X, titleY, '이렇게 해요', 24),
      ...tips,
      ...start.parts,
    ]);
  }

  get isOpen(): boolean {
    return this.root.visible;
  }
}
