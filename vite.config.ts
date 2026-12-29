import { defineConfig } from 'vite';

/** GitHub Pages 주소가 https://아이디.github.io/THE_MINER/ 라서 저장소 이름과 같아야 한다 */
const PAGES_BASE = '/THE_MINER/';

export default defineConfig(({ command, isPreview }) => ({
  // 개발 서버는 http://localhost:5173/ 그대로 쓴다
  base: command === 'build' || isPreview ? PAGES_BASE : '/',
}));
