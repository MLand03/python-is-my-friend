import { driftLayers } from '../fx/tilt';
import { RUNES, spellsIn } from '../lexicon';
import { escapeHtml } from '../md';
import { requesterFor, starName, starFact, apprentice } from '../lore';
import { setSkyHue, hueForChapter, warp, burst, sparkle } from '../stars';
import { sfx, soundAt, setBgmFloor } from '../audio';
import { startRush } from './result';
import { chapters, TYPE_LABEL, TYPE_GUIDE, type Chapter, type Stage } from '../content';
import { progress, saveProgress, chapterStars, isChapterUnlocked, isStageUnlocked, defaultChapterIndex } from '../progress';
import { mount, $, setTitleSoon, starText } from './ui';
import { showTitle } from './title';
import { startStage } from './stage';
import { magicCircle } from '../fx/magicCircle';
import { openSettings } from './settings';
import { showNotes } from './notes';
import { showTrophies } from './trophies';
import { currentTitle, unlocked, ACHIEVEMENTS, unseenTrophies } from '../achievements';
import { hasSeen, markSeen } from './guide';
import { FLOOR_LORE } from '../lore';
import { settings } from '../settings';
import { driftRunes } from '../fx/runeDrift';
import { maybeAurora } from '../fx/aurora';
import { placeNote } from '../fx/hiddenNotes';
import { wanderer } from '../fx/wanderer';
import { bookshelves } from '../fx/shelves';
import { lowMist, driftClouds, seasonOf } from '../fx/season';

// 별자리 모양: 챕터마다 다른 모양을 돌려 쓴다 (화면 비율 %). 스테이지가 5개보다 많으면 자동 배치.
const LAYOUTS_WIDE = [
  [[12, 70], [30, 38], [50, 62], [70, 30], [88, 55]],
  [[10, 40], [28, 72], [50, 45], [70, 75], [88, 38]],
  [[14, 60], [32, 28], [52, 50], [68, 22], [86, 62]],
  [[10, 30], [30, 55], [48, 25], [68, 60], [88, 32]],
];
// 세로 화면: 탑을 아래에서 위로 오르는 지그재그
const LAYOUTS_TALL = [
  [[28, 82], [72, 65], [28, 48], [72, 31], [40, 12]],
  [[70, 84], [30, 68], [66, 50], [32, 32], [60, 12]],
  [[50, 86], [24, 66], [70, 48], [28, 30], [62, 12]],
  [[30, 86], [64, 70], [40, 52], [72, 32], [34, 14]],
];
const isTall = () => window.innerWidth < 760 || window.innerHeight > window.innerWidth;

function pointsFor(ch: Chapter, tall: boolean): number[][] {
  const pool = tall ? LAYOUTS_TALL : LAYOUTS_WIDE;
  const n = ch.stages.length;
  const base = pool[ch.chapter % pool.length];
  if (n <= base.length) return base.slice(0, n);
  // 스테이지가 많은 챕터(보스 등): 지그재그로 고르게 배치
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    return tall ? [i % 2 ? 72 : 28, 86 - t * 74] : [10 + t * 80, i % 2 ? 32 : 66];
  });
}

let resizeHooked = false;
let current = -1;

let shownChapter = -1;
// 지난번 지도에서 본 별/층 상태: 달라진 별은 깨어나는 연출을 한다
type NodeState = 'locked' | 'open' | 'cleared';
const known = new Map<string, NodeState>();
const knownFloors = new Map<number, boolean>();
/** 지난번 지도에서 본 별 총합. 늘었으면 숫자가 굴러 올라간다 */
let lastTotal = -1;

