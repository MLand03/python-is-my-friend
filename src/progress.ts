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
  /** 업적을 얻은 날 (id → 'YYYY-MM-DD') */
  achievedAt?: Record<string, string>;
  /** 업적용 누적 통계 (achievements.ts) */
  stats?: import('./achievements').Stats;
  /** 별똥별 러시 최고 점수 */
  rushBest?: number;
  /** 오늘(로컬 날짜) 새로 모은 별 */
  today?: { date: string; stars: number };
  /** 마지막으로 들어간 스테이지 (지도의 책갈피) */
  lastStage?: string;
  /** 전시실에서 이미 본 업적 id (새로 얻은 것 표시용) */
  seenTrophies?: string[];
  /** 며칠 연속으로 의뢰를 완수했는지 (서고의 촛불) */
  streak?: { last: string; days: number };
  /** 층마다 숨겨진 쪽지 중 찾은 층 번호 */
  notesFound?: number[];
  /** 서고에 처음 온 날 (YYYY-MM-DD, 로컬). 기념일 인사용 */
  firstDay?: string;
  /** 마지막으로 서고를 연 때 (ms) */
  lastVisit?: number;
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
/** 이번에 열기 전, 지난번에 서고를 연 때 (처음이면 undefined) */
export const previousVisit = progress.lastVisit;
progress.lastVisit = Date.now();
{
  const d = new Date();
  progress.firstDay ??= `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* 저장 못 해도 게임은 계속 */
  }
}

/** 서고에 온 지 며칠째인지 (첫날이 1일째) */
export function daysInLibrary(at = new Date()): number {
  const [y, m, d] = (progress.firstDay ?? '').split('-').map(Number);
  if (!y) return 1;
  const a = Date.UTC(y, m - 1, d);
  const b = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}

export function saveProgress() {
  localStorage.setItem(KEY, JSON.stringify(progress));
}

/** 의뢰를 완수한 날을 이어 센다. 오늘 처음 이어졌으면 새 연속 일수를 돌려준다. */
function touchStreak(): number {
  const d = todayKey();
  const s = progress.streak;
  if (s?.last === d) return 0;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const days = s?.last === todayKey(y) ? s.days + 1 : 1;
  progress.streak = { last: d, days };
  return days;
}

/** 지금 이어지고 있는 연속 일수 (어제나 오늘 완수했으면 유효) */
export function streakDays(): { days: number; today: boolean } {
  const s = progress.streak;
  if (!s) return { days: 0, today: false };
  if (s.last === todayKey()) return { days: s.days, today: true };
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return s.last === todayKey(y) ? { days: s.days, today: false } : { days: 0, today: false };
}

/** 방금 이어진 연속 일수 (결과 화면 알림용, 읽으면 비운다) */
let streakJustNow = 0;
export function takeStreakNews(): number {
  const n = streakJustNow;
  streakJustNow = 0;
  return n;
}

export function recordStage(stageId: string, stars: number, score: number, wrongIds: string[]) {
  if (stars > 0) streakJustNow = touchStreak();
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
