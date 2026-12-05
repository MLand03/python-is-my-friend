import { mount, $ } from './ui';
import { showMap } from './map';

export function showTitle() {
  const el = mount(`
    <div class="title-screen">
      <div class="sigil" aria-hidden="true"></div>
      <h1 class="game-title">아스트라 서고</h1>
      <p class="subtitle">파이썬 주문술 견습 과정</p>
      <button class="btn btn-primary" id="start">서고에 들어가기</button>
      <p class="tiny">별빛이 꺼진 탑에서, 코드는 곧 주문이 된다.</p>
    </div>`);
  $(el, '#start').addEventListener('click', showMap);
}
