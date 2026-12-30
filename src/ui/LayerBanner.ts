import * as Phaser from 'phaser';
import { SCREEN, type LayerId } from '../config/balance';
import { LAYER_BANNER, LAYER_LOOKS } from '../config/theme';
import { getLayerPosition } from '../core/layers';
import { formatDepth } from './labels';
import { addText } from './view';

const STROKE = '#1b1410';

/** 층이 바뀔 때 화면에 크게 나왔다 사라지는 층 이름. 게임은 멈추지 않는다 */
export class LayerBanner {
  private readonly root: Phaser.GameObjects.Container;
  private readonly name: Phaser.GameObjects.Text;
  private readonly depth: Phaser.GameObjects.Text;
  private shown: LayerId | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    const { y, size, depthY, depthSize } = LAYER_BANNER;
    this.name = addText(scene, 0, 0, '', size).setStroke(STROKE, 10);
    this.depth = addText(scene, 0, depthY - y, '', depthSize).setStroke(STROKE, 6);
    this.root = scene.add.container(SCREEN.width / 2, y, [this.name, this.depth]).setAlpha(0);
  }

  update(depth: number): void {
    const { id, name, fromDepth } = getLayerPosition(depth).layer;
    if (id === this.shown) return;
    this.shown = id;
    this.name.setText(name).setColor(LAYER_LOOKS[id].nameColor);
    this.depth.setText(formatDepth(fromDepth));

    const { startScale, inMs, holdMs, outMs } = LAYER_BANNER;
    const { tweens } = this.scene;
    tweens.killTweensOf(this.root);
    this.root.setAlpha(0).setScale(startScale);
    tweens.add({ targets: this.root, alpha: 1, scale: 1, ease: 'Back.easeOut', duration: inMs });
    tweens.add({ targets: this.root, alpha: 0, delay: inMs + holdMs, duration: outMs });
  }
}
