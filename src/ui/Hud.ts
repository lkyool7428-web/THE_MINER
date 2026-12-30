import * as Phaser from 'phaser';
import { COMBAT, SCREEN, type Material } from '../config/balance';
import { COLORS, HUD, LAYER_LOOKS } from '../config/theme';
import { getLayerPosition } from '../core/layers';
import type { RunState } from '../core/run';
import { TEXTURE } from './art/textures';
import { addDiamond } from './diamond';
import { formatDepth, MATERIAL_NAMES, MATERIALS } from './labels';
import { addText } from './view';

/** 화면 위쪽의 깊이, 재료 개수, 체력 */
export class Hud {
  private readonly layerText: Phaser.GameObjects.Text;
  private readonly depthText: Phaser.GameObjects.Text;
  private readonly diamond: Phaser.GameObjects.Image;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly materialTexts: Record<Material, Phaser.GameObjects.Text>;

  constructor(scene: Phaser.Scene) {
    const centerX = SCREEN.width / 2;
    scene.add.rectangle(0, 0, SCREEN.width, HUD.height, COLORS.hud).setOrigin(0);
    this.layerText = addText(scene, HUD.layerX, HUD.depthY, '', HUD.layerSize);
    this.depthText = addText(scene, HUD.depthX, HUD.depthY, '', 32);
    this.diamond = addDiamond(scene, 0, HUD.depthY, HUD.diamondScale);

    const { y, width, height } = HUD.hpBar;
    scene.add.rectangle(centerX, y, width, height, COLORS.buttonDisabled);
    this.hpFill = scene.add
      .rectangle(centerX - width / 2, y, width, height, COLORS.playerHp)
      .setOrigin(0, 0.5);
    this.hpText = addText(scene, centerX, y, '', 14);

    const addMaterial = (material: Material) => {
      const x = centerX + (MATERIALS.indexOf(material) - 1) * HUD.materialGap;
      scene.add
        .image(x - HUD.iconToText * 2, HUD.materialY, TEXTURE.oreIcon(material))
        .setDisplaySize(HUD.iconSize, HUD.iconSize);
      return addText(scene, x - HUD.iconToText, HUD.materialY, '', 18).setOrigin(0, 0.5);
    };
    this.materialTexts = {
      stone: addMaterial('stone'),
      silver: addMaterial('silver'),
      gold: addMaterial('gold'),
    };
  }

  update(state: RunState): void {
    const { id, name } = getLayerPosition(state.depth).layer;
    this.layerText.setText(name).setColor(LAYER_LOOKS[id].nameColor);
    this.depthText.setText(formatDepth(state.depth));
    // 다이아몬드를 캔 판에는 깊이 옆에 클리어 표시를 붙인다
    this.diamond
      .setVisible(state.hasDiamond)
      .setX(this.depthText.x + this.depthText.width / 2 + HUD.diamondGap);
    this.hpFill.scaleX = state.hp / COMBAT.playerMaxHp;
    this.hpText.setText(`체력 ${state.hp}/${COMBAT.playerMaxHp}`);
    for (const material of MATERIALS) {
      this.materialTexts[material].setText(
        `${MATERIAL_NAMES[material]} ${state.materials[material]}`,
      );
    }
  }
}
