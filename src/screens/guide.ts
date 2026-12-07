// 처음 온 견습생을 위한 안내: 세계관 소개 슬라이드 + 의뢰 유형을 처음 만날 때의 짧은 설명.
import type { StageType } from '../content';
import { TYPE_LABEL } from '../content';
import { progress, saveProgress } from '../progress';
import { magicCircle } from '../fx/magicCircle';
import { closeModal } from './ui';
import { REQUESTERS } from '../lore';
import { sfx } from '../audio';
import { settings, updateSettings } from '../settings';
import { escapeHtml } from '../md';

export function hasSeen(key: string): boolean {
  return (progress.seen ?? []).includes(key);
}

export function markSeen(key: string) {
  progress.seen = Array.from(new Set([...(progress.seen ?? []), key]));
  saveProgress();
}

interface Slide {
  art: string;
  title: string;
  body: string;
  /** 본문 아래에 덧붙는 내용 (마지막 안내 장의 이름 칸 등) */
  extra?: () => string;
}

const CRYSTAL_ART = `<svg viewBox="0 0 40 48" class="g-crystal"><polygon points="20,1 37,14 31,46 9,46 3,14" fill="#4a1240" stroke="#ff6fb5"/><polygon points="20,1 37,14 20,20 3,14" fill="#a8327e"/><polygon points="20,20 31,46 9,46" fill="#2a0824"/></svg>`;

const INTRO: Slide[] = [
  {
    art: `<div class="g-circle">${magicCircle({ code: true })}</div>`,
    title: '아스트라 서고에 온 것을 환영해요',
    body: '별빛이 꺼진 이 탑에서는 <b>파이썬 코드가 곧 주문</b>이에요. 의뢰를 풀어 주문을 완성할 때마다 꺼진 별이 하나씩 다시 빛나요.',
  },
  {
    art: `<div class="g-scrolls"><span>의뢰 1</span><span class="cur">의뢰 2<i></i></span><span>의뢰 3</span></div>`,
    title: '의뢰 두루마리',
    body: '위쪽 레일에 의뢰가 차례로 들어와요. 두루마리 아래 막대가 <b>남은 시간</b>이에요. 빨리 풀수록 보너스 점수, 연속으로 맞히면 <b>콤보</b> 배율이 붙어요.',
  },
  {
    art: `<div class="g-keys"><kbd>시험 시전</kbd><kbd class="pri">시전 ✦</kbd></div>`,
    title: '시험 시전과 시전',
    body: '<b>시험 시전</b>은 첫 번째 예제로 마음껏 실행해 보는 연습이에요(벌칙 없음). <b>시전</b>을 누르면 모든 시험으로 채점해요. 단축키는 <kbd>Ctrl</kbd>+<kbd>Enter</kbd>.',
  },
  {
    art: `<div class="g-crystals">${CRYSTAL_ART}${CRYSTAL_ART}<span class="empty">${CRYSTAL_ART}</span></div>`,
    title: '그림자 결정을 조심하세요',
    body: '틀리면 결정 1개, 시간이 다 되면 2개가 쌓여요. <b>6개가 차면 실패</b>. 막히면 <b>힌트</b>를 보세요(점수는 조금 깎여요). 틀린 의뢰는 <b>오답 노트</b>에 모여요.',
  },
  {
    art: `<div class="g-friends">${REQUESTERS.map((r, i) => `<span style="--i:${i}">${r.icon}</span>`).join('')}</div>`,
    title: '서고의 친구들',
    body: '의뢰는 부엉이 사서 오르, 꼬마 용 키키 같은 <b>서고의 친구들</b>이 맡겨요. 많이 도울수록 친해지고, <b>업적 전시실</b>에서 친밀도를 볼 수 있어요. 가끔 하늘을 가르는 <b>별똥별</b>도 놓치지 마세요.',
  },
  {
    art: `<div class="g-stars">★★★</div>`,
    title: '별을 모아 탑을 오르세요',
    body: '별 1개면 다음 의뢰가 열려요. 그림자 결정 없이, 힌트 없이 풀면 별 3개! 처음이라면 <b>0층</b>부터, 파이썬을 조금 안다면 <b>1층</b>부터 시작해도 좋아요.',
    extra: () => `<label class="intro-name"><span>서고 친구들이 뭐라고 부를까요?</span>
      <input id="intro-name" class="name-input" maxlength="10" placeholder="견습생" autocomplete="off" spellcheck="false" value="${escapeHtml(settings.name)}" /></label>
      <small class="intro-name-tip">비워 두면 "견습생"이라고 불러요. 설정에서 언제든 바꿀 수 있어요.</small>`,
  },
];

