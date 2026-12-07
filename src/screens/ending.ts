// 엔딩: 마지막 층의 마지막 의뢰를 처음 완수했을 때 한 번 보여 준다(타이틀의 안내에서 다시 볼 수 있음).
import { chapters } from '../content';
import { progress, chapterStars, saveProgress } from '../progress';
import { stats, currentTitle } from '../achievements';
import { mount, $, setTitleSoon } from './ui';
import { magicCircle } from '../fx/magicCircle';
import { burst } from '../stars';
import { sfx } from '../audio';
import { escapeHtml } from '../md';
import { REQUESTERS, hasBatchim, starName } from '../lore';
import { settings } from '../settings';

/** 이름을 알려 줬다면 별자리가 기억하는 이름이 바로 그 이름이 된다 */
function story(): string[] {
  const n = settings.name.trim();
  if (!n) return STORY;
  return STORY.map((l) => (l.startsWith('이제 서고의 별자리는') ? `이제 서고의 별자리는 "${n}"${hasBatchim(n) ? '이라는' : '라는'} 이름을 기억합니다.` : l));
}

const STORY = [
  '그림자 결정이 마지막으로 부서지던 밤,',
  '아스트라 서고의 모든 층에 별빛이 다시 켜졌습니다.',
  '처음엔 빈칸 하나를 채우는 것도 낯설었지요.',
  '그러나 당신은 주문의 결과를 읽어 내고,',
  '스스로 주문을 엮고, 저주받은 줄을 찾아 고쳤습니다.',
  '이제 서고의 별자리는 당신의 이름을 기억합니다.',
  '하지만 주문의 세계는 끝이 없어요.',
  '새로운 문제 앞에서 오늘처럼 한 줄씩 시전해 나가세요.',
];

export function isGameComplete(): boolean {
  return chapters.every((c) => c.stages.every((s) => (progress.stars[s.id] ?? 0) > 0));
}

export function showEnding(onDone: () => void) {
  const total = chapters.reduce((s, c) => s + chapterStars(c), 0);
  const max = chapters.reduce((s, c) => s + c.stages.length * 3, 0);
  const problems = chapters.reduce((s, c) => s + c.stages.reduce((t, st) => t + st.problems.length, 0), 0);
  const st = stats();
  progress.seen = Array.from(new Set([...(progress.seen ?? []), 'ending']));
  saveProgress();

  setTitleSoon('🌟 아스트라의 별');
  const el = mount(`
    <div class="ending-screen">
      <div class="ending-circle">${magicCircle()}</div>
      <div class="ending-scroll">
        <div class="ending-roll">
          <div class="floor">아스트라 서고 · 모든 층 정복</div>
          <h1 class="ending-title">별의 정상에 서다</h1>
          ${story().map((l, i) => `<p class="ending-line" style="animation-delay:${0.8 + i * 1.1}s">${escapeHtml(l)}</p>`).join('')}
          <div class="ending-stats" style="animation-delay:${0.8 + STORY.length * 1.1}s">
            <div><small>정복한 층</small><b>${chapters.length}</b></div>
            <div><small>모은 별</small><b>${total} / ${max}</b></div>
            <div><small>서고의 의뢰</small><b>${problems}</b></div>
            <div><small>최고 콤보</small><b>${st.bestCombo}</b></div>
          </div>
          ${starRiver(1.0 + STORY.length * 1.1)}
          ${friendsLine(st.helped ?? {}, 1.2 + STORY.length * 1.1)}
          <p class="ending-rank" style="animation-delay:${1.6 + STORY.length * 1.1}s">${settings.name.trim() ? `${escapeHtml(settings.name.trim())}님의` : '당신의'} 칭호: <b>${escapeHtml(currentTitle().name)}</b></p>
          <p class="tiny ending-tip" style="animation-delay:${2.2 + STORY.length * 1.1}s">별 3개를 모두 모으면 더 높은 칭호와 업적이 기다리고 있어요.</p>
          <div class="actions center ending-actions" style="animation-delay:${2.4 + STORY.length * 1.1}s">
            <button class="btn btn-primary btn-large" id="done">서고로 돌아가기 ✦</button>
          </div>
        </div>
      </div>
      <button class="btn btn-ghost btn-small ending-skip" id="skip">건너뛰기</button>
    </div>`);

  const finish = () => onDone();
  $(el, '#done').addEventListener('click', finish);
  $(el, '#skip').addEventListener('click', () => {
    el.classList.add('skipped');
    $(el, '#skip').remove();
  });

  sfx.clear();
  const fireworks = setInterval(() => {
    if (!el.isConnected) return clearInterval(fireworks);
    burst(Math.random() * innerWidth, innerHeight * (0.15 + Math.random() * 0.5), 50);
  }, 1400);
  STORY.forEach((_, i) => setTimeout(() => el.isConnected && sfx.star(i % 3), 800 + i * 1100));
}

/** 함께한 의뢰인들이 한 줄로 서서 배웅한다 */
function friendsLine(helped: Record<string, number>, delay: number) {
  const met = REQUESTERS.filter((r) => (helped[r.name] ?? 0) > 0);
  if (!met.length) return '';
  const best = met.reduce((a, b) => ((helped[b.name] ?? 0) > (helped[a.name] ?? 0) ? b : a));
  return `<div class="ending-friends" style="animation-delay:${delay}s">
    <small>서고의 친구들이 배웅합니다</small>
    <div class="ef-row">${met.map((r) => `<span title="${escapeHtml(r.name)} · ${helped[r.name]}번">${r.icon}<i>${helped[r.name]}</i></span>`).join('')}</div>
    <p>${best.icon} ${escapeHtml(best.thanks)}</p>
  </div>`;
}

/** 밝힌 별들의 이름이 은하수처럼 천천히 흘러간다. 별 3개로 밝힌 별은 금빛으로. */
function starRiver(delay: number) {
  const items = chapters
    .flatMap((c) => c.stages)
    .filter((st) => (progress.stars[st.id] ?? 0) > 0)
    .map((st) => `<span class="${(progress.stars[st.id] ?? 0) >= 3 ? 'gold' : ''}">✦ ${escapeHtml(starName(st.id))}</span>`)
    .join('');
  if (!items) return '';
  return `<div class="star-river" style="animation-delay:${delay}s" aria-label="밝힌 별들">
    <small>당신이 밝힌 별들</small>
    <div class="sr-track"><div class="sr-flow">${items}<span class="sr-dup" aria-hidden="true">${items}</span></div></div>
  </div>`;
}
