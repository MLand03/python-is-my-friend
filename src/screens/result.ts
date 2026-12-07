import type { Chapter, Stage } from '../content';
import { TYPE_LABEL, nextStageOf, chapters, buildRush } from '../content';
import { md, escapeHtml } from '../md';
import { highlightPython } from '../highlight';
import { LEXICON, RUNES } from '../lexicon';
import { luckyCat } from '../fx/wanderer';
import { requesterFor, requesterLine, starName, hasBatchim } from '../lore';
import { recordStage, progress, saveProgress, takeStreakNews } from '../progress';
import { burst, gloom, sparkle } from '../stars';
import { mount, $, setTitleSoon } from './ui';
import { magicCircle } from '../fx/magicCircle';
import { showMap } from './map';
import { startStage } from './stage';
import { sfx } from '../audio';
import { checkAchievements, recordOutcomeStats, stats, currentTitle, showToast } from '../achievements';
import { isGameComplete, showEnding } from './ending';

export interface StageOutcome {
  chapter: Chapter;
  stage: Stage;
  cleared: boolean;
  stars: number;
  score: number;
  maxCombo: number;
  shadow: number;
  wrongIds: string[];
  practice?: boolean;
  /** 가장 빨리 푼 의뢰 (번호, 걸린 초) */
  fastest?: { n: number; sec: number };
  /** 문제 id → 직접 써서 통과한 주문 */
  mySpells?: Record<string, string>;
}

