-- 온라인 랭킹 (GAME_DESIGN.md 5장)
-- Supabase 대시보드의 SQL Editor에 전체를 붙여넣고 한 번 실행한다.

-- ── 점수 ────────────────────────────────────────
create table public.scores (
  id bigint generated always as identity primary key,
  -- 한 판마다 하나씩 만드는 번호. 같은 판이 두 번 등록되는 것을 막는다
  run_id uuid not null unique,
  nickname text not null check (char_length(nickname) between 2 and 10),
  depth integer not null check (depth >= 0),
  play_ms integer not null check (play_ms between 1 and 86400000),
  has_diamond boolean not null,
  created_at timestamptz not null default now(),
  -- 서버 함수가 먼저 검사하지만, 데이터베이스에서도 한 번 더 막는다
  constraint scores_speed_limit check (depth::bigint * 1000 <= play_ms::bigint * 8),
  constraint scores_diamond_depth check (not has_diamond or depth > 1000)
);

create index scores_ranking on public.scores (depth desc, play_ms, created_at);

-- ── 등록 요청 기록 (과도한 요청 제한용) ─────────
-- IP 주소는 그대로 저장하지 않고, 되돌릴 수 없게 바꾼 값만 1시간 동안 둔다
create table public.submission_attempts (
  id bigint generated always as identity primary key,
  client_hash text not null,
  created_at timestamptz not null default now()
);

create index submission_attempts_recent on public.submission_attempts (created_at, client_hash);

-- ── 권한 ────────────────────────────────────────
alter table public.scores enable row level security;
alter table public.submission_attempts enable row level security;

revoke all on public.scores, public.submission_attempts from public, anon, authenticated;

-- 순위 조회는 누구나 할 수 있다. 쓰기 정책과 권한은 만들지 않으므로 직접 쓰기는 모두 막힌다
grant select (nickname, depth, play_ms, has_diamond, created_at)
  on public.scores to anon, authenticated;
create policy "누구나 순위를 볼 수 있다"
  on public.scores for select to anon, authenticated using (true);

grant select, insert on public.scores to service_role;
grant select, insert, delete on public.submission_attempts to service_role;

-- ── 점수 등록 ───────────────────────────────────
-- Edge Function만 부를 수 있다
create function public.submit_score(
  p_run_id uuid,
  p_client_hash text,
  p_nickname text,
  p_depth integer,
  p_play_ms integer,
  p_has_diamond boolean
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_inserted bigint;
  v_rank bigint;
begin
  -- 동시에 들어온 요청이 횟수 제한을 함께 통과하지 못하게 한 줄로 세운다
  perform pg_catalog.pg_advisory_xact_lock(5202612);

  delete from public.submission_attempts where created_at < now() - interval '1 hour';

  -- 한 곳에서 10분에 10회, 전체에서 1분에 120회까지
  if (select count(*) from public.submission_attempts
      where client_hash = p_client_hash and created_at > now() - interval '10 minutes') >= 10
    or (select count(*) from public.submission_attempts
      where created_at > now() - interval '1 minute') >= 120
  then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  insert into public.submission_attempts (client_hash) values (p_client_hash);

  insert into public.scores (run_id, nickname, depth, play_ms, has_diamond)
  values (p_run_id, p_nickname, p_depth, p_play_ms, p_has_diamond)
  on conflict (run_id) do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return jsonb_build_object('status', 'duplicate');
  end if;

  select count(*) + 1 into v_rank
  from public.scores
  where depth > p_depth or (depth = p_depth and play_ms < p_play_ms)
    or (depth = p_depth and play_ms = p_play_ms and id < v_inserted);
  return jsonb_build_object('status', 'ok', 'rank', v_rank);
end;
$$;

revoke all on function public.submit_score(uuid, text, text, integer, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.submit_score(uuid, text, text, integer, integer, boolean)
  to service_role;
