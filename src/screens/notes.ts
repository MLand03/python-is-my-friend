import { chapters, findProblem, TYPE_LABEL, type ProblemRef } from '../content';
import { progress, saveProgress } from '../progress';
import { md, escapeHtml } from '../md';
import { highlightPython } from '../highlight';
import { mount, $, setTitleSoon } from './ui';
import { showMap } from './map';
import { startStage } from './stage';
import { requesterFor } from '../lore';

/** 오답 노트: 틀리거나 시간이 지나 놓친 의뢰를 모아 다시 풀게 한다. */
export function showNotes(toast?: string) {
  const refs = progress.wrong.map(findProblem).filter((r): r is ProblemRef => !!r);
  // 콘텐츠가 바뀌어 사라진 문제 id는 정리
  if (refs.length !== progress.wrong.length) {
    progress.wrong = refs.map((r) => r.problem.id);
    saveProgress();
  }

  const groups = chapters
    .map((ch) => ({ ch, items: refs.filter((r) => r.chapter === ch) }))
    .filter((g) => g.items.length > 0);

  const body = groups.length
    ? groups
        .map(
          (g) => `
      <section class="note-group">
        <h3>${g.ch.chapter}층 · ${g.ch.title} <small>${g.items.length}개</small></h3>
        ${g.items
          .map(
            (r, k) => `
          <article class="note-card panel" style="--i:${k}">
            <span class="shade" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <header>
              <span class="badge">${r.problem.id}</span>
              <span class="note-type">${TYPE_LABEL[r.stage.type]}</span>
              <span class="note-who" title="${escapeHtml(requesterFor(r.problem.id).name)}의 의뢰가 아직 남아 있어요">${requesterFor(r.problem.id).icon}<small>기다리는 중</small></span>
              <button class="btn btn-primary btn-small" data-id="${r.problem.id}">다시 풀기 ✦</button>
            </header>
            <div class="note-prompt">${md(r.problem.prompt.split('\n\n')[0])}</div>
            ${r.problem.code ? `<pre class="code-view note-code">${highlightPython(r.problem.code)}</pre>` : ''}
            <details class="note-answer">
              <summary>모범 주문 보기</summary>
              <pre class="code-view">${(r.problem.type ?? r.stage.type) === 'predict' ? escapeHtml(r.problem.solution) : highlightPython(r.problem.solution)}</pre>
              <div class="explain-line">✦ ${md(r.problem.explain)}</div>
            </details>
          </article>`,
          )
          .join('')}
      </section>`,
        )
        .join('')
    : `<div class="notes-empty">
        <div class="empty-glyph" aria-hidden="true">✧</div>
        <p>오답 노트가 깨끗해요.</p>
        <p class="tiny">의뢰를 틀리거나 시간 안에 못 풀면 여기에 모여요. 다시 풀어 맞히면 사라집니다.</p>
      </div>`;

  setTitleSoon('📜 오답 노트');
  const el = mount(`
    <div class="notes-screen">
      <header class="map-header">
        <button class="btn btn-ghost" id="back">← 별자리로</button>
        <div>
          <div class="floor">그림자가 남은 의뢰 ${refs.length}개</div>
          <h2>오답 노트</h2>
        </div>
        ${refs.length ? '<button class="btn btn-ghost" id="all">전부 이어서 풀기</button>' : ''}
      </header>
      ${toast ? `<div class="toast" role="status">${escapeHtml(toast)}</div>` : ''}
      <div class="notes-body">${body}</div>
    </div>`);

  $(el, '#back').addEventListener('click', () => showMap());
  el.querySelectorAll<HTMLButtonElement>('[data-id]').forEach((b) =>
    b.addEventListener('click', () => {
      const r = findProblem(b.dataset.id!);
      if (r) startStage(r.chapter, { ...r.stage, id: r.stage.id, problems: [r.problem] }, { review: true });
    }),
  );
  // 전부 풀기: 첫 문제와 같은 유형의 오답을 한 번에 묶어 연속으로 푼다 (유형마다 작업 화면이 다르기 때문)
  el.querySelector('#all')?.addEventListener('click', () => {
    const first = refs[0];
    const same = refs.filter((r) => r.stage.type === first.stage.type).map((r) => r.problem);
    startStage(first.chapter, { ...first.stage, problems: same }, { review: true });
  });
}
