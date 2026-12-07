// 어디서든 ? 를 누르면 지금 쓸 수 있는 단축키가 작은 두루마리로 펼쳐진다.
import { closeModal } from './ui';
import { sfx } from '../audio';

const k = (s: string) => s.split('+').map((x) => `<kbd>${x}</kbd>`).join('+');

const GROUPS: { title: string; rows: [string, string][] }[] = [
  { title: '별자리 지도', rows: [['←/→', '아래·위 층으로'], ['1~9', '그 번호의 별 열기']] },
  {
    title: '의뢰 중',
    rows: [
      ['Ctrl+Enter', '시전'],
      ['Enter', '빈칸: 다음 빈칸 / 다 채우면 시전'],
      ['Tab', '주문서에 들여쓰기'],
      ['Esc', '의뢰 그만두기'],
    ],
  },
  { title: '결과', rows: [['Enter', '다음 의뢰'], ['R', '다시 도전'], ['Esc', '별자리로']] },
  { title: '안내 두루마리', rows: [['←/→', '책장 넘기기'], ['Esc', '닫기']] },
];

export function initShortcutCard() {
  document.addEventListener('keydown', (e) => {
    if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const open = document.querySelector<HTMLElement>('.keys-backdrop');
    if (open) return closeModal(open);
    if (document.querySelector('.modal-backdrop')) return;
    e.preventDefault();
    show();
  });
}

function show() {
  sfx.page();
  const back = document.createElement('div');
  back.className = 'modal-backdrop keys-backdrop';
  back.innerHTML = `
    <div class="panel modal keys-card" role="dialog" aria-modal="true" aria-labelledby="keys-title">
      <h2 id="keys-title">✦ 단축 주문</h2>
      ${GROUPS.map((g) => `<section><h3>${g.title}</h3><dl>${g.rows.map(([a, b]) => `<dt>${k(a)}</dt><dd>${b}</dd>`).join('')}</dl></section>`).join('')}
      <p class="tiny">언제든 <kbd>?</kbd> 를 누르면 다시 볼 수 있어요.</p>
      <div class="actions center"><button class="btn btn-primary" data-k="close">알겠어요 ✦</button></div>
    </div>`;
  document.body.appendChild(back);
  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    closeModal(back);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  document.addEventListener('keydown', onKey, true);
  back.addEventListener('click', (e) => e.target === back && close());
  back.querySelector<HTMLButtonElement>('[data-k="close"]')!.addEventListener('click', close);
  back.querySelector<HTMLButtonElement>('[data-k="close"]')!.focus();
}
