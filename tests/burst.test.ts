import { describe, expect, it } from 'vitest';
import { DIAMOND, type GearTier } from '../src/config/balance';
import { getChainBlocks, rollCritical } from '../src/core/burst';
import { createItem } from '../src/core/gear';
import { rollBlockKind, type BlockKind } from '../src/core/mining';
import { createRng, type Rng } from '../src/core/rng';
import { createRun, tap, tick, type MineResult, type RunState } from '../src/core/run';

/** 크리티컬도 광석도 특수 블록도 나오지 않는 난수 */
const PLAIN: Rng = () => 0.99;

function mineOnce(run: RunState, rng: Rng = PLAIN): MineResult {
  const result = tap(run, rng);
  if (result?.type !== 'mine') throw new Error('채굴이 아님');
  return result.hit;
}

function runAt(depth: number, pickaxe: GearTier = 'basic'): RunState {
  return createRun(PLAIN, { depth, gear: { pickaxe } });
}

function setBlock(run: RunState, kind: BlockKind, hp = 1): void {
  run.block = { kind, hp, maxHp: hp };
}

function setUpcoming(run: RunState, kinds: readonly BlockKind[]): void {
  kinds.forEach((kind, i) => {
    run.upcoming[i] = { kind, hp: 99, maxHp: 99 };
  });
}

