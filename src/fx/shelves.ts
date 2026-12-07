import { sfx } from '../audio';
// 서고다운 풍경: 화면 아래 양 구석에 희미한 책장 실루엣. 몇몇 책등은 금빛으로 깜빡인다.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function shelfSvg(flip: boolean): string {
  seed = flip ? 11 : 7;
  const W = 260;
  const H = 300;
  const rows = [70, 140, 210, 280];
  let books = '';
  let glints = '';
  for (const y of rows) {
    let x = 14;
    while (x < W - 24) {
      const w = 7 + rnd() * 11;
      const h = 40 + rnd() * 24;
      const lean = rnd() < 0.08 ? (rnd() < 0.5 ? -8 : 8) : 0;
      books += `<rect x="${x.toFixed(1)}" y="${(y - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1" ${lean ? `transform="rotate(${lean} ${(x + w / 2).toFixed(1)} ${y})"` : ''} />`;
      if (rnd() < 0.12) glints += `<rect class="glint" style="animation-delay:${(-rnd() * 6).toFixed(2)}s" x="${(x + 1.5).toFixed(1)}" y="${(y - h + 6).toFixed(1)}" width="${(w - 3).toFixed(1)}" height="2.2" />`;
      x += w + 1 + (rnd() < 0.15 ? 10 + rnd() * 16 : 0);
    }
    books += `<rect x="4" y="${y}" width="${W - 8}" height="6" />`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="${flip ? 'flip' : ''}"><rect x="0" y="0" width="6" height="${H}" /><rect x="${W - 6}" y="0" width="6" height="${H}" />${books}${glints}</svg>`;
}

export function bookshelves(host: HTMLElement) {
  const el = document.createElement('div');
  el.className = 'bookshelves';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = shelfSvg(false) + shelfSvg(true);
  host.prepend(el);
  nightOwl(el);
}

const isNight = (h = new Date().getHours()) => h >= 22 || h < 5;
let owlTimer = 0;

/**
 * 밤(22시~5시)에는 책장 꼭대기에 부엉이가 산다. 가끔 두 눈을 깜빡이며 낮게 운다.
 * force: 테스트용으로 시간과 상관없이 바로 한 번 울게 한다.
 */
export function nightOwl(shelves: HTMLElement, force = false) {
  clearTimeout(owlTimer);
  if (!force && !isNight()) return;
  const owl = document.createElement('div');
  owl.className = 'owl-eyes';
  owl.innerHTML = '<i></i><i></i>';
  shelves.appendChild(owl);
  const call = () => {
    if (!owl.isConnected) return;
    owl.classList.remove('awake');
    void owl.offsetWidth;
    owl.classList.add('awake');
    if (!document.hidden) sfx.hoot();
    owlTimer = window.setTimeout(call, 70000 + Math.random() * 80000);
  };
  owlTimer = window.setTimeout(call, force ? 50 : 12000 + Math.random() * 30000);
}
