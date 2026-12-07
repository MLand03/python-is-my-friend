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

/**
 * 완벽한 의뢰 뒤엔 가끔(35%) 루나가 마법진 곁에 와서 앉아 꼬리를 살랑인다.
 * 누르면 골골. force: 테스트용.
 */
export function luckyCat(emblem: HTMLElement, force = false) {
  if (!force && (settings.lite || Math.random() > 0.35)) return;
  const cat = document.createElement('button');
  cat.type = 'button';
  cat.className = 'lucky-cat';
  cat.setAttribute('aria-label', '곁에 와서 앉은 고양이 루나');
  cat.innerHTML = '<span>🐈‍⬛</span>';
  emblem.appendChild(cat);
  let n = 0;
  cat.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.voice('🐈‍⬛');
    const r = cat.getBoundingClientRect();
    for (let i = 0; i < 4; i++) sparkle(r.left + r.width / 2 + (Math.random() - 0.5) * 26, r.top + (Math.random() - 0.5) * 16);
    cat.querySelector('.wander-say')?.remove();
    const say = document.createElement('i');
    say.className = 'wander-say';
    say.textContent = ['골골골…', '(루나가 별빛에 눈을 가늘게 뜹니다)', '야옹!', '(루나가 당신 손에 머리를 비빕니다)'][n++ % 4];
    cat.appendChild(say);
  });
}
