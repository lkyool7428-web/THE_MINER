import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, GEAR_BAR } from '../config/theme';
import { getMaxDurability, isLowDurability, type Gear, type GearSlot } from '../core/gear';
import { Button } from './Button';
import { GEAR_SLOTS, getGearName } from './labels';
import { addText } from './view';

interface SlotView {
  readonly slot: GearSlot;
  readonly name: Phaser.GameObjects.Text;
  readonly barBack: Phaser.GameObjects.Rectangle;
  readonly barFill: Phaser.GameObjects.Rectangle;
  readonly value: Phaser.GameObjects.Text;
}

/** 화면 아래쪽의 장비 이름, 내구도, 제작 버튼 */
export class GearBar {
  private readonly slots: readonly SlotView[];

  constructor(scene: Phaser.Scene, onCraftClick: () => void) {
    scene.add
      .rectangle(0, GEAR_BAR.top, SCREEN.width, SCREEN.height - GEAR_BAR.top, COLORS.hud)
      .setOrigin(0);
    this.slots = GEAR_SLOTS.map((slot, index) => {
      const x = GEAR_BAR.firstX + index * GEAR_BAR.gap;
      const { barY, barWidth, barHeight } = GEAR_BAR;
      return {
        slot,
        name: addText(scene, x, GEAR_BAR.nameY, '', 13),
        barBack: scene.add.rectangle(x, barY, barWidth, barHeight, COLORS.buttonDisabled),
        barFill: scene.add
          .rectangle(x - barWidth / 2, barY, barWidth, barHeight, COLORS.hpFill)
          .setOrigin(0, 0.5),
        value: addText(scene, x, GEAR_BAR.valueY, '', 13, COLORS.subText),
      };
    });
    new Button(scene, { ...GEAR_BAR.button, label: '제작', onClick: onCraftClick });
  }

  update(gear: Gear): void {
    for (const { slot, name, barBack, barFill, value } of this.slots) {
      const { tier, durability } = gear[slot];
      const hasDurability = tier !== 'basic';
      const low = isLowDurability(gear, slot);
      const max = getMaxDurability(slot, tier);

      name.setText(getGearName(slot, tier));
      barBack.setVisible(hasDurability);
      barFill.setVisible(hasDurability);
      if (hasDurability) {
        barFill.setFillStyle(low ? COLORS.hpLow : COLORS.hpFill);
        barFill.scaleX = durability / max;
      }
      value.setText(hasDurability ? `${low ? '⚠ ' : ''}${durability}/${max}` : '');
      value.setColor(low ? COLORS.dangerText : COLORS.subText);
    }
  }
}
