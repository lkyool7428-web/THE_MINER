// 점수 등록 Edge Function
// Supabase 대시보드 편집기에 이 파일 하나만 붙여넣으면 되도록 다른 파일을 import하지 않는다.
// 아래 LIMITS는 src/config/balance.ts의 RANKING과 같아야 하며, tests/ranking.server.test.ts가 확인한다.

export const LIMITS = {
  nicknameMin: 2,
  nicknameMax: 10,
  minDepth: 0,
  maxMetersPerSecond: 12,
  diamondDepthOver: 1000,
  maxPlayMs: 86_400_000,
  latestRulesVersion: 4,
} as const;

/** 규칙 버전을 보내지 않는 이전 화면의 기록 */
const LEGACY_RULES_VERSION = 1;
const MAX_BODY_LENGTH = 1000;
const MAX_INTEGER = 2_147_483_647;

export interface Submission {
  readonly runId: string;
  readonly nickname: string;
  readonly depth: number;
  readonly playMs: number;
  readonly hasDiamond: boolean;
  readonly rulesVersion: number;
}

type RejectCode =
  | 'invalid_request'
  | 'invalid_nickname'
  | 'invalid_depth'
  | 'invalid_time'
  | 'too_fast'
  | 'invalid_diamond';

type SaveResult =
  | { readonly status: 'ok'; readonly rank: number }
  | { readonly status: 'duplicate' | 'rate_limited' };

/** 검증을 통과한 기록을 저장한다. 테스트에서는 가짜로 바꿔 넣는다 */
export type SaveScore = (submission: Submission, clientHash: string) => Promise<SaveResult>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 제어 문자, 보이지 않는 문자, 줄바꿈처럼 화면을 속일 수 있는 문자 */
const UNSAFE_CHARACTERS = /[\p{C}\p{Zl}\p{Zp}]/u;

export function validate(body: unknown): Submission | RejectCode {
  if (typeof body !== 'object' || body === null) return 'invalid_request';
  const {
    runId,
    nickname,
    depth,
    playMs,
    hasDiamond,
    rulesVersion = LEGACY_RULES_VERSION,
  } = body as Record<string, unknown>;

  if (typeof runId !== 'string' || !UUID.test(runId)) return 'invalid_request';
  if (typeof hasDiamond !== 'boolean') return 'invalid_request';
  if (typeof rulesVersion !== 'number' || !Number.isInteger(rulesVersion)) return 'invalid_request';
  if (rulesVersion < LEGACY_RULES_VERSION || rulesVersion > LIMITS.latestRulesVersion) {
    return 'invalid_request';
  }

  if (typeof nickname !== 'string') return 'invalid_nickname';
  const name = nickname.normalize('NFC').trim();
  const length = [...name].length;
  if (length < LIMITS.nicknameMin || length > LIMITS.nicknameMax) return 'invalid_nickname';
  if (UNSAFE_CHARACTERS.test(name)) return 'invalid_nickname';

  if (typeof depth !== 'number' || !Number.isInteger(depth)) return 'invalid_depth';
  if (depth < LIMITS.minDepth || depth > MAX_INTEGER) return 'invalid_depth';
  if (typeof playMs !== 'number' || !Number.isInteger(playMs)) return 'invalid_time';
  if (playMs < 1 || playMs > LIMITS.maxPlayMs) return 'invalid_time';
  if (depth * 1000 > playMs * LIMITS.maxMetersPerSecond) return 'too_fast';
  if (hasDiamond && depth <= LIMITS.diamondDepthOver) return 'invalid_diamond';

  return { runId, nickname: name, depth, playMs, hasDiamond, rulesVersion };
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

/** IP 주소를 비밀 값과 섞어 되돌릴 수 없는 값으로 바꾼다 */
async function hashClient(request: Request, salt: string): Promise<string> {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(salt),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(ip));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function handleRequest(
  request: Request,
  save: SaveScore,
  salt: string,
): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== 'POST') return reply(405, { ok: false, code: 'invalid_request' });

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_LENGTH) return reply(413, { ok: false, code: 'invalid_request' });
    body = JSON.parse(text);
  } catch {
    return reply(400, { ok: false, code: 'invalid_request' });
  }

  const submission = validate(body);
  if (typeof submission === 'string') return reply(400, { ok: false, code: submission });

  try {
    const result = await save(submission, await hashClient(request, salt));
    if (result.status === 'ok') return reply(200, { ok: true, rank: result.rank });
    return reply(result.status === 'duplicate' ? 409 : 429, { ok: false, code: result.status });
  } catch (error) {
    // 자세한 원인은 대시보드의 로그에만 남기고 밖으로 보내지 않는다
    console.error(error);
    return reply(500, { ok: false, code: 'server_error' });
  }
}

// ── Supabase에서 실행될 때 ───────────────────────
declare const Deno:
  | {
      env: { get(name: string): string | undefined };
      serve(handler: (request: Request) => Promise<Response>): void;
    }
  | undefined;

/** Supabase가 함수에 자동으로 넣어 주는 비밀 키. 코드에 직접 적지 않는다 */
function readSecretKey(getEnv: (name: string) => string | undefined): string {
  const keys = JSON.parse(getEnv('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
  const key = keys['default'] ?? Object.values(keys)[0] ?? getEnv('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) throw new Error('Supabase 비밀 키를 찾을 수 없음');
  return key;
}

if (typeof Deno !== 'undefined') {
  const { env, serve } = Deno;
  const secretKey = readSecretKey((name) => env.get(name));
  const headers: Record<string, string> = {
    apikey: secretKey,
    'Content-Type': 'application/json',
  };
  // 예전 방식(JWT)의 키는 Authorization에도 넣어야 한다
  if (!secretKey.startsWith('sb_')) headers['Authorization'] = `Bearer ${secretKey}`;

  const save: SaveScore = async (submission, clientHash) => {
    const response = await fetch(`${env.get('SUPABASE_URL')}/rest/v1/rpc/submit_score`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        p_run_id: submission.runId,
        p_client_hash: clientHash,
        p_nickname: submission.nickname,
        p_depth: submission.depth,
        p_play_ms: submission.playMs,
        p_has_diamond: submission.hasDiamond,
        p_rules_version: submission.rulesVersion,
      }),
    });
    if (!response.ok) throw new Error(`저장 실패 ${response.status}: ${await response.text()}`);
    return (await response.json()) as SaveResult;
  };
  serve((request) => handleRequest(request, save, secretKey));
}
