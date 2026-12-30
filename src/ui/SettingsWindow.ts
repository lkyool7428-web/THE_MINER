import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, CRAFT_WINDOW, SETTINGS_WINDOW } from '../config/theme';
import { VOLUME } from '../config/sound';
import {
  changeVolume,
  getSettings,
  toggleMute,
  toggleSetting,
  type SoundChannel,
  type ToggleKey,
} from '../services/settings';
import { playHitSound } from '../services/sound';
import { Button } from './Button';
import { addText } from './view';

const CENTER_X = SCREEN.width / 2;
const SOUND_ROWS: readonly (readonly [channel: SoundChannel, label: string])[] = [
  ['bgm', 'BGM'],
  ['sfx', '효과음'],
];
const ROWS: readonly (readonly [key: ToggleKey, label: string])[] = [
  ['reduceShake', '화면 흔들림 줄이기'],
  ['reduceFlash', '번쩍임 줄이기'],
];

/** 설정 창. 열려 있는 동안 뒤쪽의 입력을 막는다 */
export class SettingsWindow {
  private readonly root: Phaser.GameObjects.Container;
  private readonly toggles: readonly (readonly [key: ToggleKey, button: Button])[];
  private readonly volumes: readonly {
    readonly channel: SoundChannel;
    readonly value: Phaser.GameObjects.Text;
    readonly down: Button;
    readonly up: Button;
    readonly mute: Button;
  }[];

  constructor(scene: Phaser.Scene) {
    const { top, width, height, titleY, firstRowY, rowGap, labelX, toggle, volume, close } = SETTINGS_WINDOW;
    const dim = scene.add
      .rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.dim, CRAFT_WINDOW.dimAlpha)
      .setOrigin(0)
      .setInteractive();
    const panel = scene.add
      .rectangle(CENTER_X, top + height / 2, width, height, COLORS.panel)
      .setStrokeStyle(2, COLORS.panelEdge);
    const title = addText(scene, CENTER_X, titleY, '설정', 24);
    const labels = [...SOUND_ROWS, ...ROWS].map(([, label], i) =>
      addText(scene, labelX, firstRowY + i * rowGap, label, 17).setOrigin(0, 0.5),
    );
    this.volumes = SOUND_ROWS.map(([channel], i) => {
      const y = firstRowY + i * rowGap;
      const addStep = (x: number, label: string, amount: number) =>
        new Button(scene, {
          x,
          y,
          width: volume.size,
          height: volume.size,
          label,
          onClick: () => {
            changeVolume(channel, amount);
            this.afterSoundChange(channel);
          },
        });
      return {
        channel,
        value: addText(scene, volume.valueX, y, '', 16),
        down: addStep(volume.downX, '−', -VOLUME.step),
        up: addStep(volume.upX, '+', VOLUME.step),
        mute: new Button(scene, {
          ...toggle,
          y,
          label: '',
          fontSize: 16,
          onClick: () => {
            toggleMute(channel);
            this.afterSoundChange(channel);
          },
        }),
      };
    });
    this.toggles = ROWS.map(([key], i) => {
      const button = new Button(scene, {
        ...toggle,
        y: firstRowY + (SOUND_ROWS.length + i) * rowGap,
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
        ...this.volumes.flatMap(({ value, down, up, mute }) => [
          value,
          ...down.parts,
          ...up.parts,
          ...mute.parts,
        ]),
        ...this.toggles.flatMap(([, button]) => button.parts),
        ...closeButton.parts,
      ])
      .setVisible(false);
  }

  open(): void {
    this.refresh();
    this.root.setVisible(true);
  }

  /** 효과음은 바뀐 크기를 바로 들려준다. BGM은 이미 나오고 있다 */
  private afterSoundChange(channel: SoundChannel): void {
    this.refresh();
    if (channel === 'sfx') playHitSound('crust', false);
  }

  private refresh(): void {
    const { bgmVolume, bgmMuted, sfxVolume, sfxMuted } = getSettings();
    for (const { channel, value, down, up, mute } of this.volumes) {
      const [volume, muted] = channel === 'bgm' ? [bgmVolume, bgmMuted] : [sfxVolume, sfxMuted];
      value.setText(`${volume}`).setColor(muted ? COLORS.disabledText : COLORS.text);
      down.setEnabled(volume > 0);
      up.setEnabled(volume < VOLUME.max);
      mute.setLabel(muted ? '음소거' : '켜짐');
    }
    for (const [key, button] of this.toggles) button.setLabel(getSettings()[key] ? '켜짐' : '꺼짐');
  }
}