const TYPE_SLIDE: Record<StageType, Slide> = {
  blank: {
    art: `<pre class="g-code">mana = <span class="g-blank">10</span>\nprint(mana + 1)</pre>`,
    title: `새 의뢰 유형: ${TYPE_LABEL.blank}`,
    body: '주문서의 <b>빈칸</b>을 눌러 알맞은 코드를 적으세요. 빈칸 안에서 <kbd>Enter</kbd>를 누르면 다음 빈칸으로 넘어가고, 다 채웠으면 바로 시전돼요.',
  },
  predict: {
    art: `<pre class="g-code">a = 3\nprint(a * 2)</pre><div class="g-arrow">→ <b>6</b></div>`,
    title: `새 의뢰 유형: ${TYPE_LABEL.predict}`,
    body: '코드를 <b>실행하지 않고</b> 머릿속으로 따라가서 결과를 맞히세요. 보기를 고르거나, 출력될 내용을 그대로 적으면 돼요. 에러가 날 것 같으면 "에러"를 고르세요.',
  },
  block: {
    art: `<pre class="g-code">def double(x):\n    <span class="g-blank">return x * 2</span></pre>`,
    title: `새 의뢰 유형: ${TYPE_LABEL.block}`,
    body: '<b>함수의 몸통</b>을 완성하세요. 채점은 함수를 여러 값으로 불러 <code>return</code>한 값을 비교해요. <code>print</code>가 아니라 <code>return</code>!',
  },
  full: {
    art: `<pre class="g-code"><span class="g-dim">입력</span> 3 4\n<span class="g-dim">출력</span> 7</pre>`,
    title: `새 의뢰 유형: ${TYPE_LABEL.full}`,
    body: '빈 주문서에 <b>처음부터 끝까지</b> 작성하세요. 코딩테스트처럼 <code>input()</code>으로 읽고 <code>print()</code>로 출력해요. 출력 형식(공백, 줄바꿈)까지 정확히!',
  },
  debug: {
    art: `<pre class="g-code">a = input()\n<span class="g-cursed">print(a + 1)</span></pre>`,
    title: `새 의뢰 유형: ${TYPE_LABEL.debug}`,
    body: '먼저 <b>저주받은 줄을 모두 눌러 지목</b>하고 <b>저주 지목</b>을 누르세요. 맞으면 에디터가 열리고, 고쳐서 시전하면 돼요. 잘못 지목하면 그림자 결정이 쌓여요.',
  },
};

/** 슬라이드 안내 창을 띄우고, 닫히면 resolve */
function showSlides(slides: Slide[], finalLabel: string): Promise<void> {
  return new Promise((resolve) => {
    let i = 0;
    const back = document.createElement('div');
    back.className = 'modal-backdrop guide-backdrop';
    document.body.appendChild(back);
    const close = () => {
      closeModal(back);
      document.removeEventListener('keydown', onKey);
      resolve();
    };
    const onKey = (e: KeyboardEvent) => {
      // 이름 칸에서 글자를 고칠 땐 ←/→로 책장이 넘어가지 않게
      if ((e.target as HTMLElement).tagName === 'INPUT' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (i < slides.length - 1) go(i + 1, 1);
        else close();
      } else if (e.key === 'ArrowLeft' && i > 0) go(i - 1, -1);
    };
    document.addEventListener('keydown', onKey);
    back.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement;
      if (t.id === 'intro-name') updateSettings({ name: t.value.replace(/[<>&"]/g, '').slice(0, 10) });
    });
    // 휴대폰: 좌우로 밀어 책장을 넘긴다
    let sx = 0;
    let sy = 0;
    back.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    back.addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(e.clientY - sy) * 1.5) return;
      if (dx < 0 && i < slides.length - 1) go(i + 1, 1);
      else if (dx > 0 && i > 0) go(i - 1, -1);
    });
    const go = (n: number, dir = 0) => {
      i = n;
      if (dir) sfx.page();
      const s = slides[i];
      const last = i === slides.length - 1;
      back.innerHTML = `
        <div class="panel modal guide ${dir ? `turned turn-${dir > 0 ? 'next' : 'prev'}` : ''}" role="dialog" aria-modal="true" aria-labelledby="guide-title">
          <div class="guide-art" aria-hidden="true">${s.art}</div>
          <h2 id="guide-title">${s.title}</h2>
          <p class="guide-body">${s.body}</p>
          ${s.extra ? s.extra() : ''}
          ${slides.length > 1 ? `<div class="guide-dots" aria-hidden="true">${slides.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>` : ''}
          <div class="actions center">
            ${slides.length > 1 && !last ? '<button class="btn btn-ghost" data-g="skip">건너뛰기</button>' : ''}
            ${i > 0 ? '<button class="btn btn-ghost" data-g="prev">이전</button>' : ''}
            <button class="btn btn-primary" data-g="next">${last ? finalLabel : '다음 ✦'}</button>
          </div>
        </div>`;
      back.querySelector('[data-g="skip"]')?.addEventListener('click', close);
      back.querySelector('[data-g="prev"]')?.addEventListener('click', () => go(i - 1, -1));
      back.querySelector<HTMLButtonElement>('[data-g="next"]')!.addEventListener('click', () => (last ? close() : go(i + 1, 1)));
      back.querySelector<HTMLButtonElement>('[data-g="next"]')!.focus();
    };
    go(0);
  });
}

export async function showIntro(): Promise<void> {
  await showSlides(INTRO, '서고에 들어가기 ✦');
  markSeen('intro');
}

/** 해당 의뢰 유형을 처음 만났으면 설명을 보여 준다 */
export async function introduceType(type: StageType): Promise<void> {
  const key = `type:${type}`;
  if (hasSeen(key)) return;
  await showSlides([TYPE_SLIDE[type]], '알겠어요 ✦');
  markSeen(key);
}
