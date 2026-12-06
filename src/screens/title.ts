import { mount, $ } from './ui';
import { showMap } from './map';
import { magicCircle } from '../fx/magicCircle';
import { openSettings } from './settings';

export function showTitle() {
  const el = mount(`
    <div class="title-screen">
      <div class="light-beams" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="title-circle">${magicCircle()}</div>
      <div class="title-content">
        <div class="title-ornament" aria-hidden="true">✦ ─── ✧ ─── ✦</div>
        <h1 class="game-title" data-text="아스트라 서고">아스트라 서고</h1>
        <p class="subtitle">파이썬 주문술 견습 과정</p>
        <button class="btn btn-primary btn-large" id="start"><span>서고에 들어가기</span></button>
        <button class="btn btn-ghost" id="settings">⚙ 설정</button>
        <p class="tiny">별빛이 꺼진 탑에서, 코드는 곧 주문이 된다.</p>
      </div>
    </div>`);
  $(el, '#start').addEventListener('click', () => showMap());
  $(el, '#settings').addEventListener('click', () => openSettings());
}