export function showMap(chapterIndex?: number) {
  if (chapterIndex !== undefined) current = chapterIndex;
  if (current < 0 || current >= chapters.length || !isChapterUnlocked(current)) current = defaultChapterIndex();
  const chapter = chapters[current];
  const moved = shownChapter >= 0 && shownChapter !== current ? (current > shownChapter ? 1 : -1) : 0;
  shownChapter = current;
  setSkyHue(hueForChapter(chapter.chapter));
  // 다 밝힌 층은 배경음에 오르골 선율이 더해진다
  const litAll = chapter.stages.every((st) => (progress.stars[st.id] ?? 0) > 0);
  const perfectAll = litAll && chapter.stages.every((st) => (progress.stars[st.id] ?? 0) >= 3);
  setBgmFloor(chapter.chapter, perfectAll ? 2 : litAll ? 1 : 0);
  if (moved) {
    warp(moved as 1 | -1);
    sfx.warp(moved > 0);
  }
  progress.lastChapter = chapter.chapter;
  saveProgress();

  const tallNow = isTall();
  const POINTS = pointsFor(chapter, tallNow);
  if (!resizeHooked) {
    resizeHooked = true;
    window.addEventListener('resize', () => {
      const m = document.querySelector<HTMLElement>('.map-screen');
      if (m && m.dataset.tall !== String(isTall())) showMap();
    });
  }
  const stages = chapter.stages;

  const lines = stages
    .slice(1)
    .map((_, i) => {
      const [x1, y1] = POINTS[i];
      const [x2, y2] = POINTS[i + 1];
      const lit = (progress.stars[stages[i].id] ?? 0) > 0;
      // 이어진 별 사이로는 빛의 흐름이 천천히 오간다
      const current = lit && (progress.stars[stages[i + 1].id] ?? 0) > 0
        ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="current" style="animation-delay:${1 + i * 0.7}s" pathLength="1" />`
        : '';
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${lit ? 'lit' : ''}" data-a="${i}" data-b="${i + 1}" style="animation-delay:${i * 0.25}s" pathLength="1" />${current}`;
    })
    .join('');

  const freshNodes: number[] = [];
  // 아직 별이 없는 첫 번째 열린 별: 그 별의 첫 의뢰인이 머리 위에서 기다린다
  const firstOpen = stages.findIndex((st, k) => isStageUnlocked(chapter, k) && !(progress.stars[st.id] ?? 0));
  const nodes = stages
    .map((s, i) => {
      const [x, y] = POINTS[i];
      const stars = progress.stars[s.id] ?? 0;
      const state: NodeState = !isStageUnlocked(chapter, i) ? 'locked' : stars > 0 ? 'cleared' : 'open';
      const before = known.get(s.id);
      const fresh = before && before !== state ? (state === 'cleared' ? 'just-cleared' : state === 'open' ? 'just-opened' : '') : '';
      known.set(s.id, state);
      if (fresh) freshNodes.push(i);
      return `
        <button class="star-node ${state} ${fresh} ${stars >= 3 ? 'perfect' : ''}" style="left:${x}%;top:${y}%" data-i="${i}" ${state === 'locked' ? 'aria-disabled="true"' : ''}
          aria-label="${s.id} ${TYPE_LABEL[s.type]}${state === 'locked' ? '' : ` (${starName(s.id)})`}, ${state === 'locked' ? '잠김' : `별 ${stars}개`}">
          <span class="core">
            <svg viewBox="-20 -20 40 40" aria-hidden="true">
              ${stars >= 3 ? '<g class="crown"><circle r="19" /><path d="M0,-22 L1.2,-19 L0,-16 L-1.2,-19Z M0,22 L1.2,19 L0,16 L-1.2,19Z M22,0 L19,1.2 L16,0 L19,-1.2Z M-22,0 L-19,1.2 L-16,0 L-19,-1.2Z" /></g>' : ''}
              <circle r="15" class="halo" />
              <path d="M0,-16 L3.5,-3.5 L16,0 L3.5,3.5 L0,16 L-3.5,3.5 L-16,0 L-3.5,-3.5Z" class="spark" />
              <circle r="3" class="dot" />
            </svg>
            ${state === 'open' ? '<span class="orbit"><i></i><i></i><i></i></span>' : ''}
          </span>
          ${state === 'open' && i === firstOpen ? `<span class="quest-giver" aria-hidden="true">${requesterFor(s.problems[0].id).icon}<i>!</i></span>` : ''}
          ${progress.lastStage === s.id ? '<span class="bookmark" title="마지막으로 펼친 별" aria-hidden="true"></span>' : ''}
          <span class="label"><b>${s.id}</b> ${TYPE_LABEL[s.type]}</span>
          <span class="rating" aria-hidden="true">${starText(stars)}</span>
        </button>`;
    })
    .join('');

  // 탑의 층 선택 막대
  const floors = chapters
    .map((c, i) => {
      const open = isChapterUnlocked(i);
      const got = chapterStars(c);
      const max = c.stages.length * 3;
      const done = c.stages.every((s) => (progress.stars[s.id] ?? 0) > 0);
      const freshFloor = knownFloors.get(i) === false && open;
      knownFloors.set(i, open);
      return `<button class="floor-btn ${i === current ? 'active' : ''} ${done ? 'done' : ''} ${freshFloor ? 'just-opened' : ''} ${open ? '' : 'locked'}" data-c="${i}" ${open ? '' : 'aria-disabled="true"'}
        title="${open ? c.title : '앞 층을 끝까지 밝히면 열려요'}">
        <span class="fl-no">${c.chapter}층</span>
        <span class="fl-name">${open ? c.title : '봉인됨'}</span>
        <span class="fl-stars">${open ? `★ ${got}/${max}` : '🔒'}</span>
      </button>`;
    })
    .join('');

  const total = chapters.reduce((s, c) => s + chapterStars(c), 0);
  const totalMax = chapters.reduce((s, c) => s + c.stages.length * 3, 0);
  const prevOpen = current > 0 && isChapterUnlocked(current - 1);
  const nextOpen = current + 1 < chapters.length && isChapterUnlocked(current + 1);

  // 층의 별을 모두 밝히면 별자리 전체가 함께 숨 쉬고, 모두 별 3개면 흰 금빛으로 빛난다
  const allLit = stages.every((s) => (progress.stars[s.id] ?? 0) > 0);
  const allPerfect = stages.every((s) => (progress.stars[s.id] ?? 0) >= 3);
  const floorState = allPerfect ? 'floor-complete floor-perfect' : allLit ? 'floor-complete' : '';
  setTitleSoon(`✦ ${chapter.chapter}층 · ${chapter.title}`);
  const el = mount(`
    <div class="map-screen ${moved > 0 ? 'floor-up' : moved < 0 ? 'floor-down' : ''} ${floorState}" data-tall="${tallNow}">
      <header class="map-header">
        <button class="btn btn-ghost" id="back">← 타이틀</button>
        <div>
          <div class="floor">제 ${chapter.chapter}장 · ${chapter.title} <span class="rank-badge">🎖 ${currentTitle().name}</span></div>
          <h2>${chapter.floorName}</h2>
        </div>
        <div class="total-stars" title="모은 별">★ <b class="ts-num">${lastTotal >= 0 && lastTotal < total ? lastTotal : total}</b> <small>/ ${totalMax}</small></div>
        <button class="btn btn-ghost notes-btn" id="notes" title="오답 노트">📜<span class="nb-label"> 오답 노트</span>${progress.wrong.length ? ` <b>${progress.wrong.length}</b>` : ''}</button>
        <button class="btn btn-ghost notes-btn" id="trophies" title="업적">🏅<span class="nb-label"> 업적</span> <small>${unlocked().size}/${ACHIEVEMENTS.length}</small>${unseenTrophies() ? `<i class="new-dot" aria-label="새 업적 ${unseenTrophies()}개"></i>` : ''}</button>
        <button class="btn btn-ghost notes-btn" id="rush" title="별똥별 러시: 깨운 빈칸·예측 문제가 무작위로 쏟아져요">🌠<span class="nb-label"> 러시</span>${progress.rushBest ? ` <small>${progress.rushBest}</small>` : ''}</button>
        <button class="btn btn-ghost icon-btn" id="settings" aria-label="설정" title="설정">⚙</button>
        <label class="toggle">
          <input type="checkbox" id="practice" ${progress.practice ? 'checked' : ''} />
          <span>연습 모드 <small>(타이머 없음, 별 최대 1개)</small></span>
        </label>
      </header>
      <nav class="floor-bar" aria-label="탑의 층">${floors}</nav>
      <div class="map-circle">${magicCircle()}</div>
      <div class="floor-sigil" aria-hidden="true">${escapeHtml(SIGILS[chapter.chapter] ?? '✦')}</div>
      <div class="constellation">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
        ${nodes}
        <button class="floor-arrow prev" id="prev" ${prevOpen ? '' : 'disabled'} aria-label="아래 층">‹</button>
        <button class="floor-arrow next" id="next" ${nextOpen ? '' : 'disabled'} aria-label="위 층">›</button>
      </div>
      ${floorState ? `<div class="floor-seal" aria-hidden="true"><span>${allPerfect ? '✦ 완벽히 밝힌 층 ✦' : '✦ 모두 밝힌 층 ✦'}</span></div>` : ''}
      <p class="map-hint">밝게 빛나는 별을 눌러 의뢰를 시작하세요. 별을 하나 이상 얻으면 다음 별이 깨어납니다.<span class="touch-hint"> 길게 누르면 미리 볼 수 있어요.</span><span class="key-hint"> · 키보드: <kbd>←</kbd><kbd>→</kbd> 층 이동, <kbd>1</kbd>~<kbd>${Math.min(9, stages.length)}</kbd> 별 고르기, <kbd>?</kbd> 단축키</span></p>
    </div>`);

  $(el, '#back').addEventListener('click', showTitle);
  $(el, '#notes').addEventListener('click', () => showNotes());
  $(el, '#trophies').addEventListener('click', () => showTrophies());
  $(el, '#settings').addEventListener('click', () => openSettings(() => showMap()));
  $<HTMLInputElement>(el, '#practice').addEventListener('change', (e) => {
    progress.practice = (e.target as HTMLInputElement).checked;
    saveProgress();
  });
  el.querySelectorAll<HTMLButtonElement>('.star-node').forEach((btn) =>
    btn.addEventListener('click', () => (btn.classList.contains('locked') ? sealedTap(el, btn) : journey(el, btn, () => startStage(chapter, stages[Number(btn.dataset.i)])))),
  );
  el.querySelectorAll<HTMLButtonElement>('.floor-btn').forEach((btn) =>
    btn.addEventListener('click', () =>
      btn.classList.contains('locked')
        ? sealedTap(el, btn, `🔒 ${chapters[Number(btn.dataset.c) - 1]?.chapter ?? 0}층의 마지막 별을 밝히면 열려요`)
        : showMap(Number(btn.dataset.c)),
    ),
  );
  // 다른 층 버튼에 머물면 하늘이 그 층의 빛깔로 살짝 물들어 미리 보여 줌
  let hueTimer = 0;
  const homeHue = hueForChapter(chapter.chapter);
  const peekHue = (btn: HTMLElement | null) => {
    clearTimeout(hueTimer);
    hueTimer = window.setTimeout(() => {
      if (!el.isConnected) return;
      const c = btn && !btn.classList.contains('locked') ? chapters[Number(btn.dataset.c)] : null;
      setSkyHue(c ? hueForChapter(c.chapter) : homeHue);
      el.classList.toggle('hue-peek', !!c && c !== chapter);
    }, btn ? 220 : 120);
  };
  el.querySelectorAll<HTMLButtonElement>('.floor-btn').forEach((btn) => {
    btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') peekHue(btn); });
    btn.addEventListener('pointerleave', () => peekHue(null));
    btn.addEventListener('focus', () => { if (btn.matches(':focus-visible')) peekHue(btn); });
    btn.addEventListener('blur', () => peekHue(null));
  });
  $(el, '#rush').addEventListener('click', () => {
    if (!startRush(chapter)) {
      const b = $(el, '#rush');
      b.title = '빈칸·예측 의뢰를 조금 더 깨워 주세요';
      b.classList.add('shake');
      setTimeout(() => b.classList.remove('shake'), 500);
    }
  });
  $(el, '#prev').addEventListener('click', () => showMap(current - 1));
  $(el, '#next').addEventListener('click', () => showMap(current + 1));
  // 층 표지: 처음 들어선 층이나 다른 층으로 건너왔을 때 층 이름과 한 줄 이야기를 띄운다
  const floorKey = `floor:${chapter.chapter}`;
  const firstVisit = !hasSeen(floorKey);
  if (firstVisit || moved) {
    if (firstVisit) markSeen(floorKey);
    floorCard(el, chapter, firstVisit);
  }

  parallax(el);
  driftRunes(el.querySelector<HTMLElement>('.map-screen') ?? el);
  mapKeys(el, chapter, prevOpen, nextOpen);
  starPeek(el, chapter);
  rollTotal(el, total);
  ambience(el);
  questCall(el);
  lineTouch(el);
  starPull(el);
  returnZoom(el, chapter);
  wanderer(el.querySelector<HTMLElement>('.map-screen') ?? el, 40000);
  maybeAurora(el.querySelector<HTMLElement>('.map-screen') ?? el);
  bookshelves(el.querySelector<HTMLElement>('.map-screen') ?? el);
  lowMist(el.querySelector<HTMLElement>('.map-screen') ?? el);
  driftClouds(el.querySelector<HTMLElement>('.constellation') ?? el);
  const field = el.querySelector<HTMLElement>('.constellation');
  if (field) placeNote(field, chapter.chapter);

  // 새로 깨어난 별: 선이 이어지고 별이 불붙듯 켜진다
  if (freshNodes.length) {
    const svgLines = el.querySelectorAll<SVGLineElement>('.constellation line:not(.current)');
    freshNodes.forEach((i, k) => {
      const node = el.querySelector<HTMLElement>(`.star-node[data-i="${i}"]`);
      if (i > 0 && node?.classList.contains('just-opened')) svgLines[i - 1]?.classList.add('fresh');
      setTimeout(() => {
        if (!node?.isConnected) return;
        const r = node.querySelector('.core')!.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        burst(cx, cy, node.classList.contains('just-opened') ? 60 : 36);
        for (let j = 0; j < 5; j++) sparkle(cx + (Math.random() - 0.5) * 40, cy + (Math.random() - 0.5) * 40);
        sfx.awaken(node.classList.contains('just-opened'));
      }, 450 + k * 650);
    });
  }
  // scrollIntoView는 문서 전체까지 가로로 밀어 버리므로(휴대폰) 층 막대만 직접 스크롤한다.
  const bar = el.querySelector<HTMLElement>('.floor-bar');
  const active = el.querySelector<HTMLElement>('.floor-btn.active');
  if (bar && active) {
    requestAnimationFrame(() => {
      const a = active.getBoundingClientRect();
      const b = bar.getBoundingClientRect();
      bar.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
    });
  }
}

