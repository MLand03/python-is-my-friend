// 문제 데이터 검증기: content/problems/*.json 의 모든 문제를 실제 파이썬(Pyodide)으로 돌려 본다.
//  - 형식 검사 (필수 필드, id 중복, 유형별 필드)
//  - 모범 답안이 모든 테스트를 통과하는지
//  - predict: 코드를 실제로 실행한 출력이 정답과 같은지, 보기 안에 정답이 있는지
//  - blank: 모범 답안이 빈칸만 채운 코드인지
//  - debug: 저주받은 코드는 테스트에 실패하고, 고친 줄이 bugLines 와 일치하는지
// 사용법: npm run check:content
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPyodide } from 'pyodide';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'content/problems');
const HARNESS = readFileSync(join(ROOT, 'src/grader/harness.py'), 'utf8');
const TYPES = ['blank', 'predict', 'block', 'full', 'debug'];

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);

const normalize = (t) =>
  String(t)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trim();

const py = await loadPyodide({ indexURL: join(ROOT, 'node_modules/pyodide') + '/' });
py.runPython(HARNESS);
const pyRun = py.globals.get('__pimf_run');
function run(code, stdin = '', entry = null, args = []) {
  const r = JSON.parse(pyRun(code, stdin, entry, JSON.stringify(args)));
  return { stdout: r.stdout, error: r.error, result: JSON.parse(r.result) };
}

// 게임 채점기(src/grader/grader.ts)와 같은 규칙: 딕셔너리 키 순서는 무시
const canon = (v) =>
  Array.isArray(v)
    ? v.map(canon)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])]))
      : v;
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/** 코드가 문제의 모든 테스트를 통과하는지. 실패한 첫 이유를 돌려준다(통과면 null). */
function check(type, p, code) {
  for (const [i, t] of p.tests.entries()) {
    if (type === 'block') {
      const r = run(code, '', p.entry, t.args ?? []);
      if (r.error) return `테스트 ${i + 1} 오류: ${r.error.split('\n').pop()}`;
      if (!same(r.result, t.expected))
        return `테스트 ${i + 1} 반환값 ${JSON.stringify(r.result)} ≠ 기대 ${JSON.stringify(t.expected)}`;
    } else {
      const r = run(code, t.stdin ?? '');
      if (r.error) return `테스트 ${i + 1} 오류: ${r.error.split('\n').pop()}`;
      if (normalize(r.stdout) !== normalize(t.expected))
        return `테스트 ${i + 1} 출력 ${JSON.stringify(normalize(r.stdout))} ≠ 기대 ${JSON.stringify(normalize(t.expected))}`;
    }
  }
  return null;
}

const files = readdirSync(DIR).filter((f) => /^chapter\d+\.json$/.test(f)).sort();
const seenIds = new Set();
const seenChapters = new Set();
let problemCount = 0;

