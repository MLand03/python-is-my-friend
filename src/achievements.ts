// 업적과 칭호. 진행도(progress)와 누적 통계(progress.stats)만 보고 판정한다.
import { chapters, type StageType } from './content';
import { progress, saveProgress, chapterStars } from './progress';
import { sfx } from './audio';
import { escapeHtml } from './md';
import { sparkle } from './stars';
import { LETTER_AT, GIFT_AT, GIFTS } from './lore';

export interface Stats {
  clears: number;
  perfects: number;
  bestCombo: number;
  conquered: number;
  clutch: number;
  practiceClears: number;
  byType: Partial<Record<StageType, number>>;
  nightOwl: number;
  /** 의뢰인 이름 → 도운 횟수 */
  helped?: Record<string, number>;
  /** 붙잡은 별똥별 수 */
  wishes?: number;
}

export function stats(): Stats {
  progress.stats ??= { clears: 0, perfects: 0, bestCombo: 0, conquered: 0, clutch: 0, practiceClears: 0, byType: {}, nightOwl: 0 };
  return progress.stats;
}

interface Achievement {
  id: string;
  icon: string;
  name: string;
  desc: string;
  done(): boolean;
  /** 아직이면 얼마나 왔는지 [지금, 목표] (잴 수 있는 업적만) */
  prog?: () => [number, number];
}

const totalStars = () => chapters.reduce((s, c) => s + chapterStars(c), 0);
const maxStars = () => chapters.reduce((s, c) => s + c.stages.length * 3, 0);
const floorsCleared = () => chapters.filter((c) => c.stages.every((s) => (progress.stars[s.id] ?? 0) > 0)).length;
const notes = () => (progress.notesFound ?? []).length;
const perfectFloor = () => chapters.some((c) => c.stages.every((s) => (progress.stars[s.id] ?? 0) >= 3));

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-star', icon: '✦', name: '첫 별빛', desc: '처음으로 별을 얻었다', done: () => totalStars() > 0 },
  { id: 'three-star', icon: '★', name: '완벽한 주문', desc: '스테이지를 별 3개로 클리어', done: () => stats().perfects > 0 },
  { id: 'combo-4', icon: '⚡', name: '연쇄 시전', desc: '콤보 4 달성', done: () => stats().bestCombo >= 4, prog: () => [stats().bestCombo, 4] },
  { id: 'combo-6', icon: '🌪', name: '폭풍 시전', desc: '콤보 6 달성 (배율 ×2)', done: () => stats().bestCombo >= 6, prog: () => [stats().bestCombo, 6] },
  { id: 'clutch', icon: '💦', name: '아슬아슬', desc: '그림자 결정 5개를 안고 클리어', done: () => stats().clutch > 0 },
  { id: 'conquer-1', icon: '📜', name: '다시 일어서기', desc: '오답 노트의 의뢰를 처음 극복', done: () => stats().conquered >= 1 },
  { id: 'conquer-10', icon: '🗡', name: '그림자 사냥꾼', desc: '오답 노트 의뢰 10개 극복', done: () => stats().conquered >= 10, prog: () => [stats().conquered, 10] },
  { id: 'debug-5', icon: '🔮', name: '저주 해제사', desc: '디버깅 스테이지 5개 클리어', done: () => (stats().byType.debug ?? 0) >= 5, prog: () => [stats().byType.debug ?? 0, 5] },
  { id: 'predict-5', icon: '👁', name: '예언자', desc: '결과 예측 스테이지 5개 클리어', done: () => (stats().byType.predict ?? 0) >= 5, prog: () => [stats().byType.predict ?? 0, 5] },
  { id: 'full-5', icon: '📖', name: '백지의 주문서', desc: '전체 작성 스테이지 5개 클리어', done: () => (stats().byType.full ?? 0) >= 5, prog: () => [stats().byType.full ?? 0, 5] },
  { id: 'practice', icon: '🕯', name: '연습은 배신하지 않는다', desc: '연습 모드로 스테이지 클리어', done: () => stats().practiceClears > 0 },
  { id: 'friends-all', icon: '🤝', name: '모두의 친구', desc: '서고의 친구 8명을 모두 만나기', done: () => Object.values(stats().helped ?? {}).filter((n) => n > 0).length >= 8, prog: () => [Object.values(stats().helped ?? {}).filter((n) => n > 0).length, 8] },
  { id: 'friend-best', icon: '💞', name: '서고의 단짝', desc: '한 의뢰인을 30번 돕기', done: () => Object.values(stats().helped ?? {}).some((n) => n >= 30), prog: () => [Math.max(0, ...Object.values(stats().helped ?? {})), 30] },
  { id: 'wish', icon: '🌠', name: '별똥별에 소원을', desc: '하늘을 가르는 별똥별을 붙잡기', done: () => (stats().wishes ?? 0) > 0 },
  { id: 'notes-5', icon: '🗒', name: '쪽지 탐정', desc: '지도에 숨은 쪽지 5장 찾기', done: () => notes() >= 5, prog: () => [notes(), 5] },
  { id: 'notes-all', icon: '🧭', name: '서고의 탐험가', desc: '모든 층의 숨은 쪽지 찾기', done: () => notes() >= chapters.length, prog: () => [notes(), chapters.length] },
  { id: 'night-owl', icon: '🦉', name: '올빼미 견습생', desc: '새벽(0~5시)에 스테이지 클리어', done: () => stats().nightOwl > 0 },
  { id: 'floor-1', icon: '🏛', name: '첫 층 정복', desc: '한 층의 모든 별을 깨움', done: () => floorsCleared() >= 1 },
  { id: 'floor-4', icon: '🗼', name: '탑의 중턱', desc: '4개 층 정복', done: () => floorsCleared() >= 4, prog: () => [floorsCleared(), 4] },
  { id: 'floor-8', icon: '🌌', name: '구름 위의 서고', desc: '8개 층 정복', done: () => floorsCleared() >= 8, prog: () => [floorsCleared(), 8] },
  { id: 'floor-all', icon: '👑', name: '탑의 꼭대기', desc: '모든 층 정복', done: () => floorsCleared() >= chapters.length, prog: () => [floorsCleared(), chapters.length] },
  { id: 'perfect-floor', icon: '💎', name: '흠 없는 층', desc: '한 층의 모든 스테이지를 별 3개로', done: perfectFloor },
  { id: 'stars-50', icon: '🌠', name: '별 50개', desc: '별 50개 모으기', done: () => totalStars() >= 50, prog: () => [totalStars(), 50] },
  { id: 'stars-200', icon: '🌟', name: '별 200개', desc: '별 200개 모으기', done: () => totalStars() >= 200, prog: () => [totalStars(), 200] },
  { id: 'stars-all', icon: '☀', name: '별의 주인', desc: '모든 별 모으기', done: () => totalStars() >= maxStars(), prog: () => [totalStars(), maxStars()] },
];

