# 온라인 랭킹 연결 안내

처음 한 번만 하면 된다. 20분쯤 걸린다. 화면의 메뉴 이름은 Supabase가 바꿀 수 있으니, 다르면 화면을 캡처해 클로드에게 물어본다.

## 먼저 알아 둘 것: 키는 두 종류

| 키 | 생김새 | 어디에 넣나 |
|---|---|---|
| 공개용 키 | `sb_publishable_…` | `.env`와 GitHub Variables. 공개되어도 괜찮다 |
| 비밀 키 | `sb_secret_…`, `service_role` | **아무 데도 넣지 않는다.** Supabase가 서버 함수에 자동으로 넣어 준다 |

비밀 키와 데이터베이스 비밀번호는 채팅, `.env`, GitHub 어디에도 붙여넣지 않는다.

## 1. Supabase 가입과 프로젝트 만들기

1. <https://supabase.com>에서 **Start your project**를 눌러 가입한다. GitHub 계정으로 가입하면 편하다.
2. **New project**를 누른다.
   - Name: `the-miner`
   - Database Password: 자동 생성 버튼을 누르고, 비밀번호 관리자 등에 보관한다. 이 안내에서는 다시 쓰지 않는다.
   - Region: `Northeast Asia (Seoul)`
   - 요금제: Free
3. 프로젝트가 준비될 때까지 몇 분 기다린다.

## 2. 점수 테이블 만들기

1. 왼쪽 메뉴에서 **SQL Editor**를 연다.
2. `supabase/migrations/20261230000000_create_ranking.sql` 파일의 내용을 전부 복사해 붙여넣는다.
3. **Run**을 누른다. `Success. No rows returned`가 나오면 성공이다.

4. 새 창에서 `supabase/migrations/20261230120000_add_rules_version.sql`도 같은 방법으로 실행한다. 규칙 버전별 랭킹을 만드는 파일이다.
5. 새 창에서 `supabase/migrations/20261230200000_raise_speed_limit.sql`도 같은 방법으로 실행한다. 속도 제한을 초당 12m로 바꾸는 파일이다.

두 번 실행하면 `already exists` 오류가 난다. 이미 만들어졌다는 뜻이니 그대로 두면 된다.

## 3. 점수 등록 함수 만들기

1. 왼쪽 메뉴에서 **Edge Functions**를 연다.
2. **Deploy a new function** → **Via Editor**를 누른다.
3. 함수 이름을 `submit-score`로 정한다. 글자가 하나라도 다르면 연결되지 않는다.
4. 편집기에 있던 내용을 모두 지우고, `supabase/functions/submit-score/index.ts` 파일의 내용을 전부 붙여넣는다.
5. **Deploy function**을 누른다.
6. 만들어진 함수의 설정(Details 또는 Settings)에서 **Verify JWT**라고 적힌 스위치를 끈다. 로그인 없이 등록하는 게임이라 필요 없고, 기록 검증은 함수 안에서 따로 한다.

## 4. 내 컴퓨터에 연결하기

1. Supabase 화면 위쪽의 **Connect**를 누르거나 **Settings → API Keys**를 열어 두 값을 찾는다.
   - Project URL: `https://…….supabase.co`
   - Publishable key: `sb_publishable_…`
2. 프로젝트 폴더의 `.env` 파일을 열어 `=` 뒤에 붙여넣고 저장한다.

   ```
   VITE_SUPABASE_URL=https://…….supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
   ```

3. 클로드에게 "랭킹 연결을 확인해줘"라고 말한다.

`.env`는 GitHub에 올라가지 않는다. 실수로 비밀 키를 넣으면 게임 실행과 빌드가 멈추고 안내가 나온다.

## 5. 배포된 게임에 연결하기

1. GitHub 저장소에서 **Settings → Secrets and variables → Actions**를 연다.
2. **Variables** 탭을 고른다. Secrets 탭이 아니다.
3. **New repository variable**을 눌러 두 개를 만든다. 값은 `.env`에 넣은 것과 같다.
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. 클로드에게 "올려줘"라고 말한다. 값은 새로 배포할 때 반영된다.

## 잘 안 될 때

| 증상 | 확인할 것 |
|---|---|
| 랭킹이 "아직 준비 중"으로 나온다 | `.env` 또는 GitHub Variables의 이름과 값. 바꾼 뒤에는 다시 배포해야 한다 |
| 순위를 불러오지 못한다 | 2번 SQL 실행 여부. 무료 프로젝트가 멈췄다면 대시보드에서 **Restore**를 누른다 |
| 순위는 보이는데 등록이 안 된다 | 3번의 함수 이름과 Verify JWT 스위치. 함수의 **Logs**에 원인이 나온다 |

무료 프로젝트는 일주일쯤 사용이 적으면 자동으로 멈출 수 있다. 그동안에도 게임은 되고 랭킹만 쉰다.

## 막을 수 있는 조작과 막을 수 없는 조작

막는 것: 초당 12m를 넘는 기록, 1,000m 이하의 다이아 기록, 잘못된 값, 같은 판의 중복 등록, 짧은 시간의 많은 등록, 테이블에 직접 쓰거나 고치기.

게임이 사용자의 기기에서 실행되고 서버는 결과만 받으므로, 아래는 막을 수 없다.

- **그럴듯하게 꾸민 기록**: 게임을 하지 않고 "5,000m, 20분, 다이아 획득"처럼 규칙에 맞는 값을 직접 보내기
- **시간 부풀리기**: 플레이 시간도 기기가 알려 주는 값이라, 깊이에 맞춰 늘려 보내기
- **게임 고치기**: 브라우저 도구로 체력, 재료, 장비를 바꾸고 플레이하기
- **자동 클릭**: 매크로로 초당 15회까지 누르기
- **이름 도용**: 회원가입이 없어 다른 사람과 같은 닉네임 쓰기. 욕설도 걸러지지 않는다
- **여러 IP로 나눠 등록하기**

이상한 기록은 Supabase의 **Table Editor → scores**에서 그 줄을 골라 지울 수 있다.
더 막으려면 서버가 시작 시각을 기록하거나, 누른 기록을 모두 받아 서버에서 다시 계산해야 한다.
