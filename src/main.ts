import './style.css';
import { startSky, initCursorDust } from './stars';
import './grader/instance';
import { showTitle } from './screens/title';
import { applyDocumentSettings } from './settings';
import { unlockAudioOnGesture, sfx } from './audio';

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
// 모든 버튼에 가벼운 클릭음
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (b && !b.disabled && !b.dataset.silent) sfx.click();
});

startSky();
showTitle();
