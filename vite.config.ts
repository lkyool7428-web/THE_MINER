import { defineConfig, loadEnv } from 'vite';

/** GitHub Pages 주소가 https://아이디.github.io/THE_MINER/ 라서 저장소 이름과 같아야 한다 */
const PAGES_BASE = '/THE_MINER/';

/** VITE_로 시작하는 값은 게임 파일에 그대로 들어가 공개되므로, 비밀 키면 실행을 멈춘다 */
function assertPublicKey(key: string): void {
  let role = '';
  try {
    // 예전 방식(JWT)의 키는 가운데 부분에 역할이 적혀 있다
    role = (JSON.parse(atob(key.split('.')[1] ?? '')) as { role?: string }).role ?? '';
  } catch {
    // JWT가 아니면 앞 글자만 확인하면 된다
  }
  if (key.startsWith('sb_secret_') || role === 'service_role') {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY에 비밀 키가 들어 있습니다. sb_publishable_로 시작하는 공개용 키로 바꾸고, 노출된 비밀 키는 Supabase에서 폐기하세요.',
    );
  }
}

export default defineConfig(({ command, isPreview, mode }) => {
  assertPublicKey((loadEnv(mode, '.', 'VITE_')['VITE_SUPABASE_PUBLISHABLE_KEY'] ?? '').trim());
  return {
    // 개발 서버는 http://localhost:5173/ 그대로 쓴다
    base: command === 'build' || isPreview ? PAGES_BASE : '/',
  };
});