describe('황금 크리티컬', () => {
  it('10% 확률로 터지고, 배율은 2배 50%, 3배 30%, 4배 15%, 5배 5%다', () => {
    const rng = createRng(2026);
    const rolls = 400_000;
    const counts = new Map<number, number>();
    for (let i = 0; i < rolls; i += 1) {
      const multiplier = rollCritical(rng);
      counts.set(multiplier, (counts.get(multiplier) ?? 0) + 1);
    }
    const criticals = rolls - (counts.get(1) ?? 0);
    expect(criticals / rolls).toBeCloseTo(0.1, 2);
    expect((counts.get(2) ?? 0) / criticals).toBeCloseTo(0.5, 1);
    expect((counts.get(3) ?? 0) / criticals).toBeCloseTo(0.3, 1);
    expect((counts.get(4) ?? 0) / criticals).toBeCloseTo(0.15, 1);
    expect((counts.get(5) ?? 0) / criticals).toBeCloseTo(0.05, 1);
    expect([...counts.keys()].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('채굴과 칼 공격 모두 배율만큼 피해가 커진다', () => {
    // 첫 난수는 크리티컬 여부, 두 번째는 배율. 0.85는 4배
    const critical = (): Rng => {
      const values = [0.05, 0.85];
      return () => values.shift() ?? 0.99;
    };
    const mining = runAt(0, 'gold');
    setBlock(mining, 'soil', 100);
    expect(mineOnce(mining, critical())).toMatchObject({ critical: 4, damage: 28 });
    expect(mining.block.hp).toBe(72);

    const fighting = createRun(PLAIN, { depth: 100, gear: { sword: 'stone' } });
    expect(tap(fighting, critical())).toMatchObject({ type: 'attack', critical: 4, damage: 20 });
  });
});

describe('피버 타임', () => {
  /** 60타를 쳐서 피버를 켠다. 블록은 깨지지 않게 한다 */
  function startFever(run: RunState): void {
    setBlock(run, 'diamond', 10_000);
    for (let i = 0; i < 59; i += 1) expect(mineOnce(run).feverStarted).toBe(false);
    expect(run.feverMs).toBe(0);
    expect(mineOnce(run)).toMatchObject({ feverStarted: true, damage: 1 });
  }

  it('60타에 켜지고, 5초 동안 피해가 3배이며 게이지는 오르지 않는다', () => {
    const run = runAt(0);
    startFever(run);
    expect(run.feverMs).toBe(5000);
    expect(mineOnce(run).damage).toBe(3);
    expect(run.feverGauge).toBe(0);

    tick(run, 4999);
    expect(mineOnce(run).damage).toBe(3);
    tick(run, 1);
    expect(mineOnce(run).damage).toBe(1);
    expect(run.feverGauge).toBe(1);
  });

  it('크리티컬과 피버의 배율은 서로 곱한다', () => {
    const run = runAt(0);
    startFever(run);
    const values = [0, 0.6];
    expect(mineOnce(run, () => values.shift() ?? 0.99).damage).toBe(9);
  });

  it('전투 중에는 남은 시간과 콤보가 멈추고, 끝나면 이어진다. 칼 공격은 세지 않는다', () => {
    const run = createRun(PLAIN, { depth: 100, gear: { sword: 'gold' } });
    run.feverMs = 3000;
    run.combo = 20;
    run.comboIdleMs = 1000;
    run.feverGauge = 0;
    tick(run, 10_000);
    expect(tap(run, PLAIN)).toMatchObject({ type: 'attack', damage: 15 });
    expect(run).toMatchObject({ feverMs: 3000, combo: 20, comboIdleMs: 1000, feverGauge: 0 });

    while (run.enemy) tap(run, PLAIN);
    tick(run, 400);
    expect(run).toMatchObject({ feverMs: 2600, combo: 20 });
  });
});

describe('콤보', () => {
  it('1.5초 동안 채굴하지 않으면 끊긴다', () => {
    const run = runAt(0);
    mineOnce(run);
    tick(run, 1499);
    expect(run.combo).toBe(1);
    mineOnce(run);
    tick(run, 1499);
    expect(run.combo).toBe(2);
    tick(run, 1);
    expect(run.combo).toBe(0);
  });

  it('50콤보 3칸, 100콤보 5칸, 150콤보부터 50콤보마다 7칸이 깨진다', () => {
    expect([0, 1, 49, 50, 51, 100, 150, 175, 200, 1000].map(getChainBlocks)).toEqual([
      0, 0, 0, 3, 0, 5, 7, 0, 7, 7,
    ]);
  });

  it('남은 체력과 상관없이 현재 블록을 포함해 3칸 내려가고, 지나친 광석은 1개씩 얻는다', () => {
    const run = runAt(20);
    run.combo = 49;
    setBlock(run, 'stone', 99);
    setUpcoming(run, ['stone', 'silver', 'soil']);
    const hit = mineOnce(run);
    expect(hit).toMatchObject({ chainBlocks: 3, fallen: 3 });
    // 직접 깬 돌 2개 + 지나친 돌 1개. 나무 곡괭이라 은은 얻지 못한다
    expect(hit.gained).toEqual({ stone: 3, silver: 0, gold: 0 });
    expect(run.depth).toBe(23);
    expect(run.block.hp).toBe(99);
  });
});

describe('특수 블록', () => {
  it.each([
    [49, 0, 0, 0],
    [50, 0.015, 0, 0],
    [100, 0.015, 0.0075, 0],
    [300, 0.015, 0.0075, 0.015],
  ])('%im: 흙 자리에서 정해진 확률로 나온다', (depth, tnt, water, lava) => {
    const rng = createRng(77);
    const counts: Partial<Record<BlockKind, number>> = {};
    for (let i = 0; i < 300_000; i += 1) {
      const kind = rollBlockKind(depth, rng);
      counts[kind] = (counts[kind] ?? 0) + 1;
    }
    const { soil = 0, tnt: t = 0, water: w = 0, lava: l = 0 } = counts;
    const total = soil + t + w + l;
    expect(t / total).toBeCloseTo(tnt, 2);
    expect(w / total).toBeCloseTo(water, 3);
    expect(l / total).toBeCloseTo(lava, 2);
    if (tnt === 0) expect(t).toBe(0);
    if (water === 0) expect(w).toBe(0);
    if (lava === 0) expect(l).toBe(0);
  });

  it('TNT는 10m 떨어뜨리고, 지나친 특수 블록은 발동하지 않는다', () => {
    const run = runAt(60);
    run.hp = 50;
    setBlock(run, 'tnt');
    setUpcoming(run, ['lava', 'water', 'tnt', 'stone', 'gold']);
    expect(mineOnce(run)).toMatchObject({
      special: { kind: 'tnt' },
      fallen: 10,
      gained: { stone: 1, silver: 0, gold: 0 },
    });
    expect(run).toMatchObject({ depth: 70, hp: 50 });
  });

  it('수맥은 체력을 10 회복하고 최대치를 넘지 않는다', () => {
    const run = runAt(150);
    run.hp = 40;
    setBlock(run, 'water');
    expect(mineOnce(run)).toMatchObject({ special: { kind: 'water', healed: 10 }, fallen: 1 });
    expect(run.hp).toBe(50);
    run.hp = 95;
    setBlock(run, 'water');
    expect(mineOnce(run).special).toEqual({ kind: 'water', healed: 5 });
  });

  it('용암은 갑옷으로 줄인 피해를 주고 갑옷을 닳게 하며 5m 떨어뜨린다', () => {
    const run = runAt(310);
    run.nextEnemyDepth = 400;
    run.gear.armor = createItem('armor', 'silver');
    setBlock(run, 'lava');
    expect(mineOnce(run)).toMatchObject({ special: { kind: 'lava', damage: 6 }, fallen: 5 });
    expect(run.hp).toBe(94);
    expect(run.gear.armor.durability).toBe(29);
  });

  it('용암에 쓰러지면 더 떨어지지 않는다', () => {
    const run = runAt(310);
    run.hp = 10;
    setBlock(run, 'lava');
    expect(mineOnce(run).fallen).toBe(1);
    expect(run.hp).toBe(0);
    expect(tap(run, PLAIN)).toBeNull();
  });

  it('연쇄 파쇄와 TNT가 겹치면 더 긴 쪽만큼만 내려간다', () => {
    const run = runAt(60);
    run.combo = 49;
    setBlock(run, 'tnt', 99);
    expect(mineOnce(run)).toMatchObject({ chainBlocks: 3, fallen: 10 });
  });
});

describe('건너뛰지 않기', () => {
  const triggers: readonly [string, (run: RunState) => void][] = [
    ['TNT', (run) => setBlock(run, 'tnt')],
    ['용암', (run) => setBlock(run, 'lava')],
    ['7칸 연쇄 파쇄', (run) => { run.combo = 149; }],
  ];

  describe.each(triggers)('%s', (_name, prepare) => {
    it.each([1, 2, 4])('지네가 나올 깊이 %im 위에서 써도 그 깊이에 멈춘다', (gap) => {
      const run = runAt(200);
      run.nextEnemyDepth = 200 + gap;
      prepare(run);
      expect(mineOnce(run).fallen).toBe(gap);
      expect(run.depth).toBe(200 + gap);
      expect(run.enemy?.kind).toBe('centipede');
    });

    it.each([500, 1000])('%im의 용 앞에서 멈춘다', (dragonDepth) => {
      const run = runAt(dragonDepth - 3, 'gold');
      prepare(run);
      expect(mineOnce(run).fallen).toBe(3);
      expect(run.depth).toBe(dragonDepth);
      expect(run.enemy?.kind).toBe('dragon');
      expect(run.hasDiamond).toBe(false);
    });
  });

  it('다이아몬드 블록은 연쇄 파쇄로 깨지지 않지만 크리티컬과 피버는 적용된다', () => {
    const run = createRun(PLAIN, { depth: DIAMOND.depth, gear: { sword: 'gold' } });
    while (run.enemy) tap(run, PLAIN);
    run.combo = 49;
    run.feverMs = 5000;
    expect(mineOnce(run)).toMatchObject({ chainBlocks: 0, fallen: 0, damage: 3 });
    expect(run.block).toMatchObject({ kind: 'diamond', hp: DIAMOND.blockHp - 3 });
    expect(mineOnce(run, () => 0).damage).toBe(6);
  });

  it('무작위로 끝까지 파도 빌런과 다이아몬드를 한 번도 건너뛰지 않는다', () => {
    for (let seed = 0; seed < 12; seed += 1) {
      const rng = createRng(seed);
      const run = createRun(rng, { depth: 0, gear: { pickaxe: 'gold' } });
      const met: number[] = [];
      const skipped: number[] = [];
      while (run.depth < 1200) {
        run.hp = 100;
        run.timeLeftMs = 60_000;
        const expected = run.nextEnemyDepth;
        tap(run, rng);
        tick(run, 100);
        if (run.enemy) {
          met.push(run.depth);
          if (![expected, 500, 750, 1000].includes(run.depth)) skipped.push(run.depth);
          run.enemy.hp = 1;
          while (run.enemy) tap(run, rng);
        } else if (run.depth >= expected) {
          skipped.push(expected);
        }
      }
      expect(skipped).toEqual([]);
      expect(met).toContain(500);
      expect(met).toContain(750);
      expect(met).toContain(1000);
      expect(run.hasDiamond).toBe(true);
    }
  });
});
