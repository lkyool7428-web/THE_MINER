import { describe, expect, it } from 'vitest';
import { RULES_V2, type GearTier } from '../src/config/balance';
import { GameClock } from '../src/core/gameClock';
import type { BlockKind } from '../src/core/mining';
import { createRng, type Rng } from '../src/core/rng';
import { claimEnd, createRun, isOver, tap, tick, type RunState } from '../src/core/run';
import { getSecondsLeft, isTimeLow } from '../src/core/timeLimit';

/** 크리티컬도 시간 보너스도 나오지 않는 난수 */
const PLAIN: Rng = () => 0.99;
/** 시간 보너스가 반드시 나오는 난수. 크리티컬도 함께 터진다 */
const LUCKY: Rng = () => 0;

function runAt(depth: number, gear: Partial<Record<'pickaxe' | 'sword', GearTier>> = {}): RunState {
  const run = createRun(PLAIN, { depth, gear });
  run.timeLeftMs = 20_000;
  return run;
}

function setBlock(run: RunState, kind: BlockKind): void {
  run.block = { kind, hp: 1, maxHp: 1 };
}

describe('시간의 흐름', () => {
  it('60초로 시작하고 채굴과 전투 중에 똑같이 흐른다', () => {
    const mining = createRun(PLAIN);
    expect(mining.timeLeftMs).toBe(60_000);
    tick(mining, 1500);
    expect(mining.timeLeftMs).toBe(58_500);

    const fighting = createRun(PLAIN, { depth: 100, gear: {} });
    expect(fighting.enemy).not.toBeNull();
    tick(fighting, 1500);
    expect(fighting.timeLeftMs).toBe(58_500);
  });

  it('남은 초는 올림해서 보여주고, 10초부터 경고한다', () => {
    const run = runAt(0);
    run.timeLeftMs = 10_001;
    expect([getSecondsLeft(run), isTimeLow(run)]).toEqual([11, false]);
    run.timeLeftMs = 10_000;
    expect([getSecondsLeft(run), isTimeLow(run)]).toEqual([10, true]);
    run.timeLeftMs = 1;
    expect(getSecondsLeft(run)).toBe(1);
  });
});

describe('멈춤', () => {
  /** 16ms마다 한 프레임씩 진행하고 끝난 시각을 돌려준다 */
  function play(run: RunState, clock: GameClock, from: number, ms: number, paused: boolean): number {
    for (let now = from + 16; now <= from + ms; now += 16) tick(run, clock.step(now, paused));
    return from + ms;
  }

  it('제작 창이 열려 있는 동안 멈추고, 닫으면 멈춘 곳부터 이어진다', () => {
    const run = createRun(PLAIN);
    const clock = new GameClock(0);
    let now = play(run, clock, 0, 1600, false);
    expect(run.timeLeftMs).toBe(58_400);
    now = play(run, clock, now, 160_000, true);
    expect(run.timeLeftMs).toBe(58_400);
    play(run, clock, now, 1600, false);
    expect(run.timeLeftMs).toBe(56_800);
  });

  it('다른 탭에 다녀온 시간은 흐르지 않는다', () => {
    const run = createRun(PLAIN);
    const clock = new GameClock(0);
    tick(run, clock.step(16, false));
    clock.skipTo(300_000);
    tick(run, clock.step(300_016, false));
    expect(run.timeLeftMs).toBe(60_000 - 32);
  });
});

