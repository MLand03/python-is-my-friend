import { defineConfig } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';

// Pyodide 실행 파일을 /pyodide/ 경로로 복사해서 오프라인에서도 파이썬이 돌아가게 한다.
const PYODIDE_FILES = [
  'pyodide.mjs',
  'pyodide.asm.mjs',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pyodide-lock.json',
].map((f) => `node_modules/pyodide/${f}`);

export default defineConfig({
  base: './',
  plugins: [viteStaticCopy({ targets: [{ src: PYODIDE_FILES, dest: 'pyodide', rename: { stripBase: true } }] })],
  optimizeDeps: { exclude: ['pyodide'] },
  worker: { format: 'es' },
  build: { target: 'es2022' },
});