function floorCard(host: HTMLElement, chapter: Chapter, withLore: boolean) {
  const [head, name] = chapter.floorName.includes(':') ? chapter.floorName.split(':').map((x) => x.trim()) : ['', chapter.floorName];
  const lore = withLore ? FLOOR_LORE[chapter.chapter] : '';
  const card = document.createElement('div');
  card.className = `floor-card ${withLore ? 'long' : ''}`;
  card.innerHTML = `
    <div class="fc-inner">
      <small>${head || `제 ${chapter.chapter}장`} · ${chapter.title}</small>
      <h3>${name}</h3>
      <span class="fc-line" aria-hidden="true"></span>
      ${lore ? `<p>${lore}</p>` : ''}
    </div>`;
  host.appendChild(card);
  const close = () => {
    card.classList.add('out');
    setTimeout(() => card.remove(), 500);
  };
  card.addEventListener('click', close);
  setTimeout(close, withLore ? 3200 : 1500);
}

/** 층마다 마법진 한가운데 희미하게 떠 있는 그 층의 문장(紋章): 그 층에서 다루는 파이썬의 상징 */
const SIGILS = [
  'print()', 'x = 42', '+ − × ÷', 'f"{ }"', 'if : else', 'for … in', '[ , , ]', '{ k: v }', 'def ()', '[x for x]',
  'try / class', 'import', '⟳ step()', 'sorted ⇅', 'push ⇄ pop', 'dfs ↘ bfs', 'max ★ greedy', 'dp[i]', '∞ ✦ ∞',
];

