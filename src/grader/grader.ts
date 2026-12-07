import type { Problem, StageType } from '../content';

export interface RunRequest {
  code: string;
  stdin?: string;
  entry?: string;
  args?: unknown[];
}

export interface RunResult {
  stdout: string;
  error: string | null;
  result?: unknown;
  timeout?: boolean;
}

export interface CaseReport {
  passed: boolean;
  expected: string;
  actual: string;
  error: string | null;
  timeout?: boolean;
}

export interface JudgeReport {
  passed: boolean;
  cases: CaseReport[];
}

const RUN_TIMEOUT_MS = 3000;

/** 파이썬 실행 엔진. 한 번에 하나씩 실행하고, 시간이 넘으면 워커를 새로 만든다. */
export class Grader {
  private worker!: Worker;
  private readyPromise!: Promise<void>;
  private resolvers = new Map<number, (r: RunResult) => void>();
  private nextId = 1;
  private queue: Promise<unknown> = Promise.resolve();

  constructor() {
    this.spawn();
  }

  get ready(): Promise<void> {
    return this.readyPromise;
  }

  /** 엔진 준비 단계 (0: 시작, 1: 모듈 도착, 2: 파이썬 깨어남, 3: 준비 끝) — 로딩 화면의 촛불에 쓴다 */
  step = 0;
  private stepListeners = new Set<(n: number) => void>();
  onStep(fn: (n: number) => void): () => void {
    this.stepListeners.add(fn);
    fn(this.step);
    return () => this.stepListeners.delete(fn);
  }
  private setStep(n: number) {
    this.step = n;
    this.stepListeners.forEach((f) => f(n));
  }

  private spawn() {
    if (this.stepListeners) this.setStep(0);
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.readyPromise = new Promise((resolve, reject) => {
      this.worker.onmessage = (e: MessageEvent) => {
        const msg = e.data;
        if (msg.type === 'stage') this.setStep(msg.step);
        else if (msg.type === 'ready') {
          this.setStep(3);
          resolve();
        }
        else if (msg.type === 'init-error') reject(new Error(msg.message));
        else if (msg.type === 'result') {
          this.resolvers.get(msg.id)?.(msg);
          this.resolvers.delete(msg.id);
        }
      };
    });
    const indexURL = new URL('pyodide/', document.baseURI).href;
    this.worker.postMessage({ type: 'init', indexURL });
  }

  run(req: RunRequest, timeoutMs = RUN_TIMEOUT_MS): Promise<RunResult> {
    const job = this.queue.then(() => this.runNow(req, timeoutMs));
    this.queue = job.catch(() => undefined);
    return job;
  }

  private async runNow(req: RunRequest, timeoutMs: number): Promise<RunResult> {
    await this.readyPromise;
    return new Promise((resolve) => {
      const id = this.nextId++;
      const timer = setTimeout(() => {
        this.resolvers.delete(id);
        this.worker.terminate();
        this.spawn();
        resolve({ stdout: '', error: '시간 초과: 주문이 끝나지 않아요. 무한 반복이 있는지 확인하세요.', timeout: true });
      }, timeoutMs);
      this.resolvers.set(id, (r) => {
        clearTimeout(timer);
        resolve(r);
      });
      this.worker.postMessage({ type: 'run', id, ...req });
    });
  }
}

export function normalize(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trim();
}

/** 딕셔너리 키 순서가 달라도 같은 값으로 본다 (예: {a:1,b:2} == {b:2,a:1}). */
export function canon(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canon);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((k) => [k, canon((value as Record<string, unknown>)[k])]),
    );
  return value;
}

export const sameValue = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

function show(value: unknown): string {
  return typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value);
}

/** 플레이어 코드를 문제의 모든 테스트로 채점한다. predict 유형은 실행 없이 문자열만 비교한다. */
export async function judge(grader: Grader, type: StageType, problem: Problem, answer: string): Promise<JudgeReport> {
  if (type === 'predict') {
    const expected = normalize(String(problem.tests[0].expected));
    const actual = normalize(answer);
    return { passed: actual === expected, cases: [{ passed: actual === expected, expected, actual, error: null }] };
  }

  const cases: CaseReport[] = [];
  for (const test of problem.tests) {
    if (type === 'block') {
      const r = await grader.run({ code: answer, entry: problem.entry, args: test.args ?? [] });
      const passed = !r.error && sameValue(r.result, test.expected);
      cases.push({
        passed,
        expected: show(test.expected),
        actual: r.error ? '' : show(r.result),
        error: r.error,
        timeout: r.timeout,
      });
    } else {
      const r = await grader.run({ code: answer, stdin: test.stdin ?? '' });
      const expected = normalize(String(test.expected));
      const actual = normalize(r.stdout);
      cases.push({ passed: !r.error && actual === expected, expected, actual, error: r.error, timeout: r.timeout });
    }
    if (cases[cases.length - 1].timeout) break;
  }
  return { passed: cases.every((c) => c.passed), cases };
}
