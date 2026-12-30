import * as Phaser from 'phaser';
import { MAX_FRAME_MS, REQUIRED_PICKAXE, type Material } from '../config/balance';
import { COLORS, NOTICE, RESULT, SHAKE } from '../config/theme';
import { craft, type GearSlot, type WearResult } from '../core/gear';
import type { BrokenBlock, HitResult } from '../core/mining';
import { createRng, type Rng } from '../core/rng';
import {
  createRun,
  isOver,
  tap,
  tick,
  type EnemyAttack,
  type RunSetup,
  type RunState,
  type TapResult,
} from '../core/run';
import { isNewSpacePress, isSpaceKey } from '../core/spaceKey';
import { TapLimiter } from '../core/tapLimiter';
import { CraftWindow } from '../ui/CraftWindow';
import { EnemyView } from '../ui/EnemyView';
import { FloatingText } from '../ui/FloatingText';
import { GearBar } from '../ui/GearBar';
import { Hud } from '../ui/Hud';
import { ENEMY_NAMES, getGearName, MATERIAL_NAMES, SLOT_NAMES } from '../ui/labels';
import { MineView } from '../ui/MineView';
import { setupCamera } from '../ui/view';
import { createRunId } from '../services/ranking';
import type { ResultData } from './ResultScene';

export class GameScene extends Phaser.Scene {
  private rng!: Rng;
  private run!: RunState;
  private setup: RunSetup | undefined;
  private limiter!: TapLimiter;
  private lastFrameAt = 0;
  private mine!: MineView;
  private enemyView!: EnemyView;
  private hud!: Hud;
  private gearBar!: GearBar;
  private craftWindow!: CraftWindow;
  private notice!: FloatingText;

  constructor() {
    super('Game');
  }

  create(data: { setup?: RunSetup }): void {
    // 시작 상태 지정은 개발 모드에서만 받아들인다
    this.setup = import.meta.env.DEV ? data.setup : undefined;
    this.rng = createRng(Date.now());
    this.run = createRun(this.rng, this.setup);
    this.limiter = new TapLimiter();
    this.lastFrameAt = performance.now();

    setupCamera(this);
    this.mine = new MineView(this);
    this.enemyView = new EnemyView(this);
    this.hud = new Hud(this);
    this.gearBar = new GearBar(this, () => {
      if (!isOver(this.run)) this.craftWindow.open(this.run);
    });
    this.notice = new FloatingText(this, NOTICE.y, NOTICE.rise, NOTICE.ms);
    this.craftWindow = new CraftWindow(this, (slot, tier) => this.craftGear(slot, tier));
    this.refresh();

    // 누르는 순간에만 한 번 발생하므로 누르고 있어도 연타가 되지 않는다
    this.input.on(
      'pointerdown',
      (pointer: Phaser.Input.Pointer, targets: Phaser.GameObjects.GameObject[]) => {
        // 버튼을 누른 입력과 마우스 오른쪽·가운데 버튼은 채굴이나 공격이 아니다
        if (targets.length > 0 || pointer.button !== 0) return;
        this.handleTap();
      },
    );

    // 이 화면을 떠나면 함께 없애서 닉네임 입력 같은 다른 화면의 스페이스바를 건드리지 않는다
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSpaceKey(event)) return;
      event.preventDefault();
      if (isNewSpacePress(event)) this.handleTap();
    };
    window.addEventListener('keydown', onKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onKeyDown);
    });
  }

  override update(): void {
    // Phaser의 delta는 느린 기기에서 실제보다 짧게 잘려 적이 느려지므로 직접 잰다
    const now = performance.now();
    const elapsedMs = Math.min(now - this.lastFrameAt, MAX_FRAME_MS);
    this.lastFrameAt = now;

    if (this.craftWindow.isOpen || isOver(this.run)) return;
    const attacks = tick(this.run, elapsedMs);
    if (attacks.length > 0) {
      for (const attack of attacks) this.showEnemyAttack(attack);
      this.refresh();
      if (isOver(this.run)) this.finish();
    } else {
      this.enemyView.update(this.run.enemy);
    }
  }

  /** 클릭, 터치, 스페이스바가 모두 이곳을 거쳐 같은 횟수 제한을 받는다 */
  private handleTap(): void {
    // 제작 창이 열려 있는 동안 게임은 일시정지된다
    if (this.craftWindow.isOpen) return;
    if (!this.limiter.tryAccept(performance.now())) return;
    const result = tap(this.run, this.rng);
    if (!result) return;
    if (result.type === 'mine') this.showMining(result.hit);
    else this.showPlayerAttack(result);
    this.refresh();
  }

  private showMining({ broken, pickaxeWear }: HitResult): void {
    this.mine.playHit();
    if (broken) {
      this.mine.playDescend();
      this.showGain(broken);
    }
    this.showWear('pickaxe', pickaxeWear);
    if (this.run.enemy) {
      this.notice.show(`${ENEMY_NAMES[this.run.enemy.kind]} 등장!`, COLORS.dangerText);
    }
  }

  private showPlayerAttack(result: Extract<TapResult, { type: 'attack' }>): void {
    this.mine.playSwing();
    this.enemyView.playHurt(result.damage);
    this.showWear('sword', result.swordWear);
    if (result.defeated) {
      const { kind, healed } = result.defeated;
      this.notice.show(`${ENEMY_NAMES[kind]} 처치!`, COLORS.warnText);
      if (healed > 0) this.mine.showPopup(`체력 +${healed}`, COLORS.healText);
    }
  }

  private showEnemyAttack({ damage, armorWear }: EnemyAttack): void {
    this.enemyView.playAttack();
    this.mine.showPopup(`-${damage}`, COLORS.dangerText);
    this.cameras.main.shake(SHAKE.ms, SHAKE.intensity);
    this.showWear('armor', armorWear);
  }

  private finish(): void {
    const { depth, hasDiamond, playMs } = this.run;
    const data: ResultData = {
      runId: createRunId(),
      depth,
      hasDiamond,
      playMs: Math.max(1, Math.round(playMs)),
      setup: this.setup,
    };
    this.time.delayedCall(RESULT.openDelayMs, () => this.scene.start('Result', data));
  }

  private craftGear(slot: GearSlot, tier: Material): void {
    craft(this.run.gear, this.run.materials, slot, tier);
    this.refresh();
    this.craftWindow.update(this.run);
  }

  private showWear(slot: GearSlot, wear: WearResult): void {
    if (wear.brokeTo) {
      this.notice.show(
        `${SLOT_NAMES[slot]} 파손! → ${getGearName(slot, wear.brokeTo)}`,
        COLORS.dangerText,
      );
    } else if (wear.becameLow) {
      this.notice.show(`${SLOT_NAMES[slot]} 내구도 부족!`, COLORS.dangerText);
    }
  }

  private showGain({ kind, gained }: BrokenBlock): void {
    if (kind === 'soil') return;
    if (kind === 'diamond') {
      this.notice.show('파란 다이아몬드 획득! 이제 무한 모드예요', COLORS.diamondText);
    } else if (gained > 0) {
      this.mine.showPopup(`${MATERIAL_NAMES[kind]} +${gained}`, COLORS.text);
    } else {
      const needed = getGearName('pickaxe', REQUIRED_PICKAXE[kind]);
      this.mine.showPopup(`${needed}가 필요해요`, COLORS.warnText);
    }
  }

  private refresh(): void {
    this.mine.update(this.run);
    this.enemyView.update(this.run.enemy);
    this.hud.update(this.run);
    this.gearBar.update(this.run.gear);
  }
}
