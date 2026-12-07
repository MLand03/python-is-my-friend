// 실제 계절에 따라 서고의 하늘이 조금씩 달라진다. 겨울(12~2월)엔 별가루 눈이 내린다.
import { settings } from '../settings';
import { burst, setMeteorRate } from '../stars';
import { sfx } from '../audio';

export function isWinter(d = new Date()) {
  const m = d.getMonth() + 1;
  return m === 12 || m <= 2;
}

/** 특별한 날의 인사 한 줄 (없으면 빈 문자열) */
/** 해마다 돌아오는 큰 유성우와 극대일(월, 일) */
const SHOWERS: [string, number, number][] = [
  ['사분의자리', 1, 3],
  ['거문고자리', 4, 22],
  ['물병자리 에타', 5, 6],
  ['페르세우스자리', 8, 12],
  ['오리온자리', 10, 21],
  ['사자자리', 11, 17],
  ['쌍둥이자리', 12, 14],
];
/** 오늘이 유성우 극대일 앞뒤 하루 안이면 그 유성우 이름 */
export function meteorShower(d = new Date()): string | null {
  const day0 = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  for (const [name, m, day] of SHOWERS) {
    const peak = Date.UTC(d.getFullYear(), m - 1, day);
    if (Math.abs(day0 - peak) <= 86400000) return name;
  }
  return null;
}

/** 음력 명절의 양력 날짜 (설날, 추석) — 한국천문연구원 역법 기준 */
const LUNAR: Record<number, [string, string]> = {
  2026: ['02-17', '09-25'],
  2027: ['02-06', '09-15'],
  2028: ['01-26', '10-03'],
  2029: ['02-13', '09-22'],
  2030: ['02-03', '09-12'],
};
/** 오늘이 명절·기념일이면 그날의 인사 한 줄 */
export function holiday(d = new Date()): string {
  const md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const lunar = LUNAR[d.getFullYear()];
  if (lunar?.[0] === md) return ' 설날이에요! 떡국 한 그릇 먹고 새해 첫 주문을 시전해 볼까요? 🌕';
  if (lunar?.[1] === md) return ' 한가위 보름달이 서고 창에 걸렸어요. 넉넉한 추석 보내세요. 🌕';
  if (md === '10-09') return ' 오늘은 한글날! 주문서 주석(#)을 한글로 예쁘게 달아 보는 건 어때요?';
  if (md === '05-05') return ' 오늘은 어린이날. 처음 주문을 배우던 설레는 마음으로 한 주문 더!';
  return '';
}

