import * as Phaser from 'phaser';
import { RULES_V2, SCREEN } from '../config/balance';
import { COLORS, GEAR_BAR } from '../config/theme';
import {
  getMaxDurability,
  getRepairStatus,
  isLowDurability,
  isOverdrive,
  type GearSlot,
} from '../core/gear';
import type { MiningState } from '../core/mining';
import { Button } from './Button';
import { GEAR_SLOTS, getGearName, MATERIAL_NAMES } from './labels';
import { addText } from './view';

interface SlotView {
  readonly slot: GearSlot;
  readonly name: Phaser.GameObjects.Text;
  readonly barBack: Phaser.GameObjects.Rectangle;
  readonly barFill: Phaser.GameObjects.Rectangle;
  readonly value: Phaser.GameObjects.Text;
  readonly repair: Button;
}

/** 화면 아래쪽의 장비 이름, 내구도, 즉시 수리 버튼, 제작 버튼 */
export class GearBar {
  private readonly slots: readonly SlotView[];

  constructor(
    scene: Phaser.Scene,
    onCraftClick: () => void,
    onRepairClick: (slot: GearSlot) => void,
  ) {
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
        value: addText(scene, x, GEAR_BAR.valueY, '', 12, COLORS.subText),
        repair: new Button(scene, {
          x,
          ...GEAR_BAR.repair,
          label: '',
          onClick: () => onRepairClick(slot),
        }),
      };
    });
    new Button(scene, { ...GEAR_BAR.button, label: '제작', onClick: onCraftClick });
  }

  update({ gear, materials }: MiningState): void {
    for (const { slot, name, barBack, barFill, value, repair } of this.slots) {
      const { tier, durability } = gear[slot];
      const hasDurability = tier !== 'basic';
      const low = isLowDurability(gear, slot);
      const overdrive = isOverdrive(gear, slot);
      const max = getMaxDurability(slot, tier);

      name.setText(getGearName(slot, tier));
      barBack.setVisible(hasDurability);
      barFill.setVisible(hasDurability);
      if (hasDurability) {
        barFill.setFillStyle(overdrive ? COLORS.overdrive : low ? COLORS.hpLow : COLORS.hpFill);
        barFill.scaleX = durability / max;
      }
      value.setText(hasDurability ? `${overdrive ? '임계 ' : low ? '⚠ ' : ''}${durability}/${max}` : '');
      value.setColor(
        overdrive ? COLORS.overdriveText : low ? COLORS.dangerText : COLORS.subText,
      );

      const status = getRepairStatus(gear, materials, slot);
      const cost = RULES_V2.repair.cost[slot];
      const detail =
        tier === 'basic'
          ? '필요 없음'
          : status === 'fullDurability'
            ? '가득'
            : status === 'ok'
              ? `${MATERIAL_NAMES[tier]} ${cost}개`
              : `${MATERIAL_NAMES[tier]} ${materials[tier]}/${cost}`;
      repair.setLabel(`수리\n${detail}`);
      repair.setEnabled(status === 'ok');
    }
  }
}
