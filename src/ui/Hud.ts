import * as Phaser from 'phaser';
import { SCREEN, type Material } from '../config/balance';
import { COLORS, HUD, MATERIAL_COLORS } from '../config/theme';
import type { MiningState } from '../core/mining';
import { MATERIAL_NAMES } from './labels';
import { addText } from './view';

const MATERIALS: readonly Material[] = ['stone', 'silver', 'gold'];

/** 화면 위쪽의 깊이와 재료 개수 */
export class Hud {
  private readonly depthText: Phaser.GameObjects.Text;
  private readonly materialTexts: Record<Material, Phaser.GameObjects.Text>;

  constructor(scene: Phaser.Scene) {
    const centerX = SCREEN.width / 2;
    scene.add.rectangle(0, 0, SCREEN.width, HUD.height, COLORS.hud).setOrigin(0);
    this.depthText = addText(scene, centerX, HUD.depthY, '', 34);

    const addMaterial = (material: Material) => {
      const x = centerX + (MATERIALS.indexOf(material) - 1) * HUD.materialGap;
      scene.add.rectangle(
        x - HUD.iconToText * 2,
        HUD.materialY,
        HUD.iconSize,
        HUD.iconSize,
        MATERIAL_COLORS[material],
      );
      return addText(scene, x - HUD.iconToText, HUD.materialY, '', 18).setOrigin(0, 0.5);
    };
    this.materialTexts = {
      stone: addMaterial('stone'),
      silver: addMaterial('silver'),
      gold: addMaterial('gold'),
    };
  }

  update(state: MiningState): void {
    this.depthText.setText(`${state.depth.toLocaleString('ko-KR')}m`);
    for (const material of MATERIALS) {
      this.materialTexts[material].setText(
        `${MATERIAL_NAMES[material]} ${state.materials[material]}`,
      );
    }
  }
}
