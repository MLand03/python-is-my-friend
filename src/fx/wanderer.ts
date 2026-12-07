// 서고의 작은 기척: 가끔 검은 고양이 루나가 화면 아래를 살금살금 지나간다. 누르면 야옹.
import { settings } from '../settings';
import { sfx } from '../audio';
import { sparkle } from '../stars';

const SAY = ['야옹.', '(루나가 꼬리를 살랑입니다)', '골골골…', '(루나가 당신을 힐끗 봅니다)'];
let timer = 0;

export function wanderer(host: HTMLElement, firstDelay = 25000) {
  clearTimeout(timer);
  const schedule = (ms: number) => {
    timer = window.setTimeout(() => {
      if (!host.isConnected) return;
      if (!document.hidden && !settings.reduceMotion && !settings.lite && !document.querySelector('.modal-backdrop')) walk(host);
      schedule(45000 + Math.random() * 40000);
    }, ms);
  };
  schedule(firstDelay + Math.random() * Math.min(15000, firstDelay));
}

function walk(host: HTMLElement) {
  const ltr = Math.random() < 0.5;
  const cat = document.createElement('button');
  cat.type = 'button';
  cat.className = `wander-cat ${ltr ? 'ltr' : 'rtl'}`;
  cat.setAttribute('aria-label', '지나가는 고양이 루나');
  cat.innerHTML = '<span>🐈‍⬛</span>';
  const dur = 16 + Math.random() * 6;
  cat.style.animationDuration = `${dur}s`;
  host.appendChild(cat);
  let petted = false;
  cat.addEventListener('click', (e) => {
    e.stopPropagation();
    if (petted) return;
    petted = true;
    sfx.voice('🐈‍⬛');
    cat.classList.add('petted');
    const r = cat.getBoundingClientRect();
    for (let i = 0; i < 6; i++) sparkle(r.left + r.width / 2 + (Math.random() - 0.5) * 30, r.top + (Math.random() - 0.5) * 20);
    const say = document.createElement('i');
    say.className = 'wander-say';
    say.textContent = SAY[Math.floor(Math.random() * SAY.length)];
    cat.appendChild(say);
  });
  setTimeout(() => cat.remove(), dur * 1000 + 200);
}
