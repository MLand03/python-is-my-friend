// 오래 공부하면 부엉이 사서 오르가 잠깐 쉬어 가라고 귀띔한다 (화면이 보이는 동안 50분마다)
import { sfx } from '../audio';

const LINES = [
  '벌써 50분째 주문을 엮고 있어요. 창밖 별을 잠깐 보며 눈을 쉬어 볼까요?',
  '부엉! 한참 집중했네요. 물 한 모금 마시고 오면 주문이 더 잘 풀려요.',
  '어깨를 쭉 펴 보세요. 별들도 가끔은 자리를 바꿔 쉰답니다.',
];
const LIMIT = 50 * 60;

let active = 0;
let shown = 0;

export function initRestNote() {
  setInterval(() => {
    if (document.hidden) return;
    active += 30;
    if (active < LIMIT) return;
    // 의뢰가 긴박한 순간이나 창이 열려 있으면 조금 미룬다
    if (document.querySelector('.stage-screen.tension, .modal-backdrop, .countdown')) return;
    active = 0;
    show(LINES[shown++ % LINES.length]);
  }, 30000);
}

export function show(text: string) {
  const n = document.createElement('div');
  n.className = 'hour-bell rest-note';
  n.setAttribute('role', 'status');
  n.innerHTML = `<b>🦉 오르의 귀띔</b><span></span>`;
  n.querySelector('span')!.textContent = text;
  document.body.appendChild(n);
  sfx.voice('🦉', 0.6);
  setTimeout(() => n.remove(), 6200);
}
