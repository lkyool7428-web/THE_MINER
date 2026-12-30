import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, CRAFT_WINDOW, SETTINGS_WINDOW } from '../config/theme';
import { getSettings, toggleSetting } from '../services/settings';
import type { Settings } from '../services/storage';
import { Button } from './Button';
import { addText } from './view';

const CENTER_X = SCREEN.width / 2;
const ROWS: readonly (readonly [key: keyof Settings, label: string])[] = [
  ['reduceShake', '화면 흔들림 줄이기'],
  ['reduceFlash', '번쩍임 줄이기'],
];

/** 설정 창. 열려 있는 동안 뒤쪽의 입력을 막는다 */
export class SettingsWindow {
  private readonly root: Phaser.GameObjects.Container;
  private readonly toggles: readonly (readonly [key: keyof Settings, button: Button])[];

  constructor(scene: Phaser.Scene) {
    const { top, width, height, titleY, firstRowY, rowGap, labelX, toggle, close } = SETTINGS_WINDOW;
    const dim = scene.add
      .rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.dim, CRAFT_WINDOW.dimAlpha)
      .setOrigin(0)
      .setInteractive();
    const panel = scene.add
      .rectangle(CENTER_X, top + height / 2, width, height, COLORS.panel)
      .setStrokeStyle(2, COLORS.panelEdge);
    const title = addText(scene, CENTER_X, titleY, '설정', 24);
    const labels = ROWS.map(([, label], i) =>
      addText(scene, labelX, firstRowY + i * rowGap, label, 17).setOrigin(0, 0.5),
    );
    this.toggles = ROWS.map(([key], i) => {
      const button = new Button(scene, {
        ...toggle,
        y: firstRowY + i * rowGap,
        label: '',
        fontSize: 16,
        onClick: () => {
          toggleSetting(key);
          this.refresh();
        },
      });
      return [key, button];
    });
    const closeButton = new Button(scene, {
      x: CENTER_X,
      ...close,
      label: '닫기',
      fontSize: 18,
      onClick: () => this.root.setVisible(false),
    });
    this.root = scene.add
      .container(0, 0, [
        dim,
        panel,
        title,
        ...labels,
        ...this.toggles.flatMap(([, button]) => button.parts),
        ...closeButton.parts,
      ])
      .setVisible(false);
  }

  open(): void {
    this.refresh();
    this.root.setVisible(true);
  }

  private refresh(): void {
    for (const [key, button] of this.toggles) button.setLabel(getSettings()[key] ? '켜짐' : '꺼짐');
  }
}
