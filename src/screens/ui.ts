const root = document.getElementById('app')!;

/**
 * 화면을 바꾼다. 이전 화면은 바로 지우지 않고 잠깐 흐려지며 사라지게 해서
 * 장면이 '뚝' 끊기지 않고 녹아들듯 넘어간다 (움직임 줄이기면 즉시 교체).
 */
export function mount(html: string): HTMLElement {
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