// ---------- 시차 효과: 마우스(또는 휴대폰 기울기)를 따라 별자리와 마법진이 서로 다른 깊이로 움직인다 ----------
function parallax(el: HTMLElement) {
  driftLayers(el, [
    [el.querySelector<HTMLElement>('.map-circle'), -10],
    [el.querySelector<HTMLElement>('.floor-sigil'), -16],
    [el.querySelector<HTMLElement>('.constellation'), 7],
  ]);
}

// ---------- 별 미리보기: 마우스를 올리거나 키보드로 고르면 의뢰 정보를 작은 카드로 보여 준다 ----------
function starPeek(el: HTMLElement, chapter: Chapter) {
  const field = el.querySelector<HTMLElement>('.constellation');
  if (!field) return;
  const peek = document.createElement('div');
  peek.className = 'star-peek';
  peek.setAttribute('aria-hidden', 'true');
  field.appendChild(peek);
  let shown = -1;
  const show = (node: HTMLElement) => {
    const i = Number(node.dataset.i);
    if (i === shown) return;
    shown = i;
    const s = chapter.stages[i];
    const stars = progress.stars[s.id] ?? 0;
    const best = progress.best[s.id];
    const locked = node.classList.contains('locked');
    peek.innerHTML = `
      <div class="pk-head"><b>${s.id}</b> ${TYPE_LABEL[s.type]}${locked ? '' : `<span class="pk-name">✧ ${starName(s.id)}</span>`}</div>
      <p>${locked ? '앞의 별을 밝히면 깨어나요.' : TYPE_GUIDE[s.type]}</p>
      ${!locked && stars > 0 && starFact(s.id) ? `<p class="pk-fact">✧ ${starFact(s.id)}</p>` : ''}
      <div class="pk-meta"><span>의뢰 ${s.problems.length}개</span><span>⏳ ${s.timeLimitSec}초</span></div>
      ${locked ? '' : `<div class="pk-who" title="이 별의 의뢰인">${[...new Set(s.problems.map((q) => requesterFor(q.id).icon))].map((ic) => `<span>${ic}</span>`).join('')}</div>`}
      ${locked ? '' : spellChips(s)}
      ${locked ? '' : `<div class="pk-best">${best ? `최고 ${best}점` : '아직 도전 전'} <span class="pk-stars">${'★'.repeat(stars)}<i>${'★'.repeat(3 - stars)}</i></span></div>`}`;
    const f = field.getBoundingClientRect();
    const r = (node.querySelector('.core') ?? node).getBoundingClientRect();
    const cx = r.left + r.width / 2 - f.left;
    const below = r.top - f.top < 170;
    peek.style.left = `${Math.max(120, Math.min(f.width - 120, cx))}px`;
    peek.style.top = `${below ? r.bottom - f.top + 66 : r.top - f.top - 12}px`;
    peek.classList.toggle('below', below);
    peek.classList.toggle('locked', locked);
    peek.classList.remove('on');
    void peek.offsetWidth;
    peek.classList.add('on');
  };
  const hide = () => {
    shown = -1;
    peek.classList.remove('on');
  };
  field.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const node = (e.target as HTMLElement).closest<HTMLElement>('.star-node');
    if (node) show(node);
    else hide();
  });
  field.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && hide());
  field.addEventListener('focusin', (e) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>('.star-node');
    if (node && node.matches(':focus-visible')) show(node);
  });
  field.addEventListener('focusout', hide);
  // 휴대폰: 별을 길게 누르면(0.45초) 들어가지 않고 미리보기만 펼친다. 손을 떼면 그 누름은 클릭으로 치지 않는다
  let press = 0;
  let pressed: HTMLElement | null = null;
  let start = { x: 0, y: 0 };
  let swallow = false;
  field.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const node = (e.target as HTMLElement).closest<HTMLElement>('.star-node');
    clearTimeout(press);
    if (!node) return hide();
    pressed = node;
    start = { x: e.clientX, y: e.clientY };
    press = window.setTimeout(() => {
      if (!pressed?.isConnected) return;
      swallow = true;
      show(pressed);
      node.classList.add('peeking');
      sfx.hover();
      if (settings.vibrate) navigator.vibrate?.(8);
    }, 450);
  });
  const cancel = () => {
    clearTimeout(press);
    pressed?.classList.remove('peeking');
    pressed = null;
  };
  field.addEventListener('pointermove', (e) => {
    if (pressed && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
  });
  field.addEventListener('pointerup', cancel);
  field.addEventListener('pointercancel', cancel);
  field.addEventListener('contextmenu', (e) => {
    if ((e.target as HTMLElement).closest('.star-node')) e.preventDefault();
  });
  field.addEventListener(
    'click',
    (e) => {
      if (!swallow) return;
      swallow = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
}

/** 미리보기 카드: 이 별에서 다루게 될 주문 (최대 5개, 룬 빛깔) */
function spellChips(s: Stage): string {
  const w = spellsIn(s.problems.map((q) => q.solution), 5);
  return w.length ? `<div class="pk-spells">${w.map((x) => `<code style="--c:${RUNES[x]?.[1] ?? '#7fe9ef'}">${x}</code>`).join('')}</div>` : '';
}

// ---------- 키보드: ←/→ 층 이동, 숫자 키로 별 고르기 ----------
let mapKeyHandler: ((e: KeyboardEvent) => void) | null = null;
function mapKeys(el: HTMLElement, chapter: Chapter, prevOpen: boolean, nextOpen: boolean) {
  if (mapKeyHandler) document.removeEventListener('keydown', mapKeyHandler);
  const handler = (e: KeyboardEvent) => {
    if (!el.isConnected || el.classList.contains('leaving')) {
      document.removeEventListener('keydown', handler);
      if (mapKeyHandler === handler) mapKeyHandler = null;
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-backdrop, .floor-card.long')) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft' && prevOpen) {
      e.preventDefault();
      showMap(current - 1);
    } else if (e.key === 'ArrowRight' && nextOpen) {
      e.preventDefault();
      showMap(current + 1);
    } else if (/^[1-9]$/.test(e.key)) {
      const node = el.querySelector<HTMLButtonElement>(`.star-node[data-i="${Number(e.key) - 1}"]`);
      if (!node) return;
      e.preventDefault();
      if (node.classList.contains('locked')) return sealedTap(el, node);
      node.focus();
      node.classList.add('chosen');
      journey(el, node, () => node.isConnected && startStage(chapter, chapter.stages[Number(node.dataset.i)]));
    }
  };
  mapKeyHandler = handler;
  document.addEventListener('keydown', handler);
}

/** 결과 화면에서 돌아왔을 때 늘어난 별만큼 총합이 하나씩 올라간다 */
function rollTotal(el: HTMLElement, total: number) {
  const from = lastTotal;
  lastTotal = total;
  if (from < 0 || from >= total) return;
  const num = el.querySelector<HTMLElement>('.ts-num');
  const box = el.querySelector<HTMLElement>('.total-stars');
  if (!num || !box) return;
  let v = from;
  const step = () => {
    if (!num.isConnected) return;
    v++;
    num.textContent = String(v);
    box.classList.remove('tick');
    void box.offsetWidth;
    box.classList.add('tick');
    sfx.count(Math.min(1, (v - from) / Math.max(1, total - from)));
    if (v < total) setTimeout(step, 180);
    else setTimeout(() => box.classList.remove('tick'), 400);
  };
  setTimeout(step, 700);
}

/** 별에 머물면 그 별에 닿은 별자리 선이 함께 밝아진다 */
function lineTouch(el: HTMLElement) {
  const field = el.querySelector<HTMLElement>('.constellation');
  if (!field) return;
  let on = -1;
  const set = (i: number) => {
    if (i === on) return;
    on = i;
    field.querySelectorAll('line.touch').forEach((l) => l.classList.remove('touch'));
    if (i >= 0) field.querySelectorAll(`line[data-a="${i}"], line[data-b="${i}"]`).forEach((l) => l.classList.add('touch'));
  };
  const pick = (e: Event) => {
    const n = (e.target as HTMLElement).closest<HTMLElement>('.star-node:not(.locked)');
    set(n ? Number(n.dataset.i) : -1);
  };
  field.addEventListener('pointerover', pick);
  field.addEventListener('focusin', pick);
  field.addEventListener('pointerleave', () => set(-1));
  field.addEventListener('focusout', () => set(-1));
}

/** 방금 다녀온 의뢰의 별 (의뢰 화면이 시작될 때 적어 둔다) */
let playedStage: string | null = null;
export function notePlayed(stageId: string) {
  playedStage = stageId;
}
/** 의뢰에서 돌아오면 그 별에서 카메라가 뒤로 물러나듯 지도가 펼쳐진다 */
function returnZoom(el: HTMLElement, chapter: Chapter) {
  const id = playedStage;
  playedStage = null;
  if (!id || settings.reduceMotion) return;
  const i = chapter.stages.findIndex((s) => s.id === id);
  const field = el.querySelector<HTMLElement>('.constellation');
  const node = field?.querySelector<HTMLElement>(`.star-node[data-i="${i}"]`);
  if (!field || !node) return;
  const f = field.getBoundingClientRect();
  const r = (node.querySelector('.core') ?? node).getBoundingClientRect();
  field.style.transformOrigin = `${r.left + r.width / 2 - f.left}px ${r.top + r.height / 2 - f.top}px`;
  field.classList.add('return-zoom');
  node.classList.add('returned');
  field.addEventListener('animationend', (e) => {
    if (e.target !== field) return;
    field.classList.remove('return-zoom');
    field.style.transformOrigin = '';
  });
  setTimeout(() => node.classList.remove('returned'), 2200);
}

/** 별의 인력: 마우스가 다가가면 근처의 열린 별이 그쪽으로 살짝 기울며 밝아진다 (마우스가 있는 PC만) */
const PULL_R = 150;
function starPull(el: HTMLElement) {
  if (settings.reduceMotion || settings.lite || !matchMedia('(pointer: fine)').matches) return;
  const field = el.querySelector<HTMLElement>('.constellation');
  if (!field) return;
  const cores = [...field.querySelectorAll<HTMLElement>('.star-node:not(.locked) .core')];
  let mx = -1e4;
  let my = -1e4;
  let queued = false;
  const apply = () => {
    queued = false;
    for (const c of cores) {
      const r = c.getBoundingClientRect();
      const dx = mx - (r.left + r.width / 2);
      const dy = my - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      if (d >= PULL_R || d < 1) {
        if (c.dataset.pull) {
          delete c.dataset.pull;
          c.style.translate = '';
          c.style.filter = '';
        }
        continue;
      }
      const k = 1 - d / PULL_R;
      const move = k * 4;
      c.dataset.pull = '1';
      c.style.translate = `${((dx / d) * move).toFixed(2)}px ${((dy / d) * move).toFixed(2)}px`;
      c.style.filter = `brightness(${(1 + k * 0.45).toFixed(3)})`;
    }
  };
  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(apply);
    }
  };
  field.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX;
    my = e.clientY;
    queue();
  }, { passive: true });
  field.addEventListener('pointerleave', () => {
    mx = my = -1e4;
    queue();
  });
}

