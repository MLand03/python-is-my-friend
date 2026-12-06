import type { Chapter, Stage } from '../content';
import { TYPE_LABEL, nextStageOf, chapters } from '../content';
import { md, escapeHtml } from '../md';
import { recordStage } from '../progress';
import { burst } from '../stars';
import { mount, $ } from './ui';
import { magicCircle } from '../fx/magicCircle';
import { showMap } from './map';
import { startStage } from './stage';
import { sfx } from '../audio';

export interface StageOutcome {
  chapter: Chapter;
  stage: Stage;
  cleared: boolean;
  stars: number;
  score: number;
  maxCombo: number;
  shadow: number;
  wrongIds: string[];
}

export function showResult(o: StageOutcome) {
  recordStage(o.stage.id, o.stars, o.cleared ? o.score : 0, o.wrongIds);
  const next = o.cleared ? nextStageOf(o.stage) : undefined;
  const nextIsNewFloor = next && next.chapter !== o.chapter;

  const cards = o.stage.problems
    .map(
      (p, i) => `
      <details class="explain-card ${o.wrongIds.includes(p.id) ? 'missed' : ''}">
        <summary>의뢰 ${i + 1} ${o.wrongIds.includes(p.id) ? '· 다시 볼 것' : ''}</summary>
        <div class="explain-body">
          ${md(p.prompt)}
          <div class="work-title">모범 주문</div>
          <pre class="code-view">${escapeHtml(p.solution)}</pre>
          <p class="explain-line">✦ ${md(p.explain)}</p>
        </div>
      </details>`,
    )
    .join('');

  const el = mount(`
    <div class="result-screen">
      <div class="panel result-panel">
        <div class="floor">${o.stage.id} · ${TYPE_LABEL[o.stage.type]}</div>
        <h2>${o.cleared ? '의뢰 완수' : '그림자에 잠식당했어요'}</h2>
        <div class="result-emblem">
          <div class="result-circle ${o.cleared ? '' : 'dim'}">${magicCircle()}</div>
          <div class="big-stars">${[0, 1, 2].map((i) => `<span class="${i < o.stars ? 'on' : ''}" style="animation-delay:${0.3 + i * 0.35}s">★</span>`).join('')}</div>
        </div>
        <div class="result-stats">
          <div><small>점수</small><b>${o.score}</b></div>
          <div><small>최대 콤보</small><b>${o.maxCombo}</b></div>
          <div><small>그림자 결정</small><b>${o.shadow}</b></div>
        </div>
        <div class="actions center">
          <button class="btn btn-ghost" id="map">별자리로</button>
          <button class="btn btn-ghost" id="retry">다시 도전</button>
          ${next ? `<button class="btn btn-primary" id="next">${nextIsNewFloor ? '다음 층으로 ✦' : '다음 의뢰 ✦'}</button>` : ''}
        </div>
      </div>
      <div class="panel cards-panel">
        <div class="orb-title">해설 카드</div>
        ${cards}
      </div>
    </div>`);

  $(el, '#map').addEventListener('click', () => showMap(chapters.indexOf(o.chapter)));
  $(el, '#retry').addEventListener('click', () => startStage(o.chapter, o.stage));
  if (next) $(el, '#next').addEventListener('click', () => startStage(next.chapter, next.stage));
  if (o.cleared) {
    sfx.clear();
    for (let i = 0; i < o.stars; i++) setTimeout(() => sfx.star(i), 500 + i * 350);
    const r = $(el, '.big-stars').getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 140);
  }
}
