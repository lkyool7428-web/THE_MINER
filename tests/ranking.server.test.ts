import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RANKING, RULES_V2 } from '../src/config/balance';
import { handleRequest, LIMITS, type SaveScore } from '../supabase/functions/submit-score/index';

// 실제 Postgres 엔진(PGlite)에 마이그레이션을 실행해 서버 전체 흐름을 확인한다
let db: PGlite;
let recordsAfterMigration: unknown[] = [];

async function migrate(file: string): Promise<void> {
  await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'));
}

beforeAll(async () => {
  db = new PGlite();
  // Supabase가 미리 만들어 두는 역할과, 예전 프로젝트의 넓은 기본 권한까지 재현한다
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `);
  await migrate('20261230000000_create_ranking.sql');
  // 버전이 생기기 전에 등록된 기록과, 새 구조에 아직 연결되지 않은 이전 서버 함수를 흉내 낸다
  await db.exec(`insert into public.scores (run_id, nickname, depth, play_ms, has_diamond)
    values (gen_random_uuid(), '옛광부', 700, 600000, false)`);
  await migrate('20261230120000_add_rules_version.sql');
  await migrate('20261230200000_raise_speed_limit.sql');
  recordsAfterMigration = (
    await db.query('select nickname, depth, rules_version from public.scores')
  ).rows;
}, 60_000);

beforeEach(async () => {
  await db.exec('reset role; truncate public.scores, public.submission_attempts;');
});

async function asRole<T>(role: string, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`set role ${role}`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
}

const save: SaveScore = async (s, clientHash) => {
  const [row] = await asRole<{ result: Awaited<ReturnType<SaveScore>> }>(
    'service_role',
    'select public.submit_score($1, $2, $3, $4, $5, $6, $7) as result',
    [s.runId, clientHash, s.nickname, s.depth, s.playMs, s.hasDiamond, s.rulesVersion],
  );
  return row!.result;
};

const good = () => ({
  runId: crypto.randomUUID() as string,
  nickname: '광부왕',
  depth: 400,
  playMs: 300_000,
  hasDiamond: false,
  rulesVersion: RULES_V2.version as number,
});

async function post(body: unknown, ip = '203.0.113.1', saveScore = save) {
  const request = new Request('http://localhost/submit-score', {
    method: 'POST',
    headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const response = await handleRequest(request, saveScore, 'test-salt');
  return { status: response.status, body: await response.json() };
}

const countScores = async () =>
  (await db.query<{ n: number }>('select count(*)::int as n from public.scores')).rows[0]!.n;

it('서버의 제한 값이 balance.ts와 같다', () => {
  expect(LIMITS).toEqual({
    nicknameMin: RANKING.nicknameLength.min,
    nicknameMax: RANKING.nicknameLength.max,
    minDepth: RANKING.minDepth,
    maxMetersPerSecond: RANKING.maxMetersPerSecond,
    diamondDepthOver: RANKING.diamondDepthOver,
    maxPlayMs: RANKING.maxPlayMs,
    latestRulesVersion: RULES_V2.version,
  });
});

describe('점수 등록', () => {
  it('정상 기록은 등록되고 순위를 알려준다', async () => {
    expect(await post({ ...good(), depth: 400 })).toEqual({ status: 200, body: { ok: true, rank: 1 } });
    expect((await post({ ...good(), depth: 300 })).body.rank).toBe(2);
    expect((await post({ ...good(), depth: 1200, hasDiamond: true })).body.rank).toBe(1);
    expect(await countScores()).toBe(3);
  });

  it('깊이가 같으면 플레이 시간이 짧은 기록이 위다', async () => {
    await post({ ...good(), playMs: 300_000 });
    expect((await post({ ...good(), playMs: 200_000 })).body.rank).toBe(1);
    expect((await post({ ...good(), playMs: 400_000 })).body.rank).toBe(3);
  });

  it.each([
    ['1초에 1,000m', { depth: 1000, playMs: 1000 }, 'too_fast'],
    ['초당 12m를 살짝 넘음', { depth: 1201, playMs: 100_000 }, 'too_fast'],
    ['1,000m에서 다이아 획득', { depth: 1000, hasDiamond: true }, 'invalid_diamond'],
    ['음수 깊이', { depth: -1 }, 'invalid_depth'],
    ['소수 깊이', { depth: 10.5 }, 'invalid_depth'],
    ['글자로 된 깊이', { depth: '400' }, 'invalid_depth'],
    ['0초 플레이', { playMs: 0 }, 'invalid_time'],
    ['24시간 초과', { playMs: 86_400_001 }, 'invalid_time'],
    ['한 글자 닉네임', { nickname: '왕' }, 'invalid_nickname'],
    ['공백뿐인 닉네임', { nickname: '     ' }, 'invalid_nickname'],
    ['11자 닉네임', { nickname: '가나다라마바사아자차카' }, 'invalid_nickname'],
    ['줄바꿈 닉네임', { nickname: '광부\n왕' }, 'invalid_nickname'],
    ['글자 방향을 뒤집는 닉네임', { nickname: '광부\u202e왕' }, 'invalid_nickname'],
    ['잘못된 판 번호', { runId: '1' }, 'invalid_request'],
    ['아직 없는 규칙 버전', { rulesVersion: 5 }, 'invalid_request'],
    ['0번 규칙 버전', { rulesVersion: 0 }, 'invalid_request'],
    ['글자로 된 규칙 버전', { rulesVersion: '2' }, 'invalid_request'],
    ['다이아 여부 없음', { hasDiamond: undefined }, 'invalid_request'],
  ])('거절: %s', async (_name, change, code) => {
    expect(await post({ ...good(), ...change })).toEqual({ status: 400, body: { ok: false, code } });
    expect(await countScores()).toBe(0);
  });

  it('정확히 초당 12m는 서버 함수와 데이터베이스가 모두 허용한다', async () => {
    expect((await post({ ...good(), depth: 1200, playMs: 100_000 })).status).toBe(200);
  });

  it('HTML이 들어간 닉네임은 바꾸지 않고 글자 그대로 저장한다', async () => {
    await post({ ...good(), nickname: '<b>왕</b>' });
    expect(await asRole('anon', 'select nickname from public.scores')).toEqual([
      { nickname: '<b>왕</b>' },
    ]);
  });

  it('망가진 요청과 너무 큰 요청을 거절한다', async () => {
    expect((await post('{')).status).toBe(400);
    expect((await post('null')).status).toBe(400);
    expect((await post({ ...good(), extra: 'x'.repeat(2000) })).status).toBe(413);
  });

  it('서버 오류의 자세한 내용은 밖으로 보내지 않는다', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken = () => Promise.reject(new Error('비밀 내용'));
    expect(await post(good(), '203.0.113.1', broken)).toEqual({
      status: 500,
      body: { ok: false, code: 'server_error' },
    });
    log.mockRestore();
  });
});

describe('규칙 버전별 랭킹', () => {
  it('이전 기록은 지워지지 않고 버전 1로 남는다', () => {
    expect(recordsAfterMigration).toEqual([{ nickname: '옛광부', depth: 700, rules_version: 1 }]);
  });

  it('순위는 같은 버전의 기록끼리만 매긴다', async () => {
    await post({ ...good(), depth: 900, playMs: 600_000, rulesVersion: 1 });
    expect((await post({ ...good(), depth: 400 })).body.rank).toBe(1);
    expect((await post({ ...good(), depth: 300 })).body.rank).toBe(2);
    expect((await post({ ...good(), depth: 300, rulesVersion: 1 })).body.rank).toBe(2);
    expect((await post({ ...good(), depth: 200, rulesVersion: 2 })).body.rank).toBe(1);
  });

  it('버전을 보내지 않는 이전 화면의 기록은 버전 1로 저장한다', async () => {
    const { rulesVersion: _, ...legacy } = good();
    expect((await post(legacy)).status).toBe(200);
    expect(await asRole('anon', 'select rules_version from public.scores')).toEqual([
      { rules_version: 1 },
    ]);
  });

  it('이전 서버 함수가 값을 6개만 보내도 등록된다', async () => {
    const rows = await asRole<{ result: unknown }>(
      'service_role',
      `select public.submit_score(p_run_id => gen_random_uuid(), p_client_hash => 'x',
        p_nickname => '광부왕', p_depth => 100, p_play_ms => 100000, p_has_diamond => false) as result`,
    );
    expect(rows[0]!.result).toEqual({ status: 'ok', rank: 1 });
  });
});

describe('중복과 과도한 요청', () => {
  it('같은 판은 한 번만 등록된다', async () => {
    const run = good();
    expect((await post(run)).status).toBe(200);
    expect(await post({ ...run, nickname: '다른이름' })).toEqual({
      status: 409,
      body: { ok: false, code: 'duplicate' },
    });
    expect(await countScores()).toBe(1);
  });

  it('한 곳에서 10분에 10회를 넘으면 막고, 다른 곳과 10분 뒤에는 받는다', async () => {
    const { perClient } = RANKING.rateLimit;
    for (let i = 0; i < perClient; i += 1) expect((await post(good())).status).toBe(200);
    expect(await post(good())).toEqual({ status: 429, body: { ok: false, code: 'rate_limited' } });
    expect((await post(good(), '203.0.113.2')).status).toBe(200);

    await db.exec(`update public.submission_attempts set created_at = now() - interval '11 minutes'`);
    expect((await post(good())).status).toBe(200);
  });

  it('IP를 바꿔 가며 보내도 전체에서 1분에 120회까지만 받는다', async () => {
    const { total } = RANKING.rateLimit;
    await db.query(
      `insert into public.submission_attempts (client_hash) select 'x' || n from generate_series(1, $1::int) n`,
      [total - 1],
    );
    expect((await post(good(), '198.51.100.1')).status).toBe(200);
    expect((await post(good(), '198.51.100.2')).status).toBe(429);
  });

  it('IP 주소를 그대로 저장하지 않는다', async () => {
    await post(good(), '203.0.113.77');
    const { rows } = await db.query<{ client_hash: string }>(
      'select client_hash from public.submission_attempts',
    );
    expect(rows[0]!.client_hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe.each(['anon', 'authenticated'])('클라이언트 권한 (%s)', (role) => {
  it('순위를 볼 수 있다', async () => {
    await post(good());
    const rows = await asRole(
      role,
      'select nickname, depth, play_ms, has_diamond from public.scores order by depth desc, play_ms, created_at limit 100',
    );
    expect(rows).toEqual([
      { nickname: '광부왕', depth: 400, play_ms: 300_000, has_diamond: false },
    ]);
  });

  it.each([
    `insert into public.scores (run_id, nickname, depth, play_ms, has_diamond)
       values (gen_random_uuid(), '조작왕', 100, 100000, false)`,
    `update public.scores set depth = 0`,
    `delete from public.scores`,
    `truncate public.scores`,
    `select run_id from public.scores`,
    `select * from public.submission_attempts`,
    `delete from public.submission_attempts`,
    `select public.submit_score(gen_random_uuid(), 'x', '조작왕', 100, 100000, false)`,
    `select public.submit_score(gen_random_uuid(), 'x', '조작왕', 100, 100000, false, 2)`,
  ])('막힌다: %s', async (sql) => {
    await post(good());
    await expect(asRole(role, sql)).rejects.toThrow(/permission denied/);
    expect(await countScores()).toBe(1);
  });
});

it('서버 함수를 거치지 않아도 데이터베이스가 조작 기록을 거절한다', async () => {
  const run = { ...good(), depth: 1000, playMs: 1000 };
  await expect(save(run, 'x')).rejects.toThrow(/scores_speed_limit/);
});
