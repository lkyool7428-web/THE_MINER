// 밸런스 점검: 게임을 자동으로 여러 판 돌려 기획서 8-10의 기준과 비교한다.
// 실행: npm run balance (판 수를 바꾸려면 npm run balance -- 500)
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';

const load = async (path) => (await runnerImport(path)).module;

if (isMainThread) await main();
else parentPort.postMessage((await load('./scripts/simulate.ts')).simulate(...workerData));

function simulateInWorker(args) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: args });
    worker.once('message', resolve);
    worker.once('error', reject);
  });
}

/** 컴퓨터가 버벅이지 않게 코어의 절반, 최대 4개까지만 동시에 돌린다 */
async function simulateAll(jobs) {
  const results = [];
  const queue = [...jobs.entries()];
  const lanes = Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2)));
  const drain = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      results[job[0]] = await simulateInWorker(job[1]);
    }
  };
  await Promise.all(Array.from({ length: lanes }, drain));
  return results;
}

async function main() {
  const { BALANCE_CHECK, BALANCE_TARGETS } = await load('./src/config/balance.ts');
  const runs = Number(process.argv[2] ?? BALANCE_CHECK.runs);
  if (!Number.isInteger(runs) || runs < 1) {
    console.error('판 수는 1 이상의 정수로 적어 주세요.');
    process.exit(1);
  }
  const percent = (rate) => `${(rate * 100).toFixed(1)}%`;
  const meters = (depth) => `${depth.toLocaleString('ko-KR')}m`;

  const cases = BALANCE_CHECK.repairRatios.flatMap((repairRatio) =>
    BALANCE_TARGETS.map((target) => ({ target, repairRatio })),
  );
  const bareOptions = { tapsPerSecond: BALANCE_CHECK.bareTapsPerSecond, repairRatio: null };
  const results = await simulateAll([
    ...cases.map(({ target: { tapsPerSecond }, repairRatio }) => [
      runs,
      { tapsPerSecond, repairRatio },
    ]),
    [runs, bareOptions],
  ]);

  console.log(`제한시간을 포함해 경우마다 ${runs.toLocaleString('ko-KR')}판씩 모의 실행했습니다.`);
  for (const [order, repairRatio] of BALANCE_CHECK.repairRatios.entries()) {
    const role = order === 0 ? '기준' : '참고';
    console.log(`\n내구도 ${repairRatio * 100}%에서 수리할 때 (${role})`);
    const table = {};
    cases.forEach(({ target, repairRatio: ratio }, index) => {
      if (ratio !== repairRatio) return;
      const result = results[index];
      const gap = result.medianDepth / target.medianDepth - 1;
      table[`초당 ${target.tapsPerSecond}회`] = {
        '깊이 기준': meters(target.medianDepth),
        '깊이 결과': meters(result.medianDepth),
        차이: `${gap >= 0 ? '+' : ''}${percent(gap)}`,
        '다이아 기준': percent(target.diamondRate),
        '다이아 결과': percent(result.diamondRate),
        '하위 10%': meters(result.p10Depth),
        '상위 10%': meters(result.p90Depth),
        '한 판(중앙값)': `${Math.round(result.medianPlayMs / 1000)}초`,
        '시간 초과로 끝남': percent(result.timeOutRate),
        '전투 중에 끝남': percent(result.fightingRate),
        '최고 평균 속도': `${result.fastestMetersPerSecond.toFixed(1)}m/s`,
      };
    });
    console.table(table);
  }
  const bare = results.at(-1);
  console.log(
    `\n장비 없이 초당 ${bareOptions.tapsPerSecond}회: 중앙값 ${meters(bare.medianDepth)}`,
  );
}
