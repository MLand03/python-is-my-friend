import { ACHIEVEMENTS, unlocked, currentTitle, stats } from '../achievements';
import { mount, $, attachTilt } from './ui';
import { showMap } from './map';

/** 업적 전시실 */
export function showTrophies() {
  const have = unlocked();
  const t = currentTitle();
  const s = stats();
  const cards = ACHIEVEMENTS.map((a, i) => {
    const on = have.has(a.id);
    return `<div class="trophy ${on ? 'on' : ''}" title="${a.desc}" style="--i:${i}">
      <span class="t-icon" aria-hidden="true">${on ? a.icon : '?'}</span>
      <b>${a.name}</b>
      <small>${a.desc}</small>
    </div>`;
  }).join('');

  const el = mount(`
    <div class="notes-screen trophies-screen">
      <header class="map-header">
        <button class="btn btn-ghost" id="back">← 별자리로</button>
        <div>
          <div class="floor">업적 ${have.size} / ${ACHIEVEMENTS.length}</div>
          <h2>별빛 전시실</h2>
        </div>
      </header>
      <section class="title-card panel">
        <div class="tc-label">현재 칭호</div>
        <div class="tc-name">${t.name}</div>
        ${t.next ? `<div class="tc-next">별 ${t.next.need}개를 더 모으면 <b>${t.next.name}</b></div>` : '<div class="tc-next">최고 칭호에 도달했어요</div>'}
        <div class="tc-bar" aria-hidden="true"><i style="--k:${t.to ? Math.max(0.02, t.have / t.to).toFixed(3) : 1}"></i><span>★ ${t.have}${t.to ? ` / ${t.to}` : ''}</span></div>
        <div class="tc-stats">
          <span>클리어 <b>${s.clears}</b></span>
          <span>별 3개 <b>${s.perfects}</b></span>
          <span>최고 콤보 <b>${s.bestCombo}</b></span>
          <span>극복한 오답 <b>${s.conquered}</b></span>
        </div>
      </section>
      <div class="notes-body"><div class="trophy-grid">${cards}</div></div>
    </div>`);
  $(el, '#back').addEventListener('click', () => showMap());
  el.querySelectorAll<HTMLElement>('.trophy, .title-card').forEach((c) => attachTilt(c, c.classList.contains('title-card') ? 4 : 12));
}
