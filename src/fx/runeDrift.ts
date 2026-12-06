// 서고의 공기 속을 떠도는 룬: 파이썬 낱말이 희미하게 떠올랐다 사라진다.
import { settings } from '../settings';

const WORDS = ['def', 'for', 'in', 'if', 'else', 'while', 'return', 'print', 'range', 'len', 'True', 'None', 'import', 'lambda', 'yield', 'class', 'try', 'with', 'and', 'not', '[ ]', '{ }', ':', '==', '+=', 'str', 'int', 'list', 'dict'];

/** host 안에서 몇 초마다 룬 하나를 띄운다. host가 화면에서 사라지면 스스로 멈춘다. */
export function driftRunes(host: HTMLElement, every = 2600) {
  if (settings.reduceMotion || settings.lite) return;
  const layer = document.createElement('div');
  layer.className = 'rune-drift';
  layer.setAttribute('aria-hidden', 'true');
  host.prepend(layer);
  const spawn = () => {
    if (!layer.isConnected || host.classList.contains('leaving')) return clearInterval(timer);
    if (document.hidden || layer.childElementCount > 6) return;
    const r = document.createElement('span');
    r.textContent = WORDS[Math.floor(Math.random() * WORDS.length)];
    r.style.left = `${8 + Math.random() * 84}%`;
    r.style.top = `${45 + Math.random() * 45}%`;
    r.style.setProperty('--drift', `${(Math.random() - 0.5) * 60}px`);
    r.style.setProperty('--size', `${12 + Math.random() * 10}px`);
    r.style.animationDuration = `${6 + Math.random() * 3}s`;
    if (Math.random() < 0.3) r.classList.add('teal');
    layer.appendChild(r);
    r.addEventListener('animationend', () => r.remove(), { once: true });
  };
  const timer = window.setInterval(spawn, every);
  setTimeout(spawn, 600);
}
