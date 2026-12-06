/** 실제 오늘 밤의 달 모양. 기준 삭(2000-01-06 18:14 UTC)에서 삭망월로 나눠 위상을 구한다. */
const SYNODIC = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

/** 0 = 삭, 0.5 = 보름, 1 직전 = 그믐 */
export function moonPhase(at = new Date()): number {
  const days = (at.getTime() - NEW_MOON) / 86400000;
  return (((days / SYNODIC) % 1) + 1) % 1;
}

export function moonName(p: number): string {
  const names = ['삭', '초승달', '상현달', '차오르는 달', '보름달', '기우는 달', '하현달', '그믐달'];
  return names[Math.round(p * 8) % 8];
}

/** 위상에 맞게 밝은 쪽을 그린 달 SVG */
export function moonSvg(p: number): string {
  const r = 20;
  const waxing = p < 0.5;
  const k = waxing ? p * 2 : (p - 0.5) * 2; // 0~1, 반 주기 안에서의 진행
  const rx = Math.abs(Math.cos(Math.PI * k)) * r;
  // 차오를 때는 오른쪽이 밝다. 기울 때는 좌우를 뒤집는다.
  const gibbous = waxing ? k > 0.5 : k < 0.5;
  const lit = `M0,${-r} A${r},${r} 0 0 1 0,${r} A${rx.toFixed(2)},${r} 0 0 ${gibbous ? 1 : 0} 0,${-r}Z`;
  const flip = waxing ? '' : ' transform="scale(-1,1)"';
  return `<svg viewBox="-24 -24 48 48" aria-hidden="true">
    <defs><radialGradient id="moon-lit" cx="35%" cy="35%" r="75%"><stop offset="0" stop-color="#fff8e0"/><stop offset="1" stop-color="#e8d49a"/></radialGradient></defs>
    <circle r="${r}" fill="#1d1a3c" stroke="rgba(232,212,154,.18)" stroke-width=".6"/>
    <path d="${lit}" fill="url(#moon-lit)"${flip}/>
    <circle cx="-6" cy="-5" r="3" fill="rgba(160,140,100,.18)"/><circle cx="5" cy="6" r="4" fill="rgba(160,140,100,.14)"/><circle cx="7" cy="-8" r="1.8" fill="rgba(160,140,100,.16)"/>
  </svg>`;
}

export function moonBadge(at = new Date()): string {
  const p = moonPhase(at);
  const lit = Math.round(((1 - Math.cos(2 * Math.PI * p)) / 2) * 100);
  return `<div class="sky-moon" role="button" tabindex="0" aria-label="오늘 밤의 달: ${moonName(p)}" title="오늘 밤의 달: ${moonName(p)} (${lit}% 밝음)">${moonSvg(p)}<small>${moonName(p)}</small></div>`;
}

/** 다음 보름달까지 남은 날 수 (오늘이 보름 근처면 0) */
export function daysToFull(at = new Date()): number {
  const p = moonPhase(at);
  const d = ((0.5 - p + 1) % 1) * SYNODIC;
  return d > SYNODIC - 1 ? 0 : Math.round(d);
}