for (const file of files) {
  let data;
  try {
    data = JSON.parse(readFileSync(join(DIR, file), 'utf8'));
  } catch (e) {
    fail(file, `JSON 파싱 실패: ${e.message}`);
    continue;
  }
  if (typeof data.chapter !== 'number') fail(file, 'chapter 번호가 없음');
  if (seenChapters.has(data.chapter)) fail(file, `chapter ${data.chapter} 중복`);
  seenChapters.add(data.chapter);
  if (!data.title || !data.floorName) fail(file, 'title/floorName 누락');
  if (!Array.isArray(data.stages) || data.stages.length === 0) fail(file, 'stages 비어 있음');

  for (const stage of data.stages ?? []) {
    const sw = `${file} ${stage.id}`;
    if (seenIds.has(stage.id)) fail(sw, '스테이지 id 중복');
    seenIds.add(stage.id);
    if (!TYPES.includes(stage.type)) fail(sw, `알 수 없는 유형 ${stage.type}`);
    if (!(stage.timeLimitSec > 0)) fail(sw, 'timeLimitSec 누락');
    if (!stage.problems?.length) fail(sw, '문제 없음');

    for (const p of stage.problems ?? []) {
      problemCount++;
      const w = `${file} ${p.id}`;
      if (seenIds.has(p.id)) fail(w, '문제 id 중복');
      seenIds.add(p.id);
      if (!p.id?.startsWith(`${stage.id}-`)) fail(w, `id는 '${stage.id}-' 로 시작해야 함`);
      for (const k of ['prompt', 'solution', 'explain']) if (typeof p[k] !== 'string' || !p[k].trim()) fail(w, `${k} 누락`);
      if (!Array.isArray(p.hints) || p.hints.length < 1 || p.hints.length > 3) fail(w, 'hints는 1~3개');
      if (!Array.isArray(p.tests) || p.tests.length === 0) {
        fail(w, 'tests 없음');
        continue;
      }

      try {
        switch (stage.type) {
          case 'blank': {
            if (!p.code?.includes('___')) {
              fail(w, 'code에 ___ 빈칸이 없음');
              break;
            }
            const esc = p.code.split('___').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
            if (!new RegExp(`^${esc.join('(.+?)')}$`, 's').test(p.solution)) fail(w, '모범 답안이 빈칸만 채운 코드가 아님');
            const why = check('blank', p, p.solution);
            if (why) fail(w, `모범 답안 실패 – ${why}`);
            break;
          }
          case 'predict': {
            if (!p.code) fail(w, 'code 누락');
            const r = run(p.code ?? '', p.tests[0].stdin ?? '');
            const expected = normalize(p.tests[0].expected);
            const actual = r.error ? `에러` : normalize(r.stdout);
            if (actual !== expected) fail(w, `실제 출력 ${JSON.stringify(actual)} ≠ 정답 ${JSON.stringify(expected)}`);
            if (normalize(p.solution) !== expected) fail(w, 'solution과 정답(tests[0].expected)이 다름');
            if (p.choices) {
              const norm = p.choices.map(normalize);
              if (!norm.includes(expected)) fail(w, '보기 안에 정답이 없음');
              if (new Set(norm).size !== norm.length) fail(w, '보기가 중복됨');
            }
            break;
          }
          case 'block': {
            if (!p.entry) fail(w, 'entry 누락');
            if (typeof p.starter !== 'string') fail(w, 'starter 누락');
            const why = check('block', p, p.solution);
            if (why) fail(w, `모범 답안 실패 – ${why}`);
            break;
          }
          case 'full': {
            const why = check('full', p, p.solution);
            if (why) fail(w, `모범 답안 실패 – ${why}`);
            break;
          }
          case 'debug': {
            const lines = (p.code ?? '').split('\n');
            const bug = p.bugLines ?? [];
            if (!bug.length) fail(w, 'bugLines 누락');
            if (bug.some((n) => n < 1 || n > lines.length)) fail(w, 'bugLines 범위 밖');
            if (!check('debug', p, p.code ?? '')) fail(w, '저주받은 코드가 테스트를 통과해 버림 (버그가 아님)');
            const why = check('debug', p, p.solution);
            if (why) fail(w, `모범 답안 실패 – ${why}`);
            const sol = p.solution.split('\n');
            if (sol.length === lines.length) {
              const diff = lines.map((l, i) => (l !== sol[i] ? i + 1 : 0)).filter(Boolean);
              if (diff.join() !== [...bug].sort((a, b) => a - b).join())
                fail(w, `고친 줄 [${diff}] ≠ bugLines [${bug}]`);
            }
            break;
          }
        }
      } catch (e) {
        fail(w, `검사 중 예외: ${e.message}`);
      }
    }
  }
}

if (errors.length) {
  console.error(`✗ 문제 검증 실패 (${errors.length}건)`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log(`✦ ${files.length}개 챕터, 문제 ${problemCount}개 모두 통과`);
