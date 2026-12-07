// 아주 가끔(지도에 머물 때, 한 번 켤 때 한 번까지) 서고 하늘에 오로라가 피었다 진다
import { settings } from '../settings';
import { sfx } from '../audio';

let shown = false;

export function maybeAurora(host: HTMLElement, chance = 0.12, delay = 20000 + Math.random() * 20000) {
  if (shown || settings.lite || Math.random() > chance) return;
  setTimeout(() => {
    if (shown || !host.isConnected || document.hidden || document.querySelector('.modal-backdrop')) return;
    shown = true;
    bloom(host);
  }, delay);
}

export function bloom(host: HTMLElement) {
  const a = document.createElement('div');
  a.className = 'aurora';
  a.setAttribute('aria-hidden', 'true');
  a.innerHTML = '<i></i><i></i><i></i>';
  host.prepend(a);
  sfx.flow(2);
  const note = document.createElement('div');
  note.className = 'hour-bell';
  note.setAttribute('role', 'status');
  note.innerHTML = '<b>🌌 서고 하늘에 오로라가 피었어요</b><span>아주 드문 일이에요. 잠시 올려다볼까요?</span>';
  setTimeout(() => host.isConnected && document.body.appendChild(note), 1800);
  setTimeout(() => note.remove(), 8000);
  setTimeout(() => a.classList.add('fade'), 26000);
  setTimeout(() => a.remove(), 30000);
}
