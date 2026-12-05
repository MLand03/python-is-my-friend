const root = document.getElementById('app')!;

export function mount(html: string): HTMLElement {
  root.innerHTML = '';
  const screen = document.createElement('div');
  screen.className = 'screen';
  screen.innerHTML = html;
  root.appendChild(screen);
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
