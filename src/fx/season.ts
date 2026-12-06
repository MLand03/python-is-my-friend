// 실제 계절에 따라 서고의 하늘이 조금씩 달라진다. 겨울(12~2월)엔 별가루 눈이 내린다.
import { settings } from '../settings';

export function isWinter(d = new Date()) {
  const m = d.getMonth() + 1;
  return m === 12 || m <= 2;
}

/** 특별한 날의 인사 한 줄 (없으면 빈 문자열) */
export function seasonLine(d = new Date()): string {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if (m === 12 && (day === 24 || day === 25)) return ' 오늘은 별이 가장 반짝이는 성탄의 밤이에요. 🎄';
  if (m === 12 && day === 31) return ' 한 해의 마지막 밤, 서고의 등불이 늦게까지 켜져 있어요.';
  if (m === 1 && day === 1) return ' 새해 첫 별이 떴어요! 올해의 첫 주문을 시전해 볼까요?';
  if (isWinter(d)) return ' 창밖엔 별가루 같은 눈이 내리고 있어요.';
  return '';
}

/** host에 천천히 내리는 별가루 눈을 깐다. host가 사라지면 저절로 멈춘다. */
export function snowfall(host: HTMLElement, d = new Date()) {
  if (!isWinter(d) || settings.reduceMotion) return;
  const layer = document.createElement('div');
  layer.className = 'snowfall';
  layer.setAttribute('aria-hidden', 'true');
  const n = settings.lite ? 16 : 40;
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    const size = 3 + Math.random() * 5;
    f.style.left = `${Math.random() * 100}%`;
    f.style.width = f.style.height = `${size}px`;
    f.style.opacity = `${0.5 + Math.random() * 0.45}`;
    f.style.animationDuration = `${9 + Math.random() * 10}s, ${3 + Math.random() * 3}s`;
    f.style.animationDelay = `${-Math.random() * 18}s, ${-Math.random() * 3}s`;
    f.style.setProperty('--sway', `${10 + Math.random() * 30}px`);
    layer.appendChild(f);
  }
  host.prepend(layer);
}

/** 실제 시각에 따라 지평선에 번지는 빛 (밤이면 없음) */
export function horizonClass(d = new Date()): string {
  const h = d.getHours();
  if (h >= 5 && h < 8) return 'sky-dawn';
  if (h >= 8 && h < 17) return 'sky-day';
  if (h >= 17 && h < 20) return 'sky-dusk';
  return '';
}
