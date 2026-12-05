import './style.css';
import { startSky } from './stars';
import './grader/instance';
import { showTitle } from './screens/title';

// 인앱 브라우저(카카오톡 등)는 툴바 때문에 100vh가 실제 보이는 높이보다 크다.
// 실제로 보이는 높이를 --app-h 로 넘겨 화면을 그 안에 맞춘다.
function syncHeight() {
  const h = window.visualViewport?.height ?? window.innerHeight;
  document.documentElement.style.setProperty('--app-h', `${Math.round(h)}px`);
}
syncHeight();
window.addEventListener('resize', syncHeight);
window.visualViewport?.addEventListener('resize', syncHeight);

startSky();
showTitle();