describe('광석 보너스', () => {
  it('직접 깨서 재료를 얻으면 3초 늘어난다', () => {
    const run = runAt(20);
    setBlock(run, 'stone');
    expect(tap(run, LUCKY)).toMatchObject({ type: 'mine', hit: { timeBonusMs: 3000 } });
    expect(run.timeLeftMs).toBe(23_000);
  });

  it('확률은 1.2%다', () => {
    const rng = createRng(11);
    const run = runAt(20);
    const tries = 200_000;
    let bonuses = 0;
    for (let i = 0; i < tries; i += 1) {
      run.depth = 20;
      run.combo = 0;
      setBlock(run, 'stone');
      const result = tap(run, rng);
      if (result?.type === 'mine' && result.hit.timeBonusMs > 0) bonuses += 1;
    }
    expect(bonuses / tries).toBeGreaterThan(0.011);
    expect(bonuses / tries).toBeLessThan(0.013);
  });

  it.each<[string, (run: RunState) => void]>([
    ['흙', (run) => setBlock(run, 'soil')],
    ['등급이 낮아 재료를 얻지 못한 광석', (run) => setBlock(run, 'gold')],
    ['아직 깨지지 않은 광석', (run) => { run.block = { kind: 'stone', hp: 99, maxHp: 99 }; }],
    ['TNT로 떨어지며 지나친 광석', (run) => {
      setBlock(run, 'tnt');
      run.upcoming.forEach((block, i) => { run.upcoming[i] = { ...block, kind: 'stone' }; });
    }],
    ['연쇄 파쇄로 터진 광석', (run) => {
      setBlock(run, 'stone');
      run.upcoming.forEach((block, i) => { run.upcoming[i] = { ...block, kind: 'stone' }; });
      run.combo = 49;
    }],
  ])('%s에는 보너스가 없다', (_name, prepare) => {
    const run = runAt(60);
    prepare(run);
    expect(tap(run, LUCKY)).toMatchObject({ type: 'mine', hit: { timeBonusMs: 0 } });
    expect(run.timeLeftMs).toBe(20_000);
  });
});

describe('처치 보너스와 최대치', () => {
  it.each([
    [100, 'centipede', 15_000],
    [500, 'dragon', 30_000],
  ] as const)('%im의 %s를 처치하면 항상 늘어난다', (depth, kind, bonus) => {
    const run = runAt(depth, { sword: 'gold' });
    expect(run.enemy?.kind).toBe(kind);
    if (run.enemy) run.enemy.hp = 1;
    expect(tap(run, PLAIN)).toMatchObject({ defeated: { kind, timeBonusMs: bonus } });
    expect(run.timeLeftMs).toBe(20_000 + bonus);
  });

  it('광석과 처치 보너스 모두 60초를 넘기지 않는다', () => {
    const mining = runAt(20);
    mining.timeLeftMs = 58_500;
    setBlock(mining, 'stone');
    tap(mining, LUCKY);
    expect(mining.timeLeftMs).toBe(60_000);

    const fighting = runAt(500);
    fighting.timeLeftMs = 45_000;
    if (fighting.enemy) fighting.enemy.hp = 1;
    tap(fighting, PLAIN);
    expect(fighting.timeLeftMs).toBe(60_000);
  });

  it('무작위로 플레이해도 60초를 넘지 않는다', () => {
    for (let seed = 0; seed < 10; seed += 1) {
      const rng = createRng(seed);
      const run = createRun(rng, { depth: 0, gear: { pickaxe: 'gold', sword: 'gold' } });
      let highest = 0;
      while (!isOver(run)) {
        run.hp = 100;
        tap(run, rng);
        highest = Math.max(highest, run.timeLeftMs);
        tick(run, 200);
      }
      expect(highest).toBeLessThanOrEqual(RULES_V2.timeLimit.maxMs);
      expect(claimEnd(run)).toBe('time');
    }
  });
});

describe('시간 초과', () => {
  it('전투 중이라도 끝나고, 깊이는 그대로 남으며 입력과 시간이 더는 반영되지 않는다', () => {
    const run = runAt(100);
    run.timeLeftMs = 1000;
    expect(tick(run, 5000)).toEqual([]);
    expect(run).toMatchObject({ timeLeftMs: 0, hp: 100, depth: 100, playMs: 1000 });
    expect(isOver(run)).toBe(true);

    const enemyHp = run.enemy?.hp;
    expect(tap(run, PLAIN)).toBeNull();
    expect(tick(run, 5000)).toEqual([]);
    expect(run.enemy?.hp).toBe(enemyHp);
    expect(run).toMatchObject({ timeLeftMs: 0, playMs: 1000 });
  });

  it('끝났다는 처리는 한 번만 넘겨준다', () => {
    const run = runAt(0);
    expect(claimEnd(run)).toBeNull();
    tick(run, 20_000);
    expect(claimEnd(run)).toBe('time');
    tick(run, 1000);
    tap(run, PLAIN);
    expect(claimEnd(run)).toBeNull();
  });

  it('체력이 먼저 다하면 체력 소진이다', () => {
    const run = runAt(500);
    run.hp = 1;
    run.timeLeftMs = 2500;
    expect(tick(run, 5000)).toHaveLength(1);
    expect(claimEnd(run)).toBe('hp');
    expect(claimEnd(run)).toBeNull();
  });
});
