// Pyodide를 Web Worker 안에서 실행한다. 메인 화면은 이 워커를 언제든 종료할 수 있어서
// 무한 반복이 들어와도 게임이 멈추지 않는다.

const HARNESS = String.raw`
import sys, io, json, traceback

def __pimf_run(code, stdin, entry, args_json):
    out = io.StringIO()
    saved = (sys.stdin, sys.stdout, sys.stderr)
    sys.stdin, sys.stdout, sys.stderr = io.StringIO(stdin), out, out
    scope = {"__name__": "__main__"}
    result, error = None, None
    try:
        exec(compile(code, "<주문서>", "exec"), scope)
        if entry:
            fn = scope.get(entry)
            if not callable(fn):
                raise NameError(f"함수 '{entry}'를 찾을 수 없어요. 이름을 확인하세요.")
            result = fn(*json.loads(args_json))
    except SystemExit as e:
        if e.code not in (None, 0):
            error = f"SystemExit: {e.code}"
    except BaseException as e:
        tb = e.__traceback__.tb_next if e.__traceback__ else None
        error = "".join(traceback.format_exception(type(e), e, tb)).strip()
    finally:
        sys.stdin, sys.stdout, sys.stderr = saved
    try:
        result_json = json.dumps(result, ensure_ascii=False)
    except Exception:
        result_json = json.dumps(repr(result), ensure_ascii=False)
    return json.dumps({"stdout": out.getvalue(), "error": error, "result": result_json}, ensure_ascii=False)
`;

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
      const pyodide = await mod.loadPyodide({ indexURL: msg.indexURL });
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
