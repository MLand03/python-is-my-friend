// 층마다 하나씩, 지도 구석에 접힌 쪽지가 숨어 있다. 찾아 펼치면 파이썬에 얽힌 짧은 이야기.
import { progress, saveProgress } from '../progress';
import { sfx } from '../audio';
import { sparkle } from '../stars';
import { showToast, checkAchievements } from '../achievements';

export const NOTES: string[] = [
  '파이썬이라는 이름은 뱀이 아니라 영국 코미디 「몬티 파이썬의 비행 서커스」에서 왔대요.',
  '파이썬은 1989년 크리스마스 연휴에 귀도 반 로섬이 취미로 만들기 시작한 언어예요.',
  '파이썬에선 변수에 이름표를 붙일 뿐이에요. a = b 는 상자를 복사하는 게 아니라 같은 물건에 이름표를 하나 더 다는 일.',
  '0.1 + 0.2 는 정확히 0.3이 아니에요. 컴퓨터는 소수를 2진수로 저장해서 아주 작은 오차가 생기거든요.',
  'True + True 는 2예요. 파이썬에서 True는 사실 1, False는 0인 정수의 친척이랍니다.',
  '문자열에 * 를 쓰면 반복돼요. "별" * 3 → "별별별". 서고의 장식은 이렇게 만들어요.',
  'range(10**100) 도 순식간에 만들어져요. 수를 미리 다 만들지 않고, 필요할 때 하나씩 꺼내거든요.',
  '리스트의 -1번은 맨 끝이에요. 뒤에서부터 세는 번호표가 따로 있는 셈이지요.',
  '들여쓰기가 문법인 언어는 드물어요. 파이썬은 "보기 좋은 코드가 곧 맞는 코드"가 되도록 일부러 이렇게 만들었대요.',
  '사전(dict)은 파이썬 3.7부터 넣은 순서를 기억해요. 그 전엔 순서가 뒤죽박죽일 수도 있었어요.',
  '함수도 값이에요. 변수에 담고, 리스트에 넣고, 다른 함수에 건넬 수 있어요. 주문을 주문서에 끼워 넣는 것처럼.',
  'a, b = b, a 한 줄이면 두 값을 바꿀 수 있어요. 임시 상자가 필요 없는 파이썬의 작은 마법.',
  'for 문에도 else 가 붙을 수 있어요. break 없이 끝까지 돌았을 때만 실행되는 숨은 문이에요.',
  '정수는 아무리 커져도 넘치지 않아요. 2 ** 1000 도 끝까지 정확하게 계산해 준답니다.',
  '__init__ 처럼 앞뒤로 밑줄 두 개가 붙은 이름은 "던더(dunder)" 메서드라고 불러요. double underscore의 줄임말.',
  '파이썬 공식 문서의 예제 변수 이름엔 spam, eggs 가 자주 나와요. 이것도 몬티 파이썬의 유명한 장면에서 왔대요.',
  'try 문의 finally 는 무슨 일이 있어도 실행돼요. 주문이 실패해도 등불은 꼭 끄고 나가는 사서처럼.',
  '제너레이터는 yield 에서 잠시 멈췄다가, 다음에 부르면 그 자리부터 이어서 일해요. 책갈피를 꽂아 둔 책처럼.',
  'import this 를 실행하면 「파이썬의 선」이 나와요. "아름다움이 추함보다 낫다"로 시작하는 열아홉 줄의 격언이에요.',
];

// 쪽지를 숨길 만한 자리 (별·화살표와 덜 겹치는 가장자리 쪽, %)
const SPOTS: [number, number][] = [[7, 10], [93, 90], [52, 5], [5, 86], [95, 14], [30, 95], [72, 4], [3, 48], [97, 55], [62, 96], [20, 3], [84, 97], [3, 25], [97, 35], [40, 50], [14, 64], [86, 72], [50, 97], [28, 30], [70, 28]];

export function placeNote(field: HTMLElement, chapter: number) {
  const text = NOTES[chapter];
  if (!text) return;
  const found = (progress.notesFound ?? []).includes(chapter);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `hidden-note ${found ? 'found' : ''}`;
  field.appendChild(b);
  // 층마다 정해진 순서로 자리를 돌아보며, 별·이름표·화살표와 겹치지 않는 첫 자리에 숨긴다
  const blockers = [...field.querySelectorAll<HTMLElement>('.star-node, .star-node .label, .star-node .rating, .quest-giver, .floor-arrow')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
  let x = 0;
  let y = 0;
  for (let k = 0; k < SPOTS.length; k++) {
    [x, y] = SPOTS[(chapter * 7 + 3 + k) % SPOTS.length];
    b.style.left = `${x}%`;
    b.style.top = `${y}%`;
    const a = b.getBoundingClientRect();
    const pad = 6;
    if (!blockers.some((r) => !(a.right + pad < r.left || a.left - pad > r.right || a.bottom + pad < r.top || a.top - pad > r.bottom))) break;
  }
  b.setAttribute('aria-label', found ? '찾았던 쪽지 다시 읽기' : '접힌 쪽지');
  b.dataset.silent = '1';
  b.innerHTML = '<i></i>';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.page();
    field.querySelector('.note-say')?.remove();
    const say = document.createElement('div');
    say.className = 'note-say';
    say.setAttribute('role', 'status');
    say.innerHTML = '<b>📜 숨은 쪽지</b><p></p>';
    say.querySelector('p')!.textContent = text;
    // 말풍선이 화면 밖으로 잘리지 않게 가운데 쪽으로 끌어당김
    const fw = field.clientWidth;
    const half = Math.min(300, fw * 0.8) / 2 + 6;
    say.style.left = `${Math.min(fw - half, Math.max(half, (x / 100) * fw))}px`;
    say.style.top = `${y > 50 ? y - 4 : y + 4}%`;
    say.classList.add(y > 50 ? 'up' : 'down');
    field.appendChild(say);
    setTimeout(() => say.remove(), 9000);
    say.addEventListener('click', () => say.remove());
    if (!b.classList.contains('found')) {
      b.classList.add('found');
      const list = (progress.notesFound ??= []);
      if (!list.includes(chapter)) list.push(chapter);
      saveProgress();
      const r = b.getBoundingClientRect();
      for (let i = 0; i < 8; i++) sparkle(r.left + r.width / 2 + (Math.random() - 0.5) * 30, r.top + r.height / 2 + (Math.random() - 0.5) * 30);
      checkAchievements();
      showToast('📜', '숨은 쪽지를 찾았어요', `${list.length} / ${NOTES.length}`, '업적 전시실에서 다시 읽을 수 있어요.', 'note-toast');
    }
  });
}
