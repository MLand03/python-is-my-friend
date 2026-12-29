import { driftLayers } from '../fx/tilt';
import type { EditorView } from 'codemirror';
import type { Chapter, Problem, Stage, StageType } from '../content';
import { TYPE_GUIDE, TYPE_LABEL, chapters } from '../content';
import { grader } from '../grader/instance';
import { judge, normalize, sameValue, type JudgeReport } from '../grader/grader';
import { createEditor, markErrorLine } from '../editor';
import { explainError, friendlyText } from '../grader/explain';
import { escapeHtml, md } from '../md';
import { highlightLines, highlightPython } from '../highlight';
import { burst, gloom, setSkyHue, hueForChapter, sparkle, flyOrbs, manaPulse, manaLevel, setSparkPalette } from '../stars';
import { magicCircle } from '../fx/magicCircle';
import { pythonEggs, resetEggs } from '../fx/eggs';
import { progress, saveProgress } from '../progress';
import { showNotes } from './notes';
import { introduceType } from './guide';
import { recordConquered, checkAchievements, recordHelped, stats } from '../achievements';
import { settings } from '../settings';
import { sfx, soundAt, setBgmFloor, setBgmTension, setBgmFlow } from '../audio';
import { mount, $, setTitle } from './ui';
import { showMap, notePlayed } from './map';
import { LIBRARY_TIPS, requesterFor, requesterLine, requesterThanks, starName, apprentice } from '../lore';
import { isBirthday } from '../fx/season';
import { showResult, showRushResult, type StageOutcome } from './result';

const CRYSTAL = `<span class="slot"><svg viewBox="0 0 40 48" aria-hidden="true">
  <polygon points="20,1 37,14 31,46 9,46 3,14" class="c-body" />
  <polygon points="20,1 37,14 20,20 3,14" class="c-top" />
  <polygon points="20,20 31,46 9,46" class="c-front" />
  <path d="M3,14 L20,20 L37,14 M20,20 L20,46" class="c-edge" />
</svg></span>`;

const MAX_SHADOW = 6;
const HINT_PENALTY = [0, 10, 25, 50];

type Status = 'pending' | 'current' | 'done' | 'fail';

interface WorkArea {
  /** 현재 입력을 채점용 코드(또는 예측 답)로 돌려준다. */
  answer(): string;
  focus?(): void;
  /** 오류가 난 줄을 표시 (null이면 지움) */
  markError?(line: number | null): void;
}

export interface StageOptions {
  /** 오답 노트 복습: 타이머 없음, 별/점수 기록 없음, 맞히면 오답 노트에서 지운다. */
  review?: boolean;
  /** 별똥별 러시: 유형이 섞인 무작위 문제, 기록은 러시 최고 점수로만 남는다. */
  rush?: boolean;
}

/** 생일 축하를 이미 건넨 의뢰인 (하루 동안 한 번씩) */
const birthdayWished = new Set<string>();

