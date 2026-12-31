import * as Phaser from 'phaser';
import { REQUIRED_PICKAXE, RULES_V2, type Material, type SkillKind } from '../config/balance';
import { COLORS, NOTICE, REDUCED, RESULT, RENDER_SCALE, SHAKE } from '../config/theme';
import type { SoundName } from '../config/sound';
import { isFever } from '../core/burst';
import type { EnemyKind } from '../core/combat';
import { craft, isOverdrive, repair, type GearSlot, type WearResult } from '../core/gear';
import { GameClock } from '../core/gameClock';
import { createGoals, GoalTracker } from '../core/goals';
import { getLayerPosition } from '../core/layers';
import { isOre } from '../core/mining';
import { createRng, type Rng } from '../core/rng';
import {
  claimEnd,
  createRun,
  isOver,
  tap,
  tick,
  useSkill,
  type Defeated,
  type EnemyAttack,
  type MineResult,
  type RunSetup,
  type RunState,
  type SkillResult,
  type TapResult,
} from '../core/run';
import { getSkillKey } from '../core/skillKey';
import { isNewSpacePress, isSpaceKey } from '../core/spaceKey';
import { TapLimiter } from '../core/tapLimiter';
import { getSecondsLeft } from '../core/timeLimit';
import { BurstBar } from '../ui/BurstBar';
import { CraftWindow } from '../ui/CraftWindow';
import { addDevPanel } from '../ui/DevPanel';
import { EnemyView } from '../ui/EnemyView';
import { FloatingText } from '../ui/FloatingText';
import { FrameBudget } from '../ui/frameBudget';
import { GearBar } from '../ui/GearBar';
import { GoalView } from '../ui/GoalView';
import { GuideWindow } from '../ui/GuideWindow';
import { Hud } from '../ui/Hud';
import { ENEMY_NAMES, formatGained, getGearName, SKILL_LABELS, SLOT_NAMES } from '../ui/labels';
import { LayerBanner } from '../ui/LayerBanner';
import { MineView } from '../ui/MineView';
import { SkillBar } from '../ui/SkillBar';
import { TimerView } from '../ui/TimerView';
import { setupCamera } from '../ui/view';
import { createRunId, fetchRanking, type RankingEntry } from '../services/ranking';
import { getSettings } from '../services/settings';
import { playCriticalSound, playHitSound, playSound, setMusic } from '../services/sound';
import { hasSeenGuide, loadBest, markGuideSeen } from '../services/storage';
import type { ResultData } from './ResultScene';

const ENEMY_SOUNDS: Readonly<Record<EnemyKind, { attack: SoundName; flame: SoundName }>> = {
  centipede: { attack: 'centipedeAttack', flame: 'centipedeAttack' },
  dragon: { attack: 'dragonAttack', flame: 'dragonFlame' },
  dino: { attack: 'dinoAttack', flame: 'dinoFlame' },
};

export class GameScene extends Phaser.Scene {
  private rng!: Rng;
  private run!: RunState;
  private setup: RunSetup | undefined;
  private limiter!: TapLimiter;
  private clock!: GameClock;
  private mine!: MineView;
  private enemyView!: EnemyView;
  private hud!: Hud;
  private timer!: TimerView;
  private burstBar!: BurstBar;
  private gearBar!: GearBar;
  private skillBar!: SkillBar;
  private craftWindow!: CraftWindow;
  private notice!: FloatingText;
  private goals!: GoalTracker;
  private goalView!: GoalView;
  /** 첫 판의 안내. 이미 본 적이 있으면 null */
  private guide: GuideWindow | null = null;
  private layerBanner!: LayerBanner;
  private budget!: FrameBudget;
  /** 진행 중인 흔들림. 약한 흔들림이 강한 흔들림을 끊지 않게 한다 */
  private shaking = { until: 0, intensity: 0 };

  constructor() {
    super('Game');
  }

