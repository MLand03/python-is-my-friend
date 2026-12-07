import { settings } from '../settings';

// 시차 효과 공용: 마우스 위치(휴대폰은 기울기)를 -1~1로 모아 두고, 층마다 깊이만큼 살짝 옮긴다
const tilt = { x: 0, y: 0 };
let hooked = false;
function hookTilt() {
  if (hooked) return;
  hooked = true;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    tilt.x = (e.clientX / window.innerWidth) * 2 - 1;
    tilt.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return;
    // 휴대폰을 편하게 든 자세(약 40도 기울임)를 중심으로 삼는다
    tilt.x = Math.max(-1, Math.min(1, e.gamma / 25));
    tilt.y = Math.max(-1, Math.min(1, (e.beta - 40) / 25));
  });
}

/** el이 화면에 붙어 있는 동안 [요소, 깊이(px)] 목록을 기울기에 맞춰 translate로 옮긴다 */
export function driftLayers(el: HTMLElement, layers: [HTMLElement | null, number][]) {
  if (settings.reduceMotion || settings.lite) return;
  hookTilt();
  const cur = { x: 0, y: 0 };
  const step = () => {
    if (!el.isConnected || el.classList.contains('leaving')) return;
    cur.x += (tilt.x - cur.x) * 0.06;
    cur.y += (tilt.y - cur.y) * 0.06;
    for (const [node, depth] of layers) {
      if (node) node.style.translate = `${(cur.x * depth).toFixed(2)}px ${(cur.y * depth).toFixed(2)}px`;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