/** 지도에서 한참(16초) 머뭇거리면, 첫 열린 별 위의 의뢰인이 폴짝 뛰며 말을 건다 (지도 한 번에 한 번) */
const CALLS = ['"{n}, 여기예요!"', '"이 별에서 기다리고 있어요…"', '"시간 괜찮으면 잠깐 도와줄래요?"', '"두루마리 펼쳐 놨어요!"'];
let callTimer = 0;
function questCall(el: HTMLElement) {
  clearTimeout(callTimer);
  const qg = el.querySelector<HTMLElement>('.quest-giver');
  if (!qg) return;
  const arm = () => {
    clearTimeout(callTimer);
    callTimer = window.setTimeout(fire, 16000);
  };
  const stop = () => {
    clearTimeout(callTimer);
    ['pointermove', 'keydown', 'wheel', 'touchstart'].forEach((t) => el.removeEventListener(t, arm));
  };
  const fire = () => {
    stop();
    if (!el.isConnected || document.hidden || document.querySelector('.modal-backdrop')) return;
    const node = qg.closest<HTMLElement>('.star-node');
    if (!node) return;
    const icon = qg.textContent?.replace('!', '').trim() ?? '';
    const say = document.createElement('span');
    say.className = 'qg-call';
    say.setAttribute('aria-hidden', 'true');
    say.textContent = CALLS[Math.floor(Math.random() * CALLS.length)].replace('{n}', apprentice());
    node.appendChild(say);
    const r = say.getBoundingClientRect();
    if (r.left < 8) say.style.marginLeft = `${8 - r.left}px`;
    else if (r.right > innerWidth - 8) say.style.marginLeft = `${innerWidth - 8 - r.right}px`;
    qg.classList.add('qg-hop');
    sfx.voice(icon);
    setTimeout(() => qg.classList.remove('qg-hop'), 900);
    setTimeout(() => say.classList.add('out'), 3800);
    setTimeout(() => say.remove(), 4300);
  };
  ['pointermove', 'keydown', 'wheel', 'touchstart'].forEach((t) => el.addEventListener(t, arm, { passive: true }));
  arm();
}

