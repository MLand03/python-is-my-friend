// 파이썬 이스터에그: 주문서에 특별한 주문을 적으면 서고가 장난스럽게 반응한다 (의뢰마다 한 번씩)
import { showToast } from '../achievements';
import { sparkle } from '../stars';
import { sfx } from '../audio';
import { settings } from '../settings';

// The Zen of Python (Tim Peters)의 몇 구절을 서고 말투로 옮김
const ZEN = [
  '아름다움이 추함보다 낫다.',
  '명시적인 것이 암시적인 것보다 낫다.',
  '단순함이 복잡함보다 낫다.',
  '평평한 것이 중첩된 것보다 낫다.',
  '가독성은 중요하다.',
  '오류는 절대 조용히 지나가면 안 된다.',
  '모호함 앞에서 추측하려는 유혹을 거절하라.',
  '지금 하는 것이 아예 안 하는 것보다 낫다.',
  '설명하기 어려운 구현이라면 나쁜 생각이다.',
];

const fired = new Set<string>();

/** 새 의뢰가 열릴 때 부른다: 같은 의뢰 안에서는 한 번만 반응 */
export function resetEggs() {
  fired.clear();
}

export function pythonEggs(code: string) {
  if (!fired.has('anti') && /^\s*import\s+antigravity\b/m.test(code)) {
    fired.add('anti');
    antigravity();
  }
  if (!fired.has('this') && /^\s*import\s+this\b/m.test(code)) {
    fired.add('this');
    sfx.chime(3);
    showToast('📜', '서고의 격언', ZEN[Math.floor(Math.random() * ZEN.length)], 'import this — 파이썬의 선(禪)', 'zen-toast');
  }
}

function antigravity() {
  sfx.warp(true);
  showToast('🎈', '몸이 가벼워졌어요!', '반중력 주문', 'import antigravity — 서고가 잠시 둥실 떠올라요', 'zen-toast');
  if (settings.reduceMotion) return;
  const root = document.documentElement;
  root.classList.remove('antigravity');
  void root.offsetWidth;
  root.classList.add('antigravity');
  for (let i = 0; i < 14; i++) setTimeout(() => sparkle(Math.random() * innerWidth, innerHeight - 20 - Math.random() * 120), i * 70);
  setTimeout(() => root.classList.remove('antigravity'), 3200);
}
