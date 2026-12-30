/** 넘어설 목표: 랭킹 상위 기록 또는 이 기기의 최고 기록 */
export type Goal =
  | { readonly kind: 'rank'; readonly rank: number; readonly nickname: string; readonly depth: number }
  | { readonly kind: 'best'; readonly depth: number };

/** 얕은 목표부터 늘어놓는다. 깊이가 같으면 낮은 순위, 높은 순위, 내 기록 순서다 */
export function createGoals(
  leaders: readonly { readonly nickname: string; readonly depth: number }[],
  bestDepth: number | null,
): Goal[] {
  const goals: Goal[] = leaders.map(({ nickname, depth }, index) => ({
    kind: 'rank',
    rank: index + 1,
    nickname,
    depth,
  }));
  goals.reverse();
  if (bestDepth !== null) goals.push({ kind: 'best', depth: bestDepth });
  // 0m 기록은 시작하자마자 넘으므로 목표로 삼지 않는다
  return goals.filter(({ depth }) => depth > 0).sort((a, b) => a.depth - b.depth);
}

/** 한 판 동안 목표를 어디까지 넘었는지 기억한다. 기록보다 더 깊어져야 넘은 것이다 */
export class GoalTracker {
  private goals: readonly Goal[] = [];

  constructor(private depth: number) {}

  /** 랭킹이 늦게 도착해도 이미 지나온 목표를 뒤늦게 축하하지 않는다 */
  setGoals(goals: readonly Goal[]): void {
    this.goals = goals;
  }

  /** 다음 목표. 모두 넘었거나 목표가 없으면 null */
  get next(): Goal | null {
    return this.goals.find((goal) => goal.depth >= this.depth) ?? null;
  }

  /** 지금까지 넘은 목표 중 가장 자랑할 만한 것 */
  get highestPassed(): Goal | null {
    return pickHighest(this.goals.filter((goal) => goal.depth < this.depth));
  }

  /** 새 깊이로 옮기고, 이번에 넘은 목표 중 가장 자랑할 만한 것을 돌려준다 */
  advance(depth: number): Goal | null {
    const from = this.depth;
    this.depth = depth;
    return pickHighest(this.goals.filter((goal) => goal.depth >= from && goal.depth < depth));
  }
}

/** 순위가 내 기록보다 먼저고, 순위끼리는 높은 쪽이 먼저다 */
function pickHighest(goals: readonly Goal[]): Goal | null {
  const importance = (goal: Goal) => (goal.kind === 'rank' ? goal.rank : Infinity);
  return goals.reduce<Goal | null>(
    (best, goal) => (best === null || importance(goal) < importance(best) ? goal : best),
    null,
  );
}
