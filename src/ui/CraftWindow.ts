import * as Phaser from 'phaser';
import { CRAFT_COST, SCREEN, type Material } from '../config/balance';
import { COLORS, CRAFT_WINDOW } from '../config/theme';
import { getCraftStatus, getMaxDurability, type GearSlot } from '../core/gear';
import type { MiningState } from '../core/mining';
import { Button } from './Button';
import {
  GEAR_SLOTS,
  getGearEffect,
  getGearName,
  MATERIAL_NAMES,
  MATERIALS,
  SLOT_NAMES,
} from './labels';
import { SettingsWindow } from './SettingsWindow';
import { addText } from './view';

interface Cell {
  readonly slot: GearSlot;
  readonly tier: Material;
  readonly button: Button;
}

const CENTER_X = SCREEN.width / 2;

/** 장비를 고르는 제작 창. 열려 있는 동안 화면 전체의 입력을 막는다 */
export class CraftWindow {
  private readonly root: Phaser.GameObjects.Container;
  private readonly owned: Phaser.GameObjects.Text;
  private readonly current: Readonly<Record<GearSlot, Phaser.GameObjects.Text>>;
  private readonly cells: readonly Cell[];

  constructor(scene: Phaser.Scene, onCraft: (slot: GearSlot, tier: Material) => void) {
    const { top, width, height, firstRowY, rowGap, cell, close } = CRAFT_WINDOW;
    const dim = scene.add
      .rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.dim, CRAFT_WINDOW.dimAlpha)
      .setOrigin(0)
      .setInteractive();
    const panel = scene.add
      .rectangle(CENTER_X, top + height / 2, width, height, COLORS.panel)
      .setStrokeStyle(2, COLORS.panelEdge);
    const title = addText(scene, CENTER_X, CRAFT_WINDOW.titleY, '제작', 24);
    this.owned = addText(scene, CENTER_X, CRAFT_WINDOW.materialsY, '', 16, COLORS.warnText);

    const addHeader = (slot: GearSlot) =>
      addText(scene, CENTER_X, firstRowY + GEAR_SLOTS.indexOf(slot) * rowGap, '', 14, COLORS.subText);
    this.current = {
      pickaxe: addHeader('pickaxe'),
      sword: addHeader('sword'),
      armor: addHeader('armor'),
    };

    this.cells = GEAR_SLOTS.flatMap((slot, row) =>
      MATERIALS.map((tier, column) => ({
        slot,
        tier,
        button: new Button(scene, {
          x: CENTER_X + (column - 1) * cell.gap,
          y: firstRowY + row * rowGap + cell.offsetY,
          width: cell.width,
          height: cell.height,
          label: '',
          fontSize: cell.fontSize,
          onClick: () => onCraft(slot, tier),
        }),
      })),
    );
    const closeButton = new Button(scene, {
      ...close,
      label: '닫기',
      onClick: () => this.close(),
    });
    // 제작 창이 게임을 멈춰 주므로 판 중간에도 여기서 설정을 바꿀 수 있다
    const settingsButton = new Button(scene, {
      ...CRAFT_WINDOW.settings,
      label: '설정',
      onClick: () => settingsWindow.open(),
    });

    this.root = scene.add
      .container(0, 0, [
        dim,
        panel,
        title,
        this.owned,
        ...Object.values(this.current),
        ...this.cells.flatMap(({ button }) => button.parts),
        ...settingsButton.parts,
        ...closeButton.parts,
      ])
      .setVisible(false);
    const settingsWindow = new SettingsWindow(scene);
  }

  get isOpen(): boolean {
    return this.root.visible;
  }

  open(state: MiningState): void {
    this.update(state);
    this.root.setVisible(true);
  }

  close(): void {
    this.root.setVisible(false);
  }

  update({ gear, materials }: MiningState): void {
    this.owned.setText(
      MATERIALS.map((material) => `${MATERIAL_NAMES[material]} ${materials[material]}`).join('   '),
    );
    for (const slot of GEAR_SLOTS) {
      const { tier, durability } = gear[slot];
      const amount =
        tier === 'basic' ? '' : ` (${durability}/${getMaxDurability(slot, tier)})`;
      this.current[slot].setText(`${SLOT_NAMES[slot]} · 지금: ${getGearName(slot, tier)}${amount}`);
    }
    for (const { slot, tier, button } of this.cells) {
      const status = getCraftStatus(gear, materials, slot, tier);
      const bottomLine = {
        ok: `${MATERIAL_NAMES[tier]} ${CRAFT_COST[slot]}개로 제작`,
        notEnoughMaterials: `${MATERIAL_NAMES[tier]} ${materials[tier]}/${CRAFT_COST[slot]}`,
        lowerTier: '낮은 등급',
        fullDurability: '내구도 가득',
      }[status];
      button.setLabel(
        [
          getGearName(slot, tier),
          getGearEffect(slot, tier),
          `내구도 ${getMaxDurability(slot, tier)}`,
          bottomLine,
        ].join('\n'),
      );
      button.setEnabled(status === 'ok');
    }
  }
}
