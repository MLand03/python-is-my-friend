import chapter01 from '../content/problems/chapter01.json';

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

export const chapters: Chapter[] = [chapter01 as Chapter];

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
