export type StageType = 'blank' | 'predict' | 'block' | 'full' | 'debug';

export interface TestCase {
  stdin?: string;
  args?: unknown[];
  expected: unknown;
}

export interface Problem {
  id: string;
  prompt: string;
  code?: string;
  starter?: string;
  choices?: string[];
  entry?: string;
  bugLines?: number[];
  tests: TestCase[];
  hints: string[];
  solution: string;
  explain: string;
  /** 별똥별 러시처럼 여러 유형이 섞인 스테이지에서만 쓰는 문제별 유형 */
  type?: StageType;
}

export interface Stage {
  id: string;
  type: StageType;
  timeLimitSec: number;
  problems: Problem[];
}

export interface Chapter {
  chapter: number;
  title: string;
  floorName: string;
  stages: Stage[];
}

// content/problems/chapterNN.json 파일을 모두 불러와 챕터 번호 순으로 정렬한다.
// 새 챕터는 JSON 파일만 추가하면 자동으로 탑의 새 층이 된다.
const files = import.meta.glob<Chapter>('../content/problems/chapter*.json', { eager: true, import: 'default' });
export const chapters: Chapter[] = Object.values(files).sort((a, b) => a.chapter - b.chapter);

export interface ProblemRef {
  chapter: Chapter;
  stage: Stage;
  problem: Problem;
}

/** 문제 id로 문제와 그 문제가 속한 챕터/스테이지를 찾는다. */
export function findProblem(id: string): ProblemRef | undefined {
  for (const chapter of chapters)
    for (const stage of chapter.stages)
      for (const problem of stage.problems) if (problem.id === id) return { chapter, stage, problem };
  return undefined;
}

/** 스테이지가 속한 챕터와 다음 스테이지(챕터 끝이면 다음 챕터의 첫 스테이지)를 찾는다. */
export function nextStageOf(stage: Stage): { chapter: Chapter; stage: Stage } | undefined {
  for (let c = 0; c < chapters.length; c++) {
    const i = chapters[c].stages.indexOf(stage);
    if (i < 0) continue;
    if (i + 1 < chapters[c].stages.length) return { chapter: chapters[c], stage: chapters[c].stages[i + 1] };
    if (c + 1 < chapters.length) return { chapter: chapters[c + 1], stage: chapters[c + 1].stages[0] };
    return undefined;
  }
  return undefined;
}

export const TYPE_LABEL: Record<StageType, string> = {
  blank: '빈칸 채우기',
  predict: '결과 예측',
  block: '블럭 작성',
  full: '전체 작성',
  debug: '디버깅',
};

export const TYPE_GUIDE: Record<StageType, string> = {
  blank: '주문서의 빈칸에 알맞은 코드를 채워 넣으세요.',
  predict: '주문을 읽고 수정구슬에 나타날 결과를 맞히세요.',
  block: '주문의 핵심 블럭을 직접 작성하세요.',
  full: '빈 주문서에 처음부터 끝까지 주문을 작성하세요.',
  debug: '저주받은 줄을 찾아 지목한 뒤, 고쳐서 다시 시전하세요.',
};

/** 별똥별 러시: 깨운 스테이지의 빈칸·예측 문제 중 무작위 n개 (유형이 섞여 있다) */
export function buildRush(isCleared: (stageId: string) => boolean, n = 10): Stage | null {
  const pool: Problem[] = [];
  for (const c of chapters)
    for (const st of c.stages)
      if ((st.type === 'blank' || st.type === 'predict') && isCleared(st.id))
        for (const p of st.problems) pool.push({ ...p, type: st.type });
  if (pool.length < 4) return null;
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return { id: 'rush', type: pool[0].type!, timeLimitSec: 35, problems: pool.slice(0, n) };
}