  create(data: { setup?: RunSetup }): void {
    // 시작 상태 지정은 개발 모드에서만 받아들인다
    this.setup = import.meta.env.DEV ? data.setup : undefined;
    this.rng = createRng(Date.now());
    this.run = createRun(this.rng, this.setup);
    this.limiter = new TapLimiter();
    this.clock = new GameClock(performance.now());

    setupCamera(this);
    this.budget = new FrameBudget();
    this.shaking = { until: 0, intensity: 0 };
    this.mine = new MineView(this, this.budget);
    this.enemyView = new EnemyView(this);
    this.hud = new Hud(this);
    this.timer = new TimerView(this);
    this.burstBar = new BurstBar(this);
    this.gearBar = new GearBar(
      this,
      () => {
        if (!isOver(this.run)) this.craftWindow.open(this.run);
      },
      (slot) => this.repairGear(slot),
    );
    this.skillBar = new SkillBar(this, (kind) => this.castSkill(kind));
    // 테스트 설정으로 시작한 판은 랭킹과 최고 기록에 남지 않는다
    if (import.meta.env.DEV && this.setup) addDevPanel(this, this.run, () => this.hit());
    this.goals = new GoalTracker(this.run.depth);
    this.goalView = new GoalView(this);
    this.notice = new FloatingText(this, NOTICE.y, NOTICE.rise, NOTICE.ms);
    this.layerBanner = new LayerBanner(this);
    this.craftWindow = new CraftWindow(this, (slot, tier) => this.craftGear(slot, tier));
    this.guide = this.setup || hasSeenGuide() ? null : new GuideWindow(this, () => markGuideSeen());
    this.setGoals([]);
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
      const skill = getSkillKey(event);
      if (skill) this.castSkill(skill);
      if (!isSpaceKey(event)) return;
      event.preventDefault();
      if (isNewSpacePress(event)) this.handleTap();
    };
    window.addEventListener('keydown', onKeyDown);
    // 다른 탭에 다녀온 동안에는 시간이 흐르지 않는다
    const onVisibilityChange = () => this.clock.skipTo(performance.now());
    document.addEventListener('visibilitychange', onVisibilityChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    });
    void this.loadLeaders();
  }

  /** 랭킹을 한 번 불러와 깃발을 꽂는다. 실패하면 내 기록선만 남는다 */
  private async loadLeaders(): Promise<void> {
    const { run } = this;
    try {
      const leaders = await fetchRanking(RULES_V2.ranking.flagCount);
      // 기다리는 동안 화면을 떠났거나 새 판을 시작했으면 버린다
      if (run === this.run && this.scene.isActive()) this.setGoals(leaders);
    } catch {
      // 연결이 끊겨도 게임은 그대로 진행한다
    }
  }

  private setGoals(leaders: readonly RankingEntry[]): void {
    const goals = createGoals(leaders, loadBest()?.depth ?? null);
    this.goals.setGoals(goals);
    this.mine.setGoals(goals, this.run.depth);
    this.goalView.update(this.goals, this.run.depth);
  }

  /** 제작 창이나 첫 안내가 열려 있으면 게임이 멈춘다 */
  private get isWindowOpen(): boolean {
    return this.craftWindow.isOpen || this.guide?.isOpen === true;
  }

  override update(_time: number, deltaMs: number): void {
    const paused = document.hidden || this.isWindowOpen;
    const elapsedMs = this.clock.step(performance.now(), paused);
    this.budget.addFrame(deltaMs);
    this.updateMusic(this.isWindowOpen);
    if (paused) {
      this.limiter.clear();
      return;
    }
    this.mine.animate(deltaMs);
    this.enemyView.animate(deltaMs);
    if (isOver(this.run)) return;
    this.hitTimes(this.limiter.release(performance.now()));
    const attacks = tick(this.run, elapsedMs);
    if (attacks.length > 0) {
      for (const attack of attacks) this.showEnemyAttack(attack);
      this.refresh();
    } else {
      this.enemyView.update(this.run.enemy);
      this.mine.updateFever(this.run);
      this.burstBar.update(this.run);
      this.timer.update(this.run);
      this.skillBar.update(this.run);
    }
    this.finishIfOver();
  }

  /** 전투, 피버, 임계 돌파가 BGM에서도 구별되게 한다 */
  private updateMusic(paused: boolean): void {
    const { depth, enemy, gear } = this.run;
    const battle = enemy !== null;
    setMusic(
      {
        depth,
        calm: isOver(this.run),
        battle,
        fever: isFever(this.run) && !battle,
        overdrive: isOverdrive(gear, battle ? 'sword' : 'pickaxe'),
      },
      paused,
    );
  }

  /** 클릭, 터치, 스페이스바가 모두 이곳을 거쳐 같은 횟수 제한을 받는다 */
  private handleTap(): void {
    if (this.isWindowOpen) return;
    this.hitTimes(this.limiter.press(performance.now()));
  }

  private hitTimes(count: number): void {
    for (let i = 0; i < count; i += 1) this.hit();
  }

  private hit(): void {
    const { depth } = this.run;
    const secondsBefore = getSecondsLeft(this.run);
    // 피버를 켠 타격은 아직 피버가 아니다
    const fever = isFever(this.run);
    const result = tap(this.run, this.rng);
    if (!result) return;
    if (result.type === 'mine') this.showMining(result.hit, depth, fever);
    else this.showPlayerAttack(result);
    const bonusMs =
      result.type === 'mine' ? result.hit.timeBonusMs : (result.defeated?.timeBonusMs ?? 0);
    this.finishAction(bonusMs, secondsBefore);
  }

  /** 버튼이나 숫자 키로 스킬을 쓴다. 쓸 수 없으면 아무 일도 없다 */
  private castSkill(kind: SkillKind): void {
    if (this.isWindowOpen) return;
    const { depth, enemy } = this.run;
    const secondsBefore = getSecondsLeft(this.run);
    const result = useSkill(this.run, kind, this.rng);
    if (!result) return;
    this.showSkill(kind, result, depth, enemy?.kind ?? null);
    const bonusMs = result.type === 'slash' ? (result.defeated?.timeBonusMs ?? 0) : 0;
    this.finishAction(bonusMs, secondsBefore);
  }

  /** 때리거나 스킬을 쓴 뒤에 함께 처리할 일 */
  private finishAction(bonusMs: number, secondsBefore: number): void {
    if (bonusMs > 0) this.timer.playBonus(getSecondsLeft(this.run) - secondsBefore);
    const passed = this.goals.advance(this.run.depth);
    if (passed) {
      this.goalView.playPassed(passed);
      this.mine.playCheer();
      playSound('enemyDefeated');
    }
    this.refresh();
    // 용암에 쓰러질 수 있다
    this.finishIfOver();
  }

  private showMining(hit: MineResult, depth: number, fever: boolean): void {
    this.playMiningSound(hit, depth, fever);
    this.mine.playHit(hit, depth);
    this.shake(hit.critical > 1 ? 'critical' : 'hit');
    this.showWear('pickaxe', hit.pickaxeWear);
    this.showPenalty(hit);
    this.showGain(hit);
    this.showBurst(hit);
    // 함께 일어난 일 가운데 가장 급한 소식이 남게 마지막에 알린다
    this.showArrival();
  }

  private showArrival(): void {
    if (!this.run.enemy) return;
    this.notice.show(`${ENEMY_NAMES[this.run.enemy.kind]} 등장!`, COLORS.dangerText);
  }

  /** depth와 enemy는 쓰기 전의 깊이와 싸우던 적 */
  private showSkill(
    kind: SkillKind,
    result: SkillResult,
    depth: number,
    enemy: EnemyKind | null,
  ): void {
    const { name } = SKILL_LABELS[kind];
    switch (result.type) {
      case 'drill': {
        playSound('skillDrill');
        this.mine.playDrill(result.fallen, depth);
        this.shake('drill');
        this.notice.show(`${name}! ${result.fallen}칸`, COLORS.warnText);
        const message = formatGained(result.gained);
        if (message) this.mine.showPopup(message, COLORS.text);
        this.showArrival();
        return;
      }
      case 'heal':
        playSound('skillHeal');
        this.mine.playHeal();
        this.notice.show(`${name}! 체력 +${result.healed}`, COLORS.healText);
        return;
      case 'slash':
        if (!enemy) return;
        playSound('skillSlash');
        this.mine.playSwing();
        this.enemyView.playSlash(result.damage);
        this.mine.playEnemyShards(enemy, true);
        this.shake('slash');
        this.notice.show(`${name}!`, COLORS.warnText);
        this.showEnemyChange(result.enraged, result.defeated);
    }
  }

  private playMiningSound(hit: MineResult, depth: number, fever: boolean): void {
    const { critical, broken, gained, feverStarted, chainBlocks, special } = hit;
    playHitSound(getLayerPosition(depth).layer.id, fever);
    if (critical > 1) playCriticalSound(critical);
    if (feverStarted) playSound('feverStart');
    if (broken && gained.stone + gained.silver + gained.gold > 0) playSound('oreGained');
    // 여러 가지가 함께 터지면 가장 큰 폭발음만 낸다
    if (special?.kind === 'tnt') playSound('tnt');
    else if (special?.kind === 'lava') playSound('lava');
    else if (chainBlocks > 0) playSound('chainBreak');
    else if (broken) playSound('blockBroken');
  }

  private showBurst({ feverStarted, chainBlocks, special, fallen }: MineResult): void {
    if (feverStarted) {
      const { damageMultiplier } = RULES_V2.fever;
      this.notice.show(`피버 타임! 채굴 피해 ${damageMultiplier}배`, COLORS.feverText);
    }
    if (chainBlocks > 0) {
      this.notice.show(`연쇄 파쇄! ${fallen}칸`, COLORS.warnText);
      this.shake('chain');
    }
    if (special?.kind === 'tnt') {
      this.notice.show(`TNT 폭발! ${fallen}m 낙하`, COLORS.warnText);
      this.shake('tnt');
    } else if (special?.kind === 'water') {
      const effect = special.healed > 0 ? `체력 +${special.healed}` : '체력이 이미 가득해요';
      this.notice.show(`수맥 발견! ${effect}`, COLORS.healText);
    } else if (special?.kind === 'lava') {
      this.showWear('armor', special.armorWear);
      this.notice.show(`용암! 체력 -${special.damage}, ${fallen}m 낙하`, COLORS.dangerText);
      this.shake('lava');
    }
  }

  private shake(kind: keyof typeof SHAKE): void {
    const { ms, intensity } = SHAKE[kind];
    const now = performance.now();
    if (now < this.shaking.until && intensity < this.shaking.intensity) return;
    this.shaking = { until: now + ms, intensity };
    const reduced = getSettings().reduceShake ? REDUCED.shake : 1;
    // Phaser는 흔들림에 카메라 확대 배율을 두 번 곱하므로 미리 나눠 둔다
    this.cameras.main.shake(ms, (intensity * reduced) / RENDER_SCALE ** 2, true);
  }

  private showPlayerAttack(result: Extract<TapResult, { type: 'attack' }>): void {
    this.mine.playSwing();
    this.enemyView.playHurt(result.damage, result.critical);
    const enemyKind = result.defeated?.kind ?? this.run.enemy?.kind;
    if (enemyKind) this.mine.playEnemyShards(enemyKind, result.defeated !== null);
    this.shake(result.critical > 1 ? 'critical' : 'hit');
    playSound('enemyHurt');
    if (result.critical > 1) playCriticalSound(result.critical);
    this.showWear('sword', result.swordWear);
    this.showEnemyChange(result.enraged, result.defeated);
  }

  /** 적이 분노하거나 쓰러진 것을 알린다 */
  private showEnemyChange(enraged: boolean, defeated: Defeated | null): void {
    if (enraged && this.run.enemy) {
      this.notice.show(`${ENEMY_NAMES[this.run.enemy.kind]} 분노! 공격이 빨라져요`, COLORS.dangerText);
    }
    if (defeated) {
      playSound('enemyDefeated');
      this.enemyView.playDeath();
      const { kind, healed } = defeated;
      this.notice.show(`${ENEMY_NAMES[kind]} 처치!`, COLORS.warnText);
      if (healed > 0) this.mine.showPopup(`체력 +${healed}`, COLORS.healText);
    }
  }

  private showEnemyAttack({ damage, flame, armorWear }: EnemyAttack): void {
    this.enemyView.playAttack(flame);
    const sounds = ENEMY_SOUNDS[this.run.enemy?.kind ?? 'centipede'];
    playSound(flame ? sounds.flame : sounds.attack);
    this.mine.showPopup(
      flame ? `화염 -${damage}` : `-${damage}`,
      flame ? COLORS.flameText : COLORS.dangerText,
    );
    this.shake(flame ? 'flame' : 'enemy');
    this.showWear('armor', armorWear);
  }

  private finishIfOver(): void {
    const reason = claimEnd(this.run);
    if (!reason) return;
    if (reason === 'time') this.notice.show('시간 초과!', COLORS.dangerText);
    const { depth, hasDiamond, playMs } = this.run;
    const data: ResultData = {
      runId: createRunId(),
      depth,
      hasDiamond,
      playMs: Math.max(1, Math.round(playMs)),
      reason,
      setup: this.setup,
    };
    this.time.delayedCall(RESULT.openDelayMs, () => this.scene.start('Result', data));
  }

  private craftGear(slot: GearSlot, tier: Material): void {
    if (craft(this.run.gear, this.run.materials, slot, tier) === 'ok') playSound('repair');
    this.refresh();
    this.craftWindow.update(this.run);
  }

  /** 시간을 멈추지 않고 바로 고친다. 전투 중에도 할 수 있다 */
  private repairGear(slot: GearSlot): void {
    if (isOver(this.run) || this.craftWindow.isOpen) return;
    if (repair(this.run.gear, this.run.materials, slot) !== 'ok') return;
    playSound('repair');
    this.notice.show(`${SLOT_NAMES[slot]} 수리 완료!`, COLORS.healText);
    this.refresh();
  }

  /** 등급이 너무 높은 광석을 때렸을 때의 벌칙을 알린다 */
  private showPenalty({ penalized, damage, pickaxeWear }: MineResult): void {
    if (!penalized || pickaxeWear.brokeTo) return;
    const { tierPenalty } = RULES_V2;
    // 내구도가 무한인 나무 곡괭이는 힘이 줄어든다
    const message =
      this.run.gear.pickaxe.tier === 'basic'
        ? `단단해요! 힘 ${damage}`
        : `내구도 -${tierPenalty.durabilityLoss}!`;
    this.mine.showPopup(message, COLORS.dangerText);
  }

  private showWear(slot: GearSlot, wear: WearResult): void {
    if (wear.brokeTo) {
      playSound('gearBroken');
      this.notice.show(
        `${SLOT_NAMES[slot]} 파손! → ${getGearName(slot, wear.brokeTo)}`,
        COLORS.dangerText,
      );
    } else if (wear.enteredOverdrive) {
      playSound('overdriveStart');
      const { damageMultiplier } = RULES_V2.overdrive;
      this.notice.show(
        `임계 돌파! ${SLOT_NAMES[slot]} 피해 ${damageMultiplier}배`,
        COLORS.overdriveText,
      );
    } else if (wear.becameLow) {
      this.notice.show(`${SLOT_NAMES[slot]} 내구도 부족!`, COLORS.dangerText);
    }
  }

  private showGain({ broken, gained }: MineResult): void {
    if (!broken) return;
    const { kind } = broken;
    if (kind === 'diamond') {
      this.notice.show('파란 다이아몬드 획득! 이제 무한 모드예요', COLORS.diamondText);
    }
    const message = formatGained(gained);
    if (message) {
      this.mine.showPopup(message, COLORS.text);
    } else if (isOre(kind)) {
      const needed = getGearName('pickaxe', REQUIRED_PICKAXE[kind]);
      this.mine.showPopup(`${needed}가 필요해요`, COLORS.warnText);
    }
  }

  private refresh(): void {
    this.mine.update(this.run);
    this.enemyView.update(this.run.enemy);
    this.hud.update(this.run);
    this.timer.update(this.run);
    this.burstBar.update(this.run);
    this.gearBar.update(this.run);
    this.skillBar.update(this.run);
    this.layerBanner.update(this.run.depth);
    this.goalView.update(this.goals, this.run.depth);
  }
}
