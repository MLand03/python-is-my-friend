import { setSparkPalette } from '../stars';
const root = document.getElementById('app')!;

/**
 * 화면을 바꾼다. 이전 화면은 바로 지우지 않고 잠깐 흐려지며 사라지게 해서
 * 장면이 '뚝' 끊기지 않고 녹아들듯 넘어간다 (움직임 줄이기면 즉시 교체).
 */
/** 창(탭) 제목: 지금 서고의 어디에 있는지 */
export function setTitle(sub?: string) {
  document.title = sub ? `${sub} · 아스트라 서고` : '아스트라 서고';
}

let pendingTitle: string | undefined;
/** 다음에 mount할 화면의 창 제목을 미리 정해 둔다 */
export function setTitleSoon(sub: string) {
  pendingTitle = sub;
}

export function mount(html: string): HTMLElement {
  setTitle(pendingTitle);
  pendingTitle = undefined;
  setSparkPalette(null); // 화면이 바뀌면 별가루 색도 기본으로
  const reduce = document.documentElement.classList.contains('reduce-motion');
  const old = root.querySelector<HTMLElement>(':scope > .screen:not(.leaving)');
  const scrolled = window.scrollY;
  root.querySelectorAll(':scope > .screen.leaving').forEach((n) => n.remove());
  if (old && !reduce) {
    // 떠나는 화면: 지금 보이던 자리 그대로 고정하고, id를 지워 새 화면과 겹치지 않게 한다
    old.classList.add('leaving');
    old.setAttribute('aria-hidden', 'true');
    old.inert = true;
    old.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    old.style.top = `${-scrolled}px`;
    old.style.height = `${old.offsetHeight}px`;
    setTimeout(() => old.remove(), 420);
  } else {
    old?.remove();
  }
  root.querySelectorAll(':scope > :not(.screen)').forEach((n) => n.remove());
  const screen = document.createElement('div');
  screen.className = 'screen';
  screen.innerHTML = html;
  root.insertBefore(screen, root.firstChild);
  if (scrolled) window.scrollTo(0, 0);
  return screen;
}

export function $<T extends HTMLElement = HTMLElement>(parent: ParentNode, sel: string): T {
  const el = parent.querySelector(sel);
  if (!el) throw new Error(`요소를 찾을 수 없음: ${sel}`);
  return el as T;
}

export function starText(n: number, max = 3): string {
  return '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n));
}

/**
 * 마우스를 올리면 카드가 살짝 기울고, 빛 반사가 마우스를 따라간다 (PC 전용, 움직임 줄이기면 끔).
 * CSS 쪽은 --rx, --ry(기울기)와 --mx, --my(반사 위치)를 쓴다.
 */
export function attachTilt(card: HTMLElement, max = 10) {
  card.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || document.documentElement.classList.contains('reduce-motion')) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--ry', `${((x - 0.5) * max).toFixed(2)}deg`);
    card.style.setProperty('--rx', `${((0.5 - y) * max).toFixed(2)}deg`);
    card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    card.classList.add('tilting');
  });
  card.addEventListener('pointerleave', () => {
    card.classList.remove('tilting');
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  });
}

/** 창(모달)을 닫는다: 바로 지우지 않고 살짝 가라앉으며 사라진다 */
export function closeModal(back: HTMLElement) {
  if (back.classList.contains('out')) return;
  back.classList.add('out');
  back.inert = true;
  setTimeout(() => back.remove(), document.documentElement.classList.contains('reduce-motion') ? 0 : 200);
}
