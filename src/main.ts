import { initRestNote } from './fx/restNote';
import { initHourBell } from './fx/hourBell';
import './style.css';
import { startSky, initCursorDust, catchMeteor, burst, runeWord, setOnMeteor } from './stars';
import { WISHES } from './lore';
import { stats, checkAchievements } from './achievements';
import { saveProgress } from './progress';
import './grader/instance';
import { showTitle } from './screens/title';
import { initShortcutCard } from './screens/keys';
import { applyDocumentSettings } from './settings';
import { initNightWarmth } from './fx/nightWarmth';
import { unlockAudioOnGesture, sfx, soundAt } from './audio';

// 인앱 브라우저(카카오톡 등)는 툴바 때문에 100vh가 실제 보이는 높이보다 크다.
// 실제로 보이는 높이를 --app-h 로 넘겨 화면을 그 안에 맞춘다.
function syncHeight() {
  const h = window.visualViewport?.height ?? window.innerHeight;
  document.documentElement.style.setProperty('--app-h', `${Math.round(h)}px`);
}
syncHeight();
window.addEventListener('resize', syncHeight);
window.visualViewport?.addEventListener('resize', syncHeight);

applyDocumentSettings();
unlockAudioOnGesture();
initCursorDust();
initShortcutCard();
initHourBell();
// 접힌 두루마리(해설 카드·편지·오답 노트 답)를 펼치거나 말 때 종이 소리
document.addEventListener(
  'toggle',
  (e) => {
    const d = e.target as HTMLElement;
    if (d.tagName !== 'DETAILS') return;
    if ((d as HTMLDetailsElement).open) sfx.page();
    else sfx.pageClose();
  },
  true,
);
initRestNote();
initNightWarmth();
// 타이틀·지도에서 별똥별이 지나가면 그 쪽 하늘에서 작은 바람 소리 (두 번에 한 번꼴, 의뢰 중엔 조용히)
setOnMeteor((x) => {
  if (document.hidden || Math.random() < 0.5 || !document.querySelector('.title-screen, .map-screen')) return;
  soundAt(x, () => sfx.meteor());
});
// 모든 버튼에 가벼운 클릭음
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (b && !b.disabled && !b.dataset.silent && !b.classList.contains('locked')) soundAt(e.clientX || innerWidth / 2, () => sfx.click());
});

// 마우스를 버튼·별 위에 올리면 아주 작은 맑은 소리 (같은 버튼에선 한 번, 연달아 울리지 않게)
let hovered: Element | null = null;
let lastHover = 0;
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const b = (e.target as HTMLElement).closest('button:not(:disabled):not(.locked), summary');
  if (b === hovered) return;
  hovered = b;
  const now = performance.now();
  if (!b || now - lastHover < 90) return;
  lastHover = now;
  if (b.classList.contains('star-node')) {
    // 별마다 제 음: 밝힌 별은 맑은 종소리, 아직 어두운 별은 희미한 숨소리
    soundAt(e.clientX, () => sfx.starNote(Number((b as HTMLElement).dataset.i ?? 0), b.classList.contains('cleared')));
    b.classList.remove('hum');
    void (b as HTMLElement).offsetWidth;
    b.classList.add('hum');
    return;
  }
  soundAt(e.clientX, () => sfx.hover());
});

// 타이틀·별자리 화면에서 지나가는 별똥별을 누르면 소원을 빈다
document.addEventListener('pointerdown', (e) => {
  if (!document.querySelector('.title-screen, .map-screen')) return;
  if ((e.target as HTMLElement).closest('button, a, input, label, summary, .star-node, .modal-backdrop, .panel')) return;
  if (!catchMeteor(e.clientX, e.clientY)) return;
  burst(e.clientX, e.clientY, 40);
  sfx.star(2);
  const wish = WISHES[Math.floor(Math.random() * WISHES.length)];
  const half = Math.min(180, innerWidth / 2);
  runeWord(Math.min(Math.max(e.clientX, half), innerWidth - half), e.clientY - 10, `🌠 ${wish}`, '#ffe9a8', 'wish', 2600);
  const s = stats();
  s.wishes = (s.wishes ?? 0) + 1;
  saveProgress();
  // 소원 문구가 다 사라진 뒤에 업적 알림이 뜨도록
  setTimeout(checkAchievements, 1800);
});

startSky();
showTitle();