const TITLES: [number, string][] = [
  [0, '견습생'],
  [15, '별지기'],
  [60, '주문술사'],
  [150, '대마도사'],
  [300, '아스트라의 현자'],
];

/** 칭호 단계. 마지막 두 단계는 실제로 모을 수 있는 별 수에 맞춘다(현자 = 90%, 별의 주인 = 전부). */
function titleSteps(): [number, string][] {
  const max = maxStars();
  const steps = TITLES.map(([n, name]) => [name === '아스트라의 현자' ? Math.min(n, Math.floor(max * 0.9)) : n, name] as [number, string]);
  if (max > 0) steps.push([max, '별의 주인']);
  return steps;
}

export function currentTitle(): { name: string; next?: { name: string; need: number }; from: number; to?: number; have: number } {
  const t = totalStars();
  const steps = titleSteps();
  let i = 0;
  while (i + 1 < steps.length && t >= steps[i + 1][0]) i++;
  const nx = steps[i + 1];
  return { name: steps[i][1], next: nx ? { name: nx[1], need: nx[0] - t } : undefined, from: steps[i][0], to: nx?.[0], have: t };
}

export function unlocked(): Set<string> {
  return new Set(progress.achievements ?? []);
}

/** 얻었지만 전시실에서 아직 못 본 업적 수 */
export function unseenTrophies(): number {
  const seen = new Set(progress.seenTrophies ?? []);
  return [...unlocked()].filter((id) => !seen.has(id)).length;
}

/** 새로 달성한 업적을 저장하고 알림을 띄운다. */
export function checkAchievements(): Achievement[] {
  const have = unlocked();
  const fresh = ACHIEVEMENTS.filter((a) => !have.has(a.id) && a.done());
  if (!fresh.length) return [];
  progress.achievements = [...have, ...fresh.map((a) => a.id)];
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  progress.achievedAt = { ...(progress.achievedAt ?? {}) };
  fresh.forEach((a) => (progress.achievedAt![a.id] = day));
  saveProgress();
  fresh.forEach((a, i) => setTimeout(() => toast(a), 900 + i * 1100));
  return fresh;
}