/** 오늘이 견습생 생일인가 */
export function isBirthday(d = new Date()): boolean {
  return !!settings.birthday && settings.birthday === `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function seasonLine(d = new Date()): string {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if (isBirthday(d)) return ' 오늘은 생일이네요! 서고의 모든 별이 축하하고 있어요. 🎂';
  const hol = holiday(d);
  if (hol) return hol;
  if (m === 12 && (day === 24 || day === 25)) return ' 오늘은 별이 가장 반짝이는 성탄의 밤이에요. 🎄';
  if (m === 12 && day === 31) return ' 한 해의 마지막 밤, 서고의 등불이 늦게까지 켜져 있어요.';
  if (m === 1 && day === 1) return ' 새해 첫 별이 떴어요! 올해의 첫 주문을 시전해 볼까요?';
  // 절기: 밤이 가장 긴 날과 짧은 날, 낮과 밤이 같은 날
  if (m === 12 && (day === 21 || day === 22)) return ' 오늘은 동지, 일 년 중 밤이 가장 긴 날이에요. 별을 볼 시간이 가장 많아요.';
  if (m === 6 && (day === 21 || day === 22)) return ' 오늘은 하지, 밤이 가장 짧은 날이에요. 짧은 밤이라 별빛이 더 귀해요.';
  if ((m === 3 && (day === 20 || day === 21)) || (m === 9 && (day === 22 || day === 23))) return ` 오늘은 ${m === 3 ? '춘분' : '추분'}, 낮과 밤의 길이가 같아지는 날이에요.`;
  const shower = meteorShower(d);
  if (shower) return ` 오늘 밤은 ${shower} 유성우가 쏟아지는 밤! 별똥별을 눌러 소원을 빌어 봐요. 🌠`;
  if (settings.rain) return ' 창밖엔 비가 잔잔히 내리고 있어요. 공부하기 좋은 소리예요.';
  const season = seasonOf(d);
  if (season === 'winter') return ' 창밖엔 별가루 같은 눈이 내리고 있어요.';
  if (season === 'spring') return ' 창틈으로 별빛 꽃잎이 날아들어요.';
  if (season === 'summer') return ' 서가 사이로 반딧불이 느긋하게 떠다녀요.';
  return ' 금빛 낙엽이 창밖으로 천천히 떨어져요.';
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export function seasonOf(d = new Date()): Season {
  const m = d.getMonth() + 1;
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
}

/**
 * host에 계절의 입자를 깐다: 봄엔 별빛 꽃잎, 여름엔 반딧불, 가을엔 금빛 낙엽, 겨울엔 별가루 눈.
 * host가 사라지면 함께 사라진다. (함수 이름은 예전 그대로 둠)
 */
export function snowfall(host: HTMLElement, d = new Date()) {
  if (settings.reduceMotion || settings.rain) return; // 비가 오는 날엔 비만
  const season = seasonOf(d);
  const layer = document.createElement('div');
  layer.className = `snowfall season-${season}`;
  layer.setAttribute('aria-hidden', 'true');
  const n = Math.round((settings.lite ? 16 : 40) * (season === 'summer' ? 0.55 : season === 'winter' ? 1 : 0.6));
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    const size = season === 'winter' ? 3 + Math.random() * 5 : season === 'summer' ? 3 + Math.random() * 3 : 7 + Math.random() * 6;
    f.style.left = `${Math.random() * 100}%`;
    f.style.width = f.style.height = `${size}px`;
    f.style.opacity = `${0.5 + Math.random() * 0.45}`;
    f.style.animationDuration = `${9 + Math.random() * 10}s, ${3 + Math.random() * 3}s`;
    f.style.animationDelay = `${-Math.random() * 18}s, ${-Math.random() * 3}s`;
    f.style.setProperty('--sway', `${10 + Math.random() * 30}px`);
    f.style.setProperty('--spin', `${(Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360)}deg`);
    if (season === 'summer') f.style.top = `${30 + Math.random() * 65}%`;
    layer.appendChild(f);
  }
  host.prepend(layer);
}

/** 겨울엔 서고 창 가장자리에 서리가 낀다 (네 귀퉁이에 얼음 결, 가운데는 맑게) */
export function windowFrost(host: HTMLElement, d = new Date(), force = false) {
  if (!force && seasonOf(d) !== 'winter') return;
  const f = document.createElement('div');
  f.className = 'window-frost';
  f.setAttribute('aria-hidden', 'true');
  host.appendChild(f);
}

/** 실제 시각에 따라 지평선에 번지는 빛 (밤이면 없음) */
export function horizonClass(d = new Date()): string {
  const h = d.getHours();
  if (h >= 5 && h < 8) return 'sky-dawn';
  if (h >= 8 && h < 17) return 'sky-day';
  if (h >= 17 && h < 20) return 'sky-dusk';
  return '';
}

/** 연말(12/18 ~ 1/2)이면 true */
export function isHoliday(d = new Date()) {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return (m === 12 && day >= 18) || (m === 1 && day <= 2);
}

/** 연말엔 타이틀 위쪽에 별빛 전구 줄이 두 번 늘어져 걸린다. 전구를 누르면 잠깐 환해진다. */
export function garland(host: HTMLElement, d = new Date()) {
  if (!isHoliday(d)) return;
  const W = 1000;
  const swags: [number, number, number][] = [[0, 500, 70], [500, 1000, 70]]; // 시작 x, 끝 x, 늘어진 깊이
  const COLORS = ['#ffd77a', '#c9a2ff', '#7fe7ea', '#ff9cc2'];
  let path = '';
  const bulbs: string[] = [];
  let k = 0;
  for (const [x0, x1, sag] of swags) {
    const cx = (x0 + x1) / 2;
    path += `M${x0},6 Q${cx},${6 + sag * 2} ${x1},6 `;
    for (let t = 0.08; t < 0.95; t += 0.105) {
      // 2차 베지어 위의 점
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      const y = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * (6 + sag * 2) + t * t * 6;
      const c = COLORS[k % COLORS.length];
      bulbs.push(`<i class="bulb" style="--c:${c};left:${(x / 10).toFixed(2)}%;top:${y.toFixed(1)}px;animation-delay:${(-(k * 0.37) % 2.4).toFixed(2)}s"></i>`);
      k++;
    }
  }
  const el = document.createElement('div');
  el.className = 'garland';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 ${W} 100" preserveAspectRatio="none"><path d="${path}" /></svg>${bulbs.join('')}`;
  el.addEventListener('pointerdown', (e) => {
    const b = (e.target as Element).closest('.bulb');
    if (!b) return;
    b.classList.remove('pop');
    void (b as HTMLElement).offsetWidth;
    b.classList.add('pop');
  });
  host.appendChild(el);
}

