// 나의 하늘: 끝까지 밝힌 층마다 타이틀 하늘 한켠에 작은 별자리가 새겨진다.
// 층마다 자리와 모양이 정해져 있어, 돌아올 때마다 같은 하늘을 다시 만난다.
import { chapters } from '../content';
import { progress } from '../progress';
import { sfx } from '../audio';
import { escapeHtml } from '../md';

function rng(n: number) {
  let s = (n * 7919 + 17) % 2147483647;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** 층 하나의 작은 별자리 SVG (중심 0,0, 반지름 약 30) */
function shape(ci: number, perfect: boolean): string {
  const r = rng(ci + 3);
  const n = 4 + Math.floor(r() * 3);
  const pts: number[][] = [];
  let a = r() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    a += 0.6 + r() * 1.4;
    const d = 10 + r() * 20;
    pts.push([Math.cos(a) * d, Math.sin(a) * d]);
  }
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const dots = pts
    .map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === 0 || perfect ? 1.9 : 1.3}" style="animation-delay:${(-r() * 5).toFixed(2)}s" />`)
    .join('');
  return `<svg viewBox="-36 -36 72 72"><path d="${path}" />${dots}</svg>`;
}

export function mySky(host: HTMLElement) {
  const lit = chapters
    .map((c, i) => ({ c, i, all: c.stages.every((s) => (progress.stars[s.id] ?? 0) > 0), perfect: c.stages.every((s) => (progress.stars[s.id] ?? 0) >= 3) }))
    .filter((x) => x.all);
  if (!lit.length) return;
  const sky = document.createElement('div');
  sky.className = 'my-sky';
  sky.setAttribute('aria-hidden', 'true');
  // 화면 위쪽 가장자리 띠(제목·버튼을 피함)에 층 번호 순서대로 자리를 잡는다
  const SLOTS = [
    [8, 12], [77, 9], [16, 30], [84, 28], [5, 50], [94, 48], [26, 8], [72, 7], [10, 70],
    [91, 68], [36, 18], [62, 20], [3, 88], [96, 86], [20, 84], [80, 84], [44, 4], [56, 5], [30, 62],
  ];
  // 세로 화면: 제목과 버튼이 가운데를 차지하므로 위쪽 띠와 아래쪽 책장 사이에만 둔다
  const SLOTS_TALL = [
    [12, 6], [72, 9], [40, 4], [10, 17], [88, 19], [58, 13], [26, 12], [90, 30], [8, 28],
    [30, 76], [70, 78], [50, 81], [12, 79], [88, 76], [40, 70], [62, 72], [22, 20], [78, 22], [50, 21],
  ];
  sky.innerHTML = lit
    .map(({ c, i, perfect }) => {
      const pool = innerHeight > innerWidth * 1.2 ? SLOTS_TALL : SLOTS;
      const [x, y] = pool[i % pool.length];
      const rot = Math.round(rng(i + 11)() * 360);
      return `<div class="my-con ${perfect ? 'perfect' : ''}" data-c="${i}" style="left:${x}%;top:${y}%;--rot:${rot}deg;animation-delay:${(i * 0.25).toFixed(2)}s">${shape(i, perfect)}<span class="my-con-name">${c.chapter}층 · ${escapeHtml(c.title)}${perfect ? ' ✦' : ''}</span></div>`;
    })
    .join('');
  host.prepend(sky);
  // 별자리를 건드리면 별들이 차례로 울리고, 어느 층의 별자리인지 잠깐 이름이 떠오른다
  sky.querySelectorAll<HTMLElement>('.my-con').forEach((con) =>
    con.addEventListener('pointerdown', () => {
      if (con.classList.contains('ring')) return;
      con.classList.add('ring');
      con.querySelectorAll('circle').forEach((_, k) => setTimeout(() => sfx.starNote(k, true), k * 110));
      setTimeout(() => con.classList.remove('ring'), 2400);
    }),
  );
}
