// 깊은 밤(23시~새벽 5시)엔 서고 등불이 촛불빛으로 낮아진다: 화면 전체에 아주 옅은 호박색을 덧씌워 푸른빛을 줄인다
let el: HTMLDivElement | null = null;

function lateNight(d = new Date()): boolean {
  const h = d.getHours();
  return h >= 23 || h < 5;
}

function sync(force?: boolean) {
  const on = force ?? lateNight();
  if (!el) {
    el = document.createElement('div');
    el.className = 'night-warmth';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
  }
  el.classList.toggle('on', on);
}

/** 앱 시작 때 한 번: 지금 시각에 맞추고 10분마다 다시 확인한다 */
export function initNightWarmth(force?: boolean) {
  sync(force);
  if (force === undefined) setInterval(() => sync(), 10 * 60 * 1000);
}