/**
 * 새벽(5~8시)이나 비 오는 날엔 서고 바닥에 옅은 안개가 느릿느릿 흐른다.
 * force: 테스트용으로 시간과 상관없이 안개를 깐다.
 */
export function lowMist(host: HTMLElement, force = false) {
  const raining = document.documentElement.classList.contains('raining');
  if (!force && horizonClass() !== 'sky-dawn' && !raining) return;
  const el = document.createElement('div');
  el.className = `low-mist ${raining ? 'rainy' : ''}`;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i></i><i></i><i></i>';
  host.appendChild(el);
}

/**
 * 특별한 밤의 하늘: 새해 첫날과 섣달그믐 밤 11시 이후엔 타이틀 하늘에 축포가 오르고,
 * 성탄(12/24~25)엔 마법진 꼭대기에 금빛 별이 걸린다. force: 테스트용 ('newyear' | 'xmas').
 */
export function festiveSky(host: HTMLElement, force?: 'newyear' | 'xmas' | 'shower', d = new Date()) {
  // 유성우 극대일 무렵엔 별똥별이 네 배 자주 떨어진다 (소원 빌기 기회도 늘어난다)
  setMeteorRate(force === 'shower' || (!force && meteorShower(d)) ? 4 : 1);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const newYear = force === 'newyear' || (!force && ((m === 1 && day === 1) || (m === 12 && day === 31 && d.getHours() >= 23)));
  const xmas = force === 'xmas' || (!force && m === 12 && (day === 24 || day === 25));
  if (xmas) {
    const star = document.createElement('div');
    star.className = 'xmas-star';
    star.setAttribute('aria-hidden', 'true');
    star.innerHTML = '<svg viewBox="-20 -20 40 40"><path d="M0,-18 L4.5,-5.5 L18,-5.5 L7,2.5 L11,16 L0,8 L-11,16 L-7,2.5 L-18,-5.5 L-4.5,-5.5Z" /></svg>';
    host.querySelector('.title-content')?.prepend(star);
  }
  if ((newYear || isBirthday(d)) && !settings.reduceMotion) {
    let n = 0;
    const fire = () => {
      if (!host.isConnected || n++ >= 7) return;
      const x = innerWidth * (0.15 + Math.random() * 0.7);
      const y = innerHeight * (0.12 + Math.random() * 0.3);
      burst(x, y, 50);
      sfx.star(n % 3);
      setTimeout(fire, 900 + Math.random() * 900);
    };
    setTimeout(fire, 1600);
  }
}

/** 지도 하늘을 가끔 얇은 구름이 천천히 가로지른다 (별빛이 잠깐 흐려진다) */
export function driftClouds(host: HTMLElement) {
  if (settings.lite || settings.reduceMotion) return;
  const el = document.createElement('div');
  el.className = 'drift-clouds';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = [0, 1, 2]
    .map((k) => `<i style="top:${12 + k * 24 + Math.random() * 10}%;animation-duration:${70 + k * 25 + Math.random() * 20}s;animation-delay:-${Math.round(Math.random() * 60)}s;--s:${(0.7 + Math.random() * 0.6).toFixed(2)}"></i>`)
    .join('');
  host.appendChild(el);
}
