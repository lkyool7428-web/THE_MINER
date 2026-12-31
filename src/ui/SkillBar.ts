import * as Phaser from 'phaser';
import { RULES_V2, SKILL_ORDER, type Material, type SkillKind } from '../config/balance';
import { COLORS, SKILL_BAR } from '../config/theme';
import type { RunState } from '../core/run';
import { getCooldownLeftMs, getSkillStatus } from '../core/skills';
import { TEXTURE } from './art/textures';
import { MATERIALS, SKILL_LABELS } from './labels';
import { addText } from './view';

interface SkillButton {
  readonly kind: SkillKind;
  readonly root: Phaser.GameObjects.Container;
  readonly background: Phaser.GameObjects.Rectangle;
  readonly costs: readonly { readonly material: Material; readonly text: Phaser.GameObjects.Text }[];
  /** 재사용을 기다리는 동안 아이콘을 덮는 그늘과 남은 초 */
  readonly shade: Phaser.GameObjects.Rectangle;
  readonly seconds: Phaser.GameObjects.Text;
}

/**
 * 화면 오른쪽의 스킬 버튼. 연타 중에 바로 쓸 수 있게 누르는 순간 실행한다.
 * 쓸 수 없을 때는 입력을 받지 않아 그 자리를 눌러도 채굴이 된다.
 */
export class SkillBar {
  private readonly buttons: readonly SkillButton[];

  constructor(scene: Phaser.Scene, onUse: (kind: SkillKind) => void) {
    const { x, firstY, gap, width, height, iconX, iconY, iconSize, nameY, costX, costGap } = SKILL_BAR;
    this.buttons = SKILL_ORDER.map((kind, index) => {
      const background = scene.add
        .rectangle(0, 0, width, height, COLORS.hud, SKILL_BAR.backAlpha)
        .setInteractive({ useHandCursor: true });
      background.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.button === 0) onUse(kind);
      });
      const icon = scene.add.image(iconX, iconY, TEXTURE.skill(kind));
      icon.setScale(iconSize / Math.max(icon.width, icon.height));
      const name = addText(scene, iconX, nameY, SKILL_LABELS[kind].short, SKILL_BAR.nameSize);
      const costs = MATERIALS.map((material, row) => {
        const y = (row - 1) * costGap;
        const ore = scene.add
          .image(costX, y, TEXTURE.oreIcon(material))
          .setDisplaySize(SKILL_BAR.oreSize, SKILL_BAR.oreSize);
        const amount = RULES_V2.skills[kind].cost[material];
        const text = addText(scene, costX + SKILL_BAR.oreToText, y, `${amount}`, SKILL_BAR.costSize);
        return { material, ore, text };
      });
      const shade = scene.add
        .rectangle(iconX, 0, SKILL_BAR.shadeWidth, height - 4, COLORS.dim, SKILL_BAR.shadeAlpha);
      const root = scene.add.container(x, firstY + index * gap, [
        background,
        icon,
        name,
        ...costs.flatMap(({ ore, text }) => [ore, text]),
        shade,
      ]);
      // 버튼이 흐려져도 남은 초는 또렷하게 보이도록 따로 둔다
      const seconds = addText(
        scene,
        x + iconX,
        firstY + index * gap,
        '',
        SKILL_BAR.secondsSize,
        COLORS.warnText,
      ).setStroke('#1b1410', 4);
      return { kind, root, background, costs, shade, seconds };
    });
  }

  /** 재사용 시간이 줄어드는 것이 보이도록 매 프레임 부른다 */
  update(run: RunState): void {
    for (const { kind, root, background, costs, shade, seconds } of this.buttons) {
      const ready = getSkillStatus(run, kind) === 'ok';
      const cooldownMs = getCooldownLeftMs(run, kind);
      root.setAlpha(ready ? 1 : SKILL_BAR.disabledAlpha);
      background.setStrokeStyle(2, ready ? COLORS.skillReady : COLORS.buttonDisabled);
      if (background.input) background.input.enabled = ready;
      for (const { material, text } of costs) {
        const enough = run.materials[material] >= RULES_V2.skills[kind].cost[material];
        text.setColor(enough ? COLORS.text : COLORS.dangerText);
      }
      shade.setVisible(cooldownMs > 0);
      seconds.setVisible(cooldownMs > 0).setText(`${Math.ceil(cooldownMs / 1000)}`);
    }
  }
}