export interface OutcomeForStats {
  cleared: boolean;
  stars: number;
  maxCombo: number;
  shadow: number;
  type: StageType;
  practice: boolean;
}

export function recordOutcomeStats(o: OutcomeForStats) {
  const s = stats();
  s.bestCombo = Math.max(s.bestCombo, o.maxCombo);
  if (o.cleared) {
    s.clears++;
    s.byType[o.type] = (s.byType[o.type] ?? 0) + 1;
    if (o.stars >= 3) s.perfects++;
    if (o.shadow >= 5) s.clutch++;
    if (o.practice) s.practiceClears++;
    const h = new Date().getHours();
    if (h < 5) s.nightOwl++;
  }
  saveProgress();
}

export function recordConquered(n: number) {
  if (n <= 0) return;
  stats().conquered += n;
  saveProgress();
}

function toast(a: Achievement) {
  showToast(a.icon, '업적 달성', a.name, a.desc);
}

/** 화면 위쪽에 잠깐 떠오르는 알림 카드 (업적, 친밀도 등) */
let toastFree = 0;
export function showToast(icon: string, label: string, name: string, desc: string, cls = '') {
  // 휴대폰에선 알림이 화면 위를 다 덮지 않도록 한 장씩 차례로 보여 준다
  if (innerWidth <= 640) {
    const now = performance.now();
    const at = Math.max(now, toastFree);
    toastFree = at + 2650;
    if (at > now) {
      setTimeout(() => popToast(icon, label, name, desc, cls, 2000), at - now);
      return;
    }
    return popToast(icon, label, name, desc, cls, 2000);
  }
  popToast(icon, label, name, desc, cls, 3600);
}

function popToast(icon: string, label: string, name: string, desc: string, cls: string, life: number) {
  let host = document.querySelector<HTMLElement>('.ach-toasts');
  if (!host) {
    host = document.createElement('div');
    host.className = 'ach-toasts';
    host.setAttribute('role', 'status');
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = `ach-toast ${cls}`.trim();
  el.innerHTML = `<span class="ach-icon">${icon}</span><div><small>${escapeHtml(label)}</small><b>${escapeHtml(name)}</b><em>${escapeHtml(desc)}</em></div>`;
  host.appendChild(el);
  sfx.achieve();
  // 아이콘 자리에서 반짝이가 흩어진다
  requestAnimationFrame(() => {
    const r = el.querySelector('.ach-icon')?.getBoundingClientRect();
    if (r) setTimeout(() => { for (let k = 0; k < 8; k++) sparkle(r.left + r.width / 2 + (Math.random() - 0.5) * 30, r.top + r.height / 2 + (Math.random() - 0.5) * 30); }, 250);
  });
  setTimeout(() => el.classList.add('out'), life);
  setTimeout(() => el.remove(), life + 600);
}

/** 의뢰인을 도운 횟수를 올리고, 친밀도가 오르는 순간(10번, 30번)엔 알림을 띄운다. */
export function recordHelped(who: { icon: string; name: string; thanks: string }) {
  const hp = (stats().helped ??= {});
  const n = (hp[who.name] = (hp[who.name] ?? 0) + 1);
  saveProgress();
  checkAchievements();
  if (n === 10) showToast(who.icon, '친밀도 ♥♥', `${who.name}${wa(who.name)} 더 가까워졌어요`, who.thanks, 'friend-toast');
  if (n === LETTER_AT[0] || n === LETTER_AT[1]) setTimeout(() => showToast('📮', '편지가 도착했어요', `${who.name}의 편지`, '업적 전시실의 서고의 친구들에서 읽을 수 있어요.', 'letter-toast'), 1200);
  if (n === GIFT_AT && GIFTS[who.icon]) {
    const [gi, gname, gdesc] = GIFTS[who.icon];
    setTimeout(() => showToast(gi, `${who.name}의 선물`, gname, gdesc, 'gift-toast'), 1600);
  }
  if (n === 30) showToast(who.icon, '친밀도 ♥♥♥ · 단짝', `${who.name}${wa(who.name)} 단짝이 되었어요`, '업적 전시실의 서고의 친구들에서 볼 수 있어요.', 'friend-toast');
}

/** 받침이 있으면 '과', 없으면 '와' */
function wa(word: string) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 ? '과' : '와';
}
