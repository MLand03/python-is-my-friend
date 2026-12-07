// Pyodide를 Web Worker 안에서 실행한다. 메인 화면은 이 워커를 언제든 종료할 수 있어서
// 무한 반복이 들어와도 게임이 멈추지 않는다.
import HARNESS from './harness.py?raw';

type RunFn = (code: string, stdin: string, entry: string | null, argsJson: string) => string;

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent) => void) | null;
  postMessage: (msg: unknown) => void;
};
let run: RunFn | null = null;

ctx.onmessage = async (e: MessageEvent) => {
  const msg = e.data;
  if (msg.type === 'init') {
    try {
      const mod = await import(/* @vite-ignore */ `${msg.indexURL}pyodide.mjs`);
      ctx.postMessage({ type: 'stage', step: 1 });
      const pyodide = await mod.loadPyodide({ indexURL: msg.indexURL });
      ctx.postMessage({ type: 'stage', step: 2 });
      pyodide.runPython(HARNESS);
      run = pyodide.globals.get('__pimf_run');
      ctx.postMessage({ type: 'ready' });
    } catch (err) {
      ctx.postMessage({ type: 'init-error', message: String(err) });
    }
    return;
  }
  if (msg.type === 'run' && run) {
    const raw = run(msg.code, msg.stdin ?? '', msg.entry ?? null, JSON.stringify(msg.args ?? []));
    const parsed = JSON.parse(raw);
    ctx.postMessage({
      type: 'result',
      id: msg.id,
      stdout: parsed.stdout,
      error: parsed.error,
      result: JSON.parse(parsed.result),
    });
  }
};
