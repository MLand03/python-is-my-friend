import { mount, $ } from './ui';
import { showMap } from './map';
import { magicCircle } from '../fx/magicCircle';
import { openSettings } from './settings';
import { showIntro, hasSeen } from './guide';
import { chapters } from '../content';
import { progress, chapterStars, defaultChapterIndex } from '../progress';
import { showEnding } from './ending';
import { setSkyHue } from '../stars';
import { setBgmFloor, setBgmTension, sfx } from '../audio';
import { settings } from '../settings';
import { startRush } from './result';

export function showTitle() {
  setSkyHue(0);
  setBgmFloor(-1);
  setBgmTension(0);
  const total = chapters.reduce((s, c) => s + chapterStars(c), 0);
  const returning = total > 0;
  const ch = chapters[defaultChapterIndex()];
  const el = mount(`
    <div class="title-screen">
      <div class="light-beams" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="title-circle">${magicCircle()}</div>
      <div class="title-content">
        <div class="title-ornament" aria-hidden="true">✦ ─── ✧ ─── ✦</div>
        <h1 class="game-title" data-text="아스트라 서고">아스트라 서고</h1>
        <p class="subtitle">파이썬 주문술 견습 과정</p>
        <button class="btn btn-primary btn-large" id="start">
          <span>${returning ? '이어하기' : '서고에 들어가기'}</span>
        </button>
        ${returning ? `<div class="continue-info">${ch.chapter}층 · ${ch.title} &nbsp;★ ${total}${progress.wrong.length ? ` &nbsp;📜 ${progress.wrong.length}` : ''}</div>` : ''}
        <div class="title-sub">
          ${returning ? `<button class="btn btn-ghost" id="rush" title="깨운 층의 빈칸·예측 문제가 무작위로 쏟아져요">🌠 별똥별 러시${progress.rushBest ? ` <small>${progress.rushBest}</small>` : ''}</button>` : ''}
          <button class="btn btn-ghost" id="guide">📖 안내</button>
          <button class="btn btn-ghost" id="settings">⚙ 설정</button>
          ${hasSeen('ending') ? '<button class="btn btn-ghost" id="ending">🌟 엔딩</button>' : ''}
        </div>
        <p class="tiny">별빛이 꺼진 탑에서, 코드는 곧 주문이 된다.</p>
      </div>
    </div>`);
  let opening = false;
  $(el, '#start').addEventListener('click', async () => {
    if (opening) return;
    if (!hasSeen('intro') && !returning) await showIntro();
    opening = true;
    // 서고의 문이 열린다: 마법진이 빠르게 돌며 커지고 빛이 번진다
    if (!settings.reduceMotion) {
      $(el, '.title-screen').classList.add('opening');
      sfx.portal();
      await new Promise((r) => setTimeout(r, 650));
    }
    showMap();
  });
  $(el, '#guide').addEventListener('click', () => showIntro());
  $(el, '#settings').addEventListener('click', () => openSettings());
  el.querySelector('#rush')?.addEventListener('click', () => {
    if (!startRush(ch)) {
      const b = $(el, '#rush');
      b.textContent = '빈칸·예측 의뢰를 조금 더 깨워 주세요';
      b.setAttribute('disabled', '');
    }
  });
  el.querySelector('#ending')?.addEventListener('click', () => showEnding(showTitle));
}
