// 진행도는 로컬에 저장한다 (서버 없음).
const KEY = 'astra.progress.v1';

export interface Progress {
  stars: Record<string, number>;
  best: Record<string, number>;
  wrong: string[];
  practice: boolean;
}

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { stars: {}, best: {}, wrong: [], practice: false, ...JSON.parse(raw) };
  } catch {
    /* 저장 데이터가 깨졌으면 새로 시작 */
  }
  return { stars: {}, best: {}, wrong: [], practice: false };
}

export const progress: Progress = load();

export function saveProgress() {
  localStorage.setItem(KEY, JSON.stringify(progress));
}

export function recordStage(stageId: string, stars: number, score: number, wrongIds: string[]) {
  progress.stars[stageId] = Math.max(progress.stars[stageId] ?? 0, stars);
  progress.best[stageId] = Math.max(progress.best[stageId] ?? 0, score);
  progress.wrong = Array.from(new Set([...progress.wrong, ...wrongIds]));
  saveProgress();
}