/** 지도에 머무는 동안 8~20초마다 서고의 먼 기척이 들린다 */
let ambienceTimer = 0;
function ambience(el: HTMLElement) {
  clearTimeout(ambienceTimer);
  const tick = () => {
    if (!el.isConnected) return;
    // 창밖 어딘가(왼쪽 또는 오른쪽)에서 들리는 서고의 숨결과 계절의 소리
    if (!document.hidden) soundAt(Math.random() * innerWidth, () => sfx.ambient(settings.rain ? undefined : seasonOf()));
    ambienceTimer = window.setTimeout(tick, 8000 + Math.random() * 12000);
  };
  ambienceTimer = window.setTimeout(tick, 5000 + Math.random() * 6000);
}

// ---------- 봉인된 별: 건드리면 사슬 고리가 번쩍이고 이유를 속삭인다 ----------
/**
 * 별로 떠나는 길: 마지막으로 머문 별(책갈피, 없으면 가장 최근에 밝힌 별)에서
 * 작은 빛 구슬이 별자리 선을 따라 고른 별까지 날아간 뒤 의뢰가 펼쳐진다.
 */
let journeying = false;
function journey(el: HTMLElement, to: HTMLElement, go: () => void) {
  if (journeying) return;
  const field = el.querySelector<HTMLElement>('.constellation');
  const nodes = [...el.querySelectorAll<HTMLElement>('.star-node')];
  const from =
    el.querySelector<HTMLElement>('.star-node:has(.bookmark)') ??
    [...nodes].reverse().find((n) => n.classList.contains('cleared')) ??
    null;
  if (!field || settings.reduceMotion || settings.lite || !from || from === to) {
    to.classList.add('chosen');
    setTimeout(go, from === to ? 220 : 120);
    return;
  }
  journeying = true;
  const orb = document.createElement('span');
  orb.className = 'journey-orb';
  orb.setAttribute('aria-hidden', 'true');
  orb.style.left = from.style.left;
  orb.style.top = from.style.top;
  field.appendChild(orb);
  from.classList.add('departing');
  sfx.starNote(Number(from.dataset.i), true);
  // 거리에 비례해 280~520ms
  const dx = parseFloat(to.style.left) - parseFloat(from.style.left);
  const dy = parseFloat(to.style.top) - parseFloat(from.style.top);
  const ms = Math.round(Math.min(520, 280 + Math.hypot(dx, dy) * 4));
  orb.style.transitionDuration = `${ms}ms`;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      orb.style.left = to.style.left;
      orb.style.top = to.style.top;
      orb.classList.add('flying');
    }),
  );
  setTimeout(() => {
    to.classList.add('chosen', 'arrived');
    sfx.starNote(Number(to.dataset.i), true);
    orb.classList.add('land');
  }, ms);
  setTimeout(() => {
    journeying = false;
    if (el.isConnected) go();
  }, ms + 200);
}