export function startStage(chapter: Chapter, stage: Stage, opts: StageOptions = {}) {
  const review = !!opts.review;
  const rush = !!opts.rush;
  const typeOf = (p: Problem): StageType => p.type ?? stage.type;
  if (!rush) notePlayed(stage.id);
  setSkyHue(hueForChapter(chapter.chapter));
  setBgmFloor(chapter.chapter);
  const practice = (progress.practice && !rush) || review;
  if (!review && !rush) {
    progress.lastStage = stage.id; // 지도에 책갈피를 꽂아 둔다
    saveProgress();
  }
  let conquered = 0;
  const statuses: Status[] = stage.problems.map(() => 'pending');
  const wrongIds = new Set<string>();
  let idx = 0;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let shadow = 0;
  let usedHints = false;
  let hintLevel = 0;
  const clean = new Set<number>(); // 힌트 없이 한 번에 맞힌 의뢰 (띠에 금빛 '단번에' 표시)
  let freshClean = -1; // 띠는 매초 다시 그려지므로, 빛이 스치는 연출은 처음 한 번만
  let remaining = stage.timeLimitSec;
  let timer: number | undefined;
  let token = 0; // 문제가 바뀌면 증가: 늦게 도착한 채점 결과를 무시하기 위함
  let busy = false;
  let ended = false;
  let work: WorkArea | null = null;

  const el = mount(`
    <div class="stage-screen">
      <div class="stage-circle" aria-hidden="true">${magicCircle({ code: true })}</div>
      <div class="light-shaft" aria-hidden="true"><b></b>${'<i></i>'.repeat(14)}</div>
      <header class="hud">
        <button class="btn btn-ghost" id="quit">${review ? '← 오답 노트' : '← 별자리로'}</button>
        <div class="hud-title">
          <span class="badge">${rush ? '🌠 러시' : stage.id}</span>
          <span id="type-label">${TYPE_LABEL[stage.type]}</span>
          ${rush || review || !starName(stage.id) ? '' : `<span class="hud-star" id="hud-star" title="이 의뢰로 밝힐 별" style="--lit:0"><i aria-hidden="true">✦</i><em>${starName(stage.id)}</em></span>`}
          ${review ? '<span class="badge practice">복습</span>' : practice ? '<span class="badge practice">연습</span>' : ''}
        </div>
        <div class="hud-stats">
          <span>점수 <b id="score">0</b></span>
          <span class="combo" id="combo"></span>
        </div>
      </header>
      <div class="rail" id="rail"></div>
      <div class="stage-main">
        <section class="panel prompt-panel">
          <div class="rq-aura" aria-hidden="true">${'<i></i>'.repeat(10)}<b class="rq-portrait"></b></div>
          <div class="guide" id="guide">${TYPE_GUIDE[stage.type]}</div>
          <div class="prompt" id="prompt"></div>
          <div class="hints" id="hints"></div>
          <button class="btn btn-ghost btn-small" id="hint-btn">힌트 보기</button>
        </section>
        <section class="panel work-panel" id="work"></section>
      </div>
      <footer class="bottom">
        <div class="panel orb">
          <div class="orb-title">수정구슬</div>
          <pre id="console">파이썬 엔진을 깨우는 중…</pre>
          <div class="sr-only" id="sr-console" role="status" aria-live="polite"></div>
          <div class="orb-dock" aria-hidden="true"><div class="orb-ball"><b></b><i></i></div></div>
        </div>
        <div class="panel gauge-panel">
          <div class="orb-title">그림자 결정</div>
          <div class="gauge" id="gauge">${CRYSTAL.repeat(MAX_SHADOW)}</div>
        </div>
      </footer>
      <div class="vignette" id="vignette" aria-hidden="true"></div>
      <div class="tension-glow" aria-hidden="true"></div>
      <div class="flow-aura" aria-hidden="true">${'<i></i>'.repeat(10)}</div>
      <div class="fx-layer" id="fx" aria-hidden="true"></div>
      <div class="loading" id="loading"><div class="loading-circle">${magicCircle()}</div><p class="ld-title">서고의 등불을 켜는 중<span class="ld-dots"><i>.</i><i>.</i><i>.</i></span><br /><small>파이썬 엔진을 불러오고 있어요</small></p><div class="ld-candles" aria-hidden="true"><span data-s="1"><i></i>두루마리 도착</span><span data-s="2"><i></i>파이썬 깨어남</span><span data-s="3"><i></i>등불 점화</span></div><p class="ld-tip"></p></div>
    </div>`);

  // 배경 마법진: 평소엔 아주 느리게, 타이핑으로 마나가 차오르면 빨라지고 밝아진다
  const circleEl = $(el, '.stage-circle');
  let circleAngle = 0;
  let circleLast = performance.now();
  const spinCircle = (t: number) => {
    if (!circleEl.isConnected) return;
    const m = manaLevel();
    const dt = Math.min(64, t - circleLast);
    circleLast = t;
    if (!settings.reduceMotion) circleAngle += dt * (0.004 + m * 0.06);
    circleEl.style.transform = `translate(-50%, -50%) rotate(${circleAngle.toFixed(2)}deg) scale(${(1 + m * 0.06).toFixed(3)})`;
    circleEl.style.opacity = String(0.07 + m * 0.16);
    requestAnimationFrame(spinCircle);
  // 시차: 마우스(휴대폰은 기울기)를 따라 뒤의 마법진과 별빛 줄기가 서로 다른 깊이로 흔들린다. 글을 읽는 판은 그대로 둔다
  driftLayers(el, [
    [circleEl, -14],
    [el.querySelector<HTMLElement>('.light-shaft'), 6],
  ]);
  };
  requestAnimationFrame(spinCircle);

  const railEl = $(el, '#rail');
  const promptEl = $(el, '#prompt');
  const hintsEl = $(el, '#hints');
  const hintBtn = $<HTMLButtonElement>(el, '#hint-btn');
  const workEl = $(el, '#work');
  const consoleEl = $(el, '#console');
  // 화면 읽기 프로그램용: 글자가 한 자씩 찍히는 구슬 대신 완성된 문장을 한 번에 읽어 준다
  const srConsole = $(el, '#sr-console');
  const loadingEl = $(el, '#loading');

  // Ctrl+Enter: 화면에 시전 버튼이 있으면 어디서든 시전
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || document.querySelector('.quit-ask')) return;
    const btn = workEl.querySelector<HTMLButtonElement>('[data-act="cast"]');
    if (!btn) return;
    e.preventDefault();
    cast();
  };
  document.addEventListener('keydown', onKey);

  const leave = () => {
    stopTimer();
    ended = true;
    document.removeEventListener('keydown', onKey);
    if (review) showNotes();
    else showMap(chapters.indexOf(chapter));
  };
  // 이미 의뢰를 풀었거나 그림자가 생겼다면, 한 번 더 묻는다. 묻는 동안 모래시계는 멈춘다.
  $(el, '#quit').addEventListener('click', () => {
    if (ended || (idx === 0 && score === 0 && shadow === 0)) return leave();
    if (document.querySelector('.modal-backdrop')) return;
    const running = timer !== undefined;
    if (running) {
      clearInterval(timer);
      timer = undefined;
    }
    sfx.click();
    const done = statuses.filter((x) => x === 'done').length;
    const back = document.createElement('div');
    back.className = 'modal-backdrop quit-ask';
    back.innerHTML = `
      <div class="panel modal" role="dialog" aria-modal="true" aria-labelledby="quit-title">
        <div class="qa-hourglass" aria-hidden="true">⏳</div>
        <h2 id="quit-title">${review ? '오답 노트로 돌아갈까요?' : '별자리로 돌아갈까요?'}</h2>
        <p>${done ? `지금까지 푼 의뢰 <b>${done}개</b>와 점수 <b>${score}점</b>은 별로 남지 않고 흩어져요.` : '이번 도전은 기록되지 않고 흩어져요.'}<br />모래시계는 잠시 멈춰 두었어요.</p>
        <div class="qa-actions">
          <button class="btn btn-ghost" data-q="leave">돌아가기</button>
          <button class="btn btn-primary" data-q="stay">계속 도전 ✦</button>
        </div>
      </div>`;
    document.body.appendChild(back);
    const close = (go: boolean) => {
      document.removeEventListener('keydown', onEsc, true);
      back.classList.add('out');
      setTimeout(() => back.remove(), 200);
      if (go) leave();
      else if (running && !ended) startTimer();
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close(false);
      }
    };
    document.addEventListener('keydown', onEsc, true);
    back.addEventListener('click', (e) => {
      if (e.target === back) close(false);
    });
    back.querySelector('[data-q="leave"]')!.addEventListener('click', () => close(true));
    back.querySelector('[data-q="stay"]')!.addEventListener('click', () => close(false));
    back.querySelector<HTMLElement>('[data-q="stay"]')!.focus();
  });
  hintBtn.addEventListener('click', showNextHint);

  // 한참 손이 멈춰 있으면 힌트 버튼이 은은하게 빛나며 '막히면 나를 눌러 봐' 하고 속삭인다
  let lastActive = performance.now();
  let watchTimer = 0;
  const wake = (e: Event) => {
    lastActive = performance.now();
    hintBtn.classList.remove('nudge');
    // 의뢰인이 어깨 너머로 주문서를 들여다본다 (졸고 있었다면 화들짝 깬다)
    const ic = el.querySelector<HTMLElement>('.requester .rq-icon');
    if (!ic) return;
    if (ic.classList.contains('dozing')) {
      ic.classList.remove('dozing');
      ic.classList.add('startled');
      setTimeout(() => ic.classList.remove('startled'), 500);
    }
    // 주문서에 처음 손대는 순간 의뢰서의 밀랍 봉인이 깨진다
    if (workEl.contains(e.target as Node)) {
      const seal = promptEl.querySelector<HTMLElement>('.wax-seal:not(.broken)');
      if (seal) {
        seal.classList.add('broken');
        sfx.sealBreak();
        const r = seal.getBoundingClientRect();
        for (let k = 0; k < 5; k++) sparkle(r.left + r.width / 2 + (Math.random() - 0.5) * 16, r.top + r.height / 2 + (Math.random() - 0.5) * 16);
      }
    }
    if (e.type === 'keydown' && workEl.contains(e.target as Node)) {
      ic.classList.add('watching');
      clearTimeout(watchTimer);
      watchTimer = window.setTimeout(() => ic.classList.remove('watching'), 1600);
    }
  };
  el.addEventListener('keydown', wake);
  el.addEventListener('pointerdown', wake);
  // 손이 빨라지면(2.4초 안에 글자 14개) 주문서 테두리에 깃펜의 기운이 흐른다
  const strokes: number[] = [];
  let quillTimer = 0;
  workEl.addEventListener('keydown', (e) => {
    // 휴대폰 가상 키보드는 글자 대신 'Unidentified'·'Process'를 보내기도 함
    if (!(e.key.length === 1 || e.key === 'Unidentified' || e.key === 'Process') || e.ctrlKey || e.metaKey) return;
    const now = performance.now();
    strokes.push(now);
    while (strokes.length && now - strokes[0] > 2400) strokes.shift();
    const host = workEl.querySelector<HTMLElement>('.editor-host');
    if (!host || strokes.length < 14) return;
    if (!host.classList.contains('quick-quill')) sfx.charge(false);
    host.classList.add('quick-quill');
    clearTimeout(quillTimer);
    quillTimer = window.setTimeout(() => host.classList.remove('quick-quill'), 1300);
  });
  let nextFidget = performance.now() + 18000 + Math.random() * 12000;
  const nudgeTimer = window.setInterval(() => {
    if (!el.isConnected || ended) {
      clearInterval(nudgeTimer);
      return;
    }
    const quiet = performance.now() - lastActive;
    const idle = quiet > 25000;
    hintBtn.classList.toggle('nudge', idle && !busy && !hintBtn.disabled && statuses[idx] === 'current');
    // 가끔 의뢰인이 작게 기척을 낸다 (혼자가 아니라는 느낌)
    if (performance.now() > nextFidget && !busy && statuses[idx] === 'current' && (practice || remaining > 12)) {
      nextFidget = performance.now() + 22000 + Math.random() * 18000;
      const ic = el.querySelector<HTMLElement>('.requester .rq-icon');
      if (ic && !ic.classList.contains('dozing')) {
        ic.dataset.emote = EMOTE[ic.textContent ?? ''] ?? '✧';
        ic.classList.remove('fidget');
        void ic.offsetWidth;
        ic.classList.add('fidget');
        sfx.voice(ic.textContent ?? '', 0.4);
      }
    }
    // 아주 오래 조용하면 의뢰인이 꾸벅꾸벅 존다 (시간이 넉넉할 때만)
    if (quiet > 45000 && !busy && statuses[idx] === 'current' && (practice || remaining > 20)) el.querySelector('.requester .rq-icon')?.classList.add('dozing');
  }, 1000);

  // ---------- 화면 갱신 ----------
  function renderRail() {
    railEl.innerHTML = stage.problems
      .map((q, i) => {
        const pct = statuses[i] === 'current' && !practice ? (remaining / stage.timeLimitSec) * 100 : 0;
        const urgent = statuses[i] === 'current' && !practice && remaining <= 10;
        const last = i === stage.problems.length - 1 && stage.problems.length > 1;
        return `<div class="scroll ${statuses[i]} ${urgent ? 'urgent' : ''} ${last ? 'last' : ''} ${clean.has(i) ? 'clean' : ''} ${i === freshClean ? 'fresh' : ''}">
          <span>${last && statuses[i] === 'current' ? '마지막 ✦' : `의뢰 ${i + 1}`}</span><em class="rail-who" aria-hidden="true">${requesterFor(q.id).icon}</em>
          ${statuses[i] === 'current' && practice ? '<small class="calm-candle" title="연습 중에는 모래시계가 멈춰 있어요"><b aria-hidden="true"></b>천천히</small>' : ''}
          ${statuses[i] === 'current' && !practice ? `<div class="timebar"><i style="width:${pct}%"></i>${settings.lite || settings.reduceMotion ? '' : `<b class="sand" style="left:${pct}%;animation-delay:-${Math.round(performance.now() % 900)}ms" aria-hidden="true"></b>`}</div><small>${Math.ceil(remaining)}초</small>` : ''}
          ${statuses[i] === 'done' ? (clean.has(i) ? '<small class="clean-mark" title="힌트 없이 한 번에 성공">단번에 ✦</small>' : '<small>완료 ✦</small>') : ''}
          ${statuses[i] === 'fail' ? '<small>실패</small>' : ''}
        </div>`;
      })
      .join('');
    freshClean = -1;
  }

  let flowLevel = 0;
  function renderHud() {
    // 콤보 3 이상이면 '몰입' 상태: 가장자리가 금빛으로 물들고 빛 알갱이가 떠오른다
    const lv = combo >= 6 ? 2 : combo >= 3 ? 1 : 0;
    if (lv !== flowLevel) {
      if (lv > flowLevel) sfx.flow(lv);
      flowLevel = lv;
      el.classList.toggle('in-flow', lv > 0);
      el.classList.toggle('flow-max', lv > 1);
      setBgmFlow(lv as 0 | 1 | 2);
    }
    rollScore(score);
    $(el, '#combo').textContent = combo >= 2 ? `콤보 ×${combo}` : '';
    // 이번에 성공하면 붙을 배율을 시전 버튼 귀퉁이에 미리 보여 준다
    const nextMult = combo + 1 >= 6 ? 2 : combo + 1 >= 4 ? 1.5 : combo + 1 >= 2 ? 1.2 : 1;
    workEl.querySelectorAll<HTMLElement>('[data-act="cast"]').forEach((b) => {
      if (nextMult > 1 && !practice) b.dataset.mult = `×${nextMult}`;
      else delete b.dataset.mult;
    });
    el.querySelectorAll('#gauge .slot').forEach((s, i) => s.classList.toggle('filled', i < shadow));
  }

  // 점수는 한 번에 바뀌지 않고 또르르 굴러 올라간다 (빛 구슬이 도착하는 동안)
  let shownScore = 0;
  let rollRaf = 0;
  function rollScore(target: number) {
    const sEl = $(el, '#score');
    cancelAnimationFrame(rollRaf);
    const from = shownScore;
    if (from === target || settings.reduceMotion) {
      shownScore = target;
      sEl.textContent = String(target);
      return;
    }
    const t0 = performance.now();
    const dur = Math.min(1100, 450 + Math.abs(target - from) * 2);
    sEl.classList.add('rolling');
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      shownScore = Math.round(from + (target - from) * e);
      sEl.textContent = String(shownScore);
      if (k < 1) rollRaf = requestAnimationFrame(step);
      else sEl.classList.remove('rolling');
    };
    rollRaf = requestAnimationFrame(step);
  }

  // 수정구슬: 결과가 한 글자씩 떠오르듯 적힌다 (길어도 0.7초 안에 끝)
  let typingRaf = 0;
  const cheered = new Set<string>();
  let fastest: { n: number; sec: number } | undefined;
  /** 직접 써서 통과한 주문 (결과 화면에서 모범 주문과 나란히 보여 준다) */
  const mySpells: Record<string, string> = {};
  const introduced = new Set<string>();
  /** 의뢰인 아이콘이 결과에 반응한다: 기쁘면 폴짝, 아쉬우면 고개를 젓는다 */
  function reactRequester(kind: 'glad' | 'sad') {
    const ic = el.querySelector<HTMLElement>('.requester .rq-icon');
    if (!ic) return;
    ic.classList.remove('glad', 'sad');
    void ic.offsetWidth;
    ic.classList.add(kind);
  }
  /** 의뢰인 옆에 잠깐 말풍선이 떠오른다 (수정구슬 기록은 건드리지 않음) */
  function sayRequester(text: string, cls = '') {
    const ic = el.querySelector<HTMLElement>('.requester .rq-icon');
    if (!ic) return;
    document.querySelector('.rq-say')?.remove();
    const b = document.createElement('div');
    b.className = `rq-say ${cls}`.trim();
    b.textContent = text;
    // 의뢰문 칸은 넘치는 부분을 가리므로 body에 띄우고, 아이콘 위치를 따라 놓는다
    const r = ic.getBoundingClientRect();
    if (r.top > 40 && r.bottom < innerHeight && innerWidth > 760) {
      b.style.left = `${r.right + 6}px`;
      b.style.top = `${r.top - 30}px`;
    } else b.classList.add('top');
    document.body.appendChild(b);
    setTimeout(() => b.classList.add('out'), 2800);
    setTimeout(() => b.remove(), 3300);
  }
  /** 주문이 풀리는 순간: 주문서 한가운데서 금빛 파문 두 겹이 화면 끝까지 번진다 */
  function castRipple(x: number, y: number) {
    if (settings.reduceMotion) return;
    const layer = $(el, '#fx');
    const lr = layer.getBoundingClientRect();
    const reach = Math.hypot(Math.max(x - lr.left, lr.right - x), Math.max(y - lr.top, lr.bottom - y)) * 2;
    for (const [k, delay] of [[0, 420], [1, 600]] as const) {
      if (settings.lite && k) break;
      const ring = document.createElement('i');
      ring.className = `cast-ripple${k ? ' late' : ''}`;
      ring.style.left = `${x - lr.left}px`;
      ring.style.top = `${y - lr.top}px`;
      ring.style.setProperty('--reach', `${Math.round(reach)}px`);
      ring.style.animationDelay = `${delay}ms`;
      layer.appendChild(ring);
      setTimeout(() => ring.remove(), delay + 1300);
    }
  }
  function log(text: string, cls = '') {
    cancelAnimationFrame(typingRaf);
    srConsole.textContent = text;
    consoleEl.className = cls;
    const orb = consoleEl.closest('.orb');
    orb?.classList.toggle('scrying', !cls && text.endsWith('중…'));
    if (cls && !settings.reduceMotion && text.length > 1) {
      orb?.classList.remove('reveal');
      void (orb as HTMLElement | null)?.offsetWidth;
      orb?.classList.add('reveal');
      const t0 = performance.now();
      const dur = Math.min(700, text.length * 7);
      const step = (t: number) => {
        const n = Math.ceil(text.length * Math.min(1, (t - t0) / dur));
        consoleEl.textContent = text.slice(0, n);
        if (n < text.length) {
          // 글자가 찍히는 자리에 작은 빛 펜촉이 따라다닌다
          const nib = document.createElement('span');
          nib.className = 'orb-nib';
          nib.setAttribute('aria-hidden', 'true');
          consoleEl.appendChild(nib);
          typingRaf = requestAnimationFrame(step);
        } else linkLines(text);
      };
      consoleEl.textContent = '';
      typingRaf = requestAnimationFrame(step);
    } else {
      consoleEl.textContent = text;
      linkLines(text);
    }
    // 세로 화면에서는 수정구슬이 화면 밖에 있을 수 있어 결과가 나오면 보이게 스크롤
    if (cls && window.innerWidth < 760) {
      const r = consoleEl.getBoundingClientRect();
      // 첫 두세 줄이 보이지 않으면(구슬 머리만 걸쳐 있어도) 끌어올린다
      const vh = window.visualViewport?.height ?? window.innerHeight;
      // 오답 줄 표시(markError)가 편집기 쪽으로 스크롤한 뒤에 움직이도록 한 박자 늦춘다
      if (r.top > vh - 140 || r.bottom < 0)
        setTimeout(() => consoleEl.closest('.orb')?.scrollIntoView({ behavior: settings.reduceMotion ? 'auto' : 'smooth', block: 'nearest' }), 80);
    }
  }

  /** 수정구슬 속 'N번 줄'을 누르면 주문서의 그 줄로 가서 붉게 깜빡인다 */
  function linkLines(text: string) {
    if (!work?.markError || !/\d+번 줄/.test(text)) return;
    consoleEl.innerHTML = escapeHtml(text).replace(/(\d+)번 줄/g, '<button class="line-ref" data-l="$1" title="주문서에서 이 줄 보기">$1번 줄</button>');
    consoleEl.querySelectorAll<HTMLButtonElement>('.line-ref').forEach((b) =>
      b.addEventListener('click', () => {
        const n = Number(b.dataset.l);
        work?.markError?.(null);
        requestAnimationFrame(() => work?.markError?.(n));
        const ed = workEl.querySelector<HTMLElement>('.editor-host');
        if (ed && window.innerWidth < 760) ed.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const r = b.getBoundingClientRect();
        sparkle(r.left + r.width / 2, r.top);
      }),
    );
  }

  function showNextHint() {
    const p = stage.problems[idx];
    if (hintLevel >= p.hints.length) return;
    hintLevel++;
    usedHints = true;
    sfx.hint();
    hintsEl.innerHTML = p.hints
      .slice(0, hintLevel)
      .map((h, i) => `<div class="hint ${i === hintLevel - 1 ? 'new' : ''}"><b>${requesterFor(p.id).icon} 귀띔 ${i + 1}</b> ${md(h)}</div>`)
      .join('');
    // 속삭이듯 번지는 힌트 + 깎인 점수가 점수판 옆에 잠깐 떠오른다
    const br = hintBtn.getBoundingClientRect();
    for (let k = 0; k < 4; k++) sparkle(br.left + Math.random() * br.width, br.top + br.height / 2);
    const pen = HINT_PENALTY[hintLevel];
    if (pen && !practice) {
      const sc = $(el, '#score').getBoundingClientRect();
      const host = el.getBoundingClientRect();
      const d = document.createElement('div');
      d.className = 'penalty-pop';
      d.textContent = `-${pen}`;
      d.style.left = `${sc.left - host.left + sc.width / 2}px`;
      d.style.top = `${sc.top - host.top + sc.height}px`;
      fxEl.appendChild(d);
      setTimeout(() => d.remove(), 1200);
    }
    hintBtn.textContent = hintLevel < p.hints.length ? `힌트 ${hintLevel + 1} 보기 (-${HINT_PENALTY[hintLevel + 1]}점)` : '힌트 없음';
    hintBtn.disabled = hintLevel >= p.hints.length;
  }

  // ---------- 타이머 ----------
  function startTimer() {
    stopTimer();
    if (practice) return;
    const startedAt = performance.now();
    const startRemaining = remaining;
    timer = window.setInterval(() => {
      const before = Math.ceil(remaining);
      remaining = Math.max(0, startRemaining - (performance.now() - startedAt) / 1000);
      const now = Math.ceil(remaining);
      if (now !== before && now <= 10 && now > 0) sfx.tick(now <= 5);
      if (now !== before && now === 10) { const w = requesterFor(stage.problems[idx].id); sayRequester(`${w.icon} ${w.hurry}`); stageTitle('⏳ '); }
      pulseTension();
      renderRail();
      if (remaining <= 0) onTimeout();
    }, 200);
  }

  // 다른 탭으로 가면 모래시계가 멈추고, 돌아오면 반짝이며 다시 흐른다
  let pausedByHide = false;
  let hiddenAt = 0;
  const onVisibility = () => {
    if (ended || !el.isConnected) return document.removeEventListener('visibilitychange', onVisibility);
    if (document.hidden && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
      pausedByHide = true;
      hiddenAt = performance.now();
    } else if (!document.hidden && pausedByHide) {
      pausedByHide = false;
      if (document.querySelector('.quit-ask')) return;
      startTimer();
      const note = document.createElement('div');
      note.className = 'resume-note';
      note.innerHTML = '<span>⏳</span> 자리를 비운 동안 모래시계를 멈춰 두었어요';
      fxEl.appendChild(note);
      setTimeout(() => note.remove(), 2600);
      // 의뢰인이 돌아온 마법사를 반긴다 (오래 비웠으면 조금 다르게)
      const away = (performance.now() - hiddenAt) / 1000;
      const w = requesterFor(stage.problems[idx].id);
      const lines = away > 60 ? BACK_LONG : BACK_SHORT;
      setTimeout(() => { if (!ended && el.isConnected) sayRequester(`${w.icon} ${lines[Math.floor(Math.random() * lines.length)]}`); }, 700);
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  function stopTimer() {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    el.classList.remove('tension', 'tension-hard');
    setBgmTension(0);
  }

  /** 위기 연출: 시간이 10초 이하이거나 그림자 결정이 거의 찼을 때 심장이 뛴다 */
  let beatAt = 0;
  function pulseTension() {
    const hard = remaining <= 5 || shadow >= MAX_SHADOW - 1;
    const tense = hard || remaining <= 10 || shadow >= MAX_SHADOW - 2;
    el.classList.toggle('tension', tense);
    el.classList.toggle('tension-hard', hard);
    setBgmTension(hard ? 2 : tense ? 1 : 0);
    if (!tense) return;
    const t = performance.now();
    if (t < beatAt) return;
    beatAt = t + (hard ? 560 : 860);
    sfx.heartbeat(hard);
    const v = el.querySelector<HTMLElement>('.tension-glow');
    if (v) {
      v.classList.remove('beat');
      void v.offsetWidth;
      v.classList.add('beat');
    }
  }

  function onTimeout() {
    stopTimer();
    token++;
    statuses[idx] = 'fail';
    wrongIds.add(stage.problems[idx].id);
    breakCombo();
    addShadow(2);
    log('시간이 다 되어 의뢰 두루마리가 사라졌어요. 그림자 결정 2개가 쌓였습니다.', 'bad');
    advance(1400);
  }

  // ---------- 판정 ----------
  /** 콤보가 끊긴다. 3 이상 쌓았던 콤보라면 숫자가 유리처럼 깨져 흩어진다 */
  function breakCombo() {
    const was = combo;
    combo = 0;
    if (was < 3) return;
    sfx.comboBreak();
    const c = document.createElement('div');
    c.className = 'combo-break';
    c.innerHTML = `<b>${was}</b><span>몰입이 흩어졌어요</span>${'<i></i>'.repeat(settings.lite ? 4 : 9)}`;
    c.querySelectorAll<HTMLElement>('i').forEach((shard, k) => {
      const a = (k / 9) * Math.PI * 2 + Math.random() * 0.5;
      const d = 60 + Math.random() * 60;
      shard.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      shard.style.setProperty('--dy', `${Math.sin(a) * d + 30}px`);
      shard.style.setProperty('--r', `${Math.random() * 360}deg`);
    });
    fxEl.appendChild(c);
    setTimeout(() => c.remove(), 1500);
  }

  function addShadow(n: number) {
    shadow = Math.min(MAX_SHADOW, shadow + n);
    renderHud();
    pulseTension();
    sfx.crystal();
    const v = $(el, '#vignette');
    v.classList.remove('on');
    void v.offsetWidth;
    v.classList.add('on');
    workEl.classList.remove('shake');
    void workEl.offsetWidth;
    workEl.classList.add('shake');
    const g = $(el, '#gauge').getBoundingClientRect();
    gloom(g.left + g.width / 2, g.top + g.height / 2, 30 * n);
    // 틀린 자리(오류 줄)에서 그림자 조각이 기어 나와 결정 칸으로 스며든다
    const slot = el.querySelectorAll<HTMLElement>('#gauge .slot')[shadow - 1];
    const src = workEl.querySelector<HTMLElement>('.cm-error-line') ?? workEl;
    if (slot && !ended) {
      const t = slot.getBoundingClientRect();
      flyOrbs(src.getBoundingClientRect(), { x: t.left + t.width / 2, y: t.top + t.height / 2 }, 8, () => {
        slot.classList.remove('hit');
        void slot.offsetWidth;
        slot.classList.add('hit');
      }, 'shadow');
    }
    if (shadow >= MAX_SHADOW) finish(false);
  }

  function reportText(rep: JudgeReport): string {
    return rep.cases
      .map((c, i) => {
        if (c.passed) return `✦ 시험 ${i + 1} 통과`;
        if (c.error) return `✗ 시험 ${i + 1}: 오류\n${friendlyText(c.error)}`;
        return `✗ 시험 ${i + 1}\n  기대한 결과: ${c.expected || '(빈 출력)'}\n  나온 결과:   ${c.actual || '(빈 출력)'}`;
      })
      .join('\n');
  }

  /** 시전 중: 빛줄기가 주문서를 위에서 아래로 훑고, 시전 버튼에 마나가 차오른다 */
  function chargeCast(full: boolean) {
    const btn = workEl.querySelector<HTMLElement>(full ? '[data-act="cast"]' : '[data-act="trial"]');
    btn?.classList.add('charging');
    const scan = document.createElement('div');
    scan.className = full ? 'cast-scan' : 'cast-scan trial';
    scan.setAttribute('aria-hidden', 'true');
    scan.style.setProperty('--scan-h', `${workEl.scrollHeight}px`);
    workEl.appendChild(scan);
    scan.addEventListener('animationend', () => scan.remove(), { once: true });
    setTimeout(() => scan.remove(), 1500);
    sfx.charge(full);
    if (full) manaPulse(0.5);
    return () => btn?.classList.remove('charging');
  }

  async function cast() {
    // 이미 풀었거나 시간이 다 된 의뢰는 다음 의뢰로 넘어가기 전까지 다시 시전할 수 없다 (연타로 다음 의뢰까지 맞은 처리되던 버그)
    if (busy || ended || !work || statuses[idx] !== 'current') return;
    const myToken = token;
    busy = true;
    log('주문 시전 중…');
    const stopCharge = chargeCast(true);
    const p = stage.problems[idx];
    const submitted = work.answer();
    const rep = await judge(grader, typeOf(p), p, submitted);
    stopCharge();
    busy = false;
    if (myToken !== token || ended) return;
    // 예측 선택지: 고른 답이 맞으면 청록빛으로 빛나고, 틀리면 금이 가며 흐려진다
    const chosen = workEl.querySelector<HTMLElement>('.choice.chosen');
    if (chosen) {
      chosen.classList.remove('chosen');
      chosen.classList.add(rep.passed ? 'right' : 'wrong');
    }

    if (rep.passed) {
      stopTimer();
      token++;
      combo++;
      maxCombo = Math.max(maxCombo, combo);
      const mult = combo >= 6 ? 2 : combo >= 4 ? 1.5 : combo >= 2 ? 1.2 : 1;
      const bonus = practice ? 0 : Math.floor(remaining) * 2;
      const gained = Math.max(10, Math.round((100 + bonus - HINT_PENALTY[hintLevel]) * mult));
      score += gained;
      statuses[idx] = 'done';
      if (!wrongIds.has(p.id) && hintLevel === 0) {
        clean.add(idx);
        freshClean = idx;
      }
      if (['block', 'full', 'debug'].includes(typeOf(p))) mySpells[p.id] = submitted;
      // 성공음은 주문서가 있는 자리에서 울린다
      { const wr = workEl.getBoundingClientRect(); soundAt(wr.left + wr.width / 2, () => sfx.success(combo)); }
      if (review && progress.wrong.includes(p.id)) {
        progress.wrong = progress.wrong.filter((id) => id !== p.id);
        saveProgress();
        conquered++;
      }
      renderHud();
      renderRail();
      const who = requesterFor(p.id);
      reactRequester('glad');
      recordHelped(who);
      if (!practice) {
        const took = stage.timeLimitSec - remaining;
        if (!fastest || took < fastest.sec) fastest = { n: idx + 1, sec: took };
      }
      log(`${typeOf(p) === 'predict' ? '✦ 정답!' : reportText(rep)}\n\n주문 성공! +${gained}점\n  ${[`기본 100`, bonus ? `남은 시간 +${bonus}` : '', HINT_PENALTY[hintLevel] ? `귀띔 -${HINT_PENALTY[hintLevel]}` : '', mult > 1 ? `콤보 ×${mult}` : ''].filter(Boolean).join(' · ')}\n${who.icon} ${requesterThanks(p.id)}`, 'good');
      workEl.classList.add('cast-success');
      // 성공한 주문이 위에서 아래로 한 줄씩 금빛으로 새겨진다
      // (편집기 줄은 CodeMirror가 class를 다시 쓰므로 바깥 그릇에 표시한다)
      workEl.querySelector('.editor-host')?.classList.add('engrave');
      workEl.querySelectorAll<HTMLElement>('input.blank, .predict-input').forEach((ln, i) => {
        ln.style.setProperty('--i', String(Math.min(i, 14)));
        ln.classList.add('engrave');
      });
      manaPulse(1);
      popScore(gained, mult);
      lightFlow();
      const fx = document.createElement('div');
      fx.className = 'cast-circle';
      fx.innerHTML = magicCircle({ code: true });
      workEl.appendChild(fx);
      const r = workEl.getBoundingClientRect();
      setTimeout(() => burst(r.left + r.width / 2, r.top + r.height / 2, 120), 450);
      castRipple(r.left + r.width / 2, r.top + r.height / 2);
      // 주문의 빛이 구슬이 되어 의뢰 두루마리로 날아가 봉인한다
      const doneIdx = idx;
      const scrollEl = railEl.children[doneIdx] as HTMLElement | undefined;
      if (scrollEl) {
        const t = scrollEl.getBoundingClientRect();
        const target = { x: t.left + t.width / 2, y: Math.max(16, t.top + t.height / 2) };
        flyOrbs(r, target, Math.min(10, 5 + combo), () => {
          const sc = railEl.children[doneIdx] as HTMLElement | undefined;
          sc?.classList.add('sealed');
          sfx.seal();
          const sEl = $(el, '#score');
          sEl.classList.remove('bump');
          void sEl.offsetWidth;
          sEl.classList.add('bump');
        });
      }
      advance(1300);
    } else {
      breakCombo();
      wrongIds.add(p.id);
      { const wr = workEl.getBoundingClientRect(); soundAt(wr.left + wr.width / 2, () => sfx.fail()); }
      const first = !cheered.has(p.id);
      cheered.add(p.id);
      reactRequester('sad');
      const cheer = first ? `\n\n${requesterFor(p.id).icon} ${requesterFor(p.id).cheer}` : '';
      log((typeOf(p) === 'predict' ? '✗ 아쉬워요. 코드를 한 줄씩 다시 따라가 보세요.' : reportText(rep)) + cheer, 'bad');
      const firstErr = rep.cases.find((c) => c.error && !c.timeout)?.error;
      work?.markError?.(firstErr ? explainError(firstErr).line ?? null : null);
      addShadow(1);
    }
  }

  async function trialRun() {
    if (busy || ended || !work || statuses[idx] !== 'current') return;
    const p = stage.problems[idx];
    const t = p.tests[0];
    busy = true;
    log('시험 시전 중…');
    const stopCharge = chargeCast(false);
    const r = await grader.run({
      code: work.answer(),
      stdin: t.stdin ?? '',
      entry: typeOf(p) === 'block' ? p.entry : undefined,
      args: typeOf(p) === 'block' ? t.args : undefined,
    });
    stopCharge();
    busy = false;
    let text = typeOf(p) === 'block' ? `${p.entry}(${(t.args ?? []).map((a) => JSON.stringify(a)).join(', ')}) 호출\n` : '첫 번째 예제 입력으로 실행\n';
    if (r.stdout) text += `\n${r.stdout}`;
    if (typeOf(p) === 'block' && !r.error) text += `\n반환값: ${JSON.stringify(r.result)}`;
    if (r.error) text += `\n${friendlyText(r.error)}`;
    // 첫 예제의 기대 결과와 같은지 살짝 알려 준다 (정답을 드러내진 않음)
    const match = !r.error && (typeOf(p) === 'block' ? sameValue(r.result, t.expected) : normalize(r.stdout ?? '') === normalize(String(t.expected)));
    if (!r.error) text += match ? '\n\n✦ 첫 예제와 같은 결과예요! 다른 예제도 맞는지 시전해 보세요.' : '\n\n· 첫 예제의 기대 결과와는 아직 달라요.';
    work.markError?.(r.error && !r.timeout ? explainError(r.error).line ?? null : null);
    log(text.trim(), r.error ? 'bad' : match ? 'trial-ok' : '');
    if (match) {
      sfx.ready();
      const cast = workEl.querySelector<HTMLElement>('[data-act="cast"]');
      cast?.classList.remove('ready');
      void cast?.offsetWidth;
      cast?.classList.add('ready');
    }
  }

  // ---------- 유형별 작업 화면 ----------
  function castButtons(withTrial: boolean) {
    return `<div class="actions">
      ${withTrial ? '<button class="btn btn-ghost" data-act="trial">시험 시전</button>' : ''}
      <button class="btn btn-primary" data-act="cast">시전 ✦ <small>Ctrl+Enter</small></button>
    </div>`;
  }

  function bindButtons() {
    workEl.querySelector('[data-act="cast"]')?.addEventListener('click', cast);
    workEl.querySelector('[data-act="trial"]')?.addEventListener('click', trialRun);
  }

  function buildBlank(p: Problem): WorkArea {
    const pieces = (p.code ?? '').split('___');
    const html = highlightPython(p.code ?? '', (i) => `<input class="blank" data-i="${i}" size="4" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" />`);
    workEl.innerHTML = `<div class="work-title">주문서</div><pre class="code-view">${html}</pre>${castButtons(false)}`;
    const inputs = Array.from(workEl.querySelectorAll<HTMLInputElement>('input.blank'));
    inputs.forEach((inp) => {
      inp.addEventListener('input', (e) => {
        inp.size = Math.max(4, inp.value.length + 1);
        inp.classList.toggle('filled', inp.value.trim() !== '');
        const r = inp.getBoundingClientRect();
        sparkle(r.right - 6, r.top + r.height / 2);
        const ie = e as InputEvent;
        soundAt(r.right, () => sfx.type(ie.inputType?.startsWith('delete') ? 'delete' : ie.data && /^[^\w\s가-힣]+$/.test(ie.data) ? 'symbol' : 'char'));
        manaPulse();
        checkReady();
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        // 빈칸이 남아 있으면 다음 빈칸으로, 다 채웠으면 시전
        const empty = inputs.find((x, k) => k > inputs.indexOf(inp) && !x.value.trim()) ?? inputs.find((x) => !x.value.trim());
        if (empty && empty !== inp) empty.focus();
        else cast();
      });
    });
    // 모든 빈칸이 채워지면 시전 버튼이 준비되었다고 빛난다
    let wasReady = false;
    const checkReady = () => {
      const ready = inputs.every((x) => x.value.trim());
      workEl.querySelector('[data-act="cast"]')?.classList.toggle('ready', ready);
      if (ready && !wasReady) sfx.ready();
      wasReady = ready;
    };
    bindButtons();
    return {
      answer: () => pieces.map((piece, i) => piece + (i < inputs.length ? inputs[i].value : '')).join(''),
      focus: () => inputs[0]?.focus(),
    };
  }

  function buildPredict(p: Problem): WorkArea {
    workEl.innerHTML = `<div class="work-title">주문서 (읽기 전용)</div><div class="editor-host short" id="ed"></div>
      ${
        p.choices
          ? `<div class="choices">${p.choices.map((c) => `<button class="btn choice">${escapeHtml(c)}</button>`).join('')}</div>`
          : `<div class="work-title">예측한 출력</div><textarea class="predict-input" rows="3" spellcheck="false" placeholder="출력될 내용을 그대로 적으세요" autocapitalize="off" autocorrect="off"></textarea>${castButtons(false)}`
      }`;
    createEditor($(workEl, '#ed'), { doc: p.code ?? '', readOnly: true });
    readSweep($(workEl, '#ed'), (p.code ?? '').split('\n').length);
    let picked = '';
    if (p.choices) {
      workEl.querySelectorAll<HTMLButtonElement>('.choice').forEach((b) =>
        b.addEventListener('click', () => {
          if (busy) return;
          picked = b.textContent ?? '';
          workEl.querySelectorAll('.choice.chosen').forEach((c) => c.classList.remove('chosen'));
          b.classList.add('chosen');
          cast();
        }),
      );
      return { answer: () => picked };
    }
    const ta = $<HTMLTextAreaElement>(workEl, '.predict-input');
    // 예측을 적을 때도 펜 끝에서 별가루가 튀고 타자 소리가 난다
    ta.addEventListener('input', (e) => {
      const ie = e as InputEvent;
      const r = ta.getBoundingClientRect();
      soundAt(r.left + r.width / 2, () => sfx.type(ie.inputType === 'insertLineBreak' ? 'enter' : ie.inputType?.startsWith('delete') ? 'delete' : ie.data && /^[^\w\s가-힣]+$/.test(ie.data) ? 'symbol' : 'char'));
      const lines = ta.value.slice(0, ta.selectionStart).split('\n');
      const lh = parseFloat(getComputedStyle(ta).lineHeight) || 22;
      const y = Math.min(r.bottom - 8, r.top + 10 + (lines.length - 0.5) * lh - ta.scrollTop);
      sparkle(Math.min(r.right - 10, r.left + 14 + lines[lines.length - 1].length * 9), y);
      ta.classList.toggle('filled', ta.value.trim() !== '');
      manaPulse();
    });
    bindButtons();
    return { answer: () => ta.value, focus: () => ta.focus() };
  }

  function buildEditor(doc: string, title: string): WorkArea {
    resetEggs();
    const keys = ['⇥', '(', ')', ':', '"', "'", '[', ']', '=', '+', '-', '*', '/', '%', '<', '>', '!', '#', '_', ',', '.', '{', '}'];
    workEl.innerHTML = `<div class="work-title">${title}</div><div class="editor-host" id="ed"></div>
      <div class="keybar">${keys.map((k) => `<button class="key" data-k="${escapeHtml(k)}">${escapeHtml(k)}</button>`).join('')}</div>
      ${castButtons(true)}`;
    const view: EditorView = createEditor($(workEl, '#ed'), { doc, placeholder: doc.trim() ? undefined : '첫 줄부터 주문을 적어 보세요', onChange: () => requestAnimationFrame(() => { resonate(); pythonEggs(view.state.doc.toString()); workEl.querySelector('[data-act="cast"]')?.classList.remove('ready'); }) });
    // 휴대폰 키보드에서 찾기 힘든 기호를 한 번에 입력하는 막대
    // 오른쪽 끝이 흐려져 '더 밀면 기호가 더 있다'는 걸 알려 주고, 끝까지 밀면 흐림을 걷는다
    const bar = workEl.querySelector<HTMLElement>('.keybar');
    const edge = () => bar && (bar.classList.toggle('at-end', bar.scrollLeft + bar.clientWidth >= bar.scrollWidth - 4), bar.classList.toggle('at-start', bar.scrollLeft <= 4));
    bar?.addEventListener('scroll', edge, { passive: true });
    requestAnimationFrame(edge);
    workEl.querySelectorAll<HTMLButtonElement>('.key').forEach((b) => {
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', () => {
        const k = b.dataset.k === '⇥' ? '    ' : b.dataset.k ?? '';
        // 타자와 똑같이 취급해 별가루·소리·룬이 함께 피어나게 한다
        view.dispatch({ ...view.state.replaceSelection(k), userEvent: 'input.type', scrollIntoView: true });
        view.focus();
        flyGlyph(b, view);
      });
    });
    // 의뢰문 속 코드 낱말을 주문서에 적으면 그 낱말이 의뢰문에서 함께 빛난다 (처음부터 있던 낱말은 제외)
    const idents = (t: string) => new Set(t.match(/[A-Za-z_]\w*/g) ?? []);
    const baseline = idents(doc);
    const resonate = () => {
      const have = idents(view.state.doc.toString());
      promptEl.querySelectorAll<HTMLElement>('code').forEach((c) => {
        if (c.closest('pre')) return;
        const w = (c.textContent ?? '').match(/[A-Za-z_]\w*/)?.[0];
        const on = !!w && w.length >= 2 && !baseline.has(w) && have.has(w);
        if (on && !c.classList.contains('resonant')) {
          const r = c.getBoundingClientRect();
          if (r.width) for (let k = 0; k < 4; k++) sparkle(r.left + Math.random() * r.width, r.top + Math.random() * r.height);
        }
        c.classList.toggle('resonant', on);
      });
    };
    bindButtons();
    return {
      answer: () => view.state.doc.toString(),
      markError: (line) => markErrorLine(view, line),
      focus: () => {
        view.focus();
        view.dispatch({ selection: { anchor: view.state.doc.length } });
      },
    };
  }

  function buildDebug(p: Problem): WorkArea {
    const lines = (p.code ?? '').split('\n');
    const inked = highlightLines(p.code ?? '');
    const picked = new Set<number>();
    workEl.innerHTML = `<div class="work-title">1. 저주받은 줄을 모두 눌러 지목하세요</div>
      <div class="line-picker">${lines
        .map((l, i) => `<button class="line" data-n="${i + 1}"><span class="ln">${i + 1}</span><code>${l ? inked[i] ?? escapeHtml(l) : ' '}</code></button>`)
        .join('')}</div>
      <div class="actions"><button class="btn btn-primary" id="accuse">저주 지목 ✦</button></div>`;
    workEl.querySelectorAll<HTMLButtonElement>('.line').forEach((b) =>
      b.addEventListener('click', () => {
        const n = Number(b.dataset.n);
        if (picked.has(n)) picked.delete(n);
        else picked.add(n);
        b.classList.toggle('picked', picked.has(n));
        sfx.pick();
      }),
    );
    const area: WorkArea = { answer: () => '' };
    $(workEl, '#accuse').addEventListener('click', () => {
      if (ended) return;
      const want = new Set(p.bugLines ?? []);
      const right = picked.size === want.size && [...picked].every((n) => want.has(n));
      sfx.accuse(right);
      const pickedEls = [...workEl.querySelectorAll<HTMLElement>('.line.picked')];
      if (!right) {
        breakCombo();
        wrongIds.add(p.id);
        log(`✗ 저주는 다른 곳에 숨어 있어요. (저주받은 줄: ${want.size}개)`, 'bad');
        // 잘못 지목한 줄은 움찔하며 빛이 꺼진다
        pickedEls.forEach((b) => {
          b.classList.remove('miss');
          void b.offsetWidth;
          b.classList.add('miss');
        });
        addShadow(1);
        return;
      }
      log('✦ 저주를 찾아냈어요! 이제 주문을 고쳐서 시전하세요.', 'good');
      // 정체가 드러난 저주: 줄에서 그림자가 피어오르고, 잠시 뒤 고칠 수 있는 주문서로 바뀐다
      const btn = $<HTMLButtonElement>(workEl, '#accuse');
      btn.disabled = true;
      workEl.querySelectorAll<HTMLButtonElement>('.line').forEach((b) => (b.disabled = true));
      pickedEls.forEach((b, i) => {
        b.classList.add('revealed');
        setTimeout(() => {
          const r = b.getBoundingClientRect();
          gloom(r.left + r.width * 0.3, r.top + r.height / 2, 18);
          for (let k = 0; k < 3; k++) sparkle(r.left + Math.random() * r.width * 0.6, r.top + r.height / 2);
        }, i * 120);
      });
      setTimeout(() => {
        if (ended) return;
        const fixed = buildEditor(p.code ?? '', '2. 저주를 풀어 주문을 고치세요');
        area.answer = fixed.answer;
        area.markError = fixed.markError;
        // 방금 지목한 저주의 자리를 표시해 두어 어디를 고칠지 이어지게 한다
        fixed.markError?.(Math.min(...want));
        fixed.focus?.();
      }, settings.reduceMotion ? 0 : 750);
    });
    return area;
  }

  // ---------- 연출 ----------
  const fxEl = $(el, '#fx');

  /** 3, 2, 1, 시전! 카운트다운 */
  function countdown(n: number): Promise<void> {
    if (n <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      // 마법진이 돌며 한 박자마다 고리가 한 칸씩 차오르고, '시전!'에 터진다
      const box = document.createElement('div');
      box.className = 'countdown';
      box.innerHTML = `
        <div class="cd-circle" aria-hidden="true">${magicCircle()}</div>
        <svg class="cd-ring" viewBox="-100 -100 200 200" aria-hidden="true">
          <circle r="86" class="cd-track" pathLength="${n}" />
          <circle r="86" class="cd-fill" pathLength="${n}" style="stroke-dasharray:${n};stroke-dashoffset:${n}" />
        </svg>
        <span class="cd-num"></span>`;
      fxEl.appendChild(box);
      const fill = box.querySelector<SVGCircleElement>('.cd-fill')!;
      let k = n;
      const step = () => {
        if (ended) {
          box.remove();
          return resolve();
        }
        // 숫자 요소를 새로 바꿔 끼워야 등장 애니메이션이 매번 다시 재생된다
        const span = document.createElement('span');
        span.className = 'cd-num';
        span.textContent = k > 0 ? String(k) : '시전!';
        box.querySelector('.cd-num')!.replaceWith(span);
        fill.style.strokeDashoffset = String(Math.max(0, k - 1));
        sfx.countdown(k <= 0);
        manaPulse(k <= 0 ? 1 : 0.3);
        if (k <= 0) {
          box.classList.add('go');
          const r = box.getBoundingClientRect();
          burst(r.left + r.width / 2, r.top + r.height / 2, 50);
          setTimeout(() => {
            box.remove();
            resolve();
          }, 450);
          return;
        }
        k--;
        setTimeout(step, 650);
      };
      step();
    });
  }

  /** 의뢰가 끝나는 순간: 화면을 가로지르는 띠에 결과가 새겨진다 */
  function finaleBanner(cleared: boolean, stars: number) {
    const b = document.createElement('div');
    b.className = `finale-banner ${cleared ? 'won' : 'lost'}`;
    const title = cleared ? (rush ? '러시 완주' : '의뢰 완수') : rush ? '러시 종료' : '그림자에 잠식…';
    const sub = cleared && !rush ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
    b.innerHTML = `<div class="fb-band"><span class="fb-title">${[...title].map((ch, i) => `<i style="animation-delay:${0.12 + i * 0.05}s">${ch === ' ' ? '&nbsp;' : ch}</i>`).join('')}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
    // 패널들보다 위에 떠야 하므로 화면 밖(body)에 붙이고, 결과 화면이 뜬 뒤 스르르 사라진다
    document.body.appendChild(b);
    setTimeout(() => b.classList.add('out'), cleared ? 1500 : 1900);
    setTimeout(() => b.remove(), cleared ? 2000 : 2400);
    sfx.finale(cleared);
    if (cleared) {
      const r = b.getBoundingClientRect();
      setTimeout(() => burst(r.left + r.width / 2, r.top + r.height / 2, 90), 200);
    }
  }

  /** 정답 점수가 떠오르고, 콤보가 2 이상이면 크게 외친다 */
  function popScore(gained: number, mult: number) {
    const r = workEl.getBoundingClientRect();
    const host = el.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'score-pop';
    pop.textContent = `+${gained}`;
    pop.style.left = `${r.left - host.left + r.width / 2}px`;
    pop.style.top = `${r.top - host.top + r.height * 0.35}px`;
    fxEl.appendChild(pop);
    setTimeout(() => pop.remove(), 1400);
    if (combo >= 2) {
      const c = document.createElement('div');
      c.className = `combo-flash tier-${mult >= 2 ? 3 : mult >= 1.5 ? 2 : 1}`;
      c.innerHTML = `<b>${combo}</b><span>COMBO</span><small>×${mult}</small>`;
      fxEl.appendChild(c);
      setTimeout(() => c.remove(), 1300);
    }
  }

  /** 주문서의 줄을 따라 빛이 흐른다 */
  function lightFlow() {
    const lines = workEl.querySelectorAll<HTMLElement>('.cm-line, .code-view, .line');
    lines.forEach((ln, i) => {
      ln.style.setProperty('--flow-delay', `${i * 60}ms`);
      ln.classList.remove('flow');
      void ln.offsetWidth;
      ln.classList.add('flow');
    });
  }

  // ---------- 진행 ----------
  function stageTitle(prefix = '') {
    const nm = rush || review ? '' : starName(stage.id);
    setTitle(`${prefix}의뢰 ${idx + 1}/${stage.problems.length} · ${stage.id} ${TYPE_LABEL[typeOf(stage.problems[idx])]}${nm ? ` · ✧ ${nm}` : ''}`);
  }
  function loadProblem() {
    stageTitle();
    // 의뢰를 하나씩 풀 때마다 이 별이 조금씩 밝아진다
    el.querySelector<HTMLElement>('#hud-star')?.style.setProperty('--lit', String(idx / stage.problems.length));
    const p = stage.problems[idx];
    statuses[idx] = 'current';
    remaining = stage.timeLimitSec;
    hintLevel = 0;
    hintsEl.innerHTML = '';
    hintBtn.disabled = p.hints.length === 0;
    hintBtn.textContent = `힌트 1 보기 (-${HINT_PENALTY[1]}점)`;
    workEl.classList.remove('cast-success', 'shake');
    const who = requesterFor(p.id);
    const aura = el.querySelector<HTMLElement>('.rq-aura');
    if (aura) {
      const [c1, c2] = AURA[who.icon] ?? ['#e8c46a', '#9b7bff'];
      aura.style.setProperty('--c1', c1);
      aura.style.setProperty('--c2', c2);
      const pt = aura.querySelector<HTMLElement>('.rq-portrait');
      if (pt && pt.textContent !== who.icon) {
        pt.textContent = who.icon;
        pt.classList.remove('in');
        void pt.offsetWidth;
        pt.classList.add('in');
      }
    }
    setSparkPalette(AURA[who.icon] ?? null);
    promptEl.innerHTML = `<div class="requester"><button class="rq-icon" type="button" data-silent="1" title="${escapeHtml(who.name)}" aria-label="${escapeHtml(who.name)} 친밀도 보기">${who.icon}</button><span class="rq-name">${escapeHtml(who.name)}의 의뢰</span><i class="wax-seal" aria-hidden="true"><b>✦</b></i></div>${md(p.prompt)}`;
    // 의뢰인이 톡 뛰어 들어온다 (등장 동작이 끝나면 다른 반응 동작과 겹치지 않게 떼어 냄)
    const arriving = promptEl.querySelector<HTMLElement>('.rq-icon');
    if (arriving) {
      arriving.classList.add('arrive');
      arriving.addEventListener('animationend', () => arriving.classList.remove('arrive'), { once: true });
    }
    // 견습생 생일엔 그날 처음 만나는 의뢰인마다 먼저 축하 인사를 건넨다
    const bday = isBirthday() && !birthdayWished.has(who.name);
    if (bday) birthdayWished.add(who.name);
    log(`${bday ? `${who.icon} "오늘 생일이라면서요? 축하해요, ${apprentice()}!"\n` : ''}${requesterLine(p.id)}\n준비되면 시전하세요.`);
    // 처음 만나는 의뢰인이면 소개 말풍선
    if (!(stats().helped?.[who.name]) && !introduced.has(who.name)) {
      introduced.add(who.name);
      setTimeout(() => sayRequester(`✦ 새 친구 · ${who.icon} ${who.name}`, 'friendly'), 700);
    }
    promptEl.querySelector('.rq-icon')?.addEventListener('click', () => {
      const n = stats().helped?.[who.name] ?? 0;
      const hearts = n >= 30 ? '♥♥♥' : n >= 10 ? '♥♥' : n >= 1 ? '♥' : '♡';
      sayRequester(`${who.icon} ${who.name} ${hearts} · ${n ? `도운 의뢰 ${n}번` : '처음 만났어요'}`, 'friendly');
      reactRequester('glad');
      sfx.voice(who.icon);
    });
    $(el, '#type-label').textContent = TYPE_LABEL[typeOf(p)];
    $(el, '#guide').innerHTML = TYPE_GUIDE[typeOf(p)];
    switch (typeOf(p)) {
      case 'blank':
        work = buildBlank(p);
        break;
      case 'predict':
        work = buildPredict(p);
        break;
      case 'block':
        work = buildEditor(p.starter ?? '', '주문서');
        break;
      case 'full':
        work = buildEditor(p.starter ?? '', '빈 주문서');
        break;
      case 'debug':
        work = buildDebug(p);
        break;
    }
    renderRail();
    renderHud();
    unfurl();
    if (idx === stage.problems.length - 1 && stage.problems.length > 1) finalCall();
    work?.focus?.();
    startTimer();
  }

  /** 새 의뢰가 펼쳐진다: 의뢰문은 잉크처럼 번져 나오고 주문서는 가운데서 좌우로 열린다 */
  /** 마지막 의뢰가 펼쳐지면 화면 가운데에 잠깐 금빛 글씨가 떠올랐다 사라진다 */
  function finalCall() {
    const f = document.createElement('div');
    f.className = 'final-call';
    f.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<span>✦ 마지막 의뢰 ✦</span>';
    el.appendChild(f);
    sfx.finalCall();
    setTimeout(() => f.remove(), 1700);
  }

  function unfurl() {
    for (const node of [promptEl, workEl]) {
      node.classList.remove('unfurl');
      void node.offsetWidth;
      node.classList.add('unfurl');
    }
    sfx.unfurl();
    const cur = stage.problems[idx];
    if (cur) sfx.voice(requesterFor(cur.id).icon);
  }

  /** 지금 의뢰에서 다음 의뢰로 한 번만 넘어간다 (같은 의뢰에서 두 번 예약되어도 한 칸만) */
  let advancingFrom = -1;
  function advance(ms: number) {
    if (ended || advancingFrom === idx) return;
    const from = (advancingFrom = idx);
    setTimeout(() => {
      if (idx === from) nextProblem();
    }, ms);
  }

  function nextProblem() {
    if (ended) return;
    idx++;
    if (idx >= stage.problems.length) finish(true);
    else loadProblem();
  }

  function finish(cleared: boolean) {
    if (ended) return;
    ended = true;
    stopTimer();
    setBgmFlow(0);
    document.removeEventListener('keydown', onKey);
    let stars = 0;
    if (cleared) {
      el.querySelector<HTMLElement>('#hud-star')?.classList.add('kindled');
      stars = 1;
      if (shadow <= MAX_SHADOW / 2) stars = 2;
      if (shadow === 0 && !usedHints) stars = 3;
      if (practice) stars = Math.min(stars, 1);
    }
    if (review) {
      recordConquered(conquered);
      checkAchievements();
      setTimeout(() => showNotes(conquered ? `✦ 그림자 ${conquered}개를 걷어 냈어요!` : undefined), cleared ? 900 : 1200);
      return;
    }
    if (!cleared) sfx.defeat();
    finaleBanner(cleared, stars);
    const wait = cleared ? 1500 : 1900;
    if (rush) {
      const solvedN = statuses.filter((x) => x === 'done').length;
      setTimeout(() => showRushResult({ chapter, score, solved: solvedN, total: stage.problems.length, maxCombo, cleared, wrongIds: [...wrongIds] }), wait);
      return;
    }
    const outcome: StageOutcome = { chapter, stage, cleared, stars, score, maxCombo, shadow, wrongIds: [...wrongIds], practice, fastest, mySpells };
    setTimeout(() => showResult(outcome), wait);
  }

  renderRail();
  renderHud();
  // 기다리는 동안 서고의 지혜가 한 줄씩 바뀌며 떠오른다
  const tipEl = loadingEl.querySelector<HTMLElement>('.ld-tip')!;
  let tipIdx = Math.floor(Math.random() * LIBRARY_TIPS.length);
  const showTip = () => {
    tipEl.classList.remove('on');
    void tipEl.offsetWidth;
    tipEl.innerHTML = `<b>서고의 지혜</b>${escapeHtml(LIBRARY_TIPS[tipIdx++ % LIBRARY_TIPS.length])}`;
    tipEl.classList.add('on');
  };
  showTip();
  // 엔진이 실제로 한 단계씩 준비될 때마다 촛불이 하나씩 켜진다
  const stepAtStart = grader.step;
  const offStep = grader.onStep((n) => {
    loadingEl.querySelectorAll<HTMLElement>('.ld-candles span').forEach((c) => {
      const lit = Number(c.dataset.s) <= n;
      if (lit && n > stepAtStart && !c.classList.contains('lit') && loadingEl.isConnected) sfx.chime(Number(c.dataset.s) * 2);
      c.classList.toggle('lit', lit);
    });
  });
  const tipTimer = window.setInterval(() => (loadingEl.isConnected ? showTip() : clearInterval(tipTimer)), 3800);
  grader.ready
    .then(() => {
      clearInterval(tipTimer);
      offStep();
      if (ended) return;
      loadingEl.remove();
      (rush ? Promise.resolve() : introduceType(stage.type))
        .then(() => countdown(review ? 0 : 3))
        .then(() => {
          if (!ended) loadProblem();
        });
    })
    .catch((err) => {
      clearInterval(tipTimer);
      offStep();
      loadingEl.innerHTML = `<p>서고의 등불이 켜지지 않았어요.<br><small>파이썬 엔진을 불러오지 못했어요: ${escapeHtml(String(err))}</small></p>
        <button class="btn btn-primary" id="reload">다시 시도 ✦</button>`;
      loadingEl.querySelector('#reload')?.addEventListener('click', () => location.reload());
    });
}

/** 의뢰인마다 의뢰문 칸에 떠오르는 빛 알갱이 색 */
const AURA: Record<string, [string, string]> = {
  '🦉': ['#e8c46a', '#b08a5a'],
  '🧙': ['#9b7bff', '#5ce1e6'],
  '🐈‍⬛': ['#8affc1', '#c9a7ff'],
  '📚': ['#fff3d6', '#ffb38a'],
  '🌙': ['#e6ecff', '#a9c4ff'],
  '🕯️': ['#ffb347', '#ffdf8a'],
  '🐉': ['#ff6b4a', '#ffb347'],
  '🔭': ['#7fd4ff', '#fff6c2'],
};

const BACK_SHORT = ['어, 돌아오셨네요!', '기다리고 있었어요.', '잠깐 별 보고 오셨나요?', '자, 이어서 해 볼까요?'];
const BACK_LONG = ['오래 기다렸어요… 그래도 와 주셨군요!', '촛불이 거의 꺼질 뻔했어요.', '다시 와 줘서 고마워요. 천천히 해요.', '잠든 줄 알았어요! 이어서 가요.'];

// ---------- 기호 막대: 누른 기호가 빛 글자가 되어 커서로 날아간다 ----------
function flyGlyph(from: HTMLElement, view: EditorView) {
  if (document.documentElement.classList.contains('reduce-motion') || document.documentElement.classList.contains('lite')) return;
  const c = view.coordsAtPos(view.state.selection.main.head);
  if (!c) return;
  const r = from.getBoundingClientRect();
  const g = document.createElement('div');
  g.className = 'key-fly';
  g.setAttribute('aria-hidden', 'true');
  g.textContent = from.textContent ?? '';
  g.style.left = `${r.left + r.width / 2}px`;
  g.style.top = `${r.top + r.height / 2}px`;
  document.body.appendChild(g);
  const dx = c.left - (r.left + r.width / 2);
  const dy = (c.top + c.bottom) / 2 - (r.top + r.height / 2);
  const a = g.animate(
    [
      { transform: 'translate(-50%, -50%) scale(1.4)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 30}px)) scale(1.1)`, opacity: 1, offset: 0.5 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.5)`, opacity: 0 },
    ],
    { duration: 380, easing: 'cubic-bezier(.4,0,.6,1)' },
  );
  a.onfinish = () => g.remove();
  setTimeout(() => g.remove(), 600);
}

/** 의뢰인이 혼자 내는 작은 기척 */
const EMOTE: Record<string, string> = { '🦉': '…?', '🧙': '✨', '🐈‍⬛': '♪', '📚': '💭', '🌙': '✧', '🕯️': '˚', '🐉': '💨', '🔭': '✦' };

/** 결과 예측: 주문서가 펼쳐지면 한 줄씩 위에서 아래로 읽어 내려가는 빛 띠가 한 번 지나간다 (코드는 위에서부터 실행된다는 감각) */
function readSweep(host: HTMLElement, lines: number) {
  if (settings.reduceMotion || settings.lite) return;
  const band = document.createElement('i');
  band.className = 'read-sweep';
  band.setAttribute('aria-hidden', 'true');
  band.style.setProperty('--lines', String(Math.max(1, Math.min(lines, 30))));
  // 줄 높이와 첫 줄 자리는 화면마다(글자 크기 설정, 휴대폰) 달라서 실제 줄을 재어 맞춘다
  const ls = host.querySelectorAll<HTMLElement>('.cm-line');
  if (ls.length) {
    const h = host.getBoundingClientRect();
    const a = ls[0].getBoundingClientRect();
    band.style.top = `${a.top - h.top}px`;
    band.style.setProperty('--lh', `${ls.length > 1 ? ls[1].getBoundingClientRect().top - a.top : a.height}px`);
  }
  host.appendChild(band);
  band.addEventListener('animationend', () => band.remove(), { once: true });
}
