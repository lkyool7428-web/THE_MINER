import * as Phaser from 'phaser';
import { GEAR_TIERS, SCREEN, type GearTier } from '../config/balance';
import { COLORS } from '../config/theme';
import type { GearSlot } from '../core/gear';
import { Button } from '../ui/Button';
import { formatDepth, GEAR_SLOTS, getGearName } from '../ui/labels';
import { addText, setupCamera } from '../ui/view';

const CENTER_X = SCREEN.width / 2;
const DEPTH_STEPS = [-100, -10, 10, 100];
/** 적이나 다이아몬드를 바로 확인하기 좋은 깊이 */
const DEPTH_PRESETS = [0, 98, 498, 748, 998, 1100];

/** 시작 깊이와 장비를 정하는 테스트 화면. 개발 모드에서만 등록되고 배포 빌드에는 없다 */
export class DevScene extends Phaser.Scene {
  private depth = 0;
  private readonly gear: Record<GearSlot, GearTier> = {
    pickaxe: 'basic',
    sword: 'basic',
    armor: 'basic',
  };

  constructor() {
    super('Dev');
  }

  create(): void {
    setupCamera(this);
    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.hud).setOrigin(0);
    addText(this, CENTER_X, 50, '테스트 시작 설정', 26);
    addText(this, CENTER_X, 84, '개발 중에만 보이는 화면이에요', 14, COLORS.subText);

    const depthText = addText(this, CENTER_X, 135, formatDepth(this.depth), 36);
    const setDepth = (depth: number) => {
      this.depth = Math.max(0, depth);
      depthText.setText(formatDepth(this.depth));
    };
    const addRow = (y: number, labels: readonly string[], onClick: (index: number) => void) => {
      const gap = 340 / labels.length;
      labels.forEach((label, index) => {
        new Button(this, {
          x: CENTER_X + (index - (labels.length - 1) / 2) * gap,
          y,
          width: gap - 8,
          height: 44,
          label,
          fontSize: 16,
          onClick: () => onClick(index),
        });
      });
    };
    addRow(190, DEPTH_STEPS.map((step) => (step > 0 ? `+${step}` : `${step}`)), (index) =>
      setDepth(this.depth + (DEPTH_STEPS[index] ?? 0)),
    );
    addRow(245, DEPTH_PRESETS.map((depth) => `${depth}m`), (index) =>
      setDepth(DEPTH_PRESETS[index] ?? 0),
    );

    addText(this, CENTER_X, 295, '누를 때마다 등급이 바뀌어요', 14, COLORS.subText);
    GEAR_SLOTS.forEach((slot, row) => {
      const button = new Button(this, {
        x: CENTER_X,
        y: 335 + row * 54,
        width: 200,
        height: 46,
        label: getGearName(slot, this.gear[slot]),
        fontSize: 18,
        onClick: () => {
          const next = (GEAR_TIERS.indexOf(this.gear[slot]) + 1) % GEAR_TIERS.length;
          this.gear[slot] = GEAR_TIERS[next] ?? 'basic';
          button.setLabel(getGearName(slot, this.gear[slot]));
        },
      });
    });

    new Button(this, {
      x: CENTER_X,
      y: 520,
      width: 200,
      height: 56,
      label: '이 설정으로 시작',
      onClick: () =>
        this.scene.start('Game', { setup: { depth: this.depth, gear: { ...this.gear } } }),
    });
    new Button(this, {
      x: CENTER_X,
      y: 588,
      width: 200,
      height: 46,
      label: '처음 화면',
      fontSize: 18,
      onClick: () => this.scene.start('Title'),
    });
  }
}