function sealedTap(el: HTMLElement, node: HTMLElement, text = '🔒 앞의 별을 밝히면 봉인이 풀려요') {
  node.classList.remove('shake');
  void node.offsetWidth;
  node.classList.add('shake');
  sfx.sealed();
  const ring = document.createElement('span');
  ring.className = 'seal-ring';
  ring.setAttribute('aria-hidden', 'true');
  node.appendChild(ring);
  setTimeout(() => ring.remove(), 700);
  document.querySelector('.seal-say')?.remove();
  // 미리보기 카드가 이미 이유를 보여 주고 있으면 말풍선은 겹쳐 띄우지 않는다
  if (el.querySelector('.star-peek.on')) return;
  const say = document.createElement('div');
  say.className = 'seal-say';
  say.setAttribute('role', 'status');
  say.textContent = text;
  const r = node.getBoundingClientRect();
  say.style.left = `${Math.min(Math.max(r.left + r.width / 2, 130), innerWidth - 130)}px`;
  // 화면 위쪽(층 막대)이면 아래로 띄운다
  if (r.top < 90) {
    say.classList.add('below');
    say.style.top = `${r.bottom + 10}px`;
  } else say.style.top = `${Math.max(r.top - 14, 70)}px`;
  document.body.appendChild(say);
  setTimeout(() => say.classList.add('out'), 1600);
  setTimeout(() => say.remove(), 2000);
}
