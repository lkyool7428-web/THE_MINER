# 블루 다이아 광산 (가제)

파란 다이아몬드를 향해 땅을 파 내려가며 장비를 업그레이드하는 2D 탭/클릭 게임.
모바일과 PC 브라우저에서 같은 코드로 실행한다.

게임 규칙과 모든 수치는 `GAME_DESIGN.md`에 있다. 게임 로직을 만들거나 고치기 전에 반드시 읽는다.

## 기술 스택

- TypeScript (strict), Vite, Phaser 4 최신 안정 버전
- 테스트: Vitest
- 랭킹: Supabase (Postgres + Edge Function)
- 배포: GitHub Actions → GitHub Pages
- Phaser 3 예제 코드를 그대로 쓰지 않는다. API가 불확실하면 설치된 Phaser의 타입 정의나 공식 문서에서 확인한다.

## 명령어

- `npm run dev`: 개발 서버
- `npm run test`: 테스트 1회 실행
- `npm run build`: 타입 검사 + 프로덕션 빌드
- `npm run preview`: 빌드 결과 확인

## 폴더 구조

```
src/
  main.ts        Phaser 설정, 씬 등록
  config/        balance.ts (모든 게임 수치)
  core/          게임 규칙. Phaser를 import하지 않는 순수 TypeScript
  scenes/        Boot, Title, Game, Result, Ranking
  ui/            HUD, 제작 창, 버튼
  services/      ranking.ts, storage.ts
tests/           core 테스트
supabase/        SQL 마이그레이션, Edge Function
```

## 코딩 규칙

- 게임 규칙(채굴, 내구도, 제작, 전투, 점수)은 `src/core`에, 화면 표시는 `src/scenes`와 `src/ui`에 둔다.
- 수치는 `src/config/balance.ts`에만 둔다. 다른 파일에 숫자를 직접 쓰지 않는다.
- 난수는 시드를 받을 수 있게 만들어 테스트에서 결과를 재현한다.
- 화면 문구는 한국어, 코드 식별자는 영어, 주석은 한국어로 쓴다.
- 이미지는 Phaser Graphics로 그린 단순 도형으로 시작한다. 저작권이 불분명한 이미지나 소리를 추가하지 않는다.

## 입력과 화면

- 세로 화면 기준 해상도 360×640, 비율을 유지하며 확대한다. PC에서는 가운데에 표시한다.
- Pointer 이벤트로 터치와 클릭을 함께 처리한다. 누르고 있는 것은 연타로 세지 않는다.
- 초당 15회를 넘는 입력은 무시한다.
- 연타 중 화면 확대, 스크롤, 텍스트 선택이 일어나지 않게 한다.
- 버튼은 최소 44×44px. 버튼을 누른 입력이 채굴로 처리되면 안 된다.

## 보안

- `.env`와 Supabase secret/service_role 키는 절대 커밋하거나 클라이언트 코드에 넣지 않는다.
- 클라이언트에는 공개용(publishable/anon) 키만 쓴다.
- 랭킹 테이블은 RLS를 켜고, 클라이언트의 직접 INSERT/UPDATE/DELETE를 막는다.

## 사용자와 작업 환경

- 사용자는 개발 비전공자이며 클로드 데스크톱 앱의 Code 탭을 쓴다. 터미널 명령을 직접 치라고 하지 말고 대신 실행한다.
- 화면이 바뀌면 개발 서버를 실행해 앱 안의 브라우저 창에 띄우고, 화면과 콘솔 오류를 확인한다.
- 모바일 크기(360×640)와 PC 크기에서 모두 확인한다.
- 프로그램 설치나 외부 사이트 설정은 이유를 설명하고 허락을 받은 뒤 진행한다.
- 비밀번호, 토큰, 비밀 키를 채팅에 입력하라고 하지 않는다.

## 작업 방식

- 요청받은 단계만 구현한다. 다음 단계 기능을 미리 만들지 않는다.
- 단계가 끝나면 `npm run test`와 `npm run build`를 통과시킨 뒤, 바뀐 점과 직접 확인할 방법을 쉬운 한국어로 알려준다.
- 기획서에 없는 규칙이 필요하면 임의로 정하지 말고 질문한다.
- 수치를 바꾸면 `GAME_DESIGN.md`와 `balance.ts`를 함께 고친다.
- 커밋 메시지는 `feat: 곡괭이 내구도 추가`처럼 쓴다. push는 요청받았을 때만 한다.