export function showResult(o: StageOutcome) {
  const prevBest = progress.best[o.stage.id] ?? 0;
  const prevStars = progress.stars[o.stage.id] ?? 0;
  const newBest = o.cleared && prevBest > 0 && o.score > prevBest;
  const firstClear = o.cleared && prevStars === 0;
  const titleBefore = currentTitle().name;
  recordStage(o.stage.id, o.stars, o.cleared ? o.score : 0, o.wrongIds);
  const titleAfter = currentTitle().name;
  const rankUp = titleAfter !== titleBefore ? titleAfter : '';
  recordOutcomeStats({ cleared: o.cleared, stars: o.stars, maxCombo: o.maxCombo, shadow: o.shadow, type: o.stage.type, practice: !!o.practice });
  const solved = o.stage.problems.length - o.wrongIds.length;
  const next = o.cleared ? nextStageOf(o.stage) : undefined;
  const nextIsNewFloor = next && next.chapter !== o.chapter;
  const floorDone = firstClear && o.chapter.stages.every((s) => (progress.stars[s.id] ?? 0) > 0);
  const endingNow = firstClear && isGameComplete() && !(progress.seen ?? []).includes('ending');

  const cards = o.stage.problems
    .map(
      (p, i) => `
      <details class="explain-card ${o.wrongIds.includes(p.id) ? 'missed' : ''}">
        <summary><span class="ec-who" aria-hidden="true">${requesterFor(p.id).icon}</span><span class="ec-n">의뢰 ${i + 1}</span><span class="ec-gist">${escapeHtml(gist(p.prompt))}</span>${o.wrongIds.includes(p.id) ? '<em class="ec-miss">다시 볼 것</em>' : ''}</summary>
        <div class="explain-body">
          ${md(p.prompt)}
          ${mySpell(o.mySpells?.[p.id], p.solution)}
          <div class="work-title">모범 주문</div>
          <pre class="code-view">${(p.type ?? o.stage.type) === 'predict' ? escapeHtml(p.solution) : highlightPython(p.solution)}</pre>
          <div class="explain-line">✦ ${md(p.explain)}</div>
        </div>
      </details>`,
    )
    .join('');

  setTitleSoon(o.cleared ? `${'★'.repeat(o.stars)}${'☆'.repeat(3 - o.stars)} ${o.stage.id} 의뢰 완수` : `${o.stage.id} 다시 도전`);
  const el = mount(`
    <div class="result-screen ${o.cleared ? 'won' : 'lost'} ${o.stars === 3 ? 'perfect' : ''}">
      <div class="panel result-panel">
        <div class="floor">${o.stage.id} · ${TYPE_LABEL[o.stage.type]}</div>
        <div class="floor-dots" title="${escapeHtml(o.chapter.title)}의 별자리" aria-hidden="true">${o.chapter.stages
          .map((st) => `<i class="${st.id === o.stage.id ? 'here' : ''} ${(progress.stars[st.id] ?? 0) >= 3 ? 'perfect' : (progress.stars[st.id] ?? 0) > 0 ? 'lit' : ''}"></i>`)
          .join('<b></b>')}</div>
        <h2>${o.cleared ? '의뢰 완수' : '그림자에 잠식당했어요'}</h2>
        ${firstClear ? `<div class="first-clear">✦ 새로운 별 <b>${starName(o.stage.id)}</b>${hasBatchim(starName(o.stage.id)) ? '이' : '가'} 깨어났어요 ✦</div>` : o.cleared ? `<div class="star-named">✧ ${starName(o.stage.id)}</div>` : ''}
        ${rankUp ? `<div class="rank-up"><small>새 칭호</small><b>${escapeHtml(rankUp)}</b></div>` : ''}
        ${floorDone ? `<div class="floor-clear">🏛 ${escapeHtml(o.chapter.floorName.split(':')[0])} 정복!</div>` : ''}
        ${!o.cleared ? `<p class="lost-cheer">${(() => { const w = requesterFor(o.wrongIds[0] ?? o.stage.problems[0].id); return `${w.icon} ${escapeHtml(w.cheer)}`; })()}</p><p class="tiny">해설 카드를 읽고 다시 도전해 보세요. 연습 모드에서는 타이머 없이 풀 수 있어요.</p>` : ''}
        <div class="result-emblem">
          ${o.stars === 3 ? '<div class="result-rays" aria-hidden="true"></div>' : ''}
          <div class="result-circle ${o.cleared ? '' : 'dim'}">${magicCircle()}</div>
          ${o.stars === 3 ? '<div class="perfect-seal" aria-hidden="true">완벽</div>' : ''}
          <div class="big-stars">${[0, 1, 2].map((i) => `<span class="${i < o.stars ? 'on' : ''}" style="animation-delay:${0.3 + i * 0.35}s">★</span>`).join('')}</div>
        </div>
        <div class="result-stats">
          <div><small>점수</small><b id="score-count">0</b>${newBest ? '<em class="ribbon">최고 기록!</em>' : ''}</div>
          <div><small>한 번에 성공</small><b>${solved}/${o.stage.problems.length}</b></div>
          <div><small>최대 콤보</small><b>${o.maxCombo}</b></div>
          <div><small>그림자 결정</small><b>${o.shadow}</b></div>
        </div>
        ${o.fastest ? `<div class="fastest" title="이번 스테이지에서 가장 빨리 성공한 의뢰">⚡ 가장 빠른 시전 <b>의뢰 ${o.fastest.n}</b> · <b>${o.fastest.sec < 10 ? o.fastest.sec.toFixed(1) : Math.round(o.fastest.sec)}초</b></div>` : ''}
        ${helpedRow(o.stage, o.wrongIds)}
        <div class="actions center">
          <button class="btn btn-ghost" id="map">별자리로 <small class="kbd">Esc</small></button>
          <button class="btn btn-ghost" id="retry">다시 도전 <small class="kbd">R</small></button>
          ${endingNow ? '<button class="btn btn-primary" id="ending">✦ 엔딩 보기 ✦ <small class="kbd">Enter</small></button>' : ''}
          ${next && !endingNow ? `<button class="btn btn-primary" id="next">${nextIsNewFloor ? '다음 층으로 ✦' : '다음 의뢰 ✦'} <small class="kbd">Enter</small></button>` : ''}
        </div>
      </div>
      <div class="panel cards-panel">
        <div class="orb-title">해설 카드</div>
        ${cards}
        ${learned(o.stage)}
        ${next && !endingNow ? nextTeaser(next.stage, !!nextIsNewFloor) : ''}
      </div>
    </div>`);
  // 이번 별에서 다룬 주문: 누르면 주문 사전의 뜻이 아래에 한 줄로 떠오른다
  el.querySelectorAll<HTMLButtonElement>('.lr-chip').forEach((c, i) =>
    c.addEventListener('click', () => {
      const say = el.querySelector<HTMLElement>('.lr-say');
      if (!say) return;
      el.querySelectorAll('.lr-chip.on').forEach((x) => x.classList.remove('on'));
      c.classList.add('on');
      say.textContent = c.dataset.say ?? '';
      say.classList.remove('show');
      void say.offsetWidth;
      say.classList.add('show');
      sfx.rune(i);
    }),
  );
  if (o.stars === 3) { const em = el.querySelector<HTMLElement>('.result-emblem'); if (em) setTimeout(() => em.isConnected && luckyCat(em), 2600); }

  $(el, '#map').addEventListener('click', () => showMap(chapters.indexOf(o.chapter)));
  $(el, '#retry').addEventListener('click', () => startStage(o.chapter, o.stage));
  if (endingNow) $(el, '#ending').addEventListener('click', () => showEnding(() => showMap(chapters.indexOf(o.chapter))));
  if (next && !endingNow) {
    $(el, '#next').addEventListener('click', () => startStage(next.chapter, next.stage));
    el.querySelector('.next-teaser')?.addEventListener('click', () => startStage(next.chapter, next.stage));
  }
  checkAchievements();
  // 며칠째 이어 온 촛불: 이틀 이상 이어졌을 때만 알린다
  const streak = takeStreakNews();
  if (streak >= 2) setTimeout(() => showToast('🕯️', '서고의 촛불', `${streak}일째 불을 밝혔어요`, streak >= 7 ? '일주일 넘게 꺼지지 않은 촛불이에요!' : '내일도 이어서 밝혀 주세요.', 'candle-toast'), 1600);

  // 키보드로 바로 이어 가기: Enter 다음(또는 엔딩), R 다시 도전, Esc 별자리로
  const onKey = (e: KeyboardEvent) => {
    if (!el.isConnected || el.classList.contains('leaving')) return document.removeEventListener('keydown', onKey);
    if (document.querySelector('.modal-backdrop') || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    let btn: HTMLElement | null = null;
    if (e.key === 'Enter' && !(e.target as HTMLElement | null)?.closest('button, summary')) btn = el.querySelector('#ending, #next') ?? el.querySelector('#retry');
    else if (e.key === 'r' || e.key === 'R' || e.key === 'ㄱ') btn = el.querySelector('#retry');
    else if (e.key === 'Escape') btn = el.querySelector('#map');
    if (!btn) return;
    e.preventDefault();
    document.removeEventListener('keydown', onKey);
    btn.classList.add('pressed');
    setTimeout(() => btn!.click(), 120);
  };
  document.addEventListener('keydown', onKey);

  // 다시 봐야 할 해설 카드가 있으면 첫 장을 미리 펼쳐 둔다
  const firstMissed = el.querySelector<HTMLDetailsElement>('.explain-card.missed');
  if (firstMissed && !o.cleared) firstMissed.open = true;

  // 점수 올라가는 연출
  const scoreEl = $(el, '#score-count');
  const t0 = performance.now();
  const dur = Math.min(1600, 400 + o.score);
  const tick = (t: number) => {
    const k = Math.min(1, (t - t0) / dur);
    scoreEl.textContent = String(Math.round(o.score * (1 - Math.pow(1 - k, 3))));
    if (k < 1 && o.score > 0) sfx.count(k);
    if (k < 1 && scoreEl.isConnected) requestAnimationFrame(tick);
    else if (scoreEl.isConnected && o.score > 0) scoreEl.classList.add('landed');
  };
  requestAnimationFrame(tick);

  if (rankUp)
    setTimeout(() => {
      const r = el.querySelector('.rank-up');
      if (!r?.isConnected) return;
      sfx.achieve();
      const b = r.getBoundingClientRect();
      burst(b.left + b.width / 2, b.top + b.height / 2, 70);
      for (let k = 0; k < 6; k++) sparkle(b.left + Math.random() * b.width, b.top + Math.random() * b.height);
    }, 1900);
  if (o.cleared) {
    sfx.clear();
    const starEls = el.querySelectorAll<HTMLElement>('.big-stars span');
    // 별이 하나씩 내려앉을 때마다 그 자리에서 빛이 터진다
    for (let i = 0; i < o.stars; i++)
      setTimeout(() => {
        if (!el.isConnected) return;
        sfx.star(i);
        const r = starEls[i].getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        burst(cx, cy, 40 + i * 30);
        for (let k = 0; k < 4; k++) sparkle(cx + (Math.random() - 0.5) * 30, cy + (Math.random() - 0.5) * 30);
        el.querySelector('.result-emblem')?.classList.remove('thud');
        void (el.querySelector('.result-emblem') as HTMLElement | null)?.offsetWidth;
        el.querySelector('.result-emblem')?.classList.add('thud');
      }, 500 + i * 350);
    if (o.stars === 3)
      setTimeout(() => {
        if (el.isConnected) sfx.stamp();
      }, 500 + 3 * 350 + 250);
  } else {
    const r = $(el, '.result-emblem').getBoundingClientRect();
    gloom(r.left + r.width / 2, r.top + r.height / 2, 120);
  }
}

export interface RushOutcome {
  chapter: Chapter;
  score: number;
  solved: number;
  total: number;
  maxCombo: number;
  cleared: boolean;
  wrongIds: string[];
}

/** 별똥별 러시 결과: 최고 점수만 기록하고, 틀린 문제는 오답 노트에 담는다. */
export function showRushResult(o: RushOutcome) {
  const prev = progress.rushBest ?? 0;
  const newBest = o.score > prev;
  if (newBest) progress.rushBest = o.score;
  progress.wrong = Array.from(new Set([...progress.wrong, ...o.wrongIds]));
  saveProgress();
  const st = stats();
  st.bestCombo = Math.max(st.bestCombo, o.maxCombo);
  saveProgress();

  const el = mount(`
    <div class="result-screen rush-result">
      <div class="panel result-panel">
        <div class="floor">🌠 별똥별 러시</div>
        <h2>${o.cleared ? '모든 별똥별을 붙잡았어요!' : '러시 종료'}</h2>
        ${newBest ? '<div class="first-clear">✦ 새 최고 기록 ✦</div>' : prev ? `<p class="tiny">최고 기록 ${prev}점</p>` : ''}
        <div class="result-emblem">
          <div class="result-circle">${magicCircle()}</div>
          <div class="rush-meteor" aria-hidden="true"><i></i><i></i><i></i></div>
        </div>
        <div class="result-stats">
          <div><small>점수</small><b id="score-count">0</b>${newBest ? '<em class="ribbon">최고 기록!</em>' : ''}</div>
          <div><small>붙잡은 별똥별</small><b>${o.solved}/${o.total}</b></div>
          <div><small>최대 콤보</small><b>${o.maxCombo}</b></div>
        </div>
        ${o.wrongIds.length ? `<p class="tiny">틀린 문제 ${o.wrongIds.length}개는 📜 오답 노트에 담았어요.</p>` : ''}
        <div class="actions center">
          <button class="btn btn-ghost" id="map">별자리로</button>
          <button class="btn btn-primary" id="again">한 번 더 🌠</button>
        </div>
      </div>
    </div>`);
  $(el, '#map').addEventListener('click', () => showMap(chapters.indexOf(o.chapter)));
  $(el, '#again').addEventListener('click', () => startRush(o.chapter));
  checkAchievements();
  const scoreEl = $(el, '#score-count');
  const t0 = performance.now();
  const dur = Math.min(1800, 400 + o.score / 2);
  const tick = (t: number) => {
    const k = Math.min(1, (t - t0) / dur);
    scoreEl.textContent = String(Math.round(o.score * (1 - Math.pow(1 - k, 3))));
    if (k < 1 && scoreEl.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  sfx.clear();
  if (newBest) {
    const r = $(el, '.result-emblem').getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 160);
  }
}

/** 깨운 스테이지의 빈칸·예측 문제로 러시를 시작한다. 문제가 모자라면 false. */
export function startRush(chapter: Chapter): boolean {
  const stage = buildRush((id) => (progress.stars[id] ?? 0) > 0);
  if (!stage) return false;
  startStage(chapter, stage, { rush: true });
  return true;
}

/** 이번 층에서 만난 의뢰인들. 한 번에 도운 의뢰인은 밝게, 아쉬웠던 의뢰인은 흐리게. */
function helpedRow(stage: Stage, wrongIds: string[]) {
  const seen = new Map<string, { icon: string; name: string; happy: boolean }>();
  for (const p of stage.problems) {
    const who = requesterFor(p.id);
    const happy = !wrongIds.includes(p.id);
    const cur = seen.get(who.name);
    seen.set(who.name, { icon: who.icon, name: who.name, happy: happy || !!cur?.happy });
  }
  const list = [...seen.values()];
  const glad = list.filter((w) => w.happy).length;
  return `<div class="helped" aria-label="만난 의뢰인">
    <small>${glad ? `의뢰인 ${glad}명이 고마워해요` : '의뢰인들이 다음을 기다려요'}</small>
    <div class="helped-icons">${list
      .map((w, i) => `<span class="${w.happy ? 'happy' : ''}" title="${escapeHtml(w.name)}" style="animation-delay:${1.2 + i * 0.12}s">${w.icon}</span>`)
      .join('')}</div>
  </div>`;
}

/** 직접 쓴 주문: 모범 주문과 같으면 한 줄 칭찬, 다르면 나란히 보여 준다 */
function mySpell(mine: string | undefined, solution: string) {
  if (!mine) return '';
  const norm = (c: string) => c.replace(/#.*$/gm, '').replace(/\s+/g, ' ').trim();
  if (norm(mine) === norm(solution)) return '<div class="my-spell same">✦ 내 주문이 모범 주문과 똑같아요!</div>';
  return `<div class="work-title my-spell-title">내 주문 <small>통과 ✦ 다른 길도 정답이에요</small></div><pre class="code-view my-spell">${highlightPython(mine.replace(/\s+$/, ''))}</pre>`;
}

// ---------- 다음 별 예고: 다음 의뢰의 첫 의뢰인이 먼저 말을 건다 ----------
function nextTeaser(st: Stage, newFloor: boolean): string {
  const first = st.problems[0];
  const who = requesterFor(first.id);
  const icons = [...new Set(st.problems.map((q) => requesterFor(q.id).icon))];
  const raw = requesterLine(first.id);
  const line = /^"[^"]*"$/.test(raw) ? raw.slice(1, -1) : raw;
  return `<button class="next-teaser" type="button" aria-label="다음 의뢰 ${st.id} ${starName(st.id)} 시작">
      <span class="nt-head">✦ ${newFloor ? '다음 층에서' : '다음 별에서'} 기다리는 의뢰 <b>${st.id} · ${TYPE_LABEL[st.type]}</b> <em class="nt-star">✧ ${starName(st.id)}</em></span>
      <span class="nt-body"><span class="nt-icon">${who.icon}</span><span class="nt-line">${escapeHtml(line)}</span></span>
      <span class="nt-who">${icons.map((ic) => `<i>${ic}</i>`).join('')}<small>${st.problems.length}개의 의뢰 →</small></span>
    </button>`;
}

/** 해설 카드 제목 옆에 붙는 의뢰문 첫머리 (마크다운 기호를 걷어 낸 짧은 요약) */
function gist(prompt: string): string {
  const plain = prompt.replace(/```[\s\S]*?```/g, ' ').replace(/[`*_#>]/g, '').replace(/\s+/g, ' ').trim();
  return plain.length > 34 ? `${plain.slice(0, 33)}…` : plain;
}

/** 이 별의 모범 주문에 나온 내장 함수와 키워드를 처음 나온 순서대로 (최대 12개) */
function learned(stage: Stage): string {
  const seen = new Set<string>();
  for (const p of stage.problems) {
    for (const m of p.solution.matchAll(/\b[a-zA-Z_]\w*\b/g)) {
      if (seen.size >= 12) break;
      if (LEXICON[m[0]] || RUNES[m[0]]) seen.add(m[0]);
    }
  }
  if (!seen.size) return '';
  const chips = [...seen]
    .map((w) => {
      const say = LEXICON[w] ? `${LEXICON[w][0]} : ${LEXICON[w][1]}` : `${w} ${RUNES[w][0]}`;
      const color = RUNES[w]?.[1] ?? '#7fe9ef';
      return `<button class="lr-chip" style="--c:${color}" data-say="${escapeHtml(say)}" data-silent="1">${w}</button>`;
    })
    .join('');
  return `<div class="learned"><div class="orb-title">이번 별에서 다룬 주문</div><div class="lr-chips">${chips}</div><p class="lr-say" aria-live="polite">주문을 누르면 뜻이 떠올라요</p></div>`;
}
