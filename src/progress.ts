import { chapters, type Chapter } from './content';

// 진행도는 로컬에 저장한다 (서버 없음).
const KEY = 'astra.progress.v1';

export interface Progress {
  stars: Record<string, number>;
  best: Record<string, number>;
  wrong: string[];
  practice: boolean;
  /** 마지막으로 본 챕터 번호 */
  lastChapter?: number;
  /** 이미 본 안내 (intro, type:blank 등) */
  seen?: string[];
  /** 달성한 업적 id */
  achievements?: string[];
  /** 업적용 누적 통계 (achievements.ts) */
  stats?: import('./achievements').Stats;
  /** 별똥별 러시 최고 점수 */
  rushBest?: number;
  /** 오늘(로컬 날짜) 새로 모은 별 */
  today?: { date: string; stars: number };
  /** 마지막으로 들어간 스테이지 (지도의 책갈피) */
  lastStage?: string;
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
  const gain = Math.max(0, stars - (progress.stars[stageId] ?? 0));
  if (gain) {
    const d = todayKey();
    progress.today = progress.today?.date === d ? { date: d, stars: progress.today.stars + gain } : { date: d, stars: gain };
  }
  progress.stars[stageId] = Math.max(progress.stars[stageId] ?? 0, stars);
  progress.best[stageId] = Math.max(progress.best[stageId] ?? 0, score);
  progress.wrong = Array.from(new Set([...progress.wrong, ...wrongIds]));
  saveProgress();
}

// ---------- 해금 규칙 ----------
// 0장과 1장은 처음부터 열려 있다(파이썬을 조금 아는 사람은 1장부터 시작 가능).
// 그 다음 장은 앞 장의 마지막 스테이지를 깨면 열린다. 이미 별을 얻은 장은 항상 열린 상태로 본다.
export function chapterStars(ch: Chapter): number {
  return ch.stages.reduce((sum, s) => sum + (progress.stars[s.id] ?? 0), 0);
}

export function isChapterUnlocked(index: number): boolean {
  if (index <= 1) return true;
  const ch = chapters[index];
  if (ch.stages.some((s) => (progress.stars[s.id] ?? 0) > 0)) return true;
  const prev = chapters[index - 1];
  return (progress.stars[prev.stages[prev.stages.length - 1].id] ?? 0) > 0;
}

export function isStageUnlocked(ch: Chapter, i: number): boolean {
  return i === 0 || (progress.stars[ch.stages[i - 1].id] ?? 0) > 0 || (progress.stars[ch.stages[i].id] ?? 0) > 0;
}

/** 처음 열 챕터: 마지막으로 본 챕터, 없으면 아직 다 못 깬 첫 챕터. */
export function defaultChapterIndex(): number {
  if (progress.lastChapter !== undefined) {
    const i = chapters.findIndex((c) => c.chapter === progress.lastChapter);
    if (i >= 0) return i;
  }
  const i = chapters.findIndex((c, ci) => isChapterUnlocked(ci) && c.stages.some((s) => !(progress.stars[s.id] > 0)));
  return i >= 0 ? i : 0;
}

function todayKey(at = new Date()) {
  return `${at.getFullYear()}-${at.getMonth() + 1}-${at.getDate()}`;
}

/** 오늘 새로 모은 별 수 (날짜가 바뀌었으면 0) */
export function starsToday(): number {
  return progress.today?.date === todayKey() ? progress.today.stars : 0;
}
